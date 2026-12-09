# MaaPath AI — Project Blueprint & Source of Truth

> **Status:** Step 0 Approved Vision Document (Frontend-First Build, Ready for FastAPI + PostgreSQL + LangGraph Backend Integration)

---

## 1. Core Vision & Problem Context

**MaaPath AI** is a **Maternal & Newborn Safety Navigator** built for Bangladesh to connect expectant mothers, their families (husband/guardian), Community Health Workers (CHWs), and doctors/hospitals.

In Bangladesh, maternal mortality is heavily driven by the **"Three Delays"**:
1. Delay in deciding to seek care (recognizing danger signs)
2. Delay in reaching a health facility
3. Delay in receiving adequate medical care at the facility

**Product Philosophy:**
MaaPath AI must **not** look or feel like a complex developer dashboard or generic admin portal for mothers. For everyday and rural mothers, it is a **voice-first, plain-Bangla, family-connected (husband/guardian linked) health companion**.

---

## 2. Target Users & Role Structure

| Role | Primary Context | Core Needs | Primary Routes |
| :--- | :--- | :--- | :--- |
| **Expectant Mother & Family** | Mobile-first, low-literacy friendly, Bangla-first, voice-driven | Easy growth tracking, Bangla voice Q&A, instant red-flag emergency escalation, prescription/report capture, ANC & EPI schedules | `/mother`, `/mother/chat`, `/mother/records`, `/guide` |
| **Community Health Worker (CHW)** | Field visits, low/intermittent connectivity | 60-second mother registration, vitals entry, offline save & sync, risk-stratified mother list, missed checkup alerts, QR referral slips | `/chw` |
| **Doctor & AI Ops / Admin** | Clinical review, multi-agent observability, pilot oversight | 360° patient view with SHAP & RAG citations, 7-agent LangGraph monitoring + HITL queue, Upazila pilot analytics | `/admin` |
| **Public / First-Time Visitor** | Discovery & immediate role entry or SOS access | Minimal landing page with role entry cards, live mother preview, quick guide, emergency `16263` access | `/`, `/guide` |

---

## 3. Design System & UX Principles

### 3.1 Color Palette — Warm, Calm & Daylight-First Healthcare UI
No dark mode default. High legibility under bright daylight and calm emotional tone:
- **Primary Background (Warm Alabaster):** `#FAF9F6`
- **Card Surface (Pure White):** `#FFFFFF` with soft border `#E5E7EB`
- **Primary Brand Color (Deep Healing Teal):** `#0F766E`
- **Warm Accent (Soft Terracotta):** `#E07A5F`
- **Emergency / Danger Alert (Alert Crimson):** `#DC2626`

### 3.2 Typography
- **Bangla UI & Body:** `Hind Siliguri`
- **English & Numeric Values:** `Plus Jakarta Sans`

### 3.3 Zero Medical Jargon Policy (Mother-Facing UI)
Mother-facing screens must **never** expose technical or clinical jargon such as `Clinical RAG`, `LMP-to-EDD`, `Trimester`, or `Register a Mother`.
- Use warm, everyday Bangla instead:
  - e.g., `"৬ষ্ঠ মাস · ২৪ সপ্তাহ চলছে — আনুমানিক ওজন ~৬০০ গ্রাম · দৈর্ঘ্য ~৩০ সেমি"`
  - e.g., `"ডাক্তার-ভেরিফায়েড গাইড"`

### 3.4 Bilingual Support
- **Default language:** Bangla (`bn`)
- **Top-bar toggle:** `বাংলা / EN` accessible globally so users/demos can switch smoothly between Bangla and English.

---

## 4. Application Architecture & Clean Routes

All functionality is cleanly separated into 4 role-based sections rather than crowded onto a single page:

### 4.1 Minimal Landing Page (`/`) & Separate Maternal Guide (`/guide`)
- **Minimal Top Header (5 items only):**
  1. `MaaPath AI` logo
  2. কীভাবে কাজ করে (How it works)
  3. গর্ভকালীন গাইড (Maternal Guide → `/guide`)
  4. `বাংলা / EN` language toggle
  5. Red SOS `১৬২৬৩` button
- **Hero Section:**
  - Left/Main: **3 Role Entry Cards**:
    1. **(১) আমি একজন মা** → `/mother`
    2. **(২) স্বাস্থ্যকর্মী (CHW)** → `/chw`
    3. **(৩) ডাক্তার ও অ্যাডমিন** → `/admin`
  - Right: Mobile phone frame displaying a **live interactive preview** of a sample mother (**সামিয়া আক্তার, ২৪ সপ্তাহ**).
- **Separate Maternal Guide (`/guide`):**
  - Detailed pregnancy nutrition, ANC checkup overview, and hospital bag preparation checklist in simple, doctor-verified Bangla.

### 4.2 Mother's Mobile-First App (`/mother`, `/mother/chat`, `/mother/records`)
- **Top Context & Status Area (`/mother`):**
  - Mother's name + **"স্বামী: রাফি যুক্ত আছেন"** (Family-connected badge)
  - Baby growth card (size comparison in simple Bangla, e.g., ২৪ সপ্তাহ) & next checkup reminder card
- **Core Navigation — 4 Large Action Buttons in a 2×2 Grid:**
  1. **কথা বলে জানুন (Bangla Voice AI)** (`/mother/chat`):
     - Browser **Web Speech API** Bangla voice input (`bn-BD` / speech recognition fallback handling)
     - Audio playback of responses ("শুনুন" button via SpeechSynthesis / audio output)
     - Quick-tap common questions in everyday Bangla
  2. **বিপদচিহ্ন ও জরুরি সাহায্য (Red-Flag & SOS):**
     - Interactive checker & immediate SOS access covering the **8 Standardized Danger Signs** (see Section 5)
  3. **রিপোর্ট ও প্রেসক্রিপশন রাখুন (Camera OCR)** (`/mother/records`):
     - Upload prescription/report image + **1-click Sample Prescription demo**
     - Auto-parses and saves **BP (রক্তচাপ)**, **Hemoglobin (হিমোগ্লোবিন)**, and **Next Visit Date (পরবর্তী ভিজিট)**
  4. **চেকআপ ও টিকার সূচি (ANC & EPI):**
     - Upcoming ANC checkup timeline + post-birth newborn **EPI vaccination tracker**

### 4.3 Community Health Worker Portal (`/chw`)
- **60-Second Mother Registration (`Register a Mother`)** & **Vitals Entry**
- **Offline-First Simulation:**
  - Save records to `localStorage` when offline
  - Visual offline/online status indicator + sync simulation when back online
- **Risk-Stratified Mother List:**
  - Filterable by **Red** (High Risk), **Yellow** (Moderate/Attention), **Green** (Normal)
  - Missed checkup alerts
- **Digital Referral Slip Generator:**
  - Generates a **QR-coded digital referral slip** for high-risk mothers to accelerate hospital intake (addressing Delay #3)

### 4.4 Doctor & AI Command Center (`/admin`)
Single route with **3 clean tabs**:
- **Tab 1 — Doctor 360° View:**
  - Complete patient history & vitals timeline
  - Computed Risk Score
  - **Explainable AI (SHAP factors)** showing top risk contributors
  - **WHO / DGHS RAG citations** backing clinical guidance
- **Tab 2 — AI Ops (LangGraph Monitoring):**
  - Live status, latency, and execution logs for the **7 Specialized Backend Agents**:
    1. `Intake`
    2. `Risk Assessment`
    3. `Clinical RAG`
    4. `Emergency`
    5. `Care Plan`
    6. `Referral`
    7. `Follow-up`
  - **Human-in-the-Loop (HITL) Review Queue** for flagged cases
- **Tab 3 — Pilot Analytics:**
  - Pilot Upazila metrics (e.g., **সাভার / Savar**): ANC coverage, high-risk trend, and referral completion status

---

## 5. Clinical Safety Rules & Standardized Danger Signs

### 5.1 Non-Negotiable Clinical Safety Rule
- **No Prescribing:** The AI must **never** prescribe medications or dosages.
- **Immediate Emergency Takeover:** If a mother mentions or selects **any of the 8 standardized danger signs** in chat or voice, normal chat is immediately halted and replaced by a full-screen red **Emergency Takeover Card** containing:
  - Direct **`১৬২৬৩`** emergency call button
  - Nearest recommended hospital / emergency facility info
  - Live preview of the urgent **SMS alert sent to her husband (রাফি)**

### 5.2 The 8 Standardized Danger Signs (অভিন্ন ৮টি বিপদচিহ্ন)
Used consistently across Mother SOS, Voice/Chat red-flag detection, CHW triage, and Emergency Takeover:
1. অতিরিক্ত রক্তপাত (Heavy vaginal bleeding)
2. তীব্র পেটব্যথা (Severe abdominal pain)
3. তীব্র মাথাব্যথা / ঝাপসা দেখা (Severe headache / blurred vision)
4. খিঁচুনি (Convulsions / seizures)
5. অতিরিক্ত জ্বর (High fever)
6. বাচ্চার নড়াচড়া কমে যাওয়া (Reduced fetal movement)
7. মুখ / হাত-পা ফোলা (Swelling of face, hands, or feet)
8. পানি ভাঙা / শ্বাসকষ্ট (Water breaking prematurely / difficulty breathing)

---

## 6. Tech Stack & Backend Handoff Architecture

### 6.1 Frontend Stack
- **Framework:** React + Vite
- **Styling:** Tailwind CSS (configured with Warm Alabaster/Teal/Terracotta/Crimson tokens + `Hind Siliguri` & `Plus Jakarta Sans`)
- **Routing:** Clean route structure (`/`, `/guide`, `/mother`, `/mother/chat`, `/mother/records`, `/chw`, `/admin`)

### 6.2 Decoupled Data Layer (`src/services/api.js`)
- **Strict Rule:** Zero mock data hardcoded inside UI components or pages.
- All data fetching and mutations flow through a centralized `src/services/api.js` service layer.
- `api.js` exposes a `USE_MOCK_DATA` toggle:
  - `USE_MOCK_DATA = true`: Serves structured, realistic demo data from `src/data/mockData.js` (and `localStorage` persistence for CHW offline sync / OCR / registrations).
  - `USE_MOCK_DATA = false`: Routes requests to the FastAPI backend (`VITE_API_BASE_URL`) without changing UI components.
- **`docs/API_CONTRACT.md`:** Documents every endpoint, request payload, and response schema expected from the FastAPI + PostgreSQL + LangGraph backend so teammates can implement and plug in the live backend seamlessly.

---

## 7. Phased Implementation Roadmap

- **Step 0 (Current):** Align on project vision & create `docs/PROJECT_BLUEPRINT.md`.
- **Step 1:** Project Setup (React + Vite + Tailwind CSS), Design System tokens & fonts, bilingual i18n foundation, `src/data/mockData.js`, `src/services/api.js`, and `docs/API_CONTRACT.md`.
- **Step 2:** Minimal Landing Page (`/`) with live Samia Akter phone preview & Maternal Guide (`/guide`).
- **Step 3:** Mother's Mobile-First App (`/mother`, `/mother/chat`, `/mother/records`) including Bangla Voice AI, 8-sign Red-Flag SOS, Emergency Takeover Card, Camera OCR demo, and ANC/EPI tracker.
- **Step 4:** CHW Portal (`/chw`) with 60-sec registration, vitals, `localStorage` offline sync, risk filtering, and QR digital referral slip.
- **Step 5:** Doctor & AI Command Center (`/admin`) with Doctor 360° View (SHAP + WHO/DGHS RAG), 7-Agent LangGraph Ops + HITL queue, and Savar Pilot Analytics.
- **Step 6:** End-to-end polish, bilingual QA (`bn` / `en`), responsive checks, and production build verification.
