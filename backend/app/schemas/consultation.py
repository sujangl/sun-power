from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, Field


class AvailabilitySlot(BaseModel):
    day: str = Field(min_length=2, max_length=24)
    start_time: str = Field(min_length=4, max_length=12)
    end_time: str = Field(min_length=4, max_length=12)


class ExpertProfileResponse(BaseModel):
    id: str
    user_id: str
    full_name: str
    headline: str
    bio: str
    specialty: str
    experience_years: int
    languages: List[str]
    city: str
    state: str
    consultation_fee_inr: float
    availability_slots: List[AvailabilitySlot]
    rating_avg: float
    review_count: int
    is_verified: bool


class ExpertUpdateRequest(BaseModel):
    headline: str = Field(min_length=4, max_length=160)
    bio: str = Field(min_length=10, max_length=2000)
    specialty: str = Field(min_length=3, max_length=120)
    experience_years: int = Field(ge=1, le=50)
    languages: List[str] = Field(min_length=1)
    consultation_fee_inr: float = Field(ge=0.0, le=25000.0)
    availability_slots: List[AvailabilitySlot] = Field(default_factory=list)


class ConsultationCreateRequest(BaseModel):
    expert_id: str
    property_id: Optional[str] = None
    scheduled_date: str = Field(min_length=8, max_length=20)
    scheduled_slot: str = Field(min_length=3, max_length=40)
    topic: str = Field(min_length=3, max_length=160)
    notes: Optional[str] = Field(default=None, max_length=1000)


class ConsultationActionRequest(BaseModel):
    status: Literal["confirmed", "completed", "cancelled"]
    expert_summary: Optional[str] = Field(default=None, max_length=1500)


class ConsultationReviewRequest(BaseModel):
    rating: int = Field(ge=1, le=5)
    review_comment: Optional[str] = Field(default=None, max_length=1000)


class ConsultationResponse(BaseModel):
    id: str
    customer_id: str
    customer_name: str
    expert_id: str
    expert_name: str
    expert_specialty: str
    property_id: Optional[str]
    scheduled_date: str
    scheduled_slot: str
    topic: str
    notes: Optional[str]
    status: str
    meeting_link: str
    expert_summary: Optional[str]
    rating: Optional[int]
    review_comment: Optional[str]
    created_at: datetime
