from fastapi.testclient import TestClient


def _login(client: TestClient, email: str) -> dict[str, str]:
    res = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "SolarDemo@123"},
    )
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_expert_directory_and_booking_lifecycle(client: TestClient) -> None:
    experts_res = client.get("/api/v1/experts")
    assert experts_res.status_code == 200
    experts = experts_res.json()
    assert len(experts) >= 3

    target_expert = next(e for e in experts if e["full_name"] == "Dr. Vikram Rao")
    customer_headers = _login(client, "customer@solarconnect.demo")
    expert_headers = _login(client, "expert@solarconnect.demo")

    # Customer books 1-on-1 appointment
    book_res = client.post(
        "/api/v1/consultations",
        headers=customer_headers,
        json={
            "expert_id": target_expert["id"],
            "scheduled_date": "2026-12-15",
            "scheduled_slot": "10:30 - 11:15",
            "topic": "3kW Rooftop Shading & Net Metering",
            "notes": "Please review water tank shadow on north-west corner.",
        },
    )
    assert book_res.status_code == 201
    booking = book_res.json()
    assert booking["status"] == "requested"
    assert booking["meeting_link"].startswith("https://meet.solarconnect.demo/sc-")

    # Customer cannot self-confirm booking
    forbidden_confirm = client.patch(
        f"/api/v1/consultations/{booking['id']}",
        headers=customer_headers,
        json={"status": "confirmed"},
    )
    assert forbidden_confirm.status_code == 403

    # Expert confirms and then completes with summary
    confirm_res = client.patch(
        f"/api/v1/consultations/{booking['id']}",
        headers=expert_headers,
        json={"status": "confirmed"},
    )
    assert confirm_res.status_code == 200
    assert confirm_res.json()["status"] == "confirmed"

    complete_res = client.patch(
        f"/api/v1/consultations/{booking['id']}",
        headers=expert_headers,
        json={
            "status": "completed",
            "expert_summary": "Recommended 6x540Wp panels shifted 1.2m east of tank.",
        },
    )
    assert complete_res.status_code == 200
    assert complete_res.json()["status"] == "completed"

    # Customer submits review
    review_res = client.post(
        f"/api/v1/consultations/{booking['id']}/review",
        headers=customer_headers,
        json={"rating": 5, "review_comment": "Super helpful session!"},
    )
    assert review_res.status_code == 200
    assert review_res.json()["rating"] == 5

    # Expert updates availability profile
    update_res = client.put(
        "/api/v1/experts/me",
        headers=expert_headers,
        json={
            "headline": target_expert["headline"],
            "bio": target_expert["bio"],
            "specialty": target_expert["specialty"],
            "experience_years": target_expert["experience_years"],
            "languages": target_expert["languages"],
            "consultation_fee_inr": 549.0,
            "availability_slots": [
                {"day": "Mon-Fri", "start_time": "09:30", "end_time": "13:30"}
            ],
        },
    )
    assert update_res.status_code == 200
    assert update_res.json()["consultation_fee_inr"] == 549.0
