# MaaPath AI — Human-Crafted Design System (`DESIGN_SYSTEM.md`)

> **Core Standard:** Every screen in MaaPath AI must look and feel like an authentic, human-designed Bangladeshi clinical and maternal care product (comparable in clarity and warmth to Apple Health, Praava Health, or an editorial medical guide) — never a generic AI-generated SaaS template.

---

## 1. Anti-AI-Slop Rules (Strictly Forbidden)

To prevent generic, synthetic, or developer-demo aesthetics across all future pages:

1. **No Synthetic Gradients or Glows:**
   - Strictly forbidden: purple/blue neon gradients, glowing background orbs, radial mesh blobs, dark glassmorphism (`backdrop-blur` over dark backgrounds), or heavy drop shadows (`shadow-xl`, `shadow-2xl`).
   - All surfaces use solid, matte editorial finishes.
2. **No Robotic or Developer Badges on Mother Screens:**
   - Strictly forbidden on `/mother`, `/mother/chat`, `/mother/records`, and `/guide`: sparkle icons (`✨`), robot/bot avatars, or badges like `"AI Powered"`, `"RAG Active"`, `"LLM Connected"`, or `"Beta AI"`.
   - Use human, trustworthy language instead: `"ডাক্তার-ভেরিফায়েড গাইড"`, `"মা-পাথ স্বাস্থ্যসঙ্গী"`.
3. **No Generic 3-Column SaaS Card Grids or Bouncy Animations:**
   - Strictly forbidden: uniform 3-column feature cards with centered floating icons, bounce/pulse-glow animations (`animate-bounce`), or decorative pill clutter.
   - Layouts follow purpose-built mobile ergonomics (2×2 tactile action grid for mothers, compact clinical tables/lists for CHWs, clean tabbed workspace for doctors).

---

## 2. Authentic Craft Principles (Mandatory)

### 2.1 Surface & Tactility (Warm Paper Editorial)
- **Canvas:** Warm Alabaster (`#FAF9F6`) — easy on the eyes in bright outdoor daylight, zero clinical coldness.
- **Cards:** Pure White (`#FFFFFF`) with crisp `1px solid #E6E2DA` borders (`border-warm`).
- **Elevation:** Subtle, near-flat hairline elevation only: `0 1px 2px rgba(15, 23, 42, 0.04)`.

### 2.2 Color Discipline — The 90-8-2 Rule
- **90% Neutral Warm Surfaces & Ink:** `#FAF9F6` canvas, `#FFFFFF` cards, `#E6E2DA` borders, `#1E293B` primary ink, `#64748B` muted ink.
- **8% Deep Healing Teal (`#0F766E`):** Trust, calm clinical guidance, primary CTAs, active tabs, and verified badges.
- **2% Soft Terracotta (`#E07A5F`):** Maternal warmth, pregnancy milestone highlights, family-connected highlights.
- **Alert Crimson (`#DC2626`) — Strictly Reserved:** Used **only** for the SOS `১৬২৬৩` button, the 8 standardized danger signs, high-risk (Red) triage status, and the full-screen Emergency Takeover Card. Never use red for ordinary warnings or decorative accents.

### 2.3 Color Token Reference

| Token Name | Hex Value | Usage |
| :--- | :--- | :--- |
| `alabaster` | `#FAF9F6` | Page background canvas |
| `surface` | `#FFFFFF` | Card, modal, and sheet surfaces |
| `border-warm` | `#E6E2DA` | Subtle `1px` card & divider borders |
| `teal-brand` | `#0F766E` | Primary actions, verified clinical trust |
| `terracotta` | `#E07A5F` | Maternal warmth, baby growth highlights |
| `crimson-alert` | `#DC2626` | SOS, 8 danger signs, Red-risk takeover |
| `ink-primary` | `#1E293B` | Headings and primary readable copy |
| `ink-muted` | `#64748B` | Secondary labels, timestamps, metadata |

---

## 3. Bangla Typography & Breathing Room

- **Bangla Text (`font-bn`):** `Hind Siliguri` (weights `400, 500, 600, 700`).
  - Always apply generous line-height: `leading-[1.7]` for body copy and `leading-[1.45]` for headings so Bangla vowel signs (কার-ফলা) and conjuncts (যুক্তবর্ণ) never clip or collide.
- **English & Clinical Numbers (`font-en` + `tabular-nums`):** `Plus Jakarta Sans` (weights `400, 500, 600, 700`).
  - Always use `tabular-nums` (`font-variant-numeric: tabular-nums`) on blood pressure (`118/76`), hemoglobin (`11.2 g/dL`), gestational weeks (`24w`), dates, latencies, and analytics counters.

---

## 4. Mobile-First Ergonomics (Mother & CHW Views)

- **Minimum Touch Target:** All interactive buttons, danger-sign cards, quick-tap prompts, and navigation tiles on mother/CHW views must be at least **`48px–56px` tall** (`min-h-[48px]` / `min-h-[56px]`).
- **Tactile Press Feedback:** Interactive cards and buttons use subtle physical press response (`active:scale-[0.99] transition-transform duration-100`).
- **Zero-Jargon Mother Copy:** Replace clinical terms with plain Bangla:
  - `24 Weeks / Trimester 2` → `"৬ষ্ঠ মাস · ২৪ সপ্তাহ চলছে — আনুমানিক ওজন ~৬০০ গ্রাম · দৈর্ঘ্য ~৩০ সেমি"`
  - `Clinical RAG Verified` → `"ডাক্তার-ভেরিফায়েড গাইড"`
  - `Caregiver Linked` → `"স্বামী: রাফি যুক্ত আছেন"`
