"""Records, Prescription OCR, and ANC/EPI Schedule router (/api/records)."""

from __future__ import annotations

import base64
from datetime import date
from typing import Any, Dict, Optional

from fastapi import APIRouter, Body, Depends, File, Form, HTTPException, Query, Request, UploadFile, status
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.graph import build_initial_graph_input, persist_execution_telemetry
from app.agents.vision_ocr import vision_ocr_node
from app.db.database import get_db
from app.db.models import AncEpiSchedule, HealthRecord, Mother, VitalsLog
from app.schemas.records import OcrResponse, ScheduleCompletionRequest, ScheduleOut
from app.services.pregnancy import compute_triage_level

router = APIRouter(prefix="/api/records", tags=["Records & OCR"])

_DEFAULT_MOTHER_ID = "MP-BD-2026-0412"


async def _get_mother_or_404(db: AsyncSession, mother_id: str) -> Mother:
    mother = await db.scalar(select(Mother).where(Mother.id == mother_id))
    if mother is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Mother profile '{mother_id}' not found.",
        )
    return mother


@router.post("/ocr", response_model=OcrResponse)
async def parse_and_save_prescription_ocr(
    request: Request,
    mother_id: str = Form(default=_DEFAULT_MOTHER_ID),
    demo: bool = Form(default=False),
    file: Optional[UploadFile] = File(default=None),
    db: AsyncSession = Depends(get_db),
) -> OcrResponse:
    """Accept prescription image upload (or demo=true), run Vision OCR Agent, and save to DB."""
    image_b64: Optional[str] = None
    image_url: Optional[str] = None

    content_type = request.headers.get("content-type", "")
    if "application/json" in content_type:
        body = await request.json()
        mother_id = str(body.get("mother_id") or mother_id)
        demo = bool(body.get("demo", demo))
        image_b64 = body.get("image_base64")
        image_url = body.get("prescription_image_url")
    elif file is not None:
        raw_bytes = await file.read()
        if raw_bytes:
            image_b64 = base64.b64encode(raw_bytes).decode("ascii")
        image_url = f"uploaded://{file.filename or 'prescription.jpg'}"
    elif demo:
        image_url = "demo://rx_sample_1"

    if not demo and not image_b64:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide a prescription image file/base64 or set demo=true.",
        )

    mother = await _get_mother_or_404(db, mother_id)
    graph = getattr(request.app.state, "maapath_graph", None)

    if graph is not None:
        state_input, config = build_initial_graph_input(
            mother_id=mother.id,
            session_id="ocr_upload",
            message="প্রেসক্রিপশন ও রিপোর্ট OCR পার্স করুন",
            language="bn",
            input_mode="ocr",
            requested_task="ocr",
            image_base64=image_b64,
            image_filename=file.filename if file else "demo_rx.jpg",
        )
        result_state = await graph.ainvoke(state_input, config=config)
        await persist_execution_telemetry(result_state)
    else:
        result_state = await vision_ocr_node(
            {
                "mother_id": mother.id,
                "image_base64": image_b64,
                "mother_context": {"systolic_bp": 120, "diastolic_bp": 78, "hemoglobin": 11.4},
                "agent_trace": [],
            }
        )

    parsed: Dict[str, Any] = dict(result_state.get("ocr_result") or {})
    bangla_summary = str(
        parsed.get("bangla_summary")
        or result_state.get("reply_bn")
        or "রিপোর্টটি সফলভাবে সংরক্ষণ করা হয়েছে।"
    )

    next_visit_parsed: Optional[date] = None
    raw_next = parsed.get("next_visit_date")
    if isinstance(raw_next, str) and raw_next:
        try:
            next_visit_parsed = date.fromisoformat(raw_next[:10])
        except ValueError:
            next_visit_parsed = None

    sys_bp = int(parsed.get("systolic_bp") or 120)
    dia_bp = int(parsed.get("diastolic_bp") or 78)
    hb = float(parsed["hemoglobin_g_dl"]) if parsed.get("hemoglobin_g_dl") is not None else None
    sugar = float(parsed["blood_sugar_mmol"]) if parsed.get("blood_sugar_mmol") is not None else None
    risk_level = compute_triage_level(
        systolic_bp=sys_bp,
        diastolic_bp=dia_bp,
        hemoglobin=hb,
    )

    record = HealthRecord(
        mother_id=mother.id,
        prescription_image_url=image_url,
        extracted_json=parsed,
        bangla_summary=bangla_summary,
        next_visit_date=next_visit_parsed,
    )
    db.add(record)
    db.add(
        VitalsLog(
            mother_id=mother.id,
            systolic_bp=sys_bp,
            diastolic_bp=dia_bp,
            hemoglobin=hb,
            blood_sugar=sugar,
            risk_level=risk_level,
        )
    )
    await db.commit()
    await db.refresh(record)

    return OcrResponse(
        record_id=record.id,
        mother_id=mother.id,
        prescription_image_url=record.prescription_image_url,
        extracted_json=parsed,
        bangla_summary=bangla_summary,
        next_visit_date=record.next_visit_date,
        risk_level=risk_level,
        created_at=record.created_at,
    )


@router.get("/history")
async def list_health_records(
    mother_id: str = Query(default=_DEFAULT_MOTHER_ID),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Return saved OCR prescription and lab report history for a mother."""
    await _get_mother_or_404(db, mother_id)
    rows = (
        await db.scalars(
            select(HealthRecord)
            .where(HealthRecord.mother_id == mother_id)
            .order_by(desc(HealthRecord.created_at), desc(HealthRecord.id))
        )
    ).all()
    return {
        "mother_id": mother_id,
        "records": [
            {
                "record_id": r.id,
                "prescription_image_url": r.prescription_image_url,
                "extracted_json": r.extracted_json,
                "bangla_summary": r.bangla_summary,
                "next_visit_date": r.next_visit_date.isoformat() if r.next_visit_date else None,
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ],
    }


@router.get("/schedules")
async def get_mother_schedules(
    mother_id: str = Query(default=_DEFAULT_MOTHER_ID),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Retrieve maternal ANC checkup and newborn EPI immunization schedules."""
    await _get_mother_or_404(db, mother_id)
    rows = (
        await db.scalars(
            select(AncEpiSchedule)
            .where(AncEpiSchedule.mother_id == mother_id)
            .order_by(AncEpiSchedule.due_date.asc(), AncEpiSchedule.id.asc())
        )
    ).all()

    anc = [ScheduleOut.model_validate(r).model_dump() for r in rows if r.type == "ANC"]
    epi = [ScheduleOut.model_validate(r).model_dump() for r in rows if r.type == "EPI"]
    return {
        "mother_id": mother_id,
        "anc_schedules": anc,
        "epi_schedules": epi,
    }


@router.patch("/schedules/{schedule_id}/complete", response_model=ScheduleOut)
async def complete_schedule_item(
    schedule_id: int,
    payload: Optional[ScheduleCompletionRequest] = Body(default=None),
    db: AsyncSession = Depends(get_db),
) -> ScheduleOut:
    """Mark an ANC checkup or EPI vaccination schedule item completed (or toggle)."""
    item = await db.scalar(select(AncEpiSchedule).where(AncEpiSchedule.id == schedule_id))
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Schedule item {schedule_id} not found.",
        )

    item.completed = True if payload is None or payload.completed is None else bool(payload.completed)
    await db.commit()
    await db.refresh(item)
    return ScheduleOut.model_validate(item)
