import os
import secrets
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    Query,
    UploadFile,
    WebSocket,
    WebSocketDisconnect,
    status,
)
from fastapi.responses import FileResponse
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.api.v1.deps import get_current_user, require_roles
from app.core.config import get_settings
from app.core.database import get_db
from app.models.rescue import (
    EVAgentPayout,
    EVAssistanceOffer,
    EVAssistanceRequest,
    EVAssistanceStatusHistory,
    EVRescuePayment,
    EVServiceCategory,
    EVServiceDispute,
    EVServiceInvoice,
    EVServiceMessage,
    EVServiceQuote,
    EVServiceReview,
    ServiceAgentDocument,
    ServiceAgentProfile,
)
from app.models.user import User, UserRole
from app.schemas.rescue import (
    AgentAvailabilityRequest,
    AgentDocumentRequest,
    AgentLocationRequest,
    AgentRegisterRequest,
    NearbyAgentSummary,
    RescueCategoryResponse,
    RescueDisputeRequest,
    RescueInvoiceCreateRequest,
    RescueMessageRequest,
    RescuePaymentOrderRequest,
    RescuePaymentVerifyRequest,
    RescuePayoutRequest,
    RescueQuoteCreateRequest,
    RescueQuoteDecisionRequest,
    RescueRequestCreate,
    RescueReviewRequest,
    RescueStatusUpdateRequest,
)
from app.services.payments import (
    compute_hmac_signature,
    create_sandbox_order_id,
    create_sandbox_payment_id,
    verify_hmac_signature,
)
from app.services.rescue_service import (
    accept_request_atomically,
    agent_matches_request,
    compute_rescue_estimate,
    detect_safety_hazard,
    estimate_eta_minutes,
    haversine_km,
    rescue_ws_manager,
)

router = APIRouter(prefix="/rescue", tags=["EV Rescue — Roadside Assistance"])

UPLOAD_DIR = Path("uploads/rescue")
ALLOWED_MIME_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "video/mp4": ".mp4",
    "video/webm": ".webm",
}
MAX_UPLOAD_BYTES = 10 * 1024 * 1024
TERMINAL_STATUSES = {"completed", "confirmed", "paid", "cancelled", "expired"}


def _get_agent_profile_or_404(db: Session, user_id: str) -> ServiceAgentProfile:
    prof = db.scalar(select(ServiceAgentProfile).where(ServiceAgentProfile.user_id == user_id))
    if not prof:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Service agent profile not found. Please register as a rescue agent first.",
        )
    return prof


def _serialize_request(
    req: EVAssistanceRequest,
    db: Session,
    *,
    include_exact_location: bool,
) -> Dict[str, Any]:
    agent_info = None
    if req.assigned_agent_id:
        ag = db.get(ServiceAgentProfile, req.assigned_agent_id)
        if ag:
            dist = (
                haversine_km(req.latitude, req.longitude, ag.current_lat, ag.current_lng)
                if (ag.current_lat is not None and ag.current_lng is not None)
                else None
            )
            agent_info = {
                "id": ag.id,
                "full_name": ag.user.full_name if ag.user else "Verified Technician",
                "headline": ag.headline,
                "rating_avg": ag.rating_avg,
                "review_count": ag.review_count,
                "verification_status": ag.verification_status,
                "current_lat": ag.current_lat if req.status not in TERMINAL_STATUSES else None,
                "current_lng": ag.current_lng if req.status not in TERMINAL_STATUSES else None,
                "location_updated_at": (
                    ag.location_updated_at.isoformat()
                    if (ag.location_updated_at and req.status not in TERMINAL_STATUSES)
                    else None
                ),
                "distance_km": dist,
                "eta_minutes": estimate_eta_minutes(dist) if dist is not None else None,
                "contact_number": (ag.user.phone if (ag.user and ag.user.phone) else "+91-80-4920-1100"),
            }

    quotes = db.scalars(
        select(EVServiceQuote)
        .where(EVServiceQuote.request_id == req.id)
        .order_by(desc(EVServiceQuote.created_at))
    ).all()
    invoice = db.scalar(select(EVServiceInvoice).where(EVServiceInvoice.request_id == req.id))
    review = db.scalar(select(EVServiceReview).where(EVServiceReview.request_id == req.id))

    return {
        "id": req.id,
        "customer_id": req.customer_id,
        "customer_name": req.customer.full_name if req.customer else "EV Owner",
        "category_slug": req.category_slug,
        "vehicle_type": req.vehicle_type,
        "vehicle_brand": req.vehicle_brand,
        "vehicle_model": req.vehicle_model,
        "registration_number": req.registration_number,
        "battery_pct": req.battery_pct,
        "symptoms": req.symptoms,
        "description": req.description,
        "media_urls": req.media_urls,
        "latitude": req.latitude if include_exact_location else round(req.latitude, 2),
        "longitude": req.longitude if include_exact_location else round(req.longitude, 2),
        "location_accuracy_m": req.location_accuracy_m if include_exact_location else None,
        "address": req.address if include_exact_location else "Approximate area (revealed after acceptance)",
        "landmark": req.landmark,
        "location_notes": req.location_notes if include_exact_location else None,
        "search_radius_km": req.search_radius_km,
        "estimated_fee_inr": req.estimated_fee_inr,
        "hazard_flagged": req.hazard_flagged,
        "status": req.status,
        "assigned_agent_id": req.assigned_agent_id,
        "assigned_agent": agent_info,
        "expires_at": req.expires_at.isoformat(),
        "created_at": req.created_at.isoformat(),
        "quotes": [
            {
                "id": q.id,
                "diagnosis_notes": q.diagnosis_notes,
                "line_items": q.line_items,
                "parts_total_inr": q.parts_total_inr,
                "labour_total_inr": q.labour_total_inr,
                "total_additional_inr": q.total_additional_inr,
                "status": q.status,
            }
            for q in quotes
        ],
        "invoice": (
            {
                "id": invoice.id,
                "inspection_fee_inr": invoice.inspection_fee_inr,
                "travel_fee_inr": invoice.travel_fee_inr,
                "labour_fee_inr": invoice.labour_fee_inr,
                "parts_fee_inr": invoice.parts_fee_inr,
                "emergency_surcharge_inr": invoice.emergency_surcharge_inr,
                "gross_total_inr": invoice.gross_total_inr,
                "commission_pct": invoice.commission_pct,
                "platform_commission_inr": invoice.platform_commission_inr,
                "agent_net_inr": invoice.agent_net_inr,
                "work_summary": invoice.work_summary,
                "before_photos": invoice.before_photos,
                "after_photos": invoice.after_photos,
                "payment_method": invoice.payment_method,
                "payment_status": invoice.payment_status,
                "receipt_number": invoice.receipt_number,
            }
            if invoice
            else None
        ),
        "review": (
            {"rating": review.rating, "comment": review.comment}
            if review
            else None
        ),
    }


