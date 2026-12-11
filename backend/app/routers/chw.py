"""Community Health Worker (CHW) Portal router (/api/chw)."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
import secrets
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import normalize_bd_phone
from app.db.database import get_db
from app.db.models import (
    AncEpiSchedule,
    ChwReferral,
    HitlReviewQueue,
    Mother,
    VitalsLog,
)
from app.schemas.chw import (
    ChwReferralRequest,
    ChwRegisterMotherRequest,
    ChwSyncRequest,
    ChwUpdateVitalsRequest,
)
from app.services.pregnancy import (
    calculate_pregnancy_timeline,
    compute_triage_level,
    generate_anc_epi_schedules,
)

router = APIRouter(prefix="/api/chw", tags=["CHW Field Portal"])

_CHW_PROFILE = {
    "id": "CHW-SVR-019",
    "name_bn": "নাসরিন সুলতানা",
    "name_en": "Nasrin Sultana",
    "area_bn": "সাভার ও ধামরাই",
    "area_en": "Savar & Dhamrai",
}


def _build_chw_visit_brief(
    *,
    triage_level: str,
    bp: str,
    hemoglobin: Optional[float],
    gestational_week: int,
    missed_checkup: bool,
    husband_name: str,
) -> Dict[str, List[str]]:
    """Build deterministic AI Field Visit Briefing bullets for a CHW home visit."""
    hb_label = f"{hemoglobin:.1f}" if hemoglobin is not None else "অজানা"
    bullets_bn: List[str] = []
    bullets_en: List[str] = []

    if triage_level == "RED":
        bullets_bn.append(
            f"জরুরি অগ্রাধিকার: বর্তমান রক্তচাপ {bp} এবং ঝুঁকি স্তর RED — প্রথমেই ৮টি বিপদচিহ্ন যাচাই করে QR রেফারেল নিশ্চিত করুন।"
        )
        bullets_en.append(
            f"Urgent priority: Current BP {bp} (RED) — verify all 8 danger signs immediately and issue QR hospital referral."
        )
    elif triage_level == "YELLOW":
        bullets_bn.append(
            f"বিশেষ পর্যবেক্ষণ: রক্তচাপ {bp} ও হিমোগ্লোবিন {hb_label} g/dL — আজকের ভিজিটে প্রেশার পুনরায় মেপে ফলো-আপ ঠিক করুন।"
        )
        bullets_en.append(
            f"Close monitoring: BP {bp} & Hb {hb_label} g/dL — recheck vitals today and schedule follow-up."
        )
    else:
        bullets_bn.append(
            f"নিয়মিত ভিজিট: অবস্থা স্বাভাবিক (BP {bp}, Hb {hb_label} g/dL) — পুষ্টি ও আগামী ANC চেকআপের তারিখ মনে করিয়ে দিন।"
        )
        bullets_en.append(
            f"Routine visit: Vitals stable (BP {bp}, Hb {hb_label} g/dL) — reinforce nutrition & upcoming ANC date."
        )

    if missed_checkup:
        bullets_bn.append(
            f"মিসড চেকআপ অ্যালার্ট: নির্ধারিত ANC ভিজিট বাকি আছে — স্বামী/অভিভাবক ({husband_name})-এর সাথে কথা বলে ক্লিনিকের তারিখ ঠিক করুন।"
        )
        bullets_en.append(
            f"Missed ANC alert: Overdue visit — coordinate with guardian ({husband_name}) to reschedule."
        )

    if gestational_week >= 24:
        bullets_bn.append(
            f"{gestational_week} সপ্তাহ চলছে: বাচ্চার দৈনিক নড়াচড়া ও জরুরি গাড়ি/রক্তদাতা প্রস্তুতি যাচাই করুন।"
        )
        bullets_en.append(
            f"Week {gestational_week}: Confirm normal daily fetal movement and emergency transport/donor readiness."
        )

    return {
        "bullets_bn": bullets_bn,
        "bullets_en": bullets_en,
    }


async def _allocate_mother_id(db: AsyncSession) -> str:
    year = datetime.now(timezone.utc).year
    for _ in range(15):
        candidate = f"MP-BD-{year}-{secrets.randbelow(9000) + 1000}"
        if await db.scalar(select(Mother.id).where(Mother.id == candidate)) is None:
            return candidate
    raise HTTPException(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        detail="Could not allocate mother ID.",
    )


async def _serialize_patient(db: AsyncSession, mother: Mother) -> Dict[str, Any]:
    latest_vitals = await db.scalar(
        select(VitalsLog)
        .where(VitalsLog.mother_id == mother.id)
        .order_by(desc(VitalsLog.recorded_at), desc(VitalsLog.id))
        .limit(1)
    )
    today = date.today()
    overdue_anc = await db.scalar(
        select(AncEpiSchedule)
        .where(
            AncEpiSchedule.mother_id == mother.id,
            AncEpiSchedule.type == "ANC",
            AncEpiSchedule.completed.is_(False),
            AncEpiSchedule.due_date < today,
        )
        .limit(1)
    )

    bp = f"{latest_vitals.systolic_bp}/{latest_vitals.diastolic_bp}" if latest_vitals else "এখনো মাপা হয়নি"
    hb = latest_vitals.hemoglobin if latest_vitals else None
    triage = latest_vitals.risk_level if latest_vitals else "GREEN"
    missed = overdue_anc is not None

    return {
        "id": mother.id,
        "name": mother.name,
        "age": mother.age,
        "phone": mother.phone,
        "blood_group": mother.blood_group,
        "gestational_week": mother.gestational_week,
        "area": mother.area,
        "husband_name": mother.husband_name,
        "husband_phone": mother.husband_phone,
        "bp": bp,
        "systolic_bp": latest_vitals.systolic_bp if latest_vitals else None,
        "diastolic_bp": latest_vitals.diastolic_bp if latest_vitals else None,
        "hemoglobin": hb,
        "triage_level": triage,
        "missed_checkup": missed,
        "last_visit_date": (
            latest_vitals.recorded_at.date().isoformat()
            if latest_vitals
            else mother.created_at.date().isoformat()
        ),
        "ai_visit_brief": _build_chw_visit_brief(
            triage_level=triage,
            bp=bp,
            hemoglobin=hb,
            gestational_week=mother.gestational_week,
            missed_checkup=missed,
            husband_name=mother.husband_name,
        ),
    }


@router.get("/patients")
async def list_chw_patients(
    risk_filter: str = Query(default="ALL"),
    search: str = Query(default=""),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Return CHW patient roster filtered by risk (ALL, RED, YELLOW, GREEN, MISSED) & search."""
    mothers = (
        await db.scalars(select(Mother).order_by(desc(Mother.created_at)))
    ).all()

    patients = [await _serialize_patient(db, m) for m in mothers]

    normalized_filter = risk_filter.strip().upper()
    if normalized_filter in ("RED", "YELLOW", "GREEN"):
        patients = [p for p in patients if p["triage_level"] == normalized_filter]
    elif normalized_filter == "MISSED":
        patients = [p for p in patients if p["missed_checkup"]]

    q = search.strip().lower()
    if q:
        patients = [
            p
            for p in patients
            if q in p["name"].lower()
            or q in p["id"].lower()
            or q in p["phone"].lower()
            or q in p["area"].lower()
            or q in p["husband_name"].lower()
        ]

    # Sort RED first, then YELLOW, then GREEN
    priority_order = {"RED": 0, "YELLOW": 1, "GREEN": 2}
    patients.sort(key=lambda item: priority_order.get(item["triage_level"], 3))

    return {
        "chw": _CHW_PROFILE,
        "total_count": len(patients),
        "risk_filter": normalized_filter,
        "patients": patients,
    }


