from datetime import datetime
from typing import Any, Dict, List, Optional

from sqlalchemy import DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, generate_uuid, utc_now


class PropertyProfile(Base, TimestampMixin):
    """Customer rooftop property profile with GPS coordinates and suitability score."""

    __tablename__ = "property_profiles"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    property_type: Mapped[str] = mapped_column(String(32), default="residential", nullable=False)
    address: Mapped[str] = mapped_column(String(255), nullable=False)
    city: Mapped[str] = mapped_column(String(80), default="Bengaluru", nullable=False)
    state: Mapped[str] = mapped_column(String(80), default="Karnataka", nullable=False)

    latitude: Mapped[float] = mapped_column(Float, default=12.9716, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, default=77.5946, nullable=False)

    roof_length_m: Mapped[float] = mapped_column(Float, default=12.0, nullable=False)
    roof_width_m: Mapped[float] = mapped_column(Float, default=9.0, nullable=False)
    roof_type: Mapped[str] = mapped_column(String(32), default="flat_rcc", nullable=False)
    parapet_height_m: Mapped[float] = mapped_column(Float, default=0.9, nullable=False)
    shading_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    usable_area_sqft: Mapped[float] = mapped_column(Float, nullable=False)
    suitability_score: Mapped[int] = mapped_column(Integer, nullable=False)


class SolarDesign(Base, TimestampMixin):
    """Saved interactive 3D rooftop layout and placed solar panel coordinates."""

    __tablename__ = "solar_designs"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    property_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("property_profiles.id", ondelete="SET NULL"), nullable=True
    )
    title: Mapped[str] = mapped_column(String(140), nullable=False)

    roof_length_m: Mapped[float] = mapped_column(Float, default=12.0, nullable=False)
    roof_width_m: Mapped[float] = mapped_column(Float, default=9.0, nullable=False)
    roof_type: Mapped[str] = mapped_column(String(32), default="flat_rcc", nullable=False)

    panel_wattage_wp: Mapped[int] = mapped_column(Integer, default=540, nullable=False)
    tilt_deg: Mapped[float] = mapped_column(Float, default=15.0, nullable=False)
    azimuth_deg: Mapped[float] = mapped_column(Float, default=180.0, nullable=False)
    sun_hour: Mapped[float] = mapped_column(Float, default=12.0, nullable=False)

    obstruction_x: Mapped[float] = mapped_column(Float, default=-3.2, nullable=False)
    obstruction_z: Mapped[float] = mapped_column(Float, default=-2.2, nullable=False)
    obstruction_height_m: Mapped[float] = mapped_column(Float, default=2.2, nullable=False)

    panels: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    panel_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    system_kw: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    annual_yield_kwh: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    shading_loss_pct: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    saved_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )
