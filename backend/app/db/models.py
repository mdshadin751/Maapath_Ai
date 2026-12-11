"""SQLAlchemy ORM models compatible with both SQLite (async) and PostgreSQL."""

from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base


def utc_now() -> datetime:
    """Return timezone-aware UTC timestamp."""
    return datetime.now(timezone.utc)


class Mother(Base):
    """Core maternal profile and family/husband SMS safety link."""

    __tablename__ = "mothers"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    age: Mapped[int] = mapped_column(Integer, nullable=False, default=24)
    phone: Mapped[str] = mapped_column(String(20), unique=True, index=True, nullable=False)
    lmp_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    edd_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    gestational_week: Mapped[int] = mapped_column(Integer, nullable=False, default=20)
    blood_group: Mapped[str] = mapped_column(String(16), nullable=False, default="জানা নেই")
    area: Mapped[str] = mapped_column(String(120), nullable=False, default="সাভার, ঢাকা")
    husband_name: Mapped[str] = mapped_column(String(120), nullable=False)
    husband_phone: Mapped[str] = mapped_column(String(20), nullable=False)
    sms_alerts_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    newborn_mode: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )

    vitals_logs: Mapped[List["VitalsLog"]] = relationship(
        back_populates="mother", cascade="all, delete-orphan"
    )
    tracker_logs: Mapped[List["TrackerLog"]] = relationship(
        back_populates="mother", cascade="all, delete-orphan"
    )
    health_records: Mapped[List["HealthRecord"]] = relationship(
        back_populates="mother", cascade="all, delete-orphan"
    )
    schedules: Mapped[List["AncEpiSchedule"]] = relationship(
        back_populates="mother", cascade="all, delete-orphan"
    )
    emergency_alerts: Mapped[List["EmergencyAlert"]] = relationship(
        back_populates="mother", cascade="all, delete-orphan"
    )
    referrals: Mapped[List["ChwReferral"]] = relationship(
        back_populates="mother", cascade="all, delete-orphan"
    )
    hitl_reviews: Mapped[List["HitlReviewQueue"]] = relationship(
        back_populates="mother", cascade="all, delete-orphan"
    )
    agent_traces: Mapped[List["AgentExecutionTrace"]] = relationship(
        back_populates="mother", cascade="all, delete-orphan"
    )
    birth_preparedness: Mapped[Optional["BirthPreparedness"]] = relationship(
        back_populates="mother", uselist=False, cascade="all, delete-orphan"
    )
    doctor_reviews: Mapped[List["DoctorCarePlanReview"]] = relationship(
        back_populates="mother", cascade="all, delete-orphan"
    )


class VitalsLog(Base):
    """Longitudinal BP, hemoglobin, blood sugar, and triage risk history."""

    __tablename__ = "vitals_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    mother_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("mothers.id", ondelete="CASCADE"), index=True, nullable=False
    )
    systolic_bp: Mapped[int] = mapped_column(Integer, nullable=False)
    diastolic_bp: Mapped[int] = mapped_column(Integer, nullable=False)
    hemoglobin: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    blood_sugar: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    risk_level: Mapped[str] = mapped_column(String(16), nullable=False, default="GREEN")
    recorded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )

    mother: Mapped["Mother"] = relationship(back_populates="vitals_logs")


class TrackerLog(Base):
    """Daily hydration, fetal kick counter, and maternal mental mood log."""

    __tablename__ = "tracker_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    mother_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("mothers.id", ondelete="CASCADE"), index=True, nullable=False
    )
    water_glasses: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    kick_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    mood: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    mood_note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    date: Mapped[date] = mapped_column(Date, index=True, nullable=False, default=date.today)

    mother: Mapped["Mother"] = relationship(back_populates="tracker_logs")


class HealthRecord(Base):
    """OCR-parsed prescription and lab report records."""

    __tablename__ = "health_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    mother_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("mothers.id", ondelete="CASCADE"), index=True, nullable=False
    )
    prescription_image_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    extracted_json: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, nullable=True)
    bangla_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    next_visit_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )

    mother: Mapped["Mother"] = relationship(back_populates="health_records")


class AncEpiSchedule(Base):
    """Maternal Antenatal Care (ANC) and newborn EPI immunization tracker."""

    __tablename__ = "anc_epi_schedules"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    mother_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("mothers.id", ondelete="CASCADE"), index=True, nullable=False
    )
    type: Mapped[str] = mapped_column(String(8), nullable=False)  # 'ANC' | 'EPI'
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    due_date: Mapped[date] = mapped_column(Date, nullable=False)
    completed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    mother: Mapped["Mother"] = relationship(back_populates="schedules")


