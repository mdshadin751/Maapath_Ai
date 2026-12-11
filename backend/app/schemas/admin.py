"""Pydantic schemas for /api/admin endpoints."""

from typing import Literal, Optional

from pydantic import BaseModel, Field


class CarePlanReviewRequest(BaseModel):
    """Doctor 360° View care-plan or referral approval payload."""

    doctor_name: str = Field(default="ডা. ফারহানা ইয়াসমিন", max_length=120)
    action: Literal["care_plan", "referral_approval", "urgent_admission"] = "care_plan"
    notes: str = Field(default="", max_length=1000)
    resolve_pending_hitl: bool = True


class HitlDecisionRequest(BaseModel):
    """Approve, Flag, or Reject decision for an item in HitlReviewQueue."""

    decision: Literal["approved", "rejected", "flagged"]
    reviewer_notes: Optional[str] = Field(default=None, max_length=1000)
