"""Mother Dashboard & daily tracking router (/api/mother)."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.agents.graph import build_initial_graph_input, persist_execution_telemetry
from app.agents.nutrition_lifestyle import nutrition_lifestyle_node
from app.agents.triage_guardrail import triage_guardrail_node
from app.core.security import bearer_scheme, decode_access_token
from app.db.database import get_db
from app.db.models import (
    AncEpiSchedule,
    BirthPreparedness,
    EmergencyAlert,
    HitlReviewQueue,
    Mother,
    TrackerLog,
    VitalsLog,
)
from app.schemas.mother import (
    DangerCheckRequest,
    DietPlanRequest,
    KickUpdateRequest,
    MoodLogRequest,
    NewbornModeRequest,
    SmartCardRequest,
    WaterUpdateRequest,
)
from app.services.pregnancy import build_pregnancy_growth_copy

router = APIRouter(prefix="/api/mother", tags=["Mother Dashboard"])

_DEFAULT_MOTHER_ID = "MP-BD-2026-0412"


def _resolve_mother_id(
    mother_id: Optional[str],
    credentials=Depends(bearer_scheme),
) -> str:
    if mother_id:
        return mother_id
    if credentials and credentials.credentials:
        claims = decode_access_token(credentials.credentials)
        if claims.get("mother_id"):
            return str(claims["mother_id"])
    return _DEFAULT_MOTHER_ID


async def _get_mother_or_404(db: AsyncSession, mother_id: str) -> Mother:
    mother = await db.scalar(select(Mother).where(Mother.id == mother_id))
    if mother is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Mother profile '{mother_id}' not found.",
        )
    return mother


async def _get_or_create_today_tracker(db: AsyncSession, mother_id: str) -> TrackerLog:
    today = date.today()
    tracker = await db.scalar(
        select(TrackerLog).where(
            TrackerLog.mother_id == mother_id,
            TrackerLog.date == today,
        )
    )
    if tracker is None:
        tracker = TrackerLog(
            mother_id=mother_id,
            water_glasses=0,
            kick_count=0,
            mood=None,
            mood_note=None,
            date=today,
        )
        db.add(tracker)
        await db.flush()
    return tracker


async def _fetch_mood_history_7d(db: AsyncSession, mother_id: str) -> List[Dict[str, Any]]:
    since = date.today() - timedelta(days=6)
    rows = (
        await db.scalars(
            select(TrackerLog)
            .where(
                TrackerLog.mother_id == mother_id,
                TrackerLog.date >= since,
                TrackerLog.mood.is_not(None),
            )
            .order_by(TrackerLog.date.asc())
        )
    ).all()
    return [
        {
            "date": r.date.isoformat(),
            "mood": r.mood,
            "mood_note": r.mood_note,
        }
        for r in rows
    ]


@router.get("/dashboard")
async def get_mother_dashboard(
    mother_id: Optional[str] = Query(default=None),
    resolved_id: str = Depends(_resolve_mother_id),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Return mother profile, 40-week progress dial data, latest vitals, next checkup, water & newborn_mode."""
    target_id = mother_id or resolved_id
    mother = await _get_mother_or_404(db, target_id)

    latest_vitals = await db.scalar(
        select(VitalsLog)
        .where(VitalsLog.mother_id == target_id)
        .order_by(desc(VitalsLog.recorded_at), desc(VitalsLog.id))
        .limit(1)
    )

    preferred_type = "EPI" if mother.newborn_mode else "ANC"
    next_schedule = await db.scalar(
        select(AncEpiSchedule)
        .where(
            AncEpiSchedule.mother_id == target_id,
            AncEpiSchedule.type == preferred_type,
            AncEpiSchedule.completed.is_(False),
        )
        .order_by(AncEpiSchedule.due_date.asc())
        .limit(1)
    )
    if next_schedule is None:
        next_schedule = await db.scalar(
            select(AncEpiSchedule)
            .where(
                AncEpiSchedule.mother_id == target_id,
                AncEpiSchedule.completed.is_(False),
            )
            .order_by(AncEpiSchedule.due_date.asc())
            .limit(1)
        )

    today_tracker = await db.scalar(
        select(TrackerLog).where(
            TrackerLog.mother_id == target_id,
            TrackerLog.date == date.today(),
        )
    )

    growth_data = build_pregnancy_growth_copy(mother.gestational_week)
    growth_data["edd_date"] = mother.edd_date.isoformat() if mother.edd_date else None

    return {
        "mother": {
            "id": mother.id,
            "name": mother.name,
            "age": mother.age,
            "phone": mother.phone,
            "blood_group": mother.blood_group,
            "area": mother.area,
            "husband_name": mother.husband_name,
            "husband_phone": mother.husband_phone,
            "sms_alerts_enabled": mother.sms_alerts_enabled,
            "triage_level": latest_vitals.risk_level if latest_vitals else "GREEN",
        },
        "pregnancy": growth_data,
        "latest_vitals": (
            {
                "bp": f"{latest_vitals.systolic_bp}/{latest_vitals.diastolic_bp}",
                "systolic_bp": latest_vitals.systolic_bp,
                "diastolic_bp": latest_vitals.diastolic_bp,
                "hemoglobin": latest_vitals.hemoglobin,
                "blood_sugar": latest_vitals.blood_sugar,
                "risk_level": latest_vitals.risk_level,
                "recorded_at": latest_vitals.recorded_at.isoformat(),
            }
            if latest_vitals
            else None
        ),
        "next_checkup": (
            {
                "id": next_schedule.id,
                "type": next_schedule.type,
                "title": next_schedule.title,
                "due_date": next_schedule.due_date.isoformat(),
                "completed": next_schedule.completed,
            }
            if next_schedule
            else None
        ),
        "today_water_glasses": today_tracker.water_glasses if today_tracker else 0,
        "today_kick_count": today_tracker.kick_count if today_tracker else 0,
        "newborn_mode": mother.newborn_mode,
    }


