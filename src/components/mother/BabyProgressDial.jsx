import { useApp } from '../../context/AppContext';
import { toBnDigits } from '../../utils/locale';
import babyWombImg from '../../assets/illustrations/baby-womb.png';
import newbornPeaceImg from '../../assets/illustrations/newborn-peace.png';
import { getStageMeta } from './FetalStageIllustration';

/**
 * Flo / Apple-Health inspired 40-week circular progress dial for /mother.
 * Surrounds our warm editorial baby/newborn illustration with 40 delicate
 * weekly tick marks, smooth animated arc fill, and gentle heartbeat indicator.
 */
export default function BabyProgressDial({
  weeks = 24,
  isNewborn = false,
  condition = 'GREEN',
  size = 216,
}) {
  const { language } = useApp();
  const isBn = language === 'bn';
  const { stageLabelBn, stageLabelEn } = getStageMeta({
    weeks,
    isNewborn,
    condition,
  });

  const clampedWeeks = Math.max(1, Math.min(40, Number(weeks) || 24));
  const progressRatio = isNewborn ? 1 : clampedWeeks / 40;
  const radius = 92;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progressRatio);

  const arcColor =
    condition === 'RED'
      ? 'rgb(var(--mp-crimson))'
      : condition === 'YELLOW'
        ? 'rgb(var(--mp-amber))'
        : 'rgb(var(--mp-accent))';

  const haloBg =
    condition === 'RED'
      ? 'rgba(225, 29, 72, 0.14)'
      : condition === 'YELLOW'
        ? 'rgba(245, 158, 11, 0.14)'
        : 'rgb(var(--mp-accent) / 0.14)';

  // 40 subtle week tick marks around the dial perimeter
  const ticks = Array.from({ length: 40 }, (_, i) => {
    const angle = (i / 40) * 360 - 90;
    const isMajor = i % 10 === 0;
    const isCompleted = isNewborn || i < clampedWeeks;
    return { angle, isMajor, isCompleted };
  });

  return (
    <div
      className="relative mx-auto flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={isBn ? stageLabelBn : stageLabelEn}
    >
      {/* Ambient Breathing Halo */}
      <div
        aria-hidden="true"
        className="animate-aura-breath absolute inset-3 rounded-full"
        style={{ backgroundColor: haloBg }}
      />

      {/* Outer 40-Tick & Animated Progress Arc */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 220 220"
        fill="none"
        className="pointer-events-none absolute inset-0"
      >
        {/* 40 Week Micro-Ticks */}
        {ticks.map((t, idx) => {
          const rad = (t.angle * Math.PI) / 180;
          const rOuter = 107;
          const rInner = t.isMajor ? 100 : 103;
          const x1 = 110 + rInner * Math.cos(rad);
          const y1 = 110 + rInner * Math.sin(rad);
          const x2 = 110 + rOuter * Math.cos(rad);
          const y2 = 110 + rOuter * Math.sin(rad);
          return (
            <line
              key={idx}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={t.isCompleted ? arcColor : 'rgb(var(--mp-border))'}
              strokeOpacity={t.isCompleted ? 0.55 : 0.7}
              strokeWidth={t.isMajor ? 2 : 1.2}
              strokeLinecap="round"
            />
          );
        })}

        {/* Soft Inner Track */}
        <circle
          cx="110"
          cy="110"
          r={radius}
          stroke="rgb(var(--mp-border))"
          strokeWidth="9"
        />

        {/* Animated Progress Arc */}
        <circle
          cx="110"
          cy="110"
          r={radius}
          stroke={arcColor}
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 110 110)"
          className="transition-all duration-700 ease-out"
        />
      </svg>

      {/* Pure White Soft Inner Disc + Blended Artwork */}
      <div
        className="relative flex items-center justify-center overflow-hidden rounded-full bg-surface"
        style={{ width: Math.round(size * 0.74), height: Math.round(size * 0.74) }}
      >
        <img
          src={isNewborn ? newbornPeaceImg : babyWombImg}
          alt=""
          aria-hidden="true"
          className="animate-fetal-float h-[88%] w-[88%] select-none object-contain"
        />
      </div>

      {/* Bottom Pill Readout Overlaid Cleanly on Dial Rim */}
      <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#243247] bg-surface px-3.5 py-1 shadow-hairline">
        <span className="clinical-num text-xs font-bold" style={{ color: arcColor }}>
          {isNewborn
            ? isBn
              ? 'নবজাতক যত্ন'
              : 'Newborn Care'
            : isBn
              ? `${toBnDigits(clampedWeeks)}/৪০ সপ্তাহ`
              : `Week ${clampedWeeks} / 40`}
        </span>
      </div>
    </div>
  );
}
