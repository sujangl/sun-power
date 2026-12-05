from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field


class SolarStateProfile(BaseModel):
    state: str
    specific_yield_kwh_per_kw_day: float
    default_tariff_inr_per_kwh: float
    export_tariff_inr_per_kwh: float
    discoms: List[str]


class SolarCalculationRequest(BaseModel):
    state: str = Field(default="Karnataka", max_length=80)
    discom: Optional[str] = Field(default=None, max_length=80)
    property_type: Literal["residential", "commercial"] = "residential"
    system_type: Literal["on_grid", "hybrid", "off_grid"] = "on_grid"
    monthly_bill_inr: float = Field(gt=200, le=500000)
    roof_area_sqft: float = Field(ge=80, le=50000)
    shading_level: Literal["none", "light", "moderate"] = "none"
    panel_wattage_wp: int = Field(default=540, ge=300, le=800)
    tariff_override_inr: Optional[float] = Field(default=None, gt=1.0, le=30.0)
    system_size_override_kw: Optional[float] = Field(default=None, gt=0.5, le=200.0)
    self_consumption_ratio: float = Field(default=0.65, ge=0.2, le=0.95)
    save: bool = True


class SolarCalculationHistoryItem(BaseModel):
    id: str
    state: str
    discom: str
    property_type: str
    system_type: str
    monthly_bill_inr: float
    roof_area_sqft: float
    recommended_kw: float
    net_cost_inr: float
    year1_net_savings_inr: float
    payback_years: float
    total_25yr_savings_inr: float
    result_payload: Dict[str, Any]
    created_at: datetime

    model_config = {"from_attributes": True}


class UsageBillRequest(BaseModel):
    customer_name: str = Field(default="SolarConnect Homeowner", min_length=2, max_length=120)
    state: str = Field(default="Karnataka", max_length=80)
    discom: str = Field(default="BESCOM", max_length=80)
    sanctioned_load_kw: float = Field(default=4.0, ge=1.0, le=100.0)
    solar_capacity_kw: float = Field(default=3.0, ge=0.5, le=100.0)
    total_consumption_kwh: float = Field(default=450.0, ge=20.0, le=50000.0)
    tariff_inr_per_kwh: Optional[float] = Field(default=None, gt=1.0, le=30.0)
