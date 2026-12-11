"""Multi-agent /api/chat (SSE streaming + JSON) and /api/tts (edge-tts Bangla audio) router."""

from __future__ import annotations

import asyncio
import json
from typing import Any, AsyncGenerator, Dict

import edge_tts
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import JSONResponse, StreamingResponse
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession
from sse_starlette.sse import EventSourceResponse

from app.agents.graph import build_initial_graph_input, persist_execution_telemetry
from app.core.config import settings
from app.db.database import get_db
from app.db.models import AgentExecutionTrace
from app.schemas.chat import ChatRequest, ChatResponse, TtsRequest

router = APIRouter(prefix="/api", tags=["AI Chat & Voice TTS"])


def _normalize_task(requested_task: str) -> str:
    if requested_task in ("sbar", "chw_brief", "summary"):
        return "summary"
    return requested_task


def _format_chat_response(state: Dict[str, Any]) -> ChatResponse:
    alert_payload = state.get("alert_payload")
    sms_preview = (
        alert_payload.get("caregiver_sms_preview")
        if isinstance(alert_payload, dict)
        else None
    )
    emergency = bool(state.get("emergency_takeover"))
    return ChatResponse(
        trace_id=str(state.get("trace_id") or ""),
        thread_id=str(state.get("thread_id") or ""),
        mother_id=str(state.get("mother_id") or ""),
        intent=str(state.get("intent") or ("emergency" if emergency else "clinical_rag")),
        triage_level=str(state.get("triage_level") or "GREEN"),
        emergency_takeover=emergency,
        is_emergency_override=emergency,
        detected_danger_signs=list(state.get("detected_danger_signs") or []),
        show_breathing_widget=bool(state.get("show_breathing_widget")),
        reply_bn=str(state.get("reply_bn") or ""),
        reply_en=str(state.get("reply_en") or ""),
        citations=list(state.get("citations") or []),
        alert_payload=alert_payload,
        caregiver_sms_preview=sms_preview,
        meal_plan=state.get("meal_plan"),
        ocr_result=state.get("ocr_result"),
        clinical_summary=state.get("clinical_summary"),
        llm_mode=str(state.get("llm_mode") or "mock"),
        agent_trace=list(state.get("agent_trace") or []),
    )


@router.post("/chat")
async def chat_endpoint(payload: ChatRequest, request: Request):
    """Run the compiled 7-Agent LangGraph pipeline with SSE streaming or JSON response."""
    graph = getattr(request.app.state, "maapath_graph", None)
    if graph is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="LangGraph orchestrator is not initialized.",
        )

    state_input, config = build_initial_graph_input(
        mother_id=payload.mother_id,
        session_id=payload.session_id,
        message=payload.message,
        language=payload.language,
        input_mode=payload.input_mode,
        requested_task=_normalize_task(payload.requested_task),
        selected_danger_signs=payload.selected_danger_signs,
        image_base64=payload.image_base64,
        image_filename=payload.image_filename,
    )

    if not payload.stream:
        final_state = await graph.ainvoke(state_input, config=config)
        await persist_execution_telemetry(final_state)
        return JSONResponse(content=_format_chat_response(final_state).model_dump())

    async def event_stream() -> AsyncGenerator[Dict[str, str], None]:
        merged_state: Dict[str, Any] = dict(state_input)

        async for chunk in graph.astream(state_input, config=config, stream_mode="updates"):
            for node_name, node_update in chunk.items():
                if isinstance(node_update, dict):
                    merged_state.update(node_update)
                    traces = node_update.get("agent_trace") or []
                    latest_step = traces[-1] if traces else {"agent_name": node_name}
                    yield {
                        "event": "trace",
                        "data": json.dumps(
                            {
                                "node": node_name,
                                "step": latest_step,
                            },
                            ensure_ascii=False,
                        ),
                    }

        await persist_execution_telemetry(merged_state)
        response_obj = _format_chat_response(merged_state)

        reply_text = (
            response_obj.reply_bn
            if payload.language == "bn"
            else response_obj.reply_en
        )
        words = reply_text.split(" ")
        for idx in range(0, len(words), 4):
            piece = " ".join(words[idx : idx + 4])
            if idx + 4 < len(words):
                piece += " "
            yield {
                "event": "token",
                "data": json.dumps({"text": piece}, ensure_ascii=False),
            }
            await asyncio.sleep(0.005)

        yield {
            "event": "metadata",
            "data": response_obj.model_dump_json(),
        }
        yield {
            "event": "done",
            "data": json.dumps({"trace_id": response_obj.trace_id}),
        }

    return EventSourceResponse(event_stream())


@router.post("/tts")
async def synthesize_bangla_tts(payload: TtsRequest) -> StreamingResponse:
    """Synthesize Bangla speech MP3 audio using edge-tts (bn-BD-NabanitaNeural)."""
    voice = payload.voice or settings.TTS_VOICE
    audio_buffer = bytearray()
    last_exc: Exception | None = None

    for attempt in range(2):
        audio_buffer.clear()
        try:
            communicate = edge_tts.Communicate(
                text=payload.text.strip(),
                voice=voice,
                rate=payload.rate,
            )
            async for chunk in communicate.stream():
                if chunk.get("type") == "audio":
                    audio_buffer.extend(chunk["data"])
            if audio_buffer:
                break
        except Exception as exc:
            last_exc = exc
        if attempt == 0:
            await asyncio.sleep(0.15)

    if not audio_buffer:
        detail = (
            f"Bangla TTS synthesis failed: {last_exc}"
            if last_exc
            else "TTS engine returned empty audio stream."
        )
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=detail,
        )

    async def iter_bytes() -> AsyncGenerator[bytes, None]:
        yield bytes(audio_buffer)

    return StreamingResponse(
        iter_bytes(),
        media_type="audio/mpeg",
        headers={
            "Content-Disposition": 'inline; filename="maapath_reply.mp3"',
            "X-TTS-Voice": voice,
        },
    )


@router.get("/ai-ops/traces")
async def list_recent_agent_traces(
    limit: int = 30,
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Return recent persisted agent execution traces for the Admin AI Ops inspector."""
    rows = (
        await db.scalars(
            select(AgentExecutionTrace)
            .order_by(desc(AgentExecutionTrace.created_at), desc(AgentExecutionTrace.id))
            .limit(max(1, min(100, limit)))
        )
    ).all()

    return {
        "count": len(rows),
        "execution_traces": [
            {
                "id": r.id,
                "trace_id": r.trace_id,
                "thread_id": r.thread_id,
                "mother_id": r.mother_id,
                "agent": r.agent_name,
                "status": r.status,
                "latency_ms": r.latency_ms,
                "triage_level": r.triage_level,
                "intent": r.intent,
                "summary": r.summary,
                "steps": r.steps_json,
                "timestamp": r.created_at.isoformat(),
            }
            for r in rows
        ],
    }
