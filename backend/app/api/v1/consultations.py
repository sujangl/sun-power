from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc, or_, select
from sqlalchemy.orm import Session

from app.api.v1.deps import get_current_user, require_roles
from app.core.database import get_db
from app.models.consultation import ConsultationBooking, ExpertProfile
from app.models.user import User, UserRole
from app.schemas.consultation import (
    ConsultationActionRequest,
    ConsultationCreateRequest,
    ConsultationResponse,
    ConsultationReviewRequest,
    ExpertProfileResponse,
    ExpertUpdateRequest,
)

router = APIRouter(tags=["Solar Experts & Consultations"])


def _to_expert_response(profile: ExpertProfile) -> ExpertProfileResponse:
    return ExpertProfileResponse(
        id=profile.id,
        user_id=profile.user_id,
        full_name=profile.user.full_name if profile.user else "Solar Expert",
        headline=profile.headline,
        bio=profile.bio,
        specialty=profile.specialty,
        experience_years=profile.experience_years,
        languages=profile.languages,
        city=profile.city,
        state=profile.state,
        consultation_fee_inr=profile.consultation_fee_inr,
        availability_slots=profile.availability_slots,
        rating_avg=profile.rating_avg,
        review_count=profile.review_count,
        is_verified=profile.is_verified,
    )


def _to_consultation_response(booking: ConsultationBooking) -> ConsultationResponse:
    return ConsultationResponse(
        id=booking.id,
        customer_id=booking.customer_id,
        customer_name=booking.customer.full_name if booking.customer else "Customer",
        expert_id=booking.expert_id,
        expert_name=booking.expert.user.full_name if booking.expert and booking.expert.user else "Expert",
        expert_specialty=booking.expert.specialty if booking.expert else "Solar Consultation",
        property_id=booking.property_id,
        scheduled_date=booking.scheduled_date,
        scheduled_slot=booking.scheduled_slot,
        topic=booking.topic,
        notes=booking.notes,
        status=booking.status,
        meeting_link=booking.meeting_link,
        expert_summary=booking.expert_summary,
        rating=booking.rating,
        review_comment=booking.review_comment,
        created_at=booking.created_at,
    )


@router.get("/experts", response_model=List[ExpertProfileResponse])
def list_experts(
    city: Optional[str] = Query(default=None),
    specialty: Optional[str] = Query(default=None),
    max_fee: Optional[float] = Query(default=None, ge=0),
    db: Session = Depends(get_db),
) -> List[ExpertProfileResponse]:
    """List verified solar experts with optional filters."""
    stmt = select(ExpertProfile).where(ExpertProfile.is_verified.is_(True))
    if city:
        stmt = stmt.where(ExpertProfile.city.ilike(f"%{city.strip()}%"))
    if specialty:
        stmt = stmt.where(ExpertProfile.specialty.ilike(f"%{specialty.strip()}%"))
    if max_fee is not None:
        stmt = stmt.where(ExpertProfile.consultation_fee_inr <= max_fee)

    profiles = db.scalars(stmt.order_by(desc(ExpertProfile.rating_avg))).all()
    return [_to_expert_response(p) for p in profiles]


@router.get("/experts/me", response_model=ExpertProfileResponse)
def get_my_expert_profile(
    current_user: User = Depends(require_roles(UserRole.EXPERT.value)),
    db: Session = Depends(get_db),
) -> ExpertProfileResponse:
    profile = db.scalar(select(ExpertProfile).where(ExpertProfile.user_id == current_user.id))
    if not profile:
        profile = ExpertProfile(
            user_id=current_user.id,
            headline="Certified Rooftop Solar Consultant",
            bio="1-on-1 rooftop layout review, subsidy eligibility, and net-metering advisory.",
            specialty="Residential Rooftop & Net-Metering",
            experience_years=4,
            languages=["English", "Hindi"],
            city=current_user.city,
            state=current_user.state,
            consultation_fee_inr=499.0,
            availability_slots=[
                {"day": "Mon-Fri", "start_time": "10:00", "end_time": "13:00"},
                {"day": "Sat", "start_time": "11:00", "end_time": "16:00"},
            ],
            is_verified=True,
        )
        db.add(profile)
        db.commit()
        db.refresh(profile)
    return _to_expert_response(profile)


