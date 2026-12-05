from fastapi.testclient import TestClient

from app.services.solar_calculator import (
    calculate_solar_roi,
    compute_pm_surya_ghar_subsidy,
    generate_usage_bill,
)


def test_pm_surya_ghar_subsidy_slabs() -> None:
    assert compute_pm_surya_ghar_subsidy(1.5, "residential", "on_grid") == 45000.0
    assert compute_pm_surya_ghar_subsidy(2.5, "residential", "on_grid") == 69000.0
    assert compute_pm_surya_ghar_subsidy(5.0, "residential", "on_grid") == 78000.0
    assert compute_pm_surya_ghar_subsidy(5.0, "commercial", "on_grid") == 0.0
    assert compute_pm_surya_ghar_subsidy(3.0, "residential", "off_grid") == 0.0


def test_solar_roi_25yr_curve_and_shading() -> None:
    unshaded = calculate_solar_roi(
        state="Karnataka",
        discom="BESCOM",
        property_type="residential",
        system_type="on_grid",
        monthly_bill_inr=4500,
        roof_area_sqft=600,
        shading_level="none",
        system_size_override_kw=4.0,
    )
    shaded = calculate_solar_roi(
        state="Karnataka",
        discom="BESCOM",
        property_type="residential",
        system_type="on_grid",
        monthly_bill_inr=4500,
        roof_area_sqft=600,
        shading_level="moderate",
        system_size_override_kw=4.0,
    )
    assert len(unshaded["yearly_projection"]) == 25
    assert unshaded["yearly_projection"][0]["generation_kwh"] > unshaded["yearly_projection"][24]["generation_kwh"]
    assert unshaded["financials"]["payback_years"] < 10.0
    assert shaded["financials"]["year1_generation_kwh"] < unshaded["financials"]["year1_generation_kwh"]


def test_usage_bill_net_metering_reduces_bill() -> None:
    bill = generate_usage_bill(
        customer_name="Aarav Sharma",
        state="Karnataka",
        discom="BESCOM",
        sanctioned_load_kw=4.0,
        solar_capacity_kw=3.0,
        total_consumption_kwh=450.0,
    )
    assert bill["with_solar"]["net_payable_inr"] < bill["without_solar"]["total_bill_inr"]
    assert bill["monthly_savings_inr"] > 0


def test_solar_calculator_api_and_history(client: TestClient) -> None:
    profiles_res = client.get("/api/v1/solar-calculations/profiles")
    assert profiles_res.status_code == 200
    states = [item["state"] for item in profiles_res.json()]
    assert "Karnataka" in states

    # Anonymous calculation does not persist history
    anon_res = client.post(
        "/api/v1/solar-calculations/calculate",
        json={
            "state": "Karnataka",
            "property_type": "residential",
            "system_type": "on_grid",
            "monthly_bill_inr": 4200,
            "roof_area_sqft": 600,
        },
    )
    assert anon_res.status_code == 200
    assert anon_res.json()["calculation_id"] is None
    assert anon_res.json()["financials"]["subsidy_inr"] > 0

    # Authenticated calculation saves to history
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "customer@solarconnect.demo", "password": "SolarDemo@123"},
    )
    token = login_res.json()["access_token"]

    auth_calc = client.post(
        "/api/v1/solar-calculations/calculate",
        headers={"Authorization": f"Bearer {token}"},
        json={
            "state": "Maharashtra",
            "discom": "MSEDCL",
            "property_type": "residential",
            "system_type": "on_grid",
            "monthly_bill_inr": 6000,
            "roof_area_sqft": 800,
        },
    )
    assert auth_calc.status_code == 200
    assert auth_calc.json()["calculation_id"] is not None

    history_res = client.get(
        "/api/v1/solar-calculations/history",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert history_res.status_code == 200
    assert len(history_res.json()) == 1
    assert history_res.json()[0]["state"] == "Maharashtra"

    bill_res = client.post(
        "/api/v1/solar-calculations/usage-bill",
        json={
            "customer_name": "Aarav Sharma",
            "state": "Karnataka",
            "discom": "BESCOM",
            "sanctioned_load_kw": 4,
            "solar_capacity_kw": 3,
            "total_consumption_kwh": 420,
        },
    )
    assert bill_res.status_code == 200
    assert bill_res.json()["monthly_savings_inr"] > 0
