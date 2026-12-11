import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Ambulance,
  ArrowRight,
  BookOpen,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  Droplets,
  Footprints,
  Heart,
  Mic,
  Pill,
  Plus,
  QrCode,
  SendHorizontal,
  ShieldAlert,
  UserPlus,
  Utensils,
} from 'lucide-react';
import MotherLayout from '../components/mother/MotherLayout';
import BabyProgressDial from '../components/mother/BabyProgressDial';
import { getStageMeta } from '../components/mother/FetalStageIllustration';
import DangerSignCheckerModal from '../components/mother/DangerSignCheckerModal';
import EmergencyTakeoverOverlay from '../components/mother/EmergencyTakeoverOverlay';
import MentalHealthModal from '../components/mother/MentalHealthModal';
import KickCounterModal from '../components/mother/KickCounterModal';
import SmartHealthCardModal from '../components/mother/SmartHealthCardModal';
import DietPlannerModal from '../components/mother/DietPlannerModal';
import SosModal from '../components/SosModal';
import { getKickLogs, getMoodHistory } from '../services/api';
import { useApp } from '../context/AppContext';
import { formatNum } from '../utils/locale';

function getWaterStorageKey(motherId) {
  const today = new Date().toISOString().slice(0, 10);
  return `maapath_water_glasses_${motherId || 'default'}_${today}`;
}

function readSavedWater(motherId) {
  try {
    const raw = window.localStorage.getItem(getWaterStorageKey(motherId));
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? Math.max(0, Math.min(8, parsed)) : 3;
  } catch {
    return 3;
  }
}

function getTimeGreeting(isBn) {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return isBn ? 'শুভ সকাল' : 'Good Morning';
  if (hour >= 12 && hour < 16) return isBn ? 'শুভ দুপুর' : 'Good Afternoon';
  if (hour >= 16 && hour < 19) return isBn ? 'শুভ বিকেল' : 'Good Afternoon';
  return isBn ? 'শুভ সন্ধ্যা' : 'Good Evening';
}

