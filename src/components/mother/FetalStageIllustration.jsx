import { useApp } from '../../context/AppContext';
import babyWombImg from '../../assets/illustrations/baby-womb.png';
import newbornPeaceImg from '../../assets/illustrations/newborn-peace.png';

export function getStageMeta({ weeks = 24, isNewborn = false, condition = 'GREEN' } = {}) {
  const w = Number(weeks) || 24;
  let stage = 2;
  let stageLabelBn = 'অঙ্গ বিকাশ ও শ্রবণশক্তি ধাপ';
  let stageLabelEn = 'Growth & Hearing Development';

  if (isNewborn) {
    stage = 5;
    stageLabelBn = 'নবজাতক ও প্রসবোত্তর যত্ন';
    stageLabelEn = 'Newborn & Postpartum Care';
  } else if (w <= 12) {
    stage = 1;
    stageLabelBn = 'প্রাথমিক ভ্রূণ ও হৃদস্পন্দন';
    stageLabelEn = 'Early Embryo & Heartbeat';
  } else if (w <= 24) {
    stage = 2;
    stageLabelBn = 'অঙ্গ বিকাশ ও শ্রবণশক্তি';
    stageLabelEn = 'Growth & Hearing Development';
  } else if (w <= 35) {
    stage = 3;
    stageLabelBn = 'দ্রুত বৃদ্ধি ও স্পষ্ট নড়াচড়া';
    stageLabelEn = 'Rapid Growth & Active Kicks';
  } else {
    stage = 4;
    stageLabelBn = 'জন্মের জন্য প্রস্তুত অবস্থান';
    stageLabelEn = 'Birth-Ready Head-Down Position';
  }

  const conditionStyles = {
    GREEN: {
      stroke: 'rgb(var(--mp-accent))',
      auraFill: 'rgb(var(--mp-accent))',
      bgTint: 'rgb(var(--mp-tint-sage))',
      badgeBn: 'সব স্বাভাবিক',
      badgeEn: 'Stable Condition',
    },
    YELLOW: {
      stroke: 'rgb(var(--mp-amber))',
      auraFill: 'rgb(var(--mp-amber))',
      bgTint: 'rgb(var(--mp-tint-amber))',
      badgeBn: 'বিশেষ যত্ন প্রয়োজন',
      badgeEn: 'Needs Attention',
    },
    RED: {
      stroke: 'rgb(var(--mp-crimson))',
      auraFill: 'rgb(var(--mp-crimson))',
      bgTint: 'rgb(var(--mp-tint-crimson))',
      badgeBn: 'জরুরি সতর্কতা',
      badgeEn: 'Urgent Attention',
    },
  };

  return {
    stage,
    stageLabelBn,
    stageLabelEn,
    palette: conditionStyles[condition] || conditionStyles.GREEN,
  };
}

export default function FetalStageIllustration({
  weeks = 24,
  isNewborn = false,
  condition = 'GREEN',
  size = 112,
}) {
  const { language } = useApp();
  const isBn = language === 'bn';
  const { stage, stageLabelBn, stageLabelEn, palette } = getStageMeta({
    weeks,
    isNewborn,
    condition,
  });

  const clampedWeeks = Math.max(1, Math.min(40, Number(weeks) || 24));
  const progressRatio = isNewborn ? 1 : clampedWeeks / 40;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progressRatio);

  const imageScale = isNewborn
    ? 0.94
    : stage === 1
      ? 0.84
      : stage === 2
        ? 0.91
        : stage === 3
          ? 0.96
          : 1;

  return (
    <div
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={isBn ? stageLabelBn : stageLabelEn}
    >
      {/* Animated Gestational Ring */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        fill="none"
        className="pointer-events-none absolute inset-0 overflow-visible"
      >
        <circle
          cx="60"
          cy="60"
          r="56"
          fill={palette.bgTint}
          fillOpacity="0.65"
          className="animate-aura-breath"
        />
        <circle
          cx="60"
          cy="60"
          r={radius}
          stroke="rgb(var(--mp-border))"
          strokeWidth="3.5"
        />
        <circle
          cx="60"
          cy="60"
          r={radius}
          stroke={palette.stroke}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 60 60)"
          className="transition-all duration-700 ease-out"
        />
      </svg>

      {/* Blended Editorial Illustration inside Ring */}
      <div
        className="animate-fetal-float flex items-center justify-center overflow-hidden rounded-full"
        style={{
          width: Math.round(size * 0.78),
          height: Math.round(size * 0.78),
          transform: `scale(${imageScale})`,
        }}
      >
        <img
          src={isNewborn ? newbornPeaceImg : babyWombImg}
          alt=""
          aria-hidden="true"
          className="h-full w-full select-none object-contain"
        />
      </div>

      {/* Subtle Pulsing Life Dot */}
      <span
        aria-hidden="true"
        className="animate-heartbeat absolute bottom-1 right-2 h-3 w-3 rounded-full border-2 border-surface"
        style={{ backgroundColor: palette.stroke }}
      />
    </div>
  );
}