class EmergencyAlert(Base):
    """Deterministic 8-danger-sign escalation, husband SMS, and ambulance log."""

    __tablename__ = "emergency_alerts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    mother_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("mothers.id", ondelete="CASCADE"), index=True, nullable=False
    )
    trigger_sign: Mapped[str] = mapped_column(String(160), nullable=False)
    location: Mapped[str] = mapped_column(String(160), nullable=False)
    sms_sent_to_husband: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    ambulance_dispatched: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )

    mother: Mapped["Mother"] = relationship(back_populates="emergency_alerts")


class ChwReferral(Base):
    """QR-coded digital hospital referral slips issued by CHWs."""

    __tablename__ = "chw_referrals"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    mother_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("mothers.id", ondelete="CASCADE"), index=True, nullable=False
    )
    referral_code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False)
    chw_id: Mapped[str] = mapped_column(String(40), nullable=False, default="CHW-SVR-019")
    destination_facility: Mapped[str] = mapped_column(
        String(160), nullable=False, default="সাভার উপজেলা স্বাস্থ্য কমপ্লেক্স"
    )
    urgency: Mapped[str] = mapped_column(String(24), nullable=False, default="IMMEDIATE")
    reason_codes: Mapped[List[str]] = mapped_column(JSON, nullable=False, default=list)
    qr_payload: Mapped[str] = mapped_column(String(255), nullable=False)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="issued")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )

    mother: Mapped["Mother"] = relationship(back_populates="referrals")


class HitlReviewQueue(Base):
    """Human-in-the-Loop physician review queue for high-risk AI outputs."""

    __tablename__ = "hitl_review_queue"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    mother_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("mothers.id", ondelete="CASCADE"), index=True, nullable=False
    )
    trace_id: Mapped[str] = mapped_column(String(64), nullable=False)
    agent_name: Mapped[str] = mapped_column(String(64), nullable=False, default="Risk Assessment Agent")
    ai_summary: Mapped[str] = mapped_column(Text, nullable=False)
    triage_level: Mapped[str] = mapped_column(String(16), nullable=False, default="RED")
    risk_score: Mapped[float] = mapped_column(Float, nullable=False, default=0.8)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="pending")
    reviewer_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    reviewed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )

    mother: Mapped["Mother"] = relationship(back_populates="hitl_reviews")


class AgentExecutionTrace(Base):
    """Per-agent telemetry and full LangGraph execution trace for Admin AI Ops."""

    __tablename__ = "agent_execution_traces"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    trace_id: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    thread_id: Mapped[str] = mapped_column(String(128), index=True, nullable=False)
    mother_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("mothers.id", ondelete="CASCADE"), index=True, nullable=False
    )
    agent_name: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="healthy")
    latency_ms: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    triage_level: Mapped[str] = mapped_column(String(16), nullable=False, default="GREEN")
    intent: Mapped[str] = mapped_column(String(32), nullable=False, default="clinical_rag")
    summary: Mapped[str] = mapped_column(Text, nullable=False, default="")
    steps_json: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )

    mother: Mapped["Mother"] = relationship(back_populates="agent_traces")


class BirthPreparedness(Base):
    """Smart Health Card birth readiness vault (local driver + 2 standby blood donors)."""

    __tablename__ = "birth_preparedness"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    mother_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("mothers.id", ondelete="CASCADE"), unique=True, index=True, nullable=False
    )
    driver_name: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    vehicle_type: Mapped[str] = mapped_column(String(80), nullable=False, default="সিএনজি / গাড়ি")
    driver_phone: Mapped[str] = mapped_column(String(20), nullable=False, default="")
    donors: Mapped[List[Dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )

    mother: Mapped["Mother"] = relationship(back_populates="birth_preparedness")


class LoginActivity(Base):
    """Tracks user/mother OTP logins & registrations for the Admin Panel live login monitor."""

    __tablename__ = "login_activities"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    mother_id: Mapped[Optional[str]] = mapped_column(String(32), index=True, nullable=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False, default="ব্যবহারকারী")
    phone: Mapped[str] = mapped_column(String(20), index=True, nullable=False)
    role: Mapped[str] = mapped_column(String(24), nullable=False, default="mother")
    area: Mapped[str] = mapped_column(String(120), nullable=False, default="সাভার, ঢাকা")
    login_method: Mapped[str] = mapped_column(String(24), nullable=False, default="otp")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    logged_in_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    last_seen_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )


class DoctorCarePlanReview(Base):
    """Physician care-plan or referral approval logged from Doctor 360° View."""

    __tablename__ = "doctor_care_plan_reviews"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    mother_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("mothers.id", ondelete="CASCADE"), index=True, nullable=False
    )
    doctor_name: Mapped[str] = mapped_column(String(120), nullable=False, default="ডা. ফারহানা ইয়াসমিন")
    action: Mapped[str] = mapped_column(String(40), nullable=False, default="care_plan")
    notes: Mapped[str] = mapped_column(Text, nullable=False, default="")
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="approved")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )

    mother: Mapped["Mother"] = relationship(back_populates="doctor_reviews")
