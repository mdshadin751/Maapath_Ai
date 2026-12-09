import { useApp } from '../../context/AppContext';
import babyWombImg from '../../assets/illustrations/baby-womb.jpg';
import newbornPeaceImg from '../../assets/illustrations/newborn-peace.jpg';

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
      stroke: '#0F766E',
      auraFill: '#0F766E',
      bgTint: '#F4FAF8',
      badgeBn: 'সব স্বাভাবিক',
      badgeEn: 'Stable Condition',
    },
    YELLOW: {
      stroke: '#E07A5F',
      auraFill: '#E07A5F',
      bgTint: '#FDF5F1',
      badgeBn: 'বিশেষ যত্ন প্রয়োজন',
      badgeEn: 'Needs Attention',
    },
    RED: {
      stroke: '#DC2626',
      auraFill: '#DC2626',
      bgTint: '#FEF2F2',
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
          stroke="#E9E3D9"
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
          className="h-full w-full select-none object-contain mix-blend-multiply"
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
