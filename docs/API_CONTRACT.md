# MaaPath AI — Backend API Contract (`/api/v1`)

> **Target Backend Stack:** FastAPI + PostgreSQL + LangGraph  
> **Frontend Service Adapter:** `src/services/api.js` (`USE_MOCK_DATA` toggle via `VITE_USE_MOCK` & `VITE_API_BASE_URL`)

---

## 1. Core PostgreSQL Entities

All endpoints map cleanly to these 8 PostgreSQL tables:

| Entity Table | Primary Purpose | Key Columns |
| :--- | :--- | :--- |
| `mothers` | Core maternal profile & location | `id` (`MP-BD-YYYY-XXXX`), `full_name_bn`, `full_name_en`, `age`, `phone`, `blood_group`, `upazila`, `union_name`, `chw_id`, `created_at` |
| `caregivers` | Family / husband link for SMS & escalation | `id`, `mother_id` (FK), `name_bn`, `name_en`, `relation`, `phone`, `sms_opt_in`, `is_linked` |
| `pregnancies` | Active pregnancy timeline & EDD tracking | `id`, `mother_id` (FK), `lmp_date`, `edd_date`, `gestational_weeks`, `gravida`, `parity`, `status` |
| `vitals_and_labs` | BP, Hb, blood sugar, weight & OCR records | `id`, `mother_id` (FK), `recorded_by`, `source` (`chw` \| `ocr` \| `clinic`), `systolic_bp`, `diastolic_bp`, `hemoglobin_g_dl`, `blood_sugar_mmol`, `weight_kg`, `next_visit_date`, `doctor_notes`, `recorded_at` |
| `risk_screenings` | Risk scores, triage levels, SHAP & danger signs | `id`, `mother_id` (FK), `triage_level` (`GREEN` \| `YELLOW` \| `RED`), `risk_score`, `detected_danger_signs` (JSONB), `shap_factors` (JSONB), `screened_at` |
| `anc_and_epi_schedules` | Maternal ANC visits & newborn EPI immunization tracker | `id`, `mother_id` (FK), `category` (`ANC` \| `EPI`), `title_bn`, `title_en`, `due_date`, `facility_name`, `status` (`upcoming` \| `completed` \| `missed`), `completed_at` |
| `referrals` | High-risk QR digital referral slips | `id`, `referral_code`, `mother_id` (FK), `issued_by_chw`, `destination_facility`, `urgency` (`IMMEDIATE` \| `URGENT`), `reason_codes` (JSONB), `qr_payload`, `status` (`issued` \| `admitted` \| `completed`), `created_at` |
| `agent_runs` | LangGraph 7-agent telemetry & HITL review queue | `id`, `trace_id`, `mother_id` (FK), `agent_name`, `status` (`healthy` \| `running` \| `degraded` \| `needs_review`), `latency_ms`, `triage_level`, `rag_citations` (JSONB), `hitl_status` (`none` \| `pending` \| `approved`), `created_at` |

---

## 2. Standard Conventions

- **Base URL:** `${VITE_API_BASE_URL}/api/v1` (e.g., `http://localhost:8000/api/v1`)
- **Headers:** `Content-Type: application/json`, optional `Authorization: Bearer <session_token>`
- **Standard Danger Sign Codes (`detected_danger_signs`):**
  1. `heavy_bleeding` (অতিরিক্ত রক্তপাত)
  2. `severe_abdominal_pain` (তীব্র পেটব্যথা)
  3. `severe_headache_vision` (তীব্র মাথাব্যথা / চোখে ঝাপসা দেখা)
  4. `convulsions` (খিঁচুনি)
  5. `high_fever` (অতিরিক্ত জ্বর)
  6. `reduced_fetal_movement` (বাচ্চার নড়াচড়া কমে যাওয়া)
  7. `face_hand_swelling` (মুখ / হাত-পা হঠাৎ ফুলে যাওয়া)
  8. `water_break_breathing` (সময়ের আগে পানি ভাঙা / তীব্র শ্বাসকষ্ট)

---

## 3. Endpoint Specifications

