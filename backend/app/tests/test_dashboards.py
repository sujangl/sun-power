from fastapi.testclient import TestClient


def _auth_headers(client: TestClient, email: str, password: str = "SolarDemo@123") -> dict[str, str]:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_six_role_dashboards_and_strict_rbac(client: TestClient) -> None:
    customer_h = _auth_headers(client, "customer@solarconnect.demo")
    vendor_h = _auth_headers(client, "vendor@solarconnect.demo")
    expert_h = _auth_headers(client, "expert@solarconnect.demo")
    host_h = _auth_headers(client, "evhost@solarconnect.demo")
    ev_owner_h = _auth_headers(client, "evowner@solarconnect.demo")
    admin_h = _auth_headers(client, "admin@solarconnect.demo", "AdminDemo@123")

    # 1. Each authorized role loads its dedicated dashboard API
    r_home = client.get("/api/v1/dashboard/homeowner", headers=customer_h)
    assert r_home.status_code == 200
    assert "solar_capacity_kw" in r_home.json()["summary"]

    r_vendor = client.get("/api/v1/dashboard/vendor", headers=vendor_h)
    assert r_vendor.status_code == 200
    assert r_vendor.json()["summary"]["catalog_count"] >= 1

    r_expert = client.get("/api/v1/dashboard/expert", headers=expert_h)
    assert r_expert.status_code == 200
    assert "pending_requests" in r_expert.json()["summary"]

    r_host = client.get("/api/v1/dashboard/charger-host", headers=host_h)
    assert r_host.status_code == 200
    assert r_host.json()["summary"]["total_chargers"] >= 1

    r_ev = client.get("/api/v1/dashboard/ev-owner", headers=ev_owner_h)
    assert r_ev.status_code == 200
    assert len(r_ev.json()["vehicles"]) >= 1

    r_admin = client.get("/api/v1/dashboard/admin", headers=admin_h)
    assert r_admin.status_code == 200
    assert r_admin.json()["summary"]["total_users"] >= 6

    # 2. Strict RBAC isolation: pure ev_owner cannot access restricted dashboards
    for restricted in ("homeowner", "vendor", "expert", "charger-host", "admin"):
        blocked = client.get(f"/api/v1/dashboard/{restricted}", headers=ev_owner_h)
        assert blocked.status_code == 403

    # Vendor cannot access admin or ev_owner dashboards
    assert client.get("/api/v1/dashboard/admin", headers=vendor_h).status_code == 403
    assert client.get("/api/v1/dashboard/ev-owner", headers=vendor_h).status_code == 403

    # Self-assignment of privileged roles is forbidden
    assert (
        client.post("/api/v1/users/me/roles", headers=ev_owner_h, json={"role": "admin"}).status_code
        == 403
    )
    assert (
        client.post("/api/v1/users/me/roles", headers=ev_owner_h, json={"role": "vendor"}).status_code
        == 403
    )


def test_global_search_notifications_and_ev_owner_crud(client: TestClient) -> None:
    customer_h = _auth_headers(client, "customer@solarconnect.demo")
    ev_owner_h = _auth_headers(client, "evowner@solarconnect.demo")
    admin_h = _auth_headers(client, "admin@solarconnect.demo", "AdminDemo@123")

    # Role-scoped search works for authorized role and blocks unauthorized role
    ok_search = client.get(
        "/api/v1/dashboard/search?q=Solar&role=ev_owner", headers=ev_owner_h
    )
    assert ok_search.status_code == 200
    assert len(ok_search.json()["results"]) >= 1

    blocked_search = client.get(
        "/api/v1/dashboard/search?q=Solar&role=admin", headers=ev_owner_h
    )
    assert blocked_search.status_code == 403

    # Notifications read workflow
    notifs = client.get("/api/v1/notifications?role_scope=customer", headers=customer_h)
    assert notifs.status_code == 200
    assert len(notifs.json()) >= 1
    nid = notifs.json()[0]["id"]
    mark = client.patch(f"/api/v1/notifications/{nid}/read", headers=customer_h)
    assert mark.status_code == 200
    assert mark.json()["is_read"] is True

    # EV Owner vehicle CRUD
    add_v = client.post(
        "/api/v1/ev-owner/vehicles",
        headers=ev_owner_h,
        json={
            "make": "Ather",
            "model": "450X",
            "vehicle_type": "Electric Scooter",
            "connector_type": "Bharat AC-001",
            "battery_kwh": 3.7,
        },
    )
    assert add_v.status_code == 201
    vid = add_v.json()["id"]
    assert client.delete(f"/api/v1/ev-owner/vehicles/{vid}", headers=ev_owner_h).status_code == 204

    # Admin audit logs contain initialized entry
    admin_dash = client.get("/api/v1/dashboard/admin", headers=admin_h).json()
    assert len(admin_dash["audit_logs"]) >= 1
