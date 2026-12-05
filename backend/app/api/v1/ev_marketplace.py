import math
import secrets
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc, or_, select
from sqlalchemy.orm import Session

from app.api.v1.deps import get_current_user
from app.core.config import get_settings
from app.core.database import get_db
from app.models.ev import ChargerBooking, EVCharger, HostPayoutRequest, PaymentTransaction
from app.models.user import User, UserRole
from app.schemas.ev import (
    ChargerBookingActionRequest,
    ChargerBookingCreateRequest,
    ChargerBookingResponse,
    EVChargerCreateRequest,
    EVChargerResponse,
    EVChargerUpdateRequest,
    HostEarningsResponse,
    PaymentOrderRequest,
    PaymentOrderResponse,
    PaymentReceiptResponse,
    PaymentVerifyRequest,
    PayoutRequestPayload,
)
from app.services.payments import (
    compute_hmac_signature,
    create_sandbox_order_id,
    create_sandbox_payment_id,
    verify_hmac_signature,
)

router = APIRouter(tags=["EV Charging Marketplace & Host Earnings"])


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(d_lon / 2) ** 2
    )
    return round(2 * r * math.asin(math.sqrt(a)), 2)


def _to_charger_response(
    charger: EVCharger, *, reveal_address: bool = False, distance_km: Optional[float] = None
) -> EVChargerResponse:
    return EVChargerResponse(
        id=charger.id,
        host_id=charger.host_id,
        host_name=charger.host.full_name if charger.host else "EV Host",
        title=charger.title,
        connector_type=charger.connector_type,
        power_kw=charger.power_kw,
        price_per_kwh_inr=charger.price_per_kwh_inr,
        price_per_hour_inr=charger.price_per_hour_inr,
        city=charger.city,
        locality=charger.locality,
        full_address=charger.full_address if reveal_address else None,
        latitude=charger.latitude,
        longitude=charger.longitude,
        amenities=charger.amenities,
        availability_hours=charger.availability_hours,
        qr_token=charger.qr_token,
        is_available=charger.is_available,
        is_verified=charger.is_verified,
        distance_km=distance_km,
    )


def _to_booking_response(booking: ChargerBooking) -> ChargerBookingResponse:
    reveal = booking.status in ("confirmed", "active", "completed")
    return ChargerBookingResponse(
        id=booking.id,
        charger_id=booking.charger_id,
        charger_title=booking.charger.title if booking.charger else "EV Charger",
        connector_type=booking.charger.connector_type if booking.charger else "Type 2",
        locality=booking.charger.locality if booking.charger else "",
        revealed_address=booking.charger.full_address if (reveal and booking.charger) else None,
        driver_id=booking.driver_id,
        driver_name=booking.driver.full_name if booking.driver else "EV Driver",
        host_id=booking.host_id,
        host_name=booking.host.full_name if booking.host else "EV Host",
        booking_date=booking.booking_date,
        time_slot=booking.time_slot,
        duration_hours=booking.duration_hours,
        estimated_kwh=booking.estimated_kwh,
        gross_amount_inr=booking.gross_amount_inr,
        platform_fee_inr=booking.platform_fee_inr,
        host_net_inr=booking.host_net_inr,
        payment_status=booking.payment_status,
        status=booking.status,
        actual_kwh_delivered=booking.actual_kwh_delivered,
        created_at=booking.created_at,
    )


@router.get("/ev-chargers", response_model=List[EVChargerResponse])
def discover_ev_chargers(
    city: Optional[str] = Query(default=None),
    connector_type: Optional[str] = Query(default=None),
    min_kw: Optional[float] = Query(default=None, ge=0),
    available_only: bool = Query(default=False),
    lat: Optional[float] = Query(default=None),
    lng: Optional[float] = Query(default=None),
    radius_km: Optional[float] = Query(default=None, gt=0),
    db: Session = Depends(get_db),
) -> List[EVChargerResponse]:
    """Discover private EV chargers (exact street address masked until booking confirmation)."""
    stmt = select(EVCharger).where(EVCharger.is_verified.is_(True))
    if city:
        stmt = stmt.where(EVCharger.city.ilike(f"%{city.strip()}%"))
    if connector_type:
        stmt = stmt.where(EVCharger.connector_type == connector_type)
    if min_kw is not None:
        stmt = stmt.where(EVCharger.power_kw >= min_kw)
    if available_only:
        stmt = stmt.where(EVCharger.is_available.is_(True))

    chargers = db.scalars(stmt.order_by(desc(EVCharger.created_at))).all()
    results: List[EVChargerResponse] = []
    for ch in chargers:
        dist = _haversine_km(lat, lng, ch.latitude, ch.longitude) if (lat is not None and lng is not None) else None
        if radius_km is not None and dist is not None and dist > radius_km:
            continue
        results.append(_to_charger_response(ch, reveal_address=False, distance_km=dist))
    return results


