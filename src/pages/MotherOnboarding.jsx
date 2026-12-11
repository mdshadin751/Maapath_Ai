import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  HeartHandshake,
  Loader2,
  LockOpen,
  Moon,
  Phone,
  ShieldCheck,
  Square,
  Sun,
  UserRound,
  Volume2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { buildPregnancySummary, sendAuthOtp } from '../services/api';
import { PRIMARY_MOTHER_ID } from '../data/mockData';
import BabyProgressDial from '../components/mother/BabyProgressDial';
import { getStageMeta } from '../components/mother/FetalStageIllustration';
import { MotherWarmHeroArt } from '../components/ui/MaternalIllustrations';
import { toBnDigits } from '../utils/locale';

function getDefaultLmp() {
  const d = new Date();
  d.setDate(d.getDate() - 20 * 7);
  return d.toISOString().slice(0, 10);
}

const MONTH_OPTIONS = [
  { month: 1, bn: '১ম', en: '1m' },
  { month: 2, bn: '২য়', en: '2m' },
  { month: 3, bn: '৩য়', en: '3m' },
  { month: 4, bn: '৪র্থ', en: '4m' },
  { month: 5, bn: '৫ম', en: '5m' },
  { month: 6, bn: '৬ষ্ঠ', en: '6m' },
  { month: 7, bn: '৭ম', en: '7m' },
  { month: 8, bn: '৮ম', en: '8m' },
  { month: 9, bn: '৯ম', en: '9m' },
];

function normalizeDigits(str) {
  return String(str)
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/\D/g, '');
}

function OtpPinInput({ value, onChange, isBn }) {
  const inputRefs = useRef([]);
  const digits = [0, 1, 2, 3].map((i) => value[i] || '');

  const handleDigitChange = (idx, raw) => {
    const clean = normalizeDigits(raw).slice(-1);
    const next = [...digits];
    next[idx] = clean;
    onChange(next.join(''));
    if (clean && idx < 3) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    const pasted = normalizeDigits(e.clipboardData.getData('text')).slice(0, 4);
    if (pasted) {
      e.preventDefault();
      onChange(pasted);
      const focusIdx = Math.min(3, pasted.length);
      inputRefs.current[focusIdx]?.focus();
    }
  };

  return (
    <div className="grid grid-cols-4 gap-2.5" onPaste={handlePaste}>
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputRefs.current[idx] = el;
          }}
          type="text"
          inputMode="numeric"
          maxLength={1}
          value={digit}
          aria-label={isBn ? `OTP অঙ্ক ${idx + 1}` : `OTP digit ${idx + 1}`}
          onChange={(e) => handleDigitChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          className="clinical-num h-14 w-full rounded-2xl border-2 border-rose-coral/20 bg-surface text-center text-xl font-bold text-ink-primary transition-colors focus:border-rose-coral focus:outline-none"
        />
      ))}
    </div>
  );
}

