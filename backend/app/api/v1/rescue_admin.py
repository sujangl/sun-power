from typing import Any, Dict, List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import desc, func, select
from sqlalchemy.orm import Session

from app.api.v1.deps import require_roles
from app.core.database import get_db
from app.models.rescue import (
    EVAgentPayout,
    EVAssistanceRequest,
    EVRescuePayment,
    EVServiceCategory,
    EVServiceDispute,
    EVServiceInvoice,
    ServiceAgentDocument,
    ServiceAgentProfile,
)
from app.models.user import User, UserRole
from app.schemas.rescue import (
    AdminDisputeResolveRequest,
    AdminVerifyAgentRequest,
    RescueCategoryResponse,
    RescueCategoryUpdateRequest,
)

router = APIRouter(prefix="/rescue/admin", tags=["EV Rescue — Admin Governance"])


@router.get("/overview")
def get_rescue_admin_overview(
    _admin: User = Depends(require_roles(UserRole.ADMIN.value)),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    total_agents = db.scalar(select(func.count(ServiceAgentProfile.id))) or 0
    verified_agents = (
        db.scalar(
            select(func.count(ServiceAgentProfile.id)).where(
                ServiceAgentProfile.verification_status == "approved"
            )
        )
        or 0
    )
    pending_agents = (
        db.scalar(
            select(func.count(ServiceAgentProfile.id)).where(
                ServiceAgentProfile.verification_status == "pending"
            )
        )
        or 0
    )
    online_agents = (
        db.scalar(
            select(func.count(ServiceAgentProfile.id)).where(
                ServiceAgentProfile.verification_status == "approved",
                ServiceAgentProfile.is_online.is_(True),
            )
        )
        or 0
    )
    active_requests = (
        db.scalar(
            select(func.count(EVAssistanceRequest.id)).where(
                EVAssistanceRequest.status.in_(
                    ["searching", "assigned", "on_the_way", "arrived", "diagnosing", "in_progress", "waiting_parts"]
                )
            )
        )
        or 0
    )
    completed_jobs = (
        db.scalar(
            select(func.count(EVAssistanceRequest.id)).where(
                EVAssistanceRequest.status.in_(["completed", "confirmed", "paid"])
            )
        )
        or 0
    )
    cancelled_jobs = (
        db.scalar(
            select(func.count(EVAssistanceRequest.id)).where(
                EVAssistanceRequest.status == "cancelled"
            )
        )
        or 0
    )

    paid_invoices = db.scalars(
        select(EVServiceInvoice).where(EVServiceInvoice.payment_status == "paid")
    ).all()
    total_tx_value = round(sum(i.gross_total_inr for i in paid_invoices), 2)
    platform_commissions = round(sum(i.platform_commission_inr for i in paid_invoices), 2)
    payouts = db.scalars(select(EVAgentPayout)).all()
    agent_payouts = round(sum(p.amount_inr for p in payouts), 2)

    return {
        "total_agents": total_agents,
        "verified_agents": verified_agents,
        "pending_verification": pending_agents,
        "online_agents": online_agents,
        "active_requests": active_requests,
        "completed_jobs": completed_jobs,
        "cancelled_jobs": cancelled_jobs,
        "total_transaction_value_inr": total_tx_value,
        "platform_commissions_inr": platform_commissions,
        "agent_payouts_inr": agent_payouts,
    }


@router.get("/agents")
def list_all_rescue_agents(
    _admin: User = Depends(require_roles(UserRole.ADMIN.value)),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    rows = db.scalars(
        select(ServiceAgentProfile).order_by(desc(ServiceAgentProfile.created_at))
    ).all()
    return [
        {
            "id": a.id,
            "user_id": a.user_id,
            "full_name": a.user.full_name if a.user else "Agent",
            "email": a.user.email if a.user else "",
            "headline": a.headline,
            "service_city": a.service_city,
            "service_radius_km": a.service_radius_km,
            "supported_vehicles": a.supported_vehicles,
            "verification_status": a.verification_status,
            "is_online": a.is_online,
            "rating_avg": a.rating_avg,
            "total_jobs": a.total_jobs,
            "documents": [
                {
                    "id": d.id,
                    "doc_type": d.doc_type,
                    "doc_number": d.doc_number,
                    "status": d.status,
                }
                for d in a.documents
            ],
        }
        for a in rows
    ]


@router.patch("/agents/{agent_id}/verify")
def verify_rescue_agent(
    agent_id: str,
    payload: AdminVerifyAgentRequest,
    _admin: User = Depends(require_roles(UserRole.ADMIN.value)),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    ag = db.get(ServiceAgentProfile, agent_id)
    if not ag:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service agent not found.")
    ag.verification_status = payload.verification_status
    if payload.verification_status in ("rejected", "suspended"):
        ag.is_online = False

    for doc in ag.documents:
        doc.status = "approved" if payload.verification_status == "approved" else "rejected"
        if payload.reviewer_notes:
            doc.reviewer_notes = payload.reviewer_notes.strip()

    db.commit()
    return {"id": ag.id, "verification_status": ag.verification_status, "is_online": ag.is_online}


@router.get("/requests")
def list_all_rescue_requests(
    _admin: User = Depends(require_roles(UserRole.ADMIN.value)),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    rows = db.scalars(
        select(EVAssistanceRequest).order_by(desc(EVAssistanceRequest.created_at)).limit(50)
    ).all()
    return [
        {
            "id": r.id,
            "customer_name": r.customer.full_name if r.customer else "Customer",
            "category_slug": r.category_slug,
            "vehicle_type": r.vehicle_type,
            "vehicle_brand": r.vehicle_brand,
            "status": r.status,
            "estimated_fee_inr": r.estimated_fee_inr,
            "hazard_flagged": r.hazard_flagged,
            "latitude": r.latitude,
            "longitude": r.longitude,
            "created_at": r.created_at.isoformat(),
        }
        for r in rows
    ]


@router.put("/categories/{slug}", response_model=RescueCategoryResponse)
def update_category_pricing(
    slug: str,
    payload: RescueCategoryUpdateRequest,
    _admin: User = Depends(require_roles(UserRole.ADMIN.value)),
    db: Session = Depends(get_db),
) -> RescueCategoryResponse:
    cat = db.scalar(select(EVServiceCategory).where(EVServiceCategory.slug == slug))
    if not cat:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")
    cat.base_inspection_fee_inr = payload.base_inspection_fee_inr
    cat.travel_fee_per_km_inr = payload.travel_fee_per_km_inr
    cat.labour_fee_inr = payload.labour_fee_inr
    cat.emergency_surcharge_inr = payload.emergency_surcharge_inr
    cat.commission_pct = payload.commission_pct
    cat.min_charge_inr = payload.min_charge_inr
    db.commit()
    db.refresh(cat)
    return RescueCategoryResponse.model_validate(cat)


@router.get("/disputes")
def list_disputes(
    _admin: User = Depends(require_roles(UserRole.ADMIN.value)),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    rows = db.scalars(select(EVServiceDispute).order_by(desc(EVServiceDispute.created_at))).all()
    return [
        {
            "id": d.id,
            "request_id": d.request_id,
            "reason": d.reason,
            "status": d.status,
            "admin_notes": d.admin_notes,
            "refund_amount_inr": d.refund_amount_inr,
            "created_at": d.created_at.isoformat(),
        }
        for d in rows
    ]


@router.patch("/disputes/{dispute_id}")
def resolve_dispute(
    dispute_id: str,
    payload: AdminDisputeResolveRequest,
    _admin: User = Depends(require_roles(UserRole.ADMIN.value)),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    dispute = db.get(EVServiceDispute, dispute_id)
    if not dispute:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Dispute not found.")

    dispute.status = payload.status
    dispute.admin_notes = payload.admin_notes.strip() if payload.admin_notes else None
    dispute.refund_amount_inr = payload.refund_amount_inr

    if payload.status == "resolved_refund" and payload.refund_amount_inr > 0:
        invoice = db.scalar(
            select(EVServiceInvoice).where(EVServiceInvoice.request_id == dispute.request_id)
        )
        if invoice:
            invoice.payment_status = "refunded"
            payment = db.scalar(
                select(EVRescuePayment).where(EVRescuePayment.invoice_id == invoice.id)
            )
            if payment:
                payment.status = "refunded"
                payment.refund_amount_inr = payload.refund_amount_inr

    db.commit()
    return {
        "id": dispute.id,
        "status": dispute.status,
        "refund_amount_inr": dispute.refund_amount_inr,
    }
