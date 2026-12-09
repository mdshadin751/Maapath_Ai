import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardPlus,
  HeartHandshake,
  Mic,
  PhoneCall,
  QrCode,
  ShieldCheck,
  Stethoscope,
  UserRound,
  Volume2,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import BabyProgressDial from '../components/mother/BabyProgressDial';
import { FamilyLoopArt } from '../components/ui/MaternalIllustrations';
import { useApp } from '../context/AppContext';
import { createRoleSession } from '../services/api';
import { PRIMARY_MOTHER_ID } from '../data/mockData';
import { formatNum, toBnDigits } from '../utils/locale';

export default function LandingPage() {
  const {
    language,
    setActiveRole,
    motherDashboard,
    refreshMotherDashboard,
    hasOnboardedMother,
    switchMotherProfile,
  } = useApp();
  const [switchingRole, setSwitchingRole] = useState(null);
  const [previewTab, setPreviewTab] = useState('home');
  const navigate = useNavigate();
  const location = useLocation();
  const isBn = language === 'bn';

  useEffect(() => {
    if (!motherDashboard) {
      refreshMotherDashboard();
    }
  }, [motherDashboard, refreshMotherDashboard]);

  useEffect(() => {
    if (location.hash === '#how-it-works') {
      const el = document.getElementById('how-it-works');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [location.hash]);

  const handleRoleEnter = async (role, path) => {
    setSwitchingRole(role);
    try {
      await createRoleSession({ role });
      setActiveRole(role);
      navigate(path);
    } finally {
      setSwitchingRole(null);
    }
  };

  const caregiverBadge = isBn
    ? motherDashboard?.caregiver?.badge_bn || 'স্বামী: রাফি যুক্ত আছেন'
    : motherDashboard?.caregiver?.badge_en || 'Husband: Rafi Connected';

  const weeks = motherDashboard?.pregnancy?.gestational_weeks || 24;

  const monthLabel = isBn
    ? motherDashboard?.pregnancy?.month_label_bn || `৬ষ্ঠ মাস · ${toBnDigits(weeks)} সপ্তাহ চলছে`
    : motherDashboard?.pregnancy?.month_label_en || `6th Month · Week ${weeks}`;

  const growthSummary = isBn
    ? motherDashboard?.pregnancy?.growth_summary_bn ||
      'আনুমানিক ওজন ~৬০০ গ্রাম · দৈর্ঘ্য ~৩০ সেমি'
    : motherDashboard?.pregnancy?.growth_summary_en ||
      'Est. weight ~600 g · Length ~30 cm';

  const eddLabel = isBn
    ? motherDashboard?.pregnancy?.edd_label_bn || '১০ মার্চ ২০২৭'
    : motherDashboard?.pregnancy?.edd_label_en || '10 March 2027';

  const bpReading = motherDashboard?.latest_vitals?.bp || '118/76';

  const nextCheckupDate = isBn
    ? motherDashboard?.next_checkup?.date_label_bn || '২৪ ডিসেম্বর ২০২৬'
    : motherDashboard?.next_checkup?.date_label_en || '24 Dec 2026';

  const nextCheckupFacility = isBn
    ? motherDashboard?.next_checkup?.facility_bn || 'সাভার উপজেলা স্বাস্থ্য কমপ্লেক্স'
    : motherDashboard?.next_checkup?.facility_en || 'Savar Upazila Health Complex';

  const howItWorksSteps = [
    {
      num: '০১',
      numEn: '01',
      titleBn: 'মায়ের সহজ বাংলা ভয়েস সঙ্গী',
      titleEn: 'Simple Bangla Voice Companion',
      descBn:
        'জটিল মেনু বা মেডিকেল শব্দ ছাড়াই মা নিজের ভাষায় কথা বলে পরামর্শ ও প্রেসক্রিপশন ছবি থেকে তথ্য রাখতে পারবেন।',
      descEn:
        'Ask questions by voice in everyday Bangla and save clinic notes simply by snapping a prescription photo.',
    },
    {
      num: '০২',
      numEn: '02',
      titleBn: 'স্বামী ও পরিবারের সেফটি লুপ',
      titleEn: 'Husband & Family Safety Loop',
      descBn:
        'প্রতিটি চেকআপের রিমাইন্ডার ও জরুরি বিপদচিহ্নের বার্তা স্বয়ংক্রিয়ভাবে স্বামী বা অভিভাবকের ফোনে পৌঁছে যায়।',
      descEn:
        'Checkup reminders and urgent danger alerts automatically reach the husband or guardian by SMS.',
    },
    {
      num: '০৩',
      numEn: '03',
      titleBn: 'স্বাস্থ্যকর্মী থেকে হাসপাতালের সেতু',
      titleEn: 'CHW to Priority Hospital Referral',
      descBn:
        'স্বাস্থ্যকর্মীরা অফলাইনেও তথ্য নিয়ে ঝুঁকিপূর্ণ মায়ের জন্য তাৎক্ষণিক QR-কোডযুক্ত রেফারেল স্লিপ তৈরি করেন।',
      descEn:
        'Field workers capture vitals offline and issue instant QR-coded digital referral slips to the hospital.',
    },
  ];

  return (
    <div className="mother-canvas min-h-screen text-ink-primary flex flex-col">
      <Navbar />

      <main className="flex-1">
        {/* Blush Bento Editorial 2-Column Hero */}
        <section className="mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6 sm:pt-12 lg:py-14">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Column: Copy + 3 Clean Role Bento Cards */}
            <div className="lg:col-span-7">
              <p className="animate-fade-slide inline-flex items-center gap-2 rounded-full border border-[#E85D75]/20 bg-white px-4 py-1.5 text-xs font-bold text-[#E85D75] shadow-hairline">
                <span className="h-2 w-2 rounded-full bg-[#E85D75] animate-heartbeat" aria-hidden="true" />
                <HeartHandshake className="h-3.5 w-3.5" />
                <span>
                  {isBn
                    ? 'বাংলাদেশের মা ও পরিবারের স্বাস্থ্যসঙ্গী'
                    : 'Maternal & Newborn Care Companion · Bangladesh'}
                </span>
              </p>

              <h1
                style={{ animationDelay: '70ms' }}
                className="font-bn-heading animate-fade-slide mt-4 text-3xl font-bold tracking-tight text-ink-primary sm:text-4xl lg:text-[42px]"
              >
                {isBn
                  ? 'নিরাপদ মাতৃত্ব ও সুস্থ নবজাতকের জন্য আপনার বিশ্বস্ত স্মার্ট সঙ্গী'
                  : 'Your warm, smart companion for safe motherhood and newborns'}
              </h1>

              <p
                style={{ animationDelay: '120ms' }}
                className="font-bn-body animate-fade-slide mt-3.5 max-w-xl text-base text-ink-muted sm:text-lg"
              >
                {isBn
                  ? 'সহজ বাংলায় কথা বলে পরামর্শ নিন, চেকআপের রিমাইন্ডার পান এবং জরুরি মুহূর্তে দ্রুত হাসপাতালে পৌঁছান।'
                  : 'Speak in everyday Bangla for guidance, track checkups effortlessly, and reach timely hospital care.'}
              </p>

              {/* 3 Soft Bento Role Entry Cards */}
              <div className="mt-7 space-y-3.5">
                {/* 1. Primary Mother Rose-Coral Bento Card */}
                <div
                  style={{ animationDelay: '170ms' }}
                  className="animate-fade-slide card-interactive rounded-[28px] bg-[#E85D75] p-1.5 text-white shadow-[0_12px_28px_-10px_rgba(232,93,117,0.42)]"
                >
                  <button
                    type="button"
                    disabled={switchingRole !== null}
                    onClick={() =>
                      handleRoleEnter(
                        'mother',
                        hasOnboardedMother ? '/mother' : '/mother/onboarding'
                      )
                    }
                    className="touch-target group flex w-full items-center justify-between gap-4 rounded-[22px] px-4 py-3.5 text-left text-white transition-colors hover:bg-white/[0.07] disabled:opacity-75"
                  >
                    <div className="flex items-start gap-3.5">
                      <span className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/20 text-white transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3">
                        <UserRound className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="font-bn-heading text-lg font-bold leading-snug">
                          {isBn ? 'আমি একজন মা' : 'I am an Expectant Mother'}
                        </p>
                        <p className="font-bn-body mt-0.5 text-sm text-white/90">
                          {isBn
                            ? 'বাচ্চার বৃদ্ধি ডায়াল, বাংলা ভয়েস পরামর্শ ও চেকআপ'
                            : 'Baby growth dial, Bangla voice companion & checkups'}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-5 w-5 shrink-0 transition-transform duration-300 group-hover:translate-x-1" />
                  </button>

                  <div className="grid grid-cols-2 gap-2 border-t border-white/20 px-2 pb-1.5 pt-2">
                    <button
                      type="button"
                      disabled={switchingRole !== null}
                      onClick={() => handleRoleEnter('mother', '/mother/onboarding')}
                      className="min-h-[40px] rounded-full bg-[#C9415A] px-3 py-1.5 text-xs font-bold text-white transition-all hover:bg-[#B8374F] active:scale-[0.97]"
                    >
                      {isBn ? 'লগইন / নতুন অ্যাকাউন্ট' : 'Sign In / New Account'}
                    </button>
                    <button
                      type="button"
                      disabled={switchingRole !== null}
                      onClick={async () => {
                        await switchMotherProfile(PRIMARY_MOTHER_ID);
                        await handleRoleEnter('mother', '/mother');
                      }}
                      className="min-h-[40px] rounded-full bg-white px-3 py-1.5 text-xs font-bold text-[#E85D75] transition-all hover:bg-[#FFF8F9] active:scale-[0.97]"
                    >
                      {isBn ? 'ডেমো প্রোফাইল দেখুন' : 'View Demo Profile'}
                    </button>
                  </div>
                </div>

                {/* 2. CHW Bento Card */}
                <button
                  type="button"
                  disabled={switchingRole !== null}
                  onClick={() => handleRoleEnter('chw', '/chw')}
                  style={{ animationDelay: '230ms' }}
                  className="animate-fade-slide bento-card card-interactive touch-target group flex w-full items-center justify-between gap-4 rounded-[26px] px-5 py-4 text-left disabled:opacity-75"
                >
                  <div className="flex items-center gap-3.5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#EDF7F4] text-teal-brand transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                      <ClipboardPlus className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="font-bn-heading text-base font-bold text-ink-primary">
                        {isBn ? 'স্বাস্থ্যকর্মী (CHW)' : 'Community Health Worker (CHW)'}
                      </p>
                      <p className="font-bn-body mt-0.5 text-xs text-ink-muted sm:text-sm">
                        {isBn
                          ? '৬০ সেকেন্ডে নিবন্ধন, অফলাইন ভাইটালস ও QR রেফারেল'
                          : '60s registration, offline vitals & QR referral slip'}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-5 w-5 shrink-0 text-teal-brand transition-transform duration-300 group-hover:translate-x-1" />
                </button>

                {/* 3. Doctor & Admin Bento Pill Card */}
                <button
                  type="button"
                  disabled={switchingRole !== null}
                  onClick={() => handleRoleEnter('admin', '/admin')}
                  style={{ animationDelay: '280ms' }}
                  className="animate-fade-slide bento-card card-interactive touch-target group flex w-full items-center justify-between gap-4 rounded-[24px] px-5 py-3.5 text-left disabled:opacity-75"
                >
                  <div className="flex items-center gap-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFEFF2] text-[#E85D75] transition-transform duration-300 group-hover:scale-110">
                      <Stethoscope className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="font-bn-heading text-sm font-bold text-ink-primary">
                        {isBn ? 'ডাক্তার ও অ্যাডমিন কমান্ড সেন্টার' : 'Doctor & Admin Portal'}
                      </p>
                      <p className="font-bn-body text-xs text-ink-muted">
                        {isBn
                          ? 'রোগীর ৩৬০° ক্লিনিক্যাল ভিউ ও AI Ops মনিটরিং'
                          : '360° patient clinical view & AI ops'}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#E85D75] transition-transform duration-300 group-hover:translate-x-1" />
                </button>
              </div>
            </div>

            {/* Right Column: Live Blush Mobile Showcase Matching /mother */}
            <div className="lg:col-span-5">
              <div
                style={{ animationDelay: '140ms' }}
                className="animate-soft-pop mx-auto max-w-[362px]"
              >
                <div className="rounded-[38px] border-[6px] border-ink-primary bg-[#FFF8F9] p-3.5 shadow-[0_14px_34px_-12px_rgba(30,41,59,0.22)]">
                  <div className="mx-auto mb-2.5 h-1.5 w-16 rounded-full bg-ink-primary/15" />

                  {/* 3-Tab Switcher inside Phone Frame */}
                  <div
                    role="tablist"
                    aria-label={isBn ? 'লাইভ অ্যাপ প্রিভিউ' : 'Live app preview tabs'}
                    className="mb-3 grid grid-cols-3 gap-1 rounded-full border border-[#E85D75]/15 bg-white p-1"
                  >
                    {[
                      { id: 'home', bn: 'হোম', en: 'Home' },
                      { id: 'voice', bn: 'ভয়েস', en: 'Voice' },
                      { id: 'safety', bn: 'সুরক্ষা', en: 'Safety' },
                    ].map((tab) => {
                      const active = previewTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setPreviewTab(tab.id)}
                          className={`rounded-full py-1.5 text-[11px] font-bold transition-all active:scale-[0.97] ${
                            active
                              ? 'bg-[#E85D75] text-white'
                              : 'text-ink-muted hover:text-ink-primary'
                          }`}
                        >
                          {isBn ? tab.bn : tab.en}
                        </button>
                      );
                    })}
                  </div>

                  {previewTab === 'home' && (
                    <div key="preview-home" className="animate-fade-slide space-y-2.5">
                      <div className="bento-card rounded-2xl p-3">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-[10px] font-bold text-[#E85D75]">
                              {isBn ? 'আসসালামু আলাইকুম' : 'Welcome'}
                            </p>
                            <p className="font-bn-heading text-sm font-bold text-ink-primary">
                              {isBn ? 'সামিয়া আপা' : 'Samia Apa'}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#EDF7F4] px-2.5 py-1 text-[10px] font-bold text-teal-brand">
                            <span className="h-1.5 w-1.5 rounded-full bg-teal-brand animate-heartbeat" />
                            {caregiverBadge}
                          </span>
                        </div>
                      </div>

                      <div className="bento-blush rounded-3xl p-3.5 text-center">
                        <BabyProgressDial
                          weeks={weeks}
                          isNewborn={Boolean(motherDashboard?.is_newborn_mode)}
                          condition="GREEN"
                          size={136}
                        />
                        <p className="font-bn-heading mt-3 text-sm font-bold text-ink-primary">
                          {monthLabel}
                        </p>
                        <p className="clinical-num mt-0.5 text-[11px] font-bold text-[#E85D75]">
                          {growthSummary} · {eddLabel}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="bento-card rounded-2xl px-3 py-2 text-xs">
                          <span className="block text-[10px] text-ink-muted">
                            {isBn ? 'রক্তচাপ' : 'Blood Pressure'}
                          </span>
                          <span className="clinical-num font-bold text-ink-primary">
                            {formatNum(bpReading, isBn)}{' '}
                            <span className="text-[10px] text-teal-brand">
                              ({isBn ? 'স্বাভাবিক' : 'OK'})
                            </span>
                          </span>
                        </div>
                        <div className="bento-mint rounded-2xl px-3 py-2 text-xs">
                          <span className="block text-[10px] text-ink-muted">
                            {isBn ? 'পরবর্তী চেকআপ' : 'Next Visit'}
                          </span>
                          <span className="clinical-num truncate block font-bold text-teal-brand">
                            {nextCheckupDate}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRoleEnter('mother', '/mother/chat')}
                        className="touch-target group flex w-full items-center justify-between rounded-full bg-[#E85D75] px-4 py-2.5 text-xs font-bold text-white transition-all hover:bg-[#D64560]"
                      >
                        <span className="flex items-center gap-2">
                          <Mic className="h-4 w-4 transition-transform group-hover:scale-110" />
                          {isBn ? 'কথা বলে জানুন' : 'Ask by Voice'}
                        </span>
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                      </button>
                    </div>
                  )}

                  {previewTab === 'voice' && (
                    <div key="preview-voice" className="animate-fade-slide space-y-3">
                      <div className="bento-card rounded-2xl p-3.5">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E85D75]">
                            <Volume2 className="h-4 w-4" />
                            <span>{isBn ? 'সহজ বাংলা ভয়েস সঙ্গী' : 'Bangla Voice Companion'}</span>
                          </span>
                          <span className="flex h-4 items-end gap-0.5" aria-hidden="true">
                            {[0, 110, 220, 90].map((d, idx) => (
                              <span
                                key={idx}
                                style={{ animationDelay: `${d}ms` }}
                                className="h-3 w-1 rounded-full bg-[#E85D75] animate-voice-bar"
                              />
                            ))}
                          </span>
                        </div>
                        <p className="font-bn-body mt-1 text-[11px] text-ink-muted">
                          {isBn
                            ? 'টাইপ না করেই মুখে বলুন, অডিওতে উত্তর শুনুন'
                            : 'Ask aloud without typing & listen in plain Bangla'}
                        </p>
                      </div>

                      <div className="flex justify-end">
                        <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[#E85D75] px-3.5 py-2.5 text-xs text-white">
                          <p className="font-bn-body">
                            {isBn
                              ? '“বাচ্চার নড়াচড়া দিনে কতবার হওয়া স্বাভাবিক?”'
                              : '“How often should the baby move each day?”'}
                          </p>
                        </div>
                      </div>

                      <div className="bento-card rounded-2xl rounded-bl-sm p-3.5">
                        <p className="text-[11px] font-bold text-teal-brand">
                          {isBn ? 'ডাক্তার-ভেরিফায়েড উত্তর' : 'Doctor-Verified Answer'}
                        </p>
                        <p className="font-bn-body mt-1 text-xs leading-relaxed text-ink-primary">
                          {isBn
                            ? '২৪ সপ্তাহের পর ২ ঘণ্টায় কমপক্ষে ১০ বার নড়াচড়া স্বাভাবিক। ড্যাশবোর্ডের কিক কাউন্টার দিয়ে সহজেই গুনতে পারবেন।'
                            : 'After 24 weeks, at least 10 gentle movements in 2 hours is normal.'}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRoleEnter('mother', '/mother/chat')}
                        className="touch-target group flex w-full items-center justify-between rounded-full bg-[#E85D75] px-4 py-2.5 text-xs font-bold text-white transition-all hover:bg-[#D64560]"
                      >
                        <span className="flex items-center gap-2">
                          <Mic className="h-4 w-4 transition-transform group-hover:scale-110" />
                          {isBn ? 'নিজে কথা বলে দেখুন' : 'Try Voice Chat Live'}
                        </span>
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                      </button>
                    </div>
                  )}

                  {previewTab === 'safety' && (
                    <div key="preview-safety" className="animate-fade-slide space-y-3">
                      <div className="bento-card rounded-2xl border-crimson-alert/25 bg-[#FEF4F4] p-3.5">
                        <div className="flex items-center gap-2 text-crimson-alert">
                          <ShieldCheck className="h-4 w-4 shrink-0" />
                          <p className="font-bn-heading text-xs font-bold">
                            {isBn ? 'পরিবার ও জরুরি সেফটি লুপ' : 'Family & Emergency Safety Loop'}
                          </p>
                        </div>
                        <p className="font-bn-body mt-1 text-[11px] text-ink-muted">
                          {isBn
                            ? '৮টি বিপদচিহ্নের কোনোটি দেখা দিলেই স্বয়ংক্রিয় সতর্কতা'
                            : 'Instant alert if any danger sign appears'}
                        </p>
                      </div>

                      <div className="bento-card rounded-2xl p-3.5">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-teal-brand">
                          {isBn ? 'স্বামী রাফির ফোনে অটো SMS' : 'Auto SMS to Husband Rafi'}
                        </p>
                        <p className="font-bn-body mt-1.5 rounded-xl bg-[#FFF8F9] p-2.5 text-[11px] leading-relaxed text-ink-primary">
                          {isBn
                            ? '“[MaaPath সতর্কতা] সামিয়ার জরুরি লক্ষণ পাওয়া গেছে। ১৬২৬৩-এ কল করুন বা সাভার হাসপাতালে নিয়ে যান।”'
                            : '“[MaaPath Alert] Urgent symptom flagged for Samia. Please call 16263 or visit Savar hospital.”'}
                        </p>
                      </div>

                      <div className="bento-card flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-ink-primary">
                          <PhoneCall className="h-3.5 w-3.5 text-crimson-alert" />
                          {isBn ? 'অ্যাম্বুলেন্স ও ১৬২৬৩' : 'Ambulance & 16263'}
                        </span>
                        <span className="clinical-num font-bold text-crimson-alert">
                          {isBn ? '১৬২৬৩' : '16263'}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={async () => {
                          await switchMotherProfile(PRIMARY_MOTHER_ID);
                          await handleRoleEnter('mother', '/mother');
                        }}
                        className="touch-target group flex w-full items-center justify-between rounded-full bg-[#E85D75] px-4 py-2.5 text-xs font-bold text-white transition-all hover:bg-[#D64560]"
                      >
                        <span>{isBn ? 'সামিয়ার ড্যাশবোর্ড খুলুন' : 'Open Samia Dashboard'}</span>
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                      </button>
                    </div>
                  )}

                  <p className="mt-2.5 text-center text-[10px] text-ink-muted">
                    {nextCheckupFacility}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works (#how-it-works) — Illustrated Family Safety Story */}
        <section
          id="how-it-works"
          className="border-t border-[#E85D75]/12 bg-white py-14 sm:py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid items-center gap-8 md:grid-cols-12">
              <div className="md:col-span-7">
                <p className="text-xs font-bold uppercase tracking-wider text-[#E85D75]">
                  {isBn ? 'কীভাবে কাজ করে' : 'How it works'}
                </p>
                <h2 className="font-bn-heading mt-2 text-2xl font-bold text-ink-primary sm:text-3xl">
                  {isBn
                    ? 'মায়ের ঘর থেকে হাসপাতাল—তিনটি সহজ সেতু'
                    : 'From home to hospital—three gentle bridges'}
                </h2>
                <p className="font-bn-body mt-2.5 text-sm text-ink-muted sm:text-base">
                  {isBn
                    ? 'বিপদ বুঝতে দেরি, সিদ্ধান্ত নিতে দেরি ও হাসপাতালে পৌঁছাতে দেরি—এই তিনটি বাধা দূর করতেই পরিবার ও স্বাস্থ্যকর্মীদের একসাথে যুক্ত করা হয়েছে।'
                    : 'Designed to remove the three delays by connecting mother, husband, CHW, and clinic in real time.'}
                </p>
              </div>
              <div className="flex justify-center md:col-span-5 md:justify-end">
                <FamilyLoopArt className="w-48 sm:w-56" />
              </div>
            </div>

            <div className="mt-8 grid gap-5 md:grid-cols-3">
              {howItWorksSteps.map((step, idx) => {
                const StepIcon = idx === 0 ? Mic : idx === 1 ? HeartHandshake : QrCode;
                const badgeClass =
                  idx === 0
                    ? 'bg-[#FFEFF2] text-[#E85D75]'
                    : idx === 1
                      ? 'bg-[#FFF3EC] text-terracotta'
                      : 'bg-[#EDF7F4] text-teal-brand';

                return (
                  <article
                    key={step.numEn}
                    style={{ animationDelay: `${idx * 80}ms` }}
                    className="group animate-fade-slide bento-card card-interactive flex flex-col justify-between rounded-[28px] p-6"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span
                          className={`clinical-num inline-flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold transition-transform duration-300 group-hover:scale-110 ${badgeClass}`}
                        >
                          {isBn ? step.num : step.numEn}
                        </span>
                        <span
                          className={`flex h-9 w-9 items-center justify-center rounded-full transition-transform duration-300 group-hover:rotate-6 ${badgeClass}`}
                        >
                          <StepIcon className="h-4 w-4" />
                        </span>
                      </div>
                      <h3 className="font-bn-heading mt-4 text-lg font-bold text-ink-primary">
                        {isBn ? step.titleBn : step.titleEn}
                      </h3>
                      <p className="font-bn-body mt-2 text-sm text-ink-muted">
                        {isBn ? step.descBn : step.descEn}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
