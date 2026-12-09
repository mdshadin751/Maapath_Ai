import { useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  FileSearch,
  Heart,
  Loader2,
  MapPin,
  Phone,
  Send,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getDoctorSbarSummary, submitDoctorReview } from '../../services/api';
import { formatNum, toBnDigits } from '../../utils/locale';

function VitalsTrendSvg({ history = [], isBn }) {
  if (!history.length) return null;

  const width = 440;
  const height = 175;
  const padX = 36;
  const padTop = 20;
  const padBottom = 26;
  const innerW = width - padX * 2;
  const innerH = height - padTop - padBottom;

  const minBp = 60;
  const maxBp = 175;
  const toY = (val) => padTop + ((maxBp - val) / (maxBp - minBp)) * innerH;
  const toX = (idx) =>
    history.length === 1 ? width / 2 : padX + (idx / (history.length - 1)) * innerW;

  // Map Hemoglobin (7 - 14 g/dL) onto a secondary clean scale in the lower third
  const toHbY = (hb) => padTop + ((14 - Math.max(7, Math.min(14, hb))) / 7) * innerH;

  const sysPoints = history.map((h, i) => `${toX(i)},${toY(h.systolic)}`).join(' ');
  const diaPoints = history.map((h, i) => `${toX(i)},${toY(h.diastolic)}`).join(' ');
  const hbPoints = history.map((h, i) => `${toX(i)},${toHbY(h.hemoglobin)}`).join(' ');
  const thresholdSysY = toY(140);
  const thresholdDiaY = toY(90);

  return (
    <div className="rounded-xl border border-border-warm bg-alabaster p-3.5">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-bold text-ink-primary">
          {isBn ? 'গত ৪ ভিজিটের BP ও হিমোগ্লোবিন ট্রেন্ড' : 'Last 4 Visits BP & Hemoglobin Trend'}
        </span>
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1 font-semibold text-crimson-alert">
            <span className="h-2 w-2 rounded-full bg-crimson-alert" />
            Sys BP
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-teal-brand">
            <span className="h-2 w-2 rounded-full bg-teal-brand" />
            Dia BP
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-terracotta">
            <span className="h-2 w-2 rounded-full bg-terracotta" />
            Hb (g/dL)
          </span>
        </div>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full overflow-visible">
        {/* 140/90 Danger Threshold */}
        <line
          x1={padX}
          y1={thresholdSysY}
          x2={width - padX}
          y2={thresholdSysY}
          stroke="rgb(var(--mp-crimson-text))"
          strokeOpacity="0.55"
          strokeDasharray="4 4"
        />
        <text x={2} y={thresholdSysY + 3} fontSize="9" fill="rgb(var(--mp-crimson-text))" className="clinical-num">
          {formatNum('140', isBn)}
        </text>

        <line
          x1={padX}
          y1={thresholdDiaY}
          x2={width - padX}
          y2={thresholdDiaY}
          stroke="rgb(var(--mp-crimson-text))"
          strokeOpacity="0.35"
          strokeDasharray="3 3"
        />
        <text x={4} y={thresholdDiaY + 3} fontSize="9" fill="rgb(var(--mp-crimson-text))" className="clinical-num">
          {formatNum('90', isBn)}
        </text>

        {/* Trend Lines */}
        {history.length > 1 && (
          <>
            <polyline fill="none" stroke="rgb(var(--mp-crimson-text))" strokeWidth="2.2" points={sysPoints} />
            <polyline fill="none" stroke="rgb(var(--mp-accent))" strokeWidth="2.2" points={diaPoints} />
            <polyline
              fill="none"
              stroke="rgb(var(--mp-amber))"
              strokeWidth="1.8"
              strokeDasharray="3 2"
              points={hbPoints}
            />
          </>
        )}

        {history.map((h, idx) => {
          const x = toX(idx);
          return (
            <g key={`${h.date}-${idx}`}>
              <circle
                cx={x}
                cy={toY(h.systolic)}
                r="4"
                fill="rgb(var(--mp-crimson-text))"
                stroke="rgb(var(--mp-surface))"
                strokeWidth="1.5"
              />
              <circle
                cx={x}
                cy={toY(h.diastolic)}
                r="4"
                fill="rgb(var(--mp-accent))"
                stroke="rgb(var(--mp-surface))"
                strokeWidth="1.5"
              />
              <circle
                cx={x}
                cy={toHbY(h.hemoglobin)}
                r="3.5"
                fill="rgb(var(--mp-amber))"
                stroke="rgb(var(--mp-surface))"
                strokeWidth="1.5"
              />
              <text
                x={x}
                y={height - 4}
                textAnchor="middle"
                fontSize="9"
                fill="rgb(var(--mp-ink-muted))"
                className="clinical-num"
              >
                {formatNum(h.date.slice(5), isBn)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function DoctorViewTab({
  roster = [],
  selectedMotherId,
  onSelectMother,
  doctorView,
  loading,
}) {
  const { language } = useApp();
  const isBn = language === 'bn';

  const [doctorNote, setDoctorNote] = useState('');
  const [submittingAction, setSubmittingAction] = useState(null);
  const [approvalLog, setApprovalLog] = useState(null);
  const [sbarData, setSbarData] = useState(null);
  const [sbarLoading, setSbarLoading] = useState(false);
  const [sbarCopied, setSbarCopied] = useState(false);

  useEffect(() => {
    setApprovalLog(null);
    setDoctorNote('');
    setSbarData(null);
    setSbarCopied(false);
  }, [selectedMotherId]);

  const handleGenerateSbar = async () => {
    if (!doctorView || sbarLoading) return;
    setSbarLoading(true);
    setSbarCopied(false);
    try {
      const res = await getDoctorSbarSummary(doctorView);
      setSbarData(res?.sbar || null);
    } finally {
      setSbarLoading(false);
    }
  };

  const handleCopySbar = async () => {
    if (!sbarData) return;
    const text = isBn
      ? `SBAR ক্লিনিক্যাল সারসংক্ষেপ — ${doctorView.profile?.name_bn || ''} (${doctorView.mother_id})\nS (পরিস্থিতি): ${sbarData.situation_bn}\nB (প্রেক্ষাপট): ${sbarData.background_bn}\nA (মূল্যায়ন): ${sbarData.assessment_bn}\nR (সুপারিশ): ${sbarData.recommendation_bn}`
      : `SBAR Clinical Summary — ${doctorView.profile?.name_en || ''} (${doctorView.mother_id})\nS (Situation): ${sbarData.situation_en}\nB (Background): ${sbarData.background_en}\nA (Assessment): ${sbarData.assessment_en}\nR (Recommendation): ${sbarData.recommendation_en}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setSbarCopied(true);
      window.setTimeout(() => setSbarCopied(false), 2500);
    } catch {
      setSbarCopied(true);
    }
  };

  const profile = doctorView?.profile;
  const isRed = profile?.triage_level === 'RED';
  const isYellow = profile?.triage_level === 'YELLOW';
  const riskPct = Math.round((profile?.risk_score || 0) * 100);
  const latestVisit = doctorView?.vitals_history?.[doctorView.vitals_history.length - 1];

  const handleDoctorAction = async (actionType) => {
    if (!doctorView) return;
    setSubmittingAction(actionType);
    try {
      const res = await submitDoctorReview({
        motherId: doctorView.mother_id,
        action: actionType,
        note: doctorNote,
      });
      setApprovalLog({
        action: actionType,
        timestamp: new Date(res.approved_at).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      });
    } finally {
      setSubmittingAction(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Patient Selector Bar */}
      <div className="card-editorial flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <FileSearch className="h-5 w-5 shrink-0 text-teal-brand" />
          <div>
            <p className="text-xs font-bold text-ink-primary">
              {isBn ? 'রোগী নির্বাচন করুন (৩৬০° ক্লিনিক্যাল ভিউ)' : 'Select Mother for 360° Review'}
            </p>
            <p className="text-[11px] text-ink-muted">
              {isBn
                ? 'CHW ও সেলফ-অনবোর্ড করা সব মায়ের তালিকা — রিস্ক ব্যাজসহ'
                : 'Live roster synced from CHW & Mother Onboarding'}
            </p>
          </div>
        </div>

        <select
          value={selectedMotherId}
          onChange={(e) => onSelectMother(e.target.value)}
          aria-label={isBn ? 'রোগী নির্বাচন' : 'Select mother'}
          className="h-11 min-w-[260px] rounded-xl border border-border-warm bg-alabaster px-3 text-xs font-bold text-ink-primary focus:border-teal-brand focus:outline-none"
        >
          {roster.map((p) => (
            <option key={p.id} value={p.id}>
              {isBn ? p.name_bn : p.name_en} ({p.id}) · [{p.triage_level}]
            </option>
          ))}
        </select>
      </div>

      {loading || !doctorView ? (
        <div className="card-editorial flex items-center justify-center gap-2 rounded-2xl p-10 text-sm text-ink-muted">
          <Loader2 className="h-5 w-5 animate-spin text-teal-brand" />
          <span>{isBn ? '৩৬০° ক্লিনিক্যাল তথ্য লোড হচ্ছে...' : 'Loading clinical 360° view...'}</span>
        </div>
      ) : (
        <>
          {/* 360° Patient Profile Header */}
          <section
            className={`card-editorial rounded-2xl p-5 ${
              isRed ? 'border-crimson-alert/40' : ''
            }`}
          >
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-bn-heading text-xl font-bold text-ink-primary">
                    {isBn ? profile.name_bn : profile.name_en}
                  </h2>
                  <span className="clinical-num rounded-lg border border-border-warm bg-alabaster px-2.5 py-0.5 text-xs font-semibold text-ink-muted">
                    {doctorView.mother_id}
                  </span>
                  <span
                    className={`clinical-num rounded-full px-3 py-0.5 text-xs font-bold ${
                      isRed
                        ? 'bg-crimson-alert text-white'
                        : isYellow
                          ? 'bg-terracotta text-white'
                          : 'bg-teal-brand/10 text-teal-brand'
                    }`}
                  >
                    {profile.triage_level}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                  <span className="clinical-num">
                    {isBn
                      ? `বয়স ${toBnDigits(profile.age)} · ${toBnDigits(profile.gestational_weeks)} সপ্তাহ · EDD: ${
                          profile.edd_label_bn || toBnDigits(profile.edd_date || '২০২৭')
                        } · রক্ত ${profile.blood_group}`
                      : `Age ${profile.age} · ${profile.gestational_weeks}w · EDD: ${
                          profile.edd_date || '2027'
                        } · Blood ${profile.blood_group}`}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-teal-brand" />
                    {profile.location_bn}
                  </span>
                  <a
                    href={`tel:${profile.husband_phone}`}
                    className="clinical-num inline-flex items-center gap-1 font-semibold text-teal-brand hover:underline"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {profile.husband_name_bn} ({formatNum(profile.husband_phone, isBn)})
                  </a>
                </div>
              </div>

              {/* Latest Vitals + Risk Score */}
              <div className="flex flex-wrap items-center gap-3">
                {latestVisit && (
                  <div className="rounded-xl border border-border-warm bg-alabaster px-3.5 py-2.5 text-xs">
                    <p className="text-[11px] text-ink-muted">
                      {isBn ? 'সর্বশেষ BP / Hb' : 'Latest BP / Hb'}
                    </p>
                    <p className="clinical-num mt-0.5 font-bold text-ink-primary">
                      {formatNum(latestVisit.bp, isBn)} · {formatNum(latestVisit.hemoglobin, isBn)} g/dL
                    </p>
                  </div>
                )}

                <div className="min-w-[195px] rounded-xl border border-border-warm bg-alabaster p-3">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-ink-muted">
                      {isBn ? 'রিস্ক স্কোর' : 'Risk Score'}
                    </span>
                    <span
                      className={`clinical-num text-sm font-bold ${
                        isRed
                          ? 'text-crimson-alert'
                          : isYellow
                            ? 'text-terracotta'
                            : 'text-teal-brand'
                      }`}
                    >
                      {formatNum(profile.risk_score.toFixed(2), isBn)} / {formatNum('1.00', isBn)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full border border-border-warm bg-surface">
                    <div
                      className={`h-full rounded-full ${
                        isRed
                          ? 'bg-crimson-alert'
                          : isYellow
                            ? 'bg-terracotta'
                            : 'bg-teal-brand'
                      }`}
                      style={{ width: `${riskPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 2-Column Clinical Layout */}
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Left Column: Vitals Trend SVG + Explainable AI (SHAP) */}
            <div className="space-y-5 lg:col-span-6">
              <section className="card-editorial rounded-2xl p-5">
                <div className="mb-3.5 flex items-center gap-2">
                  <Activity className="h-5 w-5 text-teal-brand" />
                  <h3 className="font-bn-heading text-base font-bold text-ink-primary">
                    {isBn ? 'ভাইটালস ট্রেন্ড (BP ও হিমোগ্লোবিন)' : 'Longitudinal Vitals Trend'}
                  </h3>
                </div>

                <VitalsTrendSvg history={doctorView.vitals_history} isBn={isBn} />

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border-warm text-ink-muted">
                        <th className="py-2 font-semibold">{isBn ? 'তারিখ' : 'Date'}</th>
                        <th className="py-2 font-semibold">{isBn ? 'রক্তচাপ (BP)' : 'BP (mmHg)'}</th>
                        <th className="py-2 font-semibold">{isBn ? 'হিমোগ্লোবিন' : 'Hb (g/dL)'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-warm">
                      {doctorView.vitals_history.map((row, idx) => {
                        const highBp = row.systolic >= 140 || row.diastolic >= 90;
                        return (
                          <tr key={`${row.date}-${idx}`}>
                            <td className="clinical-num py-2 text-ink-primary">{row.date}</td>
                            <td
                              className={`clinical-num py-2 font-bold ${
                                highBp ? 'text-crimson-alert' : 'text-ink-primary'
                              }`}
                            >
                              {row.bp}
                            </td>
                            <td className="clinical-num py-2 text-ink-primary">
                              {row.hemoglobin} g/dL
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Explainable AI (SHAP) */}
              <section className="card-editorial rounded-2xl p-5">
                <div className="mb-3.5 flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-terracotta" />
                  <h3 className="font-bn-heading text-base font-bold text-ink-primary">
                    {isBn
                      ? 'Explainable AI — SHAP রিস্ক ফ্যাক্টর ব্রেকডাউন'
                      : 'Explainable AI — SHAP Risk Factor Breakdown'}
                  </h3>
                </div>

                <div className="space-y-3">
                  {doctorView.shap_factors.map((factor, idx) => {
                    const isUp = factor.direction === 'risk_up';
                    const barWidth = Math.min(100, Math.round(Math.abs(factor.impact) * 200));
                    return (
                      <div key={idx} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-ink-primary">
                            {isBn ? factor.feature_bn : factor.feature_en}
                          </span>
                          <span
                            className={`clinical-num shrink-0 font-bold ${
                              isUp ? 'text-crimson-alert' : 'text-teal-brand'
                            }`}
                          >
                            {formatNum(
                              factor.impact > 0
                                ? `+${factor.impact.toFixed(2)}`
                                : factor.impact.toFixed(2),
                              isBn
                            )}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full border border-border-warm bg-alabaster">
                          <div
                            className={`h-full rounded-full ${
                              isUp ? 'bg-crimson-alert' : 'bg-teal-brand'
                            }`}
                            style={{ width: `${barWidth}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <p className="font-bn-body mt-4 rounded-xl border border-border-warm bg-alabaster px-3 py-2 text-[11px] font-medium text-ink-muted">
                  {isBn
                    ? 'AI নিজে রোগ নির্ণয় করে না; প্রতিটি ফ্যাক্টর চিকিৎসকের সিদ্ধান্তে সহায়তার জন্য'
                    : 'AI does not diagnose autonomously; every factor assists the attending physician’s clinical judgement.'}
                </p>
              </section>

              {/* 7-Day Maternal Mood Strip */}
              {doctorView.mood_history?.length > 0 && (
                <section className="card-editorial rounded-2xl p-5">
                  <div className="mb-3 flex items-center gap-2">
                    <Heart className="h-4 w-4 text-terracotta" />
                    <h3 className="font-bn-heading text-sm font-bold text-ink-primary">
                      {isBn
                        ? '৭-দিনের মানসিক স্বাস্থ্য ও মুড ট্রেন্ড'
                        : '7-Day Maternal Mood & Well-being Strip'}
                    </h3>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {doctorView.mood_history.map((m) => (
                      <span
                        key={m.date}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                          m.score <= 2
                            ? 'border-crimson-alert/35 bg-crimson-alert/10 text-crimson-alert'
                            : 'border-teal-brand/25 bg-teal-brand/10 text-teal-brand'
                        }`}
                      >
                        <span className="clinical-num text-[10px] opacity-80">
                          {formatNum(m.date.slice(5), isBn)}
                        </span>
                        <span>{isBn ? m.label_bn : m.label_en}</span>
                      </span>
                    ))}
                  </div>
                </section>
              )}
            </div>

            {/* Right Column: Clinical RAG Citations + Physician HITL Actions */}
            <div className="space-y-5 lg:col-span-6">
              <section className="card-editorial rounded-2xl p-5">
                <div className="mb-3.5 flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-teal-brand" />
                  <h3 className="font-bn-heading text-base font-bold text-ink-primary">
                    {isBn
                      ? 'WHO / DGHS Clinical RAG এভিডেন্স'
                      : 'WHO / DGHS Clinical RAG Evidence'}
                  </h3>
                </div>

                <div className="space-y-3">
                  {doctorView.rag_citations.map((cit, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-teal-brand/20 bg-teal-brand/[0.04] p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-brand">
                          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                          {cit.guideline}
                        </span>
                        {cit.version && (
                          <span className="clinical-num rounded-md border border-teal-brand/25 bg-surface px-2 py-0.5 text-[10px] font-bold text-teal-brand">
                            {cit.version}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] font-semibold text-ink-muted">
                        {cit.section}
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-ink-primary">
                        {cit.excerpt}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Physician SBAR Clinical Handoff Summary */}
              <section className="card-maternal rounded-2xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <ClipboardList className="h-5 w-5 text-teal-brand" />
                    <div>
                      <h3 className="font-bn-heading text-base font-bold text-ink-primary">
                        {isBn ? 'SBAR ক্লিনিক্যাল হ্যান্ডঅফ' : 'SBAR Clinical Summary'}
                      </h3>
                      <p className="text-[11px] text-ink-muted">
                        {isBn
                          ? 'ডাক্তার ও ইমার্জেন্সি টিমের জন্য ৪-ধাপের স্ট্রাকচার্ড সারসংক্ষেপ'
                          : '4-part structured handoff generated from latest vitals & flags'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleGenerateSbar}
                    disabled={sbarLoading}
                    className="touch-target inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-teal-brand px-3.5 py-2 text-xs font-bold text-white transition-all hover:bg-teal-brand/95 active:scale-[0.98] disabled:opacity-65"
                  >
                    {sbarLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ClipboardList className="h-3.5 w-3.5" />
                    )}
                    <span>{isBn ? 'AI SBAR সারসংক্ষেপ' : 'AI SBAR Summary'}</span>
                  </button>
                </div>

                {sbarData && (
                  <div className="animate-fade-slide mt-4 space-y-2.5">
                    {[
                      {
                        key: 'S',
                        labelBn: 'পরিস্থিতি (Situation)',
                        labelEn: 'Situation',
                        val: isBn ? sbarData.situation_bn : sbarData.situation_en,
                      },
                      {
                        key: 'B',
                        labelBn: 'প্রেক্ষাপট (Background)',
                        labelEn: 'Background',
                        val: isBn ? sbarData.background_bn : sbarData.background_en,
                      },
                      {
                        key: 'A',
                        labelBn: 'মূল্যায়ন (Assessment)',
                        labelEn: 'Assessment',
                        val: isBn ? sbarData.assessment_bn : sbarData.assessment_en,
                      },
                      {
                        key: 'R',
                        labelBn: 'সুপারিশ (Recommendation)',
                        labelEn: 'Recommendation',
                        val: isBn ? sbarData.recommendation_bn : sbarData.recommendation_en,
                      },
                    ].map((row, idx) => (
                      <div
                        key={row.key}
                        style={{ animationDelay: `${idx * 65}ms` }}
                        className="animate-fade-slide rounded-xl border border-border-warm bg-alabaster p-3"
                      >
                        <div className="flex items-start gap-2.5">
                          <span className="clinical-num flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-teal-brand/12 text-xs font-bold text-teal-brand">
                            {row.key}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-bold text-ink-muted">
                              {isBn ? row.labelBn : row.labelEn}
                            </p>
                            <p className="font-bn-body mt-0.5 text-xs leading-relaxed text-ink-primary">
                              {row.val}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}

                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={handleCopySbar}
                        className={`touch-target inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                          sbarCopied
                            ? 'border-teal-brand bg-teal-brand/10 text-teal-brand'
                            : 'border-border-warm bg-surface text-ink-primary hover:border-teal-brand'
                        }`}
                      >
                        {sbarCopied ? (
                          <Check className="h-3.5 w-3.5 text-teal-brand" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {sbarCopied
                            ? isBn
                              ? 'ক্লিপবোর্ডে কপি হয়েছে'
                              : 'Copied to Clipboard'
                            : isBn
                              ? 'SBAR কপি করুন'
                              : 'Copy SBAR'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </section>

              {/* Human-in-the-Loop Physician Review Box */}
              <section className="card-editorial rounded-2xl p-5">
                <h3 className="font-bn-heading text-base font-bold text-ink-primary">
                  {isBn
                    ? 'চিকিৎসকের রিভিউ ও কেয়ার প্ল্যান অনুমোদন (HITL)'
                    : 'Physician Review & Care Plan Approval (HITL)'}
                </h3>
                <p className="font-bn-body mt-1 text-xs text-ink-muted">
                  {isBn
                    ? 'ক্লিনিক্যাল নোট লিখে কেয়ার প্ল্যান বা জরুরি হাসপাতাল রেফারেল অনুমোদন করুন।'
                    : 'Add clinical notes and sign off on the care plan or hospital referral.'}
                </p>

                <textarea
                  rows={3}
                  value={doctorNote}
                  onChange={(e) => setDoctorNote(e.target.value)}
                  placeholder={
                    isBn
                      ? 'ডাক্তারের সংক্ষিপ্ত নোট লিখুন (যেমন: ল্যাব পরীক্ষা ও ৭ দিন পর ফলো-আপ)...'
                      : 'Enter physician clinical notes...'
                  }
                  className="font-bn-body mt-3 w-full rounded-xl border border-border-warm bg-alabaster p-3 text-xs text-ink-primary placeholder:text-ink-muted focus:border-teal-brand focus:outline-none"
                />

                {approvalLog && (
                  <div className="mt-3 flex items-center gap-2 rounded-xl border border-teal-brand/30 bg-teal-brand/10 px-3.5 py-2.5 text-xs font-semibold text-teal-brand">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      {approvalLog.action === 'referral'
                        ? isBn
                          ? `হাসপাতাল রেফারেল অনুমোদিত হয়েছে (${toBnDigits(approvalLog.timestamp)})`
                          : `Hospital referral approved (${approvalLog.timestamp})`
                        : isBn
                          ? `কেয়ার প্ল্যান অনুমোদিত হয়েছে (${toBnDigits(approvalLog.timestamp)})`
                          : `Care plan approved (${approvalLog.timestamp})`}
                    </span>
                  </div>
                )}

                <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={submittingAction !== null}
                    onClick={() => handleDoctorAction('care_plan')}
                    className="touch-target flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-teal-brand px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-brand/95 disabled:opacity-65"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      {isBn ? 'কেয়ার প্ল্যান অনুমোদন করুন' : 'Approve Care Plan'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={submittingAction !== null}
                    onClick={() => handleDoctorAction('referral')}
                    className="touch-target flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-crimson-alert/40 bg-crimson-alert/5 px-4 py-2.5 text-xs font-bold text-crimson-alert hover:bg-crimson-alert/10 disabled:opacity-65"
                  >
                    <Send className="h-4 w-4" />
                    <span>
                      {isBn ? 'হাসপাতাল রেফারেল অনুমোদন' : 'Approve Hospital Referral'}
                    </span>
                  </button>
                </div>
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
