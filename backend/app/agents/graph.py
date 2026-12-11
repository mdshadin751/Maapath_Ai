"""Stateful 7-Agent LangGraph orchestrator compiled once during FastAPI lifespan."""

from __future__ import annotations

import uuid
from typing import Any, Dict, List, Optional

from langchain_core.messages import HumanMessage
from langgraph.checkpoint.memory import MemorySaver
from langgraph.graph import END, START, StateGraph

from app.agents.clinical_rag import clinical_rag_node
from app.agents.clinical_summarizer import clinical_summarizer_node
from app.agents.empathy_mental_health import empathy_mental_health_node
from app.agents.mother_context import mother_context_node
from app.agents.nutrition_lifestyle import nutrition_lifestyle_node
from app.agents.state import MaaPathAgentState
from app.agents.triage_guardrail import triage_guardrail_node
from app.agents.vision_ocr import vision_ocr_node
from app.core.config import settings
from app.db.database import AsyncSessionLocal
from app.db.models import AgentExecutionTrace, EmergencyAlert, HitlReviewQueue, Mother
from sqlalchemy import select


def _route_after_guardrail(state: MaaPathAgentState) -> str:
    """Short-circuit immediately to END when any of the 8 danger signs is detected."""
    if state.get("emergency_takeover"):
        return END
    return "mother_context"


def _route_after_context(state: MaaPathAgentState) -> str:
    """Route to the specialist agent determined by Mother Context & Memory Agent."""
    intent = str(state.get("intent") or "clinical_rag")
    if intent == "nutrition":
        return "nutrition_lifestyle"
    if intent == "empathy":
        return "empathy_mental_health"
    if intent == "ocr":
        return "vision_ocr"
    if intent == "summary":
        return "clinical_summarizer"
    return "clinical_rag"


def compile_maapath_graph():
    """Build and compile the 7-agent LangGraph StateGraph once with a MemorySaver checkpointer."""
    builder = StateGraph(MaaPathAgentState)

    builder.add_node("triage_guardrail", triage_guardrail_node)
    builder.add_node("mother_context", mother_context_node)
    builder.add_node("clinical_rag", clinical_rag_node)
    builder.add_node("nutrition_lifestyle", nutrition_lifestyle_node)
    builder.add_node("empathy_mental_health", empathy_mental_health_node)
    builder.add_node("vision_ocr", vision_ocr_node)
    builder.add_node("clinical_summarizer", clinical_summarizer_node)

    builder.add_edge(START, "triage_guardrail")
    builder.add_conditional_edges(
        "triage_guardrail",
        _route_after_guardrail,
        {
            END: END,
            "mother_context": "mother_context",
        },
    )
    builder.add_conditional_edges(
        "mother_context",
        _route_after_context,
        {
            "clinical_rag": "clinical_rag",
            "nutrition_lifestyle": "nutrition_lifestyle",
            "empathy_mental_health": "empathy_mental_health",
            "vision_ocr": "vision_ocr",
            "clinical_summarizer": "clinical_summarizer",
        },
    )

    builder.add_edge("clinical_rag", END)
    builder.add_edge("nutrition_lifestyle", END)
    builder.add_edge("empathy_mental_health", END)
    builder.add_edge("vision_ocr", END)
    builder.add_edge("clinical_summarizer", END)

    checkpointer = MemorySaver()
    return builder.compile(checkpointer=checkpointer)


async def persist_execution_telemetry(result_state: Dict[str, Any]) -> None:
    """Persist per-agent execution traces (and emergency/HITL records on RED) to the DB."""
    mother_id = str(result_state.get("mother_id") or "")
    trace_id = str(result_state.get("trace_id") or f"tr_{uuid.uuid4().hex[:8]}")
    thread_id = str(result_state.get("thread_id") or f"mother:{mother_id}:default")
    triage_level = str(result_state.get("triage_level") or "GREEN")
    intent = str(result_state.get("intent") or "clinical_rag")
    steps: List[Dict[str, Any]] = list(result_state.get("agent_trace") or [])
    if not mother_id or not steps:
        return

    try:
        async with AsyncSessionLocal() as session:
            mother_exists = await session.scalar(select(Mother.id).where(Mother.id == mother_id))
            if mother_exists is None:
                return

            for step in steps:
                session.add(
                    AgentExecutionTrace(
                        trace_id=trace_id,
                        thread_id=thread_id,
                        mother_id=mother_id,
                        agent_name=str(step.get("agent_name") or "Unknown Agent"),
                        status=str(step.get("status") or "healthy"),
                        latency_ms=int(step.get("latency_ms") or 0),
                        triage_level=triage_level,
                        intent=intent,
                        summary=str(step.get("summary") or ""),
                        steps_json=steps,
                    )
                )

            if result_state.get("emergency_takeover"):
                signs = result_state.get("detected_danger_signs") or []
                trigger_str = ", ".join(str(s) for s in signs) or "danger_sign"
                session.add(
                    EmergencyAlert(
                        mother_id=mother_id,
                        trigger_sign=trigger_str,
                        location="সাভার, ঢাকা",
                        sms_sent_to_husband=True,
                        ambulance_dispatched=False,
                    )
                )
                session.add(
                    HitlReviewQueue(
                        mother_id=mother_id,
                        trace_id=trace_id,
                        agent_name="Triage & Red-Flag Guardrail Agent",
                        ai_summary=str(result_state.get("reply_bn") or trigger_str),
                        triage_level="RED",
                        risk_score=0.92,
                        status="pending",
                    )
                )

            await session.commit()
    except Exception:
        # Telemetry persistence must never block emergency or clinical chat responses
        pass


def build_initial_graph_input(
    *,
    mother_id: str,
    session_id: str,
    message: str,
    language: str = "bn",
    input_mode: str = "text",
    requested_task: str = "chat",
    selected_danger_signs: Optional[List[str]] = None,
    image_base64: Optional[str] = None,
    image_filename: Optional[str] = None,
) -> tuple[Dict[str, Any], Dict[str, Any]]:
    """Prepare LangGraph input state and composite thread_id + recursion_limit config."""
    thread_id = f"mother:{mother_id}:{session_id}"
    trace_id = f"tr_lg_{uuid.uuid4().hex[:8]}"

    state_input: Dict[str, Any] = {
        "messages": [HumanMessage(content=message)],
        "mother_id": mother_id,
        "session_id": session_id,
        "thread_id": thread_id,
        "trace_id": trace_id,
        "language": language,
        "input_mode": input_mode,
        "requested_task": requested_task,
        "user_query": message,
        "selected_danger_signs": list(selected_danger_signs or []),
        "image_base64": image_base64,
        "image_filename": image_filename,
        "intent": "",
        "triage_level": "GREEN",
        "detected_danger_signs": [],
        "show_breathing_widget": False,
        "emergency_takeover": False,
        "alert_payload": None,
        "meal_plan": None,
        "ocr_result": None,
        "clinical_summary": None,
        "citations": [],
        "reply_bn": "",
        "reply_en": "",
        "agent_trace": [],
    }

    config: Dict[str, Any] = {
        "configurable": {"thread_id": thread_id},
        "recursion_limit": settings.LANGGRAPH_RECURSION_LIMIT,
    }
    return state_input, config