@router.post("/water")
async def update_water_intake(
    payload: WaterUpdateRequest,
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Increment, decrement, or set today's water glass count."""
    await _get_mother_or_404(db, payload.mother_id)
    tracker = await _get_or_create_today_tracker(db, payload.mother_id)

    if payload.action == "set" and payload.water_glasses is not None:
        tracker.water_glasses = max(0, min(20, payload.water_glasses))
    elif payload.action == "decrement":
        tracker.water_glasses = max(0, tracker.water_glasses - 1)
    else:
        tracker.water_glasses = min(20, tracker.water_glasses + 1)

    await db.commit()
    await db.refresh(tracker)
    return {
        "mother_id": payload.mother_id,
        "date": tracker.date.isoformat(),
        "water_glasses": tracker.water_glasses,
    }


@router.post("/kicks")
async def update_kick_counter(
    payload: KickUpdateRequest,
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Increment or reset today's fetal kick count."""
    await _get_mother_or_404(db, payload.mother_id)
    tracker = await _get_or_create_today_tracker(db, payload.mother_id)

    if payload.action == "reset":
        tracker.kick_count = 0
    else:
        tracker.kick_count += 1

    await db.commit()
    await db.refresh(tracker)
    return {
        "mother_id": payload.mother_id,
        "date": tracker.date.isoformat(),
        "kick_count": tracker.kick_count,
    }


@router.post("/mood")
async def log_mother_mood(
    payload: MoodLogRequest,
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Record today's maternal mood check-in and return 7-day mood history."""
    await _get_mother_or_404(db, payload.mother_id)
    tracker = await _get_or_create_today_tracker(db, payload.mother_id)
    tracker.mood = payload.mood.strip()
    tracker.mood_note = payload.mood_note.strip() if payload.mood_note else None

    await db.commit()
    history = await _fetch_mood_history_7d(db, payload.mother_id)
    return {
        "mother_id": payload.mother_id,
        "date": tracker.date.isoformat(),
        "mood": tracker.mood,
        "mood_note": tracker.mood_note,
        "history_7d": history,
    }


@router.get("/mood")
async def get_mother_mood_history(
    mother_id: str = Query(default=_DEFAULT_MOTHER_ID),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Return 7-day maternal mood history."""
    await _get_mother_or_404(db, mother_id)
    history = await _fetch_mood_history_7d(db, mother_id)
    return {
        "mother_id": mother_id,
        "history_7d": history,
    }


@router.post("/danger-check")
async def evaluate_danger_signs(
    payload: DangerCheckRequest,
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Evaluate the 8 maternal danger signs; if any is Yes/True, trigger emergency response."""
    mother = await _get_mother_or_404(db, payload.mother_id)
    yes_signs = [sign_id for sign_id, flag in payload.answers.items() if flag]
    for sign_id in payload.selected_signs:
        if sign_id not in yes_signs:
            yes_signs.append(sign_id)

    if not yes_signs:
        return {
            "mother_id": mother.id,
            "emergency_takeover": False,
            "triage_level": "GREEN",
            "detected_danger_signs": [],
            "reply_bn": "আলহামদুলিল্লাহ, এই মুহূর্তে কোনো বিপদচিহ্ন পাওয়া যায়নি। নিয়মিত পুষ্টিকর খাবার, পানি ও সময়মতো চেকআপ চালিয়ে যান।",
            "reply_en": "No danger signs detected right now. Continue nutritious meals, hydration, and regular ANC checkups.",
        }

    guardrail_result = await triage_guardrail_node(
        {
            "mother_id": mother.id,
            "language": payload.language,
            "user_query": "",
            "selected_danger_signs": yes_signs,
            "agent_trace": [],
        }
    )

    alert = EmergencyAlert(
        mother_id=mother.id,
        trigger_sign=", ".join(guardrail_result.get("detected_danger_signs") or yes_signs),
        location=mother.area,
        sms_sent_to_husband=mother.sms_alerts_enabled,
        ambulance_dispatched=False,
    )
    db.add(alert)
    db.add(
        HitlReviewQueue(
            mother_id=mother.id,
            trace_id=f"tr_dc_{int(datetime.now(timezone.utc).timestamp())}",
            agent_name="Triage & Red-Flag Guardrail Agent",
            ai_summary=str(guardrail_result.get("reply_bn") or ""),
            triage_level="RED",
            risk_score=0.95,
            status="pending",
        )
    )
    await db.commit()
    await db.refresh(alert)

    return {
        "mother_id": mother.id,
        "alert_id": alert.id,
        "emergency_takeover": True,
        "triage_level": "RED",
        "detected_danger_signs": guardrail_result.get("detected_danger_signs", yes_signs),
        "alert_payload": guardrail_result.get("alert_payload"),
        "reply_bn": guardrail_result.get("reply_bn"),
        "reply_en": guardrail_result.get("reply_en"),
        "citations": guardrail_result.get("citations", []),
    }


def _build_smart_card_qr(mother: Mother) -> str:
    return f"MAAPATH|CARD|{mother.id}|{mother.blood_group}|{mother.husband_phone}"


@router.get("/smart-card")
async def get_smart_card(
    mother_id: str = Query(default=_DEFAULT_MOTHER_ID),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Return Smart Health Card QR payload + saved local driver and 2 standby blood donors."""
    mother = await _get_mother_or_404(db, mother_id)
    prep = await db.scalar(
        select(BirthPreparedness).where(BirthPreparedness.mother_id == mother_id)
    )
    donors = (
        prep.donors
        if prep and prep.donors
        else [
            {"name": "", "blood_group": mother.blood_group, "phone": ""},
            {"name": "", "blood_group": mother.blood_group, "phone": ""},
        ]
    )
    return {
        "mother_id": mother.id,
        "name": mother.name,
        "blood_group": mother.blood_group,
        "gestational_week": mother.gestational_week,
        "husband_name": mother.husband_name,
        "husband_phone": mother.husband_phone,
        "qr_payload": _build_smart_card_qr(mother),
        "driver_name": prep.driver_name if prep else "",
        "vehicle_type": prep.vehicle_type if prep else "সিএনজি / গাড়ি",
        "driver_phone": prep.driver_phone if prep else "",
        "donors": donors,
    }


@router.post("/smart-card")
async def save_smart_card(
    payload: SmartCardRequest,
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Save or update local driver and up to 2 standby blood donors on the Smart Health Card."""
    mother = await _get_mother_or_404(db, payload.mother_id)
    prep = await db.scalar(
        select(BirthPreparedness).where(BirthPreparedness.mother_id == payload.mother_id)
    )
    donor_dicts = [d.model_dump() for d in payload.donors[:2]]
    while len(donor_dicts) < 2:
        donor_dicts.append({"name": "", "blood_group": mother.blood_group, "phone": ""})

    if prep is None:
        prep = BirthPreparedness(
            mother_id=mother.id,
            driver_name=payload.driver_name.strip(),
            vehicle_type=payload.vehicle_type.strip(),
            driver_phone=payload.driver_phone.strip(),
            donors=donor_dicts,
        )
        db.add(prep)
    else:
        prep.driver_name = payload.driver_name.strip()
        prep.vehicle_type = payload.vehicle_type.strip()
        prep.driver_phone = payload.driver_phone.strip()
        prep.donors = donor_dicts
        prep.updated_at = datetime.now(timezone.utc)

    await db.commit()
    await db.refresh(prep)
    return {
        "saved": True,
        "mother_id": mother.id,
        "qr_payload": _build_smart_card_qr(mother),
        "driver_name": prep.driver_name,
        "vehicle_type": prep.vehicle_type,
        "driver_phone": prep.driver_phone,
        "donors": prep.donors,
    }


@router.post("/diet-plan")
async def generate_diet_plan(
    payload: DietPlanRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Call the LangGraph Nutrition Agent using the mother's latest BP & Hemoglobin."""
    mother = await _get_mother_or_404(db, payload.mother_id)
    graph = getattr(request.app.state, "maapath_graph", None)

    if graph is not None:
        state_input, config = build_initial_graph_input(
            mother_id=mother.id,
            session_id="diet_planner",
            message="আজকে আমার BP ও হিমোগ্লোবিন অনুযায়ী খাবারের তালিকা দাও",
            language=payload.language,
            requested_task="nutrition",
        )
        result_state = await graph.ainvoke(state_input, config=config)
        await persist_execution_telemetry(result_state)
    else:
        latest_vitals = await db.scalar(
            select(VitalsLog)
            .where(VitalsLog.mother_id == mother.id)
            .order_by(desc(VitalsLog.recorded_at))
            .limit(1)
        )
        result_state = await nutrition_lifestyle_node(
            {
                "language": payload.language,
                "mother_context": {
                    "gestational_week": mother.gestational_week,
                    "systolic_bp": latest_vitals.systolic_bp if latest_vitals else 118,
                    "diastolic_bp": latest_vitals.diastolic_bp if latest_vitals else 76,
                    "hemoglobin": latest_vitals.hemoglobin if latest_vitals else 11.2,
                },
                "agent_trace": [],
            }
        )

    return {
        "mother_id": mother.id,
        "meal_plan": result_state.get("meal_plan"),
        "citations": result_state.get("citations", []),
        "reply_bn": result_state.get("reply_bn"),
        "reply_en": result_state.get("reply_en"),
        "agent_trace": result_state.get("agent_trace", []),
    }


@router.patch("/newborn-mode")
async def toggle_newborn_mode(
    payload: NewbornModeRequest,
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Toggle or explicitly set newborn_mode on the mother profile."""
    mother = await _get_mother_or_404(db, payload.mother_id)
    mother.newborn_mode = (
        not mother.newborn_mode
        if payload.newborn_mode is None
        else bool(payload.newborn_mode)
    )
    await db.commit()
    await db.refresh(mother)
    return {
        "mother_id": mother.id,
        "newborn_mode": mother.newborn_mode,
    }