@router.get("/ev-chargers/mine", response_model=List[EVChargerResponse])
def list_my_chargers(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[EVChargerResponse]:
    chargers = db.scalars(
        select(EVCharger)
        .where(EVCharger.host_id == current_user.id)
        .order_by(desc(EVCharger.created_at))
    ).all()
    return [_to_charger_response(ch, reveal_address=True) for ch in chargers]


@router.post("/ev-chargers", response_model=EVChargerResponse, status_code=status.HTTP_201_CREATED)
def list_new_charger(
    payload: EVChargerCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> EVChargerResponse:
    """List a new private EV charger and auto-activate EV Host role if needed."""
    roles = list(current_user.roles or [])
    if UserRole.EV_HOST.value not in roles:
        roles.append(UserRole.EV_HOST.value)
        current_user.roles = roles

    charger = EVCharger(
        host_id=current_user.id,
        title=payload.title.strip(),
        connector_type=payload.connector_type,
        power_kw=payload.power_kw,
        price_per_kwh_inr=payload.price_per_kwh_inr,
        price_per_hour_inr=payload.price_per_hour_inr,
        city=payload.city.strip(),
        locality=payload.locality.strip(),
        full_address=payload.full_address.strip(),
        latitude=payload.latitude,
        longitude=payload.longitude,
        amenities=payload.amenities,
        availability_hours=payload.availability_hours.strip(),
        qr_token=f"SC-EV-{secrets.token_hex(4).upper()}",
        is_available=True,
        is_verified=True,
    )
    db.add(charger)
    db.commit()
    db.refresh(charger)
    return _to_charger_response(charger, reveal_address=True)


@router.patch("/ev-chargers/{charger_id}", response_model=EVChargerResponse)
def update_my_charger(
    charger_id: str,
    payload: EVChargerUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> EVChargerResponse:
    charger = db.get(EVCharger, charger_id)
    if not charger or charger.host_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="EV charger not found.")
    if payload.is_available is not None:
        charger.is_available = payload.is_available
    if payload.price_per_kwh_inr is not None:
        charger.price_per_kwh_inr = payload.price_per_kwh_inr
    if payload.availability_hours is not None:
        charger.availability_hours = payload.availability_hours.strip()
    db.commit()
    db.refresh(charger)
    return _to_charger_response(charger, reveal_address=True)


@router.get("/qr/lookup/{qr_token}", response_model=EVChargerResponse)
def lookup_charger_by_qr(qr_token: str, db: Session = Depends(get_db)) -> EVChargerResponse:
    charger = db.scalar(select(EVCharger).where(EVCharger.qr_token == qr_token.strip().upper()))
    if not charger:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Charger QR token not found.")
    return _to_charger_response(charger, reveal_address=False)


@router.post("/charger-bookings", response_model=ChargerBookingResponse, status_code=status.HTTP_201_CREATED)
def create_charger_booking(
    payload: ChargerBookingCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ChargerBookingResponse:
    charger = db.get(EVCharger, payload.charger_id)
    if not charger or not charger.is_available:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Charger unavailable or not found.")
    if charger.host_id == current_user.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You cannot book your own charger.")

    energy_cost = payload.estimated_kwh * charger.price_per_kwh_inr
    time_cost = payload.duration_hours * charger.price_per_hour_inr
    gross = round(energy_cost + time_cost, 2)
    platform_fee = round(gross * 0.10, 2)
    host_net = round(gross - platform_fee, 2)

    booking = ChargerBooking(
        charger_id=charger.id,
        driver_id=current_user.id,
        host_id=charger.host_id,
        booking_date=payload.booking_date.strip(),
        time_slot=payload.time_slot.strip(),
        duration_hours=payload.duration_hours,
        estimated_kwh=payload.estimated_kwh,
        gross_amount_inr=gross,
        platform_fee_inr=platform_fee,
        host_net_inr=host_net,
        payment_status="unpaid",
        status="pending",
    )
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return _to_booking_response(booking)


@router.get("/charger-bookings", response_model=List[ChargerBookingResponse])
def list_charger_bookings(
    role: Optional[str] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[ChargerBookingResponse]:
    if role == "host":
        cond = ChargerBooking.host_id == current_user.id
    elif role == "driver":
        cond = ChargerBooking.driver_id == current_user.id
    else:
        cond = or_(
            ChargerBooking.driver_id == current_user.id,
            ChargerBooking.host_id == current_user.id,
        )
    rows = db.scalars(
        select(ChargerBooking).where(cond).order_by(desc(ChargerBooking.created_at))
    ).all()
    return [_to_booking_response(r) for r in rows]


@router.patch("/charger-bookings/{booking_id}/action", response_model=ChargerBookingResponse)
def act_on_charger_booking(
    booking_id: str,
    payload: ChargerBookingActionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ChargerBookingResponse:
    booking = db.get(ChargerBooking, booking_id)
    if not booking:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")

    is_host = booking.host_id == current_user.id
    is_driver = booking.driver_id == current_user.id
    if not (is_host or is_driver):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized for this booking.")

    if payload.action in ("confirm", "decline", "start_session", "complete_session") and not is_host:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the charger host can perform this session action.",
        )

    now = datetime.now(timezone.utc)
    if payload.action == "confirm":
        booking.status = "confirmed"
    elif payload.action == "decline":
        booking.status = "cancelled"
    elif payload.action == "cancel":
        booking.status = "cancelled"
    elif payload.action == "start_session":
        booking.status = "active"
        booking.session_started_at = now
    elif payload.action == "complete_session":
        booking.status = "completed"
        booking.session_completed_at = now
        booking.actual_kwh_delivered = payload.actual_kwh_delivered or booking.estimated_kwh

    db.commit()
    db.refresh(booking)
    return _to_booking_response(booking)


@router.post("/payments/orders", response_model=PaymentOrderResponse, status_code=status.HTTP_201_CREATED)
def create_payment_order(
    payload: PaymentOrderRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaymentOrderResponse:
    booking = db.get(ChargerBooking, payload.booking_id)
    if not booking or booking.driver_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")
    if booking.payment_status == "paid":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Booking is already paid.")

    order_id = create_sandbox_order_id()
    sandbox_payment_id = create_sandbox_payment_id()
    sandbox_sig = compute_hmac_signature(order_id, sandbox_payment_id)

    tx = PaymentTransaction(
        booking_id=booking.id,
        user_id=current_user.id,
        order_id=order_id,
        amount_inr=booking.gross_amount_inr,
        mode=get_settings().payment_mode,
        status="created",
        receipt_number=f"SC-RCPT-{secrets.token_hex(4).upper()}",
    )
    db.add(tx)
    db.commit()
    db.refresh(tx)

    return PaymentOrderResponse(
        transaction_id=tx.id,
        booking_id=booking.id,
        order_id=order_id,
        amount_inr=tx.amount_inr,
        currency=tx.currency,
        mode=tx.mode,
        sandbox_payment_id=sandbox_payment_id,
        sandbox_signature=sandbox_sig,
    )


@router.post("/payments/verify", response_model=PaymentReceiptResponse)
def verify_payment(
    payload: PaymentVerifyRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PaymentReceiptResponse:
    tx = db.scalar(
        select(PaymentTransaction).where(
            PaymentTransaction.order_id == payload.order_id,
            PaymentTransaction.user_id == current_user.id,
        )
    )
    if not tx:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment order not found.")

    if not verify_hmac_signature(payload.order_id, payload.payment_id, payload.signature):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid payment signature.")

    tx.payment_id = payload.payment_id
    tx.signature = payload.signature
    tx.status = "verified"

    booking = db.get(ChargerBooking, tx.booking_id)
    if booking:
        booking.payment_status = "paid"

    db.commit()
    db.refresh(tx)
    return PaymentReceiptResponse(
        transaction_id=tx.id,
        booking_id=tx.booking_id,
        order_id=tx.order_id,
        payment_id=tx.payment_id or "",
        amount_inr=tx.amount_inr,
        status=tx.status,
        receipt_number=tx.receipt_number,
    )


@router.get("/earnings", response_model=HostEarningsResponse)
def get_host_earnings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> HostEarningsResponse:
    """Return host gross/net earnings ledger and payout history."""
    paid_bookings = db.scalars(
        select(ChargerBooking).where(
            ChargerBooking.host_id == current_user.id,
            ChargerBooking.payment_status == "paid",
            ChargerBooking.status != "cancelled",
        )
    ).all()

    gross = round(sum(b.gross_amount_inr for b in paid_bookings), 2)
    fees = round(sum(b.platform_fee_inr for b in paid_bookings), 2)
    net = round(sum(b.host_net_inr for b in paid_bookings), 2)
    completed = sum(1 for b in paid_bookings if b.status == "completed")

    payouts = db.scalars(
        select(HostPayoutRequest)
        .where(HostPayoutRequest.host_id == current_user.id)
        .order_by(desc(HostPayoutRequest.created_at))
    ).all()
    total_payouts = round(sum(p.amount_inr for p in payouts), 2)
    available = round(max(0.0, net - total_payouts), 2)

    return HostEarningsResponse(
        gross_earnings_inr=gross,
        platform_fees_inr=fees,
        net_earnings_inr=net,
        total_payouts_requested_inr=total_payouts,
        available_balance_inr=available,
        completed_sessions=completed,
        payout_history=[
            {
                "id": p.id,
                "amount_inr": p.amount_inr,
                "upi_or_bank": p.upi_or_bank,
                "status": p.status,
                "created_at": p.created_at.isoformat(),
            }
            for p in payouts
        ],
    )


@router.post("/earnings/payouts", status_code=status.HTTP_201_CREATED)
def request_host_payout(
    payload: PayoutRequestPayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    earnings = get_host_earnings(current_user=current_user, db=db)
    if payload.amount_inr > earnings.available_balance_inr:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Requested amount exceeds available balance (₹{earnings.available_balance_inr}).",
        )

    payout = HostPayoutRequest(
        host_id=current_user.id,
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
