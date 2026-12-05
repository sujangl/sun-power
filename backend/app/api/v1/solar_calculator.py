from typing import Any, Dict, List

from fastapi import APIRouter, Depends
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.api.v1.deps import get_current_user, get_optional_current_user
from app.core.database import get_db
from app.models.solar import SolarCalculation
from app.models.user import User
from app.schemas.solar import (
    SolarCalculationHistoryItem,
    SolarCalculationRequest,
    SolarStateProfile,
    UsageBillRequest,
)
from app.services.solar_calculator import (
    STATE_SOLAR_PROFILES,
    calculate_solar_roi,
    generate_usage_bill,
)

router = APIRouter(prefix="/solar-calculations", tags=["Solar ROI Calculator"])


@router.get("/profiles", response_model=List[SolarStateProfile])
def list_solar_profiles() -> List[SolarStateProfile]:
    """Return regional DISCOM tariff and solar irradiance profiles."""
    return [
        SolarStateProfile(
            state=state_name,
            specific_yield_kwh_per_kw_day=data["specific_yield_kwh_per_kw_day"],
            default_tariff_inr_per_kwh=data["default_tariff_inr_per_kwh"],
            export_tariff_inr_per_kwh=data["export_tariff_inr_per_kwh"],
            discoms=data["discoms"],
        )
        for state_name, data in STATE_SOLAR_PROFILES.items()
    ]


@router.post("/calculate")
def run_solar_calculation(
    payload: SolarCalculationRequest,
    current_user: User | None = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Run solar sizing, subsidy, and 25-year ROI calculation."""
    result = calculate_solar_roi(
        state=payload.state,
        discom=payload.discom,
        property_type=payload.property_type,
        system_type=payload.system_type,
        monthly_bill_inr=payload.monthly_bill_inr,
        roof_area_sqft=payload.roof_area_sqft,
        shading_level=payload.shading_level,
        panel_wattage_wp=payload.panel_wattage_wp,
        tariff_override_inr=payload.tariff_override_inr,
        system_size_override_kw=payload.system_size_override_kw,
        self_consumption_ratio=payload.self_consumption_ratio,
    )

    saved_id: str | None = None
    if current_user and payload.save:
        record = SolarCalculation(
            user_id=current_user.id,
            state=result["inputs"]["state"],
            discom=result["inputs"]["discom"],
            property_type=payload.property_type,
            system_type=payload.system_type,
            monthly_bill_inr=payload.monthly_bill_inr,
            roof_area_sqft=payload.roof_area_sqft,
            recommended_kw=result["sizing"]["recommended_kw"],
            net_cost_inr=result["financials"]["net_cost_inr"],
            year1_net_savings_inr=result["financials"]["year1_net_savings_inr"],
            payback_years=result["financials"]["payback_years"],
            total_25yr_savings_inr=result["financials"]["total_25yr_savings_inr"],
            input_payload=payload.model_dump(),
            result_payload=result,
        )
        db.add(record)
        db.commit()
        db.refresh(record)
        saved_id = record.id

    return {**result, "calculation_id": saved_id}


@router.get("/history", response_model=List[SolarCalculationHistoryItem])
def get_calculation_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[SolarCalculationHistoryItem]:
    """List saved solar ROI calculations for the authenticated user."""
    records = db.scalars(
        select(SolarCalculation)
        .where(SolarCalculation.user_id == current_user.id)
        .order_by(desc(SolarCalculation.created_at))
        .limit(20)
    ).all()
    return [SolarCalculationHistoryItem.model_validate(item) for item in records]


@router.post("/usage-bill")
def simulate_usage_bill(payload: UsageBillRequest) -> Dict[str, Any]:
    """Generate a comparative Without-Solar vs With-Solar Net-Metering monthly bill."""
    return generate_usage_bill(
        customer_name=payload.customer_name,
        state=payload.state,
        discom=payload.discom,
        sanctioned_load_kw=payload.sanctioned_load_kw,
        solar_capacity_kw=payload.solar_capacity_kw,
        total_consumption_kwh=payload.total_consumption_kwh,
        tariff_inr_per_kwh=payload.tariff_inr_per_kwh,
    )