export default function MotherDashboard() {
  const {
    language,
    motherDashboard,
    refreshMotherDashboard,
    availableMotherProfiles,
    switchMotherProfile,
    toggleNewbornMode,
  } = useApp();
  const navigate = useNavigate();
  const isBn = language === 'bn';

  const [askQuery, setAskQuery] = useState('');
  const [showCaregiverInfo, setShowCaregiverInfo] = useState(false);
  const [showProfileSwitcher, setShowProfileSwitcher] = useState(false);
  const [checkerOpen, setCheckerOpen] = useState(false);
  const [emergencySigns, setEmergencySigns] = useState([]);
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [mentalHealthOpen, setMentalHealthOpen] = useState(false);
  const [kickCounterOpen, setKickCounterOpen] = useState(false);
  const [smartCardOpen, setSmartCardOpen] = useState(false);
  const [ambulanceSosOpen, setAmbulanceSosOpen] = useState(false);
  const [dietPlannerOpen, setDietPlannerOpen] = useState(false);

  const motherId = motherDashboard?.mother?.id || 'MP-BD-2026-0412';
  const [waterGlasses, setWaterGlasses] = useState(() => readSavedWater(motherId));

  useEffect(() => {
    refreshMotherDashboard();
  }, [refreshMotherDashboard]);

  useEffect(() => {
    setWaterGlasses(readSavedWater(motherId));
  }, [motherId]);

  const handleSetWaterGlasses = (nextCount) => {
    const clamped = Math.max(0, Math.min(8, nextCount));
    setWaterGlasses(clamped);
    try {
      window.localStorage.setItem(getWaterStorageKey(motherId), String(clamped));
    } catch {
      // Ignore storage quota errors
    }
  };

  const todayKicks = getKickLogs(motherId)?.today_count || 0;
  const moodList = getMoodHistory(motherId);
  const latestMood = moodList[moodList.length - 1];

  const motherGreetingName = isBn
    ? `${motherDashboard?.mother?.name_bn?.split(' ')[0] || 'সামিয়া'} আপা`
    : `${motherDashboard?.mother?.name_en?.split(' ')[0] || 'Samia'} Apa`;

  const caregiverBadge = isBn
    ? motherDashboard?.caregiver?.badge_bn || 'স্বামী: রাফি যুক্ত আছেন'
    : motherDashboard?.caregiver?.badge_en || 'Husband: Rafi Connected';

  const caregiverFirstName = isBn
    ? motherDashboard?.caregiver?.name_bn?.split(' ')[0] || 'রাফি'
    : motherDashboard?.caregiver?.name_en?.split(' ')[0] || 'Rafi';

  const weeks = motherDashboard?.pregnancy?.gestational_weeks || 24;

  const monthHeading = isBn
    ? motherDashboard?.pregnancy?.month_label_bn || `৬ষ্ঠ মাস · ${toBnDigits(weeks)} সপ্তাহ চলছে`
    : motherDashboard?.pregnancy?.month_label_en || `6th Month · Week ${weeks}`;

  const growthSummary = isBn
    ? motherDashboard?.pregnancy?.growth_summary_bn ||
      'আনুমানিক ওজন ~৬০০ গ্রাম · দৈর্ঘ্য ~৩০ সেমি'
    : motherDashboard?.pregnancy?.growth_summary_en ||
      'Est. weight ~600 g · Length ~30 cm';

  const milestoneText = isBn
    ? motherDashboard?.pregnancy?.milestone_bn ||
      'বাচ্চা এখন আপনার কণ্ঠস্বর শুনতে পায় ও মৃদু নড়াচড়া করে।'
    : motherDashboard?.pregnancy?.milestone_en ||
      'Your baby can hear your voice now and makes gentle movements.';

  const eddLabel = isBn
    ? motherDashboard?.pregnancy?.edd_label_bn || '১০ মার্চ ২০২৭'
    : motherDashboard?.pregnancy?.edd_label_en || '10 March 2027';

  const nextCheckupDate = isBn
    ? motherDashboard?.next_checkup?.date_label_bn || '২৪ ডিসেম্বর ২০২৬'
    : motherDashboard?.next_checkup?.date_label_en || '24 Dec 2026';

  const nextCheckupFacility = isBn
    ? motherDashboard?.next_checkup?.facility_bn || 'সাভার উপজেলা স্বাস্থ্য কমপ্লেক্স'
    : motherDashboard?.next_checkup?.facility_en || 'Savar Upazila Health Complex';

  const bpRaw = motherDashboard?.latest_vitals?.bp;
  const hasBp = Boolean(bpRaw && bpRaw !== 'মাপা হয়নি' && bpRaw !== 'Not recorded');
  const bpText = motherDashboard?.latest_vitals?.bp || null;
  const sysBp = Number(motherDashboard?.latest_vitals?.systolic_bp || 0);
  const diaBp = Number(motherDashboard?.latest_vitals?.diastolic_bp || 0);
  const bpIsHigh = hasBp && (sysBp >= 140 || diaBp >= 90);

  const hbRaw = motherDashboard?.latest_vitals?.hemoglobin_g_dl;
  const hasHb = hbRaw !== null && hbRaw !== undefined;
  const hbValue = hasHb ? hbRaw : null;
  const hbIsLow = hasHb && Number(hbValue) < 10.5;

  const vitalsDateLabel = isBn
    ? motherDashboard?.latest_vitals?.recorded_label_bn || '৩ ডিসেম্বর ২০২৬ · ক্লিনিক/CHW রেকর্ড'
    : motherDashboard?.latest_vitals?.recorded_label_en || '03 Dec 2026 · Clinic/CHW record';

  const uploadedMedicines = motherDashboard?.latest_vitals?.prescribed_medicines || [];
  const isNewbornMode = Boolean(motherDashboard?.is_newborn_mode);

  const stageCondition = bpIsHigh
    ? 'RED'
    : hbIsLow || (hasBp && (sysBp >= 130 || diaBp >= 85))
      ? 'YELLOW'
      : 'GREEN';

  const stageMeta = getStageMeta({
    weeks,
    isNewborn: isNewbornMode,
    condition: stageCondition,
  });

  const handleTriggerEmergency = (signs) => {
    setCheckerOpen(false);
    setEmergencySigns(signs);
    setEmergencyOpen(true);
  };

  const handleAskSubmit = (e) => {
    e.preventDefault();
    const q = askQuery.trim();
    if (!q) {
      navigate('/mother/chat');
      return;
    }
    navigate(`/mother/chat?q=${encodeURIComponent(q)}`);
  };

  const handleQuickAsk = (questionBn, questionEn) => {
    const q = isBn ? questionBn : questionEn;
    navigate(`/mother/chat?q=${encodeURIComponent(q)}`);
  };

  return (
    <MotherLayout>
      {(showCaregiverInfo || showProfileSwitcher) && (
        <div
          className="fixed inset-0 z-10 bg-black/35 sm:bg-transparent"
          aria-hidden="true"
          onClick={() => {
            setShowCaregiverInfo(false);
            setShowProfileSwitcher(false);
          }}
        />
      )}

      <div className="space-y-5">
        {/* Zone 1: Warm Human Greeting + Profile & Caregiver Pill */}
        <section className="relative z-20 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold tracking-wide text-accent-text">
              {getTimeGreeting(isBn)}
            </p>
            <h1 className="font-bn-heading mt-0.5 text-2xl font-bold text-ink-primary sm:text-3xl">
              {motherGreetingName}
            </h1>
            <p className="clinical-num mt-0.5 text-xs font-medium text-ink-muted">
              {motherId}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Family Safety Loop Pill */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowProfileSwitcher(false);
                  setShowCaregiverInfo((prev) => !prev);
                }}
                aria-expanded={showCaregiverInfo}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-teal-brand/20 bg-surface px-3.5 py-1.5 text-xs font-semibold text-teal-brand shadow-hairline transition-all hover:border-teal-brand active:scale-[0.97]"
              >
                <span className="h-2 w-2 rounded-full bg-teal-brand animate-heartbeat" aria-hidden="true" />
                <span>{caregiverBadge}</span>
              </button>

              {showCaregiverInfo && (
                <div
                  role="status"
                  className="animate-soft-pop bento-card fixed inset-x-4 top-24 z-30 rounded-2xl p-4 text-xs text-ink-primary shadow-[0_14px_32px_-8px_rgba(30,41,59,0.18)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-64 sm:p-3.5"
                >
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-brand" />
                    <p className="font-bn-body">
                      {isBn
                        ? `সব চেকআপ রিমাইন্ডার ও জরুরি সতর্কবার্তা ${caregiverFirstName}-এর ফোনে SMS-এ যায়।`
                        : `All checkup reminders and urgent alerts go to ${caregiverFirstName} via SMS.`}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Profile Switcher Pill */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setShowCaregiverInfo(false);
                  setShowProfileSwitcher((prev) => !prev);
                }}
                aria-expanded={showProfileSwitcher}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-rose-coral/15 bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink-primary shadow-hairline transition-all hover:border-rose-coral"
              >
                <span>{isBn ? 'অ্যাকাউন্ট বদল' : 'Switch'}</span>
                <ChevronDown className="h-3.5 w-3.5 text-ink-muted" />
              </button>

              {showProfileSwitcher && (
                <div className="animate-soft-pop bento-card fixed inset-x-4 top-24 z-30 rounded-2xl p-2.5 shadow-[0_14px_32px_-8px_rgba(30,41,59,0.18)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-64 sm:p-2">
                  <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-ink-muted">
                    {isBn ? 'প্রোফাইল নির্বাচন করুন' : 'Select Mother Profile'}
                  </p>
                  <div className="mt-1 space-y-1">
                    {availableMotherProfiles.map((prof) => {
                      const isCurrent = prof.id === motherId;
                      return (
                        <button
                          key={prof.id}
                          type="button"
                          onClick={async () => {
                            setShowProfileSwitcher(false);
                            await switchMotherProfile(prof.id);
                          }}
                          className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                            isCurrent
                              ? 'bg-blush-tint font-bold text-accent-text'
                              : 'text-ink-primary hover:bg-canvas-sub'
                          }`}
                        >
                          <span className="truncate">
                            {isBn ? prof.name_bn : prof.name_en}
                            {prof.isDemo ? (isBn ? ' (ডেমো)' : ' (Demo)') : ''}
                          </span>
                          <span className="clinical-num shrink-0 text-[10px] text-ink-muted">
                            {formatNum(prof.weeks, isBn)}
                            {isBn ? 'স' : 'w'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-1.5 border-t border-border-warm pt-1.5">
                    <Link
                      to="/mother/onboarding"
                      onClick={() => setShowProfileSwitcher(false)}
                      className="flex w-full items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold text-accent-text hover:bg-blush-tint/60"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>{isBn ? '+ নতুন মা অ্যাকাউন্ট' : '+ Register Mother'}</span>
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Smart Conversational Search & Voice Capsule Right at Top */}
        <section
          style={{ animationDelay: '50ms' }}
          className="animate-fade-slide bento-card rounded-[28px] p-3 sm:p-4"
        >
          <form onSubmit={handleAskSubmit} className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/mother/chat')}
              aria-label={isBn ? 'মুখে বলে কথা বলুন' : 'Speak by voice'}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-rose-coral text-white transition-transform hover:scale-105 hover:bg-rose-coral active:scale-95"
            >
              <Mic className="h-5 w-5" />
            </button>

            <input
              type="text"
              value={askQuery}
              onChange={(e) => setAskQuery(e.target.value)}
              placeholder={
                isBn
                  ? `কেমন লাগছে আজ? মুখে বলুন বা লিখে জিজ্ঞেস করুন...`
                  : `How are you feeling today? Ask or speak anything...`
              }
              className="font-bn-body h-11 min-w-0 flex-1 bg-transparent px-1 text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none sm:text-base"
            />

            <button
              type="submit"
              aria-label={isBn ? 'জিজ্ঞেস করুন' : 'Ask'}
              className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-rose-coral px-4 text-xs font-bold text-white transition-all hover:bg-rose-deep active:scale-95 sm:px-5"
            >
              <span className="hidden sm:inline">{isBn ? 'জিজ্ঞেস করুন' : 'Ask'}</span>
              <SendHorizontal className="h-4 w-4" />
            </button>
          </form>

          {/* 1-Tap Mood & Question Pills */}
          <div className="mt-2.5 flex gap-2 overflow-x-auto pt-1 no-scrollbar">
            <button
              type="button"
              onClick={() =>
                handleQuickAsk('আজ আমার কী কী পুষ্টিকর খাবার খাওয়া উচিত?', 'What nutritious foods should I eat today?')
              }
              className="shrink-0 rounded-full bg-canvas-sub px-3.5 py-1.5 text-xs font-semibold text-ink-primary transition-colors hover:bg-blush-tint hover:text-accent-text"
            >
              {isBn ? 'আজ কী খাব?' : 'What to eat today?'}
            </button>
            <button
              type="button"
              onClick={() =>
                handleQuickAsk('কোমর ব্যথা ও পা হালকা ফুলে গেলে কী করব?', 'What to do for mild back pain?')
              }
              className="shrink-0 rounded-full bg-canvas-sub px-3.5 py-1.5 text-xs font-semibold text-ink-primary transition-colors hover:bg-blush-tint hover:text-accent-text"
            >
              {isBn ? 'কোমর ব্যথা হলে?' : 'Back pain relief?'}
            </button>
            <button
              type="button"
              onClick={() => setMentalHealthOpen(true)}
              className="shrink-0 rounded-full bg-peach-soft px-3.5 py-1.5 text-xs font-semibold text-ink-primary transition-colors hover:text-accent-text"
            >
              {isBn ? 'মন অস্থির লাগছে' : 'Feeling anxious'}
            </button>
            <button
              type="button"
              onClick={() => setCheckerOpen(true)}
              className="shrink-0 rounded-full bg-crimson-tint px-3.5 py-1.5 text-xs font-bold text-crimson-alert transition-colors hover:bg-crimson-alert hover:text-white"
            >
              {isBn ? 'জরুরি বিপদচিহ্ন যাচাই' : 'Check danger signs'}
            </button>
          </div>
        </section>

        {/* Main 12-Col Bento Workspace */}
        <div className="grid gap-5 lg:grid-cols-12">
          {/* LEFT BENTO HERO: Living Flo/Apple-Health Baby Dial Sanctuary */}
          <div className="space-y-4 lg:col-span-5">
            <section
              style={{ animationDelay: '90ms' }}
              className="animate-fade-slide bento-blush rounded-[32px] p-5 sm:p-6"
            >
              {/* Status Badge & Pregnancy/Newborn Mode Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold ${
                    stageCondition === 'RED'
                      ? 'bg-crimson-alert/12 text-crimson-alert'
                      : stageCondition === 'YELLOW'
                        ? 'bg-terracotta/15 text-terracotta'
                        : 'bg-teal-brand/12 text-teal-brand'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      stageCondition === 'RED'
                        ? 'bg-crimson-alert'
                        : stageCondition === 'YELLOW'
                          ? 'bg-terracotta'
                          : 'bg-teal-brand'
                    }`}
                  />
                  {isBn ? stageMeta.palette.badgeBn : stageMeta.palette.badgeEn}
                </span>

                <button
                  type="button"
                  onClick={() => toggleNewbornMode(!isNewbornMode)}
                  className="rounded-full bg-surface px-3 py-1 text-[11px] font-bold text-accent-text shadow-hairline transition-all hover:bg-blush-tint active:scale-95"
                >
                  {isNewbornMode
                    ? isBn
                      ? 'গর্ভাবস্থায় ফিরুন'
                      : 'Pregnancy View'
                    : isBn
                      ? 'নবজাতক মোড'
                      : 'Newborn Mode'}
                </button>
              </div>

              {/* Centerpiece Circular Baby Dial */}
              <div className="my-5">
                <BabyProgressDial
                  weeks={weeks}
                  isNewborn={isNewbornMode}
                  condition={stageCondition}
                  size={212}
                />
              </div>

              {/* Concise Stage & Weight Readout */}
              <div className="text-center">
                <h2 className="font-bn-heading text-xl font-bold text-ink-primary">
                  {isNewbornMode
                    ? isBn
                      ? 'নবজাতক ও প্রসবোত্তর যত্ন'
                      : 'Newborn & Postpartum Care'
                    : monthHeading}
                </h2>
                <p className="clinical-num mt-0.5 text-xs font-bold text-accent-text">
                  {isNewbornMode
                    ? isBn
                      ? 'মায়ের বিশ্রাম ও জন্ম-পরবর্তী টিকা'
                      : 'Maternal recovery & birth vaccines'
                    : `${growthSummary} · ${eddLabel}`}
                </p>
                <p className="font-bn-body mx-auto mt-2 max-w-sm text-xs leading-relaxed text-ink-muted">
                  {isNewbornMode
                    ? isBn
                      ? 'প্রথম ৪২ দিন নিয়মিত মায়ের বিশ্রাম ও নবজাতকের বিসিজি টিকা নিশ্চিত করুন।'
                      : 'Ensure adequate maternal rest and timely BCG & OPV-0 birth vaccines.'
                    : milestoneText}
                </p>
              </div>

              {/* Integrated Typographic Vitals Strip (Zero extra stacked boxes) */}
              <div className="mt-5 rounded-2xl bg-surface/90 px-4 py-3 shadow-hairline">
                <div className="grid grid-cols-2 divide-x divide-border-warm">
                  <div className="pr-3">
                    <p className="text-[11px] font-medium text-ink-muted">
                      {isBn ? 'সর্বশেষ রক্তচাপ' : 'Last Recorded BP'}
                    </p>
                    {hasBp ? (
                      <p className="clinical-num mt-0.5 text-sm font-bold text-ink-primary">
                        {formatNum(bpText, isBn)}{' '}
                        <span
                          className={`font-bn-body text-[11px] font-semibold ${
                            bpIsHigh ? 'text-crimson-alert' : 'text-teal-brand'
                          }`}
                        >
                          ({bpIsHigh ? (isBn ? 'উচ্চ' : 'High') : isBn ? 'স্বাভাবিক' : 'Normal'})
                        </span>
                      </p>
                    ) : (
                      <p className="mt-0.5 text-xs font-semibold text-ink-muted">
                        {isBn ? 'মাপা হয়নি' : 'Not recorded'}
                      </p>
                    )}
                  </div>

                  <div className="pl-3">
                    <p className="text-[11px] font-medium text-ink-muted">
                      {isBn ? 'হিমোগ্লোবিন' : 'Hemoglobin'}
                    </p>
                    {hasHb ? (
                      <p className="clinical-num mt-0.5 text-sm font-bold text-ink-primary">
                        {formatNum(hbValue, isBn)} g/dL{' '}
                        <span
                          className={`font-bn-body text-[11px] font-semibold ${
                            hbIsLow ? 'text-terracotta' : 'text-teal-brand'
                          }`}
                        >
                          ({hbIsLow ? (isBn ? 'কম' : 'Low') : isBn ? 'ভালো' : 'Good'})
                        </span>
                      </p>
                    ) : (
                      <p className="mt-0.5 text-xs font-semibold text-ink-muted">
                        {isBn ? 'মাপা হয়নি' : 'Not recorded'}
                      </p>
                    )}
                  </div>
                </div>
                <p className="mt-1.5 border-t border-border-warm pt-1.5 text-[10px] text-ink-muted">
                  {vitalsDateLabel}
                </p>
              </div>

              {/* Next Checkup Inline Strip */}
              <div className="mt-3 flex items-center justify-between rounded-2xl border border-rose-coral/15 bg-surface/90 px-4 py-2.5 text-xs shadow-hairline">
                <span className="inline-flex items-center gap-1.5 font-semibold text-accent-text">
                  <Calendar className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {isBn
                      ? `পরবর্তী চেকআপ: ${nextCheckupDate}`
                      : `Next Visit: ${nextCheckupDate}`}
                  </span>
                </span>
                <span className="truncate pl-2 text-[11px] text-ink-muted">
                  {nextCheckupFacility}
                </span>
              </div>
            </section>

            {/* Medicines ONLY appear if extracted from an uploaded & saved prescription */}
            {uploadedMedicines.length > 0 && (
              <section className="animate-fade-slide bento-card rounded-[26px] p-4">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blush-tint text-accent-text">
                    <Pill className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-bn-heading text-sm font-bold text-ink-primary">
                      {isBn ? 'আপলোড করা প্রেসক্রিপশনের ওষুধ' : 'Medicines from Uploaded Rx'}
                    </h2>
                    <p className="text-[10px] text-ink-muted">
                      {isBn
                        ? 'শুধুমাত্র আপনার আপলোড করা প্রেসক্রিপশন থেকে'
                        : 'Extracted solely from your uploaded prescription'}
                    </p>
                  </div>
                </div>
                <ul className="mt-3 space-y-2">
                  {uploadedMedicines.map((med, idx) => (
                    <li
                      key={`${med.name}-${idx}`}
                      className="rounded-2xl bg-canvas-sub px-3.5 py-2 text-xs"
                    >
                      <p className="font-en font-bold text-ink-primary">{med.name}</p>
                      <p className="font-bn-body mt-0.5 text-ink-muted">
                        {isBn ? med.timing_bn : med.timing_en}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          {/* RIGHT BENTO WORKSPACE: 4 Core Tiles + Smart Care Trio + Readiness Strip */}
          <div className="space-y-4 lg:col-span-7">
            {/* 4 Spacious Pastel-Icon Bento Action Tiles */}
            <section aria-label={isBn ? 'প্রধান সেবাসমূহ' : 'Main actions'}>
              <div className="grid grid-cols-2 gap-3.5">
                {/* Tile 1: Voice Companion */}
                <button
                  type="button"
                  onClick={() => navigate('/mother/chat')}
                  style={{ animationDelay: '70ms' }}
                  className="group animate-fade-slide bento-card card-interactive flex min-h-[144px] flex-col justify-between rounded-[28px] p-4 text-left sm:min-h-[156px] sm:p-5"
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-blush-tint text-accent-text transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3">
                      <Mic className="h-5 w-5" />
                    </span>
                    <ArrowRight className="h-4 w-4 text-ink-muted transition-transform duration-300 group-hover:translate-x-1 group-hover:text-accent-text" />
                  </div>
                  <div className="mt-3">
                    <p className="font-bn-heading text-base font-bold text-ink-primary sm:text-lg">
                      {isBn ? 'কথা বলে জানুন' : 'Ask by Voice'}
                    </p>
                    <p className="font-bn-body mt-0.5 text-xs text-ink-muted">
                      {isBn ? 'বাংলা ভয়েস সঙ্গী' : 'Bangla voice companion'}
                    </p>
                  </div>
                </button>

                {/* Tile 2: Danger Signs & SOS */}
                <button
                  type="button"
                  onClick={() => setCheckerOpen(true)}
                  style={{ animationDelay: '120ms' }}
                  className="group animate-fade-slide bento-card card-interactive flex min-h-[144px] flex-col justify-between rounded-[28px] border-crimson-alert/20 p-4 text-left sm:min-h-[156px] sm:p-5"
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-crimson-tint text-crimson-alert transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                      <ShieldAlert className="h-5 w-5" />
                    </span>
                    <ArrowRight className="h-4 w-4 text-ink-muted transition-transform duration-300 group-hover:translate-x-1 group-hover:text-crimson-alert" />
                  </div>
                  <div className="mt-3">
                    <p className="font-bn-heading text-base font-bold text-ink-primary sm:text-lg">
                      {isBn ? 'বিপদচিহ্ন ও SOS' : 'Danger Signs'}
                    </p>
                    <p className="font-bn-body mt-0.5 text-xs text-ink-muted">
                      {isBn ? '৮টি জরুরি লক্ষণ' : '8 urgent safety checks'}
                    </p>
                  </div>
                </button>

                {/* Tile 3: Prescription & Reports OCR */}
                <button
                  type="button"
                  onClick={() => navigate('/mother/records?tab=ocr')}
                  style={{ animationDelay: '170ms' }}
                  className="group animate-fade-slide bento-card card-interactive flex min-h-[144px] flex-col justify-between rounded-[28px] p-4 text-left sm:min-h-[156px] sm:p-5"
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-peach-soft text-terracotta transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3">
                      <Camera className="h-5 w-5" />
                    </span>
                    <ArrowRight className="h-4 w-4 text-ink-muted transition-transform duration-300 group-hover:translate-x-1 group-hover:text-terracotta" />
                  </div>
                  <div className="mt-3">
                    <p className="font-bn-heading text-base font-bold text-ink-primary sm:text-lg">
                      {isBn ? 'প্রেসক্রিপশন রাখুন' : 'Scan Report & Rx'}
                    </p>
                    <p className="font-bn-body mt-0.5 text-xs text-ink-muted">
                      {isBn ? 'ছবি থেকে সহজ বাংলা' : 'Photo to plain Bangla'}
                    </p>
                  </div>
                </button>

                {/* Tile 4: Checkups & EPI */}
                <button
                  type="button"
                  onClick={() => navigate('/mother/records?tab=schedule')}
                  style={{ animationDelay: '220ms' }}
                  className="group animate-fade-slide bento-card card-interactive flex min-h-[144px] flex-col justify-between rounded-[28px] p-4 text-left sm:min-h-[156px] sm:p-5"
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-sage text-teal-brand transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                      <Calendar className="h-5 w-5" />
                    </span>
                    <ArrowRight className="h-4 w-4 text-ink-muted transition-transform duration-300 group-hover:translate-x-1 group-hover:text-teal-brand" />
                  </div>
                  <div className="mt-3">
                    <p className="font-bn-heading text-base font-bold text-ink-primary sm:text-lg">
                      {isBn ? 'চেকআপ ও টিকা' : 'Checkups & EPI'}
                    </p>
                    <p className="font-bn-body mt-0.5 text-xs text-ink-muted">
                      {isBn ? 'আগামী ভিজিট ও সূচি' : 'ANC visits & newborn'}
                    </p>
                  </div>
                </button>
              </div>
            </section>

            {/* Today's Smart Care Trio (Water, Baby Kicks, Nutrition & Calm) */}
            <section
              style={{ animationDelay: '260ms' }}
              className="animate-fade-slide grid gap-3.5 sm:grid-cols-3"
              aria-label={isBn ? 'আজকের যত্ন' : "Today's daily care"}
            >
              {/* Bento Widget 1: Interactive 1-Tap Hydration */}
              <div className="bento-card flex flex-col justify-between rounded-[26px] p-4">
                <div className="flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blush-tint text-accent-text">
                    <Droplets className="h-4 w-4" />
                  </span>
                  <span className="clinical-num text-sm font-bold text-accent-text">
                    {formatNum(waterGlasses, isBn)}/{formatNum(8, isBn)}
                  </span>
                </div>

                <div className="mt-3">
                  <p className="font-bn-heading text-sm font-bold text-ink-primary">
                    {isBn ? 'নিরাপদ পানি' : 'Daily Water'}
                  </p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-canvas-sub">
                    <div
                      className="h-full rounded-full bg-rose-coral transition-all duration-500"
                      style={{ width: `${Math.round((waterGlasses / 8) * 100)}%` }}
                    />
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSetWaterGlasses(waterGlasses + 1)}
                    disabled={waterGlasses >= 8}
                    className="flex flex-1 items-center justify-center gap-1 rounded-full bg-rose-coral py-2 text-xs font-bold text-white transition-all hover:bg-rose-deep active:scale-95 disabled:opacity-45"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{isBn ? '১ গ্লাস' : '1 Glass'}</span>
                  </button>
                  {waterGlasses > 0 && (
                    <button
                      type="button"
                      onClick={() => handleSetWaterGlasses(waterGlasses - 1)}
                      aria-label={isBn ? '১ গ্লাস কমান' : 'Decrease 1 glass'}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-canvas-sub text-xs font-bold text-ink-muted hover:text-ink-primary"
                    >
                      −
                    </button>
                  )}
                </div>
              </div>

              {/* Bento Widget 2: Baby Kick Tracker */}
              <button
                type="button"
                onClick={() => setKickCounterOpen(true)}
                className="group bento-card card-interactive flex flex-col justify-between rounded-[26px] p-4 text-left"
              >
                <div className="flex w-full items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blush-tint text-accent-text transition-transform duration-300 group-hover:scale-110">
                    <Footprints className="h-4 w-4" />
                  </span>
                  <span className="clinical-num text-sm font-bold text-accent-text">
                    {formatNum(todayKicks, isBn)}/{formatNum(10, isBn)}
                  </span>
                </div>

                <div className="mt-3 w-full">
                  <p className="font-bn-heading text-sm font-bold text-ink-primary">
                    {isBn ? 'বাচ্চার নড়াচড়া' : 'Baby Kicks'}
                  </p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-canvas-sub">
                    <div
                      className="h-full rounded-full bg-rose-coral transition-all duration-500"
                      style={{ width: `${Math.min(100, todayKicks * 10)}%` }}
                    />
                  </div>
                </div>

                <p className="mt-3 text-xs font-bold text-accent-text">
                  {isBn ? 'গুনতে ট্যাপ করুন →' : 'Tap to count →'}
                </p>
              </button>

              {/* Bento Widget 3: Nutrition & Mental Calm */}
              <div className="bento-card flex flex-col justify-between rounded-[26px] p-4">
                <p className="font-bn-heading text-xs font-bold uppercase tracking-wide text-ink-muted">
                  {isBn ? 'পুষ্টি ও মন' : 'Food & Calm'}
                </p>

                <div className="mt-2.5 space-y-2">
                  <button
                    type="button"
                    onClick={() => setDietPlannerOpen(true)}
                    className="flex w-full items-center justify-between rounded-2xl bg-blush-tint px-3 py-2.5 text-left text-xs font-bold text-accent-text transition-all hover:brightness-95 active:scale-95"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Utensils className="h-3.5 w-3.5 shrink-0" />
                      <span>{isBn ? 'আজকের খাবার' : 'Meal Plan'}</span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setMentalHealthOpen(true)}
                    className="flex w-full items-center justify-between rounded-2xl bg-blush-tint px-3 py-2.5 text-left text-xs font-bold text-accent-text transition-all hover:brightness-95 active:scale-95"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Heart className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">
                        {latestMood
                          ? isBn
                            ? latestMood.label_bn
                            : latestMood.label_en
                          : isBn
                            ? 'মুড ও ব্রিদিং'
                            : 'Mood & Calm'}
                      </span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                </div>
              </div>
            </section>

            {/* Compact Readiness & Emergency Bar */}
            <section
              style={{ animationDelay: '300ms' }}
              className="animate-fade-slide bento-card flex flex-wrap items-center justify-between gap-2.5 rounded-[24px] p-3 sm:px-4"
            >
              <button
                type="button"
                onClick={() => setSmartCardOpen(true)}
                className="inline-flex items-center gap-2 rounded-full bg-canvas-sub px-3.5 py-2 text-xs font-bold text-ink-primary transition-colors hover:bg-blush-tint hover:text-accent-text active:scale-95"
              >
                <QrCode className="h-4 w-4 text-accent-text" />
                <span>{isBn ? 'স্মার্ট কার্ড ও রক্তদাতা' : 'Smart Card & Blood'}</span>
              </button>

              <button
                type="button"
                onClick={() => setAmbulanceSosOpen(true)}
                className="inline-flex items-center gap-2 rounded-full bg-crimson-tint px-3.5 py-2 text-xs font-bold text-crimson-alert transition-colors hover:bg-crimson-alert hover:text-white active:scale-95"
              >
                <Ambulance className="h-4 w-4" />
                <span>{isBn ? '১-ট্যাপ অ্যাম্বুলেন্স' : '1-Tap Ambulance'}</span>
              </button>

              <Link
                to="/guide"
                className="inline-flex items-center gap-1.5 rounded-full bg-canvas-sub px-3.5 py-2 text-xs font-bold text-ink-primary transition-colors hover:bg-blush-tint hover:text-accent-text active:scale-95"
              >
                <BookOpen className="h-3.5 w-3.5 text-accent-text" />
                <span>{isBn ? 'পূর্ণ গাইড' : 'Full Guide'}</span>
              </Link>
            </section>
          </div>
        </div>
      </div>

      {/* Modals */}
      <DangerSignCheckerModal
        isOpen={checkerOpen}
        onClose={() => setCheckerOpen(false)}
        onTriggerEmergency={handleTriggerEmergency}
      />

      <EmergencyTakeoverOverlay
        isOpen={emergencyOpen}
        onClose={() => setEmergencyOpen(false)}
        detectedSigns={emergencySigns}
      />

      <MentalHealthModal
        isOpen={mentalHealthOpen}
        onClose={() => setMentalHealthOpen(false)}
      />

      <KickCounterModal
        isOpen={kickCounterOpen}
        onClose={() => setKickCounterOpen(false)}
        onCheckDangerSigns={() => setCheckerOpen(true)}
      />

      <SmartHealthCardModal
        isOpen={smartCardOpen}
        onClose={() => setSmartCardOpen(false)}
      />

      <SosModal
        isOpen={ambulanceSosOpen}
        onClose={() => setAmbulanceSosOpen(false)}
      />

      <DietPlannerModal
        isOpen={dietPlannerOpen}
        onClose={() => setDietPlannerOpen(false)}
      />
    </MotherLayout>
  );
}
