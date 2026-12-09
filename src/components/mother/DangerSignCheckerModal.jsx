import { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Baby,
  CheckCircle2,
  Droplets,
  EyeOff,
  Hand,
  Thermometer,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DANGER_SIGNS } from '../../constants/clinicalRules';
import { toBnDigits } from '../../utils/locale';

const ICON_MAP = {
  droplets: Droplets,
  activity: Activity,
  'eye-off': EyeOff,
  zap: Zap,
  thermometer: Thermometer,
  baby: Baby,
  hand: Hand,
  wind: Wind,
};

export default function DangerSignCheckerModal({ isOpen, onClose, onTriggerEmergency }) {
  const { language } = useApp();
  const [answers, setAnswers] = useState({});
  const [checkedResult, setCheckedResult] = useState(null);
  const isBn = language === 'bn';

  useEffect(() => {
    if (!isOpen) return;
    setAnswers({});
    setCheckedResult(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const answeredCount = Object.keys(answers).length;
  const allNo =
    answeredCount === DANGER_SIGNS.length &&
    Object.values(answers).every((val) => val === 'no');

  const handleSelect = (sign, choice) => {
    const next = { ...answers, [sign.id]: choice };
    setAnswers(next);

    if (choice === 'yes') {
      onTriggerEmergency([sign]);
      return;
    }

    const allMarkedNo =
      Object.keys(next).length === DANGER_SIGNS.length &&
      Object.values(next).every((v) => v === 'no');
    if (allMarkedNo) {
      setCheckedResult('all_clear');
    } else {
      setCheckedResult(null);
    }
  };

  const handleVerifyClick = () => {
    const yesSigns = DANGER_SIGNS.filter((sign) => answers[sign.id] === 'yes');
    if (yesSigns.length > 0) {
      onTriggerEmergency(yesSigns);
      return;
    }
    setCheckedResult('all_clear');
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-ink-primary/40 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="danger-checker-title"
      onClick={onClose}
    >
      <div
        className="animate-sheet-in bento-card flex max-h-[90vh] w-full max-w-lg flex-col rounded-t-[30px] sm:rounded-[30px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E85D75]/12 bg-[#FFF8F9] px-5 py-4 rounded-t-[30px]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-crimson-alert">
              {isBn ? 'দ্রুত লক্ষণ যাচাই (৮টি বিপদচিহ্ন)' : 'Quick Check (8 Danger Signs)'}
            </p>
            <h2
              id="danger-checker-title"
              className="font-bn-heading mt-0.5 text-lg font-bold text-ink-primary"
            >
              {isBn
                ? 'নিচের কোনো লক্ষণ কি এখন হচ্ছে?'
                : 'Are you experiencing any of these right now?'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isBn ? 'বন্ধ করুন' : 'Close'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E85D75]/15 bg-white text-ink-muted hover:border-[#E85D75] hover:text-ink-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable 8 Danger Signs List */}
        <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-4">
          {DANGER_SIGNS.map((sign) => {
            const Icon = ICON_MAP[sign.icon] || AlertTriangle;
            const currentAnswer = answers[sign.id];

            return (
              <div
                key={sign.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border-warm bg-alabaster px-3.5 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-crimson-alert/10 text-crimson-alert">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <span className="clinical-num text-[11px] font-semibold text-ink-muted">
                      {isBn ? `লক্ষণ ${toBnDigits(sign.order)}` : `Sign ${sign.order}`}
                    </span>
                    <p className="font-bn-heading text-sm font-bold text-ink-primary">
                      {isBn ? sign.title_bn : sign.title_en}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSelect(sign, 'yes')}
                    className={`min-h-[44px] min-w-[56px] rounded-xl border px-3 text-sm font-bold transition-colors active:scale-[0.98] ${
                      currentAnswer === 'yes'
                        ? 'border-crimson-alert bg-crimson-alert text-white'
                        : 'border-crimson-alert/35 bg-surface text-crimson-alert hover:bg-crimson-alert/5'
                    }`}
                  >
                    {isBn ? 'হ্যাঁ' : 'Yes'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelect(sign, 'no')}
                    className={`min-h-[44px] min-w-[56px] rounded-xl border px-3 text-sm font-semibold transition-colors active:scale-[0.98] ${
                      currentAnswer === 'no'
                        ? 'border-teal-brand bg-teal-brand text-white'
                        : 'border-border-warm bg-surface text-ink-primary hover:border-teal-brand'
                    }`}
                  >
                    {isBn ? 'না' : 'No'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Assurance / Verify Action */}
        <div className="border-t border-border-warm bg-surface px-4 py-4">
          {checkedResult === 'all_clear' || allNo ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 rounded-xl border border-teal-brand/25 bg-teal-brand/10 px-4 py-3 text-sm font-semibold text-teal-brand">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <span>
                  {isBn
                    ? 'সব ঠিক আছে · কোনো বিপদচিহ্ন নেই'
                    : 'All looks good · No danger signs'}
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="touch-target flex w-full items-center justify-center rounded-xl bg-teal-brand px-4 py-3 text-sm font-bold text-white"
              >
                {isBn ? 'হোমে ফিরে যান' : 'Back to Home'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleVerifyClick}
              className="touch-target flex min-h-[52px] w-full items-center justify-center rounded-xl bg-teal-brand px-4 py-3 text-sm font-bold text-white hover:bg-teal-brand/95"
            >
              {isBn
                ? `যাচাই করুন (${toBnDigits(answeredCount)}/৮ উত্তর দেওয়া হয়েছে)`
                : `Verify Check (${answeredCount}/8 answered)`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