@router.post("/register-mother", status_code=status.HTTP_201_CREATED)
async def chw_register_mother(
    payload: ChwRegisterMotherRequest,
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """60-second CHW field registration for a new expectant mother + initial vitals."""
    existing = await db.scalar(select(Mother).where(Mother.phone == payload.phone))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A mother with this phone number is already registered.",
        )

    approx_month = max(1, min(9, round((payload.gestational_weeks or 20) / 4)))
    lmp_date, edd_date, gest_week = calculate_pregnancy_timeline(
        lmp_date=payload.lmp_date,
        approx_month=approx_month,
    )
    if payload.gestational_weeks is not None:
        gest_week = payload.gestational_weeks

    mother_id = await _allocate_mother_id(db)
    husband_phone = payload.husband_phone or payload.phone
    try:
        husband_phone = normalize_bd_phone(husband_phone)
    except ValueError:
        husband_phone = payload.phone

    mother = Mother(
        id=mother_id,
        name=payload.name.strip(),
        age=payload.age,
        phone=payload.phone,
        lmp_date=lmp_date,
        edd_date=edd_date,
        gestational_week=gest_week,
        blood_group=payload.blood_group,
        area=payload.area.strip(),
        husband_name=payload.husband_name.strip(),
        husband_phone=husband_phone,
        sms_alerts_enabled=payload.sms_alerts_enabled,
        newborn_mode=False,
    )
    db.add(mother)
    await db.flush()

    risk = compute_triage_level(
        systolic_bp=payload.systolic_bp,
        diastolic_bp=payload.diastolic_bp,
        hemoglobin=payload.hemoglobin,
        danger_signs=payload.danger_signs,
    )
    db.add(
        VitalsLog(
            mother_id=mother_id,
            systolic_bp=payload.systolic_bp,
            diastolic_bp=payload.diastolic_bp,
            hemoglobin=payload.hemoglobin,
            blood_sugar=payload.blood_sugar,
            risk_level=risk,
        )
    )

    for row in generate_anc_epi_schedules(
        mother_id=mother_id,
        lmp_date=lmp_date,
        edd_date=edd_date,
        gestational_week=gest_week,
    ):
        db.add(AncEpiSchedule(**row))

    if risk == "RED":
        db.add(
            HitlReviewQueue(
                mother_id=mother_id,
                trace_id=f"tr_chw_{secrets.token_hex(4)}",
                agent_name="CHW Field Triage",
                ai_summary=(
                    f"High-risk CHW registration for {mother.name}: "
                    f"BP {payload.systolic_bp}/{payload.diastolic_bp}, Hb {payload.hemoglobin}."
                ),
                triage_level="RED",
                risk_score=0.88,
                status="pending",
            )
        )

    await db.commit()
    await db.refresh(mother)
    patient_view = await _serialize_patient(db, mother)
    return {
        "mother_id": mother.id,
        "triage_level": risk,
        "patient": patient_view,
    }


