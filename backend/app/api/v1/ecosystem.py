from typing import Any, Dict, List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import desc, func, or_, select
from sqlalchemy.orm import Session

from app.api.v1.deps import get_current_user, get_optional_current_user, require_roles
from app.core.database import get_db
from app.models.consultation import ConsultationBooking, ExpertProfile
from app.models.ecosystem import (
    InstallationProject,
    QuotationRequest,
    SolarCollective,
    VendorProfile,
)
from app.models.ev import ChargerBooking, EVCharger
from app.models.user import User, UserRole
from app.schemas.ecosystem import (
    CollectiveCreateRequest,
    CollectiveJoinRequest,
    CollectiveResponse,
    InstallationResponse,
    InstallationStageUpdateRequest,
    QuotationCreateRequest,
    QuotationRespondRequest,
    QuotationResponse,
    SchemeEligibilityRequest,
    VendorResponse,
)
from app.services.solar_calculator import compute_pm_surya_ghar_subsidy

router = APIRouter(tags=["Vendors, Schemes, Installations & Admin"])

INSTALLATION_STAGES = [
    "1. Site Survey & Shadow Audit",
    "2. 3D Array & Structural Design",
    "3. Quotation & Contract Sign-off",
    "4. DISCOM Feasibility Application",
    "5. PM Surya Ghar Portal Registration",
    "6. Mounting Structure Fabrication",
    "7. Solar PV Module Installation",
    "8. String Inverter & ACDB/DCDB Wiring",
    "9. Earthing & Lightning Arrester Setup",
    "10. Safety & Insulation Testing",
    "11. DISCOM Bi-Directional Net Meter Fitment",
    "12. Commissioning & Grid Sync",
    "13. Subsidy Disbursement & Handover",
]

SOLAR_SCHEMES = [
    {
        "id": "pm-surya-ghar",
        "title": "PM Surya Ghar: Muft Bijli Yojana",
        "authority": "Ministry of New & Renewable Energy (MNRE), Govt. of India",
        "max_benefit": "Up to ₹78,000 Direct Subsidy",
        "summary": "Central subsidy of ₹30,000/kW up to 2 kW and ₹18,000/kW for 2–3 kW (capped at ₹78,000) for residential grid-connected rooftop solar.",
        "official_url": "https://pmsuryaghar.gov.in",
        "documents": ["Latest Electricity Bill", "Aadhaar Card", "Property Tax / Ownership Proof", "Cancelled Cheque"],
    },
    {
        "id": "karnataka-net-metering",
        "title": "Karnataka BESCOM / ESCOM Net-Metering Policy",
        "authority": "KERC & Karnataka DISCOMs",
        "max_benefit": "Bi-directional export bill credit",
        "summary": "Allows rooftop solar owners to export surplus daytime generation to the grid and offset monthly utility charges.",
        "official_url": "https://bescom.karnataka.gov.in",
        "documents": ["CEIG/Safety Self-Certification", "Grid Sync Test Report", "PPA Agreement"],
    },
    {
        "id": "ev-home-solar-tariff",
        "title": "Solar + EV Home Charging Readiness Rebate",
        "authority": "State Clean Mobility Guidelines",
        "max_benefit": "Dedicated EV meter & daytime solar offset",
        "summary": "Pair rooftop solar generation with private Level-2 AC home chargers to cut EV running costs and monetize idle charging hours.",
        "official_url": "https://e-amrit.niti.gov.in",
        "documents": ["Sanctioned Load Upgrade Form", "RCD Type-A/B Protection Spec"],
    },
]


@router.get("/vendors", response_model=List[VendorResponse])
def list_vendors(db: Session = Depends(get_db)) -> List[VendorResponse]:
    rows = db.scalars(
        select(VendorProfile)
        .where(VendorProfile.is_verified.is_(True))
        .order_by(desc(VendorProfile.rating_avg))
    ).all()
    return [
        VendorResponse(
            id=v.id,
            user_id=v.user_id,
            company_name=v.company_name,
            city=v.city,
            state=v.state,
            mnre_empanelled=v.mnre_empanelled,
            warranty_years=v.warranty_years,
            price_per_kw_inr=v.price_per_kw_inr,
            panel_brands=v.panel_brands,
            rating_avg=v.rating_avg,
            is_verified=v.is_verified,
        )
        for v in rows
    ]


