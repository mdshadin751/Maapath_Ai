import {
  DANGER_SIGNS,
  EMERGENCY_HOTLINE,
  detectDangerSignsFromText,
} from '../constants/clinicalRules';
import { toBnDigits } from '../utils/locale';
import {
  MOCK_AI_OPS,
  MOCK_AMBULANCES,
  MOCK_CHW_PATIENTS,
  MOCK_CHW_PROFILE,
  MOCK_DEFAULT_BIRTH_PREP,
  MOCK_DEFAULT_MOOD_BY_MOTHER,
  MOCK_DOCTOR_360_BY_MOTHER,
  MOCK_MOOD_OPTIONS,
  MOCK_MOTHER_DASHBOARD,
  MOCK_OCR_SAMPLES,
  MOCK_PILOT_ANALYTICS,
  MOCK_SAFE_CHAT_TOPICS,
  MOCK_SCHEDULES,
  PRIMARY_MOTHER_ID,
} from '../data/mockData';

/**
 * Toggle between built-in realistic mock data (demo mode) and live FastAPI backend.
 * To connect the live FastAPI + PostgreSQL + LangGraph backend, set in .env:
 *   VITE_USE_MOCK=false
 *   VITE_API_BASE_URL=http://localhost:8000
 */
export const USE_MOCK_DATA = import.meta.env.VITE_USE_MOCK !== 'false';
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

const STORAGE_KEYS = {
  ACTIVE_MOTHER_ID: 'maapath_active_mother_id_v1',
  REGISTERED_MOTHERS: 'maapath_registered_mothers_v1',
  NEWBORN_MODE_MAP: 'maapath_newborn_mode_map_v1',
  MOTHER_VITALS_MAP: 'maapath_mother_vitals_map_v1',
  OCR_RECORDS_MAP: 'maapath_ocr_records_map_v1',
  SCHEDULES_MAP: 'maapath_schedules_map_v1',
  CHW_PATIENTS: 'maapath_chw_patients_v1',
  CHW_OFFLINE_QUEUE: 'maapath_chw_offline_queue_v1',
  REFERRALS: 'maapath_referrals_v1',
  HITL_STATUS: 'maapath_hitl_status_v1',
  MOOD_MAP: 'maapath_mood_map_v1',
  KICK_MAP: 'maapath_kick_map_v1',
  BIRTH_PREP_MAP: 'maapath_birth_prep_map_v1',
};

function simulateNetworkLatency() {
  const ms = 250 + Math.floor(Math.random() * 200);
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted browser contexts
  }
}

async function requestApi(path, options = {}) {
  const url = `${API_BASE_URL}${path}`;
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`API ${response.status}: ${errorText || response.statusText}`);
  }

  return response.json();
}

/**
 * POST /api/v1/auth/role-session
 */
export async function createRoleSession({ role = 'mother', phone = '', otpCode = '' } = {}) {
  if (!USE_MOCK_DATA) {
    return requestApi('/api/v1/auth/role-session', {
      method: 'POST',
      body: JSON.stringify({ role, phone, otp_code: otpCode }),
    });
  }

  await simulateNetworkLatency();
  const roleUsers = {
    mother: {
      id: PRIMARY_MOTHER_ID,
      name_bn: MOCK_MOTHER_DASHBOARD.mother.name_bn,
      name_en: MOCK_MOTHER_DASHBOARD.mother.name_en,
      upazila: 'Savar, Dhaka',
    },
    chw: {
      id: MOCK_CHW_PROFILE.id,
      name_bn: MOCK_CHW_PROFILE.name_bn,
      name_en: MOCK_CHW_PROFILE.name_en,
      upazila: 'Savar & Dhamrai',
    },
    admin: {
      id: 'DOC-SVR-004',
      name_bn: 'ডা. ফারহানা ইয়াসমিন',
      name_en: 'Dr. Farhana Yasmin',
      upazila: 'Savar Upazila Health Complex',
    },
  };

  return {
    session_token: `sess_mock_${role}_${Date.now()}`,
    role,
    user: roleUsers[role] || roleUsers.mother,
  };
}

const BN_MONTH_ORDINALS = [
  '১ম মাস',
  '২য় মাস',
  '৩য় মাস',
  '৪র্থ মাস',
  '৫ম মাস',
  '৬ষ্ঠ মাস',
  '৭ম মাস',
  '৮ম মাস',
  '৯ম মাস',
];

const EN_MONTH_ORDINALS = [
  '1st Month',
  '2nd Month',
  '3rd Month',
  '4th Month',
  '5th Month',
  '6th Month',
  '7th Month',
  '8th Month',
  '9th Month',
];

function formatDateBn(isoDate) {
  if (!isoDate) return 'শীঘ্রই';
  const monthsBn = [
    'জানুয়ারি',
    'ফেব্রুয়ারি',
    'মার্চ',
    'এপ্রিল',
    'মে',
    'জুন',
    'জুলাই',
    'আগস্ট',
    'সেপ্টেম্বর',
    'অক্টোবর',
    'নভেম্বর',
    'ডিসেম্বর',
  ];
  const digitsBn = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  const toBnNum = (val) =>
    String(val)
      .split('')
      .map((ch) => (ch >= '0' && ch <= '9' ? digitsBn[Number(ch)] : ch))
      .join('');

  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return `${toBnNum(d.getDate())} ${monthsBn[d.getMonth()]} ${toBnNum(d.getFullYear())}`;
}

export function buildPregnancySummary({ dateMode = 'lmp', lmpDate = '', approxMonth = 5 } = {}) {
  const today = new Date();
  let weeks = 20;
  let edd = new Date(today.getTime() + 140 * 24 * 60 * 60 * 1000);

  if (dateMode === 'lmp' && lmpDate) {
    const lmp = new Date(lmpDate);
    if (!Number.isNaN(lmp.getTime())) {
      const diffWeeks = Math.floor((today.getTime() - lmp.getTime()) / (1000 * 60 * 60 * 24 * 7));
      weeks = Math.max(4, Math.min(40, diffWeeks));
      edd = new Date(lmp.getTime() + 280 * 24 * 60 * 60 * 1000);
    }
  } else {
    const m = Math.max(1, Math.min(9, Number(approxMonth) || 5));
    weeks = Math.min(40, m * 4);
    const remainingWeeks = Math.max(1, 40 - weeks);
    edd = new Date(today.getTime() + remainingWeeks * 7 * 24 * 60 * 60 * 1000);
  }

  const monthIdx = Math.max(0, Math.min(8, Math.ceil(weeks / 4.35) - 1));
  const eddIso = edd.toISOString().slice(0, 10);

  let growthBn = 'প্রাথমিক অঙ্গ ও হৃৎস্পন্দন গড়ে উঠছে';
  let growthEn = 'Early organs & heartbeat are forming';
  let milestoneBn = 'প্রথম চেকআপ করান, পুষ্টিকর খাবার খান ও পর্যাপ্ত বিশ্রাম নিন।';
  let milestoneEn = 'Complete your first ANC checkup, eat nutritious meals, and rest well.';

  if (weeks >= 13 && weeks <= 27) {
    const estWeight = Math.round(60 + (weeks - 13) * 50);
    const estLength = Math.round(12 + (weeks - 13) * 1.6);
    growthBn = `আনুমানিক ওজন ~${toBnDigits(estWeight)} গ্রাম · দৈর্ঘ্য ~${toBnDigits(estLength)} সেমি`;
    growthEn = `Est. weight ~${estWeight} g · Length ~${estLength} cm`;
    milestoneBn =
      'এই সময়ে বাচ্চা আপনার কণ্ঠস্বর ও বাইরের শব্দ শুনতে পায় এবং নড়াচড়া স্পষ্ট বোঝা যায়।';
    milestoneEn =
      'At this stage, your baby can hear your voice and external sounds, and movements feel clearer.';
  } else if (weeks >= 28) {
    const estWeightKg = (1.1 + (weeks - 28) * 0.19).toFixed(1);
    const estLength = Math.round(37 + (weeks - 28) * 1.1);
    growthBn = `আনুমানিক ওজন ~${toBnDigits(estWeightKg)} কেজি · দৈর্ঘ্য ~${toBnDigits(estLength)} সেমি`;
    growthEn = `Est. weight ~${estWeightKg} kg · Length ~${estLength} cm`;
    milestoneBn =
      'বাচ্চার ওজন ও ফুসফুস দ্রুত পরিপক্ব হচ্ছে। প্রতিদিন নড়াচড়া খেয়াল করুন এবং হসপিটাল ব্যাগ প্রস্তুত রাখুন।';
    milestoneEn =
      'Your baby’s weight and lungs are maturing rapidly. Track daily movements and keep your hospital bag ready.';
  }

  return {
    gestational_weeks: weeks,
    month_label_bn: `${BN_MONTH_ORDINALS[monthIdx]} · ${toBnDigits(weeks)} সপ্তাহ চলছে`,
    month_label_en: `${EN_MONTH_ORDINALS[monthIdx]} · Week ${weeks}`,
    growth_summary_bn: growthBn,
    growth_summary_en: growthEn,
    milestone_bn: milestoneBn,
    milestone_en: milestoneEn,
    edd_date: eddIso,
    edd_label_bn: formatDateBn(eddIso),
    edd_label_en: edd.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
  };
}

