import { useEffect, useState } from 'react';
import {
  Car,
  CheckCircle2,
  Droplet,
  PhoneCall,
  Printer,
  QrCode,
  Save,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import QrMatrixSvg from '../common/QrMatrixSvg';
import {
  getBirthPreparedness,
  saveBirthPreparedness,
} from '../../services/api';
import { formatNum } from '../../utils/locale';

export default function SmartHealthCardModal({ isOpen, onClose }) {
  const { language, motherDashboard } = useApp();
  const isBn = language === 'bn';
  const motherId = motherDashboard?.mother?.id || 'MP-BD-2026-0412';

  const [prep, setPrep] = useState(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setPrep(getBirthPreparedness(motherId));
    setSavedNotice(false);
  }, [isOpen, motherId]);

  if (!isOpen || !prep) return null;

  const motherName = isBn
    ? motherDashboard?.mother?.name_bn || 'সামিয়া আক্তার'
    : motherDashboard?.mother?.name_en || 'Samia Akter';
  const weeks = motherDashboard?.pregnancy?.gestational_weeks || 24;
  const eddLabel = isBn
    ? motherDashboard?.pregnancy?.edd_label_bn || '১০ মার্চ ২০২৭'
    : motherDashboard?.pregnancy?.edd_label_en || '10 March 2027';
  const bloodGroup = motherDashboard?.mother?.blood_group || 'B+';
  const bpText = motherDashboard?.latest_vitals?.bp || (isBn ? 'এখনো মাপা হয়নি' : 'Not recorded');
  const caregiverName = motherDashboard?.caregiver?.name_bn || 'রাফি আহমেদ';
  const caregiverPhone = motherDashboard?.caregiver?.phone || '01712-XXXXXX';

  const qrPayload = `MAAPATH|CARD|${motherId}|W${weeks}|BG:${bloodGroup}`;

  const handleSavePrep = (e) => {
    e.preventDefault();
    saveBirthPreparedness(motherId, prep);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  const updateDonor = (idx, field, val) => {
    setPrep((prev) => {
      const nextDonors = [...(prev.donors || [])];
      nextDonors[idx] = { ...nextDonors[idx], [field]: val };
      return { ...prev, donors: nextDonors };
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/65 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="smart-card-title"
      onClick={onClose}
    >
      <div
        className="animate-sheet-in bento-card flex max-h-[92vh] w-full max-w-2xl flex-col rounded-t-[30px] sm:rounded-[30px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-rose-coral/12 bg-canvas-sub px-5 py-4 rounded-t-[30px]">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blush-tint text-accent-text">
              <QrCode className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-bold text-accent-text">
                {isBn ? 'ডিজিটাল স্বাস্থ্য কার্ড ও প্রসব প্রস্তুতি ভল্ট' : 'Smart Health Card & Birth Readiness'}
              </p>
              <h2
                id="smart-card-title"
                className="font-bn-heading text-lg font-bold text-ink-primary"
              >
                {motherName} ({motherId})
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
          {/* Portable QR Health Card */}
          <section className="bento-blush rounded-3xl p-4 sm:p-5">
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
              <div className="flex flex-col items-center">
                <QrMatrixSvg payload={qrPayload} className="h-28 w-28" />
                <span className="clinical-num mt-1.5 text-[10px] font-bold text-ink-muted">
                  {motherId}
                </span>
              </div>

              <div className="min-w-0 flex-1 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bn-heading text-base font-bold text-ink-primary">
                    {motherName}
                  </p>
                  <span className="clinical-num rounded-full bg-crimson-alert/10 px-2.5 py-0.5 text-xs font-bold text-crimson-alert">
                    {isBn ? `রক্ত: ${bloodGroup}` : `Blood: ${bloodGroup}`}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl border border-border-warm bg-surface p-2.5">
                    <p className="text-[10px] text-ink-muted">{isBn ? 'সপ্তাহ ও EDD' : 'Weeks & EDD'}</p>
                    <p className="clinical-num font-bold text-ink-primary">
                      {formatNum(weeks, isBn)} {isBn ? 'সপ্তাহ' : 'wks'} · {eddLabel}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border-warm bg-surface p-2.5">
                    <p className="text-[10px] text-ink-muted">{isBn ? 'সর্বশেষ BP' : 'Last BP'}</p>
                    <p className="clinical-num font-bold text-ink-primary">{formatNum(bpText, isBn)}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-warm bg-surface px-3 py-2">
                  <span className="text-ink-muted">
                    {isBn ? 'জরুরি অভিভাবক: ' : 'Emergency Guardian: '}
                    <strong className="text-ink-primary">{caregiverName}</strong>
                  </span>
                  <a
                    href={`tel:${caregiverPhone}`}
                    className="clinical-num font-bold text-teal-brand hover:underline"
                  >
                    {formatNum(caregiverPhone, isBn)}
                  </a>
                </div>
              </div>
            </div>

            <div className="mt-3 flex justify-end border-t border-border-warm pt-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border-warm bg-surface px-3.5 py-2 text-xs font-bold text-ink-primary hover:border-teal-brand"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>{isBn ? 'কার্ড প্রিন্ট / সেভ করুন' : 'Print / Save Card'}</span>
              </button>
            </div>
          </section>

          {/* Editable Transport Driver & 2 Blood Donors Vault */}
          <form onSubmit={handleSavePrep} className="space-y-4">
            {/* Local Transport / Driver */}
            <div className="rounded-2xl border border-border-warm bg-surface p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Car className="h-4 w-4 text-teal-brand" />
                  <h3 className="font-bn-heading text-sm font-bold text-ink-primary">
                    {isBn
                      ? 'এলাকার পরিচিত গাড়ি / অ্যাম্বুলেন্স ড্রাইভার'
                      : 'Saved Local Transport / Driver'}
                  </h3>
                </div>
                {prep.driver_phone && (
                  <a
                    href={`tel:${prep.driver_phone}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-teal-brand/10 px-2.5 py-1 text-[11px] font-bold text-teal-brand"
                  >
                    <PhoneCall className="h-3 w-3" />
                    {isBn ? 'কল টেস্ট' : 'Call'}
                  </a>
                )}
              </div>

              <div className="grid gap-2.5 sm:grid-cols-3">
                <input
                  type="text"
                  value={prep.driver_name}
                  onChange={(e) => setPrep({ ...prep, driver_name: e.target.value })}
                  placeholder={isBn ? 'ড্রাইভারের নাম (যেমন: সাজ্জাদ ভাই)' : 'Driver Name'}
                  className="h-10 rounded-xl border border-border-warm bg-alabaster px-3 text-xs focus:border-teal-brand focus:outline-none"
                />
                <input
                  type="text"
                  value={prep.vehicle_type_bn}
                  onChange={(e) => setPrep({ ...prep, vehicle_type_bn: e.target.value })}
                  placeholder={isBn ? 'গাড়ির ধরন (সিএনজি / অ্যাম্বুলেন্স)' : 'Vehicle Type'}
                  className="h-10 rounded-xl border border-border-warm bg-alabaster px-3 text-xs focus:border-teal-brand focus:outline-none"
                />
                <input
                  type="tel"
                  value={prep.driver_phone}
                  onChange={(e) => setPrep({ ...prep, driver_phone: e.target.value })}
                  placeholder="017XX-XXXXXX"
                  className="clinical-num h-10 rounded-xl border border-border-warm bg-alabaster px-3 text-xs focus:border-teal-brand focus:outline-none"
                />
              </div>
            </div>

            {/* 2 Standby Blood Donors */}
            <div className="rounded-2xl border border-border-warm bg-surface p-4">
              <div className="mb-3 flex items-center gap-2">
                <Droplet className="h-4 w-4 text-crimson-alert" />
                <h3 className="font-bn-heading text-sm font-bold text-ink-primary">
                  {isBn ? 'প্রস্তুত ২ জন রক্তদাতার তথ্য' : '2 Standby Blood Donors'}
                </h3>
              </div>

              <div className="space-y-2.5">
                {[0, 1].map((idx) => {
                  const donor = prep.donors?.[idx] || { name: '', blood_group: 'B+', phone: '' };
                  return (
                    <div key={idx} className="grid gap-2 sm:grid-cols-12">
                      <input
                        type="text"
                        value={donor.name}
                        onChange={(e) => updateDonor(idx, 'name', e.target.value)}
                        placeholder={isBn ? `রক্তদাতা ${idx + 1}-এর নাম` : `Donor ${idx + 1} Name`}
                        className="h-10 rounded-xl border border-border-warm bg-alabaster px-3 text-xs sm:col-span-5 focus:border-teal-brand focus:outline-none"
                      />
                      <select
                        value={donor.blood_group}
                        onChange={(e) => updateDonor(idx, 'blood_group', e.target.value)}
                        className="clinical-num h-10 rounded-xl border border-border-warm bg-alabaster px-2 text-xs font-bold sm:col-span-3 focus:border-teal-brand focus:outline-none"
                      >
                        {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                          <option key={bg} value={bg}>
                            {bg}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-1.5 sm:col-span-4">
                        <input
                          type="tel"
                          value={donor.phone}
                          onChange={(e) => updateDonor(idx, 'phone', e.target.value)}
                          placeholder="017XX-XXXXXX"
                          className="clinical-num h-10 min-w-0 flex-1 rounded-xl border border-border-warm bg-alabaster px-3 text-xs focus:border-teal-brand focus:outline-none"
                        />
                        {donor.phone && (
                          <a
                            href={`tel:${donor.phone}`}
                            aria-label="Call donor"
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-crimson-alert/10 text-crimson-alert"
                          >
                            <PhoneCall className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {savedNotice && (
              <div className="animate-fade-slide flex items-center gap-2 rounded-xl border border-teal-brand/30 bg-teal-brand/10 px-3.5 py-2.5 text-xs font-semibold text-teal-brand">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  {isBn
                    ? 'সংরক্ষিত হয়েছে · জরুরি SOS ও অ্যাম্বুলেন্স মেনুতে এখন এই নম্বরগুলো দেখাবে'
                    : 'Saved · Driver and blood donors are now linked to your SOS menu'}
                </span>
              </div>
            )}

            <button
              type="submit"
              className="touch-target flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-brand px-4 text-sm font-bold text-white hover:bg-teal-brand/95"
            >
              <Save className="h-4 w-4" />
              <span>{isBn ? 'প্রস্তুতি তথ্য সেভ করুন' : 'Save Readiness Info'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
