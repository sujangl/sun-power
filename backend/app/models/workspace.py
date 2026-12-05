from datetime import datetime
from typing import Any, Dict, List, Optional

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, generate_uuid, utc_now


class PlatformNotification(Base):
    """Per-user notification record across all workspace roles."""

    __tablename__ = "platform_notifications"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    role_scope: Mapped[str] = mapped_column(String(32), default="customer", nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(40), default="system", nullable=False)
    action_url: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )


class AuditLog(Base):
    """Admin governance and security audit event log."""

    __tablename__ = "audit_logs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    actor_user_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), index=True, nullable=True
    )
    actor_email: Mapped[str] = mapped_column(String(255), default="system", nullable=False)
    action: Mapped[str] = mapped_column(String(120), nullable=False)
    target_type: Mapped[str] = mapped_column(String(60), nullable=False)
    target_id: Mapped[str] = mapped_column(String(80), nullable=False)
    details: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )


class VendorCatalogItem(Base, TimestampMixin):
    """Product SKU or turnkey installation package managed by a Solar Vendor."""

    __tablename__ = "vendor_catalog_items"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    vendor_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("vendor_profiles.id", ondelete="CASCADE"), index=True, nullable=False
    )
    item_type: Mapped[str] = mapped_column(String(24), default="product", nullable=False)
    name: Mapped[str] = mapped_column(String(140), nullable=False)
    brand: Mapped[str] = mapped_column(String(80), nullable=False)
    capacity_kw: Mapped[float] = mapped_column(Float, default=3.0, nullable=False)
    price_inr: Mapped[float] = mapped_column(Float, nullable=False)
    warranty_years: Mapped[int] = mapped_column(Integer, default=25, nullable=False)
    specs_summary: Mapped[str] = mapped_column(Text, default="", nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class EVOwnerVehicle(Base, TimestampMixin):
    """Registered EV profile owned by an EV Owner workspace user."""

    __tablename__ = "ev_owner_vehicles"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    make: Mapped[str] = mapped_column(String(80), nullable=False)
    model: Mapped[str] = mapped_column(String(80), nullable=False)
    vehicle_type: Mapped[str] = mapped_column(String(40), default="Electric Car", nullable=False)
    connector_type: Mapped[str] = mapped_column(String(40), default="CCS2", nullable=False)
    battery_kwh: Mapped[float] = mapped_column(Float, default=40.5, nullable=False)
    registration_no: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)


class FavoriteCharger(Base):
    """Bookmarked EV charger saved by an EV Owner."""

    __tablename__ = "favorite_chargers"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    charger_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("ev_chargers.id", ondelete="CASCADE"), index=True, nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )


class SupportTicket(Base, TimestampMixin):
    """Role-scoped support request submitted from any dashboard."""

    __tablename__ = "support_tickets"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    role_scope: Mapped[str] = mapped_column(String(32), nullable=False)
    subject: Mapped[str] = mapped_column(String(160), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="open", nullable=False)
    admin_reply: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class PlatformConfig(Base, TimestampMixin):
    """Configurable platform & AI governance settings managed by Administrators."""

    __tablename__ = "platform_configs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    config_key: Mapped[str] = mapped_column(String(80), unique=True, index=True, nullable=False)
    value_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
