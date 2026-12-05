from fastapi.testclient import TestClient


def _login(client: TestClient, email: str) -> dict[str, str]:
    res = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "SolarDemo@123"},
    )
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_ev_marketplace_booking_payment_and_host_earnings(client: TestClient) -> None:
    # Public discovery masks exact full_address
    discover = client.get("/api/v1/ev-chargers?city=Bengaluru")
    assert discover.status_code == 200
    chargers = discover.json()
    assert len(chargers) >= 3
    assert all(ch["full_address"] is None for ch in chargers)

    # QR lookup works
    qr_res = client.get(f"/api/v1/qr/lookup/{chargers[0]['qr_token']}")
    assert qr_res.status_code == 200
    assert qr_res.json()["id"] == chargers[0]["id"]

    customer_headers = _login(client, "customer@solarconnect.demo")
    host_headers = _login(client, "evhost@solarconnect.demo")

    # Driver books charger
    target_charger = chargers[0]
    book_res = client.post(
        "/api/v1/charger-bookings",
        headers=customer_headers,
        json={
            "charger_id": target_charger["id"],
            "booking_date": "2026-12-16",
            "time_slot": "10:00 - 12:00",
            "duration_hours": 2.0,
            "estimated_kwh": 12.0,
        },
    )
    assert book_res.status_code == 201
    booking = book_res.json()
    assert booking["status"] == "pending"
    assert booking["revealed_address"] is None

    # Create sandbox payment order and verify HMAC signature
    order_res = client.post(
        "/api/v1/payments/orders",
        headers=customer_headers,
        json={"booking_id": booking["id"]},
    )
    assert order_res.status_code == 201
    order = order_res.json()

    verify_res = client.post(
        "/api/v1/payments/verify",
        headers=customer_headers,
        json={
            "order_id": order["order_id"],
            "payment_id": order["sandbox_payment_id"],
            "signature": order["sandbox_signature"],
        },
    )
    assert verify_res.status_code == 200
    assert verify_res.json()["status"] == "verified"

    # Host confirms booking -> exact street address is revealed
    confirm_res = client.patch(
        f"/api/v1/charger-bookings/{booking['id']}/action",
        headers=host_headers,
        json={"action": "confirm"},
    )
    assert confirm_res.status_code == 200
    assert confirm_res.json()["status"] == "confirmed"
    assert confirm_res.json()["revealed_address"] is not None

    # Host starts and completes session
    start_res = client.patch(
        f"/api/v1/charger-bookings/{booking['id']}/action",
        headers=host_headers,
        json={"action": "start_session"},
    )
    assert start_res.status_code == 200
    assert start_res.json()["status"] == "active"

    complete_res = client.patch(
        f"/api/v1/charger-bookings/{booking['id']}/action",
        headers=host_headers,
        json={"action": "complete_session", "actual_kwh_delivered": 12.4},
    )
    assert complete_res.status_code == 200
    assert complete_res.json()["status"] == "completed"

    # Host checks earnings and requests payout
    earnings_res = client.get("/api/v1/earnings", headers=host_headers)
    assert earnings_res.status_code == 200
    earnings = earnings_res.json()
    assert earnings["net_earnings_inr"] > 200
    assert earnings["completed_sessions"] >= 2

    payout_res = client.post(
        "/api/v1/earnings/payouts",
        headers=host_headers,
        json={"amount_inr": 100.0, "upi_or_bank": "meera.nair@okaxis"},
    )
    assert payout_res.status_code == 201
    assert payout_res.json()["status"] == "requested"