### 3.1 `POST /api/v1/auth/role-session`
Simulates role switch or OTP login for demo/pilot sessions across `mother`, `chw`, and `admin`.

**PostgreSQL Mapping:** `mothers`, `caregivers`

**Request:**
```json
{
  "role": "mother",
  "phone": "01711-000412",
  "otp_code": "1234"
}
```

**Response (`200 OK`):**
```json
{
  "session_token": "sess_mp_2026_0412",
  "role": "mother",
  "user": {
    "id": "MP-BD-2026-0412",
    "name_bn": "সামিয়া আক্তার",
    "name_en": "Samia Akter",
    "upazila": "Savar, Dhaka"
  }
}
```

---

### 3.2 `POST /api/v1/mothers/self-register`
Allows smartphone-equipped mothers to self-onboard in 3 steps without passwords (phone + OTP, LMP or approximate month, and caregiver SMS opt-in). Automatically provisions pregnancy timeline, ANC/EPI schedule, and syncs to the CHW roster.

**PostgreSQL Mapping:** `mothers`, `caregivers`, `pregnancies`, `anc_and_epi_schedules`

**Request:**
```json
{
  "name_bn": "তাসলিমা খাতুন",
  "age": 25,
  "phone": "01718554433",
  "otp_code": "1234",
  "date_mode": "lmp",
  "lmp_date": "2026-06-20",
  "approx_month": null,
  "blood_group": "O+",
  "location_bn": "সাভার, ঢাকা",
  "caregiver": {
    "relation": "husband",
    "name_bn": "মোস্তফা কামাল",
    "phone": "01819223344",
    "sms_opt_in": true
  }
}
```

**Response (`201 Created`):**
```json
{
  "mother_id": "MP-BD-2026-0520",
  "dashboard": {
    "mother": {
      "id": "MP-BD-2026-0520",
      "name_bn": "তাসলিমা খাতুন",
      "age": 25,
      "blood_group": "O+",
      "location_bn": "সাভার, ঢাকা",
      "triage_level": "GREEN"
    },
    "pregnancy": {
      "gestational_weeks": 24,
      "month_label_bn": "৬ষ্ঠ মাস · ২৪ সপ্তাহ চলছে",
      "edd_date": "2027-03-27"
    },
    "caregiver": {
      "name_bn": "মোস্তফা কামাল",
      "relation_bn": "স্বামী",
      "phone": "01819223344",
      "is_linked": true,
      "badge_bn": "স্বামী: মোস্তফা যুক্ত আছেন"
    }
  }
}
```

---

### 3.3 `GET /api/v1/mothers/{mother_id}/dashboard`
Returns mother profile, pregnancy progress with plain-Bangla clinical growth & milestone metrics, latest vitals, linked caregiver/husband badge, and next ANC visit.

**PostgreSQL Mapping:** `mothers`, `pregnancies`, `vitals_and_labs`, `caregivers`, `anc_and_epi_schedules`, `risk_screenings`

