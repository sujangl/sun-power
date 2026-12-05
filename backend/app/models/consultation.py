from typing import Any, Dict, List, Optional

from sqlalchemy import Boolean, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, generate_uuid


class ExpertProfile(Base, TimestampMixin):
    """Verified solar energy consultant profile with availability slots."""

    __tablename__ = "expert_profiles"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    headline: Mapped[str] = mapped_column(String(160), nullable=False)
    bio: Mapped[str] = mapped_column(Text, nullable=False)
    specialty: Mapped[str] = mapped_column(String(120), nullable=False)
    experience_years: Mapped[int] = mapped_column(Integer, default=5, nullable=False)
    languages: Mapped[List[str]] = mapped_column(JSON, default=lambda: ["English"], nullable=False)
    city: Mapped[str] = mapped_column(String(80), default="Bengaluru", nullable=False)
    state: Mapped[str] = mapped_column(String(80), default="Karnataka", nullable=False)
    consultation_fee_inr: Mapped[float] = mapped_column(Float, default=499.0, nullable=False)
    availability_slots: Mapped[List[Dict[str, str]]] = mapped_column(
        JSON, default=list, nullable=False
    )
    rating_avg: Mapped[float] = mapped_column(Float, default=4.8, nullable=False)
    review_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    user = relationship("User")


class ConsultationBooking(Base, TimestampMixin):
    """One-on-one solar consultation appointment between homeowner and expert."""

    __tablename__ = "consultation_bookings"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    customer_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    expert_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("expert_profiles.id", ondelete="CASCADE"), index=True, nullable=False
    )
    property_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("property_profiles.id", ondelete="SET NULL"), nullable=True
    )
    scheduled_date: Mapped[str] = mapped_column(String(20), nullable=False)
    scheduled_slot: Mapped[str] = mapped_column(String(40), nullable=False)
    topic: Mapped[str] = mapped_column(String(160), nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    status: Mapped[str] = mapped_column(String(24), default="requested", nullable=False)
    meeting_link: Mapped[str] = mapped_column(String(255), nullable=False)
    expert_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    rating: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    review_comment: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    customer = relationship("User", foreign_keys=[customer_id])
    expert = relationship("ExpertProfile")