export function getActiveMotherId() {
  return readStorage(STORAGE_KEYS.ACTIVE_MOTHER_ID, PRIMARY_MOTHER_ID);
}

export function setActiveMotherId(motherId) {
  writeStorage(STORAGE_KEYS.ACTIVE_MOTHER_ID, motherId || PRIMARY_MOTHER_ID);
}

export function hasCustomOnboardedMother() {
  const registered = readStorage(STORAGE_KEYS.REGISTERED_MOTHERS, {});
  return Object.keys(registered).length > 0;
}

export function getAvailableMotherProfiles() {
  const registered = readStorage(STORAGE_KEYS.REGISTERED_MOTHERS, {});
  const customList = Object.values(registered).map((d) => ({
    id: d.mother.id,
    name_bn: d.mother.name_bn,
    name_en: d.mother.name_en,
    weeks: d.pregnancy.gestational_weeks,
    isDemo: false,
  }));
  return [
    ...customList,
    {
      id: PRIMARY_MOTHER_ID,
      name_bn: MOCK_MOTHER_DASHBOARD.mother.name_bn,
      name_en: MOCK_MOTHER_DASHBOARD.mother.name_en,
      weeks: MOCK_MOTHER_DASHBOARD.pregnancy.gestational_weeks,
      isDemo: true,
    },
  ];
}

/**
 * POST /api/v1/mothers/self-register
 */