**Response (`200 OK`):**
```json
{
  "mother": {
    "id": "MP-BD-2026-0412",
    "name_bn": "সামিয়া আক্তার",
    "name_en": "Samia Akter",
    "age": 24,
    "blood_group": "B+",
    "location_bn": "সাভার, ঢাকা",
    "location_en": "Savar, Dhaka",
    "triage_level": "GREEN"
  },
  "pregnancy": {
    "gestational_weeks": 24,
    "month_label_bn": "৬ষ্ঠ মাস · ২৪ সপ্তাহ চলছে",
    "month_label_en": "6th Month · Week 24",
    "growth_summary_bn": "আনুমানিক ওজন ~৬০০ গ্রাম · দৈর্ঘ্য ~৩০ সেমি",
    "growth_summary_en": "Est. weight ~600 g · Length ~30 cm",
    "milestone_bn": "এই সময়ে বাচ্চা আপনার কণ্ঠস্বর ও বাইরের শব্দ শুনতে পায় এবং নড়াচড়া স্পষ্ট বোঝা যায়।",
    "milestone_en": "At this stage, your baby can hear your voice and external sounds, and movements feel clearer.",
    "edd_date": "2027-03-10",
    "edd_label_bn": "১০ মার্চ ২০২৭"
  },
  "caregiver": {
    "name_bn": "রাফি আহমেদ",
    "name_en": "Rafi Ahmed",
    "relation_bn": "স্বামী",
    "relation_en": "Husband",
    "phone": "01712-XXXXXX",
    "is_linked": true,
    "badge_bn": "স্বামী: রাফি যুক্ত আছেন",
    "badge_en": "Husband: Rafi Connected"
  },
  "latest_vitals": {
    "bp": "118/76",
    "systolic_bp": 118,
    "diastolic_bp": 76,
    "hemoglobin_g_dl": 11.2,
    "recorded_at": "2026-12-03T10:30:00+06:00"
  },
  "next_checkup": {
    "id": "sch_anc_04",
    "title_bn": "৪র্থ গর্ভকালীন চেকআপ (ANC-4)",
    "title_en": "4th Antenatal Checkup (ANC-4)",
    "due_date": "2026-12-24",
    "date_label_bn": "২৪ ডিসেম্বর ২০২৬",
    "facility_bn": "সাভার উপজেলা স্বাস্থ্য কমপ্লেক্স",
    "facility_en": "Savar Upazila Health Complex"
  }
}
```

---

### 3.3 `POST /api/v1/ai/chat`
Processes mother's Bangla or English voice/text message through LangGraph safety & RAG pipeline.
**Clinical Safety Invariant:** Never prescribes medications. If any of the 8 standardized danger signs are detected, `triage_level` MUST be `"RED"` and `is_emergency_override` MUST be `true`, returning `caregiver_sms_preview` and emergency escalation details.

**PostgreSQL Mapping:** `risk_screenings`, `agent_runs`, `caregivers`

**Request:**
```json
{
  "mother_id": "MP-BD-2026-0412",
  "message": "আজকে সকাল থেকে খুব মাথাব্যথা আর চোখে ঝাপসা দেখছি",
  "language": "bn",
  "input_mode": "voice",
  "selected_danger_signs": []
}
```

**Response (`200 OK`):**
```json
{
  "triage_level": "RED",
  "is_emergency_override": true,
  "detected_danger_signs": ["severe_headache_vision"],
  "reply_bn": "আপনার লক্ষণটি (তীব্র মাথাব্যথা ও চোখে ঝাপসা দেখা) জরুরি সতর্কতার মধ্যে পড়ে। দেরি না করে এখনই ১৬২৬৩ নম্বরে কল করুন অথবা সাভার উপজেলা স্বাস্থ্য কমপ্লেক্সে যান।",
  "reply_en": "Your symptom (severe headache and blurred vision) is an urgent danger sign. Please call 16263 immediately or go to Savar Upazila Health Complex.",
  "citations": [
    {
      "source": "DGHS Bangladesh Maternal Health Standard Protocol",
      "section": "Pre-eclampsia / Eclampsia Danger Sign Screening"
    },
    {
      "source": "WHO ANC Guidelines (2016)",
      "section": "Urgent Referral Criteria"
    }
  ],
  "caregiver_sms_preview": {
    "recipient_name": "রাফি আহমেদ",
    "recipient_phone": "01712-XXXXXX",
    "message_bn": "[MaaPath জরুরি সতর্কতা] সামিয়া আক্তারের তীব্র মাথাব্যথা ও ঝাপসা দেখার লক্ষণ শনাক্ত হয়েছে। অনুগ্রহ করে দ্রুত সাভার উপজেলা স্বাস্থ্য কমপ্লেক্সে নিয়ে যান। হেল্পলাইন: ১৬২৬৩",
    "nearest_facility_bn": "সাভার উপজেলা স্বাস্থ্য কমপ্লেক্স (দূরত্ব ২.৪ কিমি)",
    "hotline": "16263"
  },
  "agent_trace": {
    "trace_id": "tr_lg_90812",
    "agents_invoked": ["Intake Agent", "Risk Assessment Agent", "Emergency Agent", "Referral Agent"],
    "total_latency_ms": 380
  }
}
```

---

