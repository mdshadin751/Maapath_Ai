import { Loader2, MapPin, PieChart, QrCode, TrendingUp } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatNum } from '../../utils/locale';

function RiskDistributionSvg({ distribution = [], isBn }) {
  const total = distribution.reduce((sum, item) => sum + item.count, 0) || 1;
  const size = 140;
  const stroke = 18;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  const colorMap = {
    GREEN: 'rgb(var(--mp-accent))',
    YELLOW: 'rgb(var(--mp-amber))',
    RED: 'rgb(var(--mp-crimson))',
  };

  let cumulativeOffset = 0;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgb(var(--mp-border))"
            strokeWidth={stroke}
          />
          {distribution.map((item) => {
            const segmentLength = (item.count / total) * circumference;
            const dashArray = `${segmentLength} ${circumference - segmentLength}`;
            const dashOffset = -cumulativeOffset;
            cumulativeOffset += segmentLength;

            return (
              <circle
                key={item.level}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={colorMap[item.level] || 'rgb(var(--mp-accent))'}
                strokeWidth={stroke}
                strokeDasharray={dashArray}
                strokeDashoffset={dashOffset}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="clinical-num text-lg font-bold text-ink-primary">{formatNum(total, isBn)}</span>
          <span className="text-[10px] font-semibold text-ink-muted">
            {isBn ? 'জন মা' : 'Mothers'}
          </span>
        </div>
      </div>

      <div className="w-full space-y-2.5">
        {distribution.map((item) => (
          <div
            key={item.level}
            className="flex items-center justify-between rounded-xl border border-border-warm bg-alabaster px-3.5 py-2.5 text-xs"
          >
            <span className="flex items-center gap-2 font-semibold text-ink-primary">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: colorMap[item.level] || 'rgb(var(--mp-accent))' }}
              />
              {isBn ? item.label_bn : item.label_en}
            </span>
            <span className="clinical-num font-bold text-ink-primary">
              {formatNum(item.count, isBn)} ({formatNum(item.pct, isBn)}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function PilotAnalyticsTab({ analytics, loading }) {
  const { language } = useApp();
  const isBn = language === 'bn';

  if (loading || !analytics) {
    return (
      <div className="card-editorial flex items-center justify-center gap-2 rounded-2xl p-10 text-sm text-ink-muted">
        <Loader2 className="h-5 w-5 animate-spin text-teal-brand" />
        <span>{isBn ? 'সাভার পাইলট অ্যানালিটিক্স লোড হচ্ছে...' : 'Loading pilot analytics...'}</span>
      </div>
    );
  }

  const {
    summary,
    risk_distribution: riskDist = [],
    union_coverage: unionCov = [],
    recent_referrals: referrals = [],
  } = analytics;

  return (
    <div className="space-y-5">
      {/* 1-Upazila Pilot Banner */}
      <div className="card-editorial flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-brand/10 text-teal-brand">
            <MapPin className="h-5 w-5" />
          </span>
          <div>
            <p className="text-xs font-medium text-ink-muted">
              {isBn ? '১-উপজেলা ফিল্ড পাইলট মডেল' : '1-Upazila Field Pilot Model'}
            </p>
            <h2 className="font-bn-heading text-base font-bold text-ink-primary">
              {isBn ? analytics.pilot_upazila_bn : analytics.pilot_upazila}
            </h2>
          </div>
        </div>

        <span className="rounded-full border border-teal-brand/25 bg-teal-brand/10 px-3 py-1 text-xs font-semibold text-teal-brand">
          {isBn ? 'লাইভ পাইলট · Q4 2026' : 'Live Pilot · Q4 2026'}
        </span>
      </div>

      {/* 4 Impact KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card-editorial rounded-2xl p-4">
          <p className="text-xs font-medium text-ink-muted">
            {isBn ? 'পাইলটে নিবন্ধিত মা' : 'Mothers in Pilot'}
          </p>
          <p className="clinical-num mt-1 text-2xl font-bold text-ink-primary">
            {formatNum(summary.total_registered_mothers, isBn)}+
          </p>
        </div>

        <div className="card-editorial rounded-2xl border-teal-brand/30 p-4">
          <p className="text-xs font-medium text-ink-muted">
            {isBn ? '৪+ ANC চেকআপ সম্পন্ন' : '4+ ANC Visits Completed'}
          </p>
          <p className="clinical-num mt-1 text-2xl font-bold text-teal-brand">
            {formatNum(summary.anc_4plus_coverage_pct, isBn)}%
          </p>
          <p className="mt-1 text-[11px] font-semibold text-teal-brand">
            {isBn
              ? `MICS ২০২৫ গড় ${formatNum(summary.mics_2025_avg_pct, true)}%-এর চেয়ে +${formatNum(
                  summary.anc_4plus_coverage_pct - summary.mics_2025_avg_pct,
                  true
                )}% বেশি`
              : `+${
                  summary.anc_4plus_coverage_pct - summary.mics_2025_avg_pct
                }% vs BD MICS 2025 (${summary.mics_2025_avg_pct}%)`}
          </p>
        </div>

        <div className="card-editorial rounded-2xl p-4">
          <p className="text-xs font-medium text-ink-muted">
            {isBn ? 'সময়মতো জরুরি রেফারেল' : 'Timely Emergency Referrals'}
          </p>
          <p className="clinical-num mt-1 text-2xl font-bold text-ink-primary">
            {formatNum(summary.timely_referral_pct, isBn)}%
          </p>
        </div>

        <div className="card-editorial rounded-2xl p-4">
          <p className="text-xs font-medium text-ink-muted">
            {isBn ? 'স্বামী/অভিভাবক সংযুক্তি' : 'Caregiver Loop Linked'}
          </p>
          <p className="clinical-num mt-1 text-2xl font-bold text-terracotta">
            {formatNum(summary.caregiver_link_pct, isBn)}%
          </p>
        </div>
      </div>

      {/* 2 Clean Visualizations: Risk Distribution SVG + Union ANC Coverage */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="card-editorial rounded-2xl p-5 lg:col-span-6">
          <div className="mb-4 flex items-center gap-2">
            <PieChart className="h-5 w-5 text-teal-brand" />
            <h3 className="font-bn-heading text-base font-bold text-ink-primary">
              {isBn ? 'ঝুঁকি বিভাজন (Risk Distribution)' : 'Maternal Risk Distribution'}
            </h3>
          </div>

          <RiskDistributionSvg distribution={riskDist} isBn={isBn} />
        </section>

        <section className="card-editorial rounded-2xl p-5 lg:col-span-6">
          <div className="mb-4 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-teal-brand" />
            <h3 className="font-bn-heading text-base font-bold text-ink-primary">
              {isBn ? 'ইউনিয়নভিত্তিক ANC কভারেজ' : 'Union-Wise ANC Coverage'}
            </h3>
          </div>

          <div className="space-y-3.5">
            {unionCov.map((u) => (
              <div key={u.union_en} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-ink-primary">
                    {isBn ? u.union_bn : u.union_en}
                  </span>
                  <span className="clinical-num font-bold text-teal-brand">
                    {formatNum(u.coverage_pct, isBn)}%
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full border border-border-warm bg-alabaster">
                  <div
                    className="h-full rounded-full bg-teal-brand"
                    style={{ width: `${u.coverage_pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Live Digital Referral Tracker Table */}
      <section className="card-editorial rounded-2xl p-5">
        <div className="mb-4 flex items-center gap-2">
          <QrCode className="h-5 w-5 text-teal-brand" />
          <h3 className="font-bn-heading text-base font-bold text-ink-primary">
            {isBn
              ? 'লাইভ ডিজিটাল রেফারেল ট্র্যাকার (/chw থেকে সিঙ্কড)'
              : 'Live Digital Referral Tracker (Synced from /chw)'}
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border-warm text-ink-muted">
                <th className="py-2 pr-3 font-semibold">{isBn ? 'রেফারেল ID' : 'Referral ID'}</th>
                <th className="py-2 pr-3 font-semibold">{isBn ? 'মায়ের নাম' : 'Mother'}</th>
                <th className="py-2 pr-3 font-semibold">{isBn ? 'গন্তব্য হাসপাতাল' : 'Destination'}</th>
                <th className="py-2 pr-3 font-semibold">{isBn ? 'জরুরিতা' : 'Urgency'}</th>
                <th className="py-2 font-semibold">{isBn ? 'অবস্থা' : 'Status'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-warm">
              {referrals.map((ref) => (
                <tr key={ref.referral_id}>
                  <td className="clinical-num py-2.5 pr-3 font-bold text-ink-primary">
                    {ref.referral_id}
                  </td>
                  <td className="py-2.5 pr-3 font-medium text-ink-primary">
                    {isBn ? ref.mother_name_bn : ref.mother_name_en}
                  </td>
                  <td className="py-2.5 pr-3 text-ink-muted">{ref.destination_facility}</td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`clinical-num rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        ref.urgency === 'IMMEDIATE'
                          ? 'bg-crimson-alert text-white'
                          : 'bg-terracotta/20 text-ink-primary'
                      }`}
                    >
                      {ref.urgency}
                    </span>
                  </td>
                  <td className="py-2.5 font-semibold text-teal-brand">
                    {isBn ? ref.status_bn : ref.status_en}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
