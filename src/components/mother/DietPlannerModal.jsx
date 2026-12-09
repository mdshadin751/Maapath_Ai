import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Loader2,
  Sprout,
  Utensils,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getAiMealPlan } from '../../services/api';
import { formatNum } from '../../utils/locale';

function getTodayStorageKey(motherId) {
  const today = new Date().toISOString().slice(0, 10);
  return `maapath_meal_checks_${motherId || 'default'}_${today}`;
}

function readSavedChecks(motherId) {
  try {
    const raw = window.localStorage.getItem(getTodayStorageKey(motherId));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export default function DietPlannerModal({ isOpen, onClose }) {
  const { language, motherDashboard } = useApp();
  const isBn = language === 'bn';
  const motherId = motherDashboard?.mother?.id;

  const [loading, setLoading] = useState(false);
  const [mealPlan, setMealPlan] = useState(null);
  const [checkedMeals, setCheckedMeals] = useState({});
  const [speaking, setSpeaking] = useState(false);
  const [audioNotice, setAudioNotice] = useState('');

  useEffect(() => {
    if (!isOpen) {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      setSpeaking(false);
      return;
    }

    let active = true;
    setCheckedMeals(readSavedChecks(motherId));
    setAudioNotice('');
    setLoading(true);

    getAiMealPlan(motherId)
      .then((res) => {
        if (active) setMealPlan(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isOpen, motherId]);

  if (!isOpen) return null;

  const meals = mealPlan?.meals || [];
  const completedCount = meals.filter((m) => Boolean(checkedMeals[m.id])).length;
  const completionPct = meals.length > 0 ? Math.round((completedCount / meals.length) * 100) : 0;

  const handleToggleMeal = (mealId) => {
    setCheckedMeals((prev) => {
      const next = { ...prev, [mealId]: !prev[mealId] };
      try {
        window.localStorage.setItem(getTodayStorageKey(motherId), JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const handleSpeakPlan = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setAudioNotice(
        isBn
          ? 'এই ব্রাউজারে অডিও প্লেব্যাক চালু করা যাচ্ছে না।'
          : 'Audio playback is not supported in this browser.'
      );
      return;
    }

    window.speechSynthesis.cancel();
    if (speaking) {
      setSpeaking(false);
      return;
    }

    if (!mealPlan) return;

    const focus = isBn ? mealPlan.focus_note_bn : mealPlan.focus_note_en;
    const mealSummary = meals
      .map((m) => `${isBn ? m.time_bn : m.time_en}: ${isBn ? m.items_bn : m.items_en}`)
      .join('। ');

    const utterance = new SpeechSynthesisUtterance(`${focus}। ${mealSummary}`);
    const voices = window.speechSynthesis.getVoices();
    const targetLang = isBn ? 'bn' : 'en';
    const matchedVoice = voices.find((v) =>
      v.lang?.toLowerCase().startsWith(targetLang)
    );
    if (matchedVoice) utterance.voice = matchedVoice;
    utterance.lang = isBn ? 'bn-BD' : 'en-US';
    utterance.rate = 0.94;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);

    setAudioNotice('');
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="diet-planner-title"
    >
      <div className="animate-sheet-in bento-card flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-t-[30px] sm:rounded-[30px]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-rose-coral/12 bg-canvas-sub px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blush-tint text-accent-text">
              <Utensils className="h-5 w-5" />
            </span>
            <div>
              <h2
                id="diet-planner-title"
                className="font-bn-heading text-lg font-bold text-ink-primary"
              >
                {isBn ? 'আজকের পুষ্টি ও খাবারের তালিকা' : "Today's Nutrition & Meal Plan"}
              </h2>
              <p className="font-bn-body text-xs text-ink-muted">
                {isBn
                  ? 'আপনার সপ্তাহ, রক্তচাপ ও হিমোগ্লোবিন অনুযায়ী ঘরোয়া খাবার'
                  : 'Home-cooked Bangladeshi meals tailored to your week, BP & Hb'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isBn ? 'বন্ধ করুন' : 'Close'}
            className="touch-target flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-rose-coral/15 bg-surface text-ink-muted transition-colors hover:border-rose-coral hover:text-ink-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-ink-muted">
              <Loader2 className="h-5 w-5 animate-spin text-teal-brand" />
              <span>
                {isBn ? 'আপনার অবস্থার উপযোগী খাবার সাজানো হচ্ছে...' : 'Preparing your meal plan...'}
              </span>
            </div>
          ) : (
            <>
              {/* Tailored Clinical Nutrition Note + Audio Button */}
              {mealPlan && (
                <div className="animate-fade-slide rounded-2xl border border-teal-brand/20 bg-teal-brand/[0.05] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-teal-brand">
                        <Sprout className="h-3.5 w-3.5 shrink-0" />
                        {isBn ? 'বিশেষ পরামর্শ' : 'Tailored Nutrition Focus'}
                      </span>
                      <p className="font-bn-body mt-1 text-xs leading-relaxed text-ink-primary">
                        {isBn ? mealPlan.focus_note_bn : mealPlan.focus_note_en}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleSpeakPlan}
                      className={`touch-target inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all active:scale-[0.98] ${
                        speaking
                          ? 'border-terracotta bg-terracotta text-white'
                          : 'border-teal-brand/30 bg-surface text-teal-brand hover:border-teal-brand'
                      }`}
                    >
                      {speaking ? (
                        <VolumeX className="h-3.5 w-3.5" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {speaking
                          ? isBn
                            ? 'থামুন'
                            : 'Stop'
                          : isBn
                            ? 'শুনুন'
                            : 'Listen'}
                      </span>
                    </button>
                  </div>

                  {audioNotice && (
                    <p className="mt-2 text-[11px] font-medium text-terracotta">{audioNotice}</p>
                  )}
                </div>
              )}

              {/* Daily Meal Progress Bar */}
              {meals.length > 0 && (
                <div className="rounded-2xl border border-border-warm bg-alabaster px-4 py-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-ink-primary">
                      {isBn ? 'আজকের খাবারের অগ্রগতি' : "Today's Meal Progress"}
                    </span>
                    <span className="clinical-num font-bold text-teal-brand">
                      {isBn
                        ? `${formatNum(completedCount, true)}/${formatNum(meals.length, true)} বেলা সম্পন্ন`
                        : `${completedCount}/${meals.length} completed`}
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-border-warm">
                    <div
                      className="h-full rounded-full bg-teal-brand transition-all duration-500"
                      style={{ width: `${completionPct}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Staggered Meal Cards */}
              <div className="space-y-2.5">
                {meals.map((meal, idx) => {
                  const isDone = Boolean(checkedMeals[meal.id]);
                  return (
                    <div
                      key={meal.id}
                      style={{ animationDelay: `${idx * 75}ms` }}
                      className={`animate-fade-slide rounded-2xl border p-3.5 transition-all duration-200 ${
                        isDone
                          ? 'border-teal-brand/35 bg-teal-brand/[0.04]'
                          : 'border-border-warm bg-surface hover:border-teal-brand/30'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-block h-2 w-2 rounded-full ${
                                isDone ? 'bg-teal-brand' : 'bg-terracotta'
                              }`}
                            />
                            <p className="font-bn-heading text-sm font-bold text-ink-primary">
                              {isBn ? meal.time_bn : meal.time_en}
                            </p>
                          </div>
                          <p
                            className={`font-bn-body mt-1.5 text-xs leading-relaxed ${
                              isDone ? 'text-ink-muted line-through' : 'text-ink-primary'
                            }`}
                          >
                            {isBn ? meal.items_bn : meal.items_en}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleMeal(meal.id)}
                          aria-pressed={isDone}
                          className={`touch-target inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all active:scale-[0.97] ${
                            isDone
                              ? 'border-teal-brand bg-teal-brand text-white'
                              : 'border-border-warm bg-alabaster text-ink-primary hover:border-teal-brand hover:text-teal-brand'
                          }`}
                        >
                          {isDone ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>{isBn ? 'খেয়েছি ✓' : 'Done ✓'}</span>
                            </>
                          ) : (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>{isBn ? 'খেয়েছি' : 'Mark Eaten'}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Zero-Rx Safety Note */}
              <p className="font-bn-body rounded-xl border border-border-warm bg-alabaster px-3.5 py-2.5 text-[11px] text-ink-muted">
                {isBn
                  ? 'নোট: এখানে শুধুমাত্র প্রাকৃতিক ঘরোয়া খাবারের পরামর্শ দেওয়া হয়েছে। কোনো ভিটামিন বা ওষুধ ডাক্তারের প্রেসক্রিপশন ছাড়া দেখানো হয় না।'
                  : 'Note: This planner includes natural Bangladeshi home foods only. Vitamins or medicines are shown strictly from uploaded prescriptions.'}
              </p>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-rose-coral/12 bg-surface px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="touch-target flex min-h-[48px] w-full items-center justify-center rounded-full bg-teal-brand px-4 py-2.5 text-sm font-bold text-white transition-all hover:bg-rose-coral active:scale-[0.99]"
          >
            {isBn ? 'ঠিক আছে' : 'Done'}
          </button>
        </div>
      </div>
    </div>
  );
}