@router.get("/categories", response_model=List[RescueCategoryResponse])
def list_rescue_categories(db: Session = Depends(get_db)) -> List[RescueCategoryResponse]:
    rows = db.scalars(
        select(EVServiceCategory).where(EVServiceCategory.is_active.is_(True))
    ).all()
    return [RescueCategoryResponse.model_validate(r) for r in rows]


@router.post("/estimate")
def get_fee_estimate(
    category_slug: str = Query(...),
    distance_km: float = Query(default=4.0, ge=0.5, le=80.0),
    is_emergency: bool = Query(default=True),
    db: Session = Depends(get_db),
) -> Dict[str, float]:
    cat = db.scalar(select(EVServiceCategory).where(EVServiceCategory.slug == category_slug))
    if not cat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service category not found.")
    return compute_rescue_estimate(cat, distance_km=distance_km, is_emergency=is_emergency)


@router.get("/agents/nearby", response_model=List[NearbyAgentSummary])
def discover_nearby_agents(
    lat: float = Query(..., ge=-90.0, le=90.0),
    lng: float = Query(..., ge=-180.0, le=180.0),
    vehicle_type: Optional[str] = Query(default=None),
    category_slug: Optional[str] = Query(default=None),
    radius_km: float = Query(default=15.0, ge=1.0, le=80.0),
    db: Session = Depends(get_db),
) -> List[NearbyAgentSummary]:
    """Find verified, online EV Rescue agents matching location, vehicle type, and expertise."""
    agents = db.scalars(
        select(ServiceAgentProfile).where(
            ServiceAgentProfile.verification_status == "approved",
            ServiceAgentProfile.is_online.is_(True),
        )
    ).all()

    matched: List[NearbyAgentSummary] = []
    for ag in agents:
        ok, dist = agent_matches_request(
            ag,
            customer_lat=lat,
            customer_lng=lng,
            vehicle_type=vehicle_type or "Other",
            category_slug=category_slug or "all",
            max_radius_km=radius_km,
        )
        if not ok:
            continue
        ag_lat = round(ag.current_lat or lat, 4)
        ag_lng = round(ag.current_lng or lng, 4)
        matched.append(
            NearbyAgentSummary(
                id=ag.id,
                full_name=ag.user.full_name if ag.user else "Verified Technician",
                headline=ag.headline,
                experience_years=ag.experience_years,
                supported_vehicles=ag.supported_vehicles,
                specializations=ag.specializations,
                service_city=ag.service_city,
                distance_km=dist,
                eta_minutes=estimate_eta_minutes(dist),
                rating_avg=ag.rating_avg,
                review_count=ag.review_count,
                verification_status=ag.verification_status,
                is_online=ag.is_online,
                approx_lat=ag_lat,
                approx_lng=ag_lng,
                contact_number=(ag.user.phone if (ag.user and ag.user.phone) else "+91-80-4920-1100"),
                demo_location_label=f"{dist} km from your pin ({ag.service_city})",
                is_demo=False,
            )
        )

    # In development/demo mode, ensure at least 6 nearby technicians within 1-2 km
    # around any customer GPS pin so users testing from any city/location see multiple
    # local coordinates and contact numbers.
    if get_settings().environment == "development" and len(matched) < 6:
        existing_phones = {a.contact_number for a in matched if a.contact_number}
        demo_offsets = [
            ("demo-agent-1", "Karthik Gowda (Demo Unit)", "Mobile EV Battery & HV Specialist", 6, 0.004, 0.004, "+91-98450-11007", 4.9, 31),
            ("demo-agent-2", "Raghavendra EV Assist (Demo Unit)", "2W/4W Tyre, Brake & Controller Rescue", 5, -0.006, 0.005, "+91-98450-22014", 4.8, 19),
            ("demo-agent-3", "Priya Mobile EV Van (Demo Unit)", "Portable DC Fast Top-Up & Flatbed Triage", 7, 0.008, -0.007, "+91-98450-33021", 4.7, 22),
            ("demo-agent-4", "Arjun Rapid EV Care (Demo Unit)", "Scooter & Motorcycle On-Spot Diagnostics", 4, -0.010, -0.006, "+91-98450-44038", 4.8, 27),
            ("demo-agent-5", "Vikram Charge & Tyre Unit (Demo Unit)", "Express Puncture, BMS Reset & 12V Jump", 5, 0.011, 0.009, "+91-98450-55042", 4.9, 41),
            ("demo-agent-6", "Sneha EV Roadside Hub (Demo Unit)", "All-EV Motor, Wiring & Emergency Tow", 8, -0.005, -0.013, "+91-98450-66059", 4.8, 35),
        ]
        for did, name, headline, exp, dlat, dlng, phone, rating, revs in demo_offsets:
            if len(matched) >= 6:
                break
            if phone in existing_phones:
                continue
            d_lat = round(max(-89.9, min(89.9, lat + dlat)), 5)
            d_lng = round(max(-179.9, min(179.9, lng + dlng)), 5)
            dist = haversine_km(lat, lng, d_lat, d_lng)
            if dist <= radius_km:
                existing_phones.add(phone)
                matched.append(
                    NearbyAgentSummary(
                        id=did,
                        full_name=name,
                        headline=headline,
                        experience_years=exp,
                        supported_vehicles=[vehicle_type or "Electric Scooter", "Electric Bike", "Electric Car"],
                        specializations=[category_slug or "battery-assistance"],
                        service_city="Nearby Zone",
                        distance_km=dist,
                        eta_minutes=estimate_eta_minutes(dist),
                        rating_avg=rating,
                        review_count=revs,
                        verification_status="approved",
                        is_online=True,
                        approx_lat=d_lat,
                        approx_lng=d_lng,
                        contact_number=phone,
                        demo_location_label=f"Demo dispatch point ({dist} km away)",
                        is_demo=True,
                    )
                )

    matched.sort(key=lambda item: item.distance_km)
    return matched


