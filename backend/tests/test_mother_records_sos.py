"""Integration tests for /api/mother, /api/records, and /api/sos routers."""

import os
from pathlib import Path
import tempfile

from fastapi.testclient import TestClient
import pytest

_TEST_DB_FILE = Path(tempfile.gettempdir()) / "maapath_test_mother_records_sos.db"
if _TEST_DB_FILE.exists():
    _TEST_DB_FILE.unlink()
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{_TEST_DB_FILE}"

from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as tc:
        yield tc
    if _TEST_DB_FILE.exists():
        _TEST_DB_FILE.unlink()


def test_mother_dashboard_and_trackers(client: TestClient):
    dash = client.get("/api/mother/dashboard", params={"mother_id": "MP-BD-2026-0412"})
    assert dash.status_code == 200
    d = dash.json()
    assert d["mother"]["name"] == "সামিয়া আক্তার"
    assert d["pregnancy"]["gestational_week"] == 24
    assert d["pregnancy"]["progress_pct"] == 60.0
    assert d["latest_vitals"]["bp"] == "118/76"
    assert d["next_checkup"]["type"] == "ANC"
    assert d["newborn_mode"] is False

    # Water intake
    w1 = client.post("/api/mother/water", json={"mother_id": "MP-BD-2026-0412", "action": "increment"})
    assert w1.status_code == 200
    assert w1.json()["water_glasses"] == 1

    w2 = client.post(
        "/api/mother/water",
        json={"mother_id": "MP-BD-2026-0412", "action": "set", "water_glasses": 5},
    )
    assert w2.json()["water_glasses"] == 5

    # Kick counter
    k1 = client.post("/api/mother/kicks", json={"mother_id": "MP-BD-2026-0412", "action": "increment"})
    assert k1.status_code == 200
    assert k1.json()["kick_count"] == 1

    # Mood check-in + 7-day history
    m1 = client.post(
        "/api/mother/mood",
        json={"mother_id": "MP-BD-2026-0412", "mood": "calm", "mood_note": "ভালো লাগছে"},
    )
    assert m1.status_code == 200
    assert m1.json()["mood"] == "calm"
    assert len(m1.json()["history_7d"]) >= 1

    m_hist = client.get("/api/mother/mood", params={"mother_id": "MP-BD-2026-0412"})
    assert m_hist.status_code == 200
    assert len(m_hist.json()["history_7d"]) >= 1

    # Confirm dashboard reflects updated water & kicks
    dash2 = client.get("/api/mother/dashboard", params={"mother_id": "MP-BD-2026-0412"})
    assert dash2.json()["today_water_glasses"] == 5
    assert dash2.json()["today_kick_count"] == 1


def test_mother_danger_check_smart_card_diet_and_newborn_mode(client: TestClient):
    # Safe check
    safe = client.post(
        "/api/mother/danger-check",
        json={"mother_id": "MP-BD-2026-0412", "answers": {"heavy_bleeding": False}},
    )
    assert safe.status_code == 200
    assert safe.json()["emergency_takeover"] is False

    # Yes -> emergency override
    emerg = client.post(
        "/api/mother/danger-check",
        json={"mother_id": "MP-BD-2026-0412", "answers": {"severe_headache_vision": True}},
    )
    assert emerg.status_code == 200
    eb = emerg.json()
    assert eb["emergency_takeover"] is True
    assert eb["triage_level"] == "RED"
    assert eb["alert_payload"]["hotline"] == "16263"
    assert eb["alert_payload"]["caregiver_sms_preview"]["recipient_name"] == "রাফি"

    # Smart card save + get
    save_card = client.post(
        "/api/mother/smart-card",
        json={
            "mother_id": "MP-BD-2026-0412",
            "driver_name": "সাজ্জাদ ভাই",
            "vehicle_type": "সিএনজি",
            "driver_phone": "01711-223344",
            "donors": [
                {"name": "করিম", "blood_group": "B+", "phone": "01811-111222"},
                {"name": "রহিম", "blood_group": "B+", "phone": "01911-333444"},
            ],
        },
    )
    assert save_card.status_code == 200
    assert "MAAPATH|CARD|MP-BD-2026-0412" in save_card.json()["qr_payload"]
    assert save_card.json()["driver_name"] == "সাজ্জাদ ভাই"

    get_card = client.get("/api/mother/smart-card", params={"mother_id": "MP-BD-2026-0412"})
    assert get_card.status_code == 200
    assert len(get_card.json()["donors"]) == 2
    assert get_card.json()["donors"][0]["name"] == "করিম"

    # Diet plan via Nutrition Agent
    diet = client.post("/api/mother/diet-plan", json={"mother_id": "MP-BD-2026-0412"})
    assert diet.status_code == 200
    assert len(diet.json()["meal_plan"]["meals"]) == 4

    # Newborn mode toggle
    nb = client.patch("/api/mother/newborn-mode", json={"mother_id": "MP-BD-2026-0412"})
    assert nb.status_code == 200
    assert nb.json()["newborn_mode"] is True


def test_records_ocr_and_schedules(client: TestClient):
    # Demo OCR via form
    ocr_demo = client.post(
        "/api/records/ocr",
        data={"mother_id": "MP-BD-2026-0412", "demo": "true"},
    )
    assert ocr_demo.status_code == 200
    ob = ocr_demo.json()
    assert ob["extracted_json"]["bp"]
    assert ob["bangla_summary"]
    assert ob["record_id"] >= 1

    # Multipart image upload OCR
    ocr_file = client.post(
        "/api/records/ocr",
        data={"mother_id": "MP-BD-2026-0412", "demo": "false"},
        files={"file": ("rx.jpg", b"fake-jpeg-bytes", "image/jpeg")},
    )
    assert ocr_file.status_code == 200
    assert ocr_file.json()["prescription_image_url"] == "uploaded://rx.jpg"

    hist = client.get("/api/records/history", params={"mother_id": "MP-BD-2026-0412"})
    assert hist.status_code == 200
    assert len(hist.json()["records"]) >= 2

    # Schedules & complete
    sch = client.get("/api/records/schedules", params={"mother_id": "MP-BD-2026-0412"})
    assert sch.status_code == 200
    sb = sch.json()
    assert len(sb["anc_schedules"]) >= 4
    assert len(sb["epi_schedules"]) >= 4

    target_item = next(item for item in sb["anc_schedules"] if not item["completed"])
    comp = client.patch(f"/api/records/schedules/{target_item['id']}/complete")
    assert comp.status_code == 200
    assert comp.json()["completed"] is True


def test_sos_trigger_logs_alert_and_returns_hospitals_and_sms(client: TestClient):
    res = client.post(
        "/api/sos/trigger",
        json={
            "mother_id": "MP-BD-2026-0412",
            "trigger_sign": "heavy_bleeding",
            "dispatch_ambulance": True,
        },
    )
    assert res.status_code == 201
    body = res.json()
    assert body["hotline"] == "16263"
    assert body["sms_sent_to_husband"] is True
    assert body["ambulance_dispatched"] is True
    assert body["husband_sms_preview"]["recipient_name"] == "রাফি"
    assert body["ambulance_dispatch"]["status"] == "dispatched"
    assert len(body["nearest_hospitals"]) >= 2
