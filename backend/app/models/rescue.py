from datetime import datetime
from typing import Any, Dict, List, Optional

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, generate_uuid, utc_now


class ServiceAgentProfile(Base, TimestampMixin):
    """Verified mobile EV roadside assistance technician profile."""

    __tablename__ = "service_agent_profiles"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    headline: Mapped[str] = mapped_column(String(160), nullable=False)
    experience_years: Mapped[int] = mapped_column(Integer, default=2, nullable=False)
    photo_url: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    supported_vehicles: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    specializations: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    supported_brands: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)

    service_city: Mapped[str] = mapped_column(String(80), default="Bengaluru", nullable=False)
    service_radius_km: Mapped[float] = mapped_column(Float, default=12.0, nullable=False)
    working_hours: Mapped[str] = mapped_column(String(80), default="07:00 - 23:00", nullable=False)

    verification_status: Mapped[str] = mapped_column(
        String(24), default="pending", index=True, nullable=False
    )
    is_online: Mapped[bool] = mapped_column(Boolean, default=False, index=True, nullable=False)

    current_lat: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    current_lng: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    location_updated_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    rating_avg: Mapped[float] = mapped_column(Float, default=5.0, nullable=False)
    review_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_jobs: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    user = relationship("User")
    documents: Mapped[List["ServiceAgentDocument"]] = relationship(
        back_populates="agent", cascade="all, delete-orphan"
    )


class ServiceAgentDocument(Base):
    """KYC and technical qualification document submitted by a rescue agent."""

    __tablename__ = "service_agent_documents"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    agent_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("service_agent_profiles.id", ondelete="CASCADE"), index=True, nullable=False
    )
    doc_type: Mapped[str] = mapped_column(String(40), nullable=False)
    doc_number: Mapped[str] = mapped_column(String(80), nullable=False)
    file_url: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="pending", nullable=False)
    reviewer_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )

    agent: Mapped["ServiceAgentProfile"] = relationship(back_populates="documents")


class EVServiceCategory(Base, TimestampMixin):
    """Admin-configurable EV roadside assistance service category and pricing."""

    __tablename__ = "ev_service_categories"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    slug: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    expected_procedure: Mapped[str] = mapped_column(Text, nullable=False)
    required_expertise: Mapped[str] = mapped_column(String(140), nullable=False)
    safety_notes: Mapped[str] = mapped_column(Text, nullable=False)

    base_inspection_fee_inr: Mapped[float] = mapped_column(Float, default=100.0, nullable=False)
    travel_fee_per_km_inr: Mapped[float] = mapped_column(Float, default=12.0, nullable=False)
    labour_fee_inr: Mapped[float] = mapped_column(Float, default=200.0, nullable=False)
    emergency_surcharge_inr: Mapped[float] = mapped_column(Float, default=50.0, nullable=False)
    commission_pct: Mapped[float] = mapped_column(Float, default=15.0, nullable=False)
    min_charge_inr: Mapped[float] = mapped_column(Float, default=250.0, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class EVAssistanceRequest(Base, TimestampMixin):
    """Customer EV roadside SOS assistance request."""

    __tablename__ = "ev_assistance_requests"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    customer_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    category_slug: Mapped[str] = mapped_column(String(64), index=True, nullable=False)

    vehicle_type: Mapped[str] = mapped_column(String(48), nullable=False)
    vehicle_brand: Mapped[str] = mapped_column(String(80), nullable=False)
    vehicle_model: Mapped[str] = mapped_column(String(80), nullable=False)
    registration_number: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    battery_pct: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    symptoms: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    media_urls: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)

    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    location_accuracy_m: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    address: Mapped[str] = mapped_column(String(255), nullable=False)
    landmark: Mapped[Optional[str]] = mapped_column(String(140), nullable=True)
    location_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    location_consent: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    search_radius_km: Mapped[float] = mapped_column(Float, default=15.0, nullable=False)
    estimated_fee_inr: Mapped[float] = mapped_column(Float, nullable=False)
    hazard_flagged: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    status: Mapped[str] = mapped_column(String(32), default="searching", index=True, nullable=False)
    assigned_agent_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("service_agent_profiles.id", ondelete="SET NULL"), index=True, nullable=True
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    customer = relationship("User", foreign_keys=[customer_id])
    assigned_agent = relationship("ServiceAgentProfile", foreign_keys=[assigned_agent_id])


