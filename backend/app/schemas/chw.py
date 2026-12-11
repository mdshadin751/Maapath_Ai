"""Pydantic schemas for /api/chw endpoints."""

from datetime import date, datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field, field_validator

from app.core.security import normalize_bd_phone


class ChwRegisterMotherRequest(BaseModel):
    """60-second CHW field mother registration payload."""

    name: str = Field(..., min_length=2, max_length=120)
    age: int = Field(default=24, ge=14, le=55)
    phone: str
    husband_name: str = Field(default="অভিভাবক", min_length=2, max_length=120)
    husband_phone: Optional[str] = None
    lmp_date: Optional[date] = None
    gestational_weeks: Optional[int] = Field(default=None, ge=4, le=40)
    blood_group: str = Field(default="জানা নেই", max_length=16)
    area: str = Field(default="সাভার, ঢাকা", max_length=120)
    systolic_bp: int = Field(default=118, ge=60, le=250)
    diastolic_bp: int = Field(default=76, ge=40, le=160)
    hemoglobin: Optional[float] = Field(default=11.0, ge=4.0, le=18.0)
    blood_sugar: Optional[float] = Field(default=None, ge=2.0, le=30.0)
    danger_signs: List[str] = Field(default_factory=list)
    sms_alerts_enabled: bool = True

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, value: str) -> str:
        return normalize_bd_phone(value)


class ChwUpdateVitalsRequest(BaseModel):
    """Field visit vitals update & triage recomputation payload."""

    mother_id: str
    systolic_bp: int = Field(..., ge=60, le=250)
    diastolic_bp: int = Field(..., ge=40, le=160)
    hemoglobin: Optional[float] = Field(default=None, ge=4.0, le=18.0)
    blood_sugar: Optional[float] = Field(default=None, ge=2.0, le=30.0)
    danger_signs: List[str] = Field(default_factory=list)


class OfflineRecordItem(BaseModel):
    """Single offline-queued registration or vitals update record."""

    local_id: Optional[str] = None
    mother_id: Optional[str] = None
    name: str = Field(default="মা", max_length=120)
    age: int = Field(default=24, ge=14, le=55)
    phone: Optional[str] = None
    husband_name: str = Field(default="অভিভাবক", max_length=120)
    husband_phone: Optional[str] = None
    gestational_weeks: int = Field(default=20, ge=4, le=40)
    area: str = Field(default="সাভার, ঢাকা", max_length=120)
    blood_group: str = Field(default="B+", max_length=16)
    systolic_bp: int = Field(default=120, ge=60, le=250)
    diastolic_bp: int = Field(default=80, ge=40, le=160)
    hemoglobin: Optional[float] = Field(default=11.0, ge=4.0, le=18.0)
    blood_sugar: Optional[float] = Field(default=None, ge=2.0, le=30.0)
    danger_signs: List[str] = Field(default_factory=list)
    recorded_at: Optional[datetime] = None


class ChwSyncRequest(BaseModel):
    """Batch offline-to-online sync payload from CHW device."""

    chw_id: str = Field(default="CHW-SVR-019")
    offline_records: List[OfflineRecordItem] = Field(default_factory=list)


class ChwReferralRequest(BaseModel):
    """QR digital referral slip request."""

    mother_id: str
    chw_id: str = Field(default="CHW-SVR-019")
    destination_facility: str = Field(default="সাভার উপজেলা স্বাস্থ্য কমপ্লেক্স", max_length=160)
    urgency: Literal["IMMEDIATE", "URGENT"] = "IMMEDIATE"
    reason_codes: List[str] = Field(default_factory=list)
