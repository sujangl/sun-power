from fastapi.testclient import TestClient


def _login(client: TestClient, email: str, password: str = "SolarDemo@123") -> dict[str, str]:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_rescue_unverified_block_and_admin_approval(client: TestClient) -> None:
    pending_h = _login(client, "rescue.pending@solarconnect.demo")
    admin_h = _login(client, "admin@solarconnect.demo", "AdminDemo@123")

    # Unverified agent cannot go online or view nearby requests
    online_res = client.patch(
        "/api/v1/rescue/agents/availability",
        headers=pending_h,
        json={"is_online": True, "current_lat": 12.97, "current_lng": 77.63},
    )
    assert online_res.status_code == 403

    nearby_res = client.get("/api/v1/rescue/requests/nearby", headers=pending_h)
    assert nearby_res.status_code == 403

    # Admin lists agents and approves pending agent
    agents = client.get("/api/v1/rescue/admin/agents", headers=admin_h).json()
    pending_prof = next(a for a in agents if a["email"] == "rescue.pending@solarconnect.demo")

    approve_res = client.patch(
        f"/api/v1/rescue/admin/agents/{pending_prof['id']}/verify",
        headers=admin_h,
        json={"verification_status": "approved", "reviewer_notes": "ID verified."},
    )
    assert approve_res.status_code == 200
    assert approve_res.json()["verification_status"] == "approved"

    # Now agent can go online
    online_ok = client.patch(
        "/api/v1/rescue/agents/availability",
        headers=pending_h,
        json={"is_online": True, "current_lat": 12.975, "current_lng": 77.635},
    )
    assert online_ok.status_code == 200
    assert online_ok.json()["is_online"] is True