export async function registerMotherSelf(payload) {
  if (!USE_MOCK_DATA) {
    return requestApi('/api/v1/mothers/self-register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  await simulateNetworkLatency();
  const registeredMap = readStorage(STORAGE_KEYS.REGISTERED_MOTHERS, {});
  const existingChwPatients = readStorage(STORAGE_KEYS.CHW_PATIENTS, MOCK_CHW_PATIENTS);

  const motherId = `MP-BD-2026-${520 + Object.keys(registeredMap).length}`;
  const pregnancy = buildPregnancySummary({
    dateMode: payload.date_mode,
    lmpDate: payload.lmp_date,
    approxMonth: payload.approx_month,
  });

  const relationLabels = {
    husband: { bn: 'স্বামী', en: 'Husband' },
    mother_in_law: { bn: 'মা/শাশুড়ি', en: 'Mother/Mother-in-law' },
    sister_other: { bn: 'বোন/অভিভাবক', en: 'Sister/Guardian' },
  };
  const rel = relationLabels[payload.caregiver?.relation] || relationLabels.husband;
  const caregiverName = payload.caregiver?.name_bn?.trim() || 'অভিভাবক';
  const caregiverFirst = caregiverName.split(' ')[0];

  const locationBn = payload.location_bn?.trim() || 'সাভার, ঢাকা';
  const facilityBn = `${locationBn.split(',')[0].trim()} উপজেলা স্বাস্থ্য কমপ্লেক্স`;
  const facilityEn = `${locationBn.split(',')[0].trim()} Upazila Health Complex`;

  const nextVisitDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  const nextVisitIso = nextVisitDate.toISOString().slice(0, 10);

  const dashboard = {
    mother: {
      id: motherId,
      name_bn: payload.name_bn.trim(),
      name_en: payload.name_bn.trim(),
      age: Number(payload.age) || 24,
      phone: payload.phone.trim(),
      blood_group: payload.blood_group || 'অজানা',
      location_bn: locationBn,
      location_en: locationBn,
      triage_level: 'GREEN',
    },
    pregnancy,
    caregiver: {
      name_bn: caregiverName,
      name_en: caregiverName,
      relation_bn: rel.bn,
      relation_en: rel.en,
      phone: payload.caregiver?.phone?.trim() || payload.phone.trim(),
      sms_opt_in: payload.caregiver?.sms_opt_in !== false,
      is_linked: true,
      badge_bn: `${rel.bn}: ${caregiverFirst} যুক্ত আছেন`,
      badge_en: `${rel.en}: ${caregiverFirst} Connected`,
    },
    latest_vitals: {
      bp: null,
      systolic_bp: null,
      diastolic_bp: null,
      hemoglobin_g_dl: null,
      blood_sugar_mmol: null,
      recorded_at: null,
      recorded_label_bn: 'এখনো মাপা হয়নি',
      recorded_label_en: 'Not measured yet',
    },
    next_checkup: {
      id: `sch_${motherId}_01`,
      title_bn: 'আগামী গর্ভকালীন চেকআপ',
      title_en: 'Upcoming Antenatal Checkup',
      due_date: nextVisitIso,
      date_label_bn: formatDateBn(nextVisitIso),
      date_label_en: nextVisitDate.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      facility_bn: facilityBn,
      facility_en: facilityEn,
    },
    nearest_hospital: {
      name_bn: facilityBn,
      name_en: facilityEn,
      distance_bn: '২.৫ কিমি',
      distance_en: '2.5 km',
      emergency_phone: '16263',
    },
  };

  registeredMap[motherId] = dashboard;
  writeStorage(STORAGE_KEYS.REGISTERED_MOTHERS, registeredMap);
  writeStorage(STORAGE_KEYS.ACTIVE_MOTHER_ID, motherId);

  // Also add newly self-registered mother into CHW roster so the entire system stays connected
  const chwEntry = {
    id: motherId,
    name_bn: dashboard.mother.name_bn,
    name_en: dashboard.mother.name_en,
    age: dashboard.mother.age,
    phone: dashboard.mother.phone,
    blood_group: dashboard.mother.blood_group,
    husband_name_bn: `${caregiverName} (${rel.bn})`,
    husband_name_en: `${caregiverName} (${rel.en})`,
    husband_phone: dashboard.caregiver.phone,
    gestational_weeks: pregnancy.gestational_weeks,
    upazila_bn: locationBn,
    upazila_en: locationBn,
    bp: 'এখনো মাপা হয়নি',
    systolic_bp: null,
    diastolic_bp: null,
    hemoglobin_g_dl: null,
    triage_level: 'GREEN',
    missed_checkup: false,
    last_visit_date: new Date().toISOString().slice(0, 10),
    danger_signs: [],
  };

  writeStorage(STORAGE_KEYS.CHW_PATIENTS, [chwEntry, ...existingChwPatients]);

  return {
    mother_id: motherId,
    dashboard,
  };
}

/**
 * Quick OTP login for returning mothers.
 */
export async function loginMotherByPhone(phone = '') {
  if (!USE_MOCK_DATA) {
    return requestApi('/api/v1/auth/role-session', {
      method: 'POST',
      body: JSON.stringify({ role: 'mother', phone }),
    });
  }

  await simulateNetworkLatency();
  const cleanDigits = String(phone)
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/\D/g, '');

  const registeredMap = readStorage(STORAGE_KEYS.REGISTERED_MOTHERS, {});
  const matched = Object.values(registeredMap).find((dash) => {
    const pDigits = String(dash.mother?.phone || '').replace(/\D/g, '');
    return pDigits && pDigits === cleanDigits;
  });

  const targetId = matched ? matched.mother.id : PRIMARY_MOTHER_ID;
  setActiveMotherId(targetId);
  return {
    mother_id: targetId,
    matched_registered: Boolean(matched),
  };
}

export function setMotherNewbornMode(motherId, isNewborn) {
  const targetId = motherId || getActiveMotherId();
  const map = readStorage(STORAGE_KEYS.NEWBORN_MODE_MAP, {});
  map[targetId] = Boolean(isNewborn);
  writeStorage(STORAGE_KEYS.NEWBORN_MODE_MAP, map);
  return Boolean(isNewborn);
}

/**
 * GET /api/v1/mothers/{mother_id}/dashboard
 */
export async function getMotherDashboard(motherId) {
  const targetId = motherId || getActiveMotherId();
  if (!USE_MOCK_DATA) {
    return requestApi(`/api/v1/mothers/${targetId}/dashboard`);
  }

  await simulateNetworkLatency();
  const registeredMap = readStorage(STORAGE_KEYS.REGISTERED_MOTHERS, {});
  const baseDashboard = registeredMap[targetId] || MOCK_MOTHER_DASHBOARD;

  const vitalsMap = readStorage(STORAGE_KEYS.MOTHER_VITALS_MAP, {});
  const savedVitals = vitalsMap[baseDashboard.mother.id];
  const newbornMap = readStorage(STORAGE_KEYS.NEWBORN_MODE_MAP, {});
  const isNewbornMode = Boolean(newbornMap[baseDashboard.mother.id]);

  return {
    ...baseDashboard,
    is_newborn_mode: isNewbornMode,
    latest_vitals: savedVitals || baseDashboard.latest_vitals,
  };
}

/**
 * POST /api/v1/ai/chat
 * Enforces zero-prescription invariant & immediate Emergency Takeover on any of the 8 danger signs.
 */
export async function sendAiChat({
  motherId = PRIMARY_MOTHER_ID,
  message = '',
  language = 'bn',
  inputMode = 'text',
  selectedDangerSigns = [],
} = {}) {
  if (!USE_MOCK_DATA) {
    return requestApi('/api/v1/ai/chat', {
      method: 'POST',
      body: JSON.stringify({
        mother_id: motherId,
        message,
        language,
        input_mode: inputMode,
        selected_danger_signs: selectedDangerSigns,
      }),
    });
  }

  await simulateNetworkLatency();
  const matchedSigns = detectDangerSignsFromText(message, selectedDangerSigns);

  if (matchedSigns.length > 0) {
    const signNamesBn = matchedSigns.map((s) => s.title_bn).join(', ');
    const signNamesEn = matchedSigns.map((s) => s.title_en).join(', ');
    const registeredMap = readStorage(STORAGE_KEYS.REGISTERED_MOTHERS, {});
    const activeDashboard = registeredMap[motherId || getActiveMotherId()] || MOCK_MOTHER_DASHBOARD;
    const motherName = activeDashboard.mother.name_bn;
    const caregiver = activeDashboard.caregiver;
    const hospital = activeDashboard.nearest_hospital;

    return {
      triage_level: 'RED',
      is_emergency_override: true,
      detected_danger_signs: matchedSigns.map((s) => s.id),
      reply_bn: `সতর্কতা: আপনার উল্লেখ করা লক্ষণ (${signNamesBn}) জরুরি বিপদচিহ্নের মধ্যে পড়ে। কোনো দেরি না করে এখনই ১৬২৬৩ নম্বরে কল করুন অথবা ${hospital.name_bn}-এ যান।`,
      reply_en: `Urgent Alert: The symptom (${signNamesEn}) is a maternal danger sign. Call ${EMERGENCY_HOTLINE} immediately or go to ${hospital.name_en}.`,
      citations: [
        {
          source: 'DGHS Bangladesh Maternal Health Standard Protocol',
          section: '8 Maternal Danger Signs — Immediate Escalation',
        },
        {
          source: 'WHO ANC Guidelines (2016)',
          section: 'Emergency Referral Criteria',
        },
      ],
      caregiver_sms_preview: {
        recipient_name: caregiver.name_bn,
        recipient_phone: caregiver.phone,
        message_bn: `[MaaPath জরুরি সতর্কতা] ${motherName}-এর জরুরি বিপদচিহ্ন (${signNamesBn}) শনাক্ত হয়েছে। অনুগ্রহ করে দ্রুত ${hospital.name_bn}-এ নিয়ে যান। জরুরি কল: ১৬২৬৩`,
        nearest_facility_bn: `${hospital.name_bn} (দূরত্ব ${hospital.distance_bn})`,
        hotline: EMERGENCY_HOTLINE,
      },
      agent_trace: {
        trace_id: `tr_lg_${Date.now().toString().slice(-5)}`,
        agents_invoked: ['Intake Agent', 'Risk Assessment Agent', 'Emergency Agent', 'Referral Agent'],
        total_latency_ms: 310,
      },
    };
  }

  const normalized = String(message).toLowerCase();

  // Check emotional distress / anxiety after clearing the 8 urgent medical danger signs
  const emotionalKeywords = [
    'ভয়',
    'দুশ্চিন্তা',
    'মন খারাপ',
    'কান্না',
    'ঘুম হচ্ছে না',
    'অস্থির',
    'টেনশন',
    'scared',
    'anxious',
    'sad',
    'cry',
    'stress',
    'sleep',
  ];
  const isEmotionalDistress = emotionalKeywords.some((kw) =>
    normalized.includes(kw.toLowerCase())
  );

  if (isEmotionalDistress) {
    return {
      triage_level: 'GREEN',
      is_emergency_override: false,
      emotional_support: true,
      detected_danger_signs: [],
      reply_bn:
        'আপনার মনের কথা বলার জন্য ধন্যবাদ। গর্ভাবস্থায় শরীরের পরিবর্তনের সাথে মন অস্থির হওয়া বা দুশ্চিন্তা আসা খুবই স্বাভাবিক—আপনি একা নন। নিচের ১-মিনিটের শান্ত শ্বাস-প্রশ্বাস ব্যায়ামটি করে দেখুন এবং আপনার স্বামী বা প্রিয়জনের সাথে মনের কথা ভাগ করে নিন।',
      reply_en:
        'Thank you for sharing how you feel. Feeling anxious or overwhelmed during pregnancy is completely natural—you are not alone. Try the 1-minute calm breathing exercise below and talk openly with your husband or loved one.',
      citations: [
        {
          source: 'WHO Maternal Mental Health Guide',
          section: 'Antenatal Emotional Support',
        },
      ],
      caregiver_sms_preview: null,
      agent_trace: {
        trace_id: `tr_lg_${Date.now().toString().slice(-5)}`,
        agents_invoked: ['Intake Agent', 'Care Plan Agent'],
        total_latency_ms: 280,
      },
    };
  }

  const matchedTopic = MOCK_SAFE_CHAT_TOPICS.find((topic) =>
    topic.keywords.some((kw) => normalized.includes(kw.toLowerCase()))
  );

  if (matchedTopic) {
    return {
      triage_level: 'GREEN',
      is_emergency_override: false,
      detected_danger_signs: [],
      reply_bn: matchedTopic.reply_bn,
      reply_en: matchedTopic.reply_en,
      citations: matchedTopic.citations,
      caregiver_sms_preview: null,
      agent_trace: {
        trace_id: `tr_lg_${Date.now().toString().slice(-5)}`,
        agents_invoked: ['Intake Agent', 'Clinical RAG Agent', 'Care Plan Agent'],
        total_latency_ms: 340,
      },
    };
  }

  return {
    triage_level: 'GREEN',
    is_emergency_override: false,
    detected_danger_signs: [],
    reply_bn:
      'ধন্যবাদ। গর্ভাবস্থায় নিয়মিত পুষ্টিকর খাবার, পর্যাপ্ত বিশ্রাম ও সময়মতো চেকআপ খুব জরুরি। মনে রাখবেন, আমরা কোনো ওষুধ লিখে দিই না—শরীরে কোনো অস্বস্তি বা ৮টি বিপদচিহ্নের কোনোটি দেখা দিলে দেরি না করে ডাক্তারের পরামর্শ নিন বা ১৬২৬৩ নম্বরে কল করুন।',
    reply_en:
      'Thank you for sharing. Regular nutritious meals, adequate rest, and timely ANC checkups are essential. Please note we never prescribe medication—if you experience discomfort or any of the 8 danger signs, contact a doctor or call 16263 immediately.',
    citations: [
      {
        source: 'DGHS Safe Motherhood & ANC Guide',
        section: 'General Maternal Counselling',
      },
    ],
    caregiver_sms_preview: null,
    agent_trace: {
      trace_id: `tr_lg_${Date.now().toString().slice(-5)}`,
      agents_invoked: ['Intake Agent', 'Clinical RAG Agent', 'Care Plan Agent'],
      total_latency_ms: 295,
    },
  };
}

export function getOcrSamples() {
  return MOCK_OCR_SAMPLES;
}

export function getSavedOcrRecords(motherId) {
  const targetId = motherId || getActiveMotherId();
  const recordsMap = readStorage(STORAGE_KEYS.OCR_RECORDS_MAP, {});
  if (recordsMap[targetId]) {
    return recordsMap[targetId];
  }
  if (targetId === PRIMARY_MOTHER_ID) {
    return [
      {
        record_id: 'vtl_initial_01',
        title_bn: 'প্রাথমিক চেকআপ রেকর্ড (CHW / ক্লিনিক)',
        title_en: 'Baseline ANC Record (CHW / Clinic)',
        doctor_name_bn: MOCK_OCR_SAMPLES[0].doctor_name_bn,
        doctor_name_en: MOCK_OCR_SAMPLES[0].doctor_name_en,
        saved_at: '2026-12-03T10:30:00+06:00',
        parsed_data: {
          ...MOCK_OCR_SAMPLES[0].parsed_data,
          prescribed_medicines: [],
        },
      },
    ];
  }
  return [];
}

/**
 * POST /api/v1/clinical/ocr-parse
 */
export async function parseClinicalOcr({
  motherId,
  sampleId = 'rx_sample_1',
  imageBase64 = null,
  fileName = '',
} = {}) {
  const targetId = motherId || getActiveMotherId();
  if (!USE_MOCK_DATA) {
    return requestApi('/api/v1/clinical/ocr-parse', {
      method: 'POST',
      body: JSON.stringify({
        mother_id: targetId,
        sample_id: sampleId,
        image_base64: imageBase64,
      }),
    });
  }

  await simulateNetworkLatency();
  const selectedSample =
    MOCK_OCR_SAMPLES.find((s) => s.sample_id === sampleId) || MOCK_OCR_SAMPLES[0];

  const p = selectedSample.parsed_data;
  const sys = Number(p.systolic_bp || 118);
  const dia = Number(p.diastolic_bp || 76);
  const hb = Number(p.hemoglobin_g_dl || 11.2);

  const plainSummaryBn =
    sys >= 140 || dia >= 90
      ? `সহজ কথায়: আপনার রক্তচাপ (${toBnDigits(p.bp)}) স্বাভাবিকের চেয়ে বেশি এবং রক্তে হিমোগ্লোবিন কিছুটা কম (${toBnDigits(hb)} g/dL)। খাবারে বাড়তি লবণ বন্ধ রেখে আজই ডাক্তারের পরামর্শ নিন।`
      : hb < 10.5
        ? `সহজ কথায়: আপনার রক্তচাপ (${toBnDigits(p.bp)}) ভালো আছে, তবে রক্তের হিমোগ্লোবিন কিছুটা কম (${toBnDigits(hb)} g/dL)। কচুশাক, ডিম, ডাল ও ভিটামিন-সি যুক্ত ফল একটু বেশি খান।`
        : `সহজ কথায়: আপনার রক্তচাপ (${toBnDigits(p.bp)}) এবং রক্তের হিমোগ্লোবিন (${toBnDigits(hb)} g/dL) দুটিই স্বাভাবিক ও ভালো আছে। নিয়মিত সুষম খাবার, পর্যাপ্ত পানি ও বিশ্রাম চালিয়ে যান।`;

  const plainSummaryEn =
    sys >= 140 || dia >= 90
      ? `In plain words: Your blood pressure (${p.bp}) is elevated and hemoglobin is slightly low (${hb} g/dL). Avoid added salt and consult a doctor today.`
      : hb < 10.5
        ? `In plain words: Your blood pressure (${p.bp}) is stable, while hemoglobin (${hb} g/dL) is mildly low. Increase iron-rich local foods and vitamin-C fruits.`
        : `In plain words: Both your blood pressure (${p.bp}) and hemoglobin (${hb} g/dL) are healthy and normal. Keep up balanced meals, safe water, and rest.`;

  return {
    record_id: `vtl_${Date.now().toString().slice(-4)}`,
    mother_id: targetId,
    source: 'ocr',
    file_name: fileName || null,
    title_bn: fileName ? `আপলোড করা রিপোর্ট (${fileName})` : selectedSample.label_bn,
    title_en: fileName ? `Uploaded Report (${fileName})` : selectedSample.label_en,
    doctor_name_bn: selectedSample.doctor_name_bn,
    doctor_name_en: selectedSample.doctor_name_en,
    plain_summary_bn: plainSummaryBn,
    plain_summary_en: plainSummaryEn,
    parsed_data: selectedSample.parsed_data,
    saved_to_profile: false,
  };
}

/**
 * Persists an OCR-parsed prescription/lab result to the mother's profile & history.
 */
export async function saveMotherOcrRecord(ocrResult, motherId) {
  const targetId = motherId || ocrResult.mother_id || getActiveMotherId();
  if (!USE_MOCK_DATA) {
    return requestApi(`/api/v1/mothers/${targetId}/vitals`, {
      method: 'POST',
      body: JSON.stringify(ocrResult),
    });
  }

  await simulateNetworkLatency();
  const data = ocrResult.parsed_data;

  const updatedVitals = {
    bp: data.bp,
    systolic_bp: data.systolic_bp,
    diastolic_bp: data.diastolic_bp,
    hemoglobin_g_dl: data.hemoglobin_g_dl,
    blood_sugar_mmol: data.blood_sugar_mmol,
    prescribed_medicines: Array.isArray(data.prescribed_medicines)
      ? data.prescribed_medicines
      : [],
    recorded_at: new Date().toISOString(),
    recorded_label_bn: 'আজকের আপডেট (আপলোড করা প্রেসক্রিপশন থেকে)',
    recorded_label_en: 'Updated today (from uploaded prescription)',
  };

  const vitalsMap = readStorage(STORAGE_KEYS.MOTHER_VITALS_MAP, {});
  vitalsMap[targetId] = updatedVitals;
  writeStorage(STORAGE_KEYS.MOTHER_VITALS_MAP, vitalsMap);

  const history = getSavedOcrRecords(targetId);
  const nextEntry = {
    record_id: ocrResult.record_id || `vtl_${Date.now().toString().slice(-4)}`,
    title_bn: ocrResult.title_bn || 'সংরক্ষিত রিপোর্ট',
    title_en: ocrResult.title_en || 'Saved Report',
    doctor_name_bn: ocrResult.doctor_name_bn,
    doctor_name_en: ocrResult.doctor_name_en,
    saved_at: new Date().toISOString(),
    parsed_data: data,
  };

  const deduped = history.filter((item) => item.record_id !== nextEntry.record_id);
  const nextHistory = [nextEntry, ...deduped];
  const recordsMap = readStorage(STORAGE_KEYS.OCR_RECORDS_MAP, {});
  recordsMap[targetId] = nextHistory;
  writeStorage(STORAGE_KEYS.OCR_RECORDS_MAP, recordsMap);

  return {
    saved: true,
    vitals: updatedVitals,
    history: nextHistory,
  };
}

/**
 * GET /api/v1/mothers/{mother_id}/schedules
 */
export async function getMotherSchedules(motherId) {
  const targetId = motherId || getActiveMotherId();
  if (!USE_MOCK_DATA) {
    return requestApi(`/api/v1/mothers/${targetId}/schedules`);
  }

  await simulateNetworkLatency();
  const schedulesMap = readStorage(STORAGE_KEYS.SCHEDULES_MAP, {});
  if (schedulesMap[targetId]) {
    return schedulesMap[targetId];
  }
  return {
    ...MOCK_SCHEDULES,
    mother_id: targetId,
  };
}

/**
 * PATCH /api/v1/schedules/{id}
 */
export async function updateScheduleStatus(scheduleId, status = 'completed', motherId) {
  const targetId = motherId || getActiveMotherId();
  if (!USE_MOCK_DATA) {
    return requestApi(`/api/v1/schedules/${scheduleId}`, {
      method: 'PATCH',
      body: JSON.stringify({
        status,
        completed_at: status === 'completed' ? new Date().toISOString() : null,
      }),
    });
  }

  await simulateNetworkLatency();
  const schedulesMap = readStorage(STORAGE_KEYS.SCHEDULES_MAP, {});
  const current = schedulesMap[targetId] || { ...MOCK_SCHEDULES, mother_id: targetId };
  const completedAt = status === 'completed' ? new Date().toISOString() : null;

  const updateList = (list) =>
    list.map((item) =>
      item.id === scheduleId ? { ...item, status, completed_at: completedAt } : item
    );

  const next = {
    ...current,
    anc_schedules: updateList(current.anc_schedules),
    epi_schedules: updateList(current.epi_schedules),
  };

  schedulesMap[targetId] = next;
  writeStorage(STORAGE_KEYS.SCHEDULES_MAP, schedulesMap);

  return {
    id: scheduleId,
    status,
    completed_at: completedAt,
  };
}

/**
 * GET /api/v1/chw/patients
 */
export async function getChwPatients() {
  if (!USE_MOCK_DATA) {
    return requestApi('/api/v1/chw/patients');
  }

  await simulateNetworkLatency();
  const patients = readStorage(STORAGE_KEYS.CHW_PATIENTS, MOCK_CHW_PATIENTS);
  const offlineQueue = readStorage(STORAGE_KEYS.CHW_OFFLINE_QUEUE, []);

  return {
    chw: MOCK_CHW_PROFILE,
    patients,
    offline_pending_count: offlineQueue.length,
  };
}

/**
 * Helper for CHW offline mode: saves locally in localStorage without hitting backend.
 */
export function queueChwOfflinePatient(record) {
  const queue = readStorage(STORAGE_KEYS.CHW_OFFLINE_QUEUE, []);
  const localRecord = {
    local_id: `off_${Date.now()}`,
    ...record,
    recorded_at: new Date().toISOString(),
  };
  const nextQueue = [localRecord, ...queue];
  writeStorage(STORAGE_KEYS.CHW_OFFLINE_QUEUE, nextQueue);
  return localRecord;
}

export function getChwOfflineQueue() {
  return readStorage(STORAGE_KEYS.CHW_OFFLINE_QUEUE, []);
}

export function computeTriageLevel({
  systolic_bp = 120,
  diastolic_bp = 80,
  hemoglobin_g_dl = 11.0,
  danger_signs = [],
} = {}) {
  const sys = Number(systolic_bp) || 120;
  const dia = Number(diastolic_bp) || 80;
  const hb = Number(hemoglobin_g_dl) || 11.0;
  const hasDanger = Array.isArray(danger_signs) && danger_signs.length > 0;

  if (hasDanger || sys >= 140 || dia >= 90 || hb < 9.0) {
    return 'RED';
  }
  if (sys >= 130 || dia >= 85 || hb < 10.5) {
    return 'YELLOW';
  }
  return 'GREEN';
}

/**
 * POST /api/v1/chw/patients/sync
 */
export async function syncChwPatients(offlineRecords = []) {
  const recordsToSync =
    offlineRecords.length > 0
      ? offlineRecords
      : readStorage(STORAGE_KEYS.CHW_OFFLINE_QUEUE, []);

  if (!USE_MOCK_DATA) {
    const result = await requestApi('/api/v1/chw/patients/sync', {
      method: 'POST',
      body: JSON.stringify({
        chw_id: MOCK_CHW_PROFILE.id,
        offline_records: recordsToSync,
      }),
    });
    writeStorage(STORAGE_KEYS.CHW_OFFLINE_QUEUE, []);
    return result;
  }

  await simulateNetworkLatency();
  const existingPatients = readStorage(STORAGE_KEYS.CHW_PATIENTS, MOCK_CHW_PATIENTS);

  const syncedPatients = recordsToSync.map((rec, idx) => {
    const sys = Number(rec.systolic_bp) || 120;
    const dia = Number(rec.diastolic_bp) || 80;
    const hb = Number(rec.hemoglobin_g_dl) || 11.0;
    const triage = computeTriageLevel({
      systolic_bp: sys,
      diastolic_bp: dia,
      hemoglobin_g_dl: hb,
      danger_signs: rec.danger_signs || [],
    });

    const newId = `MP-BD-2026-${510 + existingPatients.length + idx}`;
    return {
      id: newId,
      name_bn: rec.name_bn,
      name_en: rec.name_en || rec.name_bn,
      age: Number(rec.age) || 24,
      phone: rec.phone || '01700-XXXXXX',
      blood_group: rec.blood_group || 'B+',
      husband_name_bn: rec.husband_name_bn || 'অভিভাবক',
      husband_name_en: rec.husband_name_en || rec.husband_name_bn || 'Guardian',
      husband_phone: rec.husband_phone || rec.phone || '01700-XXXXXX',
      gestational_weeks: Number(rec.gestational_weeks) || 20,
      edd_date: rec.edd_date || null,
      upazila_bn: rec.upazila_bn || 'সাভার',
      upazila_en: rec.upazila_en || rec.upazila_bn || 'Savar',
      bp: `${sys}/${dia}`,
      systolic_bp: sys,
      diastolic_bp: dia,
      hemoglobin_g_dl: hb,
      triage_level: triage,
      missed_checkup: false,
      last_visit_date: new Date().toISOString().slice(0, 10),
      danger_signs: rec.danger_signs || [],
    };
  });

  const merged = [...syncedPatients, ...existingPatients];
  writeStorage(STORAGE_KEYS.CHW_PATIENTS, merged);
  writeStorage(STORAGE_KEYS.CHW_OFFLINE_QUEUE, []);

  return {
    synced_count: syncedPatients.length,
    failed_count: 0,
    synced_patients: syncedPatients.map((p) => ({
      mother_id: p.id,
      triage_level: p.triage_level,
    })),
  };
}

/**
 * Updates an existing mother's vitals and recomputes risk triage.
 */
export async function updateChwPatientVitals(
  motherId,
  { systolic_bp, diastolic_bp, hemoglobin_g_dl, danger_signs }
) {
  if (!USE_MOCK_DATA) {
    return requestApi(`/api/v1/chw/patients/${motherId}/vitals`, {
      method: 'PATCH',
      body: JSON.stringify({ systolic_bp, diastolic_bp, hemoglobin_g_dl, danger_signs }),
    });
  }

  await simulateNetworkLatency();
  const patients = readStorage(STORAGE_KEYS.CHW_PATIENTS, MOCK_CHW_PATIENTS);
  const sys = Number(systolic_bp) || 120;
  const dia = Number(diastolic_bp) || 80;
  const hb = Number(hemoglobin_g_dl) || 11.0;

  let updatedPatient = null;
  const nextPatients = patients.map((p) => {
    if (p.id !== motherId) return p;
    const signs = danger_signs !== undefined ? danger_signs : p.danger_signs || [];
    const triage = computeTriageLevel({
      systolic_bp: sys,
      diastolic_bp: dia,
      hemoglobin_g_dl: hb,
      danger_signs: signs,
    });
    updatedPatient = {
      ...p,
      bp: `${sys}/${dia}`,
      systolic_bp: sys,
      diastolic_bp: dia,
      hemoglobin_g_dl: hb,
      danger_signs: signs,
      triage_level: triage,
      missed_checkup: false,
      last_visit_date: new Date().toISOString().slice(0, 10),
    };
    return updatedPatient;
  });

  writeStorage(STORAGE_KEYS.CHW_PATIENTS, nextPatients);
  return updatedPatient;
}

/**
 * POST /api/v1/referrals
 */
export async function createDigitalReferral({
  motherId,
  destinationFacility = 'সাভার উপজেলা স্বাস্থ্য কমপ্লেক্স',
  urgency = 'IMMEDIATE',
  reasonCodes = [],
  reasonLabel = '',
} = {}) {
  if (!USE_MOCK_DATA) {
    return requestApi('/api/v1/referrals', {
      method: 'POST',
      body: JSON.stringify({
        mother_id: motherId,
        chw_id: MOCK_CHW_PROFILE.id,
        destination_facility: destinationFacility,
        urgency,
        reason_codes: reasonCodes,
      }),
    });
  }

  await simulateNetworkLatency();
  const refCode = `REF-BD-2026-${Math.floor(880 + Math.random() * 119)}`;
  const referral = {
    referral_id: refCode,
    mother_id: motherId,
    destination_facility: destinationFacility,
    urgency,
    reason_codes: reasonCodes,
    reason_label: reasonLabel,
    qr_payload: `MAAPATH|${refCode}|${motherId}|${urgency}`,
    issued_at: new Date().toISOString(),
    status: 'issued',
  };

  const existing = readStorage(STORAGE_KEYS.REFERRALS, []);
  writeStorage(STORAGE_KEYS.REFERRALS, [referral, ...existing]);

  return referral;
}

export const createReferral = createDigitalReferral;

/**
 * GET /api/v1/admin/doctor-view/{mother_id}
 */
export async function getDoctorView(motherId = 'MP-BD-2026-0388') {
  if (!USE_MOCK_DATA) {
    return requestApi(`/api/v1/admin/doctor-view/${motherId}`);
  }

  await simulateNetworkLatency();
  if (MOCK_DOCTOR_360_BY_MOTHER[motherId]) {
    return {
      ...MOCK_DOCTOR_360_BY_MOTHER[motherId],
      mood_history: getMoodHistory(motherId),
    };
  }

  const patients = readStorage(STORAGE_KEYS.CHW_PATIENTS, MOCK_CHW_PATIENTS);
  const found = patients.find((p) => p.id === motherId);
  if (!found) {
    return MOCK_DOCTOR_360_BY_MOTHER['MP-BD-2026-0388'];
  }

  const sys = Number(found.systolic_bp) || 118;
  const dia = Number(found.diastolic_bp) || 76;
  const hb = Number(found.hemoglobin_g_dl) || 11.0;
  const riskScore =
    found.triage_level === 'RED' ? 0.78 : found.triage_level === 'YELLOW' ? 0.48 : 0.18;

  const shapFactors = [];
  if (sys >= 140 || dia >= 90) {
    shapFactors.push({
      feature_en: `Elevated Blood Pressure (${found.bp} mmHg)`,
      feature_bn: `উচ্চ রক্তচাপ (${toBnDigits(found.bp)} mmHg)`,
      impact: 0.34,
      direction: 'risk_up',
    });
  } else {
    shapFactors.push({
      feature_en: `Blood Pressure (${found.bp || '118/76'} mmHg)`,
      feature_bn: `রক্তচাপ (${found.bp ? toBnDigits(found.bp) : 'স্বাভাবিক'})`,
      impact: -0.18,
      direction: 'risk_down',
    });
  }

  if (hb < 10.5) {
    shapFactors.push({
      feature_en: `Low Hemoglobin (${hb} g/dL)`,
      feature_bn: `কম হিমোগ্লোবিন (${toBnDigits(hb)} g/dL)`,
      impact: 0.21,
      direction: 'risk_up',
    });
  } else {
    shapFactors.push({
      feature_en: `Hemoglobin (${hb} g/dL)`,
      feature_bn: `হিমোগ্লোবিন (${toBnDigits(hb)} g/dL)`,
      impact: -0.14,
      direction: 'risk_down',
    });
  }

  if (found.danger_signs?.length > 0) {
    const signNames = found.danger_signs
      .map((id) => DANGER_SIGNS.find((s) => s.id === id)?.title_bn || id)
      .join(', ');
    shapFactors.push({
      feature_en: `Reported Danger Sign(s): ${found.danger_signs.join(', ')}`,
      feature_bn: `বিপদচিহ্ন শনাক্ত: ${signNames}`,
      impact: 0.31,
      direction: 'risk_up',
    });
  }

  return {
    mother_id: found.id,
    profile: {
      name_bn: found.name_bn,
      name_en: found.name_en,
      age: found.age,
      gestational_weeks: found.gestational_weeks,
      edd_date: found.edd_date || '2027-02-20',
      edd_label_bn: formatDateBn(found.edd_date || '2027-02-20'),
      blood_group: found.blood_group || 'B+',
      location_bn: found.upazila_bn,
      husband_name_bn: found.husband_name_bn,
      husband_phone: found.husband_phone || found.phone,
      triage_level: found.triage_level,
      risk_score: riskScore,
    },
    vitals_history: [
      { date: '2026-09-12', bp: '112/72', systolic: 112, diastolic: 72, hemoglobin: 11.2 },
      { date: '2026-10-14', bp: '116/74', systolic: 116, diastolic: 74, hemoglobin: 10.9 },
      { date: '2026-11-16', bp: '122/78', systolic: 122, diastolic: 78, hemoglobin: 10.6 },
      {
        date: found.last_visit_date || '2026-12-08',
        bp: found.bp && found.bp !== 'এখনো মাপা হয়নি' ? found.bp : '118/76',
        systolic: sys,
        diastolic: dia,
        hemoglobin: hb,
      },
    ],
    shap_factors: shapFactors,
    mood_history: getMoodHistory(found.id),
    rag_citations: [
      {
        guideline: 'DGHS Bangladesh National Maternal Health SOP',
        version: 'v2023.2',
        section:
          found.triage_level === 'RED'
            ? 'Section 4.2 · Immediate Danger Sign Escalation'
            : 'Section 2.4 · Routine Antenatal Follow-up',
        excerpt:
          found.triage_level === 'RED'
            ? 'Any maternal danger sign or BP >= 140/90 requires prompt physician review and facility referral.'
            : 'Continue scheduled ANC visits, blood pressure monitoring, and iron-folic acid supplementation.',
      },
      {
        guideline: 'WHO Recommendations on Antenatal Care',
        version: 'v2016 (8-Contact)',
        section: 'Section 3.1 · Maternal-Fetal Surveillance',
        excerpt:
          'Maintain longitudinal BP, hemoglobin, and fetal movement tracking across every ANC contact.',
      },
    ],
  };
}

/**
 * Logs physician care-plan or referral approval (Human-in-the-Loop).
 */
export async function submitDoctorReview({ motherId, action = 'care_plan', note = '' } = {}) {
  if (!USE_MOCK_DATA) {
    return requestApi(`/api/v1/admin/doctor-view/${motherId}/review`, {
      method: 'POST',
      body: JSON.stringify({ action, note }),
    });
  }

  await simulateNetworkLatency();
  return {
    mother_id: motherId,
    action,
    note,
    approved_at: new Date().toISOString(),
    status: 'approved',
  };
}

/**
 * GET /api/v1/admin/ai-ops
 */
export async function getAiOpsStatus() {
  if (!USE_MOCK_DATA) {
    return requestApi('/api/v1/admin/ai-ops');
  }

  await simulateNetworkLatency();
  const hitlStatuses = readStorage(STORAGE_KEYS.HITL_STATUS, {});
  return {
    ...MOCK_AI_OPS,
    hitl_queue: MOCK_AI_OPS.hitl_queue.map((item) => ({
      ...item,
      status: hitlStatuses[item.id] || item.status,
    })),
  };
}

/**
 * Local/API HITL review action for Admin tab
 */
export async function resolveHitlItem(hitlId, decision = 'approved') {
  if (!USE_MOCK_DATA) {
    return requestApi(`/api/v1/admin/ai-ops/hitl/${hitlId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: decision }),
    });
  }

  await simulateNetworkLatency();
  const hitlStatuses = readStorage(STORAGE_KEYS.HITL_STATUS, {});
  hitlStatuses[hitlId] = decision;
  writeStorage(STORAGE_KEYS.HITL_STATUS, hitlStatuses);
  return { id: hitlId, status: decision };
}

/**
 * GET /api/v1/admin/analytics
 */
export async function getPilotAnalytics() {
  if (!USE_MOCK_DATA) {
    return requestApi('/api/v1/admin/analytics');
  }

  await simulateNetworkLatency();
  const patients = readStorage(STORAGE_KEYS.CHW_PATIENTS, MOCK_CHW_PATIENTS);
  const extraMothers = Math.max(0, patients.length - MOCK_CHW_PATIENTS.length);
  const liveReferrals = readStorage(STORAGE_KEYS.REFERRALS, []);

  const cleanLiveReferrals = liveReferrals.map((ref) => {
    const matchedMother = patients.find((p) => p.id === ref.mother_id);
    return {
      referral_id: ref.referral_id,
      mother_id: ref.mother_id,
      mother_name_bn: matchedMother?.name_bn || ref.mother_id,
      mother_name_en: matchedMother?.name_en || ref.mother_id,
      destination_facility: ref.destination_facility,
      urgency: ref.urgency || 'IMMEDIATE',
      status: ref.status || 'issued',
      status_bn: 'পথে আছেন (নতুন QR)',
      status_en: 'Dispatched (New QR)',
    };
  });

  return {
    ...MOCK_PILOT_ANALYTICS,
    summary: {
      ...MOCK_PILOT_ANALYTICS.summary,
      total_registered_mothers:
        MOCK_PILOT_ANALYTICS.summary.base_registered_mothers + extraMothers,
    },
    recent_referrals: [...cleanLiveReferrals, ...MOCK_PILOT_ANALYTICS.recent_referrals],
  };
}

/**
 * Ambulance & Emergency Transport Network
 */
export function getAmbulanceDirectory() {
  return MOCK_AMBULANCES;
}

export async function requestAmbulanceDispatch({
  motherId,
  ambulanceId = 'amb_savar_uhc',
  pickupLocation = 'সাভার, ঢাকা',
  destinationFacility = 'সাভার উপজেলা স্বাস্থ্য কমপ্লেক্স',
} = {}) {
  const targetId = motherId || getActiveMotherId();
  if (!USE_MOCK_DATA) {
    return requestApi('/api/v1/emergency/ambulance-dispatch', {
      method: 'POST',
      body: JSON.stringify({
        mother_id: targetId,
        ambulance_id: ambulanceId,
        pickup_location: pickupLocation,
        destination_facility: destinationFacility,
      }),
    });
  }

  await simulateNetworkLatency();
  const amb = MOCK_AMBULANCES.find((a) => a.id === ambulanceId) || MOCK_AMBULANCES[1];
  return {
    dispatch_id: `AMB-SVR-${Math.floor(800 + Math.random() * 190)}`,
    ambulance_name_bn: amb.name_bn,
    ambulance_name_en: amb.name_en,
    driver_phone: amb.phone,
    eta_minutes: amb.eta_minutes,
    pickup_location: pickupLocation,
    destination_facility: destinationFacility,
    status: 'dispatched',
    dispatched_at: new Date().toISOString(),
  };
}

/**
 * Birth Readiness Vault: Local Driver + 2 Standby Blood Donors
 */
export function getBirthPreparedness(motherId) {
  const targetId = motherId || getActiveMotherId();
  const map = readStorage(STORAGE_KEYS.BIRTH_PREP_MAP, {});
  if (map[targetId]) return map[targetId];
  if (MOCK_DEFAULT_BIRTH_PREP[targetId]) return MOCK_DEFAULT_BIRTH_PREP[targetId];
  return {
    driver_name: '',
    vehicle_type_bn: 'সিএনজি / গাড়ি',
    driver_phone: '',
    donors: [
      { name: '', blood_group: 'B+', phone: '' },
      { name: '', blood_group: 'B+', phone: '' },
    ],
  };
}

export function saveBirthPreparedness(motherId, data) {
  const targetId = motherId || getActiveMotherId();
  const map = readStorage(STORAGE_KEYS.BIRTH_PREP_MAP, {});
  map[targetId] = data;
  writeStorage(STORAGE_KEYS.BIRTH_PREP_MAP, map);
  return data;
}

/**
 * Maternal Mental Health Check-In (7-day mood history)
 */
export function getMoodOptions() {
  return MOCK_MOOD_OPTIONS;
}

export function getMoodHistory(motherId) {
  const targetId = motherId || getActiveMotherId();
  const map = readStorage(STORAGE_KEYS.MOOD_MAP, {});
  if (map[targetId]) return map[targetId];
  if (MOCK_DEFAULT_MOOD_BY_MOTHER[targetId]) return MOCK_DEFAULT_MOOD_BY_MOTHER[targetId];
  return [
    {
      date: new Date().toISOString().slice(0, 10),
      mood_id: 'calm',
      label_bn: 'শান্ত',
      label_en: 'Calm',
      score: 4,
    },
  ];
}

export function saveMoodCheckIn(motherId, moodId) {
  const targetId = motherId || getActiveMotherId();
  const mood = MOCK_MOOD_OPTIONS.find((m) => m.id === moodId) || MOCK_MOOD_OPTIONS[1];
  const today = new Date().toISOString().slice(0, 10);
  const current = getMoodHistory(targetId).filter((entry) => entry.date !== today);
  const next = [
    ...current,
    {
      date: today,
      mood_id: mood.id,
      label_bn: mood.label_bn,
      label_en: mood.label_en,
      score: mood.score,
    },
  ].slice(-7);

  const map = readStorage(STORAGE_KEYS.MOOD_MAP, {});
  map[targetId] = next;
  writeStorage(STORAGE_KEYS.MOOD_MAP, map);
  return next;
}

/**
 * Daily Baby Kick Counter
 */
export function getKickLogs(motherId) {
  const targetId = motherId || getActiveMotherId();
  const map = readStorage(STORAGE_KEYS.KICK_MAP, {});
  const defaultState = {
    today_date: new Date().toISOString().slice(0, 10),
    today_count: targetId === PRIMARY_MOTHER_ID ? 4 : 0,
    started_at: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    timestamps: [],
    daily_history:
      targetId === PRIMARY_MOTHER_ID
        ? [
            { date: '2026-12-07', count: 11 },
            { date: '2026-12-08', count: 12 },
          ]
        : [],
  };

  const stored = map[targetId] || defaultState;
  const todayStr = new Date().toISOString().slice(0, 10);
  if (stored.today_date !== todayStr) {
    const rolled = {
      today_date: todayStr,
      today_count: 0,
      started_at: null,
      timestamps: [],
      daily_history: [
        ...(stored.daily_history || []),
        ...(stored.today_count > 0
          ? [{ date: stored.today_date, count: stored.today_count }]
          : []),
      ].slice(-7),
    };
    map[targetId] = rolled;
    writeStorage(STORAGE_KEYS.KICK_MAP, map);
    return rolled;
  }
  return stored;
}

export function recordBabyKick(motherId) {
  const targetId = motherId || getActiveMotherId();
  const current = getKickLogs(targetId);
  const nowIso = new Date().toISOString();
  const next = {
    ...current,
    today_count: current.today_count + 1,
    started_at: current.started_at || nowIso,
    timestamps: [nowIso, ...(current.timestamps || [])].slice(0, 20),
  };
  const map = readStorage(STORAGE_KEYS.KICK_MAP, {});
  map[targetId] = next;
  writeStorage(STORAGE_KEYS.KICK_MAP, map);
  return next;
}

export function resetTodayKicks(motherId) {
  const targetId = motherId || getActiveMotherId();
  const current = getKickLogs(targetId);
  const next = {
    ...current,
    today_count: 0,
    started_at: null,
    timestamps: [],
  };
  const map = readStorage(STORAGE_KEYS.KICK_MAP, {});
  map[targetId] = next;
  writeStorage(STORAGE_KEYS.KICK_MAP, map);
  return next;
}

/**
 * Batch C: AI Condition-Based Bangladeshi Meal Planner (Zero Medications)
 */
export async function getAiMealPlan(motherId) {
  const targetId = motherId || getActiveMotherId();
  const dashboard = await getMotherDashboard(targetId);
  const sys = Number(dashboard?.latest_vitals?.systolic_bp || 118);
  const hb = Number(dashboard?.latest_vitals?.hemoglobin_g_dl || 11.2);
  const weeks = Number(dashboard?.pregnancy?.gestational_weeks || 24);

  const isLowHb = hb < 10.5;
  const isHighBp = sys >= 130;

  let focusNoteBn = `${toBnDigits(weeks)} সপ্তাহের গর্ভকালীন সময়ে বাচ্চার সুস্থ বৃদ্ধির জন্য সুষম ও সাশ্রয়ী প্রতিদিনের খাবারের তালিকা:`;
  let focusNoteEn = `Balanced, affordable everyday Bangladeshi meals tailored for week ${weeks} of pregnancy:`;

  if (isLowHb) {
    focusNoteBn = `সর্বশেষ হিমোগ্লোবিন (${toBnDigits(hb)} g/dL) কিছুটা কম থাকায় রক্তবর্ধক প্রাকৃতিক খাবার ও ভিটামিন-সি যুক্ত মেনু সাজানো হয়েছে:`;
    focusNoteEn = `With hemoglobin at ${hb} g/dL, this menu prioritizes iron-rich local foods paired with vitamin-C absorption:`;
  } else if (isHighBp) {
    focusNoteBn = `সর্বশেষ রক্তচাপ (${toBnDigits(dashboard?.latest_vitals?.bp || '')}) নিয়ন্ত্রণে রাখতে বাড়তি লবণ ছাড়া পুষ্টিকর ও পটাশিয়ামসমৃদ্ধ খাবার সাজানো হয়েছে:`;
    focusNoteEn = `Tailored for blood pressure (${dashboard?.latest_vitals?.bp}) support with low-salt, potassium-rich meals:`;
  }

  return {
    mother_id: targetId,
    focus_note_bn: focusNoteBn,
    focus_note_en: focusNoteEn,
    meals: [
      {
        id: 'breakfast',
        time_bn: 'সকাল (৮:০০)',
        time_en: 'Morning (8:00 AM)',
        items_bn: '২টি লাল আটার রুটি, ১টি সেদ্ধ ডিম, সবজি ভাজি এবং ১ গ্লাস নিরাপদ পানি বা দুধ',
        items_en: '2 whole-wheat rotis, 1 boiled egg, sautéed vegetables & 1 glass of milk/safe water',
      },
      {
        id: 'lunch',
        time_bn: 'দুপুর (১:৩০)',
        time_en: 'Lunch (1:30 PM)',
        items_bn: isLowHb
          ? 'ভাত, ঘন মসুর ডাল, কচুশাক বা লালশাক, ছোট মাছ (মলা/ঢেলা) এবং খাওয়ার পর ১টি পেয়ারা বা লেবুর রস'
          : 'ভাত, ঘন মসুর ডাল, পালংশাক, দেশি মাছ বা মুরগি এবং ১ টুকরো লেবু বা সালাদ',
        items_en: isLowHb
          ? 'Rice, thick red lentils, taro/red amaranth greens, small fish & 1 guava/lemon after meal'
          : 'Rice, red lentils, spinach, local fish/poultry & fresh lemon salad',
      },
      {
        id: 'snack',
        time_bn: 'বিকেল (৫:০০)',
        time_en: 'Afternoon (5:00 PM)',
        items_bn: 'মুড়ি/চিড়া, ভাজা বাদাম বা ছোলা, এবং ১টি পাকা কলা বা মৌসুমি ফল',
        items_en: 'Flattened rice or roasted peanuts/chickpeas & 1 ripe banana or seasonal fruit',
      },
      {
        id: 'dinner',
        time_bn: 'রাত (৮:৩০)',
        time_en: 'Dinner (8:30 PM)',
        items_bn: isHighBp
          ? 'হালকা ভাত বা রুটি, কম লবণে লাউ/পেঁপে দিয়ে মাছ বা ডাল ও ঘুমানোর আগে ১ গ্লাস কুসুম গরম দুধ'
          : 'ভাত বা রুটি, সবজি-ডাল, কলিজা বা ডিমের তরকারি এবং ১ গ্লাস দুধ',
        items_en: isHighBp
          ? 'Light rice/roti, low-salt bottle gourd with fish or lentils & warm milk before bed'
          : 'Rice or roti, mixed vegetables, lentils, egg/liver curry & 1 glass of milk',
      },
    ],
  };
}

/**
 * Batch C: CHW AI Field Visit Briefing (/chw)
 */
export async function getChwVisitBrief(patient) {
  await simulateNetworkLatency();
  const bulletsBn = [];
  const bulletsEn = [];

  if (patient.triage_level === 'RED') {
    bulletsBn.push(
      `জরুরি অগ্রাধিকার: বর্তমান রক্তচাপ ${toBnDigits(patient.bp)} এবং ঝুঁকি স্তর RED — প্রথমেই ৮টি বিপদচিহ্ন পুনরায় যাচাই করুন এবং QR রেফারেল নিশ্চিত করুন।`
    );
    bulletsEn.push(
      `Urgent priority: Current BP ${patient.bp} (RED) — verify all 8 danger signs immediately and ensure QR hospital referral.`
    );
  } else if (patient.triage_level === 'YELLOW') {
    bulletsBn.push(
      `বিশেষ পর্যবেক্ষণ: রক্তচাপ ${toBnDigits(patient.bp)} ও হিমোগ্লোবিন ${toBnDigits(patient.hemoglobin_g_dl)} g/dL — আজকের ভিজিটে প্রেশার আবার মেপে ল্যাব ফলো-আপ নিশ্চিত করুন।`
    );
    bulletsEn.push(
      `Close monitoring: BP ${patient.bp} & Hb ${patient.hemoglobin_g_dl} g/dL — recheck vitals today and schedule follow-up.`
    );
  } else {
    bulletsBn.push(
      `নিয়মিত ভিজিট: বর্তমান অবস্থা স্বাভাবিক (BP ${toBnDigits(patient.bp)}, Hb ${toBnDigits(patient.hemoglobin_g_dl)} g/dL) — পুষ্টি ও আগামী ANC চেকআপের তারিখ মনে করিয়ে দিন।`
    );
    bulletsEn.push(
      `Routine visit: Vitals stable (BP ${patient.bp}, Hb ${patient.hemoglobin_g_dl} g/dL) — reinforce nutrition & upcoming ANC date.`
    );
  }

  if (patient.missed_checkup) {
    bulletsBn.push(
      `মিসড চেকআপ অ্যালার্ট: নির্ধারিত ANC ভিজিট মিস হয়েছে — স্বামী/অভিভাবক (${patient.husband_name_bn})-এর সাথে কথা বলে নিকটস্থ ক্লিনিকের তারিখ ঠিক করুন।`
    );
    bulletsEn.push(
      `Missed ANC alert: Overdue visit — coordinate directly with guardian (${patient.husband_name_en || patient.husband_name_bn}) to reschedule.`
    );
  }

  if (Number(patient.gestational_weeks) >= 24) {
    bulletsBn.push(
      `${toBnDigits(patient.gestational_weeks)} সপ্তাহ চলছে: বাচ্চার দৈনিক নড়াচড়া ঠিক আছে কি না এবং জরুরি গাড়ি/রক্তদাতা ঠিক করা হয়েছে কি না জেনে নিন।`
    );
    bulletsEn.push(
      `Week ${patient.gestational_weeks}: Confirm normal daily fetal movement and birth transport/donor readiness.`
    );
  }

  return {
    mother_id: patient.id,
    bullets_bn: bulletsBn,
    bullets_en: bulletsEn,
  };
}

/**
 * Batch C: Physician SBAR Clinical Summary (/admin)
 */
export async function getDoctorSbarSummary(doctorView) {
  await simulateNetworkLatency();
  const p = doctorView.profile;
  const latest = doctorView.vitals_history?.[doctorView.vitals_history.length - 1];
  const isRed = p.triage_level === 'RED';

  return {
    mother_id: doctorView.mother_id,
    sbar: {
      situation_bn: `${p.name_bn} (${doctorView.mother_id}), বয়স ${toBnDigits(p.age)} বছর, ${toBnDigits(p.gestational_weeks)} সপ্তাহের গর্ভবতী — বর্তমান ট্রায়াজ স্তর ${p.triage_level} (রিস্ক স্কোর ${toBnDigits(p.risk_score.toFixed(2))})।`,
      situation_en: `${p.name_en} (${doctorView.mother_id}), ${p.age}y, at ${p.gestational_weeks}w gestation — current triage ${p.triage_level} (Risk Score ${p.risk_score.toFixed(2)}).`,
      background_bn: `এলাকা: ${p.location_bn}, রক্তের গ্রুপ: ${p.blood_group}। সর্বশেষ রেকর্ডকৃত BP: ${latest?.bp ? toBnDigits(latest.bp) : 'প্রযোজ্য নয়'} এবং হিমোগ্লোবিন: ${latest?.hemoglobin ? toBnDigits(latest.hemoglobin) : 'প্রযোজ্য নয়'} g/dL।`,
      background_en: `Location: ${p.location_bn}, Blood Group: ${p.blood_group}. Latest recorded BP: ${latest?.bp || 'N/A'}, Hb: ${latest?.hemoglobin || 'N/A'} g/dL.`,
      assessment_bn: isRed
        ? `SHAP ও DGHS প্রোটোকল অনুযায়ী উচ্চ ঝুঁকির লক্ষণ শনাক্ত হয়েছে (${doctorView.shap_factors.map((f) => f.feature_bn).slice(0, 2).join(', ')})।`
        : `ভাইটালস স্বাভাবিক সীমায় রয়েছে এবং নিয়মিত ANC ফলো-আপ চলমান।`,
      assessment_en: isRed
        ? `High-risk features identified via SHAP & DGHS SOP (${doctorView.shap_factors.map((f) => f.feature_en).slice(0, 2).join(', ')}).`
        : `Vitals remain within normal clinical range with regular ANC adherence.`,
      recommendation_bn: isRed
        ? `অবিলম্বে উপজেলা স্বাস্থ্য কমপ্লেক্স/গাইনি ওয়ার্ডে রেফারেল অনুমোদন, ম্যাগনেশিয়াম/রক্তচাপ প্রোটোকল মূল্যায়ন এবং স্বামী (${p.husband_name_bn})-কে অবহিত রাখুন।`
        : `নিয়মিত ৪–৬ সপ্তাহ পরপর ANC ফলো-আপ, পুষ্টি পরামর্শ এবং বিপদচিহ্ন সম্পর্কে সচেতনতা বজায় রাখুন।`,
      recommendation_en: isRed
        ? `Approve immediate facility referral to Obs/Gynae unit, evaluate BP/pre-eclampsia protocol, and keep guardian (${p.husband_name_bn}) updated.`
        : `Continue routine ANC surveillance, balanced maternal nutrition guidance, and danger-sign awareness.`,
    },
  };
}

export { DANGER_SIGNS };
