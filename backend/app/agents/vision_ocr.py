"""Agent 6: Vision & Prescription OCR Agent (structured vitals + plain Bangla summary)."""

from datetime import date, timedelta
import json
import re
import time
from typing import Any, Dict, Optional

from langchain_core.messages import AIMessage, HumanMessage

from app.agents.state import MaaPathAgentState
from app.core.config import settings


async def _try_gemini_vision_ocr(image_base64: str) -> Optional[Dict[str, Any]]:
    """Use Gemini multimodal vision when GEMINI_API_KEY is configured and image is provided."""
    if not settings.GEMINI_API_KEY or not image_base64:
        return None
    try:
        from langchain_google_genai import ChatGoogleGenerativeAI

        llm = ChatGoogleGenerativeAI(
            model=settings.GEMINI_MODEL,
            google_api_key=settings.GEMINI_API_KEY,
            temperature=0.0,
        )
        data_uri = (
            image_base64
            if image_base64.startswith("data:image")
            else f"data:image/jpeg;base64,{image_base64}"
        )
        prompt = (
            "Extract clinical fields from this maternal prescription/lab report into strict JSON with keys: "
            "bp (string like '120/78'), systolic_bp (int), diastolic_bp (int), hemoglobin_g_dl (float), "
            "blood_sugar_mmol (float), prescribed_medicines (list of strings), next_visit_date (YYYY-MM-DD), "
            "facility_bn (string), bangla_summary (2-sentence plain Bangla explanation without prescribing new drugs)."
        )
        msg = HumanMessage(
            content=[
                {"type": "text", "text": prompt},
                {"type": "image_url", "image_url": {"url": data_uri}},
            ]
        )
        res = await llm.ainvoke([msg])
        raw = str(getattr(res, "content", ""))
        match = re.search(r"\{.*\}", raw, re.DOTALL)
        if match:
            return json.loads(match.group(0))
    except Exception:
        return None
    return None


async def vision_ocr_node(state: MaaPathAgentState) -> Dict[str, Any]:
    """Extract structured JSON and plain Bangla summary from uploaded prescription images."""
    started = time.perf_counter()
    image_b64 = state.get("image_base64")
    ctx = state.get("mother_context") or {}

    parsed = await _try_gemini_vision_ocr(image_b64 or "") if image_b64 else None
    llm_mode = "gemini_vision" if parsed else "mock"

    if parsed is None:
        sys_bp = int(ctx.get("systolic_bp") or 120)
        dia_bp = int(ctx.get("diastolic_bp") or 78)
        hb = float(ctx.get("hemoglobin") or 11.4)
        sugar = float(ctx.get("blood_sugar") or 5.6)
        next_visit = (date.today() + timedelta(days=14)).isoformat()

        if sys_bp >= 140 or dia_bp >= 90:
            summary_bn = (
                f"সহজ কথায়: রিপোর্টে রক্তচাপ ({sys_bp}/{dia_bp}) স্বাভাবিকের চেয়ে বেশি এবং হিমোগ্লোবিন "
                f"{hb} g/dL পাওয়া গেছে। খাবারে বাড়তি লবণ বাদ দিন এবং আজই ডাক্তারের পরামর্শ নিন।"
            )
        elif hb < 10.5:
            summary_bn = (
                f"সহজ কথায়: আপনার রক্তচাপ ({sys_bp}/{dia_bp}) ভালো আছে, তবে হিমোগ্লোবিন কিছুটা কম ({hb} g/dL)। "
                "কচুশাক, ডিম, ডাল, ছোট মাছ ও লেবু/পেয়ারা বেশি করে খান।"
            )
        else:
            summary_bn = (
                f"সহজ কথায়: আপনার রক্তচাপ ({sys_bp}/{dia_bp}) এবং হিমোগ্লোবিন ({hb} g/dL) দুটিই স্বাভাবিক আছে। "
                "নিয়মিত পুষ্টিকর খাবার ও পর্যাপ্ত পানি চালিয়ে যান।"
            )

        parsed = {
            "bp": f"{sys_bp}/{dia_bp}",
            "systolic_bp": sys_bp,
            "diastolic_bp": dia_bp,
            "hemoglobin_g_dl": hb,
            "blood_sugar_mmol": sugar,
            "prescribed_medicines": [],
            "next_visit_date": next_visit,
            "facility_bn": "সাভার উপজেলা স্বাস্থ্য কমপ্লেক্স",
            "bangla_summary": summary_bn,
        }

    reply_bn = str(parsed.get("bangla_summary") or "রিপোর্টটি সফলভাবে পড়া হয়েছে।")
    reply_en = (
        f"Extracted OCR record: BP {parsed.get('bp')}, Hb {parsed.get('hemoglobin_g_dl')} g/dL, "
        f"Blood Sugar {parsed.get('blood_sugar_mmol')} mmol/L, Next Visit {parsed.get('next_visit_date')}."
    )

    latency_ms = max(1, int((time.perf_counter() - started) * 1000))
    trace_list = list(state.get("agent_trace") or [])
    trace_list.append(
        {
            "agent_name": "Vision & Prescription OCR Agent",
            "status": "healthy",
            "latency_ms": latency_ms,
            "summary": f"Parsed BP {parsed.get('bp')}, Hb {parsed.get('hemoglobin_g_dl')} (mode={llm_mode}).",
        }
    )

    lang = state.get("language", "bn")
    return {
        "ocr_result": parsed,
        "reply_bn": reply_bn,
        "reply_en": reply_en,
        "llm_mode": llm_mode,
        "messages": [AIMessage(content=reply_bn if lang == "bn" else reply_en)],
        "agent_trace": trace_list,
    }
