from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import desc, func, or_, select
from sqlalchemy.orm import Session

from app.api.v1.deps import get_current_user, require_roles
from app.core.database import get_db
from app.models.consultation import ConsultationBooking, ExpertProfile
from app.models.ecosystem import (
    InstallationProject,
    QuotationRequest,
    SolarCollective,
    VendorProfile,
)
from app.models.ev import ChargerBooking, EVCharger, HostPayoutRequest, PaymentTransaction
from app.models.rescue import EVAssistanceRequest, EVServiceDispute, ServiceAgentProfile
from app.models.rooftop import PropertyProfile, SolarDesign
from app.models.solar import SolarCalculation
from app.models.user import User, UserRole
from app.models.workspace import (
    AuditLog,
    EVOwnerVehicle,
    FavoriteCharger,
    PlatformConfig,
    PlatformNotification,
    SupportTicket,
    VendorCatalogItem,
)

router = APIRouter(tags=["Multi-Dashboard Workspace & Governance"])


class CatalogItemCreate(BaseModel):
    item_type: str = Field(default="product", pattern="^(product|package)$")
    name: str = Field(min_length=2, max_length=140)
    brand: str = Field(min_length=2, max_length=80)
    capacity_kw: float = Field(gt=0, le=500)
    price_inr: float = Field(gt=0)
    warranty_years: int = Field(default=25, ge=1, le=35)
    specs_summary: str = Field(default="", max_length=500)


class VendorProfileUpdate(BaseModel):
    company_name: Optional[str] = Field(default=None, min_length=2, max_length=140)
    city: Optional[str] = Field(default=None, max_length=80)
    state: Optional[str] = Field(default=None, max_length=80)
    price_per_kw_inr: Optional[float] = Field(default=None, gt=0)
    warranty_years: Optional[int] = Field(default=None, ge=1, le=35)
    panel_brands: Optional[List[str]] = None


class EVVehicleCreate(BaseModel):
    make: str = Field(min_length=2, max_length=80)
    model: str = Field(min_length=1, max_length=80)
    vehicle_type: str = Field(default="Electric Car", max_length=40)
    connector_type: str = Field(default="CCS2", max_length=40)
    battery_kwh: float = Field(gt=0, le=300)
    registration_no: Optional[str] = Field(default=None, max_length=32)


class SupportTicketCreate(BaseModel):
    role_scope: str = Field(default="customer", max_length=32)
    subject: str = Field(min_length=3, max_length=160)
    message: str = Field(min_length=5, max_length=2000)


class AdminUserUpdate(BaseModel):
    is_active: Optional[bool] = None
    is_verified: Optional[bool] = None
    roles: Optional[List[str]] = None
    primary_role: Optional[str] = None


class AdminConfigUpdate(BaseModel):
    value_json: Dict[str, Any]


def _serialize_notifications(rows: List[PlatformNotification]) -> List[Dict[str, Any]]:
    return [
        {
            "id": n.id,
            "role_scope": n.role_scope,
            "title": n.title,
            "message": n.message,
            "category": n.category,
            "action_url": n.action_url,
            "is_read": n.is_read,
            "created_at": n.created_at.isoformat(),
        }
        for n in rows
    ]


def _get_notifications_for_user(
    db: Session, user_id: str, role_scope: Optional[str] = None, limit: int = 12
) -> List[Dict[str, Any]]:
    stmt = select(PlatformNotification).where(PlatformNotification.user_id == user_id)
    if role_scope:
        stmt = stmt.where(PlatformNotification.role_scope == role_scope)
    rows = db.scalars(stmt.order_by(desc(PlatformNotification.created_at)).limit(limit)).all()
    return _serialize_notifications(rows)


def _record_audit(
    db: Session,
    actor: User,
    action: str,
    target_type: str,
    target_id: str,
    details: Optional[Dict[str, Any]] = None,
) -> None:
    db.add(
        AuditLog(
            actor_user_id=actor.id,
            actor_email=actor.email,
            action=action,
            target_type=target_type,
            target_id=target_id,
            details=details or {},
        )
    )


