from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, Field


class EVChargerCreateRequest(BaseModel):
    title: str = Field(min_length=3, max_length=140)
    connector_type: Literal["Type 2", "CCS2", "Bharat AC-001", "16A Socket"]
    power_kw: float = Field(gt=1.0, le=350.0)
    price_per_kwh_inr: float = Field(gt=1.0, le=100.0)
    price_per_hour_inr: float = Field(default=0.0, ge=0.0, le=1000.0)
    city: str = Field(default="Bengaluru", max_length=80)
    locality: str = Field(min_length=2, max_length=120)
    full_address: str = Field(min_length=5, max_length=255)
    latitude: float = Field(default=12.9716, ge=-90.0, le=90.0)
    longitude: float = Field(default=77.5946, ge=-180.0, le=180.0)
    amenities: List[str] = Field(default_factory=list)
    availability_hours: str = Field(default="07:00 - 22:00", max_length=80)


class EVChargerUpdateRequest(BaseModel):
    is_available: Optional[bool] = None
    price_per_kwh_inr: Optional[float] = Field(default=None, gt=1.0, le=100.0)
    availability_hours: Optional[str] = Field(default=None, max_length=80)


class EVChargerResponse(BaseModel):
    id: str
    host_id: str
    host_name: str
    title: str
    connector_type: str
    power_kw: float
    price_per_kwh_inr: float
    price_per_hour_inr: float
    city: str
    locality: str
    full_address: Optional[str]
    latitude: float
    longitude: float
    amenities: List[str]
    availability_hours: str
    qr_token: str
    is_available: bool
    is_verified: bool
    distance_km: Optional[float] = None


class ChargerBookingCreateRequest(BaseModel):
    charger_id: str
    booking_date: str = Field(min_length=8, max_length=20)
    time_slot: str = Field(min_length=3, max_length=40)
    duration_hours: float = Field(default=2.0, gt=0.25, le=12.0)
    estimated_kwh: float = Field(gt=1.0, le=200.0)


class ChargerBookingActionRequest(BaseModel):
    action: Literal["confirm", "decline", "start_session", "complete_session", "cancel"]
    actual_kwh_delivered: Optional[float] = Field(default=None, gt=0.0, le=300.0)


class ChargerBookingResponse(BaseModel):
    id: str
    charger_id: str
    charger_title: str
    connector_type: str
    locality: str
    revealed_address: Optional[str]
    driver_id: str
    driver_name: str
    host_id: str
    host_name: str
    booking_date: str
    time_slot: str
    duration_hours: float
    estimated_kwh: float
    gross_amount_inr: float
    platform_fee_inr: float
    host_net_inr: float
    payment_status: str
    status: str
    actual_kwh_delivered: Optional[float]
    created_at: datetime


class PaymentOrderRequest(BaseModel):
    booking_id: str


class PaymentOrderResponse(BaseModel):
    transaction_id: str
    booking_id: str
    order_id: str
    amount_inr: float
    currency: str
    mode: str
    sandbox_payment_id: str
    sandbox_signature: str


class PaymentVerifyRequest(BaseModel):
    order_id: str
    payment_id: str
    signature: str


class PaymentReceiptResponse(BaseModel):
    transaction_id: str
    booking_id: str
    order_id: str
    payment_id: str
    amount_inr: float
    status: str
    receipt_number: str


class PayoutRequestPayload(BaseModel):
    amount_inr: float = Field(gt=50.0, le=1000000.0)
    upi_or_bank: str = Field(min_length=4, max_length=120)


class HostEarningsResponse(BaseModel):
    gross_earnings_inr: float
    platform_fees_inr: float
    net_earnings_inr: float
    total_payouts_requested_inr: float
    available_balance_inr: float
    completed_sessions: int
    payout_history: List[dict]
