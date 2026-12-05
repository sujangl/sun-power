from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, Field


class PropertyCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    property_type: Literal["residential", "commercial"] = "residential"
    address: str = Field(min_length=4, max_length=255)
    city: str = Field(default="Bengaluru", max_length=80)
    state: str = Field(default="Karnataka", max_length=80)
    latitude: float = Field(default=12.9716, ge=-90.0, le=90.0)
    longitude: float = Field(default=77.5946, ge=-180.0, le=180.0)
    roof_length_m: float = Field(default=12.0, ge=4.0, le=60.0)
    roof_width_m: float = Field(default=9.0, ge=4.0, le=60.0)
    roof_type: Literal["flat_rcc", "sloped_metal", "tiled"] = "flat_rcc"
    parapet_height_m: float = Field(default=0.9, ge=0.0, le=3.0)
    shading_notes: Optional[str] = Field(default=None, max_length=500)


class PropertyResponse(BaseModel):
    id: str
    user_id: str
    name: str
    property_type: str
    address: str
    city: str
    state: str
    latitude: float
    longitude: float
    roof_length_m: float
    roof_width_m: float
    roof_type: str
    parapet_height_m: float
    shading_notes: Optional[str]
    usable_area_sqft: float
    suitability_score: int
    created_at: datetime

    model_config = {"from_attributes": True}


class PlacedPanelSchema(BaseModel):
    id: str = Field(min_length=1, max_length=64)
    x: float
    z: float
    rotated: bool = False


class SolarDesignCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=140)
    property_id: Optional[str] = None
    roof_length_m: float = Field(ge=4.0, le=60.0)
    roof_width_m: float = Field(ge=4.0, le=60.0)
    roof_type: Literal["flat_rcc", "sloped_metal", "tiled"] = "flat_rcc"
    panel_wattage_wp: int = Field(default=540, ge=300, le=800)
    tilt_deg: float = Field(default=15.0, ge=0.0, le=45.0)
    azimuth_deg: float = Field(default=180.0, ge=0.0, le=360.0)
    sun_hour: float = Field(default=12.0, ge=6.0, le=18.0)
    obstruction_x: float = -3.2
    obstruction_z: float = -2.2
    obstruction_height_m: float = Field(default=2.2, ge=0.0, le=8.0)
    panels: List[PlacedPanelSchema] = Field(default_factory=list, max_length=200)
    shading_loss_pct: float = Field(default=0.0, ge=0.0, le=100.0)


class SolarDesignResponse(BaseModel):
    id: str
    user_id: str
    property_id: Optional[str]
    title: str
    roof_length_m: float
    roof_width_m: float
    roof_type: str
    panel_wattage_wp: int
    tilt_deg: float
    azimuth_deg: float
    sun_hour: float
    obstruction_x: float
    obstruction_z: float
    obstruction_height_m: float
    panels: List[PlacedPanelSchema]
    panel_count: int
    system_kw: float
    annual_yield_kwh: float
    shading_loss_pct: float
    created_at: datetime

    model_config = {"from_attributes": True}