@router.post("/quotations", response_model=QuotationResponse, status_code=status.HTTP_201_CREATED)
def request_quotation(
    payload: QuotationCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> QuotationResponse:
    vendor = db.get(VendorProfile, payload.vendor_id)
    if not vendor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vendor not found.")

    quote = QuotationRequest(
        customer_id=current_user.id,
        vendor_id=vendor.id,
        system_kw=payload.system_kw,
        notes=payload.notes,
        status="requested",
    )
    db.add(quote)
    db.commit()
    db.refresh(quote)
    return QuotationResponse(
        id=quote.id,
        customer_id=quote.customer_id,
        customer_name=current_user.full_name,
        vendor_id=vendor.id,
        vendor_name=vendor.company_name,
        system_kw=quote.system_kw,
        notes=quote.notes,
        quoted_total_inr=quote.quoted_total_inr,
        inverter_brand=quote.inverter_brand,
        status=quote.status,
        created_at=quote.created_at,
    )


@router.get("/quotations", response_model=List[QuotationResponse])
def list_quotations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[QuotationResponse]:
    vendor_prof = db.scalar(select(VendorProfile).where(VendorProfile.user_id == current_user.id))
    cond = QuotationRequest.customer_id == current_user.id
    if vendor_prof:
        cond = or_(cond, QuotationRequest.vendor_id == vendor_prof.id)

    rows = db.scalars(select(QuotationRequest).where(cond).order_by(desc(QuotationRequest.created_at))).all()
    return [
        QuotationResponse(
            id=q.id,
            customer_id=q.customer_id,
            customer_name=q.customer.full_name if q.customer else "Customer",
            vendor_id=q.vendor_id,
            vendor_name=q.vendor.company_name if q.vendor else "Vendor",
            system_kw=q.system_kw,
            notes=q.notes,
            quoted_total_inr=q.quoted_total_inr,
            inverter_brand=q.inverter_brand,
            status=q.status,
            created_at=q.created_at,
        )
        for q in rows
    ]


@router.patch("/quotations/{quote_id}/respond", response_model=QuotationResponse)
def respond_to_quotation(
    quote_id: str,
    payload: QuotationRespondRequest,
    current_user: User = Depends(require_roles(UserRole.VENDOR.value)),
    db: Session = Depends(get_db),
) -> QuotationResponse:
    quote = db.get(QuotationRequest, quote_id)
    vendor_prof = db.scalar(select(VendorProfile).where(VendorProfile.user_id == current_user.id))
    if not quote or not vendor_prof or quote.vendor_id != vendor_prof.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Quotation not found.")

    quote.quoted_total_inr = payload.quoted_total_inr
    quote.inverter_brand = payload.inverter_brand.strip()
    quote.status = "quoted"
    db.commit()
    db.refresh(quote)
    return QuotationResponse(
        id=quote.id,
        customer_id=quote.customer_id,
        customer_name=quote.customer.full_name if quote.customer else "Customer",
        vendor_id=quote.vendor_id,
        vendor_name=vendor_prof.company_name,
        system_kw=quote.system_kw,
        notes=quote.notes,
        quoted_total_inr=quote.quoted_total_inr,
        inverter_brand=quote.inverter_brand,
        status=quote.status,
        created_at=quote.created_at,
    )


@router.get("/installations/stages")
def get_installation_stages() -> List[Dict[str, Any]]:
    return [{"stage": idx + 1, "title": title} for idx, title in enumerate(INSTALLATION_STAGES)]


@router.get("/installations", response_model=List[InstallationResponse])
def list_installations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[InstallationResponse]:
    vendor_prof = db.scalar(select(VendorProfile).where(VendorProfile.user_id == current_user.id))
    cond = InstallationProject.customer_id == current_user.id
    if vendor_prof:
        cond = or_(cond, InstallationProject.vendor_id == vendor_prof.id)

    rows = db.scalars(select(InstallationProject).where(cond)).all()
    return [
        InstallationResponse(
            id=p.id,
            title=p.title,
            system_kw=p.system_kw,
            current_stage=p.current_stage,
            stage_name=INSTALLATION_STAGES[max(0, min(12, p.current_stage - 1))],
            stage_notes=p.stage_notes,
            vendor_name=p.vendor.company_name if p.vendor else "Vendor",
            customer_name=p.customer.full_name if p.customer else "Customer",
        )
        for p in rows
    ]


@router.patch("/installations/{project_id}", response_model=InstallationResponse)
def update_installation_stage(
    project_id: str,
    payload: InstallationStageUpdateRequest,
    current_user: User = Depends(require_roles(UserRole.VENDOR.value, UserRole.ADMIN.value)),
    db: Session = Depends(get_db),
) -> InstallationResponse:
    project = db.get(InstallationProject, project_id)
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Installation project not found.")
    project.current_stage = payload.current_stage
    if payload.stage_notes is not None:
        project.stage_notes = payload.stage_notes.strip()
    db.commit()
    db.refresh(project)
    return InstallationResponse(
        id=project.id,
        title=project.title,
        system_kw=project.system_kw,
        current_stage=project.current_stage,
        stage_name=INSTALLATION_STAGES[max(0, min(12, project.current_stage - 1))],
        stage_notes=project.stage_notes,
        vendor_name=project.vendor.company_name if project.vendor else "Vendor",
        customer_name=project.customer.full_name if project.customer else "Customer",
    )


@router.get("/schemes")
def list_schemes() -> List[Dict[str, Any]]:
    return SOLAR_SCHEMES


@router.post("/schemes/eligibility-check")
def check_scheme_eligibility(payload: SchemeEligibilityRequest) -> Dict[str, Any]:
    subsidy = compute_pm_surya_ghar_subsidy(payload.system_kw, payload.property_type, "on_grid")
    eligible = payload.property_type == "residential" and subsidy > 0
    return {
        "eligible_for_pm_surya_ghar": eligible,
        "estimated_subsidy_inr": subsidy,
        "state": payload.state,
        "notes": (
            f"Eligible for ₹{int(subsidy):,} central subsidy on a {payload.system_kw} kW residential grid-tied array."
            if eligible
            else "PM Surya Ghar central subsidy applies to residential grid-connected rooftops; commercial installations may claim accelerated depreciation instead."
        ),
    }


@router.get("/communities", response_model=List[CollectiveResponse])
def list_collectives(
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
) -> List[CollectiveResponse]:
    rows = db.scalars(select(SolarCollective).order_by(desc(SolarCollective.aggregate_kw))).all()
    uid = current_user.id if current_user else None
    return [
        CollectiveResponse(
            id=c.id,
            name=c.name,
            locality=c.locality,
            city=c.city,
            member_count=c.member_count,
            aggregate_kw=c.aggregate_kw,
            estimated_discount_pct=c.estimated_discount_pct,
            joined=bool(uid and uid in (c.member_user_ids or [])),
        )
        for c in rows
    ]


@router.post("/communities", response_model=CollectiveResponse, status_code=status.HTTP_201_CREATED)
def create_collective(
    payload: CollectiveCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CollectiveResponse:
    collective = SolarCollective(
        name=payload.name.strip(),
        locality=payload.locality.strip(),
        city=payload.city.strip(),
        member_count=1,
        aggregate_kw=payload.initial_kw,
        estimated_discount_pct=10,
        member_user_ids=[current_user.id],
    )
    db.add(collective)
    db.commit()
    db.refresh(collective)
    return CollectiveResponse(
        id=collective.id,
        name=collective.name,
        locality=collective.locality,
        city=collective.city,
        member_count=collective.member_count,
        aggregate_kw=collective.aggregate_kw,
        estimated_discount_pct=collective.estimated_discount_pct,
        joined=True,
    )


@router.post("/communities/{collective_id}/join", response_model=CollectiveResponse)
def join_collective(
    collective_id: str,
    payload: CollectiveJoinRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CollectiveResponse:
    collective = db.get(SolarCollective, collective_id)
    if not collective:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Collective not found.")
    members = list(collective.member_user_ids or [])
    if current_user.id not in members:
        members.append(current_user.id)
        collective.member_user_ids = members
        collective.member_count = len(members)
        collective.aggregate_kw = round(collective.aggregate_kw + payload.kw_demand, 1)
        collective.estimated_discount_pct = min(22, 10 + collective.member_count)
        db.commit()
        db.refresh(collective)

    return CollectiveResponse(
        id=collective.id,
        name=collective.name,
        locality=collective.locality,
        city=collective.city,
        member_count=collective.member_count,
        aggregate_kw=collective.aggregate_kw,
        estimated_discount_pct=collective.estimated_discount_pct,
        joined=True,
    )


@router.get("/admin/overview")
def get_admin_overview(
    _admin: User = Depends(require_roles(UserRole.ADMIN.value)),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    return {
        "total_users": db.scalar(select(func.count(User.id))) or 0,
        "verified_experts": db.scalar(select(func.count(ExpertProfile.id))) or 0,
        "verified_vendors": db.scalar(select(func.count(VendorProfile.id))) or 0,
        "ev_chargers": db.scalar(select(func.count(EVCharger.id))) or 0,
        "ev_bookings": db.scalar(select(func.count(ChargerBooking.id))) or 0,
        "consultations": db.scalar(select(func.count(ConsultationBooking.id))) or 0,
    }
