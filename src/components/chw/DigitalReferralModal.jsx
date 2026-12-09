import { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Loader2,
  Printer,
  QrCode,
  Send,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DANGER_SIGNS } from '../../constants/clinicalRules';
import { createReferral } from '../../services/api';
import QrMatrixSvg from '../common/QrMatrixSvg';
import { toBnDigits } from '../../utils/locale';

const FACILITIES = [
  {
    id: 'savar_uhc',
    name_bn: 'সাভার উপজেলা স্বাস্থ্য কমপ্লেক্স (UHC)',
    name_en: 'Savar Upazila Health Complex (UHC)',
    distance_bn: '২.৪ কিমি',
    distance_en: '2.4 km',
    emergency_phone: '02-7744112',
  },
  {
    id: 'enam_medical',
    name_bn: 'এনাম মেডিকেল কলেজ হাসপাতাল',
    name_en: 'Enam Medical College Hospital',
    distance_bn: '৩.৮ কিমি',
    distance_en: '3.8 km',
    emergency_phone: '01716-358146',
  },
];

const REFERRAL_REASONS = [
  {
    id: 'preeclampsia',
    label_bn: 'উচ্চ রক্তচাপ ও মাথাব্যথা / প্রি-একলাম্পসিয়া সন্দেহ',
    label_en: 'High BP & headache / Suspected Pre-eclampsia',
    urgency: 'IMMEDIATE',
  },
  {
    id: 'anaemia',
    label_bn: 'রক্তস্বল্পতা (কম হিমোগ্লোবিন) ফলোআপ',
    label_en: 'Anaemia (Low Hemoglobin) Follow-up',
    urgency: 'URGENT',
  },
  {
    id: 'fetal_movement',
    label_bn: 'বাচ্চার নড়াচড়া কম — জরুরি পর্যবেক্ষণ',
    label_en: 'Reduced fetal movement — Urgent evaluation',
    urgency: 'IMMEDIATE',
  },
  {
    id: 'routine_anc',
    label_bn: 'নিয়মিত গর্ভকালীন চেকআপ ও আল্ট্রাসাউন্ড',
    label_en: 'Routine ANC Checkup & Ultrasound',
    urgency: 'URGENT',
  },
];

