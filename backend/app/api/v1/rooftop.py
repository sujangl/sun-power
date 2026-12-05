import os
import secrets
from pathlib import Path
from typing import Dict, List

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.api.v1.deps import get_current_user
from app.core.database import get_db
from app.models.rooftop import PropertyProfile, SolarDesign
from app.models.user import User
from app.schemas.rooftop import (
    PropertyCreateRequest,
    PropertyResponse,
    SolarDesignCreateRequest,
    SolarDesignResponse,
)

router = APIRouter(tags=["Rooftop & 3D Solar Design"])

ROOFTOP_UPLOAD_DIR = Path("uploads/rooftop")
ALLOWED_ROOFTOP_MIME_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "video/mp4": ".mp4",
    "video/webm": ".webm",
}
MAX_ROOFTOP_UPLOAD_BYTES = 25 * 1024 * 1024


def _compute_suitability(roof_length_m: float, roof_width_m: float, roof_type: str, parapet_height_m: float) -> tuple[float, int]:
    gross_sqm = roof_length_m * roof_width_m
    usable_ratio = 0.78 if roof_type == "flat_rcc" else 0.85
    parapet_penalty = max(0, round((parapet_height_m - 1.0) * 8))
    usable_area_sqft = round(gross_sqm * usable_ratio * 10.7639, 1)
    base_score = 92 if roof_type == "flat_rcc" else 86 if roof_type == "sloped_metal" else 76
    score = max(45, min(98, base_score - parapet_penalty))
    return usable_area_sqft, score


@router.get("/properties", response_model=List[PropertyResponse])
def list_properties(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[PropertyResponse]:
    rows = db.scalars(
        select(PropertyProfile)
        .where(PropertyProfile.user_id == current_user.id)
        .order_by(desc(PropertyProfile.created_at))
    ).all()
    return [PropertyResponse.model_validate(row) for row in rows]


@router.post("/properties", response_model=PropertyResponse, status_code=status.HTTP_201_CREATED)
def create_property(
    payload: PropertyCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PropertyResponse:
    usable_sqft, score = _compute_suitability(
        payload.roof_length_m,
        payload.roof_width_m,
        payload.roof_type,
        payload.parapet_height_m,
    )
    prop = PropertyProfile(
        user_id=current_user.id,
        name=payload.name.strip(),
        property_type=payload.property_type,
        address=payload.address.strip(),
        city=payload.city.strip(),
        state=payload.state.strip(),
        latitude=payload.latitude,
        longitude=payload.longitude,
        roof_length_m=payload.roof_length_m,
        roof_width_m=payload.roof_width_m,
        roof_type=payload.roof_type,
        parapet_height_m=payload.parapet_height_m,
        shading_notes=payload.shading_notes,
        usable_area_sqft=usable_sqft,
        suitability_score=score,
    )
    db.add(prop)
    db.commit()
    db.refresh(prop)
    return PropertyResponse.model_validate(prop)


@router.get("/solar-designs", response_model=List[SolarDesignResponse])
def list_solar_designs(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[SolarDesignResponse]:
    rows = db.scalars(
        select(SolarDesign)
        .where(SolarDesign.user_id == current_user.id)
        .order_by(desc(SolarDesign.created_at))
    ).all()
    return [SolarDesignResponse.model_validate(row) for row in rows]


@router.post("/solar-designs", response_model=SolarDesignResponse, status_code=status.HTTP_201_CREATED)
def create_solar_design(
    payload: SolarDesignCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SolarDesignResponse:
    panel_count = len(payload.panels)
    system_kw = round((panel_count * payload.panel_wattage_wp) / 1000.0, 2)
    tilt_efficiency = max(0.84, 1.0 - abs(payload.tilt_deg - 15.0) * 0.004)
    shade_multiplier = max(0.3, 1.0 - (payload.shading_loss_pct / 100.0))
    annual_yield_kwh = round(system_kw * 4.35 * 365.0 * tilt_efficiency * shade_multiplier, 1)

    design = SolarDesign(
        user_id=current_user.id,
        property_id=payload.property_id,
        title=payload.title.strip(),
        roof_length_m=payload.roof_length_m,
        roof_width_m=payload.roof_width_m,
        roof_type=payload.roof_type,
        panel_wattage_wp=payload.panel_wattage_wp,
        tilt_deg=payload.tilt_deg,
        azimuth_deg=payload.azimuth_deg,
        sun_hour=payload.sun_hour,
        obstruction_x=payload.obstruction_x,
        obstruction_z=payload.obstruction_z,
        obstruction_height_m=payload.obstruction_height_m,
        panels=[p.model_dump() for p in payload.panels],
        panel_count=panel_count,
        system_kw=system_kw,
        annual_yield_kwh=annual_yield_kwh,
        shading_loss_pct=payload.shading_loss_pct,
    )
    db.add(design)
    db.commit()
    db.refresh(design)
    return SolarDesignResponse.model_validate(design)


@router.delete("/solar-designs/{design_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_solar_design(
    design_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    design = db.get(SolarDesign, design_id)
    if not design or design.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Solar design not found.")
    db.delete(design)
    db.commit()


@router.post("/rooftop/uploads")
async def upload_rooftop_media(
    file: UploadFile = File(...),
    _current_user: User = Depends(get_current_user),
) -> Dict[str, str]:
    """Validate and store rooftop site photo or walkthrough video for 3D modeling."""
    if file.content_type not in ALLOWED_ROOFTOP_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported media type. Allowed: JPEG, PNG, WEBP, MP4, WEBM.",
        )
    content = await file.read()
    if len(content) > MAX_ROOFTOP_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File exceeds 25 MB limit.",
        )
    ROOFTOP_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    ext = ALLOWED_ROOFTOP_MIME_TYPES[file.content_type]
    filename = f"{secrets.token_hex(12)}{ext}"
    dest = ROOFTOP_UPLOAD_DIR / filename
    dest.write_bytes(content)
    media_kind = "video" if file.content_type.startswith("video/") else "photo"
    return {
        "url": f"/api/v1/rooftop/media/{filename}",
        "filename": filename,
        "media_type": media_kind,
    }


@router.get("/rooftop/media/{filename}")
def serve_rooftop_media(filename: str) -> FileResponse:
    safe_name = os.path.basename(filename)
    path = ROOFTOP_UPLOAD_DIR / safe_name
    if not path.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Media file not found.")
    return FileResponse(path)
