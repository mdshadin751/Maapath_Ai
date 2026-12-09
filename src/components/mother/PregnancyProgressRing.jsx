import { useApp } from '../../context/AppContext';
import { toBnDigits } from '../../utils/locale';

export default function PregnancyProgressRing({ weeks = 24, totalWeeks = 40, size = 76 }) {
  const { language } = useApp();
  const isBn = language === 'bn';

  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedWeeks = Math.max(0, Math.min(totalWeeks, Number(weeks) || 0));
  const progress = clampedWeeks / totalWeeks;
  const dashOffset = circumference * (1 - progress);

  return (
    <div
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      aria-label={
        isBn
          ? `গর্ভাবস্থার অগ্রগতি ${clampedWeeks} বাই ${totalWeeks} সপ্তাহ`
          : `Pregnancy progress ${clampedWeeks} of ${totalWeeks} weeks`
      }
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        {/* Warm Neutral Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgb(var(--mp-border))"
          strokeWidth={strokeWidth}
        />
        {/* Deep Healing Teal Progress Stroke */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgb(var(--mp-accent))"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
        <span className="clinical-num text-xs font-bold text-ink-primary">
          {isBn
            ? `${toBnDigits(clampedWeeks)}/${toBnDigits(totalWeeks)}`
            : `${clampedWeeks}/${totalWeeks}`}
        </span>
        <span className="mt-0.5 text-[10px] font-semibold text-teal-brand">
          {isBn ? 'সপ্তাহ' : 'wks'}
        </span>
      </div>
    </div>
  );
}
