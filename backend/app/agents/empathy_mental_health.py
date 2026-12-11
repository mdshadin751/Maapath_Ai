"""Agent 5: Empathy & Mental Health Agent (triggers 4-4-6 breathing widget + Bangla support)."""

import time
from typing import Any, Dict

from langchain_core.messages import AIMessage

from app.agents.llm_provider import invoke_llm_with_fallback
from app.agents.state import MaaPathAgentState
from app.services.rag_service import get_rag_service


async def empathy_mental_health_node(state: MaaPathAgentState) -> Dict[str, Any]:
    """Detect emotional distress and provide supportive Bangla guidance with 4-4-6 breathing."""
    started = time.perf_counter()
    query = str(state.get("user_query") or "")
    ctx = state.get("mother_context") or {}
    moods = ctx.get("mood_history_7d") or []

    rag_res = get_rag_service().retrieve("antenatal emotional support anxiety breathing", top_k=2)
    citations = rag_res.get("citations", [])

    def _mock_fallback() -> str:
        name = str(ctx.get("name") or "আপা").split()[0]
        return (
            f"{name} আপা, আপনার মনের কথা ভাগ করে নেওয়ার জন্য ধন্যবাদ। গর্ভাবস্থায় শরীরের পরিবর্তনের সাথে "
            "ভয়, মন খারাপ বা দুশ্চিন্তা আসা খুবই স্বাভাবিক—আপনি একা নন। নিচের ৪-৪-৬ শান্ত শ্বাস-প্রশ্বাস "
            f"ব্যায়ামটি ১ মিনিট করে দেখুন এবং আপনার স্বামী ({ctx.get('husband_name', 'অভিভাবক')})-এর সাথে খোলামেলা কথা বলুন।"
        )

    reply_bn, llm_mode = await invoke_llm_with_fallback(
        system_prompt=(
            "You are a warm, empathetic Bangladeshi maternal mental health companion. "
            "Acknowledge feelings gently in Bangla, suggest trying the 4-4-6 calming breathing exercise, "
            "encourage talking to husband/family, and NEVER prescribe medication."
        ),
        user_prompt=(
            f"Mother: {ctx.get('name', 'মা')}, Week {ctx.get('gestational_week', 24)}, "
            f"Recent 7-day moods: {moods}.\nMessage: {query}"
        ),
        fallback_fn=_mock_fallback,
    )
    reply_en = (
        "Thank you for sharing how you feel. Feeling anxious or overwhelmed during pregnancy is natural—"
        "you are not alone. Try the 4-4-6 calming breathing exercise and talk openly with your husband or loved one."
    )

    latency_ms = max(1, int((time.perf_counter() - started) * 1000))
    trace_list = list(state.get("agent_trace") or [])
    trace_list.append(
        {
            "agent_name": "Empathy & Mental Health Agent",
            "status": "healthy",
            "latency_ms": latency_ms,
            "summary": f"Activated 4-4-6 breathing widget and supportive Bangla counseling (mode={llm_mode}).",
        }
    )

    lang = state.get("language", "bn")
    return {
        "show_breathing_widget": True,
        "citations": citations,
        "reply_bn": reply_bn,
        "reply_en": reply_en,
        "llm_mode": llm_mode,
        "messages": [AIMessage(content=reply_bn if lang == "bn" else reply_en)],
        "agent_trace": trace_list,
    }