@router.post("/agents/register", status_code=status.HTTP_201_CREATED)
def register_service_agent(
    payload: AgentRegisterRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Register or update an EV Rescue Service Agent profile (requires Admin verification before jobs)."""
    roles = list(current_user.roles or [])
    if UserRole.RESCUE_AGENT.value not in roles:
        roles.append(UserRole.RESCUE_AGENT.value)
        current_user.roles = roles

    existing = db.scalar(
        select(ServiceAgentProfile).where(ServiceAgentProfile.user_id == current_user.id)
    )
    if existing:
        existing.headline = payload.headline.strip()
        existing.experience_years = payload.experience_years
        existing.supported_vehicles = payload.supported_vehicles
        existing.specializations = payload.specializations
        existing.supported_brands = payload.supported_brands
        existing.service_city = payload.service_city.strip()
        existing.service_radius_km = payload.service_radius_km
        existing.working_hours = payload.working_hours.strip()
        if payload.current_lat is not None and payload.current_lng is not None:
            existing.current_lat = payload.current_lat
            existing.current_lng = payload.current_lng
            existing.location_updated_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(existing)
        prof = existing
    else:
        prof = ServiceAgentProfile(
            user_id=current_user.id,
            headline=payload.headline.strip(),
            experience_years=payload.experience_years,
            supported_vehicles=payload.supported_vehicles,
            specializations=payload.specializations,
            supported_brands=payload.supported_brands,
            service_city=payload.service_city.strip(),
            service_radius_km=payload.service_radius_km,
            working_hours=payload.working_hours.strip(),
            verification_status="pending",
            is_online=False,
            current_lat=payload.current_lat,
            current_lng=payload.current_lng,
            location_updated_at=datetime.now(timezone.utc) if payload.current_lat is not None else None,
        )
        db.add(prof)
        db.commit()
        db.refresh(prof)

    return {
        "id": prof.id,
        "user_id": prof.user_id,
        "full_name": current_user.full_name,
        "headline": prof.headline,
        "verification_status": prof.verification_status,
        "is_online": prof.is_online,
        "service_radius_km": prof.service_radius_km,
    }


@router.get("/agents/profile")
def get_my_agent_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    prof = _get_agent_profile_or_404(db, current_user.id)
    docs = db.scalars(
        select(ServiceAgentDocument).where(ServiceAgentDocument.agent_id == prof.id)
    ).all()
    return {
        "id": prof.id,
        "user_id": prof.user_id,
        "full_name": current_user.full_name,
        "headline": prof.headline,
        "experience_years": prof.experience_years,
        "supported_vehicles": prof.supported_vehicles,
        "specializations": prof.specializations,
        "supported_brands": prof.supported_brands,
        "service_city": prof.service_city,
        "service_radius_km": prof.service_radius_km,
        "working_hours": prof.working_hours,
        "verification_status": prof.verification_status,
        "is_online": prof.is_online,
        "current_lat": prof.current_lat,
        "current_lng": prof.current_lng,
        "location_updated_at": prof.location_updated_at.isoformat() if prof.location_updated_at else None,
        "rating_avg": prof.rating_avg,
        "review_count": prof.review_count,
        "total_jobs": prof.total_jobs,
        "documents": [
            {
                "id": d.id,
                "doc_type": d.doc_type,
                "doc_number": d.doc_number,
                "file_url": d.file_url,
                "status": d.status,
                "reviewer_notes": d.reviewer_notes,
            }
            for d in docs
        ],
    }


@router.post("/agents/documents", status_code=status.HTTP_201_CREATED)
def submit_agent_document(
    payload: AgentDocumentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    prof = _get_agent_profile_or_404(db, current_user.id)
    doc = ServiceAgentDocument(
        agent_id=prof.id,
        doc_type=payload.doc_type,
        doc_number=payload.doc_number.strip(),
        file_url=payload.file_url.strip(),
        status="pending",
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return {
        "id": doc.id,
        "doc_type": doc.doc_type,
        "doc_number": doc.doc_number,
        "status": doc.status,
    }


@router.patch("/agents/availability")
def toggle_agent_availability(
    payload: AgentAvailabilityRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    prof = _get_agent_profile_or_404(db, current_user.id)
    if payload.is_online and prof.verification_status != "approved":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account verification must be approved by an administrator before going online.",
        )
    prof.is_online = payload.is_online
    if payload.current_lat is not None and payload.current_lng is not None:
        prof.current_lat = payload.current_lat
        prof.current_lng = payload.current_lng
        prof.location_updated_at = datetime.now(timezone.utc)
    db.commit()
    return {"is_online": prof.is_online, "verification_status": prof.verification_status}


@router.post("/agents/location")
async def update_agent_live_location(
    payload: AgentLocationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Persist real GPS coordinates from the agent's browser/device and broadcast over WebSocket."""
    prof = _get_agent_profile_or_404(db, current_user.id)
    now = datetime.now(timezone.utc)
    prof.current_lat = payload.latitude
    prof.current_lng = payload.longitude
    prof.location_updated_at = now
    db.commit()

    if payload.active_request_id:
        req = db.get(EVAssistanceRequest, payload.active_request_id)
        if req and req.assigned_agent_id == prof.id and req.status not in TERMINAL_STATUSES:
            dist = haversine_km(req.latitude, req.longitude, payload.latitude, payload.longitude)
            await rescue_ws_manager.broadcast(
                req.id,
                {
                    "type": "location_update",
                    "request_id": req.id,
                    "agent_lat": payload.latitude,
                    "agent_lng": payload.longitude,
                    "distance_km": dist,
                    "eta_minutes": estimate_eta_minutes(dist),
                    "location_updated_at": now.isoformat(),
                    "status": req.status,
                },
            )
    return {
        "latitude": prof.current_lat,
        "longitude": prof.current_lng,
        "location_updated_at": now.isoformat(),
    }


@router.post("/uploads")
async def upload_rescue_media(
    file: UploadFile = File(...),
    _current_user: User = Depends(get_current_user),
) -> Dict[str, str]:
    """Validate and store customer/agent photo or video proof securely."""
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported media type. Allowed: JPEG, PNG, WEBP, MP4, WEBM.",
        )
    content = await file.read()
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File exceeds 10 MB limit.",
        )
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    ext = ALLOWED_MIME_TYPES[file.content_type]
    filename = f"{secrets.token_hex(12)}{ext}"
    dest = UPLOAD_DIR / filename
    dest.write_bytes(content)
    return {"url": f"/api/v1/rescue/media/{filename}", "filename": filename}


