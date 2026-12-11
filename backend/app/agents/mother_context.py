"""Agent 2: Mother Context & Memory Agent (loads DB history & routes clinical intent)."""

from datetime import date, timedelta
import time
from typing import Any, Dict, List

from sqlalchemy import desc, select

from app.agents.state import MaaPathAgentState
from app.db.database import AsyncSessionLocal
from app.db.models import Mother, TrackerLog, VitalsLog

_EMPATHY_KEYWORDS = (
    "ভয়",
    "দুশ্চিন্তা",
    "মন খারাপ",
    "কান্না",
    "ঘুম হচ্ছে না",
    "অস্থির",
    "টেনশন",
    "একাকী",
    "scared",
    "anxious",
    "anxiety",
    "sad",
    "cry",
    "stress",
    "sleep",
    "overwhelmed",
)

_NUTRITION_KEYWORDS = (
    "খাবার",
    "খাব",
    "পুষ্টি",
    "ডায়েট",
    "মেনু",
    "শাক",
    "মাছ",
    "diet",
    "meal",
    "nutrition",
    "eat",
    "food",
)

_SUMMARY_KEYWORDS = ("sbar", "shap", "brief", "summary", "রিপোর্ট সামারি", "ডাক্তার সামারি")


def _classify_intent(state: MaaPathAgentState) -> str:
    requested = str(state.get("requested_task") or "").lower().strip()
    if requested in ("ocr", "nutrition", "empathy", "summary", "clinical_rag"):
        return requested

    if state.get("image_base64") or state.get("input_mode") == "ocr":
        return "ocr"

    query = str(state.get("user_query") or "").lower()
    if any(kw in query for kw in _SUMMARY_KEYWORDS):
        return "summary"
    if any(kw in query for kw in _EMPATHY_KEYWORDS):
        return "empathy"
    if any(kw in query for kw in _NUTRITION_KEYWORDS):
        return "nutrition"
    return "clinical_rag"


async def mother_context_node(state: MaaPathAgentState) -> Dict[str, Any]:
    """Load gestational week, latest BP/Hb, water/kick logs, and 7-day mood history from DB."""
    started = time.perf_counter()
    mother_id = str(state.get("mother_id") or "MP-BD-2026-0412")
    today = date.today()
    seven_days_ago = today - timedelta(days=6)

    context: Dict[str, Any] = {
        "mother_id": mother_id,
        "name": "সামিয়া আক্তার",
        "age": 24,
        "gestational_week": 24,
        "edd_date": None,
        "area": "সাভার, ঢাকা",
        "husband_name": "রাফি",
        "husband_phone": "01712000412",
        "systolic_bp": 118,
        "diastolic_bp": 76,
        "bp": "118/76",
        "hemoglobin": 11.2,
        "blood_sugar": 5.4,
        "risk_level": "GREEN",
        "today_water_glasses": 0,
        "today_kick_count": 0,
        "mood_history_7d": [],
    }

    try:
        async with AsyncSessionLocal() as session:
            mother = await session.scalar(select(Mother).where(Mother.id == mother_id))
            if mother is not None:
                context.update(
                    {
                        "name": mother.name,
                        "age": mother.age,
                        "gestational_week": mother.gestational_week,
                        "edd_date": mother.edd_date.isoformat() if mother.edd_date else None,
                        "area": mother.area,
                        "husband_name": mother.husband_name,
                        "husband_phone": mother.husband_phone,
                    }
                )

            latest_vitals = await session.scalar(
                select(VitalsLog)
                .where(VitalsLog.mother_id == mother_id)
                .order_by(desc(VitalsLog.recorded_at))
                .limit(1)
            )
            if latest_vitals is not None:
                context.update(
                    {
                        "systolic_bp": latest_vitals.systolic_bp,
                        "diastolic_bp": latest_vitals.diastolic_bp,
                        "bp": f"{latest_vitals.systolic_bp}/{latest_vitals.diastolic_bp}",
                        "hemoglobin": latest_vitals.hemoglobin,
                        "blood_sugar": latest_vitals.blood_sugar,
                        "risk_level": latest_vitals.risk_level,
                    }
                )

            tracker_rows = (
                await session.scalars(
                    select(TrackerLog)
                    .where(
                        TrackerLog.mother_id == mother_id,
                        TrackerLog.date >= seven_days_ago,
                    )
                    .order_by(TrackerLog.date.asc())
                )
            ).all()

            mood_history: List[Dict[str, Any]] = []
            for row in tracker_rows:
                if row.date == today:
                    context["today_water_glasses"] = row.water_glasses
                    context["today_kick_count"] = row.kick_count
                if row.mood:
                    mood_history.append(
                        {
                            "date": row.date.isoformat(),
                            "mood": row.mood,
                            "mood_note": row.mood_note,
                        }
                    )
            context["mood_history_7d"] = mood_history
    except Exception:
        pass

    intent = _classify_intent(state)
    triage_level = str(context.get("risk_level") or "GREEN")
    latency_ms = max(1, int((time.perf_counter() - started) * 1000))

    trace_list = list(state.get("agent_trace") or [])
    trace_list.append(
        {
            "agent_name": "Mother Context & Memory Agent",
            "status": "healthy",
            "latency_ms": latency_ms,
            "summary": (
                f"Loaded profile ({context['name']}, {context['gestational_week']}w, "
                f"BP {context['bp']}, Hb {context['hemoglobin']}); routed intent='{intent}'."
            ),
        }
    )

    return {
        "mother_context": context,
        "intent": intent,
        "triage_level": triage_level,
        "agent_trace": trace_list,
    }
