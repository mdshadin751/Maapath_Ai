"""Idempotent startup seeding for MaaPath AI Savar Upazila demo profiles."""

from datetime import date, datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    AncEpiSchedule,
    ChwReferral,
    HitlReviewQueue,
    Mother,
    VitalsLog,
)
from app.services.pregnancy import calculate_pregnancy_timeline, generate_anc_epi_schedules

DEMO_MOTHER_ID = "MP-BD-2026-0412"
DEMO_MOTHER_PHONE = "01711000412"


async def seed_demo_data(session: AsyncSession) -> None:
    """Idempotently seed primary demo mother ('সামিয়া আক্তার', স্বামী: 'রাফি') and Savar pilot cases."""
    existing_primary = await session.scalar(
        select(Mother).where(
            (Mother.id == DEMO_MOTHER_ID) | (Mother.phone == DEMO_MOTHER_PHONE)
        )
    )
    if existing_primary is None:
        lmp_date, edd_date, gestational_week = calculate_pregnancy_timeline(
            lmp_date=date.today() - timedelta(weeks=24)
        )

        demo_mother = Mother(
            id=DEMO_MOTHER_ID,
            name="সামিয়া আক্তার",
            age=24,
            phone=DEMO_MOTHER_PHONE,
            lmp_date=lmp_date,
            edd_date=edd_date,
            gestational_week=gestational_week,
            blood_group="B+",
            area="সাভার, ঢাকা",
            husband_name="রাফি",
            husband_phone="01712000412",
            sms_alerts_enabled=True,
            newborn_mode=False,
        )
        session.add(demo_mother)
        await session.flush()

        session.add(
            VitalsLog(
                mother_id=DEMO_MOTHER_ID,
                systolic_bp=118,
                diastolic_bp=76,
                hemoglobin=11.2,
                blood_sugar=5.4,
                risk_level="GREEN",
            )
        )

        for row in generate_anc_epi_schedules(
            mother_id=DEMO_MOTHER_ID,
            lmp_date=lmp_date,
            edd_date=edd_date,
            gestational_week=gestational_week,
        ):
            session.add(AncEpiSchedule(**row))

    # High-risk RED pilot case for Doctor 360°, CHW RED filter, and HITL Queue
    red_id = "MP-BD-2026-0388"
    existing_red = await session.scalar(select(Mother).where(Mother.id == red_id))
    if existing_red is None:
        red_lmp, red_edd, red_week = calculate_pregnancy_timeline(
            lmp_date=date.today() - timedelta(weeks=33)
        )
        session.add(
            Mother(
                id=red_id,
                name="রুমানা খাতুন",
                age=29,
                phone="01711000388",
                lmp_date=red_lmp,
                edd_date=red_edd,
                gestational_week=red_week,
                blood_group="O+",
                area="আশুলিয়া, সাভার",
                husband_name="আব্দুল করিম",
                husband_phone="01712000388",
                sms_alerts_enabled=True,
                newborn_mode=False,
            )
        )
        await session.flush()

        now = datetime.now(timezone.utc)
        for days_ago, sys_bp, dia_bp, hb, risk in (
            (56, 124, 80, 10.6, "GREEN"),
            (21, 138, 88, 9.8, "YELLOW"),
            (2, 152, 98, 9.2, "RED"),
        ):
            session.add(
                VitalsLog(
                    mother_id=red_id,
                    systolic_bp=sys_bp,
                    diastolic_bp=dia_bp,
                    hemoglobin=hb,
                    blood_sugar=6.1,
                    risk_level=risk,
                    recorded_at=now - timedelta(days=days_ago),
                )
            )

        for row in generate_anc_epi_schedules(
            mother_id=red_id,
            lmp_date=red_lmp,
            edd_date=red_edd,
            gestational_week=red_week,
        ):
            session.add(AncEpiSchedule(**row))

        session.add(
            ChwReferral(
                mother_id=red_id,
                referral_code="REF-SVR-2026-884",
                chw_id="CHW-SVR-019",
                destination_facility="সাভার উপজেলা স্বাস্থ্য কমপ্লেক্স",
                urgency="IMMEDIATE",
                reason_codes=["high_bp", "severe_headache_vision"],
                qr_payload="MAAPATH|REF-SVR-2026-884|MP-BD-2026-0388|IMMEDIATE|SAVAR_UHC",
                status="issued",
            )
        )
        session.add(
            HitlReviewQueue(
                mother_id=red_id,
                trace_id="tr_lg_90812",
                agent_name="Triage & Red-Flag Guardrail Agent",
                ai_summary="Pre-eclampsia risk (BP 152/98, Hb 9.2) — confirm urgent Savar UHC referral protocol.",
                triage_level="RED",
                risk_score=0.86,
                status="pending",
            )
        )

    # Moderate YELLOW pilot case with an overdue/missed ANC checkup
    yellow_id = "MP-BD-2026-0405"
    existing_yellow = await session.scalar(select(Mother).where(Mother.id == yellow_id))
    if existing_yellow is None:
        y_lmp, y_edd, y_week = calculate_pregnancy_timeline(
            lmp_date=date.today() - timedelta(weeks=29)
        )
        session.add(
            Mother(
                id=yellow_id,
                name="নাজমা বেগম",
                age=27,
                phone="01711000405",
                lmp_date=y_lmp,
                edd_date=y_edd,
                gestational_week=y_week,
                blood_group="A+",
                area="ধামরাই, সাভার",
                husband_name="জাহিদ হাসান",
                husband_phone="01712000405",
                sms_alerts_enabled=True,
                newborn_mode=False,
            )
        )
        await session.flush()

        session.add(
            VitalsLog(
                mother_id=yellow_id,
                systolic_bp=134,
                diastolic_bp=86,
                hemoglobin=10.1,
                blood_sugar=5.9,
                risk_level="YELLOW",
            )
        )
        # Seed an overdue ANC visit so MISSED filter has a realistic case
        session.add(
            AncEpiSchedule(
                mother_id=yellow_id,
                type="ANC",
                title="৩য় গর্ভকালীন চেকআপ (ANC-3 · ২৮ সপ্তাহ)",
                due_date=date.today() - timedelta(days=5),
                completed=False,
            )
        )

    await session.commit()
