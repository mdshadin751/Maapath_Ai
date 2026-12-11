"""Pydantic schemas for /api/mother endpoints."""

from datetime import date, datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field


class WaterUpdateRequest(BaseModel):
    mother_id: str = Field(default="MP-BD-2026-0412")
    action: Literal["increment", "decrement", "set"] = "increment"
    water_glasses: Optional[int] = Field(default=None, ge=0, le=20)


class KickUpdateRequest(BaseModel):
    mother_id: str = Field(default="MP-BD-2026-0412")
    action: Literal["increment", "reset"] = "increment"


class MoodLogRequest(BaseModel):
    mother_id: str = Field(default="MP-BD-2026-0412")
    mood: str = Field(..., min_length=1, max_length=32, examples=["calm"])
    mood_note: Optional[str] = Field(default=None, max_length=500)


class DangerCheckRequest(BaseModel):
    mother_id: str = Field(default="MP-BD-2026-0412")
    answers: Dict[str, bool] = Field(default_factory=dict)
    selected_signs: List[str] = Field(default_factory=list)
    language: Literal["bn", "en"] = "bn"


class BloodDonorItem(BaseModel):
    name: str = Field(default="", max_length=120)
    blood_group: str = Field(default="B+", max_length=16)
    phone: str = Field(default="", max_length=24)


class SmartCardRequest(BaseModel):
    mother_id: str = Field(default="MP-BD-2026-0412")
    driver_name: str = Field(default="", max_length=120)
    vehicle_type: str = Field(default="সিএনজি / গাড়ি", max_length=80)
    driver_phone: str = Field(default="", max_length=24)
    donors: List[BloodDonorItem] = Field(default_factory=list, max_length=2)


class DietPlanRequest(BaseModel):
    mother_id: str = Field(default="MP-BD-2026-0412")
    language: Literal["bn", "en"] = "bn"


class NewbornModeRequest(BaseModel):
    mother_id: str = Field(default="MP-BD-2026-0412")
    newborn_mode: Optional[bool] = None
