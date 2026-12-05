from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class VendorResponse(BaseModel):
    id: str
    user_id: str
    company_name: str
    city: str
    state: str
    mnre_empanelled: bool
    warranty_years: int
    price_per_kw_inr: float
    panel_brands: List[str]
    rating_avg: float
    is_verified: bool


class QuotationCreateRequest(BaseModel):
    vendor_id: str
    system_kw: float = Field(gt=0.5, le=200.0)
    notes: Optional[str] = Field(default=None, max_length=600)


class QuotationRespondRequest(BaseModel):
    quoted_total_inr: float = Field(gt=1000.0)
    inverter_brand: str = Field(min_length=2, max_length=80)


class QuotationResponse(BaseModel):
    id: str
    customer_id: str
    customer_name: str
    vendor_id: str
    vendor_name: str
    system_kw: float
    notes: Optional[str]
    quoted_total_inr: Optional[float]
    inverter_brand: Optional[str]
    status: str
    created_at: datetime


class InstallationStageUpdateRequest(BaseModel):
    current_stage: int = Field(ge=1, le=13)
    stage_notes: Optional[str] = Field(default=None, max_length=500)


class InstallationResponse(BaseModel):
    id: str
    title: str
    system_kw: float
    current_stage: int
    stage_name: str
    stage_notes: Optional[str]
    vendor_name: str
    customer_name: str


class SchemeEligibilityRequest(BaseModel):
    property_type: str = "residential"
    system_kw: float = Field(gt=0.5, le=100.0)
    state: str = "Karnataka"


class CollectiveCreateRequest(BaseModel):
    name: str = Field(min_length=3, max_length=140)
    locality: str = Field(min_length=2, max_length=120)
    city: str = Field(default="Bengaluru", max_length=80)
    initial_kw: float = Field(default=3.0, gt=0.5, le=50.0)


class CollectiveJoinRequest(BaseModel):
    kw_demand: float = Field(default=3.0, gt=0.5, le=50.0)


class CollectiveResponse(BaseModel):
    id: str
    name: str
    locality: str
    city: str
    member_count: int
    aggregate_kw: float
    estimated_discount_pct: int
    joined: bool
