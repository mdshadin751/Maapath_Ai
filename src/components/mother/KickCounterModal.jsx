import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Baby,
  CheckCircle2,
  Clock,
  Footprints,
  RotateCcw,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  getKickLogs,
  recordBabyKick,
  resetTodayKicks,
} from '../../services/api';
import { formatNum } from '../../utils/locale';

const TARGET_KICKS = 10;

export default function KickCounterModal({ isOpen, onClose, onCheckDangerSigns }) {
  const { language, motherDashboard } = useApp();
  const isBn = language === 'bn';
  const motherId = motherDashboard?.mother?.id;

  const [kickState, setKickState] = useState(null);
  const [pulseKick, setPulseKick] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setKickState(getKickLogs(motherId));
  }, [isOpen, motherId]);

  if (!isOpen || !kickState) return null;

  const count = kickState.today_count || 0;
  const pct = Math.min(100, Math.round((count / TARGET_KICKS) * 100));
  const goalReached = count >= TARGET_KICKS;

  const handleTapKick = () => {
    const updated = recordBabyKick(motherId);
    setKickState(updated);
    setPulseKick(true);
    window.setTimeout(() => setPulseKick(false), 320);
  };

  const handleReset = () => {
    setKickState(resetTodayKicks(motherId));
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/65 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kick-counter-title"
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
              <Footprints className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-bold text-accent-text">
                {isBn ? 'দৈনিক বাচ্চার নড়াচড়া হিসাব' : 'Daily Fetal Movement Tracker'}
              </p>
              <h2
                id="kick-counter-title"
                className="font-bn-heading text-lg font-bold text-ink-primary"
              >
                {isBn ? 'বাচ্চার নড়াচড়া কাউন্টার' : 'Baby Kick Counter'}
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
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {/* Interactive Counter Display */}
          <div className="bento-blush rounded-3xl p-5 text-center">
            <p className="text-xs font-semibold text-ink-muted">
              {isBn ? 'আজকের মোট নড়াচড়া (লক্ষ্য: ২ ঘণ্টায় ১০ বার)' : "Today's Kicks (Goal: 10 in 2 hours)"}
            </p>
            <div className="mt-2 flex items-baseline justify-center gap-1.5">
              <span
                className={`clinical-num text-4xl font-bold transition-transform duration-200 ${
                  pulseKick ? 'scale-110 text-accent-text' : 'text-ink-primary'
                }`}
              >
                {formatNum(count, isBn)}
              </span>
              <span className="clinical-num text-lg font-semibold text-ink-muted">
                / {formatNum(TARGET_KICKS, isBn)}
              </span>
            </div>

            <div className="mx-auto mt-3 h-2.5 max-w-xs overflow-hidden rounded-full bg-surface">
              <div
                className="h-full rounded-full bg-rose-coral transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>

            {goalReached && (
              <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-sage px-3 py-1 text-xs font-bold text-teal-brand">
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {isBn
                    ? 'দারুণ! আজকের স্বাভাবিক ১০ বার নড়াচড়া সম্পন্ন হয়েছে'
                    : 'Great! Today’s 10-kick target reached'}
                </span>
              </div>
            )}

            {/* Big Tactile Tap Button */}
            <div className="mt-5">
              <button
                type="button"
                onClick={handleTapKick}
                className="card-interactive mx-auto flex min-h-[60px] w-full max-w-xs items-center justify-center gap-2.5 rounded-full bg-rose-coral px-5 py-4 text-base font-bold text-white hover:bg-rose-coral"
              >
                <Baby className="h-6 w-6" />
                <span>{isBn ? 'বাচ্চা নড়েছে (ট্যাপ করুন)' : 'Baby Moved (Tap Here)'}</span>
              </button>
            </div>

            <div className="mt-3 flex items-center justify-center gap-4 text-xs text-ink-muted">
              {kickState.started_at && (
                <span className="clinical-num inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-terracotta" />
                  {isBn ? 'শুরু: ' : 'Started: '}
                  {new Date(kickState.started_at).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              )}
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 font-semibold text-ink-muted hover:text-ink-primary"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {isBn ? 'শূন্য থেকে গুনুন' : 'Reset'}
              </button>
            </div>
          </div>

          {/* Previous Days History */}
          {kickState.daily_history?.length > 0 && (
            <div className="rounded-xl border border-border-warm bg-surface p-3.5">
              <p className="mb-2 text-xs font-bold text-ink-primary">
                {isBn ? 'আগের দিনগুলোর হিসাব' : 'Previous Days Log'}
              </p>
              <div className="flex flex-wrap gap-2">
                {kickState.daily_history.map((day) => (
                  <span
                    key={day.date}
                    className="clinical-num rounded-lg border border-border-warm bg-alabaster px-2.5 py-1 text-xs font-semibold text-ink-primary"
                  >
                    {formatNum(day.date.slice(5), isBn)} · {formatNum(day.count, isBn)} {isBn ? 'বার' : 'kicks'}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Safety Guidance */}
          <div className="rounded-2xl border border-crimson-alert/35 bg-crimson-alert/[0.04] p-4">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-crimson-alert" />
              <div className="text-xs">
                <p className="font-bn-body font-semibold text-ink-primary">
                  {isBn
                    ? 'যদি ২ ঘণ্টায় ১০ বারের কম নড়ে বা আগের তুলনায় নড়াচড়া অনেক কমে যায়, দেরি না করে বিপদচিহ্ন যাচাই করুন বা ১৬২৬৩ নম্বরে কল করুন।'
                    : 'If you feel fewer than 10 movements in 2 hours or noticeably reduced movement, check danger signs immediately or call 16263.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    if (onCheckDangerSigns) onCheckDangerSigns();
                  }}
                  className="mt-2 font-bold text-crimson-alert underline"
                >
                  {isBn ? 'এখনই বিপদচিহ্ন যাচাই করুন →' : 'Open Danger Sign Checker →'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