@router.get("/media/{filename}")
def serve_rescue_media(filename: str) -> FileResponse:
    safe_name = os.path.basename(filename)
    path = UPLOAD_DIR / safe_name
    if not path.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Media file not found.")
    return FileResponse(path)


@router.post("/requests", status_code=status.HTTP_201_CREATED)
def create_assistance_request(
    payload: RescueRequestCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Create a customer EV Rescue SOS request and dispatch offers to matching verified online agents."""
    if not payload.location_consent:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Explicit location-sharing consent is required to dispatch roadside assistance.",
        )

    cat = db.scalar(select(EVServiceCategory).where(EVServiceCategory.slug == payload.category_slug))
    if not cat or not cat.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service category not found.")

    hazard = detect_safety_hazard(payload.symptoms, payload.description, payload.category_slug)
    estimate = compute_rescue_estimate(cat, distance_km=4.0, is_emergency=True)

    req = EVAssistanceRequest(
        customer_id=current_user.id,
        category_slug=payload.category_slug,
        vehicle_type=payload.vehicle_type,
        vehicle_brand=payload.vehicle_brand.strip(),
        vehicle_model=payload.vehicle_model.strip(),
        registration_number=payload.registration_number.strip() if payload.registration_number else None,
        battery_pct=payload.battery_pct,
        symptoms=payload.symptoms,
        description=payload.description.strip(),
        media_urls=payload.media_urls,
        latitude=payload.latitude,
        longitude=payload.longitude,
        location_accuracy_m=payload.location_accuracy_m,
        address=payload.address.strip(),
        landmark=payload.landmark.strip() if payload.landmark else None,
        location_notes=payload.location_notes.strip() if payload.location_notes else None,
        location_consent=True,
        search_radius_km=payload.search_radius_km,
        estimated_fee_inr=estimate["gross_total_inr"],
        hazard_flagged=hazard,
        status="searching",
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=15),
    )
    db.add(req)
    db.flush()

    db.add(
        EVAssistanceStatusHistory(
            request_id=req.id,
            actor_user_id=current_user.id,
            from_status=None,
            to_status="searching",
            note="SOS request submitted; dispatching to nearby verified agents.",
        )
    )

    # Dispatch offers to verified online agents within radius
    candidates = db.scalars(
        select(ServiceAgentProfile).where(
            ServiceAgentProfile.verification_status == "approved",
            ServiceAgentProfile.is_online.is_(True),
        )
    ).all()
    dispatched_count = 0
    for ag in candidates:
        if ag.user_id == current_user.id:
            continue
        ok, dist = agent_matches_request(
            ag,
            customer_lat=req.latitude,
            customer_lng=req.longitude,
            vehicle_type=req.vehicle_type,
            category_slug=req.category_slug,
            max_radius_km=req.search_radius_km,
        )
        if ok:
            db.add(
                EVAssistanceOffer(
                    request_id=req.id,
                    agent_id=ag.id,
                    distance_km=dist,
                    status="pending",
                )
            )
            dispatched_count += 1

    db.commit()
    db.refresh(req)
    data = _serialize_request(req, db, include_exact_location=True)
    data["dispatched_agents_count"] = dispatched_count
    data["price_estimate"] = estimate
    return data


@router.get("/requests")
def list_my_requests(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    agent_prof = db.scalar(
        select(ServiceAgentProfile).where(ServiceAgentProfile.user_id == current_user.id)
    )
    rows = db.scalars(
        select(EVAssistanceRequest)
        .where(
            (EVAssistanceRequest.customer_id == current_user.id)
            | (
                EVAssistanceRequest.assigned_agent_id == agent_prof.id
                if agent_prof
                else False
            )
        )
        .order_by(desc(EVAssistanceRequest.created_at))
    ).all()
    return [_serialize_request(r, db, include_exact_location=True) for r in rows]


@router.get("/requests/nearby")
def list_nearby_agent_requests(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    """Return pending SOS offers for a verified, online service agent (exact location masked until accept)."""
    prof = _get_agent_profile_or_404(db, current_user.id)
    if prof.verification_status != "approved":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only admin-verified agents can view nearby assistance requests.",
        )
    if not prof.is_online:
        return []

    offers = db.scalars(
        select(EVAssistanceOffer)
        .where(
            EVAssistanceOffer.agent_id == prof.id,
            EVAssistanceOffer.status == "pending",
        )
        .order_by(desc(EVAssistanceOffer.created_at))
    ).all()

    results = []
    for offer in offers:
        req = db.get(EVAssistanceRequest, offer.request_id)
        if not req or req.status != "searching":
            continue
        item = _serialize_request(req, db, include_exact_location=False)
        item["offer_distance_km"] = offer.distance_km
        results.append(item)
    return results


@router.get("/requests/{request_id}")
def get_request_detail(
    request_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    req = db.get(EVAssistanceRequest, request_id)
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assistance request not found.")

    agent_prof = db.scalar(
        select(ServiceAgentProfile).where(ServiceAgentProfile.user_id == current_user.id)
    )
    is_customer = req.customer_id == current_user.id
    is_assigned_agent = bool(agent_prof and req.assigned_agent_id == agent_prof.id)
    is_admin = UserRole.ADMIN.value in (current_user.roles or [])

    if not (is_customer or is_assigned_agent or is_admin):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access this customer's exact location or request details.",
        )

    return _serialize_request(req, db, include_exact_location=True)


@router.post("/requests/{request_id}/expand-radius")
def expand_request_radius(
    request_id: str,
    radius_km: float = Query(default=30.0, ge=5.0, le=80.0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    req = db.get(EVAssistanceRequest, request_id)
    if not req or req.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Request not found.")
    if req.status not in ("searching", "expired"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Request is no longer searching.")

    req.search_radius_km = radius_km
    req.status = "searching"
    req.expires_at = datetime.now(timezone.utc) + timedelta(minutes=15)

    existing_agent_ids = {
        o.agent_id
        for o in db.scalars(select(EVAssistanceOffer).where(EVAssistanceOffer.request_id == req.id)).all()
    }
    candidates = db.scalars(
        select(ServiceAgentProfile).where(
            ServiceAgentProfile.verification_status == "approved",
            ServiceAgentProfile.is_online.is_(True),
        )
    ).all()
    newly_dispatched = 0
    for ag in candidates:
        if ag.id in existing_agent_ids or ag.user_id == current_user.id:
            continue
        ok, dist = agent_matches_request(
            ag,
            customer_lat=req.latitude,
            customer_lng=req.longitude,
            vehicle_type=req.vehicle_type,
            category_slug=req.category_slug,
            max_radius_km=radius_km,
        )
        if ok:
            db.add(EVAssistanceOffer(request_id=req.id, agent_id=ag.id, distance_km=dist, status="pending"))
            newly_dispatched += 1

    db.commit()
    db.refresh(req)
    data = _serialize_request(req, db, include_exact_location=True)
    data["dispatched_agents_count"] = newly_dispatched
    return data


@router.post("/requests/{request_id}/accept")
async def accept_rescue_request(
    request_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Atomically assign an SOS request to a single verified online service agent."""
    prof = _get_agent_profile_or_404(db, current_user.id)
    if prof.verification_status != "approved":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Unverified or suspended agents cannot accept rescue jobs.",
        )
    if not prof.is_online:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Go online before accepting assistance requests.",
        )

    won = accept_request_atomically(db, request_id=request_id, agent=prof)
    if not won:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This request has already been assigned to another agent, cancelled, or expired.",
        )

    req = db.get(EVAssistanceRequest, request_id)
    await rescue_ws_manager.broadcast(
        request_id,
        {
            "type": "status_update",
            "request_id": request_id,
            "status": "assigned",
            "agent_name": current_user.full_name,
        },
    )
    return _serialize_request(req, db, include_exact_location=True)


