from fastapi.testclient import TestClient


def test_health_check(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_register_login_refresh_and_logout(client: TestClient) -> None:
    # Register a new customer
    register_res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Priya Menon",
            "email": "priya.menon@example.com",
            "password": "Password@123",
            "city": "Bengaluru",
            "state": "Karnataka",
            "primary_role": "customer",
        },
    )
    assert register_res.status_code == 201
    reg_data = register_res.json()
    assert reg_data["user"]["email"] == "priya.menon@example.com"
    assert "customer" in reg_data["user"]["roles"]
    assert reg_data["access_token"]
    assert reg_data["refresh_token"]

    # Duplicate email fails with 409
    dup_res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Priya Clone",
            "email": "priya.menon@example.com",
            "password": "Password@123",
        },
    )
    assert dup_res.status_code == 409

    # Self-registering as admin is forbidden
    admin_reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Fake Admin",
            "email": "fakeadmin@example.com",
            "password": "Password@123",
            "primary_role": "admin",
        },
    )
    assert admin_reg.status_code == 403

    # Fetch profile with Bearer token
    me_res = client.get(
        "/api/v1/users/me",
        headers={"Authorization": f"Bearer {reg_data['access_token']}"},
    )
    assert me_res.status_code == 200
    assert me_res.json()["full_name"] == "Priya Menon"

    # Activate EV Host role
    role_res = client.post(
        "/api/v1/users/me/roles",
        headers={"Authorization": f"Bearer {reg_data['access_token']}"},
        json={"role": "ev_host"},
    )
    assert role_res.status_code == 200
    assert "ev_host" in role_res.json()["roles"]

    # Refresh token rotation
    refresh_res = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": reg_data["refresh_token"]},
    )
    assert refresh_res.status_code == 200
    new_tokens = refresh_res.json()
    assert new_tokens["refresh_token"] != reg_data["refresh_token"]

    # Old refresh token cannot be reused
    reuse_res = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": reg_data["refresh_token"]},
    )
    assert reuse_res.status_code == 401

    # Logout revokes current refresh token
    logout_res = client.post(
        "/api/v1/auth/logout",
        json={"refresh_token": new_tokens["refresh_token"]},
    )
    assert logout_res.status_code == 204

    post_logout_refresh = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": new_tokens["refresh_token"]},
    )
    assert post_logout_refresh.status_code == 401


def test_demo_login_for_seeded_roles(client: TestClient) -> None:
    res = client.post(
        "/api/v1/auth/login",
        json={"email": "evhost@solarconnect.demo", "password": "SolarDemo@123"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["user"]["primary_role"] == "ev_host"
    assert "ev_host" in data["user"]["roles"]