export default function MotherOnboarding() {
  const {
    language,
    toggleLanguage,
    theme,
    toggleTheme,
    completeMotherOnboarding,
    loginReturningMother,
    switchMotherProfile,
    setActiveRole,
  } = useApp();
  const navigate = useNavigate();
  const isBn = language === 'bn';

  const [authMode, setAuthMode] = useState('new');
  const [step, setStep] = useState(1);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  // Returning mother login state
  const [loginPhone, setLoginPhone] = useState('');
  const [loginOtpSent, setLoginOtpSent] = useState(false);
  const [loginOtp, setLoginOtp] = useState('');

  // New mother Step 1
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [nameBn, setNameBn] = useState('');
  const [age, setAge] = useState('24');
  const [phone, setPhone] = useState('');

  // Step 2
  const [dateMode, setDateMode] = useState('lmp');
  const [lmpDate, setLmpDate] = useState(getDefaultLmp);
  const [approxMonth, setApproxMonth] = useState(5);
  const [bloodGroup, setBloodGroup] = useState('জানা নেই');
  const [locationBn, setLocationBn] = useState('সাভার, ঢাকা');

  // Step 3
  const [caregiverRelation, setCaregiverRelation] = useState('husband');
  const [caregiverName, setCaregiverName] = useState('');
  const [caregiverPhone, setCaregiverPhone] = useState('');
  const [smsOptIn, setSmsOptIn] = useState(true);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const pregnancyPreview = useMemo(
    () =>
      buildPregnancySummary({
        dateMode,
        lmpDate,
        approxMonth,
      }),
    [dateMode, lmpDate, approxMonth]
  );

  const previewStageMeta = getStageMeta({
    weeks: pregnancyPreview.gestational_weeks,
    condition: 'GREEN',
  });

  const speakGuidance = (textBn, textEn) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    if (speaking) {
      setSpeaking(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(isBn ? textBn : textEn);
    const voices = window.speechSynthesis.getVoices();
    const match = voices.find((v) =>
      v.lang?.toLowerCase().startsWith(isBn ? 'bn' : 'en')
    );
    if (match) utterance.voice = match;
    utterance.lang = isBn ? 'bn-BD' : 'en-US';
    utterance.rate = 0.95;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleReturningSendOtp = async () => {
    setErrorMsg('');
    const clean = normalizeDigits(loginPhone);
    if (clean.length !== 11 || !clean.startsWith('01')) {
      setErrorMsg(
        isBn
          ? 'অনুগ্রহ করে ১১-ডিজিটের সঠিক মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।'
          : 'Please enter a valid 11-digit BD mobile number (e.g. 017XXXXXXXX).'
      );
      return;
    }
    try {
      await sendAuthOtp(clean);
      setLoginOtpSent(true);
    } catch (err) {
      setErrorMsg(err?.message || (isBn ? 'OTP পাঠানো যায়নি।' : 'Could not send OTP.'));
    }
  };

  const handleReturningVerify = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanPhone = normalizeDigits(loginPhone);
    const cleanOtp = normalizeDigits(loginOtp);
    if (cleanOtp.length !== 4) {
      setErrorMsg(
        isBn
          ? '৪ সংখ্যার OTP কোড দিন (ডেমোর জন্য ১২৩৪ দিন)।'
          : 'Enter the 4-digit OTP code (use 1234 for demo).'
      );
      return;
    }
    setSubmitting(true);
    try {
      await loginReturningMother(cleanPhone, cleanOtp);
      setActiveRole('mother');
      navigate('/mother');
    } catch (err) {
      const msg = String(err?.message || '');
      if (msg.includes('ERR_MOTHER_NOT_REGISTERED')) {
        setErrorMsg(
          isBn
            ? 'এই মোবাইল নম্বরে এখনো কোনো মা নিবন্ধিত নেই। দয়া করে "নতুন অ্যাকাউন্ট" ট্যাব থেকে নিবন্ধন করুন।'
            : 'No mother account found for this phone number. Please register under "New Account".'
        );
      } else if (msg.includes('401')) {
        setErrorMsg(
          isBn
            ? 'OTP কোডটি সঠিক নয়। ডেমোর জন্য ১২৩৪ ব্যবহার করুন।'
            : 'Invalid OTP code. Use 1234 for demo.'
        );
      } else {
        setErrorMsg(
          isBn
            ? 'লগইন করা যায়নি। অনুগ্রহ করে নম্বর ও OTP যাচাই করে আবার চেষ্টা করুন।'
            : 'Sign in failed. Please check your phone number and OTP.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendOtp = async () => {
    setErrorMsg('');
    if (!nameBn.trim()) {
      setErrorMsg(isBn ? 'অনুগ্রহ করে আপনার নাম লিখুন।' : 'Please enter your name.');
      return;
    }
    const clean = normalizeDigits(phone);
    if (clean.length !== 11 || !clean.startsWith('01')) {
      setErrorMsg(
        isBn
          ? 'অনুগ্রহ করে ১১-ডিজিটের সঠিক মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।'
          : 'Please enter a valid 11-digit Bangladesh mobile number.'
      );
      return;
    }
    try {
      await sendAuthOtp(clean);
      setOtpSent(true);
    } catch (err) {
      setErrorMsg(err?.message || (isBn ? 'OTP পাঠানো যায়নি।' : 'Could not send OTP.'));
    }
  };

  const handleVerifyOtpAndContinue = () => {
    setErrorMsg('');
    if (normalizeDigits(otpCode).length !== 4) {
      setErrorMsg(
        isBn
          ? '৪ সংখ্যার OTP কোড দিন (ডেমোর জন্য ১২৩৪ দিতে পারেন)।'
          : 'Enter any 4-digit OTP code (e.g., 1234).'
      );
      return;
    }
    setStep(2);
  };

  const handleFinishOnboarding = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!caregiverName.trim() || normalizeDigits(caregiverPhone).length < 11) {
      setErrorMsg(
        isBn
          ? 'অনুগ্রহ করে অভিভাবকের নাম ও ১১-ডিজিটের মোবাইল নম্বর দিন।'
          : 'Please enter guardian’s name and 11-digit phone number.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await completeMotherOnboarding({
        name_bn: nameBn.trim(),
        age: Number(age) || 24,
        phone: normalizeDigits(phone),
        otp_code: normalizeDigits(otpCode) || '1234',
        date_mode: dateMode,
        lmp_date: dateMode === 'lmp' ? lmpDate : null,
        approx_month: dateMode === 'approx' ? approxMonth : null,
        blood_group: bloodGroup,
        location_bn: locationBn.trim() || 'সাভার, ঢাকা',
        caregiver: {
          relation: caregiverRelation,
          name_bn: caregiverName.trim(),
          phone: normalizeDigits(caregiverPhone),
          sms_opt_in: smsOptIn,
        },
      });
      setActiveRole('mother');
      navigate('/mother');
    } catch (err) {
      const msg = String(err?.message || '');
      if (msg.includes('409')) {
        setErrorMsg(
          isBn
            ? 'এই মোবাইল নম্বর দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে। অনুগ্রহ করে "আগে খোলা অ্যাকাউন্ট" থেকে লগইন করুন।'
            : 'This phone number is already registered. Please sign in from Returning Login.'
        );
      } else {
        setErrorMsg(
          isBn
            ? 'নিবন্ধন সম্পন্ন করা যায়নি। অনুগ্রহ করে সব তথ্য যাচাই করে আবার চেষ্টা করুন।'
            : 'Registration failed. Please verify your details and try again.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoShortcut = async () => {
    setSubmitting(true);
    try {
      await switchMotherProfile(PRIMARY_MOTHER_ID);
      setActiveRole('mother');
      navigate('/mother');
    } finally {
      setSubmitting(false);
    }
  };

  const progressPct = Math.round((step / 3) * 100);

  const stepAudioText =
    authMode === 'returning'
      ? {
          bn: 'আগে খোলা অ্যাকাউন্টে ঢুকতে আপনার ১১ ডিজিটের মোবাইল নম্বর দিন, এরপর কোড পাঠান বাটনে চাপুন।',
          en: 'To sign in, enter your 11-digit mobile number and tap Send OTP.',
        }
      : step === 1
        ? {
            bn: 'ধাপ এক: আপনার নাম, বয়স এবং ১১ ডিজিটের মোবাইল নম্বর লিখে কোড পাঠান বাটনে চাপুন।',
            en: 'Step 1: Enter your name, age, and 11-digit phone number, then tap Send OTP.',
          }
        : step === 2
          ? {
              bn: 'ধাপ দুই: আপনার শেষ মাসিকের তারিখ বেছে নিন, অথবা তারিখ মনে না থাকলে আনুমানিক মাস সিলেক্ট করুন।',
              en: 'Step 2: Choose your last period date, or select your approximate pregnancy month.',
            }
          : {
              bn: 'ধাপ তিন: জরুরি সময়ে কার ফোনে মেসেজ যাবে তা নির্বাচন করুন এবং উনার নাম ও মোবাইল নম্বর দিন।',
              en: 'Step 3: Choose your family guardian and enter their phone number for emergency alerts.',
            };

  return (
    <div className="mother-canvas flex min-h-screen flex-col text-ink-primary">
      {/* Blush Frosted Header */}
      <header className="sticky top-0 z-30 border-b border-rose-coral/12 bg-alabaster/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Link
              to="/"
              aria-label={isBn ? 'হোমে ফিরে যান' : 'Back to landing'}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-rose-coral/15 bg-surface text-ink-primary transition-all hover:border-rose-coral hover:text-accent-text active:scale-95"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <span className="font-en text-base font-bold tracking-tight text-ink-primary sm:text-lg">
              MaaPath <span className="text-accent-text">AI</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark'
                  ? isBn
                    ? 'হোয়াইট মোডে দেখুন'
                    : 'Switch to light mode'
                  : isBn
                    ? 'ডার্ক মোডে দেখুন'
                    : 'Switch to dark mode'
              }
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border-warm bg-surface text-terracotta transition-all hover:border-rose-coral active:scale-95"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4 text-ink-primary" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex h-9 items-center rounded-full border border-border-warm bg-surface px-3.5 text-xs font-semibold text-ink-primary transition-all hover:border-rose-coral active:scale-95"
            >
              <span className={isBn ? 'text-accent-text' : 'text-ink-muted'}>বাংলা</span>
              <span className="mx-1.5 text-border-warm">/</span>
              <span className={!isBn ? 'font-en text-accent-text' : 'font-en text-ink-muted'}>
                EN
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:py-10">
        <div className="grid items-start gap-8 lg:grid-cols-12">
          {/* Left Blush Bento Welcome Showcase (Desktop) */}
          <aside className="hidden space-y-5 lg:col-span-5 lg:block">
            <div className="bento-blush animate-fade-slide rounded-[32px] p-6">
              <div className="flex flex-col items-center text-center">
                <MotherWarmHeroArt className="w-44" />
                <span className="mt-2 inline-block rounded-full bg-surface px-3.5 py-1 text-[11px] font-bold text-accent-text shadow-hairline">
                  {isBn ? 'পাসওয়ার্ড ছাড়া নিরাপদ প্রবেশ' : 'Passwordless Safe Entry'}
                </span>
                <h2 className="font-bn-heading mt-2.5 text-xl font-bold text-ink-primary">
                  {isBn
                    ? 'আপনার ও বাচ্চার নিরাপদ পথচলা শুরু হোক এখানে'
                    : 'Begin a safe, calm journey for you and your baby'}
                </h2>
              </div>

              <div className="mt-5 divide-y divide-border-warm text-xs">
                <div className="flex items-start gap-3 py-3">
                  <LockOpen className="mt-0.5 h-4 w-4 shrink-0 text-accent-text" />
                  <div>
                    <p className="font-bold text-ink-primary">
                      {isBn ? 'কোনো পাসওয়ার্ড মনে রাখার ঝামেলা নেই' : 'No password to remember'}
                    </p>
                    <p className="text-ink-muted">
                      {isBn
                        ? 'শুধু মোবাইল নম্বর ও ৪ সংখ্যার OTP দিয়েই প্রবেশ করুন।'
                        : 'Sign in effortlessly using your phone number and 4-digit OTP.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 py-3">
                  <Volume2 className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" />
                  <div>
                    <p className="font-bold text-ink-primary">
                      {isBn ? 'প্রতিটি ধাপে বাংলা ভয়েস সহায়তা' : 'Bangla voice guidance at every step'}
                    </p>
                    <p className="text-ink-muted">
                      {isBn
                        ? 'পড়তে অসুবিধা হলে "শুনুন" বাটনে চাপলেই নির্দেশনা শোনা যাবে।'
                        : 'Tap Listen anytime to hear clear instructions.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 py-3">
                  <HeartHandshake className="mt-0.5 h-4 w-4 shrink-0 text-teal-brand" />
                  <div>
                    <p className="font-bold text-ink-primary">
                      {isBn ? 'স্বামী ও পরিবার সবসময় যুক্ত থাকবে' : 'Family stays connected automatically'}
                    </p>
                    <p className="text-ink-muted">
                      {isBn
                        ? 'চেকআপ ও জরুরি বার্তা প্রিয়জনের ফোনে পৌঁছে যায়।'
                        : 'Checkup reminders and urgent alerts reach your guardian.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </aside>

          {/* Right Auth / Onboarding Gateway */}
          <div className="mx-auto w-full max-w-xl lg:col-span-7">
            {/* Pill Mode Toggle + Audio Button */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
              <div className="grid flex-1 grid-cols-2 gap-1 rounded-full border border-rose-coral/15 bg-surface p-1 shadow-hairline">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('new');
                    setErrorMsg('');
                  }}
                  className={`min-h-[42px] rounded-full px-3 text-xs font-bold transition-all sm:text-sm ${
                    authMode === 'new'
                      ? 'bg-rose-coral text-white'
                      : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  {isBn ? 'নতুন মা (নিবন্ধন)' : 'New Mother'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('returning');
                    setErrorMsg('');
                  }}
                  className={`min-h-[42px] rounded-full px-3 text-xs font-bold transition-all sm:text-sm ${
                    authMode === 'returning'
                      ? 'bg-rose-coral text-white'
                      : 'text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  {isBn ? 'ফিরে আসা মা (লগইন)' : 'Returning Mother'}
                </button>
              </div>

              <button
                type="button"
                onClick={() => speakGuidance(stepAudioText.bn, stepAudioText.en)}
                className={`inline-flex min-h-[46px] items-center gap-1.5 rounded-full border px-4 text-xs font-bold transition-all active:scale-95 ${
                  speaking
                    ? 'border-rose-coral bg-rose-coral text-white'
                    : 'border-rose-coral/20 bg-surface text-accent-text hover:border-rose-coral'
                }`}
              >
                {speaking ? (
                  <>
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span>{isBn ? 'থামুন' : 'Stop'}</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-4 w-4" />
                    <span>{isBn ? 'শুনুন' : 'Listen'}</span>
                  </>
                )}
              </button>
            </div>

            {errorMsg && (
              <div className="animate-fade-slide mb-4 rounded-2xl border border-crimson-alert/35 bg-crimson-tint px-4 py-3 text-xs font-semibold text-crimson-alert">
                {errorMsg}
              </div>
            )}

            {/* RETURNING MOTHER QUICK LOGIN */}
            {authMode === 'returning' && (
              <section className="bento-card animate-fade-slide rounded-[30px] p-5 sm:p-7">
                <div className="flex items-center gap-3.5">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blush-tint text-accent-text">
                    <Phone className="h-5 w-5" />
                  </span>
                  <div>
                    <h1 className="font-bn-heading text-lg font-bold text-ink-primary">
                      {isBn ? 'আবার স্বাগতম · মোবাইল নম্বর দিয়ে প্রবেশ করুন' : 'Welcome Back · Quick Phone Sign-In'}
                    </h1>
                    <p className="font-bn-body text-xs text-ink-muted">
                      {isBn
                        ? 'আপনার আগের প্রোফাইল খুলতে নিবন্ধিত মোবাইল নম্বর দিন।'
                        : 'Enter your registered phone number to restore your profile.'}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleReturningVerify} className="mt-5 space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-ink-primary">
                      {isBn ? '১১-ডিজিটের মোবাইল নম্বর *' : '11-Digit Mobile Number *'}
                    </label>
                    <input
                      type="tel"
                      value={loginPhone}
                      onChange={(e) => setLoginPhone(e.target.value)}
                      placeholder="01711-000412"
                      className="clinical-num h-12 w-full rounded-2xl border border-rose-coral/15 bg-canvas-sub px-4 text-sm focus:border-rose-coral focus:bg-surface focus:outline-none"
                    />
                  </div>

                  {!loginOtpSent ? (
                    <button
                      type="button"
                      onClick={handleReturningSendOtp}
                      className="touch-target flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-rose-coral px-5 text-sm font-bold text-white transition-all hover:bg-rose-coral"
                    >
                      <Phone className="h-4 w-4" />
                      <span>{isBn ? 'কোড পাঠান (OTP)' : 'Send OTP Code'}</span>
                    </button>
                  ) : (
                    <div className="bento-blush animate-fade-slide space-y-3.5 rounded-3xl p-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-accent-text">
                          {isBn ? '৪ সংখ্যার পিন কোড দিন' : 'Enter 4-Digit OTP Pin'}
                        </span>
                        <span className="text-ink-muted">
                          {isBn ? 'ডেমো OTP: ১২৩৪' : 'Demo OTP: 1234'}
                        </span>
                      </div>

                      <OtpPinInput value={loginOtp} onChange={setLoginOtp} isBn={isBn} />

                      <button
                        type="submit"
                        disabled={submitting}
                        className="touch-target flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-rose-coral px-5 text-sm font-bold text-white transition-all hover:bg-rose-coral disabled:opacity-65"
                      >
                        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                        <span>{isBn ? 'প্রবেশ করুন' : 'Sign In to My Profile'}</span>
                      </button>
                    </div>
                  )}
                </form>
              </section>
            )}

            {/* NEW MOTHER 3-STEP ONBOARDING */}
            {authMode === 'new' && (
              <>
                <div className="mb-4">
                  <div className="mb-2 flex items-center justify-between text-xs font-bold">
                    <span className="text-accent-text">
                      {isBn ? `ধাপ ${toBnDigits(step)} / ৩` : `Step ${step} of 3`}
                    </span>
                    <span className="text-ink-muted">
                      {step === 1
                        ? isBn
                          ? 'পরিচয় ও মোবাইল যাচাই'
                          : 'Name & Phone OTP'
                        : step === 2
                          ? isBn
                            ? 'গর্ভাবস্থার সময়কাল'
                            : 'Pregnancy Timeline'
                          : isBn
                            ? 'অভিভাবক সংযোগ'
                            : 'Family Safety Link'}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-surface">
                    <div
                      className="h-full rounded-full bg-rose-coral transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                {/* STEP 1 */}
                {step === 1 && (
                  <section className="bento-card animate-fade-slide rounded-[30px] p-5 sm:p-7">
                    <div className="flex items-center gap-3.5">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blush-tint text-accent-text">
                        <UserRound className="h-5 w-5" />
                      </span>
                      <div>
                        <h1 className="font-bn-heading text-lg font-bold text-ink-primary">
                          {isBn ? 'আপনার নাম ও মোবাইল নম্বর দিন' : 'Enter Your Name & Phone'}
                        </h1>
                        <p className="font-bn-body text-xs text-ink-muted">
                          {isBn
                            ? 'কোনো পাসওয়ার্ড লাগবে না—শুধু ফোনে আসা ৪ সংখ্যার কোড দিয়ে শুরু করুন।'
                            : 'No password required—simply verify with a 4-digit OTP code.'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 space-y-4">
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-ink-primary">
                          {isBn ? 'আপনার নাম *' : 'Your Full Name *'}
                        </label>
                        <input
                          type="text"
                          value={nameBn}
                          onChange={(e) => setNameBn(e.target.value)}
                          placeholder={isBn ? 'যেমন: তাসলিমা খাতুন' : 'e.g., Taslima Khatun'}
                          className="h-12 w-full rounded-2xl border border-rose-coral/15 bg-canvas-sub px-4 text-sm text-ink-primary focus:border-rose-coral focus:bg-surface focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-3">
                        <div className="col-span-1">
                          <label className="mb-1.5 block text-xs font-semibold text-ink-primary">
                            {isBn ? 'বয়স' : 'Age'}
                          </label>
                          <input
                            type="number"
                            min="15"
                            max="50"
                            value={age}
                            onChange={(e) => setAge(e.target.value)}
                            className="clinical-num h-12 w-full rounded-2xl border border-rose-coral/15 bg-canvas-sub px-3.5 text-sm focus:border-rose-coral focus:bg-surface focus:outline-none"
                          />
                        </div>
                        <div className="col-span-2">
                          <label className="mb-1.5 block text-xs font-semibold text-ink-primary">
                            {isBn ? '১১-ডিজিটের মোবাইল নম্বর *' : '11-Digit Mobile Number *'}
                          </label>
                          <input
                            type="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="017XXXXXXXX"
                            className="clinical-num h-12 w-full rounded-2xl border border-rose-coral/15 bg-canvas-sub px-4 text-sm focus:border-rose-coral focus:bg-surface focus:outline-none"
                          />
                        </div>
                      </div>

                      {!otpSent ? (
                        <button
                          type="button"
                          onClick={handleSendOtp}
                          className="touch-target flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-rose-coral px-5 text-sm font-bold text-white transition-all hover:bg-rose-coral"
                        >
                          <Phone className="h-4 w-4" />
                          <span>{isBn ? 'কোড পাঠান (OTP)' : 'Send OTP Code'}</span>
                        </button>
                      ) : (
                        <div className="bento-blush animate-fade-slide space-y-3.5 rounded-3xl p-4">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-accent-text">
                              {isBn ? '৪ সংখ্যার OTP কোড লিখুন' : 'Enter 4-Digit OTP Code'}
                            </span>
                            <span className="text-ink-muted">
                              {isBn ? 'ডেমো OTP: ১২৩৪' : 'Demo OTP: 1234'}
                            </span>
                          </div>

                          <OtpPinInput value={otpCode} onChange={setOtpCode} isBn={isBn} />

                          <button
                            type="button"
                            onClick={handleVerifyOtpAndContinue}
                            className="touch-target flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-rose-coral px-5 text-sm font-bold text-white transition-all hover:bg-rose-coral"
                          >
                            <span>{isBn ? 'যাচাই করে পরের ধাপে যান' : 'Verify & Continue'}</span>
                            <ArrowRight className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </section>
                )}

                {/* STEP 2 */}
                {step === 2 && (
                  <section className="bento-card animate-fade-slide rounded-[30px] p-5 sm:p-7">
                    <div className="flex items-center gap-3.5">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-peach-soft text-terracotta">
                        <Calendar className="h-5 w-5" />
                      </span>
                      <div>
                        <h1 className="font-bn-heading text-lg font-bold text-ink-primary">
                          {isBn ? 'গর্ভাবস্থার এখন কত মাস বা সপ্তাহ?' : 'How Far Along Is Your Pregnancy?'}
                        </h1>
                        <p className="font-bn-body text-xs text-ink-muted">
                          {isBn
                            ? 'তারিখ মনে না থাকলে আনুমানিক মাস বেছে নিলেই হবে।'
                            : 'If you don’t remember the exact date, simply pick the approximate month.'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-1.5 rounded-full border border-rose-coral/15 bg-canvas-sub p-1">
                      <button
                        type="button"
                        onClick={() => setDateMode('lmp')}
                        className={`min-h-[42px] rounded-full px-2.5 py-2 text-xs font-bold transition-all ${
                          dateMode === 'lmp'
                            ? 'bg-rose-coral text-white'
                            : 'text-ink-muted hover:text-ink-primary'
                        }`}
                      >
                        {isBn ? 'শেষ মাসিকের তারিখ জানি' : 'I know my LMP date'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDateMode('approx')}
                        className={`min-h-[42px] rounded-full px-2.5 py-2 text-xs font-bold transition-all ${
                          dateMode === 'approx'
                            ? 'bg-rose-coral text-white'
                            : 'text-ink-muted hover:text-ink-primary'
                        }`}
                      >
                        {isBn ? 'আনুমানিক মাস জানি' : 'Pick approximate month'}
                      </button>
                    </div>

                    <div className="mt-4 space-y-4">
                      {dateMode === 'lmp' ? (
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-ink-primary">
                            {isBn ? 'শেষ মাসিক শুরুর তারিখ' : 'First Day of Last Period (LMP)'}
                          </label>
                          <input
                            type="date"
                            value={lmpDate}
                            onChange={(e) => setLmpDate(e.target.value)}
                            className="clinical-num h-12 w-full rounded-2xl border border-rose-coral/15 bg-canvas-sub px-4 text-sm focus:border-rose-coral focus:bg-surface focus:outline-none"
                          />
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="text-ink-primary">
                              {isBn ? 'আনুমানিক মাস নির্বাচন করুন' : 'Select Approximate Month'}
                            </span>
                            <span className="text-accent-text font-bold">
                              {isBn ? `${toBnDigits(approxMonth)} মাস` : `Month ${approxMonth}`}
                            </span>
                          </div>

                          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                            {MONTH_OPTIONS.map((m) => (
                              <button
                                key={m.month}
                                type="button"
                                onClick={() => setApproxMonth(m.month)}
                                className={`min-h-[42px] rounded-full border text-xs font-bold transition-all ${
                                  approxMonth === m.month
                                    ? 'border-rose-coral bg-rose-coral text-white'
                                    : 'border-rose-coral/15 bg-canvas-sub text-ink-primary hover:border-rose-coral'
                                }`}
                              >
                                {isBn ? `${m.bn} মাস` : m.en}
                              </button>
                            ))}
                          </div>

                          <input
                            type="range"
                            min="1"
                            max="9"
                            value={approxMonth}
                            onChange={(e) => setApproxMonth(Number(e.target.value))}
                            className="w-full accent-teal-brand"
                          />
                        </div>
                      )}

                      {/* Live Dial Preview Matching /mother */}
                      <div className="bento-blush flex flex-col items-center gap-4 rounded-3xl p-4 sm:flex-row">
                        <BabyProgressDial
                          weeks={pregnancyPreview.gestational_weeks}
                          condition="GREEN"
                          size={128}
                        />
                        <div className="min-w-0 flex-1 text-center sm:text-left">
                          <p className="text-[11px] font-bold text-accent-text">
                            {isBn ? previewStageMeta.stageLabelBn : previewStageMeta.stageLabelEn}
                          </p>
                          <p className="font-bn-heading mt-0.5 text-base font-bold text-ink-primary">
                            {isBn ? pregnancyPreview.month_label_bn : pregnancyPreview.month_label_en}
                          </p>
                          <p className="clinical-num mt-0.5 text-xs text-ink-muted">
                            {isBn ? 'প্রসবের সম্ভাব্য তারিখ (EDD): ' : 'Expected delivery (EDD): '}
                            <span className="font-bold text-ink-primary">
                              {isBn ? pregnancyPreview.edd_label_bn : pregnancyPreview.edd_label_en}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-ink-primary">
                            {isBn ? 'রক্তের গ্রুপ (ঐচ্ছিক)' : 'Blood Group (Optional)'}
                          </label>
                          <select
                            value={bloodGroup}
                            onChange={(e) => setBloodGroup(e.target.value)}
                            className="h-11 w-full rounded-2xl border border-rose-coral/15 bg-canvas-sub px-3 text-xs font-semibold focus:border-rose-coral focus:bg-surface focus:outline-none"
                          >
                            <option value="জানা নেই">{isBn ? 'জানা নেই' : 'Not known yet'}</option>
                            {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                              <option key={bg} value={bg}>
                                {bg}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="mb-1.5 block text-xs font-semibold text-ink-primary">
                            {isBn ? 'উপজেলা / জেলা' : 'Upazila / District'}
                          </label>
                          <input
                            type="text"
                            value={locationBn}
                            onChange={(e) => setLocationBn(e.target.value)}
                            className="h-11 w-full rounded-2xl border border-rose-coral/15 bg-canvas-sub px-3 text-xs font-medium focus:border-rose-coral focus:bg-surface focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="flex gap-2.5 pt-2">
                        <button
                          type="button"
                          onClick={() => setStep(1)}
                          className="min-h-[52px] rounded-full border border-rose-coral/20 bg-surface px-5 text-sm font-semibold text-ink-primary hover:border-rose-coral"
                        >
                          {isBn ? 'পেছনে' : 'Back'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setStep(3)}
                          className="touch-target flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-full bg-rose-coral px-5 text-sm font-bold text-white transition-all hover:bg-rose-coral"
                        >
                          <span>{isBn ? 'পরের ধাপে যান' : 'Next Step'}</span>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </section>
                )}

                {/* STEP 3 */}
                {step === 3 && (
                  <section className="bento-card animate-fade-slide rounded-[30px] p-5 sm:p-7">
                    <div className="flex items-center gap-3.5">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sage text-teal-brand">
                        <HeartHandshake className="h-5 w-5" />
                      </span>
                      <div>
                        <h1 className="font-bn-heading text-lg font-bold text-ink-primary">
                          {isBn
                            ? 'জরুরি মুহূর্তে কার কাছে সতর্কবার্তা যাবে?'
                            : 'Who Should Receive Emergency Alerts?'}
                        </h1>
                        <p className="font-bn-body text-xs text-ink-muted">
                          {isBn
                            ? 'পরিবারের কাউকে যুক্ত রাখলে চেকআপ রিমাইন্ডার ও জরুরি খবর সাথে সাথে পৌঁছাবে।'
                            : 'Linking a guardian ensures checkup reminders and urgent alerts reach them instantly.'}
                        </p>
                      </div>
                    </div>

                    <form onSubmit={handleFinishOnboarding} className="mt-5 space-y-4">
                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-ink-primary">
                          {isBn ? 'সম্পর্ক নির্বাচন করুন' : 'Select Relation'}
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          {[
                            { id: 'husband', bn: 'স্বামী', en: 'Husband' },
                            { id: 'mother_in_law', bn: 'মা/শাশুড়ি', en: 'Mother/In-law' },
                            { id: 'sister_other', bn: 'বোন/অন্যান্য', en: 'Sister/Other' },
                          ].map((rel) => (
                            <button
                              key={rel.id}
                              type="button"
                              onClick={() => setCaregiverRelation(rel.id)}
                              className={`min-h-[44px] rounded-full border px-2 text-xs font-bold transition-all ${
                                caregiverRelation === rel.id
                                  ? 'border-rose-coral bg-rose-coral text-white'
                                  : 'border-rose-coral/15 bg-canvas-sub text-ink-primary hover:border-rose-coral'
                              }`}
                            >
                              {isBn ? rel.bn : rel.en}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-ink-primary">
                          {isBn ? 'অভিভাবকের নাম *' : 'Guardian’s Name *'}
                        </label>
                        <input
                          type="text"
                          value={caregiverName}
                          onChange={(e) => setCaregiverName(e.target.value)}
                          placeholder={isBn ? 'যেমন: মোস্তফা কামাল' : 'e.g., Mostafa Kamal'}
                          className="h-12 w-full rounded-2xl border border-rose-coral/15 bg-canvas-sub px-4 text-sm focus:border-rose-coral focus:bg-surface focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-1.5 block text-xs font-semibold text-ink-primary">
                          {isBn ? 'অভিভাবকের মোবাইল নম্বর *' : 'Guardian’s Phone Number *'}
                        </label>
                        <input
                          type="tel"
                          value={caregiverPhone}
                          onChange={(e) => setCaregiverPhone(e.target.value)}
                          placeholder="018XXXXXXXX"
                          className="clinical-num h-12 w-full rounded-2xl border border-rose-coral/15 bg-canvas-sub px-4 text-sm focus:border-rose-coral focus:bg-surface focus:outline-none"
                        />
                      </div>

                      <label className="bento-mint flex cursor-pointer items-start gap-3 rounded-2xl p-3.5">
                        <input
                          type="checkbox"
                          checked={smsOptIn}
                          onChange={(e) => setSmsOptIn(e.target.checked)}
                          className="mt-0.5 h-4 w-4 accent-teal-brand"
                        />
                        <span className="font-bn-body text-xs font-medium text-ink-primary">
                          {isBn
                            ? 'প্রতিটি চেকআপের আগে ও জরুরি বিপদচিহ্নে উনার ফোনে বাংলা SMS রিমাইন্ডার পাঠান'
                            : 'Send Bangla SMS reminders before each checkup and immediate alerts in emergencies'}
                        </span>
                      </label>

                      <div className="flex gap-2.5 pt-2">
                        <button
                          type="button"
                          onClick={() => setStep(2)}
                          className="min-h-[54px] rounded-full border border-rose-coral/20 bg-surface px-5 text-sm font-semibold text-ink-primary"
                        >
                          {isBn ? 'পেছনে' : 'Back'}
                        </button>
                        <button
                          type="submit"
                          disabled={submitting}
                          className="touch-target flex min-h-[54px] flex-1 items-center justify-center gap-2 rounded-full bg-rose-coral px-5 text-sm font-bold text-white transition-all hover:bg-rose-coral disabled:opacity-65"
                        >
                          {submitting ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4" />
                          )}
                          <span>{isBn ? 'আমার মা-পথ শুরু করুন' : 'Start My MaaPath'}</span>
                        </button>
                      </div>
                    </form>
                  </section>
                )}
              </>
            )}

            {/* Quick Demo Shortcut */}
            <div className="bento-card mt-5 rounded-[24px] p-4 text-center">
              <div className="mb-1.5 flex items-center justify-center gap-1.5 text-[11px] font-medium text-ink-muted">
                <ShieldCheck className="h-3.5 w-3.5 text-teal-brand" />
                <span>{isBn ? 'নিরাপদ ও সম্পূর্ণ গোপনীয়' : 'Private & Doctor-Verified'}</span>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={handleDemoShortcut}
                className="font-bn-body text-xs font-bold text-accent-text hover:underline"
              >
                {isBn
                  ? 'অ্যাকাউন্ট না খুলে ডেমো দেখতে চান? সামিয়া আপার প্রোফাইলে প্রবেশ করুন →'
                  : 'Want to explore the demo directly? Enter Samia Apa’s profile →'}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
