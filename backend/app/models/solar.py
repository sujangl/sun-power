from datetime import datetime
from typing import Any, Dict, Optional

from sqlalchemy import DateTime, Float, ForeignKey, JSON, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, generate_uuid, utc_now


class SolarCalculation(Base):
    """Persisted solar ROI & sizing calculation run."""

    __tablename__ = "solar_calculations"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=generate_uuid)
    user_id: Mapped[Optional[str]] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="SET NULL"), index=True, nullable=True
    )
    state: Mapped[str] = mapped_column(String(80), nullable=False)
    discom: Mapped[str] = mapped_column(String(80), nullable=False)
    property_type: Mapped[str] = mapped_column(String(32), nullable=False)
    system_type: Mapped[str] = mapped_column(String(32), nullable=False)

    monthly_bill_inr: Mapped[float] = mapped_column(Float, nullable=False)
    roof_area_sqft: Mapped[float] = mapped_column(Float, nullable=False)
    recommended_kw: Mapped[float] = mapped_column(Float, nullable=False)
    net_cost_inr: Mapped[float] = mapped_column(Float, nullable=False)
    year1_net_savings_inr: Mapped[float] = mapped_column(Float, nullable=False)
    payback_years: Mapped[float] = mapped_column(Float, nullable=False)
    total_25yr_savings_inr: Mapped[float] = mapped_column(Float, nullable=False)

    input_payload: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False)
    result_payload: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, nullable=False
    )
