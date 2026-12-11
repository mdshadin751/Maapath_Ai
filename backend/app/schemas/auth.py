"""Pydantic schemas for /api/auth endpoints."""

from datetime import date, datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.core.security import normalize_bd_phone, normalize_digits


class SendOtpRequest(BaseModel):
    """Request body for sending a 4-digit OTP to an 11-digit BD mobile number."""

    phone: str = Field(..., examples=["01711000412"])

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, value: str) -> str:
        return normalize_bd_phone(value)


class SendOtpResponse(BaseModel):
    """Response confirming OTP dispatch."""

    status: str = "sent"
    phone: str
    expires_in_seconds: int = 300
    message: str


class VerifyOtpRequest(BaseModel):
    """Request body for OTP verification and JWT issuance."""

    phone: str = Field(..., examples=["01711000412"])
    otp_code: str = Field(..., min_length=4, max_length=4, examples=["1234"])
    role: Literal["mother", "chw", "admin"] = "mother"

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, value: str) -> str:
        return normalize_bd_phone(value)

    @field_validator("otp_code")
    @classmethod
    def validate_otp(cls, value: str) -> str:
        digits = normalize_digits(value)
        if len(digits) != 4:
            raise ValueError("OTP code must be exactly 4 digits.")
        return digits


class MotherSummary(BaseModel):
    """Serialized maternal profile returned by auth & onboarding endpoints."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    age: int
    phone: str
    lmp_date: Optional[date] = None
    edd_date: Optional[date] = None
    gestational_week: int
    blood_group: str
    area: str
    husband_name: str
    husband_phone: str
    sms_alerts_enabled: bool
    newborn_mode: bool
    created_at: datetime


class ScheduleItemOut(BaseModel):
    """Serialized ANC or EPI schedule item."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    mother_id: str
    type: str
    title: str
    due_date: date
    completed: bool


class VerifyOtpResponse(BaseModel):
    """JWT authentication payload returned after successful OTP verification."""

    access_token: str
    token_type: str = "bearer"
    mother_id: Optional[str] = None
    role: str
    is_registered: bool
    mother: Optional[MotherSummary] = None


class RegisterMotherRequest(BaseModel):
    """3-step passwordless onboarding payload for expectant mothers."""

    # Step 1: Mother Identity
    name: str = Field(..., min_length=2, max_length=120, examples=["তাসলিমা খাতুন"])
    age: int = Field(..., ge=14, le=55, examples=[25])
    phone: str = Field(..., examples=["01718554433"])

    # Step 2: Pregnancy Timeline & Location
    lmp_date: Optional[date] = Field(default=None, examples=["2026-06-20"])
    approx_month: Optional[int] = Field(default=None, ge=1, le=9)
    blood_group: str = Field(default="জানা নেই", max_length=16, examples=["B+"])
    area: str = Field(default="সাভার, ঢাকা", max_length=120, examples=["সাভার, ঢাকা"])

    # Step 3: Husband / Guardian SMS Safety Loop
    husband_name: str = Field(..., min_length=2, max_length=120, examples=["মোস্তফা কামাল"])
    husband_phone: str = Field(..., examples=["01819223344"])
    sms_alerts_enabled: bool = True
    newborn_mode: bool = False

    @field_validator("phone", "husband_phone")
    @classmethod
    def validate_phones(cls, value: str) -> str:
        return normalize_bd_phone(value)

    @field_validator("name", "husband_name", "area", "blood_group")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty.")
        return cleaned

    @model_validator(mode="after")
    def validate_pregnancy_dates(self) -> "RegisterMotherRequest":
        if self.lmp_date is None and self.approx_month is None:
            self.approx_month = 5
        return self


class RegisterMotherResponse(BaseModel):
    """Response returned after 3-step onboarding creates mother + ANC/EPI schedules."""

    access_token: str
    token_type: str = "bearer"
    mother_id: str
    role: str = "mother"
    mother: MotherSummary
    schedules: List[ScheduleItemOut]
