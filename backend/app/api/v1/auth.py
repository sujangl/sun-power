from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.v1.deps import get_current_user
from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import (
    create_access_token,
    generate_refresh_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.models.user import RefreshToken, User, UserRole
from app.models.workspace import AuditLog
from app.schemas.auth import (
    ActivateRoleRequest,
    AuthTokenResponse,
    LoginRequest,
    LogoutRequest,
    RefreshRequest,
    RegisterRequest,
    UpdateProfileRequest,
    UserResponse,
)

router = APIRouter(tags=["Auth & Users"])


def _issue_session_tokens(db: Session, user: User) -> AuthTokenResponse:
    """Create access + refresh tokens and persist the hashed refresh token."""
    settings = get_settings()
    access_token = create_access_token(
        user_id=user.id,
        roles=user.roles,
        primary_role=user.primary_role,
    )
    raw_refresh = generate_refresh_token()
    expires_at = datetime.now(timezone.utc) + timedelta(days=settings.refresh_token_expire_days)
    db.add(
        RefreshToken(
            user_id=user.id,
            token_hash=hash_token(raw_refresh),
            expires_at=expires_at,
        )
    )
    db.commit()
    db.refresh(user)
    return AuthTokenResponse(
        access_token=access_token,
        refresh_token=raw_refresh,
        user=UserResponse.model_validate(user),
    )


def _as_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


@router.post("/auth/register", response_model=AuthTokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> AuthTokenResponse:
    """Register a new SolarConnect user account."""
    if payload.primary_role == UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin accounts cannot be self-registered.",
        )

    normalized_email = payload.email.lower().strip()
    existing = db.scalar(select(User).where(User.email == normalized_email))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    roles = [payload.primary_role.value]
    if UserRole.CUSTOMER.value not in roles:
        roles.append(UserRole.CUSTOMER.value)

    is_consumer_role = payload.primary_role in (UserRole.CUSTOMER, UserRole.EV_OWNER)
    user = User(
        full_name=payload.full_name.strip(),
        email=normalized_email,
        phone=payload.phone.strip() if payload.phone else None,
        password_hash=hash_password(payload.password),
        city=payload.city.strip(),
        state=payload.state.strip(),
        primary_role=payload.primary_role.value,
        roles=roles,
        is_verified=is_consumer_role,
    )
    db.add(user)
    db.flush()
    db.add(
        AuditLog(
            actor_user_id=user.id,
            actor_email=user.email,
            action="user.registered",
            target_type="user",
            target_id=user.id,
            details={"primary_role": user.primary_role, "roles": roles},
        )
    )
    return _issue_session_tokens(db, user)


@router.post("/auth/login", response_model=AuthTokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> AuthTokenResponse:
    """Authenticate with email and password."""
    normalized_email = payload.email.lower().strip()
    user = db.scalar(select(User).where(User.email == normalized_email))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is deactivated.",
        )
    return _issue_session_tokens(db, user)


@router.post("/auth/refresh", response_model=AuthTokenResponse)
def refresh_session(payload: RefreshRequest, db: Session = Depends(get_db)) -> AuthTokenResponse:
    """Rotate a valid refresh token and issue a fresh token pair."""
    token_record = db.scalar(
        select(RefreshToken).where(RefreshToken.token_hash == hash_token(payload.refresh_token))
    )
    if (
        not token_record
        or token_record.revoked
        or _as_utc(token_record.expires_at) <= datetime.now(timezone.utc)
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token is invalid or expired.",
        )

    token_record.revoked = True
    user = db.get(User, token_record.user_id)
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not available.",
        )
    return _issue_session_tokens(db, user)


@router.post("/auth/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(payload: LogoutRequest, db: Session = Depends(get_db)) -> None:
    """Revoke a refresh token on logout."""
    token_record = db.scalar(
        select(RefreshToken).where(RefreshToken.token_hash == hash_token(payload.refresh_token))
    )
    if token_record and not token_record.revoked:
        token_record.revoked = True
        db.commit()


@router.get("/users/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)) -> UserResponse:
    """Return the authenticated user's profile."""
    return UserResponse.model_validate(current_user)


@router.patch("/users/me", response_model=UserResponse)
def update_me(
    payload: UpdateProfileRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserResponse:
    """Update editable profile fields for the authenticated user."""
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
    if payload.phone is not None:
        current_user.phone = payload.phone.strip() or None
    if payload.city is not None:
        current_user.city = payload.city.strip()
    if payload.state is not None:
        current_user.state = payload.state.strip()

    db.commit()
    db.refresh(current_user)
    return UserResponse.model_validate(current_user)


@router.post("/users/me/roles", response_model=UserResponse)
def activate_role(
    payload: ActivateRoleRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserResponse:
    """Activate an eligible additional role (EV Owner or EV Host) on an existing account."""
    if payload.role in (UserRole.ADMIN, UserRole.VENDOR, UserRole.EXPERT):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Privileged or practitioner roles require administrator verification.",
        )

    roles = list(current_user.roles or [])
    if payload.role.value not in roles:
        roles.append(payload.role.value)
        current_user.roles = roles
        db.add(
            AuditLog(
                actor_user_id=current_user.id,
                actor_email=current_user.email,
                action="user.role_activated",
                target_type="user",
                target_id=current_user.id,
                details={"role": payload.role.value},
            )
        )
        db.commit()
        db.refresh(current_user)
    return UserResponse.model_validate(current_user)
