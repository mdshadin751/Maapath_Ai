"""Emergency SOS & 1-tap ambulance dispatch router (/api/sos)."""

import secrets
from typing import Dict, List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.database import get_db
from app.db.models import EmergencyAlert, Mother
from app.schemas.sos import HospitalFacility, SosTriggerRequest, SosTriggerResponse
from app.services.data_parsers import get_hospitals_service

router = APIRouter(prefix="/api/sos", tags=["Emergency SOS"])

_HOSPITAL_NAME_BN_MAP = {
    "savar upazila health complex, dhaka": "সাভার উপজেলা স্বাস্থ্য কমপ্লেক্স, ঢাকা",
    "aminbazar 20 bed hospital": "আমিনবাজার ২০ শয্যা হাসপাতাল, সাভার",
    "dhaka medical college hospital": "ঢাকা মেডিকেল কলেজ হাসপাতাল",
    "kurmitola 500 bed general hospital": "কুর্মিটোলা ৫০০ শয্যা জেনারেল হাসপাতাল",
    "shaheed suhrawardy medical college hospital": "শহীদ সোহরাওয়ার্দী মেডিকেল কলেজ হাসপাতাল",
    "sir salimullah medical college mitford hospital": "স্যার সলিমুল্লাহ মেডিকেল কলেজ মিটফোর্ড হাসপাতাল",
    "mugda 500 bed medical college hospital": "মুগদা ৫০০ শয্যা মেডিকেল কলেজ হাসপাতাল",
}


def _build_nearest_hospitals() -> List[HospitalFacility]:
    parsed = get_hospitals_service().get_savar_and_nearby_hospitals(limit=4)
    facilities: List[HospitalFacility] = []
    for idx, row in enumerate(parsed, start=1):
        name_en = str(row["name"])
        name_bn = _HOSPITAL_NAME_BN_MAP.get(name_en.lower(), f"{name_en} ({row['beds']} শয্যা)")
        dist = float(row["distance_km"])
        facilities.append(
            HospitalFacility(
                id=f"bd_hosp_{idx}",
                name_bn=name_bn,
                name_en=name_en,
                distance_km=dist,
                phone=str(row.get("emergency_phone") or "16263"),
                eta_minutes=max(8, int(dist * 3.5)),
                has_emonc=bool(row.get("emonc_ready", True)),
            )
        )
    return facilities

_AMBULANCE_FLEET: Dict[str, Dict[str, object]] = {
    "amb_savar_uhc": {
        "ambulance_name_bn": "সাভার UHC সরকারি অ্যাম্বুলেন্স",
        "ambulance_name_en": "Savar UHC Government Ambulance",
        "driver_phone": "01711-999112",
        "eta_minutes": 14,
    },
    "amb_999_rapid": {
        "ambulance_name_bn": "জাতীয় জরুরি সেবা ৯৯৯ / ১৬২৬৩ অ্যাম্বুলেন্স",
        "ambulance_name_en": "National 999 / 16263 Emergency Ambulance",
        "driver_phone": "999",
        "eta_minutes": 18,
    },
}


@router.post("/trigger", response_model=SosTriggerResponse, status_code=status.HTTP_201_CREATED)
async def trigger_sos_emergency(
    payload: SosTriggerRequest,
    db: AsyncSession = Depends(get_db),
) -> SosTriggerResponse:
    """Log 16263 SOS / 1-tap ambulance dispatch, return nearest hospitals & husband SMS preview."""
    mother = await db.scalar(select(Mother).where(Mother.id == payload.mother_id))
    if mother is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Mother profile '{payload.mother_id}' not found.",
        )

    location = payload.location or mother.area
    sms_sent = bool(mother.sms_alerts_enabled)

    alert = EmergencyAlert(
        mother_id=mother.id,
        trigger_sign=payload.trigger_sign,
        location=location,
        sms_sent_to_husband=sms_sent,
        ambulance_dispatched=payload.dispatch_ambulance,
    )
    db.add(alert)
    await db.commit()
    await db.refresh(alert)

    hospitals = _build_nearest_hospitals()
    destination = payload.destination_facility or hospitals[0].name_bn

    ambulance_dispatch = None
    if payload.dispatch_ambulance:
        unit = _AMBULANCE_FLEET.get(payload.ambulance_id, _AMBULANCE_FLEET["amb_savar_uhc"])
        ambulance_dispatch = {
            "dispatch_id": f"AMB-SVR-{secrets.randbelow(900) + 100}",
            "ambulance_name_bn": unit["ambulance_name_bn"],
            "ambulance_name_en": unit["ambulance_name_en"],
            "driver_phone": unit["driver_phone"],
            "eta_minutes": unit["eta_minutes"],
            "pickup_location": location,
            "destination_facility": destination,
            "status": "dispatched",
        }

    husband_sms_preview = {
        "recipient_name": mother.husband_name,
        "recipient_phone": mother.husband_phone,
        "blood_group": mother.blood_group,
        "message_bn": (
            f"[MaaPath জরুরি SOS] {mother.name} ({mother.gestational_week} সপ্তাহ, রক্তের গ্রুপ {mother.blood_group})-এর "
            f"জরুরি সাহায্য প্রয়োজন ({payload.trigger_sign})। অবস্থান: {location}। দ্রুত {destination}-এ নিন। হেল্পলাইন: ১৬২৬৩"
        ),
        "hotline": "16263",
        "sent": sms_sent,
    }

    return SosTriggerResponse(
        alert_id=alert.id,
        mother_id=mother.id,
        trigger_sign=alert.trigger_sign,
        location=location,
        hotline="16263",
        sms_sent_to_husband=sms_sent,
        ambulance_dispatched=payload.dispatch_ambulance,
        husband_sms_preview=husband_sms_preview,
        nearest_hospitals=hospitals,
        ambulance_dispatch=ambulance_dispatch,
        created_at=alert.created_at,
    )
