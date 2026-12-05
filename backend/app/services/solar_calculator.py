from typing import Any, Dict, List, Optional, Tuple

STATE_SOLAR_PROFILES: Dict[str, Dict[str, Any]] = {
    "Karnataka": {
        "specific_yield_kwh_per_kw_day": 4.35,
        "default_tariff_inr_per_kwh": 7.65,
        "export_tariff_inr_per_kwh": 3.82,
        "discoms": ["BESCOM", "HESCOM", "MESCOM", "GESCOM", "CESC Mysuru"],
    },
    "Maharashtra": {
        "specific_yield_kwh_per_kw_day": 4.40,
        "default_tariff_inr_per_kwh": 8.40,
        "export_tariff_inr_per_kwh": 3.45,
        "discoms": ["MSEDCL", "Tata Power", "Adani Electricity", "BEST"],
    },
    "Tamil Nadu": {
        "specific_yield_kwh_per_kw_day": 4.50,
        "default_tariff_inr_per_kwh": 6.95,
        "export_tariff_inr_per_kwh": 3.10,
        "discoms": ["TANGEDCO"],
    },
    "Delhi": {
        "specific_yield_kwh_per_kw_day": 4.15,
        "default_tariff_inr_per_kwh": 7.75,
        "export_tariff_inr_per_kwh": 4.00,
        "discoms": ["BSES Rajdhani", "BSES Yamuna", "TPDDL"],
    },
    "Gujarat": {
        "specific_yield_kwh_per_kw_day": 4.65,
        "default_tariff_inr_per_kwh": 6.45,
        "export_tariff_inr_per_kwh": 2.85,
        "discoms": ["DGVCL", "MGVCL", "PGVCL", "UGVCL", "Torrent Power"],
    },
    "Telangana": {
        "specific_yield_kwh_per_kw_day": 4.45,
        "default_tariff_inr_per_kwh": 7.40,
        "export_tariff_inr_per_kwh": 3.50,
        "discoms": ["TGSPDCL", "TGNPDCL"],
    },
    "Rajasthan": {
        "specific_yield_kwh_per_kw_day": 4.75,
        "default_tariff_inr_per_kwh": 7.80,
        "export_tariff_inr_per_kwh": 3.25,
        "discoms": ["JVVNL", "AVVNL", "JdVVNL"],
    },
    "Kerala": {
        "specific_yield_kwh_per_kw_day": 4.10,
        "default_tariff_inr_per_kwh": 7.10,
        "export_tariff_inr_per_kwh": 3.20,
        "discoms": ["KSEB"],
    },
}

DEFAULT_PROFILE: Dict[str, Any] = {
    "specific_yield_kwh_per_kw_day": 4.25,
    "default_tariff_inr_per_kwh": 7.50,
    "export_tariff_inr_per_kwh": 3.40,
    "discoms": ["State DISCOM"],
}

SHADING_FACTORS = {
    "none": 1.0,
    "light": 0.90,
    "moderate": 0.78,
}

SYSTEM_COST_PER_KW = {
    "on_grid": 55000.0,
    "hybrid": 78000.0,
    "off_grid": 86000.0,
}


def compute_pm_surya_ghar_subsidy(
    capacity_kw: float,
    property_type: str,
    system_type: str,
) -> float:
    """
    Calculate central PM Surya Ghar Muft Bijli Yojana residential subsidy slab.
    Applies only to residential on-grid (or grid-interactive hybrid) installations.
    """
    if property_type != "residential" or system_type == "off_grid":
        return 0.0
    if capacity_kw <= 0:
        return 0.0
    if capacity_kw <= 2.0:
        return round(capacity_kw * 30000.0, 2)
    if capacity_kw <= 3.0:
        return round(60000.0 + (capacity_kw - 2.0) * 18000.0, 2)
    return 78000.0


