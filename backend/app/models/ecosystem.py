from typing import List, Optional

from sqlalchemy import Boolean, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, generate_uuid


class VendorProfile(Base, TimestampMixin):
    """Verified solar EPC installation vendor."""

    __tablename__ = "vendor_profiles"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    company_name: Mapped[str] = mapped_column(String(140), nullable=False)
    city: Mapped[str] = mapped_column(String(80), default="Bengaluru", nullable=False)
    state: Mapped[str] = mapped_column(String(80), default="Karnataka", nullable=False)
    mnre_empanelled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    warranty_years: Mapped[int] = mapped_column(Integer, default=25, nullable=False)
    price_per_kw_inr: Mapped[float] = mapped_column(Float, default=54000.0, nullable=False)
    panel_brands: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    rating_avg: Mapped[float] = mapped_column(Float, default=4.8, nullable=False)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    user = relationship("User")


class QuotationRequest(Base, TimestampMixin):
    """Customer solar quotation request & vendor response."""

    __tablename__ = "quotation_requests"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    customer_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    vendor_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("vendor_profiles.id", ondelete="CASCADE"), index=True, nullable=False
    )
    system_kw: Mapped[float] = mapped_column(Float, nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    quoted_total_inr: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    inverter_brand: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    status: Mapped[str] = mapped_column(String(24), default="requested", nullable=False)

    customer = relationship("User", foreign_keys=[customer_id])
    vendor = relationship("VendorProfile")


class InstallationProject(Base, TimestampMixin):
    """13-stage rooftop solar installation tracker."""

    __tablename__ = "installation_projects"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    customer_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    vendor_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("vendor_profiles.id", ondelete="CASCADE"), index=True, nullable=False
    )
    title: Mapped[str] = mapped_column(String(140), nullable=False)
    system_kw: Mapped[float] = mapped_column(Float, nullable=False)
    current_stage: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    stage_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    customer = relationship("User", foreign_keys=[customer_id])
    vendor = relationship("VendorProfile")


class SolarCollective(Base, TimestampMixin):
    """Privacy-masked neighbourhood bulk solar collective."""

    __tablename__ = "solar_collectives"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    name: Mapped[str] = mapped_column(String(140), nullable=False)
    locality: Mapped[str] = mapped_column(String(120), nullable=False)
    city: Mapped[str] = mapped_column(String(80), default="Bengaluru", nullable=False)
    member_count: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    aggregate_kw: Mapped[float] = mapped_column(Float, default=3.0, nullable=False)
    estimated_discount_pct: Mapped[int] = mapped_column(Integer, default=12, nullable=False)
    member_user_ids: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
