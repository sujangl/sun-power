from fastapi.testclient import TestClient


def _auth_header(client: TestClient, email: str = "customer@solarconnect.demo") -> dict[str, str]:
    res = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "SolarDemo@123"},
    )
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_create_property_and_save_3d_design(client: TestClient) -> None:
    headers = _auth_header(client)

    prop_res = client.post(
        "/api/v1/properties",
        headers=headers,
        json={
            "name": "Indiranagar Villa Terrace",
            "property_type": "residential",
            "address": "100 Feet Road, Indiranagar",
            "city": "Bengaluru",
            "state": "Karnataka",
            "latitude": 12.9784,
            "longitude": 77.6408,
            "roof_length_m": 12.0,
            "roof_width_m": 9.0,
            "roof_type": "flat_rcc",
            "parapet_height_m": 0.9,
        },
    )
    assert prop_res.status_code == 201
    prop = prop_res.json()
    assert prop["usable_area_sqft"] > 800
    assert prop["suitability_score"] >= 85

    design_res = client.post(
        "/api/v1/solar-designs",
        headers=headers,
        json={
            "title": "6-Panel South Array",
            "property_id": prop["id"],
            "roof_length_m": 12.0,
            "roof_width_m": 9.0,
            "roof_type": "flat_rcc",
            "panel_wattage_wp": 540,
            "tilt_deg": 15.0,
            "azimuth_deg": 180.0,
            "sun_hour": 12.5,
            "panels": [
                {"id": "p1", "x": -2.0, "z": 0.0, "rotated": False},
                {"id": "p2", "x": 0.0, "z": 0.0, "rotated": False},
                {"id": "p3", "x": 2.0, "z": 0.0, "rotated": False},
                {"id": "p4", "x": -2.0, "z": 2.4, "rotated": False},
                {"id": "p5", "x": 0.0, "z": 2.4, "rotated": False},
                {"id": "p6", "x": 2.0, "z": 2.4, "rotated": False},
            ],
            "shading_loss_pct": 4.5,
        },
    )
    assert design_res.status_code == 201
    design = design_res.json()
    assert design["panel_count"] == 6
    assert design["system_kw"] == 3.24
    assert design["annual_yield_kwh"] > 4500

    list_res = client.get("/api/v1/solar-designs", headers=headers)
    assert list_res.status_code == 200
    assert len(list_res.json()) == 1

    # Another user cannot delete this design
    other_headers = _auth_header(client, "evhost@solarconnect.demo")
    forbidden_del = client.delete(f"/api/v1/solar-designs/{design['id']}", headers=other_headers)
    assert forbidden_del.status_code == 404

    del_res = client.delete(f"/api/v1/solar-designs/{design['id']}", headers=headers)
    assert del_res.status_code == 204


def test_rooftop_photo_and_video_upload(client: TestClient) -> None:
    headers = _auth_header(client)

    img_res = client.post(
        "/api/v1/rooftop/uploads",
        headers=headers,
        files={"file": ("terrace.jpg", b"\xff\xd8\xff\xe0dummyjpg", "image/jpeg")},
    )
    assert img_res.status_code == 200
    img_payload = img_res.json()
    assert img_payload["media_type"] == "photo"
    assert img_payload["url"].startswith("/api/v1/rooftop/media/")

    fetch_img = client.get(img_payload["url"])
    assert fetch_img.status_code == 200
    assert fetch_img.content == b"\xff\xd8\xff\xe0dummyjpg"

    vid_res = client.post(
        "/api/v1/rooftop/uploads",
        headers=headers,
        files={"file": ("walkthrough.mp4", b"\x00\x00\x00\x18ftypmp42", "video/mp4")},
    )
    assert vid_res.status_code == 200
    assert vid_res.json()["media_type"] == "video"

    bad_res = client.post(
        "/api/v1/rooftop/uploads",
        headers=headers,
        files={"file": ("script.txt", b"hello", "text/plain")},
    )
    assert bad_res.status_code == 400