def calculate_solar_roi(
    *,
    state: str,
    discom: Optional[str],
    property_type: str,
    system_type: str,
    monthly_bill_inr: float,
    roof_area_sqft: float,
    shading_level: str = "none",
    panel_wattage_wp: int = 540,
    tariff_override_inr: Optional[float] = None,
    system_size_override_kw: Optional[float] = None,
    self_consumption_ratio: float = 0.65,
    tariff_escalation_pct: float = 4.5,
    annual_degradation_pct: float = 0.6,
) -> Dict[str, Any]:
    """Compute rooftop capacity, CAPEX/subsidy, net-metering savings, and 25-year ROI curve."""
    profile = STATE_SOLAR_PROFILES.get(state, DEFAULT_PROFILE)
    base_tariff = tariff_override_inr if tariff_override_inr and tariff_override_inr > 0 else profile["default_tariff_inr_per_kwh"]
    export_tariff = profile["export_tariff_inr_per_kwh"]
    specific_yield = profile["specific_yield_kwh_per_kw_day"]
    shading_factor = SHADING_FACTORS.get(shading_level, 1.0)

    monthly_consumption_kwh = round(monthly_bill_inr / base_tariff, 2)
    max_roof_kw = round(max(0.5, roof_area_sqft / 100.0), 2)

    demand_kw = monthly_consumption_kwh / max(1.0, specific_yield * shading_factor * 30.0)
    if system_size_override_kw and system_size_override_kw > 0:
        recommended_kw = round(min(max_roof_kw, system_size_override_kw), 2)
    else:
        recommended_kw = round(max(1.0, min(max_roof_kw, demand_kw)), 2)

    panel_count = max(1, round((recommended_kw * 1000.0) / max(300, panel_wattage_wp)))
    actual_installed_kw = round((panel_count * panel_wattage_wp) / 1000.0, 2)
    required_area_sqft = round(actual_installed_kw * 95.0, 1)

    cost_per_kw = SYSTEM_COST_PER_KW.get(system_type, 55000.0)
    gross_cost_inr = round(actual_installed_kw * cost_per_kw, 2)
    subsidy_inr = compute_pm_surya_ghar_subsidy(actual_installed_kw, property_type, system_type)
    net_cost_inr = round(max(0.0, gross_cost_inr - subsidy_inr), 2)

    # Year 1 generation and savings
    year1_generation_kwh = round(actual_installed_kw * specific_yield * shading_factor * 365.0, 2)
    effective_self_ratio = max(0.2, min(0.95, self_consumption_ratio))
    if system_type == "off_grid":
        effective_self_ratio = 1.0

    blended_rate = effective_self_ratio * base_tariff + (1.0 - effective_self_ratio) * export_tariff
    year1_gross_savings_inr = round(year1_generation_kwh * blended_rate, 2)
    year1_om_cost_inr = round(actual_installed_kw * 1200.0, 2)
    year1_net_savings_inr = round(max(0.0, year1_gross_savings_inr - year1_om_cost_inr), 2)
    estimated_monthly_savings_inr = round(year1_net_savings_inr / 12.0, 2)

    # 25-year projection
    yearly_projection: List[Dict[str, Any]] = []
    cumulative_savings = 0.0
    payback_years: Optional[float] = None

    for year in range(1, 26):
        degradation_mult = (1.0 - annual_degradation_pct / 100.0) ** (year - 1)
        tariff_mult = (1.0 + tariff_escalation_pct / 100.0) ** (year - 1)
        annual_gen = round(year1_generation_kwh * degradation_mult, 2)
        annual_om = round(year1_om_cost_inr * ((1.0 + 0.03) ** (year - 1)), 2)
        annual_gross = annual_gen * blended_rate * tariff_mult
        annual_net = round(max(0.0, annual_gross - annual_om), 2)

        prev_cumulative = cumulative_savings
        cumulative_savings = round(cumulative_savings + annual_net, 2)
        net_cashflow = round(cumulative_savings - net_cost_inr, 2)

        if payback_years is None and net_cost_inr > 0 and cumulative_savings >= net_cost_inr:
            fraction = (net_cost_inr - prev_cumulative) / max(1.0, annual_net)
            payback_years = round((year - 1) + fraction, 2)

        yearly_projection.append(
            {
                "year": year,
                "generation_kwh": annual_gen,
                "annual_savings_inr": annual_net,
                "cumulative_savings_inr": cumulative_savings,
                "net_cashflow_inr": net_cashflow,
            }
        )

    if payback_years is None:
        payback_years = 25.0 if net_cost_inr > 0 else 0.0

    total_25yr_savings_inr = round(cumulative_savings, 2)
    net_25yr_profit_inr = round(total_25yr_savings_inr - net_cost_inr, 2)
    roi_25yr_pct = round((net_25yr_profit_inr / net_cost_inr) * 100.0, 1) if net_cost_inr > 0 else 0.0

    total_25yr_kwh = sum(item["generation_kwh"] for item in yearly_projection)
    co2_offset_tonnes = round((total_25yr_kwh * 0.82) / 1000.0, 2)
    trees_equivalent = max(1, round(co2_offset_tonnes * 45.0))

    return {
        "inputs": {
            "state": state,
            "discom": discom or profile["discoms"][0],
            "property_type": property_type,
            "system_type": system_type,
            "monthly_bill_inr": monthly_bill_inr,
            "roof_area_sqft": roof_area_sqft,
            "shading_level": shading_level,
            "panel_wattage_wp": panel_wattage_wp,
            "tariff_inr_per_kwh": round(base_tariff, 2),
            "export_tariff_inr_per_kwh": export_tariff,
        },
        "sizing": {
            "monthly_consumption_kwh": monthly_consumption_kwh,
            "max_roof_capacity_kw": max_roof_kw,
            "recommended_kw": actual_installed_kw,
            "panel_count": panel_count,
            "required_area_sqft": required_area_sqft,
            "specific_yield_kwh_per_kw_day": specific_yield,
        },
        "financials": {
            "gross_cost_inr": gross_cost_inr,
            "subsidy_inr": subsidy_inr,
            "net_cost_inr": net_cost_inr,
            "year1_generation_kwh": year1_generation_kwh,
            "year1_net_savings_inr": year1_net_savings_inr,
            "estimated_monthly_savings_inr": estimated_monthly_savings_inr,
            "payback_years": payback_years,
            "total_25yr_savings_inr": total_25yr_savings_inr,
            "net_25yr_profit_inr": net_25yr_profit_inr,
            "roi_25yr_pct": roi_25yr_pct,
        },
        "environmental": {
            "total_25yr_generation_kwh": round(total_25yr_kwh, 2),
            "co2_offset_tonnes": co2_offset_tonnes,
            "trees_equivalent": trees_equivalent,
        },
        "yearly_projection": yearly_projection,
        "disclaimer": (
            "Estimates are engineering projections based on state solar irradiance and DISCOM tariff "
            "benchmarks. Final output depends on site shadow survey, inverter efficiency, and DISCOM net-metering approval."
        ),
    }


