import math
from collections import defaultdict
from datetime import datetime, timezone
from typing import Any, Dict, List, Set

from fastapi import WebSocket
from sqlalchemy import update
from sqlalchemy.orm import Session

from app.models.rescue import (
    EVAssistanceOffer,
    EVAssistanceRequest,
    EVAssistanceStatusHistory,
    EVServiceCategory,
    ServiceAgentProfile,
)

HAZARD_KEYWORDS = (
    "fire",
    "smoke",
    "spark",
    "burning",
    "burnt",
    "swelling",
    "swollen",
    "bulging",
    "overheat",
    "thermal",
    "explosion",
    "acid",
    "electrocution",
)


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Compute great-circle distance in kilometers."""
    r = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(d_lon / 2) ** 2
    )
    return round(2 * r * math.asin(math.sqrt(a)), 2)


def estimate_eta_minutes(distance_km: float) -> int:
    """Estimate travel ETA assuming ~24 km/h urban EV rescue speed plus dispatch buffer."""
    return max(5, round((distance_km / 24.0) * 60) + 4)


def detect_safety_hazard(symptoms: List[str], description: str, category_slug: str) -> bool:
    """Flag severe battery/fire/accident hazards requiring emergency safety protocols."""
    text = f"{' '.join(symptoms)} {description} {category_slug}".lower()
    return any(keyword in text for keyword in HAZARD_KEYWORDS)


def compute_rescue_estimate(
    category: EVServiceCategory,
    distance_km: float = 4.0,
    is_emergency: bool = True,
) -> Dict[str, float]:
    """Compute transparent fee breakdown and commission split from admin-configured rates."""
    inspection = round(category.base_inspection_fee_inr, 2)
    travel = round(max(1.0, distance_km) * category.travel_fee_per_km_inr, 2)
    labour = round(category.labour_fee_inr, 2)
    surcharge = round(category.emergency_surcharge_inr if is_emergency else 0.0, 2)
    raw_total = inspection + travel + labour + surcharge
    gross_total = round(max(category.min_charge_inr, raw_total), 2)
    commission = round(gross_total * (category.commission_pct / 100.0), 2)
    agent_net = round(gross_total - commission, 2)
    return {
        "inspection_fee_inr": inspection,
        "travel_fee_inr": travel,
        "labour_fee_inr": labour,
        "emergency_surcharge_inr": surcharge,
        "gross_total_inr": gross_total,
        "commission_pct": category.commission_pct,
        "platform_commission_inr": commission,
        "agent_net_inr": agent_net,
    }


def agent_matches_request(
    agent: ServiceAgentProfile,
    *,
    customer_lat: float,
    customer_lng: float,
    vehicle_type: str,
    category_slug: str,
    max_radius_km: float,
) -> tuple[bool, float]:
    """Check verification, availability, vehicle/skill compatibility, and geospatial radius."""
    if agent.verification_status != "approved" or not agent.is_online:
        return False, 0.0
    if agent.current_lat is None or agent.current_lng is None:
        return False, 0.0

    dist = haversine_km(customer_lat, customer_lng, agent.current_lat, agent.current_lng)
    effective_limit = min(agent.service_radius_km, max_radius_km)
    if dist > effective_limit:
        return False, dist

    vehicles = agent.supported_vehicles or []
    if vehicles and vehicle_type not in vehicles and "Other" not in vehicles:
        return False, dist

    specs = agent.specializations or []
    if specs and category_slug not in specs and "all" not in specs:
        # Allow general breakdown / towing agents if matched
        if category_slug not in ("emergency-breakdown", "other"):
            return False, dist

    return True, dist


def _as_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def accept_request_atomically(
    db: Session,
    *,
    request_id: str,
    agent: ServiceAgentProfile,
) -> bool:
    """
    Concurrency-safe atomic assignment:
    only succeeds if the request is still in 'searching' and unassigned.
    Prevents race conditions when multiple agents click Accept simultaneously.
    """
    now = datetime.now(timezone.utc)
    existing = db.get(EVAssistanceRequest, request_id)
    if not existing or existing.status != "searching" or existing.assigned_agent_id is not None:
        return False
    if _as_utc(existing.expires_at) <= now:
        existing.status = "expired"
        db.commit()
        return False

    stmt = (
        update(EVAssistanceRequest)
        .where(
            EVAssistanceRequest.id == request_id,
            EVAssistanceRequest.status == "searching",
            EVAssistanceRequest.assigned_agent_id.is_(None),
        )
        .values(
            assigned_agent_id=agent.id,
            status="assigned",
            updated_at=now,
        )
    )
    result = db.execute(stmt)
    if result.rowcount != 1:
        db.rollback()
        return False

    # Mark winning offer accepted and close competing pending offers
    db.execute(
        update(EVAssistanceOffer)
        .where(
            EVAssistanceOffer.request_id == request_id,
            EVAssistanceOffer.agent_id == agent.id,
        )
        .values(status="accepted", responded_at=now)
    )
    db.execute(
        update(EVAssistanceOffer)
        .where(
            EVAssistanceOffer.request_id == request_id,
            EVAssistanceOffer.agent_id != agent.id,
            EVAssistanceOffer.status == "pending",
        )
        .values(status="closed", responded_at=now)
    )
    db.add(
        EVAssistanceStatusHistory(
            request_id=request_id,
            actor_user_id=agent.user_id,
            from_status="searching",
            to_status="assigned",
            note=f"Assigned atomically to verified agent {agent.id}.",
        )
    )
    db.commit()
    return True


class RescueConnectionManager:
    """In-memory WebSocket hub broadcasting real-time location and status updates per request."""

    def __init__(self) -> None:
        self._rooms: Dict[str, Set[WebSocket]] = defaultdict(set)

    async def connect(self, request_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        self._rooms[request_id].add(websocket)

    def disconnect(self, request_id: str, websocket: WebSocket) -> None:
        if request_id in self._rooms:
            self._rooms[request_id].discard(websocket)
            if not self._rooms[request_id]:
                del self._rooms[request_id]

    async def broadcast(self, request_id: str, event: Dict[str, Any]) -> None:
        sockets = list(self._rooms.get(request_id, ()))
        for ws in sockets:
            try:
                await ws.send_json(event)
            except Exception:
                self.disconnect(request_id, ws)


rescue_ws_manager = RescueConnectionManager()