@router.post("/requests/{request_id}/reject")
def reject_rescue_request(
    request_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, str]:
    prof = _get_agent_profile_or_404(db, current_user.id)
    offer = db.scalar(
        select(EVAssistanceOffer).where(
            EVAssistanceOffer.request_id == request_id,
            EVAssistanceOffer.agent_id == prof.id,
        )
    )
    if offer and offer.status == "pending":
        offer.status = "rejected"
        offer.responded_at = datetime.now(timezone.utc)
        db.commit()
    return {"status": "rejected"}


@router.post("/requests/{request_id}/cancel")
async def cancel_rescue_request(
    request_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    req = db.get(EVAssistanceRequest, request_id)
    if not req or req.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Request not found.")
    if req.status in ("completed", "confirmed", "paid"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Completed or paid requests cannot be cancelled.",
        )

    prev = req.status
    req.status = "cancelled"
    db.add(
        EVAssistanceStatusHistory(
            request_id=req.id,
            actor_user_id=current_user.id,
            from_status=prev,
            to_status="cancelled",
            note="Cancelled by customer.",
        )
    )
    db.commit()
    await rescue_ws_manager.broadcast(
        req.id, {"type": "status_update", "request_id": req.id, "status": "cancelled"}
    )
    db.refresh(req)
    return _serialize_request(req, db, include_exact_location=True)


@router.patch("/requests/{request_id}/status")
async def update_rescue_status(
    request_id: str,
    payload: RescueStatusUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    prof = _get_agent_profile_or_404(db, current_user.id)
    req = db.get(EVAssistanceRequest, request_id)
    if not req or req.assigned_agent_id != prof.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not assigned to this job.")
    if req.status in ("cancelled", "expired"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Request is closed.")

    prev = req.status
    req.status = payload.status
    if payload.status == "completed":
        prof.total_jobs += 1
    db.add(
        EVAssistanceStatusHistory(
            request_id=req.id,
            actor_user_id=current_user.id,
            from_status=prev,
            to_status=payload.status,
            note=payload.note,
        )
    )
    db.commit()
    await rescue_ws_manager.broadcast(
        req.id,
        {
            "type": "status_update",
            "request_id": req.id,
            "status": payload.status,
            "note": payload.note,
        },
    )
    db.refresh(req)
    return _serialize_request(req, db, include_exact_location=True)


@router.get("/requests/{request_id}/track")
def track_rescue_request(
    request_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Return latest real GPS coordinates and status for active tracking."""
    req = db.get(EVAssistanceRequest, request_id)
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Request not found.")
    agent_prof = db.scalar(
        select(ServiceAgentProfile).where(ServiceAgentProfile.user_id == current_user.id)
    )
    if req.customer_id != current_user.id and not (agent_prof and req.assigned_agent_id == agent_prof.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Unauthorized tracking access.")

    if req.status in TERMINAL_STATUSES:
        return {"request_id": req.id, "status": req.status, "tracking_active": False}

    ag = db.get(ServiceAgentProfile, req.assigned_agent_id) if req.assigned_agent_id else None
    dist = (
        haversine_km(req.latitude, req.longitude, ag.current_lat, ag.current_lng)
        if (ag and ag.current_lat is not None and ag.current_lng is not None)
        else None
    )
    return {
        "request_id": req.id,
        "status": req.status,
        "tracking_active": True,
        "customer_lat": req.latitude,
        "customer_lng": req.longitude,
        "agent_lat": ag.current_lat if ag else None,
        "agent_lng": ag.current_lng if ag else None,
        "location_updated_at": ag.location_updated_at.isoformat() if (ag and ag.location_updated_at) else None,
        "distance_km": dist,
        "eta_minutes": estimate_eta_minutes(dist) if dist is not None else None,
    }


@router.websocket("/ws/{request_id}")
async def rescue_tracking_websocket(websocket: WebSocket, request_id: str) -> None:
    await rescue_ws_manager.connect(request_id, websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        rescue_ws_manager.disconnect(request_id, websocket)


@router.get("/requests/{request_id}/messages")
def list_rescue_messages(
    request_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    req = db.get(EVAssistanceRequest, request_id)
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Request not found.")
    agent_prof = db.scalar(
        select(ServiceAgentProfile).where(ServiceAgentProfile.user_id == current_user.id)
    )
    if req.customer_id != current_user.id and not (agent_prof and req.assigned_agent_id == agent_prof.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized.")

    msgs = db.scalars(
        select(EVServiceMessage)
        .where(EVServiceMessage.request_id == request_id)
        .order_by(EVServiceMessage.created_at)
    ).all()
    return [
        {
            "id": m.id,
            "sender_role": m.sender_role,
            "message_text": m.message_text,
            "created_at": m.created_at.isoformat(),
        }
        for m in msgs
    ]


@router.post("/requests/{request_id}/messages", status_code=status.HTTP_201_CREATED)
async def send_rescue_message(
    request_id: str,
    payload: RescueMessageRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    req = db.get(EVAssistanceRequest, request_id)
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Request not found.")
    agent_prof = db.scalar(
        select(ServiceAgentProfile).where(ServiceAgentProfile.user_id == current_user.id)
    )
    is_customer = req.customer_id == current_user.id
    is_agent = bool(agent_prof and req.assigned_agent_id == agent_prof.id)
    if not (is_customer or is_agent):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized.")

    msg = EVServiceMessage(
        request_id=request_id,
        sender_user_id=current_user.id,
        sender_role="customer" if is_customer else "agent",
        message_text=payload.message_text.strip(),
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)
    data = {
        "id": msg.id,
        "sender_role": msg.sender_role,
        "message_text": msg.message_text,
        "created_at": msg.created_at.isoformat(),
    }
    await rescue_ws_manager.broadcast(request_id, {"type": "chat_message", **data})
    return data


@router.post("/quotes", status_code=status.HTTP_201_CREATED)
def submit_diagnosis_quote(
    payload: RescueQuoteCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Submit additional parts/labour quotation requiring customer approval before charging."""
    prof = _get_agent_profile_or_404(db, current_user.id)
    req = db.get(EVAssistanceRequest, payload.request_id)
    if not req or req.assigned_agent_id != prof.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not assigned to this request.")

    parts_total = round(sum(i.amount_inr for i in payload.line_items if i.item_type == "parts"), 2)
    labour_total = round(sum(i.amount_inr for i in payload.line_items if i.item_type == "labour"), 2)
    total_add = round(parts_total + labour_total, 2)

    quote = EVServiceQuote(
        request_id=req.id,
        agent_id=prof.id,
        diagnosis_notes=payload.diagnosis_notes.strip(),
        line_items=[item.model_dump() for item in payload.line_items],
        parts_total_inr=parts_total,
        labour_total_inr=labour_total,
        total_additional_inr=total_add,
        status="pending",
    )
    db.add(quote)
    db.commit()
    db.refresh(quote)
    return {
        "id": quote.id,
        "request_id": quote.request_id,
        "parts_total_inr": quote.parts_total_inr,
        "labour_total_inr": quote.labour_total_inr,
        "total_additional_inr": quote.total_additional_inr,
        "status": quote.status,
    }


@router.patch("/quotes/{quote_id}/decision")
def decide_on_quote(
    quote_id: str,
    payload: RescueQuoteDecisionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    quote = db.get(EVServiceQuote, quote_id)
    if not quote:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quote not found.")
    req = db.get(EVAssistanceRequest, quote.request_id)
    if not req or req.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the customer can approve quotes.")
    quote.status = payload.decision
    db.commit()
    return {"id": quote.id, "status": quote.status}


@router.post("/invoices", status_code=status.HTTP_201_CREATED)
def submit_final_invoice(
    payload: RescueInvoiceCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Generate itemized final invoice including ONLY customer-approved additional quotes."""
    prof = _get_agent_profile_or_404(db, current_user.id)
    req = db.get(EVAssistanceRequest, payload.request_id)
    if not req or req.assigned_agent_id != prof.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not assigned to this request.")
    if db.scalar(select(EVServiceInvoice).where(EVServiceInvoice.request_id == req.id)):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Invoice already submitted.")

    cat = db.scalar(select(EVServiceCategory).where(EVServiceCategory.slug == req.category_slug))
    if not cat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category pricing missing.")

    approved_quotes = db.scalars(
        select(EVServiceQuote).where(
            EVServiceQuote.request_id == req.id,
            EVServiceQuote.status == "approved",
        )
    ).all()
    extra_parts = round(sum(q.parts_total_inr for q in approved_quotes), 2)
    extra_labour = round(sum(q.labour_total_inr for q in approved_quotes), 2)

    base = compute_rescue_estimate(cat, distance_km=4.0, is_emergency=True)
    gross_total = round(base["gross_total_inr"] + extra_parts + extra_labour, 2)
    commission = round(gross_total * (cat.commission_pct / 100.0), 2)
    agent_net = round(gross_total - commission, 2)

    invoice = EVServiceInvoice(
        request_id=req.id,
        customer_id=req.customer_id,
        agent_id=prof.id,
        inspection_fee_inr=base["inspection_fee_inr"],
        travel_fee_inr=base["travel_fee_inr"],
        labour_fee_inr=round(base["labour_fee_inr"] + extra_labour, 2),
        parts_fee_inr=extra_parts,
        emergency_surcharge_inr=base["emergency_surcharge_inr"],
        gross_total_inr=gross_total,
        commission_pct=cat.commission_pct,
        platform_commission_inr=commission,
        agent_net_inr=agent_net,
        before_photos=payload.before_photos,
        after_photos=payload.after_photos,
        work_summary=payload.work_summary.strip(),
        payment_method=payload.payment_method,
        payment_status="cash_pending" if payload.payment_method == "cash" else "unpaid",
        receipt_number=f"SC-RES-{secrets.token_hex(4).upper()}",
    )
    req.status = "completed"
    prof.total_jobs += 1
    db.add(invoice)
    db.commit()
    db.refresh(invoice)
    return {
        "id": invoice.id,
        "request_id": invoice.request_id,
        "gross_total_inr": invoice.gross_total_inr,
        "platform_commission_inr": invoice.platform_commission_inr,
        "agent_net_inr": invoice.agent_net_inr,
        "payment_status": invoice.payment_status,
        "receipt_number": invoice.receipt_number,
    }


@router.post("/requests/{request_id}/confirm-completion")
def customer_confirm_completion(
    request_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, str]:
    req = db.get(EVAssistanceRequest, request_id)
    if not req or req.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Request not found.")
    if req.status != "completed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Agent must mark service as completed before customer confirmation.",
        )
    req.status = "confirmed"
    db.add(
        EVAssistanceStatusHistory(
            request_id=req.id,
            actor_user_id=current_user.id,
            from_status="completed",
            to_status="confirmed",
            note="Customer confirmed completion.",
        )
    )
    db.commit()
    return {"status": "confirmed"}


@router.post("/payments/orders", status_code=status.HTTP_201_CREATED)
def create_rescue_payment_order(
    payload: RescuePaymentOrderRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    invoice = db.get(EVServiceInvoice, payload.invoice_id)
    if not invoice or invoice.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invoice not found.")
    if invoice.payment_status == "paid":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Invoice is already paid.")

    order_id = create_sandbox_order_id()
    sandbox_payment_id = create_sandbox_payment_id()
    sandbox_sig = compute_hmac_signature(order_id, sandbox_payment_id)

    tx = EVRescuePayment(
        invoice_id=invoice.id,
        user_id=current_user.id,
        order_id=order_id,
        amount_inr=invoice.gross_total_inr,
        payment_method=invoice.payment_method,
        status="created",
        receipt_number=invoice.receipt_number,
    )
    db.add(tx)
    db.commit()
    return {
        "order_id": order_id,
        "amount_inr": tx.amount_inr,
        "currency": "INR",
        "mode": get_settings().payment_mode,
        "sandbox_payment_id": sandbox_payment_id,
        "sandbox_signature": sandbox_sig,
    }


@router.post("/payments/verify")
def verify_rescue_payment(
    payload: RescuePaymentVerifyRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    tx = db.scalar(
        select(EVRescuePayment).where(
            EVRescuePayment.order_id == payload.order_id,
            EVRescuePayment.user_id == current_user.id,
        )
    )
    if not tx:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment order not found.")
    if tx.status == "verified":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Payment already verified.")

    if not verify_hmac_signature(payload.order_id, payload.payment_id, payload.signature):
        tx.status = "failed"
        db.commit()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid payment signature.")

    tx.payment_id = payload.payment_id
    tx.signature = payload.signature
    tx.status = "verified"

    invoice = db.get(EVServiceInvoice, tx.invoice_id)
    if invoice:
        invoice.payment_status = "paid"
        req = db.get(EVAssistanceRequest, invoice.request_id)
        if req:
            req.status = "paid"
            db.add(
                EVAssistanceStatusHistory(
                    request_id=req.id,
                    actor_user_id=current_user.id,
                    from_status="confirmed",
                    to_status="paid",
                    note=f"Payment verified ({tx.receipt_number}).",
                )
            )
    db.commit()
    return {
        "status": "verified",
        "receipt_number": tx.receipt_number,
        "amount_inr": tx.amount_inr,
        "payment_id": tx.payment_id,
    }


@router.get("/agents/earnings")
def get_agent_earnings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    prof = _get_agent_profile_or_404(db, current_user.id)
    invoices = db.scalars(
        select(EVServiceInvoice).where(EVServiceInvoice.agent_id == prof.id)
    ).all()
    paid = [i for i in invoices if i.payment_status == "paid"]

    gross = round(sum(i.gross_total_inr for i in paid), 2)
    parts_rev = round(sum(i.parts_fee_inr for i in paid), 2)
    commission = round(sum(i.platform_commission_inr for i in paid), 2)
    net = round(sum(i.agent_net_inr for i in paid), 2)

    payouts = db.scalars(
        select(EVAgentPayout)
        .where(EVAgentPayout.agent_id == prof.id)
        .order_by(desc(EVAgentPayout.created_at))
    ).all()
    withdrawn = round(sum(p.amount_inr for p in payouts), 2)
    available = round(max(0.0, net - withdrawn), 2)

    return {
        "gross_service_revenue_inr": gross,
        "parts_revenue_inr": parts_rev,
        "platform_commission_inr": commission,
        "net_agent_earnings_inr": net,
        "pending_payouts_inr": withdrawn,
        "withdrawable_balance_inr": available,
        "completed_payments_count": len(paid),
        "transactions": [
            {
                "id": i.id,
                "request_id": i.request_id,
                "gross_total_inr": i.gross_total_inr,
                "platform_commission_inr": i.platform_commission_inr,
                "agent_net_inr": i.agent_net_inr,
                "payment_status": i.payment_status,
                "receipt_number": i.receipt_number,
                "created_at": i.created_at.isoformat(),
            }
            for i in invoices
        ],
    }


@router.post("/agents/payouts", status_code=status.HTTP_201_CREATED)
def request_agent_payout(
    payload: RescuePayoutRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    prof = _get_agent_profile_or_404(db, current_user.id)
    earnings = get_agent_earnings(current_user=current_user, db=db)
    if payload.amount_inr > earnings["withdrawable_balance_inr"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Requested amount exceeds withdrawable balance.",
        )
    payout = EVAgentPayout(
        agent_id=prof.id,
        amount_inr=round(payload.amount_inr, 2),
        upi_or_bank=payload.upi_or_bank.strip(),
        status="requested",
    )
    db.add(payout)
    db.commit()
    db.refresh(payout)
    return {
        "id": payout.id,
        "amount_inr": payout.amount_inr,
        "upi_or_bank": payout.upi_or_bank,
        "status": payout.status,
    }


@router.post("/reviews", status_code=status.HTTP_201_CREATED)
def submit_rescue_review(
    payload: RescueReviewRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    req = db.get(EVAssistanceRequest, payload.request_id)
    if not req or req.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Request not found.")
    if req.status not in ("completed", "confirmed", "paid") or not req.assigned_agent_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reviews can only be submitted after service completion.",
        )
    if db.scalar(select(EVServiceReview).where(EVServiceReview.request_id == req.id)):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Review already submitted.")

    rev = EVServiceReview(
        request_id=req.id,
        customer_id=current_user.id,
        agent_id=req.assigned_agent_id,
        rating=payload.rating,
        comment=payload.comment.strip() if payload.comment else None,
    )
    db.add(rev)

    ag = db.get(ServiceAgentProfile, req.assigned_agent_id)
    if ag:
        total_score = ag.rating_avg * ag.review_count + payload.rating
        ag.review_count += 1
        ag.rating_avg = round(total_score / ag.review_count, 2)

    db.commit()
    return {"rating": rev.rating, "comment": rev.comment}


@router.post("/disputes", status_code=status.HTTP_201_CREATED)
def raise_rescue_dispute(
    payload: RescueDisputeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    req = db.get(EVAssistanceRequest, payload.request_id)
    if not req or req.customer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Request not found.")
    dispute = EVServiceDispute(
        request_id=req.id,
        raised_by_user_id=current_user.id,
        reason=payload.reason.strip(),
        status="open",
    )
    db.add(dispute)
    db.commit()
    db.refresh(dispute)
    return {"id": dispute.id, "status": dispute.status, "reason": dispute.reason}