### 3.4 `POST /api/v1/clinical/ocr-parse`
Parses uploaded prescription/lab report image or demo sample ID into structured clinical values and persists to `vitals_and_labs`.

**PostgreSQL Mapping:** `vitals_and_labs`, `anc_and_epi_schedules`

**Request:**
```json
{
  "mother_id": "MP-BD-2026-0412",
  "sample_id": "rx_sample_1",
  "image_base64": null
}
```

**Response (`200 OK`):**
```json
{
  "record_id": "vtl_9921",
  "source": "ocr",
  "parsed_data": {
    "bp": "120/78",
    "systolic_bp": 120,
    "diastolic_bp": 78,
    "hemoglobin_g_dl": 11.4,
    "blood_sugar_mmol": 5.6,
    "next_visit_date": "2026-12-24",
    "doctor_notes_bn": "আয়রন ও ফলিক অ্যাসিড নিয়মিত খাবেন। পর্যাপ্ত পানি ও বিশ্রাম নিন।",
    "doctor_notes_en": "Continue iron and folic acid daily. Maintain adequate hydration and rest.",
    "facility_bn": "সাভার উপজেলা স্বাস্থ্য কমপ্লেক্স"
  },
  "saved_to_profile": true
}
```

---

### 3.5 `GET /api/v1/mothers/{mother_id}/schedules` & `PATCH /api/v1/schedules/{id}`
Retrieves and updates maternal ANC checkup and newborn EPI immunization schedules.

**PostgreSQL Mapping:** `anc_and_epi_schedules`

**`GET` Response (`200 OK`):**
```json
{
  "mother_id": "MP-BD-2026-0412",
  "anc_schedules": [
    {
      "id": "sch_anc_01",
      "category": "ANC",
      "title_bn": "১ম চেকআপ (১২ সপ্তাহ)",
      "title_en": "1st ANC Checkup (12 Weeks)",
      "due_date": "2026-09-15",
      "facility_bn": "সাভার কমিউনিটি ক্লিনিক",
      "status": "completed"
    }
  ],
  "epi_schedules": [
    {
      "id": "sch_epi_01",
      "category": "EPI",
      "title_bn": "বিসিজি ও পোলিও-০ (জন্মের পরপরই)",
      "title_en": "BCG & OPV-0 (At Birth)",
      "due_date": "2027-03-10",
      "facility_bn": "সাভার EPI কেন্দ্র",
      "status": "upcoming"
    }
  ]
}
```

**`PATCH /api/v1/schedules/{id}` Request:**
```json
{
  "status": "completed",
  "completed_at": "2026-12-09T11:00:00+06:00"
}
```

**`PATCH` Response (`200 OK`):**
```json
{
  "id": "sch_anc_04",
  "status": "completed",
  "completed_at": "2026-12-09T11:00:00+06:00"
}
```

---

### 3.6 `GET /api/v1/chw/patients`, `POST /api/v1/chw/patients/sync`, `POST /api/v1/referrals`
Supports CHW field roster, offline-queued mother registrations/vitals sync, and QR digital referral generation.

**PostgreSQL Mapping:** `mothers`, `pregnancies`, `vitals_and_labs`, `risk_screenings`, `referrals`

**`GET /api/v1/chw/patients` Response (`200 OK`):**
```json
{
  "chw": {
    "id": "CHW-SVR-019",
    "name_bn": "নাসরিন সুলতানা",
    "area_bn": "সাভার ও ধামরাই"
  },
  "patients": [
    {
      "id": "MP-BD-2026-0412",
      "name_bn": "সামিয়া আক্তার",
      "name_en": "Samia Akter",
      "age": 24,
      "gestational_weeks": 24,
      "upazila_bn": "সাভার",
      "bp": "118/76",
      "hemoglobin_g_dl": 11.2,
      "triage_level": "GREEN",
      "missed_checkup": false,
      "last_visit_date": "2026-12-03"
    }
  ]
}
```

