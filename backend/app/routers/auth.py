"""Auth & 3-step mother onboarding router (/api/auth)."""

from datetime import datetime, timezone
import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import (
    create_access_token,
    get_current_claims,
    issue_otp,
    verify_otp_code,
)
from app.db.database import get_db
from app.db.models import AncEpiSchedule, LoginActivity, Mother
from app.schemas.auth import (
    MotherSummary,
    RegisterMotherRequest,
    RegisterMotherResponse,
    ScheduleItemOut,
    SendOtpRequest,
    SendOtpResponse,
    VerifyOtpRequest,
    VerifyOtpResponse,
)
from app.services.pregnancy import calculate_pregnancy_timeline, generate_anc_epi_schedules

router = APIRouter(prefix="/api/auth", tags=["Auth & Onboarding"])


async def _generate_unique_mother_id(db: AsyncSession) -> str:
    """Generate a unique MP-BD-YYYY-XXXX identifier."""
    year = datetime.now(timezone.utc).year
    for _ in range(10):
        suffix = f"{secrets.randbelow(9000) + 1000}"
        candidate = f"MP-BD-{year}-{suffix}"
        exists = await db.scalar(select(Mother.id).where(Mother.id == candidate))
        if exists is None:
            return candidate
    raise HTTPException(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        detail="Could not allocate unique mother ID.",
    )


@router.post("/send-otp", response_model=SendOtpResponse)
async def send_otp(payload: SendOtpRequest) -> SendOtpResponse:
    """Issue a 4-digit OTP to an 11-digit Bangladeshi mobile number."""
    issue_otp(payload.phone)
    hint = (
        f"OTP sent to {payload.phone}. Use demo OTP '{settings.DEMO_OTP_CODE}' for local testing."
        if settings.ALLOW_DEMO_OTP
        else f"OTP sent to {payload.phone}."
    )
    return SendOtpResponse(
        status="sent",
        phone=payload.phone,
        expires_in_seconds=300,
        message=hint,
    )


@router.post("/verify-otp", response_model=VerifyOtpResponse)
async def verify_otp(
    payload: VerifyOtpRequest,
    db: AsyncSession = Depends(get_db),
) -> VerifyOtpResponse:
    """Verify 4-digit OTP (demo OTP '1234' always works) and return a JWT token."""
    if not verify_otp_code(payload.phone, payload.otp_code):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired OTP code.",
        )

    mother: Mother | None = None
    if payload.role == "mother":
        mother = await db.scalar(select(Mother).where(Mother.phone == payload.phone))

    mother_id = mother.id if mother is not None else None
    subject = mother_id or f"{payload.role}:{payload.phone}"

    token = create_access_token(
        subject=subject,
        role=payload.role,
        mother_id=mother_id,
        phone=payload.phone,
    )

    display_name = (
        mother.name
        if mother is not None
        else ("অ্যাডমিন প্যানেল" if payload.role == "admin" else f"মা ({payload.phone[-4:]})")
    )
    db.add(
        LoginActivity(
            mother_id=mother_id,
            name=display_name,
            phone=payload.phone,
            role=payload.role,
            area=mother.area if mother is not None else "সাভার, ঢাকা",
            login_method="otp",
            is_active=True,
        )
    )
    await db.commit()

    return VerifyOtpResponse(
        access_token=token,
        token_type="bearer",
        mother_id=mother_id,
        role=payload.role,
        is_registered=mother is not None,
        mother=MotherSummary.model_validate(mother) if mother is not None else None,
    )


@router.post(
    "/register-mother",
    response_model=RegisterMotherResponse,
    status_code=status.HTTP_201_CREATED,
)
async def register_mother(
    payload: RegisterMotherRequest,
    db: AsyncSession = Depends(get_db),
) -> RegisterMotherResponse:
    """Complete 3-step onboarding, calculate gestational_week & EDD, and seed ANC/EPI schedules."""
    existing = await db.scalar(select(Mother).where(Mother.phone == payload.phone))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A mother profile with this phone number is already registered.",
        )

    resolved_lmp, edd_date, gestational_week = calculate_pregnancy_timeline(
        lmp_date=payload.lmp_date,
        approx_month=payload.approx_month,
    )
    mother_id = await _generate_unique_mother_id(db)

    mother = Mother(
        id=mother_id,
        name=payload.name,
        age=payload.age,
        phone=payload.phone,
        lmp_date=resolved_lmp,
        edd_date=edd_date,
        gestational_week=gestational_week,
        blood_group=payload.blood_group,
        area=payload.area,
        husband_name=payload.husband_name,
        husband_phone=payload.husband_phone,
        sms_alerts_enabled=payload.sms_alerts_enabled,
        newborn_mode=payload.newborn_mode,
    )
    db.add(mother)
    await db.flush()

    schedule_dicts = generate_anc_epi_schedules(
        mother_id=mother_id,
        lmp_date=resolved_lmp,
        edd_date=edd_date,
        gestational_week=gestational_week,
    )
    schedule_models = [AncEpiSchedule(**row) for row in schedule_dicts]
    db.add_all(schedule_models)
    db.add(
        LoginActivity(
            mother_id=mother.id,
            name=mother.name,
            phone=mother.phone,
            role="mother",
            area=mother.area,
            login_method="register",
            is_active=True,
        )
    )

    await db.commit()
    await db.refresh(mother)
    for item in schedule_models:
        await db.refresh(item)

    token = create_access_token(
        subject=mother.id,
        role="mother",
        mother_id=mother.id,
        phone=mother.phone,
    )

    return RegisterMotherResponse(
        access_token=token,
        token_type="bearer",
        mother_id=mother.id,
        role="mother",
        mother=MotherSummary.model_validate(mother),
        schedules=[ScheduleItemOut.model_validate(item) for item in schedule_models],
    )


@router.get("/me", response_model=MotherSummary)
async def get_authenticated_mother(
    claims: dict = Depends(get_current_claims),
    db: AsyncSession = Depends(get_db),
) -> MotherSummary:
    """Return the authenticated mother's profile from JWT claims."""
    mother_id = claims.get("mother_id")
    if not mother_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No mother profile linked to this session token.",
        )

    mother = await db.scalar(select(Mother).where(Mother.id == mother_id))
    if mother is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Mother profile not found.",
        )

    return MotherSummary.model_validate(mother)
