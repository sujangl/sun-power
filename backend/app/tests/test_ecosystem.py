from fastapi.testclient import TestClient


def _login(client: TestClient, email: str, password: str = "SolarDemo@123") -> dict[str, str]:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_vendors_quotations_installations_schemes_communities_and_admin(client: TestClient) -> None:
    vendors = client.get("/api/v1/vendors").json()
    assert len(vendors) >= 1

    customer_h = _login(client, "customer@solarconnect.demo")
    vendor_h = _login(client, "vendor@solarconnect.demo")
    admin_h = _login(client, "admin@solarconnect.demo", "AdminDemo@123")

    # Request and respond to quotation
    q_res = client.post(
        "/api/v1/quotations",
        headers=customer_h,
        json={"vendor_id": vendors[0]["id"], "system_kw": 3.5, "notes": "Include elevated structure"},
    )
    assert q_res.status_code == 201
    quote = q_res.json()

    resp_res = client.patch(
        f"/api/v1/quotations/{quote['id']}/respond",
        headers=vendor_h,
        json={"quoted_total_inr": 182000.0, "inverter_brand": "Growatt 3.6kW"},
    )
    assert resp_res.status_code == 200
    assert resp_res.json()["status"] == "quoted"

    # Installation stages and update
    inst_res = client.get("/api/v1/installations", headers=customer_h)
    assert inst_res.status_code == 200
    proj = inst_res.json()[0]

    upd_res = client.patch(
        f"/api/v1/installations/{proj['id']}",
        headers=vendor_h,
        json={"current_stage": 8, "stage_notes": "ACDB/DCDB and inverter wired."},
    )
    assert upd_res.status_code == 200
    assert upd_res.json()["current_stage"] == 8

    # Schemes eligibility
    elig = client.post(
        "/api/v1/schemes/eligibility-check",
        json={"property_type": "residential", "system_kw": 3.0, "state": "Karnataka"},
    )
    assert elig.status_code == 200
    assert elig.json()["estimated_subsidy_inr"] == 78000.0

    # Community collective join
    comms = client.get("/api/v1/communities").json()
    join_res = client.post(
        f"/api/v1/communities/{comms[0]['id']}/join",
        headers=customer_h,
        json={"kw_demand": 4.0},
    )
    assert join_res.status_code == 200
    assert join_res.json()["joined"] is True

    # Admin overview RBAC
    assert client.get("/api/v1/admin/overview", headers=customer_h).status_code == 403
    admin_overview = client.get("/api/v1/admin/overview", headers=admin_h)
    assert admin_overview.status_code == 200
    assert admin_overview.json()["verified_vendors"] >= 1