**`POST /api/v1/chw/patients/sync` Request:**
```json
{
  "chw_id": "CHW-SVR-019",
  "offline_records": [
    {
      "local_id": "off_1733731200",
      "name_bn": "তানিয়া বেগম",
      "age": 27,
      "phone": "01819-XXXXXX",
      "husband_name_bn": "করিম মিয়া",
      "gestational_weeks": 32,
      "systolic_bp": 146,
      "diastolic_bp": 94,
      "hemoglobin_g_dl": 9.4,
      "danger_signs": ["face_hand_swelling"],
      "recorded_at": "2026-12-09T09:15:00+06:00"
    }
  ]
}
```

**`POST /api/v1/chw/patients/sync` Response (`200 OK`):**
```json
{
  "synced_count": 1,
  "failed_count": 0,
  "synced_patients": [
    {
      "local_id": "off_1733731200",
      "mother_id": "MP-BD-2026-0519",
      "triage_level": "RED"
    }
  ]
}
```

**`POST /api/v1/referrals` Request:**
```json
{
  "mother_id": "MP-BD-2026-0388",
  "chw_id": "CHW-SVR-019",
  "destination_facility": "সাভার উপজেলা স্বাস্থ্য কমপ্লেক্স",
  "urgency": "IMMEDIATE",
  "reason_codes": ["high_bp", "severe_headache_vision"]
}
```

**`POST /api/v1/referrals` Response (`201 Created`):**
```json
{
  "referral_id": "REF-SVR-2026-884",
  "mother_id": "MP-BD-2026-0388",
  "urgency": "IMMEDIATE",
  "qr_payload": "MAAPATH|REF-SVR-2026-884|MP-BD-2026-0388|IMMEDIATE|SAVAR_UHC",
  "issued_at": "2026-12-09T14:20:00+06:00",
  "status": "issued"
}
```

---

### 3.7 `GET /api/v1/admin/doctor-view/{mother_id}`
Provides the Doctor 360° clinical view with longitudinal vitals, Explainable AI (SHAP factor weights), and WHO/DGHS RAG citations.

**PostgreSQL Mapping:** `mothers`, `pregnancies`, `vitals_and_labs`, `risk_screenings`, `agent_runs`

**Response (`200 OK`):**
```json
{
  "mother_id": "MP-BD-2026-0388",
  "profile": {
    "name_bn": "রুমানা খাতুন",
    "name_en": "Rumana Khatun",
    "age": 29,
    "gestational_weeks": 33,
    "blood_group": "O+",
    "triage_level": "RED",
    "risk_score": 0.84
  },
  "vitals_history": [
    { "date": "2026-10-12", "bp": "124/80", "hemoglobin": 10.6 },
    { "date": "2026-11-18", "bp": "138/88", "hemoglobin": 9.8 },
    { "date": "2026-12-07", "bp": "152/98", "hemoglobin": 9.2 }
  ],
  "shap_factors": [
    { "feature_en": "Systolic BP >= 140 mmHg (152/98)", "feature_bn": "উচ্চ রক্তচাপ (152/98 mmHg)", "impact": 0.38, "direction": "risk_up" },
    { "feature_en": "Severe headache & blurred vision", "feature_bn": "তীব্র মাথাব্যথা ও ঝাপসা দেখা", "impact": 0.29, "direction": "risk_up" },
    { "feature_en": "Low Hemoglobin (9.2 g/dL)", "feature_bn": "কম হিমোগ্লোবিন (9.2 g/dL)", "impact": 0.14, "direction": "risk_up" }
  ],
  "rag_citations": [
    {
      "guideline": "DGHS Bangladesh National Maternal Health SOP (2023)",
      "excerpt": "BP >= 140/90 with headache or visual disturbance after 20 weeks requires immediate referral for severe pre-eclampsia management."
    },
    {
      "guideline": "WHO Recommendations on Antenatal Care",
      "excerpt": "Hemoglobin < 11.0 g/dL in pregnancy indicates anaemia; < 10.0 g/dL warrants intensified monitoring and clinical follow-up."
    }
  ]
}
```

---

### 3.8 `GET /api/v1/admin/ai-ops`
Returns live status, latency, execution logs for all 7 LangGraph agents, plus the Human-in-the-Loop (HITL) clinical review queue.

