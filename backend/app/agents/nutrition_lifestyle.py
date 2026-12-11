"""Agent 4: Maternal Nutrition & Lifestyle Agent (condition-based Bangladeshi meal planner)."""

import time
from typing import Any, Dict

from langchain_core.messages import AIMessage

from app.agents.llm_provider import invoke_llm_with_fallback
from app.agents.state import MaaPathAgentState
from app.services.data_parsers import get_nutrition_service
from app.services.rag_service import get_rag_service


async def nutrition_lifestyle_node(state: MaaPathAgentState) -> Dict[str, Any]:
    """Generate সকাল-দুপুর-বিকেল-রাত Bangladeshi meal plans tailored to BP and Hemoglobin."""
    started = time.perf_counter()
    ctx = state.get("mother_context") or {}
    sys_bp = int(ctx.get("systolic_bp") or 118)
    dia_bp = int(ctx.get("diastolic_bp") or 76)
    hb = float(ctx.get("hemoglobin") or 11.2)
    weeks = int(ctx.get("gestational_week") or 24)

    is_low_hb = hb < 10.5
    is_high_bp = sys_bp >= 130 or dia_bp >= 85

    rag_query = (
        "হিমোগ্লোবিন কম রক্তশূন্যতা খাবার"
        if is_low_hb
        else "রক্তচাপ বেশি প্রেশার খাবার"
        if is_high_bp
        else "গর্ভকালীন সুষম পুষ্টি দেশি খাবার"
    )
    rag_res = get_rag_service().retrieve(rag_query, top_k=2)
    citations = rag_res.get("citations", [])

    if is_low_hb:
        focus_bn = f"হিমোগ্লোবিন ({hb} g/dL) বাড়াতে আয়রন ও ভিটামিন-সি সমৃদ্ধ দেশি খাবারের তালিকা:"
        focus_en = f"Iron-rich Bangladeshi meal plan paired with vitamin C for Hb {hb} g/dL:"
    elif is_high_bp:
        focus_bn = f"রক্তচাপ ({sys_bp}/{dia_bp}) নিয়ন্ত্রণে রাখতে বাড়তি লবণ ছাড়া পটাশিয়ামসমৃদ্ধ খাবার:"
        focus_en = f"Low-salt, potassium-rich Bangladeshi meal plan for BP {sys_bp}/{dia_bp}:"
    else:
        focus_bn = f"{weeks} সপ্তাহের গর্ভকালীন সময়ের জন্য সুষম প্রতিদিনের দেশি খাবার তালিকা:"
        focus_en = f"Balanced everyday Bangladeshi meal plan for Week {weeks}:"

    meals = [
        {
            "slot": "সকাল (৮:০০)",
            "slot_en": "Morning (8:00 AM)",
            "items_bn": "২টি লাল আটার রুটি, ১টি সেদ্ধ ডিম, সবজি ভাজি এবং ১ গ্লাস দুধ বা নিরাপদ পানি",
            "items_en": "2 whole-wheat rotis, 1 boiled egg, sautéed vegetables & 1 glass milk/safe water",
        },
        {
            "slot": "দুপুর (১:৩০)",
            "slot_en": "Lunch (1:30 PM)",
            "items_bn": (
                "ভাত, ঘন মসুর ডাল, কচুশাক বা লালশাক, মলা/ঢেলা ছোট মাছ এবং ১টি পেয়ারা বা লেবুর রস"
                if is_low_hb
                else "ভাত, ঘন মসুর ডাল, পালংশাক, দেশি মাছ বা মুরগি এবং লেবুর সালাদ"
            ),
            "items_en": (
                "Rice, thick red lentils, taro/red amaranth greens, small fish & guava/lemon"
                if is_low_hb
                else "Rice, red lentils, spinach, local fish/poultry & fresh lemon salad"
            ),
        },
        {
            "slot": "বিকেল (৫:০০)",
            "slot_en": "Afternoon (5:00 PM)",
            "items_bn": (
                "মুড়ি/চিড়া, ভাজা বাদাম বা ছোলা এবং পাকা কলা বা ডাবের পানি"
                if is_high_bp
                else "মুড়ি/চিড়া, ভাজা বাদাম বা ছোলা এবং ১টি পাকা কলা বা মৌসুমি ফল"
            ),
            "items_en": "Puffed/flattened rice with roasted peanuts or chickpeas & ripe banana",
        },
        {
            "slot": "রাত (৮:৩০)",
            "slot_en": "Dinner (8:30 PM)",
            "items_bn": (
                "হালকা ভাত বা রুটি, কম লবণে লাউ/পেঁপে দিয়ে মাছ বা ডাল ও কুসুম গরম দুধ"
                if is_high_bp
                else "ভাত বা রুটি, সবজি-ডাল, ডিম বা কলিজার তরকারি এবং ১ গ্লাস দুধ"
            ),
            "items_en": (
                "Light rice/roti, low-salt bottle gourd with fish or lentils & warm milk"
                if is_high_bp
                else "Rice/roti, mixed vegetables, lentils, egg/liver curry & 1 glass warm milk"
            ),
        },
    ]

    nutrition_svc = get_nutrition_service()
    bd_foods = nutrition_svc.get_bangladeshi_foods(high_bp=is_high_bp, anemia=is_low_hb, limit=8)
    healthy_recipes = nutrition_svc.get_recommended_recipes(high_bp=is_high_bp, anemia=is_low_hb, limit=4)

    meal_plan = {
        "focus_bn": focus_bn,
        "focus_en": focus_en,
        "is_low_hb": is_low_hb,
        "is_high_bp": is_high_bp,
        "meals": meals,
        "bangladeshi_local_foods": bd_foods,
        "recommended_recipes": healthy_recipes,
    }

    def _mock_fallback() -> str:
        lines = [focus_bn]
        for m in meals:
            lines.append(f"• {m['slot']}: {m['items_bn']}")
        return "\n".join(lines)

    reply_bn, llm_mode = await invoke_llm_with_fallback(
        system_prompt=(
            "You are a Bangladeshi maternal nutrition counselor. Summarize the 4-meal plan "
            "(সকাল-দুপুর-বিকেল-রাত) warmly in Bangla. Never prescribe medications or supplements."
        ),
        user_prompt=f"Vitals: BP {sys_bp}/{dia_bp}, Hb {hb}, Week {weeks}.\nPlan:\n{_mock_fallback()}",
        fallback_fn=_mock_fallback,
    )
    reply_en = focus_en + " " + "; ".join(f"{m['slot_en']}: {m['items_en']}" for m in meals)

    latency_ms = max(1, int((time.perf_counter() - started) * 1000))
    trace_list = list(state.get("agent_trace") or [])
    trace_list.append(
        {
            "agent_name": "Maternal Nutrition & Lifestyle Agent",
            "status": "healthy",
            "latency_ms": latency_ms,
            "summary": (
                f"Generated 4-slot Bangladeshi diet plan "
                f"(low_hb={is_low_hb}, high_bp={is_high_bp}, mode={llm_mode})."
            ),
        }
    )

    lang = state.get("language", "bn")
    return {
        "meal_plan": meal_plan,
        "citations": citations,
        "reply_bn": reply_bn,
        "reply_en": reply_en,
        "llm_mode": llm_mode,
        "messages": [AIMessage(content=reply_bn if lang == "bn" else reply_en)],
        "agent_trace": trace_list,
    }
