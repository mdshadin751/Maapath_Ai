"""Integration tests for /api/chw and /api/admin routers."""

import os
from pathlib import Path
import tempfile

from fastapi.testclient import TestClient
import pytest

_TEST_DB_FILE = Path(tempfile.gettempdir()) / "maapath_test_chw_admin.db"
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


def test_chw_patients_filters_search_and_briefing(client: TestClient):
    all_res = client.get("/api/chw/patients")
    assert all_res.status_code == 200
    all_data = all_res.json()
    assert all_data["total_count"] >= 3
    for p in all_data["patients"]:
        assert len(p["ai_visit_brief"]["bullets_bn"]) >= 1

    red_res = client.get("/api/chw/patients", params={"risk_filter": "RED"})
    assert red_res.status_code == 200
    assert all(p["triage_level"] == "RED" for p in red_res.json()["patients"])
    assert any(p["id"] == "MP-BD-2026-0388" for p in red_res.json()["patients"])

    missed_res = client.get("/api/chw/patients", params={"risk_filter": "MISSED"})
    assert missed_res.status_code == 200
    assert any(p["id"] == "MP-BD-2026-0405" for p in missed_res.json()["patients"])

    search_res = client.get("/api/chw/patients", params={"search": "সামিয়া"})
    assert search_res.status_code == 200
    assert len(search_res.json()["patients"]) == 1
    assert search_res.json()["patients"][0]["id"] == "MP-BD-2026-0412"


def test_chw_register_update_sync_and_referral(client: TestClient):
    # 1) Register mother
    reg = client.post(
        "/api/chw/register-mother",
        json={
            "name": "সালমা খাতুন",
            "age": 26,
            "phone": "01715000111",
            "husband_name": "রফিকুল ইসলাম",
            "gestational_weeks": 28,
            "systolic_bp": 122,
            "diastolic_bp": 78,
            "hemoglobin": 10.8,
        },
    )
    assert reg.status_code == 201
    new_id = reg.json()["mother_id"]
    assert reg.json()["triage_level"] == "GREEN"

    # 2) Update vitals -> escalates to RED
    upd = client.post(
        "/api/chw/update-vitals",
        json={
            "mother_id": new_id,
            "systolic_bp": 148,
            "diastolic_bp": 94,
            "hemoglobin": 9.3,
            "danger_signs": ["face_hand_swelling"],
        },
    )
    assert upd.status_code == 200
    assert upd.json()["triage_level"] == "RED"

    # 3) Batch sync (1 new offline mother + 1 vitals update)
    sync = client.post(
        "/api/chw/sync",
        json={
            "chw_id": "CHW-SVR-019",
            "offline_records": [
                {
                    "local_id": "off_001",
                    "name": "তানিয়া বেগম",
                    "age": 25,
                    "phone": "01819000222",
                    "husband_name": "করিম মিয়া",
                    "gestational_weeks": 30,
                    "systolic_bp": 134,
                    "diastolic_bp": 86,
                    "hemoglobin": 10.2,
                },
                {
                    "local_id": "off_002",
                    "mother_id": new_id,
                    "systolic_bp": 150,
                    "diastolic_bp": 96,
                    "hemoglobin": 9.1,
                },
            ],
        },
    )
    assert sync.status_code == 200
    sb = sync.json()
    assert sb["synced_count"] == 2
    assert sb["failed_count"] == 0
    assert sb["synced_patients"][0]["triage_level"] == "YELLOW"
    assert sb["synced_patients"][1]["triage_level"] == "RED"

    # 4) QR Referral
    ref = client.post(
        "/api/chw/referral",
        json={
            "mother_id": new_id,
            "urgency": "IMMEDIATE",
            "reason_codes": ["high_bp", "face_hand_swelling"],
        },
    )
    assert ref.status_code == 201
    rb = ref.json()
    assert rb["qr_payload"].startswith("MAAPATH|REF-SVR-")
    assert rb["status"] == "issued"


def test_admin_doctor_view_ai_ops_hitl_and_savar_analytics(client: TestClient):
    # Log a mood and run chat so 7-day mood & execution traces exist
    client.post(
        "/api/mother/mood",
        json={"mother_id": "MP-BD-2026-0388", "mood": "anxious", "mood_note": "মাথাব্যথা নিয়ে চিন্তা"},
    )
    client.post(
        "/api/chat",
        json={
            "mother_id": "MP-BD-2026-0412",
            "session_id": "sess_admin_test",
            "message": "গর্ভাবস্থায় হিমোগ্লোবিন কত থাকা উচিত?",
            "stream": False,
        },
    )

    # 1) Doctor 360° View
    dv = client.get("/api/admin/doctor-view/MP-BD-2026-0388")
    assert dv.status_code == 200
    dvb = dv.json()
    assert dvb["profile"]["triage_level"] == "RED"
    assert len(dvb["vitals_history"]) >= 3
    assert len(dvb["mood_history"]) >= 1
    assert len(dvb["shap_factors"]) >= 2
    assert len(dvb["rag_citations"]) >= 1
    assert "[SBAR]" in dvb["sbar"]["copyable_text_bn"]

    # 2) Save Doctor Care Plan
    cp = client.post(
        "/api/admin/doctor-view/MP-BD-2026-0388/care-plan",
        json={
            "action": "referral_approval",
            "notes": "Confirm immediate Obs/Gynae admission at Savar UHC.",
            "resolve_pending_hitl": False,
        },
    )
    assert cp.status_code == 201
    assert cp.json()["status"] == "approved"

    # 3) AI Ops (7 agents, traces, HITL queue)
    ops = client.get("/api/admin/ai-ops")
    assert ops.status_code == 200
    ob = ops.json()
    assert len(ob["agents"]) == 7
    assert len(ob["execution_traces"]) >= 1
    pending = [h for h in ob["hitl_queue"] if h["status"] == "pending"]
    assert len(pending) >= 1

    # 4) Decide HITL item
    hitl_id = pending[0]["id"]
    dec = client.post(
        f"/api/admin/ai-ops/hitl/{hitl_id}/decide",
        json={"decision": "approved", "reviewer_notes": "Physician verified."},
    )
    assert dec.status_code == 200
    assert dec.json()["status"] == "approved"

    # 5) Savar Pilot Analytics
    ana = client.get("/api/admin/analytics/savar")
    assert ana.status_code == 200
    ab = ana.json()
    assert ab["summary"]["total_registered_mothers"] >= 3
    assert ab["summary"]["high_risk_red_count"] >= 1
    assert len(ab["risk_distribution"]) == 3
    assert ab["referral_status_counts"]["total"] >= 1
