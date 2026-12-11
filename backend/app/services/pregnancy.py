"""Pregnancy timeline calculations and automatic ANC/EPI schedule generation."""

from datetime import date, timedelta
from typing import Any, Dict, List, Optional, Tuple


def calculate_pregnancy_timeline(
    *,
    lmp_date: Optional[date] = None,
    approx_month: Optional[int] = None,
    reference_date: Optional[date] = None,
) -> Tuple[date, date, int]:
    """Return (resolved_lmp_date, edd_date, gestational_week) from LMP or approx month."""
    today = reference_date or date.today()

    if lmp_date is not None:
        diff_weeks = (today - lmp_date).days // 7
        gestational_week = max(4, min(40, diff_weeks))
        edd_date = lmp_date + timedelta(days=280)
        return lmp_date, edd_date, gestational_week

    month = max(1, min(9, approx_month or 5))
    gestational_week = min(40, month * 4)
    estimated_lmp = today - timedelta(weeks=gestational_week)
    edd_date = estimated_lmp + timedelta(days=280)
    return estimated_lmp, edd_date, gestational_week


def generate_anc_epi_schedules(
    *,
    mother_id: str,
    lmp_date: date,
    edd_date: date,
    gestational_week: int,
) -> List[Dict[str, Any]]:
    """Build standard Bangladesh DGHS/WHO ANC checkups and newborn EPI schedules."""
    anc_milestones = [
        (12, "১ম গর্ভকালীন চেকআপ (ANC-1 · ১২ সপ্তাহ)"),
        (20, "২য় গর্ভকালীন চেকআপ (ANC-2 · ২০ সপ্তাহ)"),
        (28, "৩য় গর্ভকালীন চেকআপ (ANC-3 · ২৮ সপ্তাহ)"),
        (36, "৪র্থ গর্ভকালীন চেকআপ (ANC-4 · ৩৬ সপ্তাহ)"),
    ]
    epi_milestones = [
        (0, "বিসিজি ও পোলিও-০ (জন্মের পরপরই)"),
        (42, "পেন্টাভ্যালেন্ট-১, পিসিভি-১ ও ওপিভি-১ (৬ সপ্তাহ)"),
        (70, "পেন্টাভ্যালেন্ট-২, পিসিভি-২ ও ওপিভি-২ (১০ সপ্তাহ)"),
        (98, "পেন্টাভ্যালেন্ট-৩, আইপিভি ও ওপিভি-৩ (১৪ সপ্তাহ)"),
        (270, "এমআর-১ / হাম-রুবেলা টিকা (৯ মাস)"),
    ]

    items: List[Dict[str, Any]] = []
    for week, title in anc_milestones:
        items.append(
            {
                "mother_id": mother_id,
                "type": "ANC",
                "title": title,
                "due_date": lmp_date + timedelta(weeks=week),
                "completed": week < gestational_week,
            }
        )

    for days_after_birth, title in epi_milestones:
        items.append(
            {
                "mother_id": mother_id,
                "type": "EPI",
                "title": title,
                "due_date": edd_date + timedelta(days=days_after_birth),
                "completed": False,
            }
        )

    return items


def compute_triage_level(
    *,
    systolic_bp: Optional[int] = None,
    diastolic_bp: Optional[int] = None,
    hemoglobin: Optional[float] = None,
    danger_signs: Optional[List[str]] = None,
) -> str:
    """Compute GREEN | YELLOW | RED clinical triage level from vitals & danger signs."""
    if danger_signs:
        return "RED"
    sys_val = systolic_bp if systolic_bp is not None else 118
    dia_val = diastolic_bp if diastolic_bp is not None else 76
    hb_val = hemoglobin if hemoglobin is not None else 11.2

    if sys_val >= 140 or dia_val >= 90 or hb_val < 9.0:
        return "RED"
    if sys_val >= 130 or dia_val >= 85 or hb_val < 10.5:
        return "YELLOW"
    return "GREEN"


def build_pregnancy_growth_copy(gestational_week: int) -> Dict[str, Any]:
    """Return bilingual month label, fetal size summary, and milestone text."""
    weeks = max(4, min(40, int(gestational_week or 24)))
    month_num = max(1, min(9, round(weeks / 4.35)))
    bn_ordinals = ["১ম", "২য়", "৩য়", "৪র্থ", "৫ম", "৬ষ্ঠ", "৭ম", "৮ম", "৯ম"]
    en_ordinals = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th"]

    if weeks <= 12:
        growth_bn = "প্রাথমিক অঙ্গ ও হৃৎস্পন্দন গড়ে উঠছে"
        growth_en = "Early organs & heartbeat are forming"
        milestone_bn = "প্রথম চেকআপ করান, পুষ্টিকর খাবার খান ও পর্যাপ্ত বিশ্রাম নিন।"
        milestone_en = "Complete your first ANC checkup, eat nutritious meals, and rest well."
    elif weeks <= 27:
        est_weight = round(60 + (weeks - 13) * 50)
        est_length = round(12 + (weeks - 13) * 1.6)
        growth_bn = f"আনুমানিক ওজন ~{est_weight} গ্রাম · দৈর্ঘ্য ~{est_length} সেমি"
        growth_en = f"Est. weight ~{est_weight} g · Length ~{est_length} cm"
        milestone_bn = "এই সময়ে বাচ্চা আপনার কণ্ঠস্বর ও বাইরের শব্দ শুনতে পায় এবং নড়াচড়া স্পষ্ট বোঝা যায়।"
        milestone_en = "At this stage, your baby can hear your voice and external sounds, and movements feel clearer."
    else:
        est_weight_kg = round(1.1 + (weeks - 28) * 0.19, 1)
        est_length = round(37 + (weeks - 28) * 1.1)
        growth_bn = f"আনুমানিক ওজন ~{est_weight_kg} কেজি · দৈর্ঘ্য ~{est_length} সেমি"
        growth_en = f"Est. weight ~{est_weight_kg} kg · Length ~{est_length} cm"
        milestone_bn = "বাচ্চার ওজন ও ফুসফুস দ্রুত পরিপক্ব হচ্ছে। প্রতিদিন নড়াচড়া খেয়াল করুন এবং হসপিটাল ব্যাগ প্রস্তুত রাখুন।"
        milestone_en = "Your baby’s weight and lungs are maturing rapidly. Track daily movements and keep your hospital bag ready."

    return {
        "gestational_week": weeks,
        "progress_pct": round((weeks / 40) * 100, 1),
        "month_label_bn": f"{bn_ordinals[month_num - 1]} মাস · {weeks} সপ্তাহ চলছে",
        "month_label_en": f"{en_ordinals[month_num - 1]} Month · Week {weeks}",
        "growth_summary_bn": growth_bn,
        "growth_summary_en": growth_en,
        "milestone_bn": milestone_bn,
        "milestone_en": milestone_en,
    }
