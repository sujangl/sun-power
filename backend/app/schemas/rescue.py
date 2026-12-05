from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field


class AgentRegisterRequest(BaseModel):
    headline: str = Field(min_length=4, max_length=160)
    experience_years: int = Field(ge=0, le=50)
    supported_vehicles: List[str] = Field(min_length=1)
    specializations: List[str] = Field(min_length=1)
    supported_brands: List[str] = Field(default_factory=list)
    service_city: str = Field(default="Bengaluru", max_length=80)
    service_radius_km: float = Field(default=12.0, ge=2.0, le=80.0)
    working_hours: str = Field(default="07:00 - 23:00", max_length=80)
    current_lat: Optional[float] = Field(default=None, ge=-90.0, le=90.0)
    current_lng: Optional[float] = Field(default=None, ge=-180.0, le=180.0)


class AgentDocumentRequest(BaseModel):
    doc_type: Literal["gov_id", "certification", "workshop_license"]
    doc_number: str = Field(min_length=3, max_length=80)
    file_url: str = Field(min_length=5, max_length=255)


class AgentAvailabilityRequest(BaseModel):
    is_online: bool
    current_lat: Optional[float] = Field(default=None, ge=-90.0, le=90.0)
    current_lng: Optional[float] = Field(default=None, ge=-180.0, le=180.0)


class AgentLocationRequest(BaseModel):
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    active_request_id: Optional[str] = None


class NearbyAgentSummary(BaseModel):
    id: str
    full_name: str
    headline: str
    experience_years: int
    supported_vehicles: List[str]
    specializations: List[str]
    service_city: str
    distance_km: float
    eta_minutes: int
    rating_avg: float
    review_count: int
    verification_status: str
    is_online: bool
    approx_lat: float
    approx_lng: float
    contact_number: str
    demo_location_label: str
    is_demo: bool = False


class RescueCategoryResponse(BaseModel):
    slug: str
    title: str
    description: str
    expected_procedure: str
    required_expertise: str
    safety_notes: str
    base_inspection_fee_inr: float
    travel_fee_per_km_inr: float
    labour_fee_inr: float
    emergency_surcharge_inr: float
    commission_pct: float
    min_charge_inr: float
    is_active: bool

    model_config = {"from_attributes": True}


class RescueCategoryUpdateRequest(BaseModel):
    base_inspection_fee_inr: float = Field(ge=0.0, le=5000.0)
    travel_fee_per_km_inr: float = Field(ge=0.0, le=200.0)
    labour_fee_inr: float = Field(ge=0.0, le=10000.0)
    emergency_surcharge_inr: float = Field(ge=0.0, le=5000.0)
    commission_pct: float = Field(ge=1.0, le=45.0)
    min_charge_inr: float = Field(ge=0.0, le=10000.0)


class RescueRequestCreate(BaseModel):
    category_slug: str = Field(min_length=2, max_length=64)
    vehicle_type: Literal["Electric Scooter", "Electric Bike", "Electric Car", "Other"]
    vehicle_brand: str = Field(min_length=2, max_length=80)
    vehicle_model: str = Field(min_length=1, max_length=80)
    registration_number: Optional[str] = Field(default=None, max_length=32)
    battery_pct: Optional[int] = Field(default=None, ge=0, le=100)
    symptoms: List[str] = Field(default_factory=list)
    description: str = Field(min_length=5, max_length=2000)
    media_urls: List[str] = Field(default_factory=list)
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    location_accuracy_m: Optional[float] = Field(default=None, ge=0.0)
    address: str = Field(min_length=3, max_length=255)
    landmark: Optional[str] = Field(default=None, max_length=140)
    location_notes: Optional[str] = Field(default=None, max_length=500)
    location_consent: bool
    search_radius_km: float = Field(default=15.0, ge=3.0, le=80.0)


class RescueStatusUpdateRequest(BaseModel):
    status: Literal[
        "on_the_way",
        "arrived",
        "diagnosing",
        "in_progress",
        "waiting_parts",
        "completed",
    ]
    note: Optional[str] = Field(default=None, max_length=500)


class QuoteLineItem(BaseModel):
    label: str = Field(min_length=2, max_length=120)
    item_type: Literal["parts", "labour"]
    amount_inr: float = Field(gt=0.0, le=100000.0)


class RescueQuoteCreateRequest(BaseModel):
    request_id: str
    diagnosis_notes: str = Field(min_length=4, max_length=1000)
    line_items: List[QuoteLineItem] = Field(min_length=1)


class RescueQuoteDecisionRequest(BaseModel):
    decision: Literal["approved", "rejected"]


class RescueInvoiceCreateRequest(BaseModel):
    request_id: str
    work_summary: str = Field(min_length=4, max_length=1500)
    before_photos: List[str] = Field(default_factory=list)
    after_photos: List[str] = Field(default_factory=list)
    payment_method: Literal["online", "upi", "cash"] = "online"


class RescuePaymentOrderRequest(BaseModel):
    invoice_id: str


class RescuePaymentVerifyRequest(BaseModel):
    order_id: str
    payment_id: str
    signature: str


class RescueMessageRequest(BaseModel):
    message_text: str = Field(min_length=1, max_length=1000)


class RescueReviewRequest(BaseModel):
    request_id: str
    rating: int = Field(ge=1, le=5)
    comment: Optional[str] = Field(default=None, max_length=1000)


class RescueDisputeRequest(BaseModel):
    request_id: str
    reason: str = Field(min_length=5, max_length=1000)


class AdminVerifyAgentRequest(BaseModel):
    verification_status: Literal["approved", "rejected", "suspended"]
    reviewer_notes: Optional[str] = Field(default=None, max_length=500)


class AdminDisputeResolveRequest(BaseModel):
    status: Literal["resolved_refund", "dismissed"]
    admin_notes: Optional[str] = Field(default=None, max_length=500)
    refund_amount_inr: float = Field(default=0.0, ge=0.0)


class RescuePayoutRequest(BaseModel):
    amount_inr: float = Field(gt=50.0, le=1000000.0)
    upi_or_bank: str = Field(min_length=4, max_length=120)


class RescueStatusResponse(BaseModel):
    id: str
    status: str
    note: Optional[str]
    created_at: datetime
    model_config = {"from_attributes": True}