class EVAssistanceOffer(Base):
    """Tracks nearby agent dispatch offers, rejections, and expirations."""

    __tablename__ = "ev_assistance_offers"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    request_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("ev_assistance_requests.id", ondelete="CASCADE"), index=True, nullable=False
    )
    agent_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("service_agent_profiles.id", ondelete="CASCADE"), index=True, nullable=False
    )
    distance_km: Mapped[float] = mapped_column(Float, nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="pending", nullable=False)
    responded_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )


class EVAssistanceStatusHistory(Base):
    """Immutable status audit trail for every rescue request transition."""

    __tablename__ = "ev_assistance_status_history"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    request_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("ev_assistance_requests.id", ondelete="CASCADE"), index=True, nullable=False
    )
    actor_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    from_status: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    to_status: Mapped[str] = mapped_column(String(32), nullable=False)
    note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )


class EVServiceQuote(Base, TimestampMixin):
    """Additional parts/labour repair quotation requiring explicit customer approval."""

    __tablename__ = "ev_service_quotes"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    request_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("ev_assistance_requests.id", ondelete="CASCADE"), index=True, nullable=False
    )
    agent_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("service_agent_profiles.id", ondelete="CASCADE"), nullable=False
    )
    diagnosis_notes: Mapped[str] = mapped_column(Text, nullable=False)
    line_items: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    parts_total_inr: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    labour_total_inr: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    total_additional_inr: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="pending", nullable=False)


class EVServiceInvoice(Base, TimestampMixin):
    """Final itemized invoice with platform commission and net agent earnings."""

    __tablename__ = "ev_service_invoices"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    request_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("ev_assistance_requests.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    customer_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    agent_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("service_agent_profiles.id", ondelete="CASCADE"), index=True, nullable=False
    )

    inspection_fee_inr: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    travel_fee_inr: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    labour_fee_inr: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    parts_fee_inr: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    emergency_surcharge_inr: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    gross_total_inr: Mapped[float] = mapped_column(Float, nullable=False)
    commission_pct: Mapped[float] = mapped_column(Float, nullable=False)
    platform_commission_inr: Mapped[float] = mapped_column(Float, nullable=False)
    agent_net_inr: Mapped[float] = mapped_column(Float, nullable=False)

    before_photos: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    after_photos: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    work_summary: Mapped[str] = mapped_column(Text, nullable=False)

    payment_method: Mapped[str] = mapped_column(String(24), default="online", nullable=False)
    payment_status: Mapped[str] = mapped_column(String(24), default="unpaid", nullable=False)
    receipt_number: Mapped[str] = mapped_column(String(48), nullable=False)


class EVRescuePayment(Base):
    """Server-verified payment transaction for EV Rescue invoices."""

    __tablename__ = "ev_rescue_payments"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    invoice_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("ev_service_invoices.id", ondelete="CASCADE"), index=True, nullable=False
    )
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    order_id: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    payment_id: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    signature: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    amount_inr: Mapped[float] = mapped_column(Float, nullable=False)
    payment_method: Mapped[str] = mapped_column(String(24), default="online", nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="created", nullable=False)
    receipt_number: Mapped[str] = mapped_column(String(48), nullable=False)
    refund_amount_inr: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )


class EVAgentPayout(Base):
    """Withdrawal request by a verified EV Rescue Service Agent."""

    __tablename__ = "ev_agent_payouts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    agent_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("service_agent_profiles.id", ondelete="CASCADE"), index=True, nullable=False
    )
    amount_inr: Mapped[float] = mapped_column(Float, nullable=False)
    upi_or_bank: Mapped[str] = mapped_column(String(120), nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="requested", nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )


class EVServiceMessage(Base):
    """Privacy-safe in-app messaging between customer and assigned rescue agent."""

    __tablename__ = "ev_service_messages"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    request_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("ev_assistance_requests.id", ondelete="CASCADE"), index=True, nullable=False
    )
    sender_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    sender_role: Mapped[str] = mapped_column(String(24), nullable=False)
    message_text: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )


class EVServiceReview(Base):
    """Customer rating and review for completed EV rescue assistance."""

    __tablename__ = "ev_service_reviews"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    request_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("ev_assistance_requests.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    customer_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    agent_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("service_agent_profiles.id", ondelete="CASCADE"), index=True, nullable=False
    )
    rating: Mapped[int] = mapped_column(Integer, nullable=False)
    comment: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )


class EVServiceDispute(Base, TimestampMixin):
    """Customer complaint / refund dispute tracked by platform administrators."""

    __tablename__ = "ev_service_disputes"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    request_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("ev_assistance_requests.id", ondelete="CASCADE"), index=True, nullable=False
    )
    raised_by_user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="open", nullable=False)
    admin_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    refund_amount_inr: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
