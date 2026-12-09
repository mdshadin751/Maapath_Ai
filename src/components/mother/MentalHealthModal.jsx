import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Heart,
  MessageCircle,
  Pause,
  PhoneCall,
  Play,
  RotateCcw,
  Smile,
  Wind,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  getMoodHistory,
  getMoodOptions,
  saveMoodCheckIn,
} from '../../services/api';
import { EMERGENCY_HOTLINE, EMERGENCY_HOTLINE_BN } from '../../constants/clinicalRules';
import { formatNum } from '../../utils/locale';

const BREATH_PHASES = [
  { id: 'inhale', duration: 4, bn: 'ধীরে নাক দিয়ে শ্বাস নিন', en: 'Breathe in slowly' },
  { id: 'hold', duration: 4, bn: 'শ্বাস শান্তভাবে ধরে রাখুন', en: 'Hold gently' },
  { id: 'exhale', duration: 6, bn: 'মুখ দিয়ে ধীরে শ্বাস ছাড়ুন', en: 'Breathe out slowly' },
];

export default function MentalHealthModal({ isOpen, onClose }) {
  const { language, motherDashboard } = useApp();
  const isBn = language === 'bn';
  const motherId = motherDashboard?.mother?.id;

  const moodOptions = getMoodOptions();
  const [moodHistory, setMoodHistory] = useState([]);
  const [selectedMood, setSelectedMood] = useState(null);

  // Guided 4-4-6 Breathing Timer State
  const [breathingActive, setBreathingActive] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [phaseSecondsLeft, setPhaseSecondsLeft] = useState(BREATH_PHASES[0].duration);
  const [cyclesDone, setCyclesDone] = useState(0);

  useEffect(() => {
    if (!isOpen) {
      setBreathingActive(false);
      return;
    }
    const hist = getMoodHistory(motherId);
    setMoodHistory(hist);
    const today = new Date().toISOString().slice(0, 10);
    const todayEntry = hist.find((h) => h.date === today);
    setSelectedMood(todayEntry?.mood_id || null);
  }, [isOpen, motherId]);

  useEffect(() => {
    if (!isOpen || !breathingActive) return;
    const timer = window.setInterval(() => {
      setPhaseSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;
        setPhaseIdx((curIdx) => {
          const nextIdx = (curIdx + 1) % BREATH_PHASES.length;
          if (nextIdx === 0) {
            setCyclesDone((c) => c + 1);
          }
          setPhaseSecondsLeft(BREATH_PHASES[nextIdx].duration);
          return nextIdx;
        });
        return 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isOpen, breathingActive]);

  if (!isOpen) return null;

  const handleSelectMood = (moodId) => {
    setSelectedMood(moodId);
    const updated = saveMoodCheckIn(motherId, moodId);
    setMoodHistory(updated);
  };

  const resetBreathing = () => {
    setBreathingActive(false);
    setPhaseIdx(0);
    setPhaseSecondsLeft(BREATH_PHASES[0].duration);
    setCyclesDone(0);
  };

  const currentPhase = BREATH_PHASES[phaseIdx];
  const needsSupport = selectedMood === 'anxious' || selectedMood === 'sad';

  const caregiverName = isBn
    ? motherDashboard?.caregiver?.name_bn?.split(' ')[0] || 'রাফি'
    : motherDashboard?.caregiver?.name_en?.split(' ')[0] || 'Rafi';
  const caregiverPhone = (motherDashboard?.caregiver?.phone || '').replace(/\D/g, '');
  const supportMsg = encodeURIComponent(
    isBn
      ? `আসসালামু আলাইকুম ${caregiverName}, আজ আমার মন কিছুটা অস্থির বা দুশ্চিন্তা লাগছে। বাসায় ফিরে একটু কথা বললে ভালো লাগবে। — ${
          motherDashboard?.mother?.name_bn || 'মা-পাথ'
        }`
      : `Hi ${caregiverName}, I am feeling a bit anxious/low today and would appreciate some extra support when you get a moment.`
  );

  const circleScale =
    !breathingActive
      ? 'scale-100'
      : currentPhase.id === 'inhale'
        ? 'scale-110'
        : currentPhase.id === 'hold'
          ? 'scale-110'
          : 'scale-95';

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/65 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mental-health-title"
      onClick={onClose}
    >
      <div
        className="animate-sheet-in bento-card flex max-h-[92vh] w-full max-w-lg flex-col rounded-t-[30px] sm:rounded-[30px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 rounded-t-[30px] border-b border-rose-coral/12 bg-canvas-sub px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blush-tint text-accent-text">
              <Heart className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-bold text-accent-text">
                {isBn ? 'মানসিক স্বাস্থ্য ও প্রশান্তি সঙ্গী' : 'Emotional Well-being Companion'}
              </p>
              <h2
                id="mental-health-title"
                className="font-bn-heading text-lg font-bold text-ink-primary"
              >
                {isBn ? 'আজ আপনার মন কেমন আছে?' : 'How Is Your Heart & Mind Today?'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isBn ? 'বন্ধ করুন' : 'Close'}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-rose-coral/15 bg-surface text-ink-muted hover:text-ink-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* 5-Mood Check-In */}
          <section>
            <p className="mb-2.5 text-xs font-semibold text-ink-muted">
              {isBn
                ? 'এক ট্যাপে আজকের অনুভূতি জানান (৭ দিনের ধারা সেভ থাকবে):'
                : 'Tap how you feel right now (saves to your 7-day check-in):'}
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {moodOptions.map((mood) => {
                const active = selectedMood === mood.id;
                return (
                  <button
                    key={mood.id}
                    type="button"
                    onClick={() => handleSelectMood(mood.id)}
                    className={`flex min-h-[46px] items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-bold transition-colors active:scale-[0.98] ${
                      active
                        ? mood.tone === 'alert'
                          ? 'border-crimson-alert bg-crimson-alert text-white'
                          : mood.tone === 'warm'
                            ? 'border-terracotta bg-terracotta text-white'
                            : 'border-teal-brand bg-teal-brand text-white'
                        : 'border-border-warm bg-alabaster text-ink-primary hover:border-teal-brand'
                    }`}
                  >
                    <Smile className="h-4 w-4 shrink-0" />
                    <span>{isBn ? mood.label_bn : mood.label_en}</span>
                  </button>
                );
              })}
            </div>

            {/* 7-Day Mood Strip */}
            {moodHistory.length > 0 && (
              <div className="mt-3 rounded-xl border border-border-warm bg-alabaster p-3">
                <p className="mb-2 text-[11px] font-semibold text-ink-muted">
                  {isBn ? 'সাম্প্রতিক মনের অবস্থা' : 'Recent Mood History'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {moodHistory.map((item) => (
                    <span
                      key={item.date}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        item.score <= 2
                          ? 'border-terracotta/40 bg-terracotta/15 text-ink-primary'
                          : 'border-teal-brand/25 bg-teal-brand/10 text-teal-brand'
                      }`}
                    >
                      <span className="clinical-num text-[10px] text-ink-muted">
                        {item.date.slice(5)}
                      </span>
                      <span>{isBn ? item.label_bn : item.label_en}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Compassionate Family Support Note when Anxious / Low */}
          {needsSupport && (
            <section className="animate-fade-slide rounded-2xl border border-terracotta/40 bg-terracotta/10 p-4">
              <p className="font-bn-heading text-sm font-bold text-ink-primary">
                {isBn
                  ? 'আপনি একা নন—মনের কথা প্রিয়জনের সাথে ভাগ করে নিন'
                  : 'You are not alone—let your loved one support you'}
              </p>
              <p className="font-bn-body mt-1 text-xs text-ink-muted">
                {isBn
                  ? `গর্ভাবস্থায় হরমোন ও চিন্তার কারণে মন অস্থির হতে পারে। চাইলে ${caregiverName}-কে এক ট্যাপে জানাতে পারেন অথবা স্বাস্থ্য বাতায়নের মানসিক স্বাস্থ্য পরামর্শে কথা বলতে পারেন।`
                  : `Pregnancy emotions can feel heavy. Share a quick note with ${caregiverName} or speak with a counsellor at 16263.`}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {caregiverPhone ? (
                  <a
                    href={`https://wa.me/88${caregiverPhone}?text=${supportMsg}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-teal-brand px-3.5 text-xs font-bold text-white hover:bg-teal-brand/95"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>
                      {isBn
                        ? `${caregiverName}-কে WhatsApp-এ জানান`
                        : `Message ${caregiverName} on WhatsApp`}
                    </span>
                  </a>
                ) : (
                  <a
                    href={`sms:?body=${supportMsg}`}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-teal-brand px-3.5 text-xs font-bold text-white"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>{isBn ? 'পরিবারকে SMS পাঠান' : 'Send SMS to Family'}</span>
                  </a>
                )}

                <a
                  href={`tel:${EMERGENCY_HOTLINE}`}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border-warm bg-surface px-3.5 text-xs font-bold text-ink-primary hover:border-teal-brand"
                >
                  <PhoneCall className="h-3.5 w-3.5 text-teal-brand" />
                  <span className="clinical-num">
                    {isBn ? `পরামর্শ (${EMERGENCY_HOTLINE_BN})` : `Helpline (${EMERGENCY_HOTLINE})`}
                  </span>
                </a>
              </div>
            </section>
          )}

          {/* 1-Minute Guided 4-4-6 Breathing Timer */}
          <section className="rounded-2xl border border-teal-brand/25 bg-teal-brand/[0.04] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wind className="h-4 w-4 text-teal-brand" />
                <h3 className="font-bn-heading text-sm font-bold text-ink-primary">
                  {isBn ? '১-মিনিটের শান্ত শ্বাস-প্রশ্বাস ব্যায়াম (৪-৪-৬)' : '1-Minute Calm Breathing (4-4-6)'}
                </h3>
              </div>
              {cyclesDone > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-brand">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {isBn ? `${formatNum(cyclesDone, true)} চক্র সম্পন্ন` : `${cyclesDone} cycle(s)`}
                </span>
              )}
            </div>

            <div className="my-5 flex flex-col items-center justify-center">
              <div
                className={`flex h-32 w-32 flex-col items-center justify-center rounded-full border-4 border-teal-brand/40 bg-surface text-center transition-transform duration-1000 ease-in-out ${circleScale}`}
              >
                <span className="clinical-num text-2xl font-bold text-teal-brand">
                  {isBn ? `${formatNum(phaseSecondsLeft, true)}সে.` : `${phaseSecondsLeft}s`}
                </span>
                <span className="mt-1 px-2 text-[11px] font-semibold text-ink-primary">
                  {breathingActive
                    ? isBn
                      ? currentPhase.bn
                      : currentPhase.en
                    : isBn
                      ? 'শুরু করতে চাপুন'
                      : 'Tap Start'}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setBreathingActive((prev) => !prev)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-teal-brand px-5 text-xs font-bold text-white hover:bg-teal-brand/95"
              >
                {breathingActive ? (
                  <>
                    <Pause className="h-4 w-4" />
                    <span>{isBn ? 'বিরতি' : 'Pause'}</span>
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    <span>{isBn ? 'ব্যায়াম শুরু করুন' : 'Start Breathing'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={resetBreathing}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border-warm bg-surface px-3.5 text-xs font-semibold text-ink-primary hover:border-ink-primary"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{isBn ? 'রিসেট' : 'Reset'}</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