export default function DigitalReferralModal({ isOpen, onClose, patient }) {
  const { language, setLatestReferral } = useApp();
  const isBn = language === 'bn';

  const [facilityId, setFacilityId] = useState('savar_uhc');
  const [reasonId, setReasonId] = useState('preeclampsia');
  const [generating, setGenerating] = useState(false);
  const [referralSlip, setReferralSlip] = useState(null);
  const [smsSent, setSmsSent] = useState(false);

  useEffect(() => {
    if (!isOpen || !patient) return;
    setReferralSlip(null);
    setSmsSent(false);
    setFacilityId('savar_uhc');
    if (patient.triage_level === 'RED') {
      setReasonId(
        patient.danger_signs?.includes('reduced_fetal_movement')
          ? 'fetal_movement'
          : 'preeclampsia'
      );
    } else if (patient.triage_level === 'YELLOW') {
      setReasonId('anaemia');
    } else {
      setReasonId('routine_anc');
    }
  }, [isOpen, patient]);

  useEffect(() => {
    if (!isOpen) return;
    const onEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, onClose]);

  if (!isOpen || !patient) return null;

  const selectedFacility = FACILITIES.find((f) => f.id === facilityId) || FACILITIES[0];
  const selectedReason = REFERRAL_REASONS.find((r) => r.id === reasonId) || REFERRAL_REASONS[0];

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const result = await createReferral({
        motherId: patient.id,
        destinationFacility: isBn ? selectedFacility.name_bn : selectedFacility.name_en,
        urgency: patient.triage_level === 'RED' ? 'IMMEDIATE' : selectedReason.urgency,
        reasonCodes: [selectedReason.id, ...(patient.danger_signs || [])],
        reasonLabel: isBn ? selectedReason.label_bn : selectedReason.label_en,
      });
      setReferralSlip(result);
      setLatestReferral(result);
    } finally {
      setGenerating(false);
    }
  };

  const resolveSignLabel = (signId) => {
    const sign = DANGER_SIGNS.find((s) => s.id === signId);
    if (!sign) return signId;
    return isBn ? sign.title_bn : sign.title_en;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink-primary/45 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="digital-referral-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-xl flex-col rounded-t-3xl border border-border-warm bg-surface shadow-hairline sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border-warm px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-brand/10 text-teal-brand">
              <QrCode className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-semibold text-teal-brand">
                {isBn ? 'হাসপাতাল ডিজিটাল রেফারেল' : 'Digital Hospital Referral'}
              </p>
              <h2
                id="digital-referral-title"
                className="font-bn-heading text-lg font-bold text-ink-primary"
              >
                {isBn ? patient.name_bn : patient.name_en} ({patient.id})
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isBn ? 'বন্ধ করুন' : 'Close'}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border-warm bg-alabaster text-ink-muted hover:border-ink-primary hover:text-ink-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {!referralSlip ? (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-ink-primary">
                  {isBn ? 'নিকটস্থ গন্তব্য হাসপাতাল নির্বাচন করুন' : 'Select Destination Hospital'}
                </label>
                <div className="space-y-2">
                  {FACILITIES.map((fac) => {
                    const selected = facilityId === fac.id;
                    return (
                      <button
                        key={fac.id}
                        type="button"
                        onClick={() => setFacilityId(fac.id)}
                        className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-left transition-colors ${
                          selected
                            ? 'border-teal-brand bg-teal-brand/[0.06]'
                            : 'border-border-warm bg-alabaster hover:border-teal-brand/50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <Building2
                            className={`h-4 w-4 shrink-0 ${
                              selected ? 'text-teal-brand' : 'text-ink-muted'
                            }`}
                          />
                          <div>
                            <p className="font-bn-heading text-sm font-bold text-ink-primary">
                              {isBn ? fac.name_bn : fac.name_en}
                            </p>
                            <p className="clinical-num text-xs text-ink-muted">
                              {isBn
                                ? `দূরত্ব: ${fac.distance_bn} · জরুরি: ${toBnDigits(fac.emergency_phone)}`
                                : `Distance: ${fac.distance_en} · Emergency: ${fac.emergency_phone}`}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`h-4 w-4 rounded-full border-2 ${
                            selected
                              ? 'border-teal-brand bg-teal-brand'
                              : 'border-border-warm bg-surface'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-ink-primary">
                  {isBn ? 'রেফারেলের কারণ' : 'Reason for Referral'}
                </label>
                <select
                  value={reasonId}
                  onChange={(e) => setReasonId(e.target.value)}
                  className="h-11 w-full rounded-xl border border-border-warm bg-alabaster px-3 text-sm text-ink-primary focus:border-teal-brand focus:outline-none"
                >
                  {REFERRAL_REASONS.map((reason) => (
                    <option key={reason.id} value={reason.id}>
                      {isBn ? reason.label_bn : reason.label_en}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                disabled={generating}
                onClick={handleGenerate}
                className="touch-target flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-teal-brand px-4 py-3 text-sm font-bold text-white hover:bg-teal-brand/95 disabled:opacity-65"
              >
                {generating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <QrCode className="h-4 w-4" />
                )}
                <span>
                  {generating
                    ? isBn
                      ? 'রেফারেল স্লিপ তৈরি হচ্ছে...'
                      : 'Generating Referral Pass...'
                    : isBn
                      ? 'ডিজিটাল রেফারেল তৈরি করুন'
                      : 'Generate Digital Referral'}
                </span>
              </button>
            </>
          ) : (
            <div className="space-y-4">
              {/* Official Hospital Referral Pass Card */}
              <div className="rounded-2xl border-2 border-teal-brand/35 bg-alabaster p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-warm pb-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-teal-brand">
                      MaaPath Digital Referral Pass
                    </p>
                    <p className="clinical-num text-sm font-bold text-ink-primary">
                      {referralSlip.referral_id}
                    </p>
                  </div>

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      referralSlip.urgency === 'IMMEDIATE'
                        ? 'bg-crimson-alert text-white'
                        : 'bg-terracotta text-white'
                    }`}
                  >
                    {referralSlip.urgency === 'IMMEDIATE'
                      ? isBn
                        ? 'জরুরি রেফারেল'
                        : 'Urgent Referral'
                      : isBn
                        ? 'নিয়মিত চেকআপ'
                        : 'Scheduled Follow-up'}
                  </span>
                </div>

                {/* QR + Patient Core Summary */}
                <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
                  <div className="flex flex-col items-center">
                    <QrMatrixSvg payload={referralSlip.qr_payload} className="h-32 w-32" />
                    <p className="mt-1.5 max-w-[160px] text-center text-[10px] font-medium text-ink-muted">
                      {isBn
                        ? 'হাসপাতালের রিসেপশন বা ডাক্তার এই QR স্ক্যান করে মায়ের সম্পূর্ণ হিস্ট্রি দেখবেন'
                        : 'Hospital reception or physician scans this QR to view full patient history'}
                    </p>
                  </div>

                  <div className="min-w-0 flex-1 space-y-2 text-xs">
                    <div className="rounded-xl border border-border-warm bg-surface p-3">
                      <p className="font-bn-heading text-sm font-bold text-ink-primary">
                        {isBn ? patient.name_bn : patient.name_en}
                      </p>
                      <p className="clinical-num mt-0.5 text-ink-muted">
                        ID: {patient.id} · {patient.gestational_weeks}
                        {isBn ? ' সপ্তাহ' : 'w'} ·{' '}
                        {isBn ? 'রক্তের গ্রুপ: ' : 'Blood: '}
                        <span className="font-bold text-ink-primary">
                          {patient.blood_group || 'B+'}
                        </span>
                      </p>
                      <p className="clinical-num mt-1 font-semibold text-ink-primary">
                        BP: {isBn ? toBnDigits(patient.bp) : patient.bp} mmHg · Hb:{' '}
                        {isBn ? toBnDigits(patient.hemoglobin_g_dl) : patient.hemoglobin_g_dl} g/dL
                      </p>
                    </div>

                    {patient.danger_signs?.length > 0 && (
                      <div className="rounded-xl border border-crimson-alert/35 bg-crimson-alert/5 p-2.5">
                        <p className="text-[11px] font-bold text-crimson-alert">
                          {isBn ? 'শনাক্তকৃত বিপদচিহ্ন:' : 'Detected Danger Signs:'}
                        </p>
                        <p className="mt-0.5 font-semibold text-ink-primary">
                          {patient.danger_signs.map(resolveSignLabel).join(', ')}
                        </p>
                      </div>
                    )}

                    <div className="rounded-xl border border-border-warm bg-surface p-3">
                      <p className="text-[11px] font-medium text-ink-muted">
                        {isBn ? 'গন্তব্য হাসপাতাল ও জরুরি নম্বর' : 'Destination Facility & Contact'}
                      </p>
                      <p className="font-bn-heading mt-0.5 font-bold text-ink-primary">
                        {isBn ? selectedFacility.name_bn : selectedFacility.name_en}
                      </p>
                      <p className="clinical-num text-ink-muted">
                        {isBn ? toBnDigits(selectedFacility.emergency_phone) : selectedFacility.emergency_phone} ·{' '}
                        {isBn ? 'স্বামী/অভিভাবক: ' : 'Guardian: '}
                        {patient.husband_name_bn} (
                        {isBn
                          ? toBnDigits(patient.husband_phone || patient.phone)
                          : patient.husband_phone || patient.phone}
                        )
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {smsSent && (
                <div className="flex items-center gap-2 rounded-xl border border-teal-brand/30 bg-teal-brand/10 px-3.5 py-2.5 text-xs font-semibold text-teal-brand">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    {isBn
                      ? `স্বামী (${patient.husband_name_bn}) ও ${selectedFacility.name_bn}-এর জরুরি ডেস্কে ডিজিটাল রেফারেল লিংক পাঠানো হয়েছে।`
                      : `Referral pass link sent via SMS to guardian (${patient.husband_name_en || patient.husband_name_bn}) and hospital emergency desk.`}
                  </span>
                </div>
              )}

              {/* Actions */}
              <div className="grid gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setSmsSent(true)}
                  className="touch-target flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-teal-brand px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-brand/95"
                >
                  <Send className="h-4 w-4" />
                  <span>
                    {isBn ? 'স্বামী ও হাসপাতালে SMS পাঠান' : 'Send SMS to Family & Hospital'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="touch-target flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-border-warm bg-surface px-4 py-2.5 text-xs font-bold text-ink-primary hover:border-teal-brand"
                >
                  <Printer className="h-4 w-4" />
                  <span>{isBn ? 'স্লিপ প্রিন্ট / সেভ করুন' : 'Print / Save Slip'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
