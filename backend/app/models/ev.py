from datetime import datetime
from typing import List, Optional

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, JSON, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, generate_uuid, utc_now


class EVCharger(Base, TimestampMixin):
    """Private or semi-public EV charger listed on the SolarConnect marketplace."""

    __tablename__ = "ev_chargers"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    host_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    title: Mapped[str] = mapped_column(String(140), nullable=False)
    connector_type: Mapped[str] = mapped_column(String(40), nullable=False)
    power_kw: Mapped[float] = mapped_column(Float, nullable=False)
    price_per_kwh_inr: Mapped[float] = mapped_column(Float, nullable=False)
    price_per_hour_inr: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)

    city: Mapped[str] = mapped_column(String(80), default="Bengaluru", nullable=False)
    locality: Mapped[str] = mapped_column(String(120), nullable=False)
    full_address: Mapped[str] = mapped_column(String(255), nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)

    amenities: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    availability_hours: Mapped[str] = mapped_column(
        String(80), default="07:00 - 22:00", nullable=False
    )
    qr_token: Mapped[str] = mapped_column(String(48), unique=True, index=True, nullable=False)
    is_available: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    host = relationship("User")


class ChargerBooking(Base, TimestampMixin):
    """EV charging slot reservation and live session record."""

    __tablename__ = "charger_bookings"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    charger_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("ev_chargers.id", ondelete="CASCADE"), index=True, nullable=False
    )
    driver_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    host_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )

    booking_date: Mapped[str] = mapped_column(String(20), nullable=False)
    time_slot: Mapped[str] = mapped_column(String(40), nullable=False)
    duration_hours: Mapped[float] = mapped_column(Float, default=2.0, nullable=False)
    estimated_kwh: Mapped[float] = mapped_column(Float, nullable=False)

    gross_amount_inr: Mapped[float] = mapped_column(Float, nullable=False)
    platform_fee_inr: Mapped[float] = mapped_column(Float, nullable=False)
    host_net_inr: Mapped[float] = mapped_column(Float, nullable=False)

    payment_status: Mapped[str] = mapped_column(String(24), default="unpaid", nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="pending", nullable=False)
    actual_kwh_delivered: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    session_started_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    session_completed_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    charger = relationship("EVCharger")
    driver = relationship("User", foreign_keys=[driver_id])
    host = relationship("User", foreign_keys=[host_id])


class PaymentTransaction(Base):
    """HMAC-verified EV booking checkout transaction & receipt."""

    __tablename__ = "payment_transactions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    booking_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("charger_bookings.id", ondelete="CASCADE"), index=True, nullable=False
    )
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    order_id: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    payment_id: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    signature: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    amount_inr: Mapped[float] = mapped_column(Float, nullable=False)
    currency: Mapped[str] = mapped_column(String(8), default="INR", nullable=False)
    mode: Mapped[str] = mapped_column(String(16), default="sandbox", nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="created", nullable=False)
    receipt_number: Mapped[str] = mapped_column(String(48), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )


class HostPayoutRequest(Base):
    """Payout withdrawal request submitted by an EV Charger Host."""

    __tablename__ = "host_payout_requests"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    host_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    amount_inr: Mapped[float] = mapped_column(Float, nullable=False)
    upi_or_bank: Mapped[str] = mapped_column(String(120), nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="requested", nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )
