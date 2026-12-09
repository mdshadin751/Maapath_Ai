# MaaPath AI — Maternal & Newborn Safety Navigator

**নিরাপদ মাতৃত্ব ও সুস্থ নবজাতকের জন্য ভয়েস-ফার্স্ট, সহজ বাংলা ও পরিবার-সংযুক্ত স্বাস্থ্যসঙ্গী**

MaaPath AI connects expectant mothers, their families (husband/guardian SMS safety loop), Community Health Workers (CHWs), and hospital physicians across Bangladesh to eliminate the **"Three Delays"** in maternal care.

---

## Key Routes

| Route | Role | Key Capabilities |
| :--- | :--- | :--- |
| `/` | Public Landing | Minimal 5-item header, 3 role entry cards, live Samia Akter mobile preview |
| `/guide` | Maternal Guide | Monthly care stages, nutrition guide, 8 danger signs, interactive hospital bag checklist |
| `/mother/onboarding` | Expectant Mother | 3-step passwordless OTP signup, LMP or 1–9 month picker, caregiver SMS link |
| `/mother` | Expectant Mother | Progress ring, caregiver badge, latest vitals, 2×2 tactile grid, 8-sign Yes/No checker |
| `/mother/chat` | Expectant Mother | Bangla Web Speech voice input, audio playback, deterministic Emergency Takeover Card |
| `/mother/records` | Expectant Mother | Prescription Camera OCR (with 1-click samples) & ANC/EPI vaccination tracker |
| `/chw` | Health Worker (CHW) | 60-sec mother registration, `localStorage` offline sync, risk filter, QR referral slips |
| `/admin` | Doctor & AI Ops | Doctor 360° View (BP/Hb SVG + SHAP + RAG), 7-agent LangGraph Ops + HITL, Savar Analytics |

---

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS, React Router, Lucide Icons
- **Design System:** Warm Daylight Clinical UI (`#FAF9F6` Alabaster, `#0F766E` Deep Healing Teal, `#E07A5F` Soft Terracotta, `#DC2626` Alert Crimson) with `Hind Siliguri` + `Plus Jakarta Sans`
- **Backend Target:** FastAPI + PostgreSQL + LangGraph (see `docs/API_CONTRACT.md` and `docs/BACKEND_HANDOFF.md`)

---

## Local Development

```bash
npm install
npm run dev
```

To verify the production bundle:

```bash
npm run build
```

---

## Connecting the Live FastAPI Backend

Copy `.env.example` to `.env` and switch off mock mode:

```env
VITE_USE_MOCK=false
VITE_API_BASE_URL=http://localhost:8000
```

See [docs/BACKEND_HANDOFF.md](docs/BACKEND_HANDOFF.md) and [docs/API_CONTRACT.md](docs/API_CONTRACT.md) for full backend implementation details.
