"""Pydantic schemas for /api/records endpoints."""

from datetime import date, datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict, Field


class OcrResponse(BaseModel):
    record_id: int
    mother_id: str
    prescription_image_url: Optional[str] = None
    extracted_json: Dict[str, Any]
    bangla_summary: str
    next_visit_date: Optional[date] = None
    risk_level: str
    created_at: datetime


class ScheduleCompletionRequest(BaseModel):
    completed: Optional[bool] = True


class ScheduleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    mother_id: str
    type: str
    title: str
    due_date: date
    completed: bool