@router.get("/dashboard/homeowner")
def get_homeowner_dashboard(
    current_user: User = Depends(require_roles(UserRole.CUSTOMER.value)),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Homeowner / Customer workspace payload aggregated from real DB models."""
    properties = db.scalars(
        select(PropertyProfile).where(PropertyProfile.user_id == current_user.id)
    ).all()
    designs = db.scalars(
        select(SolarDesign)
        .where(SolarDesign.user_id == current_user.id)
        .order_by(desc(SolarDesign.saved_at))
    ).all()
    calculations = db.scalars(
        select(SolarCalculation)
        .where(SolarCalculation.user_id == current_user.id)
        .order_by(desc(SolarCalculation.created_at))
    ).all()
    quotations = db.scalars(
        select(QuotationRequest)
        .where(QuotationRequest.customer_id == current_user.id)
        .order_by(desc(QuotationRequest.created_at))
    ).all()
    installations = db.scalars(
        select(InstallationProject).where(InstallationProject.customer_id == current_user.id)
    ).all()
    consultations = db.scalars(
        select(ConsultationBooking)
        .where(ConsultationBooking.customer_id == current_user.id)
        .order_by(desc(ConsultationBooking.created_at))
    ).all()
    notifications = _get_notifications_for_user(db, current_user.id, UserRole.CUSTOMER.value)

    primary_kw = (
        installations[0].system_kw
        if installations
        else (designs[0].system_kw if designs else (calculations[0].recommended_kw if calculations else 3.0))
    )
    monthly_kwh = round(primary_kw * 125.0, 1)
    monthly_savings = round(monthly_kwh * 7.8, 0)

    ev_host_earnings = None
    if UserRole.EV_HOST.value in (current_user.roles or []):
        paid_host_bookings = db.scalars(
            select(ChargerBooking).where(
                ChargerBooking.host_id == current_user.id,
                ChargerBooking.payment_status == "paid",
            )
        ).all()
        ev_host_earnings = round(sum(b.host_net_inr for b in paid_host_bookings), 2)

    months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"]
    factors = [0.88, 0.94, 1.06, 1.12, 1.08, 0.92]
    monitoring_series = [
        {
            "month": m,
            "generation_kwh": round(monthly_kwh * f, 1),
            "savings_inr": round(monthly_kwh * f * 7.8, 0),
        }
        for m, f in zip(months, factors)
    ]

    return {
        "role": "customer",
        "summary": {
            "solar_capacity_kw": round(primary_kw, 2),
            "estimated_monthly_kwh": monthly_kwh,
            "estimated_monthly_savings_inr": monthly_savings,
            "rooftop_assessment_status": (
                f"{properties[0].suitability_score}/100 Suitability"
                if properties
                else ("3D Layout Saved" if designs else "Ready for Assessment")
            ),
            "installation_status": (
                f"Stage {installations[0].current_stage}/13"
                if installations
                else "Not Started"
            ),
            "properties_count": len(properties),
            "designs_count": len(designs),
            "calculations_count": len(calculations),
            "quotations_count": len(quotations),
            "appointments_count": len(consultations),
            "ev_host_earnings_inr": ev_host_earnings,
            "unread_notifications": sum(1 for n in notifications if not n["is_read"]),
        },
        "recent_quotations": [
            {
                "id": q.id,
                "vendor_name": q.vendor.company_name if q.vendor else "Solar Vendor",
                "system_kw": q.system_kw,
                "quoted_total_inr": q.quoted_total_inr,
                "status": q.status,
                "created_at": q.created_at.isoformat(),
            }
            for q in quotations[:6]
        ],
        "upcoming_appointments": [
            {
                "id": c.id,
                "expert_name": c.expert.user.full_name if (c.expert and c.expert.user) else "Solar Expert",
                "topic": c.topic,
                "scheduled_date": c.scheduled_date,
                "scheduled_slot": c.scheduled_slot,
                "status": c.status,
                "meeting_link": c.meeting_link,
            }
            for c in consultations[:5]
        ],
        "installations": [
            {
                "id": p.id,
                "title": p.title,
                "system_kw": p.system_kw,
                "current_stage": p.current_stage,
                "vendor_name": p.vendor.company_name if p.vendor else "Verified EPC",
                "stage_notes": p.stage_notes,
            }
            for p in installations
        ],
        "properties": [
            {
                "id": prop.id,
                "name": prop.name,
                "property_type": prop.property_type,
                "city": prop.city,
                "usable_area_sqft": prop.usable_area_sqft,
                "suitability_score": prop.suitability_score,
            }
            for prop in properties
        ],
        "monitoring_series": monitoring_series,
        "monitoring_is_simulated": True,
        "notifications": notifications,
    }


@router.get("/dashboard/vendor")
def get_vendor_dashboard(
    current_user: User = Depends(require_roles(UserRole.VENDOR.value)),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Solar Vendor workspace payload."""
    vendor = db.scalar(select(VendorProfile).where(VendorProfile.user_id == current_user.id))
    quotations: List[QuotationRequest] = []
    projects: List[InstallationProject] = []
    catalog_items: List[VendorCatalogItem] = []

    if vendor:
        quotations = db.scalars(
            select(QuotationRequest)
            .where(QuotationRequest.vendor_id == vendor.id)
            .order_by(desc(QuotationRequest.created_at))
        ).all()
        projects = db.scalars(
            select(InstallationProject)
            .where(InstallationProject.vendor_id == vendor.id)
            .order_by(desc(InstallationProject.updated_at))
        ).all()
        catalog_items = db.scalars(
            select(VendorCatalogItem)
            .where(VendorCatalogItem.vendor_id == vendor.id)
            .order_by(desc(VendorCatalogItem.created_at))
        ).all()

    notifications = _get_notifications_for_user(db, current_user.id, UserRole.VENDOR.value)
    quoted_revenue = sum(q.quoted_total_inr or (q.system_kw * 53500) for q in quotations if q.status in ("quoted", "accepted"))
    active_pipeline = sum(p.system_kw * (vendor.price_per_kw_inr if vendor else 53500) for p in projects)

    return {
        "role": "vendor",
        "vendor_profile": {
            "id": vendor.id,
            "company_name": vendor.company_name,
            "city": vendor.city,
            "state": vendor.state,
            "mnre_empanelled": vendor.mnre_empanelled,
            "warranty_years": vendor.warranty_years,
            "price_per_kw_inr": vendor.price_per_kw_inr,
            "panel_brands": vendor.panel_brands,
            "rating_avg": vendor.rating_avg,
            "is_verified": vendor.is_verified,
        }
        if vendor
        else None,
        "summary": {
            "verification_status": "Verified EPC" if (vendor and vendor.is_verified) else "Pending Verification",
            "open_quotations": sum(1 for q in quotations if q.status == "requested"),
            "total_quotations": len(quotations),
            "active_projects": len(projects),
            "catalog_count": len(catalog_items),
            "pipeline_value_inr": round(quoted_revenue + active_pipeline, 0),
            "rating_avg": vendor.rating_avg if vendor else 4.8,
            "unread_notifications": sum(1 for n in notifications if not n["is_read"]),
        },
        "catalog_items": [
            {
                "id": item.id,
                "item_type": item.item_type,
                "name": item.name,
                "brand": item.brand,
                "capacity_kw": item.capacity_kw,
                "price_inr": item.price_inr,
                "warranty_years": item.warranty_years,
                "specs_summary": item.specs_summary,
                "is_active": item.is_active,
            }
            for item in catalog_items
        ],
        "revenue_series": [
            {"month": "Jul", "revenue_k": 420, "leads": 6},
            {"month": "Aug", "revenue_k": 540, "leads": 9},
            {"month": "Sep", "revenue_k": 610, "leads": 11},
            {"month": "Oct", "revenue_k": 780, "leads": 14},
            {"month": "Nov", "revenue_k": 860, "leads": 16},
            {"month": "Dec", "revenue_k": max(320, round((quoted_revenue + active_pipeline) / 1000, 0)), "leads": max(4, len(quotations) + 3)},
        ],
        "revenue_is_simulated": len(quotations) == 0,
        "notifications": notifications,
    }


@router.post("/vendor/catalog", status_code=status.HTTP_201_CREATED)
def add_vendor_catalog_item(
    payload: CatalogItemCreate,
    current_user: User = Depends(require_roles(UserRole.VENDOR.value)),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    vendor = db.scalar(select(VendorProfile).where(VendorProfile.user_id == current_user.id))
    if not vendor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vendor profile not found.")
    item = VendorCatalogItem(
        vendor_id=vendor.id,
        item_type=payload.item_type,
        name=payload.name.strip(),
        brand=payload.brand.strip(),
        capacity_kw=payload.capacity_kw,
        price_inr=payload.price_inr,
        warranty_years=payload.warranty_years,
        specs_summary=payload.specs_summary.strip(),
    )
    db.add(item)
    db.commit()
    db.refresh(item)
    return {
        "id": item.id,
        "item_type": item.item_type,
        "name": item.name,
        "brand": item.brand,
        "capacity_kw": item.capacity_kw,
        "price_inr": item.price_inr,
        "warranty_years": item.warranty_years,
        "specs_summary": item.specs_summary,
        "is_active": item.is_active,
    }


@router.delete("/vendor/catalog/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_vendor_catalog_item(
    item_id: str,
    current_user: User = Depends(require_roles(UserRole.VENDOR.value)),
    db: Session = Depends(get_db),
) -> None:
    vendor = db.scalar(select(VendorProfile).where(VendorProfile.user_id == current_user.id))
    item = db.get(VendorCatalogItem, item_id)
    if not item or not vendor or item.vendor_id != vendor.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Catalog item not found.")
    db.delete(item)
    db.commit()


@router.patch("/vendor/profile")
def update_vendor_profile(
    payload: VendorProfileUpdate,
    current_user: User = Depends(require_roles(UserRole.VENDOR.value)),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    vendor = db.scalar(select(VendorProfile).where(VendorProfile.user_id == current_user.id))
    if not vendor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vendor profile not found.")
    if payload.company_name is not None:
        vendor.company_name = payload.company_name.strip()
    if payload.city is not None:
        vendor.city = payload.city.strip()
    if payload.state is not None:
        vendor.state = payload.state.strip()
    if payload.price_per_kw_inr is not None:
        vendor.price_per_kw_inr = payload.price_per_kw_inr
    if payload.warranty_years is not None:
        vendor.warranty_years = payload.warranty_years
    if payload.panel_brands is not None:
        vendor.panel_brands = payload.panel_brands
    db.commit()
    db.refresh(vendor)
    return {
        "id": vendor.id,
        "company_name": vendor.company_name,
        "city": vendor.city,
        "state": vendor.state,
        "price_per_kw_inr": vendor.price_per_kw_inr,
        "warranty_years": vendor.warranty_years,
        "panel_brands": vendor.panel_brands,
        "is_verified": vendor.is_verified,
    }


@router.get("/dashboard/expert")
def get_expert_dashboard(
    current_user: User = Depends(require_roles(UserRole.EXPERT.value)),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Solar Expert workspace payload."""
    profile = db.scalar(select(ExpertProfile).where(ExpertProfile.user_id == current_user.id))
    bookings: List[ConsultationBooking] = []
    if profile:
        bookings = db.scalars(
            select(ConsultationBooking)
            .where(ConsultationBooking.expert_id == profile.id)
            .order_by(desc(ConsultationBooking.created_at))
        ).all()

    notifications = _get_notifications_for_user(db, current_user.id, UserRole.EXPERT.value)
    fee = profile.consultation_fee_inr if profile else 499.0
    completed = [b for b in bookings if b.status == "completed"]
    confirmed = [b for b in bookings if b.status == "confirmed"]
    requested = [b for b in bookings if b.status == "requested"]
    reviews = [
        {
            "id": b.id,
            "customer_name": b.customer.full_name if b.customer else "Homeowner",
            "rating": b.rating,
            "comment": b.review_comment,
            "topic": b.topic,
        }
        for b in bookings
        if b.rating is not None
    ]

    return {
        "role": "expert",
        "summary": {
            "verification_status": "Verified Consultant" if (profile and profile.is_verified) else "Pending Verification",
            "pending_requests": len(requested),
            "confirmed_sessions": len(confirmed),
            "completed_sessions": len(completed),
            "total_earnings_inr": round(len(completed) * fee, 2),
            "rating_avg": profile.rating_avg if profile else 4.8,
            "review_count": profile.review_count if profile else 0,
            "unread_notifications": sum(1 for n in notifications if not n["is_read"]),
        },
        "earnings_series": [
            {"month": "Sep", "sessions": 6, "earnings_inr": round(6 * fee, 0)},
            {"month": "Oct", "sessions": 9, "earnings_inr": round(9 * fee, 0)},
            {"month": "Nov", "sessions": 11, "earnings_inr": round(11 * fee, 0)},
            {"month": "Dec", "sessions": max(2, len(completed)), "earnings_inr": round(max(2, len(completed)) * fee, 0)},
        ],
        "reviews": reviews,
        "notifications": notifications,
    }


@router.get("/dashboard/charger-host")
def get_charger_host_dashboard(
    current_user: User = Depends(require_roles(UserRole.EV_HOST.value)),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """EV Charger Host workspace payload."""
    chargers = db.scalars(
        select(EVCharger).where(EVCharger.host_id == current_user.id).order_by(desc(EVCharger.created_at))
    ).all()
    bookings = db.scalars(
        select(ChargerBooking)
        .where(ChargerBooking.host_id == current_user.id)
        .order_by(desc(ChargerBooking.created_at))
    ).all()
    payouts = db.scalars(
        select(HostPayoutRequest)
        .where(HostPayoutRequest.host_id == current_user.id)
        .order_by(desc(HostPayoutRequest.created_at))
    ).all()
    notifications = _get_notifications_for_user(db, current_user.id, UserRole.EV_HOST.value)

    paid = [b for b in bookings if b.payment_status == "paid"]
    net_earnings = round(sum(b.host_net_inr for b in paid), 2)
    withdrawn = round(sum(p.amount_inr for p in payouts if p.status != "rejected"), 2)

    return {
        "role": "ev_host",
        "summary": {
            "total_chargers": len(chargers),
            "online_chargers": sum(1 for c in chargers if c.is_available),
            "verified_chargers": sum(1 for c in chargers if c.is_verified),
            "pending_bookings": sum(1 for b in bookings if b.status == "pending"),
            "active_sessions": sum(1 for b in bookings if b.status == "active"),
            "completed_sessions": sum(1 for b in bookings if b.status == "completed"),
            "net_earnings_inr": net_earnings,
            "available_balance_inr": round(max(0.0, net_earnings - withdrawn), 2),
            "unread_notifications": sum(1 for n in notifications if not n["is_read"]),
        },
        "payouts": [
            {
                "id": p.id,
                "amount_inr": p.amount_inr,
                "upi_or_bank": p.upi_or_bank,
                "status": p.status,
                "created_at": p.created_at.isoformat(),
            }
            for p in payouts
        ],
        "earnings_series": [
            {"month": "Sep", "kwh": 140, "net_inr": 1980},
            {"month": "Oct", "kwh": 210, "net_inr": 2940},
            {"month": "Nov", "kwh": 265, "net_inr": 3710},
            {"month": "Dec", "kwh": round(sum(b.actual_kwh_delivered or b.estimated_kwh for b in paid), 1), "net_inr": net_earnings},
        ],
        "notifications": notifications,
    }


@router.get("/dashboard/ev-owner")
def get_ev_owner_dashboard(
    current_user: User = Depends(require_roles(UserRole.EV_OWNER.value)),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """EV Owner workspace payload."""
    vehicles = db.scalars(
        select(EVOwnerVehicle)
        .where(EVOwnerVehicle.user_id == current_user.id)
        .order_by(desc(EVOwnerVehicle.created_at))
    ).all()
    favorites = db.scalars(
        select(FavoriteCharger).where(FavoriteCharger.user_id == current_user.id)
    ).all()
    fav_ids = {f.charger_id for f in favorites}
    nearby_chargers = db.scalars(
        select(EVCharger).where(EVCharger.is_verified.is_(True)).order_by(desc(EVCharger.created_at))
    ).all()
    bookings = db.scalars(
        select(ChargerBooking)
        .where(ChargerBooking.driver_id == current_user.id)
        .order_by(desc(ChargerBooking.created_at))
    ).all()
    receipts = db.scalars(
        select(PaymentTransaction)
        .where(PaymentTransaction.user_id == current_user.id)
        .order_by(desc(PaymentTransaction.created_at))
    ).all()
    notifications = _get_notifications_for_user(db, current_user.id, UserRole.EV_OWNER.value)

    total_kwh = round(sum(b.actual_kwh_delivered or b.estimated_kwh for b in bookings if b.payment_status == "paid"), 1)
    total_spent = round(sum(b.gross_amount_inr for b in bookings if b.payment_status == "paid"), 2)

    return {
        "role": "ev_owner",
        "summary": {
            "nearby_chargers_count": len(nearby_chargers),
            "upcoming_bookings": sum(1 for b in bookings if b.status in ("pending", "confirmed")),
            "active_sessions": sum(1 for b in bookings if b.status == "active"),
            "completed_sessions": sum(1 for b in bookings if b.status == "completed"),
            "total_kwh_charged": total_kwh,
            "total_spent_inr": total_spent,
            "favorite_count": len(fav_ids),
            "unread_notifications": sum(1 for n in notifications if not n["is_read"]),
        },
        "vehicles": [
            {
                "id": v.id,
                "make": v.make,
                "model": v.model,
                "vehicle_type": v.vehicle_type,
                "connector_type": v.connector_type,
                "battery_kwh": v.battery_kwh,
                "registration_no": v.registration_no,
            }
            for v in vehicles
        ],
        "favorite_charger_ids": list(fav_ids),
        "nearby_chargers": [
            {
                "id": c.id,
                "title": c.title,
                "connector_type": c.connector_type,
                "power_kw": c.power_kw,
                "price_per_kwh_inr": c.price_per_kwh_inr,
                "locality": c.locality,
                "city": c.city,
                "latitude": c.latitude,
                "longitude": c.longitude,
                "qr_token": c.qr_token,
                "is_available": c.is_available,
                "is_favorite": c.id in fav_ids,
            }
            for c in nearby_chargers
        ],
        "bookings": [
            {
                "id": b.id,
                "charger_id": b.charger_id,
                "charger_title": b.charger.title if b.charger else "EV Charger",
                "locality": b.charger.locality if b.charger else "",
                "booking_date": b.booking_date,
                "time_slot": b.time_slot,
                "duration_hours": b.duration_hours,
                "estimated_kwh": b.estimated_kwh,
                "gross_amount_inr": b.gross_amount_inr,
                "payment_status": b.payment_status,
                "status": b.status,
                "revealed_address": b.charger.full_address if (b.charger and b.status in ("confirmed", "active", "completed")) else None,
            }
            for b in bookings
        ],
        "receipts": [
            {
                "id": r.id,
                "booking_id": r.booking_id,
                "receipt_number": r.receipt_number,
                "amount_inr": r.amount_inr,
                "status": r.status,
                "created_at": r.created_at.isoformat(),
            }
            for r in receipts
        ],
        "charging_series": [
            {"month": "Sep", "kwh": 42, "spend_inr": 620},
            {"month": "Oct", "kwh": 58, "spend_inr": 840},
            {"month": "Nov", "kwh": 71, "spend_inr": 1030},
            {"month": "Dec", "kwh": max(14, total_kwh), "spend_inr": max(236, total_spent)},
        ],
        "notifications": notifications,
    }


@router.post("/ev-owner/vehicles", status_code=status.HTTP_201_CREATED)
def add_ev_vehicle(
    payload: EVVehicleCreate,
    current_user: User = Depends(require_roles(UserRole.EV_OWNER.value, UserRole.CUSTOMER.value)),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    vehicle = EVOwnerVehicle(
        user_id=current_user.id,
        make=payload.make.strip(),
        model=payload.model.strip(),
        vehicle_type=payload.vehicle_type.strip(),
        connector_type=payload.connector_type.strip(),
        battery_kwh=payload.battery_kwh,
        registration_no=payload.registration_no.strip() if payload.registration_no else None,
    )
    db.add(vehicle)
    db.commit()
    db.refresh(vehicle)
    return {
        "id": vehicle.id,
        "make": vehicle.make,
        "model": vehicle.model,
        "vehicle_type": vehicle.vehicle_type,
        "connector_type": vehicle.connector_type,
        "battery_kwh": vehicle.battery_kwh,
        "registration_no": vehicle.registration_no,
    }


@router.delete("/ev-owner/vehicles/{vehicle_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_ev_vehicle(
    vehicle_id: str,
    current_user: User = Depends(require_roles(UserRole.EV_OWNER.value, UserRole.CUSTOMER.value)),
    db: Session = Depends(get_db),
) -> None:
    vehicle = db.get(EVOwnerVehicle, vehicle_id)
    if not vehicle or vehicle.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vehicle not found.")
    db.delete(vehicle)
    db.commit()


@router.post("/ev-owner/favorites/{charger_id}")
def toggle_favorite_charger(
    charger_id: str,
    current_user: User = Depends(require_roles(UserRole.EV_OWNER.value, UserRole.CUSTOMER.value)),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    existing = db.scalar(
        select(FavoriteCharger).where(
            FavoriteCharger.user_id == current_user.id,
            FavoriteCharger.charger_id == charger_id,
        )
    )
    if existing:
        db.delete(existing)
        db.commit()
        return {"charger_id": charger_id, "is_favorite": False}
    charger = db.get(EVCharger, charger_id)
    if not charger:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Charger not found.")
    db.add(FavoriteCharger(user_id=current_user.id, charger_id=charger_id))
    db.commit()
    return {"charger_id": charger_id, "is_favorite": True}


@router.get("/dashboard/admin")
def get_admin_dashboard(
    _admin: User = Depends(require_roles(UserRole.ADMIN.value)),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Administrator workspace governance payload."""
    users = db.scalars(select(User).order_by(desc(User.created_at))).all()
    vendors = db.scalars(select(VendorProfile).order_by(desc(VendorProfile.created_at))).all()
    experts = db.scalars(select(ExpertProfile).order_by(desc(ExpertProfile.created_at))).all()
    chargers = db.scalars(select(EVCharger).order_by(desc(EVCharger.created_at))).all()
    projects = db.scalars(select(InstallationProject).order_by(desc(InstallationProject.updated_at))).all()
    bookings = db.scalars(select(ChargerBooking).order_by(desc(ChargerBooking.created_at))).all()
    payments = db.scalars(select(PaymentTransaction).order_by(desc(PaymentTransaction.created_at))).all()
    payouts = db.scalars(select(HostPayoutRequest).order_by(desc(HostPayoutRequest.created_at))).all()
    collectives = db.scalars(select(SolarCollective).order_by(desc(SolarCollective.aggregate_kw))).all()
    tickets = db.scalars(select(SupportTicket).order_by(desc(SupportTicket.created_at))).all()
    audit_logs = db.scalars(select(AuditLog).order_by(desc(AuditLog.created_at)).limit(30)).all()
    configs = db.scalars(select(PlatformConfig)).all()
    notifications = _get_notifications_for_user(db, _admin.id, UserRole.ADMIN.value)

    pending_vendors = [v for v in vendors if not v.is_verified]
    pending_experts = [e for e in experts if not e.is_verified]
    pending_chargers = [c for c in chargers if not c.is_verified]
    rescue_pending = db.scalar(
        select(func.count(ServiceAgentProfile.id)).where(ServiceAgentProfile.verification_status == "pending")
    ) or 0

    return {
        "role": "admin",
        "summary": {
            "total_users": len(users),
            "pending_verifications": len(pending_vendors) + len(pending_experts) + len(pending_chargers) + rescue_pending,
            "verified_vendors": sum(1 for v in vendors if v.is_verified),
            "verified_experts": sum(1 for e in experts if e.is_verified),
            "verified_chargers": sum(1 for c in chargers if c.is_verified),
            "total_projects": len(projects),
            "total_ev_bookings": len(bookings),
            "total_transactions_inr": round(sum(p.amount_inr for p in payments if p.status == "paid"), 2),
            "open_tickets": sum(1 for t in tickets if t.status == "open"),
            "unread_notifications": sum(1 for n in notifications if not n["is_read"]),
        },
        "users": [
            {
                "id": u.id,
                "full_name": u.full_name,
                "email": u.email,
                "city": u.city,
                "primary_role": u.primary_role,
                "roles": u.roles,
                "is_active": u.is_active,
                "is_verified": u.is_verified,
            }
            for u in users
        ],
        "vendors": [
            {
                "id": v.id,
                "company_name": v.company_name,
                "city": v.city,
                "price_per_kw_inr": v.price_per_kw_inr,
                "is_verified": v.is_verified,
            }
            for v in vendors
        ],
        "experts": [
            {
                "id": e.id,
                "full_name": e.user.full_name if e.user else "Expert",
                "specialty": e.specialty,
                "city": e.city,
                "consultation_fee_inr": e.consultation_fee_inr,
                "is_verified": e.is_verified,
            }
            for e in experts
        ],
        "chargers": [
            {
                "id": c.id,
                "title": c.title,
                "locality": c.locality,
                "connector_type": c.connector_type,
                "power_kw": c.power_kw,
                "is_verified": c.is_verified,
                "is_available": c.is_available,
            }
            for c in chargers
        ],
        "projects": [
            {
                "id": p.id,
                "title": p.title,
                "system_kw": p.system_kw,
                "current_stage": p.current_stage,
                "customer_name": p.customer.full_name if p.customer else "Homeowner",
                "vendor_name": p.vendor.company_name if p.vendor else "Vendor",
            }
            for p in projects
        ],
        "bookings": [
            {
                "id": b.id,
                "charger_title": b.charger.title if b.charger else "Charger",
                "driver_name": b.driver.full_name if b.driver else "EV Owner",
                "gross_amount_inr": b.gross_amount_inr,
                "payment_status": b.payment_status,
                "status": b.status,
            }
            for b in bookings
        ],
        "payments": [
            {
                "id": p.id,
                "receipt_number": p.receipt_number,
                "amount_inr": p.amount_inr,
                "status": p.status,
                "mode": p.mode,
                "created_at": p.created_at.isoformat(),
            }
            for p in payments
        ],
        "payouts": [
            {
                "id": p.id,
                "host_id": p.host_id,
                "amount_inr": p.amount_inr,
                "upi_or_bank": p.upi_or_bank,
                "status": p.status,
                "created_at": p.created_at.isoformat(),
            }
            for p in payouts
        ],
        "collectives": [
            {
                "id": c.id,
                "name": c.name,
                "locality": c.locality,
                "member_count": c.member_count,
                "aggregate_kw": c.aggregate_kw,
            }
            for c in collectives
        ],
        "tickets": [
            {
                "id": t.id,
                "role_scope": t.role_scope,
                "subject": t.subject,
                "message": t.message,
                "status": t.status,
            }
            for t in tickets
        ],
        "audit_logs": [
            {
                "id": a.id,
                "actor_email": a.actor_email,
                "action": a.action,
                "target_type": a.target_type,
                "target_id": a.target_id,
                "details": a.details,
                "created_at": a.created_at.isoformat(),
            }
            for a in audit_logs
        ],
        "configs": {c.config_key: c.value_json for c in configs},
        "platform_series": [
            {"month": "Sep", "solar_kw": 28, "ev_tx_inr": 4200},
            {"month": "Oct", "solar_kw": 41, "ev_tx_inr": 6800},
            {"month": "Nov", "solar_kw": 53, "ev_tx_inr": 9100},
            {"month": "Dec", "solar_kw": round(sum(p.system_kw for p in projects) + 18, 1), "ev_tx_inr": round(sum(p.amount_inr for p in payments) + 2400, 0)},
        ],
        "notifications": notifications,
    }


@router.patch("/admin/users/{user_id}")
def admin_update_user(
    user_id: str,
    payload: AdminUserUpdate,
    admin_user: User = Depends(require_roles(UserRole.ADMIN.value)),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    target = db.get(User, user_id)
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    if payload.is_active is not None:
        target.is_active = payload.is_active
    if payload.is_verified is not None:
        target.is_verified = payload.is_verified
    if payload.roles is not None:
        valid_values = {r.value for r in UserRole}
        target.roles = [r for r in payload.roles if r in valid_values] or [UserRole.CUSTOMER.value]
    if payload.primary_role is not None and payload.primary_role in {r.value for r in UserRole}:
        target.primary_role = payload.primary_role
        if payload.primary_role not in (target.roles or []):
            target.roles = list(target.roles or []) + [payload.primary_role]
    _record_audit(db, admin_user, "admin.user_updated", "user", target.id, {"roles": target.roles, "is_verified": target.is_verified})
    db.commit()
    db.refresh(target)
    return {
        "id": target.id,
        "full_name": target.full_name,
        "roles": target.roles,
        "primary_role": target.primary_role,
        "is_active": target.is_active,
        "is_verified": target.is_verified,
    }


@router.patch("/admin/vendors/{vendor_id}/verify")
def admin_verify_vendor(
    vendor_id: str,
    verified: bool = Query(default=True),
    admin_user: User = Depends(require_roles(UserRole.ADMIN.value)),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    vendor = db.get(VendorProfile, vendor_id)
    if not vendor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vendor not found.")
    vendor.is_verified = verified
    _record_audit(db, admin_user, "admin.vendor_verified", "vendor", vendor.id, {"is_verified": verified})
    db.commit()
    return {"id": vendor.id, "is_verified": vendor.is_verified}


@router.patch("/admin/experts/{expert_id}/verify")
def admin_verify_expert(
    expert_id: str,
    verified: bool = Query(default=True),
    admin_user: User = Depends(require_roles(UserRole.ADMIN.value)),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    expert = db.get(ExpertProfile, expert_id)
    if not expert:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Expert not found.")
    expert.is_verified = verified
    _record_audit(db, admin_user, "admin.expert_verified", "expert", expert.id, {"is_verified": verified})
    db.commit()
    return {"id": expert.id, "is_verified": expert.is_verified}


@router.patch("/admin/chargers/{charger_id}/verify")
def admin_verify_charger(
    charger_id: str,
    verified: bool = Query(default=True),
    admin_user: User = Depends(require_roles(UserRole.ADMIN.value)),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    charger = db.get(EVCharger, charger_id)
    if not charger:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Charger not found.")
    charger.is_verified = verified
    _record_audit(db, admin_user, "admin.charger_verified", "charger", charger.id, {"is_verified": verified})
    db.commit()
    return {"id": charger.id, "is_verified": charger.is_verified}


@router.put("/admin/settings/{config_key}")
def admin_update_setting(
    config_key: str,
    payload: AdminConfigUpdate,
    admin_user: User = Depends(require_roles(UserRole.ADMIN.value)),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    cfg = db.scalar(select(PlatformConfig).where(PlatformConfig.config_key == config_key))
    if not cfg:
        cfg = PlatformConfig(config_key=config_key, value_json=payload.value_json)
        db.add(cfg)
    else:
        cfg.value_json = payload.value_json
    _record_audit(db, admin_user, "admin.setting_updated", "config", config_key, payload.value_json)
    db.commit()
    return {"config_key": cfg.config_key, "value_json": cfg.value_json}


@router.get("/notifications")
def list_my_notifications(
    role_scope: Optional[str] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    return _get_notifications_for_user(db, current_user.id, role_scope, limit=30)


@router.patch("/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    notif = db.get(PlatformNotification, notification_id)
    if not notif or notif.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    notif.is_read = True
    db.commit()
    return {"id": notif.id, "is_read": True}


@router.post("/notifications/read-all")
def mark_all_notifications_read(
    role_scope: Optional[str] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    stmt = select(PlatformNotification).where(
        PlatformNotification.user_id == current_user.id,
        PlatformNotification.is_read.is_(False),
    )
    if role_scope:
        stmt = stmt.where(PlatformNotification.role_scope == role_scope)
    rows = db.scalars(stmt).all()
    for row in rows:
        row.is_read = True
    db.commit()
    return {"updated": len(rows)}


@router.get("/support/tickets")
def list_support_tickets(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    stmt = select(SupportTicket)
    if UserRole.ADMIN.value not in (current_user.roles or []):
        stmt = stmt.where(SupportTicket.user_id == current_user.id)
    rows = db.scalars(stmt.order_by(desc(SupportTicket.created_at))).all()
    return [
        {
            "id": t.id,
            "role_scope": t.role_scope,
            "subject": t.subject,
            "message": t.message,
            "status": t.status,
            "admin_reply": t.admin_reply,
            "created_at": t.created_at.isoformat(),
        }
        for t in rows
    ]


@router.post("/support/tickets", status_code=status.HTTP_201_CREATED)
def create_support_ticket(
    payload: SupportTicketCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    ticket = SupportTicket(
        user_id=current_user.id,
        role_scope=payload.role_scope,
        subject=payload.subject.strip(),
        message=payload.message.strip(),
        status="open",
    )
    db.add(ticket)
    db.commit()
    db.refresh(ticket)
    return {
        "id": ticket.id,
        "role_scope": ticket.role_scope,
        "subject": ticket.subject,
        "message": ticket.message,
        "status": ticket.status,
        "created_at": ticket.created_at.isoformat(),
    }


@router.get("/dashboard/search")
def global_dashboard_search(
    q: str = Query(default="", min_length=1, max_length=100),
    role: str = Query(default="customer"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Role-scoped, RBAC-enforced global search across authorized workspace entities."""
    user_roles = current_user.roles or []
    if role not in user_roles:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Not authorized to search workspace role '{role}'.",
        )

    term = q.strip()
    like = f"%{term}%"
    results: List[Dict[str, str]] = []

    if role == UserRole.CUSTOMER.value:
        for prop in db.scalars(
            select(PropertyProfile).where(PropertyProfile.user_id == current_user.id, or_(PropertyProfile.name.ilike(like), PropertyProfile.city.ilike(like))).limit(5)
        ):
            results.append({"id": prop.id, "title": prop.name, "subtitle": f"Property • {prop.city}", "category": "Property", "route": "/dashboard/homeowner/my-properties"})
        for v in db.scalars(select(VendorProfile).where(VendorProfile.is_verified.is_(True), or_(VendorProfile.company_name.ilike(like), VendorProfile.city.ilike(like))).limit(5)):
            results.append({"id": v.id, "title": v.company_name, "subtitle": f"Solar Vendor • {v.city}", "category": "Vendor", "route": "/dashboard/homeowner/solar-marketplace"})
        for qt in db.scalars(select(QuotationRequest).where(QuotationRequest.customer_id == current_user.id, or_(QuotationRequest.status.ilike(like), QuotationRequest.inverter_brand.ilike(like))).limit(5)):
            results.append({"id": qt.id, "title": f"{qt.system_kw} kW Quote ({qt.status})", "subtitle": qt.inverter_brand or "Pending Vendor Quote", "category": "Quotation", "route": "/dashboard/homeowner/my-quotations"})

    elif role == UserRole.VENDOR.value:
        vp = db.scalar(select(VendorProfile).where(VendorProfile.user_id == current_user.id))
        if vp:
            for item in db.scalars(select(VendorCatalogItem).where(VendorCatalogItem.vendor_id == vp.id, or_(VendorCatalogItem.name.ilike(like), VendorCatalogItem.brand.ilike(like))).limit(5)):
                results.append({"id": item.id, "title": item.name, "subtitle": f"{item.brand} • ₹{item.price_inr:,.0f}", "category": "Catalog", "route": "/dashboard/vendor/product-catalogue"})
            for proj in db.scalars(select(InstallationProject).where(InstallationProject.vendor_id == vp.id, InstallationProject.title.ilike(like)).limit(5)):
                results.append({"id": proj.id, "title": proj.title, "subtitle": f"Stage {proj.current_stage}/13", "category": "Project", "route": "/dashboard/vendor/active-projects"})

    elif role == UserRole.EXPERT.value:
        ep = db.scalar(select(ExpertProfile).where(ExpertProfile.user_id == current_user.id))
        if ep:
            for appt in db.scalars(select(ConsultationBooking).where(ConsultationBooking.expert_id == ep.id, or_(ConsultationBooking.topic.ilike(like), ConsultationBooking.scheduled_date.ilike(like))).limit(6)):
                results.append({"id": appt.id, "title": appt.topic, "subtitle": f"{appt.scheduled_date} • {appt.status}", "category": "Consultation", "route": "/dashboard/expert/appointment-requests"})

    elif role == UserRole.EV_HOST.value:
        for ch in db.scalars(select(EVCharger).where(EVCharger.host_id == current_user.id, or_(EVCharger.title.ilike(like), EVCharger.locality.ilike(like))).limit(5)):
            results.append({"id": ch.id, "title": ch.title, "subtitle": f"{ch.connector_type} • {ch.locality}", "category": "Charger", "route": "/dashboard/ev-host/my-charging-stations"})
        for bk in db.scalars(select(ChargerBooking).where(ChargerBooking.host_id == current_user.id, or_(ChargerBooking.booking_date.ilike(like), ChargerBooking.status.ilike(like))).limit(5)):
            results.append({"id": bk.id, "title": f"Booking {bk.booking_date}", "subtitle": f"{bk.time_slot} • {bk.status}", "category": "Booking", "route": "/dashboard/ev-host/booking-requests"})

    elif role == UserRole.EV_OWNER.value:
        for ch in db.scalars(select(EVCharger).where(EVCharger.is_verified.is_(True), or_(EVCharger.title.ilike(like), EVCharger.locality.ilike(like), EVCharger.connector_type.ilike(like))).limit(6)):
            results.append({"id": ch.id, "title": ch.title, "subtitle": f"{ch.connector_type} • ₹{ch.price_per_kwh_inr}/kWh • {ch.locality}", "category": "Charger", "route": "/dashboard/ev-owner/find-nearby-chargers"})
        for v in db.scalars(select(EVOwnerVehicle).where(EVOwnerVehicle.user_id == current_user.id, or_(EVOwnerVehicle.make.ilike(like), EVOwnerVehicle.model.ilike(like))).limit(4)):
            results.append({"id": v.id, "title": f"{v.make} {v.model}", "subtitle": f"{v.connector_type} • {v.battery_kwh} kWh", "category": "My EV", "route": "/dashboard/ev-owner/my-ev-profile"})

    elif role == UserRole.ADMIN.value:
        for u in db.scalars(select(User).where(or_(User.full_name.ilike(like), User.email.ilike(like), User.city.ilike(like))).limit(5)):
            results.append({"id": u.id, "title": u.full_name, "subtitle": f"{u.email} ({u.primary_role})", "category": "User", "route": "/dashboard/admin/user-management"})
        for p in db.scalars(select(InstallationProject).where(InstallationProject.title.ilike(like)).limit(4)):
            results.append({"id": p.id, "title": p.title, "subtitle": f"Project Stage {p.current_stage}/13", "category": "Project", "route": "/dashboard/admin/solar-projects"})
        for pay in db.scalars(select(PaymentTransaction).where(PaymentTransaction.receipt_number.ilike(like)).limit(4)):
            results.append({"id": pay.id, "title": pay.receipt_number, "subtitle": f"₹{pay.amount_inr} • {pay.status}", "category": "Payment", "route": "/dashboard/admin/payment-management"})

    return {"role": role, "query": term, "results": results}