@router.post("/update-vitals")
async def chw_update_vitals(
    payload: ChwUpdateVitalsRequest,
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Record updated field vitals for an existing mother and recompute risk triage."""
    mother = await db.scalar(select(Mother).where(Mother.id == payload.mother_id))
    if mother is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Mother profile '{payload.mother_id}' not found.",
        )

    risk = compute_triage_level(
        systolic_bp=payload.systolic_bp,
        diastolic_bp=payload.diastolic_bp,
        hemoglobin=payload.hemoglobin,
        danger_signs=payload.danger_signs,
    )
    vitals = VitalsLog(
        mother_id=mother.id,
        systolic_bp=payload.systolic_bp,
        diastolic_bp=payload.diastolic_bp,
        hemoglobin=payload.hemoglobin,
        blood_sugar=payload.blood_sugar,
        risk_level=risk,
    )
    db.add(vitals)

    if risk == "RED":
        db.add(
            HitlReviewQueue(
                mother_id=mother.id,
                trace_id=f"tr_vtl_{secrets.token_hex(4)}",
                agent_name="CHW Vitals Triage",
                ai_summary=(
                    f"Updated field vitals flagged RED for {mother.name}: "
                    f"BP {payload.systolic_bp}/{payload.diastolic_bp}, Hb {payload.hemoglobin}."
                ),
                triage_level="RED",
                risk_score=0.85,
                status="pending",
            )
        )

    await db.commit()
    patient_view = await _serialize_patient(db, mother)
    return {
        "mother_id": mother.id,
        "triage_level": risk,
        "patient": patient_view,
    }


@router.post("/sync")
async def sync_offline_chw_records(
    payload: ChwSyncRequest,
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Batch sync offline-registered mothers and offline vitals updates."""
    synced_patients: List[Dict[str, Any]] = []
    failed_count = 0

    for rec in payload.offline_records:
        try:
            mother: Optional[Mother] = None
            if rec.mother_id:
                mother = await db.scalar(select(Mother).where(Mother.id == rec.mother_id))

            normalized_phone: Optional[str] = None
            if rec.phone:
                try:
                    normalized_phone = normalize_bd_phone(rec.phone)
                except ValueError:
                    normalized_phone = None

            if mother is None and normalized_phone:
                mother = await db.scalar(select(Mother).where(Mother.phone == normalized_phone))

            if mother is None:
                # Register new offline mother
                new_id = await _allocate_mother_id(db)
                phone_to_save = normalized_phone or f"017{secrets.randbelow(90000000) + 10000000}"
                approx_month = max(1, min(9, round(rec.gestational_weeks / 4)))
                lmp_date, edd_date, gest_week = calculate_pregnancy_timeline(approx_month=approx_month)
                gest_week = rec.gestational_weeks

                mother = Mother(
                    id=new_id,
                    name=rec.name.strip(),
                    age=rec.age,
                    phone=phone_to_save,
                    lmp_date=lmp_date,
                    edd_date=edd_date,
                    gestational_week=gest_week,
                    blood_group=rec.blood_group,
                    area=rec.area.strip(),
                    husband_name=rec.husband_name.strip(),
                    husband_phone=rec.husband_phone or phone_to_save,
                    sms_alerts_enabled=True,
                    newborn_mode=False,
                )
                db.add(mother)
                await db.flush()

                for row in generate_anc_epi_schedules(
                    mother_id=new_id,
                    lmp_date=lmp_date,
                    edd_date=edd_date,
                    gestational_week=gest_week,
                ):
                    db.add(AncEpiSchedule(**row))

            risk = compute_triage_level(
                systolic_bp=rec.systolic_bp,
                diastolic_bp=rec.diastolic_bp,
                hemoglobin=rec.hemoglobin,
                danger_signs=rec.danger_signs,
            )
            db.add(
                VitalsLog(
                    mother_id=mother.id,
                    systolic_bp=rec.systolic_bp,
                    diastolic_bp=rec.diastolic_bp,
                    hemoglobin=rec.hemoglobin,
                    blood_sugar=rec.blood_sugar,
                    risk_level=risk,
                    recorded_at=rec.recorded_at or datetime.now(timezone.utc),
                )
            )

            if risk == "RED":
                db.add(
                    HitlReviewQueue(
                        mother_id=mother.id,
                        trace_id=f"tr_sync_{secrets.token_hex(4)}",
                        agent_name="CHW Offline Sync",
                        ai_summary=(
                            f"Offline sync flagged RED for {mother.name}: "
                            f"BP {rec.systolic_bp}/{rec.diastolic_bp}, Hb {rec.hemoglobin}."
                        ),
                        triage_level="RED",
                        risk_score=0.87,
                        status="pending",
                    )
                )

            synced_patients.append(
                {
                    "local_id": rec.local_id,
                    "mother_id": mother.id,
                    "triage_level": risk,
                }
            )
        except Exception:
            failed_count += 1

    await db.commit()
    return {
        "chw_id": payload.chw_id,
        "synced_count": len(synced_patients),
        "failed_count": failed_count,
        "synced_patients": synced_patients,
    }


@router.post("/referral", status_code=status.HTTP_201_CREATED)
async def create_chw_referral(
    payload: ChwReferralRequest,
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Generate a QR-coded digital hospital referral slip for a mother."""
    mother = await db.scalar(select(Mother).where(Mother.id == payload.mother_id))
    if mother is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Mother profile '{payload.mother_id}' not found.",
        )

    year = datetime.now(timezone.utc).year
    ref_code = f"REF-SVR-{year}-{secrets.randbelow(900) + 100}"
    qr_payload = f"MAAPATH|{ref_code}|{mother.id}|{payload.urgency}|SAVAR_UHC"

    referral = ChwReferral(
        mother_id=mother.id,
        referral_code=ref_code,
        chw_id=payload.chw_id,
        destination_facility=payload.destination_facility,
        urgency=payload.urgency,
        reason_codes=payload.reason_codes,
        qr_payload=qr_payload,
        status="issued",
    )
    db.add(referral)
    await db.commit()
    await db.refresh(referral)

    return {
        "referral_id": referral.referral_code,
        "mother_id": mother.id,
        "mother_name": mother.name,
        "chw_id": referral.chw_id,
        "destination_facility": referral.destination_facility,
        "urgency": referral.urgency,
        "reason_codes": referral.reason_codes,
        "qr_payload": referral.qr_payload,
        "status": referral.status,
        "issued_at": referral.created_at.isoformat(),
    }