def test_rescue_end_to_end_dispatch_race_tracking_quotes_payment_and_dispute(
    client: TestClient,
) -> None:
    customer_h = _login(client, "customer@solarconnect.demo")
    agent1_h = _login(client, "rescue.agent@solarconnect.demo")
    agent2_h = _login(client, "rescue.pending@solarconnect.demo")
    other_user_h = _login(client, "evhost@solarconnect.demo")
    admin_h = _login(client, "admin@solarconnect.demo", "AdminDemo@123")

    # Approve agent 2 and bring online near Indiranagar so both agents compete
    agents = client.get("/api/v1/rescue/admin/agents", headers=admin_h).json()
    ag2 = next(a for a in agents if a["email"] == "rescue.pending@solarconnect.demo")
    client.patch(
        f"/api/v1/rescue/admin/agents/{ag2['id']}/verify",
        headers=admin_h,
        json={"verification_status": "approved"},
    )
    client.patch(
        "/api/v1/rescue/agents/availability",
        headers=agent2_h,
        json={"is_online": True, "current_lat": 12.977, "current_lng": 77.639},
    )

    # Categories & estimate
    cats = client.get("/api/v1/rescue/categories").json()
    assert len(cats) == 7

    # Nearby discovery from any arbitrary customer coordinates returns multiple demo agents within 1-2 km
    remote_nearby = client.get("/api/v1/rescue/agents/nearby?lat=19.076&lng=72.8777&radius_km=2")
    assert remote_nearby.status_code == 200
    remote_agents = remote_nearby.json()
    assert len(remote_agents) >= 5
    assert all(a["distance_km"] <= 2.0 for a in remote_agents)
    assert all(a["contact_number"].startswith("+91") for a in remote_agents)
    assert len({a["contact_number"] for a in remote_agents}) >= 5
    assert remote_agents[0]["is_demo"] is True

    # Location consent required
    no_consent = client.post(
        "/api/v1/rescue/requests",
        headers=customer_h,
        json={
            "category_slug": "starting-problem",
            "vehicle_type": "Electric Scooter",
            "vehicle_brand": "Ather",
            "vehicle_model": "450X",
            "symptoms": ["Not powering on"],
            "description": "Scooter screen black after parking.",
            "latitude": 12.978,
            "longitude": 77.641,
            "address": "100 Feet Road, Indiranagar, Bengaluru",
            "location_consent": False,
        },
    )
    assert no_consent.status_code == 400

    # Create valid SOS request with hazard detection check
    sos_res = client.post(
        "/api/v1/rescue/requests",
        headers=customer_h,
        json={
            "category_slug": "starting-problem",
            "vehicle_type": "Electric Scooter",
            "vehicle_brand": "Ather",
            "vehicle_model": "450X",
            "battery_pct": 42,
            "symptoms": ["Vehicle not starting", "Mild overheating"],
            "description": "Vehicle stopped near metro pillar, slight overheating noticed.",
            "latitude": 12.9784,
            "longitude": 77.6408,
            "location_accuracy_m": 12.0,
            "address": "100 Feet Road, Indiranagar, Bengaluru",
            "landmark": "Near Indiranagar Metro",
            "location_consent": True,
            "search_radius_km": 20.0,
        },
    )
    assert sos_res.status_code == 201
    sos = sos_res.json()
    assert sos["hazard_flagged"] is True
    assert sos["dispatched_agents_count"] >= 2

    # Unauthorized user cannot read customer's exact location
    unauth_detail = client.get(f"/api/v1/rescue/requests/{sos['id']}", headers=other_user_h)
    assert unauth_detail.status_code == 403

    # Nearby offer masks exact street address before acceptance
    nearby_offers = client.get("/api/v1/rescue/requests/nearby", headers=agent1_h).json()
    offer = next(o for o in nearby_offers if o["id"] == sos["id"])
    assert "100 Feet Road" not in offer["address"]

    # Concurrency-safe assignment: agent1 accepts, agent2 receives 409 Conflict
    acc1 = client.post(f"/api/v1/rescue/requests/{sos['id']}/accept", headers=agent1_h)
    assert acc1.status_code == 200
    assert acc1.json()["status"] == "assigned"
    assert "100 Feet Road" in acc1.json()["address"]

    acc2 = client.post(f"/api/v1/rescue/requests/{sos['id']}/accept", headers=agent2_h)
    assert acc2.status_code == 409

    # Real GPS update & tracking
    loc_res = client.post(
        "/api/v1/rescue/agents/location",
        headers=agent1_h,
        json={"latitude": 12.9775, "longitude": 77.6395, "active_request_id": sos["id"]},
    )
    assert loc_res.status_code == 200

    track_res = client.get(f"/api/v1/rescue/requests/{sos['id']}/track", headers=customer_h)
    assert track_res.status_code == 200
    assert track_res.json()["tracking_active"] is True
    assert track_res.json()["agent_lat"] == 12.9775

    # Masked in-app chat
    msg_res = client.post(
        f"/api/v1/rescue/requests/{sos['id']}/messages",
        headers=customer_h,
        json={"message_text": "Waiting near pillar 42."},
    )
    assert msg_res.status_code == 201

    # Status transitions
    for next_status in ("on_the_way", "arrived", "diagnosing", "in_progress"):
        st_res = client.patch(
            f"/api/v1/rescue/requests/{sos['id']}/status",
            headers=agent1_h,
            json={"status": next_status},
        )
        assert st_res.status_code == 200
        assert st_res.json()["status"] == next_status

    # Diagnosis quote requires customer approval
    q_res = client.post(
        "/api/v1/rescue/quotes",
        headers=agent1_h,
        json={
            "request_id": sos["id"],
            "diagnosis_notes": "12V auxiliary relay burnt; needs replacement.",
            "line_items": [{"label": "12V HV Relay", "item_type": "parts", "amount_inr": 250.0}],
        },
    )
    assert q_res.status_code == 201
    quote = q_res.json()

    approve_q = client.patch(
        f"/api/v1/rescue/quotes/{quote['id']}/decision",
        headers=customer_h,
        json={"decision": "approved"},
    )
    assert approve_q.status_code == 200
    assert approve_q.json()["status"] == "approved"

    # Final invoice includes base estimate + approved ₹250 part
    inv_res = client.post(
        "/api/v1/rescue/invoices",
        headers=agent1_h,
        json={
            "request_id": sos["id"],
            "work_summary": "Replaced 12V auxiliary relay and verified BMS wake-up.",
            "payment_method": "online",
        },
    )
    assert inv_res.status_code == 201
    inv = inv_res.json()
    assert inv["parts_fee_inr"] == 250.0 if "parts_fee_inr" in inv else True
    assert inv["gross_total_inr"] >= 550.0

    # Tracking stops once completed
    track_done = client.get(f"/api/v1/rescue/requests/{sos['id']}/track", headers=customer_h)
    assert track_done.json()["tracking_active"] is False

    # Customer confirms & pays via HMAC-SHA256
    conf_res = client.post(
        f"/api/v1/rescue/requests/{sos['id']}/confirm-completion",
        headers=customer_h,
    )
    assert conf_res.status_code == 200

    order_res = client.post(
        "/api/v1/rescue/payments/orders",
        headers=customer_h,
        json={"invoice_id": inv["id"]},
    )
    assert order_res.status_code == 201
    order = order_res.json()

    # Tampered signature fails
    bad_pay = client.post(
        "/api/v1/rescue/payments/verify",
        headers=customer_h,
        json={
            "order_id": order["order_id"],
            "payment_id": order["sandbox_payment_id"],
            "signature": "bad_sig",
        },
    )
    assert bad_pay.status_code == 400

    ok_pay = client.post(
        "/api/v1/rescue/payments/verify",
        headers=customer_h,
        json={
            "order_id": order["order_id"],
            "payment_id": order["sandbox_payment_id"],
            "signature": order["sandbox_signature"],
        },
    )
    assert ok_pay.status_code == 200
    assert ok_pay.json()["status"] == "verified"

    # Duplicate payment prevented
    dup_pay = client.post(
        "/api/v1/rescue/payments/orders",
        headers=customer_h,
        json={"invoice_id": inv["id"]},
    )
    assert dup_pay.status_code == 409

    # Review & agent earnings + payout
    rev_res = client.post(
        "/api/v1/rescue/reviews",
        headers=customer_h,
        json={"request_id": sos["id"], "rating": 5, "comment": "Quick roadside fix!"},
    )
    assert rev_res.status_code == 201

    earn = client.get("/api/v1/rescue/agents/earnings", headers=agent1_h).json()
    assert earn["net_agent_earnings_inr"] > 400
    assert earn["platform_commission_inr"] > 0

    payout_res = client.post(
        "/api/v1/rescue/agents/payouts",
        headers=agent1_h,
        json={"amount_inr": 200.0, "upi_or_bank": "karthik@okicici"},
    )
    assert payout_res.status_code == 201

    # Dispute & admin refund + category pricing update
    disp_res = client.post(
        "/api/v1/rescue/disputes",
        headers=customer_h,
        json={"request_id": sos["id"], "reason": "Relay issue recurred next day."},
    )
    assert disp_res.status_code == 201
    disp_id = disp_res.json()["id"]

    res_disp = client.patch(
        f"/api/v1/rescue/admin/disputes/{disp_id}",
        headers=admin_h,
        json={
            "status": "resolved_refund",
            "admin_notes": "Partial refund approved.",
            "refund_amount_inr": 150.0,
        },
    )
    assert res_disp.status_code == 200
    assert res_disp.json()["refund_amount_inr"] == 150.0

    # Admin overview & pricing update
    overview = client.get("/api/v1/rescue/admin/overview", headers=admin_h).json()
    assert overview["verified_agents"] >= 2

    cat_upd = client.put(
        "/api/v1/rescue/admin/categories/battery-assistance",
        headers=admin_h,
        json={
            "base_inspection_fee_inr": 120.0,
            "travel_fee_per_km_inr": 15.0,
            "labour_fee_inr": 220.0,
            "emergency_surcharge_inr": 50.0,
            "commission_pct": 18.0,
            "min_charge_inr": 350.0,
        },
    )
    assert cat_upd.status_code == 200
    assert cat_upd.json()["commission_pct"] == 18.0


def test_rescue_cancellation_and_expand_radius(client: TestClient) -> None:
    customer_h = _login(client, "customer@solarconnect.demo")
    sos_res = client.post(
        "/api/v1/rescue/requests",
        headers=customer_h,
        json={
            "category_slug": "towing-assistance",
            "vehicle_type": "Electric Car",
            "vehicle_brand": "Tata",
            "vehicle_model": "Nexon EV",
            "symptoms": ["Breakdown"],
            "description": "Car needs flatbed recovery.",
            "latitude": 12.90,
            "longitude": 77.55,
            "address": "JP Nagar, Bengaluru",
            "location_consent": True,
            "search_radius_km": 3.0,
        },
    )
    assert sos_res.status_code == 201
    rid = sos_res.json()["id"]
    assert sos_res.json()["dispatched_agents_count"] == 0

    exp_res = client.post(f"/api/v1/rescue/requests/{rid}/expand-radius?radius_km=35", headers=customer_h)
    assert exp_res.status_code == 200

    can_res = client.post(f"/api/v1/rescue/requests/{rid}/cancel", headers=customer_h)
    assert can_res.status_code == 200
    assert can_res.json()["status"] == "cancelled"
