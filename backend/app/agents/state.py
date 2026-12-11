"""Shared LangGraph MessagesState definition for the 7-Agent MaaPath AI pipeline."""

from typing import Any, Dict, List, Optional

from langgraph.graph import MessagesState


class MaaPathAgentState(MessagesState, total=False):
    """Stateful multi-agent graph state using LangGraph's add_messages reducer."""

    # Request & Thread Identity
    mother_id: str
    session_id: str
    thread_id: str
    trace_id: str
    language: str
    input_mode: str
    requested_task: str
    user_query: str
    selected_danger_signs: List[str]
    image_base64: Optional[str]
    image_filename: Optional[str]

    # Agent 1: Triage & Red-Flag Guardrail
    triage_level: str
    detected_danger_signs: List[str]
    emergency_takeover: bool
    alert_payload: Optional[Dict[str, Any]]

    # Agent 2: Mother Context & Memory
    mother_context: Dict[str, Any]
    intent: str

    # Agent 3: Clinical RAG
    citations: List[Dict[str, Any]]

    # Agent 4: Nutrition & Lifestyle
    meal_plan: Optional[Dict[str, Any]]

    # Agent 5: Empathy & Mental Health
    show_breathing_widget: bool

    # Agent 6: Vision & Prescription OCR
    ocr_result: Optional[Dict[str, Any]]

    # Agent 7: Clinical Summarizer & Risk
    clinical_summary: Optional[Dict[str, Any]]

    # Final Bilingual Output & Observability
    reply_bn: str
    reply_en: str
    llm_mode: str
    agent_trace: List[Dict[str, Any]]
