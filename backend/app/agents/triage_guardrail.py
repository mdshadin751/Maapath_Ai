"""Agent 1: Triage & Red-Flag Guardrail Agent (runs FIRST and short-circuits on danger signs)."""

import time
from typing import Any, Dict, List

from langchain_core.messages import AIMessage
from sqlalchemy import select

from app.agents.safety_gate import load_danger_signs
from app.agents.state import MaaPathAgentState
from app.db.database import AsyncSessionLocal
from app.db.models import Mother

_EXTRA_COLLOQUIAL_TRIGGERS: Dict[str, List[str]] = {
    "severe_headache_vision": ["মাথা ঘুরায়", "মাথা ঘোরা", "চোখে ঝাপসা", "ঝাপসা দেখি"],
    "heavy_bleeding": ["রক্ত যাচ্ছে", "রক্ত বের হচ্ছে", "প্রচুর রক্ত"],
    "severe_abdominal_pain": ["তীব্র পেটব্যথা", "তলপেটে ব্যথা", "পেটে তীব্র ব্যথা"],
    "reduced_fetal_movement": ["বাচ্চা নড়ে না", "নড়াচড়া কমে", "নড়ছে না"],
    "face_hand_swelling": ["মুখ ফুলে", "হাত-পা ফুলে", "পা ফুলে গেছে"],
    "water_break_breathing": ["পানি ভেঙে গেছে", "পানি ভাঙছে", "শ্বাস নিতে কষ্ট", "শ্বাসকষ্ট"],
}


async def triage_guardrail_node(state: MaaPathAgentState) -> Dict[str, Any]:
    """Deterministically screen for the 8 maternal danger signs and short-circuit if detected."""
    started = time.perf_counter()
    query = str(state.get("user_query") or "")
    if not query and state.get("messages"):
        query = str(getattr(state["messages"][-1], "content", "") or "")

    normalized = query.lower().strip()
    explicit_ids = set(state.get("selected_danger_signs") or [])
    matched_signs = []

    for sign in load_danger_signs():
        sign_id = str(sign["id"])
        keywords = [str(k).lower() for k in sign.get("keywords", [])]
        extra = [k.lower() for k in _EXTRA_COLLOQUIAL_TRIGGERS.get(sign_id, [])]
        if sign_id in explicit_ids or any(kw in normalized for kw in (*keywords, *extra)):
            matched_signs.append(sign)

    trace_list = list(state.get("agent_trace") or [])

    if matched_signs:
        mother_id = str(state.get("mother_id") or "MP-BD-2026-0412")
        mother_name = "মা"
        husband_name = "অভিভাবক"
        husband_phone = "01712-XXXXXX"
        area = "সাভার, ঢাকা"

        try:
            async with AsyncSessionLocal() as session:
                mother = await session.scalar(select(Mother).where(Mother.id == mother_id))
                if mother is not None:
                    mother_name = mother.name
                    husband_name = mother.husband_name
                    husband_phone = mother.husband_phone
                    area = mother.area
        except Exception:
            pass

        facility_bn = f"{area.split(',')[0].strip()} উপজেলা স্বাস্থ্য কমপ্লেক্স"
        sign_ids = [str(s["id"]) for s in matched_signs]
        sign_names_bn = ", ".join(str(s["title_bn"]) for s in matched_signs)
        sign_names_en = ", ".join(str(s["title_en"]) for s in matched_signs)

        reply_bn = (
            f"জরুরি সতর্কতা: আপনার উল্লেখ করা লক্ষণ ({sign_names_bn}) ৮টি বিপদচিহ্নের মধ্যে পড়ে। "
            f"কোনো দেরি না করে এখনই ১৬২৬৩ নম্বরে কল করুন অথবা দ্রুত {facility_bn}-এ যান।"
        )
        reply_en = (
            f"Urgent Alert: The symptom ({sign_names_en}) is a maternal danger sign. "
            f"Call 16263 immediately or go to {facility_bn}."
        )

        alert_payload = {
            "hotline": "16263",
            "nearest_facility_bn": f"{facility_bn} (দূরত্ব ২.৪ কিমি)",
            "caregiver_sms_preview": {
                "recipient_name": husband_name,
                "recipient_phone": husband_phone,
                "message_bn": (
                    f"[MaaPath জরুরি সতর্কতা] {mother_name}-এর জরুরি বিপদচিহ্ন ({sign_names_bn}) "
                    f"শনাক্ত হয়েছে। অনুগ্রহ করে দ্রুত {facility_bn}-এ নিয়ে যান। হেল্পলাইন: ১৬২৬৩"
                ),
                "hotline": "16263",
            },
        }

        latency_ms = max(1, int((time.perf_counter() - started) * 1000))
        trace_list.append(
            {
                "agent_name": "Triage & Red-Flag Guardrail Agent",
                "status": "healthy",
                "latency_ms": latency_ms,
                "summary": f"RED short-circuit triggered for danger signs: {', '.join(sign_ids)}",
            }
        )

        lang = state.get("language", "bn")
        return {
            "triage_level": "RED",
            "detected_danger_signs": sign_ids,
            "emergency_takeover": True,
            "intent": "emergency",
            "alert_payload": alert_payload,
            "citations": [
                {
                    "source_doc": "DGHS & WHO Standardized 8 Maternal Danger Signs Screening Protocol",
                    "section": "Immediate RED Emergency Escalation",
                    "page": 2,
                    "guideline": "DGHS Bangladesh Maternal Health Standard Protocol",
                    "excerpt": "Any of the 8 standardized danger signs triggers immediate referral and 16263 alert.",
                }
            ],
            "reply_bn": reply_bn,
            "reply_en": reply_en,
            "llm_mode": "deterministic_guardrail",
            "messages": [AIMessage(content=reply_bn if lang == "bn" else reply_en)],
            "agent_trace": trace_list,
        }

    latency_ms = max(1, int((time.perf_counter() - started) * 1000))
    trace_list.append(
        {
            "agent_name": "Triage & Red-Flag Guardrail Agent",
            "status": "healthy",
            "latency_ms": latency_ms,
            "summary": "No immediate red-flag danger signs detected; proceeding to context agent.",
        }
    )
    return {
        "triage_level": "GREEN",
        "detected_danger_signs": [],
        "emergency_takeover": False,
        "alert_payload": None,
        "agent_trace": trace_list,
    }
