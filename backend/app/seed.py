from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.user import User, UserRole

DEMO_ACCOUNTS = [
    {
        "full_name": "Aarav Sharma",
        "email": "customer@solarconnect.demo",
        "password": "SolarDemo@123",
        "phone": "+91-98450-11001",
        "city": "Bengaluru",
        "state": "Karnataka",
        "primary_role": UserRole.CUSTOMER.value,
        "roles": [UserRole.CUSTOMER.value],
        "is_verified": True,
    },
    {
        "full_name": "Meera Nair",
        "email": "evhost@solarconnect.demo",
        "password": "SolarDemo@123",
        "phone": "+91-98450-11002",
        "city": "Bengaluru",
        "state": "Karnataka",
        "primary_role": UserRole.EV_HOST.value,
        "roles": [UserRole.EV_HOST.value, UserRole.CUSTOMER.value],
        "is_verified": True,
    },
    {
        "full_name": "Dr. Vikram Rao",
        "email": "expert@solarconnect.demo",
        "password": "SolarDemo@123",
        "phone": "+91-98450-11003",
        "city": "Mysuru",
        "state": "Karnataka",
        "primary_role": UserRole.EXPERT.value,
        "roles": [UserRole.EXPERT.value, UserRole.CUSTOMER.value],
        "is_verified": True,
    },
    {
        "full_name": "Kaveri Solar Systems",
        "email": "vendor@solarconnect.demo",
        "password": "SolarDemo@123",
        "phone": "+91-98450-11004",
        "city": "Bengaluru",
        "state": "Karnataka",
        "primary_role": UserRole.VENDOR.value,
        "roles": [UserRole.VENDOR.value],
        "is_verified": True,
    },
    {
        "full_name": "SolarConnect Operations Admin",
        "email": "admin@solarconnect.demo",
        "password": "AdminDemo@123",
        "phone": "+91-98450-11000",
        "city": "Bengaluru",
        "state": "Karnataka",
        "primary_role": UserRole.ADMIN.value,
        "roles": [UserRole.ADMIN.value, UserRole.CUSTOMER.value],
        "is_verified": True,
    },
]


def seed_demo_data(db: Session) -> None:
    """Idempotently seed demo accounts for local exploration and testing."""
    for account in DEMO_ACCOUNTS:
        existing = db.scalar(select(User).where(User.email == account["email"]))
        if existing:
            continue
        db.add(
            User(
                full_name=account["full_name"],
                email=account["email"],
                phone=account["phone"],
                password_hash=hash_password(account["password"]),
                city=account["city"],
                state=account["state"],
                primary_role=account["primary_role"],
                roles=account["roles"],
                is_verified=account["is_verified"],
            )
        )
    db.commit()
