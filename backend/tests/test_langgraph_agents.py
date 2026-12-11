"""Integration tests for the 7-Agent LangGraph system, SSE /api/chat, and /api/tts."""

import json
import os
from pathlib import Path
import tempfile

from fastapi.testclient import TestClient
import pytest

_TEST_DB_FILE = Path(tempfile.gettempdir()) / "maapath_test_agents.db"
if _TEST_DB_FILE.exists():
    _TEST_DB_FILE.unlink()
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{_TEST_DB_FILE}"

from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def live_client():
    with TestClient(app) as client:
        yield client
    if _TEST_DB_FILE.exists():
        _TEST_DB_FILE.unlink()


def test_agent1_guardrail_short_circuits_on_danger_sign(live_client: TestClient):
    res = live_client.post(
        "/api/chat",
        json={
            "mother_id": "MP-BD-2026-0412",
            "session_id": "sess_emerg",
            "message": "আজকে সকাল থেকে খুব মাথাব্যথা আর চোখে ঝাপসা দেখছি",
            "language": "bn",
            "stream": False,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["emergency_takeover"] is True
    assert body["triage_level"] == "RED"
    assert "severe_headache_vision" in body["detected_danger_signs"]
    assert body["alert_payload"]["hotline"] == "16263"
    assert body["caregiver_sms_preview"]["recipient_name"] == "রাফি"
    assert body["thread_id"] == "mother:MP-BD-2026-0412:sess_emerg"
    # Short-circuited: only Agent 1 ran!
    assert len(body["agent_trace"]) == 1
    assert body["agent_trace"][0]["agent_name"] == "Triage & Red-Flag Guardrail Agent"


def test_agent2_and_agent3_clinical_rag_with_citations(live_client: TestClient):
    res = live_client.post(
        "/api/chat",
        json={
            "mother_id": "MP-BD-2026-0412",
            "session_id": "sess_rag",
            "message": "গর্ভাবস্থায় হিমোগ্লোবিন কত থাকা উচিত?",
            "language": "bn",
            "stream": False,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["emergency_takeover"] is False
    assert body["intent"] == "clinical_rag"
    assert len(body["citations"]) >= 1
    assert body["citations"][0]["source_doc"]
    assert len(body["agent_trace"]) == 3


def test_agent4_nutrition_meal_plan(live_client: TestClient):
    res = live_client.post(
        "/api/chat",
        json={
            "mother_id": "MP-BD-2026-0412",
            "session_id": "sess_nutr",
            "message": "আজকে কী খাবার খাব?",
            "requested_task": "nutrition",
            "stream": False,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["intent"] == "nutrition"
    assert body["meal_plan"] is not None
    assert len(body["meal_plan"]["meals"]) == 4


def test_agent5_empathy_triggers_breathing_widget(live_client: TestClient):
    res = live_client.post(
        "/api/chat",
        json={
            "mother_id": "MP-BD-2026-0412",
            "session_id": "sess_mood",
            "message": "আমার খুব ভয় আর দুশ্চিন্তা লাগছে, ঘুম হচ্ছে না",
            "stream": False,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["intent"] == "empathy"
    assert body["show_breathing_widget"] is True
    assert "৪-৪-৬" in body["reply_bn"]


def test_agent6_vision_ocr_extracts_structured_vitals(live_client: TestClient):
    res = live_client.post(
        "/api/chat",
        json={
            "mother_id": "MP-BD-2026-0412",
            "session_id": "sess_ocr",
            "message": "প্রেসক্রিপশন পড়ো",
            "input_mode": "ocr",
            "requested_task": "ocr",
            "stream": False,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["intent"] == "ocr"
    assert body["ocr_result"]["bp"] == "118/76"
    assert body["ocr_result"]["bangla_summary"]


def test_agent7_clinical_summarizer_sbar_and_shap(live_client: TestClient):
    res = live_client.post(
        "/api/chat",
        json={
            "mother_id": "MP-BD-2026-0412",
            "session_id": "sess_sum",
            "message": "Generate SBAR summary",
            "requested_task": "sbar",
            "stream": False,
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["intent"] == "summary"
    assert body["clinical_summary"]["sbar"]["situation_bn"]
    assert len(body["clinical_summary"]["shap_factors"]) >= 2
    assert len(body["clinical_summary"]["chw_visit_brief"]["bullets_bn"]) >= 2


def test_chat_sse_streaming_and_persisted_traces(live_client: TestClient):
    events = []
    with live_client.stream(
        "POST",
        "/api/chat",
        json={
            "mother_id": "MP-BD-2026-0412",
            "session_id": "sess_sse",
            "message": "আমি কেমন আছি আর চেকআপ কবে?",
            "language": "bn",
            "stream": True,
        },
    ) as stream_res:
        assert stream_res.status_code == 200
        assert "text/event-stream" in stream_res.headers.get("content-type", "")
        current_event = None
        for line in stream_res.iter_lines():
            if line.startswith("event:"):
                current_event = line.split(":", 1)[1].strip()
            elif line.startswith("data:") and current_event:
                events.append((current_event, json.loads(line.split(":", 1)[1].strip())))
                current_event = None

    event_names = [e[0] for e in events]
    assert "trace" in event_names
    assert "token" in event_names
    assert "metadata" in event_names
    assert "done" in event_names

    traces_res = live_client.get("/api/ai-ops/traces")
    assert traces_res.status_code == 200
    traces_data = traces_res.json()
    assert traces_data["count"] >= 3


def test_tts_endpoint_bangla_mp3(live_client: TestClient):
    res = live_client.post(
        "/api/tts",
        json={"text": "আসসালামু আলাইকুম, আমি মা-পাথ এআই।"},
    )
    assert res.status_code == 200
    assert res.headers.get("content-type") == "audio/mpeg"
    assert res.headers.get("x-tts-voice") == "bn-BD-NabanitaNeural"
    assert len(res.content) > 500
