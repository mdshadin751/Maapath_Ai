"""Agent 7: Clinical Summarizer & Risk Agent (SBAR, SHAP factors, and CHW visit briefing)."""

import time
from typing import Any, Dict, List

from langchain_core.messages import AIMessage

from app.agents.llm_provider import invoke_llm_with_fallback
from app.agents.state import MaaPathAgentState
from app.services.rag_service import get_rag_service
from ml.predictors import get_risk_service


async def clinical_summarizer_node(state: MaaPathAgentState) -> Dict[str, Any]:
    """Generate SBAR clinical summaries, ML calibrated risk + SHAP factors, and CHW field briefings."""
    started = time.perf_counter()
    ctx = state.get("mother_context") or {}

    name = str(ctx.get("name") or "সামিয়া আক্তার")
    mother_id = str(ctx.get("mother_id") or "MP-BD-2026-0412")
    age = int(ctx.get("age") or 24)
    weeks = int(ctx.get("gestational_week") or 24)
    sys_bp = int(ctx.get("systolic_bp") or 118)
    dia_bp = int(ctx.get("diastolic_bp") or 76)
    hb = float(ctx.get("hemoglobin") or 11.2)
    blood_sugar = ctx.get("blood_sugar")
    area = str(ctx.get("area") or "সাভার, ঢাকা")
    husband = str(ctx.get("husband_name") or "রাফি")

    ml_pred = get_risk_service().predict_maternal_risk(
        {
            "age": age,
            "systolic_bp": sys_bp,
            "diastolic_bp": dia_bp,
            "blood_sugar": blood_sugar,
            "mental_health": 1 if (ctx.get("mood_trend_negative")) else 0,
        },
        hemoglobin=hb,
    )
    risk_score = float(ml_pred["probability"])
    triage = str(ml_pred["risk_level"])
    shap_factors: List[Dict[str, Any]] = list(ml_pred.get("shap_factors") or [])
    model_source = str(ml_pred.get("model_source") or "calibrated_xgb_lgbm_ensemble")

    if hb < 10.5:
        shap_factors.insert(
            0,
            {
                "feature_en": f"Hemoglobin ({hb} g/dL)",
                "feature_bn": f"হিমোগ্লোবিন ({hb} g/dL)",
                "impact": 0.28 if hb < 9.0 else 0.16,
                "direction": "risk_up",
            },
        )
        shap_factors = shap_factors[:3]

    sbar = {
        "situation_bn": f"{name} ({mother_id}), বয়স {age} বছর, {weeks} সপ্তাহের গর্ভবতী — ট্রায়াজ স্তর {triage} (স্কোর {risk_score})।",
        "situation_en": f"{name} ({mother_id}), {age}y, Week {weeks} gestation — triage {triage} (Risk Score {risk_score}).",
        "background_bn": f"এলাকা: {area}, অভিভাবক: {husband}। সর্বশেষ BP {sys_bp}/{dia_bp} mmHg, Hb {hb} g/dL।",
        "background_en": f"Area: {area}, Guardian: {husband}. Latest BP {sys_bp}/{dia_bp} mmHg, Hb {hb} g/dL.",
        "assessment_bn": (
            "উচ্চ ঝুঁকির ক্লিনিক্যাল ফ্যাক্টর শনাক্ত হয়েছে — দ্রুত ডাক্তারি মূল্যায়ন প্রয়োজন।"
            if triage == "RED"
            else "ভাইটালস পর্যবেক্ষণযোগ্য বা স্বাভাবিক সীমায় রয়েছে।"
        ),
        "assessment_en": (
            "High-risk clinical indicators identified — prompt physician evaluation advised."
            if triage == "RED"
            else "Vitals within borderline or normal antenatal surveillance range."
        ),
        "recommendation_bn": (
            "উপজেলা স্বাস্থ্য কমপ্লেক্সে রেফারেল, রক্তচাপ/এক্লাম্পশিয়া প্রোটোকল যাচাই ও স্বামীকে অবহিত রাখুন।"
            if triage == "RED"
            else "নিয়মিত ANC চেকআপ, সুষম পুষ্টি ও ৮ বিপদচিহ্ন সচেতনতা বজায় রাখুন।"
        ),
        "recommendation_en": (
            "Confirm urgent facility referral, assess pre-eclampsia protocol, and alert guardian."
            if triage == "RED"
            else "Continue scheduled ANC surveillance, balanced nutrition, and danger-sign awareness."
        ),
    }

    chw_brief = {
        "bullets_bn": [
            f"ট্রায়াজ {triage}: বর্তমান BP {sys_bp}/{dia_bp} mmHg এবং Hb {hb} g/dL যাচাই করুন।",
            f"{weeks} সপ্তাহ চলছে: বাচ্চার দৈনিক নড়াচড়া ও প্রসব প্রস্তুতি (গাড়ি/রক্তদাতা) নিশ্চিত করুন।",
        ],
        "bullets_en": [
            f"Triage {triage}: Verify current BP {sys_bp}/{dia_bp} mmHg and Hb {hb} g/dL.",
            f"Week {weeks}: Confirm daily fetal movements and emergency transport/donor readiness.",
        ],
    }

    rag_res = get_rag_service().retrieve(
        "pre-eclampsia BP 140/90 hemoglobin anaemia surveillance", top_k=2
    )
    citations = rag_res.get("citations", [])

    def _mock_fallback() -> str:
        return (
            f"SBAR ক্লিনিক্যাল সামারি ({name} · {triage}): "
            f"{sbar['situation_bn']} {sbar['background_bn']} {sbar['recommendation_bn']}"
        )

    reply_bn, llm_mode = await invoke_llm_with_fallback(
        system_prompt=(
            "You are a clinical SBAR summarizer for Bangladeshi doctors and CHWs. "
            "Produce a concise 3-sentence Bangla SBAR summary without prescribing drugs."
        ),
        user_prompt=f"SBAR Data: {sbar}\nSHAP Factors: {shap_factors}",
        fallback_fn=_mock_fallback,
    )
    reply_en = f"SBAR Summary ({triage}): {sbar['situation_en']} {sbar['recommendation_en']}"

    latency_ms = max(1, int((time.perf_counter() - started) * 1000))
    trace_list = list(state.get("agent_trace") or [])
    trace_list.append(
        {
            "agent_name": "Clinical Summarizer & Risk Agent",
            "status": "healthy",
            "latency_ms": latency_ms,
            "summary": f"Generated SBAR, {len(shap_factors)} SHAP factors, and CHW brief (triage={triage}, mode={llm_mode}).",
        }
    )

    lang = state.get("language", "bn")
    return {
        "triage_level": triage,
        "clinical_summary": {
            "risk_score": risk_score,
            "triage_level": triage,
            "model_source": model_source,
            "shap_factors": shap_factors,
            "sbar": sbar,
            "chw_visit_brief": chw_brief,
        },
        "citations": citations,
        "reply_bn": reply_bn,
        "reply_en": reply_en,
        "llm_mode": llm_mode,
        "messages": [AIMessage(content=reply_bn if lang == "bn" else reply_en)],
        "agent_trace": trace_list,
    }
