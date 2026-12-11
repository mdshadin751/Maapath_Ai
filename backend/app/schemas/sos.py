"""Pydantic schemas for /api/sos endpoints."""

from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field


class SosTriggerRequest(BaseModel):
    mother_id: str = Field(default="MP-BD-2026-0412")
    trigger_sign: str = Field(default="sos_emergency", max_length=160)
    location: Optional[str] = Field(default=None, max_length=160)
    dispatch_ambulance: bool = True
    ambulance_id: str = Field(default="amb_savar_uhc")
    destination_facility: Optional[str] = Field(default=None, max_length=160)


class HospitalFacility(BaseModel):
    id: str
    name_bn: str
    name_en: str
    distance_km: float
    phone: str
    eta_minutes: int
    has_emonc: bool = True


class SosTriggerResponse(BaseModel):
    alert_id: int
    mother_id: str
    trigger_sign: str
    location: str
    hotline: str = "16263"
    sms_sent_to_husband: bool
    ambulance_dispatched: bool
    husband_sms_preview: dict
    nearest_hospitals: List[HospitalFacility]
    ambulance_dispatch: Optional[dict] = None
    created_at: datetime