@router.put("/experts/me", response_model=ExpertProfileResponse)
def upsert_my_expert_profile(
    payload: ExpertUpdateRequest,
    current_user: User = Depends(require_roles(UserRole.EXPERT.value)),
    db: Session = Depends(get_db),
) -> ExpertProfileResponse:
    profile = db.scalar(select(ExpertProfile).where(ExpertProfile.user_id == current_user.id))
    if not profile:
        profile = ExpertProfile(user_id=current_user.id, city=current_user.city, state=current_user.state)
        db.add(profile)

    profile.headline = payload.headline.strip()
    profile.bio = payload.bio.strip()
    profile.specialty = payload.specialty.strip()
    profile.experience_years = payload.experience_years
    profile.languages = payload.languages
    profile.consultation_fee_inr = payload.consultation_fee_inr
    profile.availability_slots = [slot.model_dump() for slot in payload.availability_slots]
    db.commit()
    db.refresh(profile)
    return _to_expert_response(profile)


@router.post("/consultations", response_model=ConsultationResponse, status_code=status.HTTP_201_CREATED)
def book_consultation(
    payload: ConsultationCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ConsultationResponse:
    expert = db.get(ExpertProfile, payload.expert_id)
    if not expert or not expert.is_verified:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Verified expert not found.")
    if expert.user_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot book a consultation with yourself.",
        )

    booking = ConsultationBooking(
        customer_id=current_user.id,
        expert_id=expert.id,
        property_id=payload.property_id,
        scheduled_date=payload.scheduled_date.strip(),
        scheduled_slot=payload.scheduled_slot.strip(),
        topic=payload.topic.strip(),
        notes=payload.notes.strip() if payload.notes else None,
        status="requested",
        meeting_link="https://meet.solarconnect.demo/pending",
    )
    db.add(booking)
    db.flush()
    booking.meeting_link = f"https://meet.solarconnect.demo/sc-{booking.id[:8]}"
    db.commit()
    db.refresh(booking)
    return _to_consultation_response(booking)


@router.get("/consultations", response_model=List[ConsultationResponse])
def list_my_consultations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[ConsultationResponse]:
    expert_profile = db.scalar(select(ExpertProfile).where(ExpertProfile.user_id == current_user.id))
    condition = ConsultationBooking.customer_id == current_user.id
    if expert_profile:
        condition = or_(condition, ConsultationBooking.expert_id == expert_profile.id)

    rows = db.scalars(
        select(ConsultationBooking)
        .where(condition)
        .order_by(desc(ConsultationBooking.created_at))
    ).all()
    return [_to_consultation_response(row) for row in rows]


@router.patch("/consultations/{booking_id}", response_model=ConsultationResponse)
def update_consultation_status(
    booking_id: str,
    payload: ConsultationActionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ConsultationResponse:
    booking = db.get(ConsultationBooking, booking_id)
    if not booking:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation booking not found.")

    expert_profile = db.scalar(select(ExpertProfile).where(ExpertProfile.user_id == current_user.id))
    is_expert_owner = bool(expert_profile and booking.expert_id == expert_profile.id)
    is_customer_owner = booking.customer_id == current_user.id

    if not (is_expert_owner or is_customer_owner):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized for this booking.")

    if payload.status in ("confirmed", "completed") and not is_expert_owner:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the assigned solar expert can confirm or complete a consultation.",
        )

    if booking.status == "cancelled":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cancelled bookings cannot be updated.")

    booking.status = payload.status
    if payload.expert_summary:
        booking.expert_summary = payload.expert_summary.strip()
    db.commit()
    db.refresh(booking)
    return _to_consultation_response(booking)


@router.post("/consultations/{booking_id}/review", response_model=ConsultationResponse)
def review_consultation(
    booking_id: str,
    payload: ConsultationReviewRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ConsultationResponse:
    booking = db.get(ConsultationBooking, booking_id)
    if not booking or booking.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Consultation booking not found.")
    if booking.status != "completed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reviews can only be submitted after consultation completion.",
        )
    if booking.rating is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Consultation already reviewed.")

    booking.rating = payload.rating
    booking.review_comment = payload.review_comment.strip() if payload.review_comment else None

    expert = db.get(ExpertProfile, booking.expert_id)
    if expert:
        total_score = expert.rating_avg * expert.review_count + payload.rating
        expert.review_count += 1
        expert.rating_avg = round(total_score / expert.review_count, 2)

    db.commit()
    db.refresh(booking)
    return _to_consultation_response(booking)