**PostgreSQL Mapping:** `agent_runs`, `risk_screenings`

**Response (`200 OK`):**
```json
{
  "agents": [
    { "id": "intake", "name": "Intake Agent", "status": "healthy", "avg_latency_ms": 95, "runs_24h": 412 },
    { "id": "risk", "name": "Risk Assessment Agent", "status": "healthy", "avg_latency_ms": 140, "runs_24h": 412 },
    { "id": "rag", "name": "Clinical RAG Agent", "status": "healthy", "avg_latency_ms": 210, "runs_24h": 286 },
    { "id": "emergency", "name": "Emergency Agent", "status": "healthy", "avg_latency_ms": 62, "runs_24h": 19 },
    { "id": "care_plan", "name": "Care Plan Agent", "status": "healthy", "avg_latency_ms": 175, "runs_24h": 340 },
    { "id": "referral", "name": "Referral Agent", "status": "healthy", "avg_latency_ms": 110, "runs_24h": 24 },
    { "id": "followup", "name": "Follow-up Agent", "status": "healthy", "avg_latency_ms": 128, "runs_24h": 198 }
  ],
  "execution_logs": [
    {
      "trace_id": "tr_lg_90812",
      "mother_id": "MP-BD-2026-0388",
      "agent": "Emergency Agent",
      "triage_level": "RED",
      "latency_ms": 64,
      "summary": "Detected severe_headache_vision; triggered emergency override & husband SMS preview",
      "timestamp": "2026-12-09T13:55:00+06:00"
    }
  ],
  "hitl_queue": [
    {
      "id": "hitl_301",
      "mother_id": "MP-BD-2026-0388",
      "mother_name_bn": "রুমানা খাতুন",
      "reason": "Pre-eclampsia risk score 0.84 — confirm urgent referral protocol",
      "triage_level": "RED",
      "status": "pending"
    }
  ]
}
```

---

### 3.9 `GET /api/v1/admin/analytics`
Returns pilot Upazila (Savar) maternal health coverage, risk distribution trends, and referral turnaround metrics.

**PostgreSQL Mapping:** `mothers`, `anc_and_epi_schedules`, `risk_screenings`, `referrals`

**Response (`200 OK`):**
```json
{
  "pilot_upazila": "Savar, Dhaka",
  "pilot_upazila_bn": "সাভার উপজেলা, ঢাকা",
  "summary": {
    "total_registered_mothers": 348,
    "anc_4plus_coverage_pct": 74.2,
    "high_risk_red_count": 28,
    "referrals_completed_pct": 89.3
  },
  "monthly_trend": [
    { "month": "Sep", "anc_coverage_pct": 64, "high_risk_cases": 21, "referrals_completed": 17 },
    { "month": "Oct", "anc_coverage_pct": 68, "high_risk_cases": 24, "referrals_completed": 21 },
    { "month": "Nov", "anc_coverage_pct": 71, "high_risk_cases": 26, "referrals_completed": 23 },
    { "month": "Dec", "anc_coverage_pct": 74, "high_risk_cases": 28, "referrals_completed": 25 }
  ],
  "referral_breakdown": {
    "issued": 28,
    "admitted": 25,
    "pending_follow_up": 3
  }
}
```

---

### 3.10 `POST /api/v1/emergency/ambulance-dispatch`
Dispatches a 1-tap ambulance / emergency transport request carrying mother profile, blood group, pickup location, and destination facility.

**PostgreSQL Mapping:** `mothers`, `referrals`

**Request:**
```json
{
  "mother_id": "MP-BD-2026-0412",
  "ambulance_id": "amb_savar_uhc",
  "pickup_location": "সাভার, ঢাকা",
  "destination_facility": "সাভার উপজেলা স্বাস্থ্য কমপ্লেক্স"
}
```

**Response (`201 Created`):**
```json
{
  "dispatch_id": "AMB-SVR-904",
  "ambulance_name_bn": "সাভার UHC সরকারি অ্যাম্বুলেন্স",
  "driver_phone": "01711-999112",
  "eta_minutes": 14,
  "status": "dispatched"
}
```
