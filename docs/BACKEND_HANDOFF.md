# MaaPath AI — Backend Team Handoff Guide (`FastAPI + PostgreSQL + LangGraph`)

এই গাইডটি ফ্রন্টএন্ডের সাথে **FastAPI + PostgreSQL + LangGraph** ব্যাকএন্ড যুক্ত করার জন্য তৈরি করা হয়েছে। সব UI পেজ (`src/pages/*`) সম্পূর্ণভাবে ডিকাপল্ড—তাই ব্যাকএন্ড যুক্ত করতে **কোনো UI কম্পোনেন্ট পরিবর্তন করতে হবে না**।

---

## 1. Running the Frontend Locally

```bash
npm install
npm run dev
```

Production verification:
```bash
npm run build
```

---

## 2. Switching from Mock Mode to Live FastAPI Backend

ফ্রন্টএন্ড ডিফল্টভাবে `src/data/mockData.js` থেকে ডেমো ডেটা লোড করে। লাইভ ব্যাকএন্ডের সাথে যুক্ত করতে প্রজেক্ট রুটে `.env` ফাইল তৈরি করুন (`.env.example` দেখে):

```env
VITE_USE_MOCK=false
VITE_API_BASE_URL=http://localhost:8000
```

- `src/services/api.js` অটোমেটিকভাবে `USE_MOCK_DATA = import.meta.env.VITE_USE_MOCK !== 'false'` চেক করে।
- `VITE_USE_MOCK=false` করলে `/admin` হেডারের ব্যাজ নিজে থেকেই `Mock Mode` থেকে `Live API`-এ বদলে যাবে।

---

## 3. Which Files Do NOT Need Changes?

- **Do NOT touch:** `src/pages/*`, `src/components/*`, `src/context/AppContext.jsx`, `src/constants/clinicalRules.js`
- **Single integration surface:** `src/services/api.js` (and `.env`)
- **Contract Source of Truth:** `docs/API_CONTRACT.md`

---

## 4. FastAPI Endpoint Checklist (Per `docs/API_CONTRACT.md`)

- [ ] `POST /api/v1/auth/role-session` — Role switch / OTP session (`mother` | `chw` | `admin`)
- [ ] `POST /api/v1/mothers/self-register` — 3-step passwordless mother onboarding & caregiver link
- [ ] `GET /api/v1/mothers/{mother_id}/dashboard` — Mother profile, pregnancy progress, caregiver badge, vitals & next ANC
- [ ] `POST /api/v1/ai/chat` — LangGraph 7-agent chat with deterministic 8-danger-sign override (`is_emergency_override: true`) & Zero-Rx policy
- [ ] `POST /api/v1/clinical/ocr-parse` — Prescription/report image OCR to structured BP, Hb, Blood Sugar & next visit
- [ ] `POST /api/v1/mothers/{mother_id}/vitals` — Persist confirmed OCR vitals to `vitals_and_labs`
- [ ] `GET /api/v1/mothers/{mother_id}/schedules` & `PATCH /api/v1/schedules/{id}` — ANC & newborn EPI tracker
- [ ] `GET /api/v1/chw/patients` & `POST /api/v1/chw/patients/sync` — Field roster & offline queue sync
- [ ] `POST /api/v1/referrals` — QR-coded digital referral slip generation
- [ ] `GET /api/v1/admin/doctor-view/{mother_id}` & `POST /api/v1/admin/doctor-view/{mother_id}/review` — 360° vitals, SHAP & WHO/DGHS RAG + HITL approval
- [ ] `GET /api/v1/admin/ai-ops` & `PATCH /api/v1/admin/ai-ops/hitl/{hitl_id}` — 7-agent telemetry, execution traces & HITL queue
- [ ] `GET /api/v1/admin/analytics` — Savar Upazila pilot KPIs, risk distribution, union coverage & referral tracker

---

## 5. FastAPI CORS Configuration Example

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="MaaPath AI API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

---

## 6. Non-Negotiable Clinical Safety Invariants (Backend Must Enforce)

1. **Zero Medication Prescribing:** `Care Plan Agent` and `Clinical RAG Agent` must never output drug prescriptions or dosages.
2. **Deterministic 8-Danger-Sign Override:** If any of the 8 standardized danger signs (`heavy_bleeding`, `severe_abdominal_pain`, `severe_headache_vision`, `convulsions`, `high_fever`, `reduced_fetal_movement`, `face_hand_swelling`, `water_break_breathing`) is detected, `Risk Assessment Agent` must bypass LLM generation Latency and immediately trigger `Emergency Agent` (`triage_level: "RED"`, `is_emergency_override: true`, `caregiver_sms_preview`).
