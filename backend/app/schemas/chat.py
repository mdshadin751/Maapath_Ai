"""Pydantic schemas for /api/chat (SSE & JSON) and /api/tts endpoints."""

from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    """Input payload for the 7-Agent LangGraph /api/chat endpoint."""

    mother_id: str = Field(default="MP-BD-2026-0412", examples=["MP-BD-2026-0412"])
    session_id: str = Field(default="default", examples=["sess_001"])
    message: str = Field(default="", examples=["হিমোগ্লোবিন কম হলে কী খাব?"])
    language: Literal["bn", "en"] = "bn"
    input_mode: Literal["text", "voice", "ocr", "summary"] = "text"
    requested_task: Literal["chat", "nutrition", "ocr", "sbar", "summary", "chw_brief"] = "chat"
    selected_danger_signs: List[str] = Field(default_factory=list)
    image_base64: Optional[str] = None
    image_filename: Optional[str] = None
    stream: bool = True


class ChatResponse(BaseModel):
    """Structured response returned in non-streaming mode or final SSE metadata event."""

    trace_id: str
    thread_id: str
    mother_id: str
    intent: str
    triage_level: str
    emergency_takeover: bool
    is_emergency_override: bool
    detected_danger_signs: List[str]
    show_breathing_widget: bool = False
    reply_bn: str
    reply_en: str
    citations: List[Dict[str, Any]] = Field(default_factory=list)
    alert_payload: Optional[Dict[str, Any]] = None
    caregiver_sms_preview: Optional[Dict[str, Any]] = None
    meal_plan: Optional[Dict[str, Any]] = None
    ocr_result: Optional[Dict[str, Any]] = None
    clinical_summary: Optional[Dict[str, Any]] = None
    llm_mode: str = "mock"
    agent_trace: List[Dict[str, Any]] = Field(default_factory=list)


class TtsRequest(BaseModel):
    """Request payload for Bangla audio synthesis via edge-tts."""

    text: str = Field(..., min_length=1, max_length=2500)
    voice: Optional[str] = None
    rate: str = "+0%"