def _compute_tiered_energy_charge(units_kwh: float, base_tariff: float) -> Tuple[float, List[Dict[str, Any]]]:
    remaining = max(0.0, units_kwh)
    slabs = [
        ("Slab 1 (0 - 100 kWh)", 100.0, round(base_tariff * 0.72, 2)),
        ("Slab 2 (101 - 200 kWh)", 100.0, round(base_tariff * 0.95, 2)),
        ("Slab 3 (> 200 kWh)", float("inf"), round(base_tariff * 1.12, 2)),
    ]
    breakdown: List[Dict[str, Any]] = []
    total = 0.0
    for label, cap, rate in slabs:
        if remaining <= 0:
            break
        used = min(remaining, cap)
        amt = round(used * rate, 2)
        total += amt
        breakdown.append(
            {
                "slab": label,
                "units_kwh": round(used, 2),
                "rate_inr": rate,
                "amount_inr": amt,
            }
        )
        remaining -= used
    return round(total, 2), breakdown


def generate_usage_bill(
    *,
    customer_name: str,
    state: str,
    discom: str,
    sanctioned_load_kw: float,
    solar_capacity_kw: float,
    total_consumption_kwh: float,
    tariff_inr_per_kwh: Optional[float] = None,
) -> Dict[str, Any]:
    """Generate a comparative Without-Solar vs With-Solar Net-Metering monthly usage bill."""
    profile = STATE_SOLAR_PROFILES.get(state, DEFAULT_PROFILE)
    base_tariff = tariff_inr_per_kwh or profile["default_tariff_inr_per_kwh"]
    export_tariff = profile["export_tariff_inr_per_kwh"]

    solar_generation_kwh = round(solar_capacity_kw * profile["specific_yield_kwh_per_kw_day"] * 30.0, 2)
    grid_export_kwh = round(solar_generation_kwh * 0.35, 2)
    self_consumed_kwh = round(solar_generation_kwh - grid_export_kwh, 2)
    grid_import_kwh = round(max(0.0, total_consumption_kwh - self_consumed_kwh), 2)

    fixed_charges = round(max(1.0, sanctioned_load_kw) * 115.0, 2)

    before_energy, before_slabs = _compute_tiered_energy_charge(total_consumption_kwh, base_tariff)
    before_duty = round(before_energy * 0.09, 2)
    before_total = round(before_energy + fixed_charges + before_duty, 2)

    after_energy, after_slabs = _compute_tiered_energy_charge(grid_import_kwh, base_tariff)
    after_duty = round(after_energy * 0.09, 2)
    export_credit = round(grid_export_kwh * export_tariff, 2)
    raw_after_total = round(after_energy + fixed_charges + after_duty - export_credit, 2)
    net_payable_inr = round(max(fixed_charges, raw_after_total), 2)
    carry_forward_credit_inr = round(max(0.0, fixed_charges - raw_after_total), 2)
    monthly_savings_inr = round(max(0.0, before_total - net_payable_inr), 2)

    return {
        "customer_name": customer_name,
        "state": state,
        "discom": discom,
        "energy_summary": {
            "total_consumption_kwh": round(total_consumption_kwh, 2),
            "solar_generation_kwh": solar_generation_kwh,
            "self_consumed_kwh": self_consumed_kwh,
            "grid_import_kwh": grid_import_kwh,
            "grid_export_kwh": grid_export_kwh,
        },
        "without_solar": {
            "fixed_charges_inr": fixed_charges,
            "energy_charges_inr": before_energy,
            "electricity_duty_inr": before_duty,
            "total_bill_inr": before_total,
            "slabs": before_slabs,
        },
        "with_solar": {
            "fixed_charges_inr": fixed_charges,
            "energy_charges_inr": after_energy,
            "electricity_duty_inr": after_duty,
            "export_credit_inr": export_credit,
            "net_payable_inr": net_payable_inr,
            "carry_forward_credit_inr": carry_forward_credit_inr,
            "slabs": after_slabs,
        },
        "monthly_savings_inr": monthly_savings_inr,
        "disclaimer": (
            "Simulated net-metering usage bill for planning purposes only. Not an official DISCOM tax invoice."
        ),
    }
