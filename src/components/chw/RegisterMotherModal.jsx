import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Loader2,
  UserPlus,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DANGER_SIGNS } from '../../constants/clinicalRules';
import { computeTriageLevel, syncChwPatients } from '../../services/api';
import { toBnDigits } from '../../utils/locale';

function calculatePregnancyFromLmp(lmpDateStr) {
  if (!lmpDateStr) return null;
  const lmp = new Date(lmpDateStr);
  if (Number.isNaN(lmp.getTime())) return null;

  const today = new Date();
  const diffMs = today.getTime() - lmp.getTime();
  const rawWeeks = Math.floor(diffMs / (1000 * 60 * 60 * 24 * 7));
  const weeks = Math.max(1, Math.min(42, rawWeeks));

  // Standard Naegele's rule: LMP + 280 days
  const edd = new Date(lmp.getTime() + 280 * 24 * 60 * 60 * 1000);
  const eddIso = edd.toISOString().slice(0, 10);

  return { weeks, eddIso };
}

function getDefaultLmpDate() {
  const d = new Date();
  d.setDate(d.getDate() - 20 * 7);
  return d.toISOString().slice(0, 10);
}

export default function RegisterMotherModal({ isOpen, onClose, onRegistered }) {
  const { language, isOfflineMode, addOfflinePatient } = useApp();
  const isBn = language === 'bn';

  const [form, setForm] = useState({
    name_bn: '',
    age: '24',
    phone: '',
    upazila_bn: 'সাভার (ব্যাংক টাউন)',
    husband_name_bn: '',
    husband_phone: '',
    lmp_date: getDefaultLmpDate(),
    blood_group: 'B+',
    systolic_bp: '120',
    diastolic_bp: '80',
    hemoglobin_g_dl: '11.0',
    danger_signs: [],
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  const lmpCalc = useMemo(() => calculatePregnancyFromLmp(form.lmp_date), [form.lmp_date]);

  const liveTriage = useMemo(
    () =>
      computeTriageLevel({
        systolic_bp: form.systolic_bp,
        diastolic_bp: form.diastolic_bp,
        hemoglobin_g_dl: form.hemoglobin_g_dl,
        danger_signs: form.danger_signs,
      }),
    [form.systolic_bp, form.diastolic_bp, form.hemoglobin_g_dl, form.danger_signs]
  );

  if (!isOpen) return null;

  const toggleDangerSign = (signId) => {
    setForm((prev) => ({
      ...prev,
      danger_signs: prev.danger_signs.includes(signId)
        ? prev.danger_signs.filter((id) => id !== signId)
        : [...prev.danger_signs, signId],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name_bn.trim() || !form.phone.trim()) {
      setErrorMsg(
        isBn
          ? 'অনুগ্রহ করে মায়ের নাম ও মোবাইল নম্বর দিন।'
          : 'Please enter the mother’s name and phone number.'
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    const payload = {
      name_bn: form.name_bn.trim(),
      name_en: form.name_bn.trim(),
      age: Number(form.age) || 24,
      phone: form.phone.trim(),
      upazila_bn: form.upazila_bn.trim() || 'সাভার',
      upazila_en: form.upazila_bn.trim() || 'Savar',
      husband_name_bn: form.husband_name_bn.trim() || 'অভিভাবক',
      husband_name_en: form.husband_name_bn.trim() || 'Guardian',
      husband_phone: form.husband_phone.trim() || form.phone.trim(),
      gestational_weeks: lmpCalc?.weeks || 20,
      edd_date: lmpCalc?.eddIso || null,
      blood_group: form.blood_group,
      systolic_bp: Number(form.systolic_bp) || 120,
      diastolic_bp: Number(form.diastolic_bp) || 80,
      hemoglobin_g_dl: Number(form.hemoglobin_g_dl) || 11.0,
      danger_signs: form.danger_signs,
    };

    try {
      if (isOfflineMode) {
        addOfflinePatient(payload);
        onRegistered({ mode: 'offline', triage: liveTriage, name: payload.name_bn });
      } else {
        await syncChwPatients([payload]);
        onRegistered({ mode: 'online', triage: liveTriage, name: payload.name_bn });
      }
      setForm({
        name_bn: '',
        age: '24',
        phone: '',
        upazila_bn: 'সাভার (ব্যাংক টাউন)',
        husband_name_bn: '',
        husband_phone: '',
        lmp_date: getDefaultLmpDate(),
        blood_group: 'B+',
        systolic_bp: '120',
        diastolic_bp: '80',
        hemoglobin_g_dl: '11.0',
        danger_signs: [],
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink-primary/45 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="register-mother-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-t-3xl border border-border-warm bg-surface shadow-hairline sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border-warm px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-brand/10 text-teal-brand">
              <UserPlus className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-semibold text-teal-brand">
                {isBn ? '৬০-সেকেন্ড ফিল্ড নিবন্ধন' : '60-Second Field Registration'}
              </p>
              <h2
                id="register-mother-title"
                className="font-bn-heading text-lg font-bold text-ink-primary"
              >
                {isBn ? 'নতুন মা নিবন্ধন করুন' : 'Register a New Mother'}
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {isOfflineMode && (
            <div className="flex items-center gap-2.5 rounded-xl border border-terracotta/40 bg-terracotta/10 px-3.5 py-2.5 text-xs font-semibold text-ink-primary">
              <WifiOff className="h-4 w-4 shrink-0 text-terracotta" />
              <span>
                {isBn
                  ? 'অফলাইন মোড চালু আছে — সাবমিট করলে তথ্যটি ফোনে সেভ থাকবে।'
                  : 'Offline mode active — registration will save locally to device queue.'}
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-crimson-alert/40 bg-crimson-alert/5 px-3.5 py-2.5 text-xs font-semibold text-crimson-alert">
              {errorMsg}
            </div>
          )}

          {/* Section 1: Mother Info */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-primary">
                {isBn ? 'মায়ের পূর্ণ নাম *' : 'Mother’s Full Name *'}
              </label>
              <input
                type="text"
                required
                value={form.name_bn}
                onChange={(e) => setForm({ ...form, name_bn: e.target.value })}
                placeholder={isBn ? 'যেমন: তানিয়া বেগম' : 'e.g., Tania Begum'}
                className="h-11 w-full rounded-xl border border-border-warm bg-alabaster px-3 text-sm focus:border-teal-brand focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-primary">
                  {isBn ? 'বয়স (বছর)' : 'Age (yrs)'}
                </label>
                <input
                  type="number"
                  min="15"
                  max="50"
                  value={form.age}
                  onChange={(e) => setForm({ ...form, age: e.target.value })}
                  className="clinical-num h-11 w-full rounded-xl border border-border-warm bg-alabaster px-3 text-sm focus:border-teal-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-primary">
                  {isBn ? 'রক্তের গ্রুপ' : 'Blood Group'}
                </label>
                <select
                  value={form.blood_group}
                  onChange={(e) => setForm({ ...form, blood_group: e.target.value })}
                  className="clinical-num h-11 w-full rounded-xl border border-border-warm bg-alabaster px-2.5 text-sm focus:border-teal-brand focus:outline-none"
                >
                  {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-primary">
                {isBn ? 'মায়ের মোবাইল নম্বর *' : 'Mother’s Phone *'}
              </label>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="017XX-XXXXXX"
                className="clinical-num h-11 w-full rounded-xl border border-border-warm bg-alabaster px-3 text-sm focus:border-teal-brand focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-primary">
                {isBn ? 'গ্রাম / ইউনিয়ন / এলাকা' : 'Village / Union / Area'}
              </label>
              <input
                type="text"
                value={form.upazila_bn}
                onChange={(e) => setForm({ ...form, upazila_bn: e.target.value })}
                className="h-11 w-full rounded-xl border border-border-warm bg-alabaster px-3 text-sm focus:border-teal-brand focus:outline-none"
              />
            </div>
          </div>

          {/* Section 2: Caregiver Loop */}
          <div className="rounded-2xl border border-border-warm bg-alabaster p-3.5">
            <p className="text-xs font-bold text-teal-brand">
              {isBn
                ? 'অভিভাবক / স্বামীর তথ্য (SMS রিমাইন্ডার ও জরুরি অ্যালার্ট)'
                : 'Guardian / Husband Info (SMS Reminders & Alerts)'}
            </p>
            <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-primary">
                  {isBn ? 'স্বামী বা অভিভাবকের নাম' : 'Husband / Guardian Name'}
                </label>
                <input
                  type="text"
                  value={form.husband_name_bn}
                  onChange={(e) => setForm({ ...form, husband_name_bn: e.target.value })}
                  placeholder={isBn ? 'যেমন: করিম মিয়া' : 'e.g., Karim Mia'}
                  className="h-11 w-full rounded-xl border border-border-warm bg-surface px-3 text-sm focus:border-teal-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-primary">
                  {isBn ? 'অভিভাবকের মোবাইল নম্বর' : 'Guardian Phone'}
                </label>
                <input
                  type="tel"
                  value={form.husband_phone}
                  onChange={(e) => setForm({ ...form, husband_phone: e.target.value })}
                  placeholder="018XX-XXXXXX"
                  className="clinical-num h-11 w-full rounded-xl border border-border-warm bg-surface px-3 text-sm focus:border-teal-brand focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 3: LMP Auto-Calculation + Vitals */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-primary">
                {isBn ? 'শেষ মাসিকের তারিখ (LMP)' : 'Last Menstrual Period (LMP)'}
              </label>
              <input
                type="date"
                value={form.lmp_date}
                onChange={(e) => setForm({ ...form, lmp_date: e.target.value })}
                className="clinical-num h-11 w-full rounded-xl border border-border-warm bg-alabaster px-3 text-sm focus:border-teal-brand focus:outline-none"
              />
              {lmpCalc && (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-teal-brand">
                  <Calendar className="h-3.5 w-3.5 shrink-0" />
                  <span className="clinical-num">
                    {isBn
                      ? `বর্তমান: ${toBnDigits(lmpCalc.weeks)} সপ্তাহ · সম্ভাব্য প্রসব (EDD): ${toBnDigits(lmpCalc.eddIso)}`
                      : `Current: ${lmpCalc.weeks}w · EDD: ${lmpCalc.eddIso}`}
                  </span>
                </p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
                  {isBn ? 'BP (উপর)' : 'BP Sys'}
                </label>
                <input
                  type="number"
                  min="70"
                  max="240"
                  value={form.systolic_bp}
                  onChange={(e) => setForm({ ...form, systolic_bp: e.target.value })}
                  className="clinical-num h-11 w-full rounded-xl border border-border-warm bg-alabaster px-2.5 text-sm focus:border-teal-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
                  {isBn ? 'BP (নিচ)' : 'BP Dia'}
                </label>
                <input
                  type="number"
                  min="40"
                  max="160"
                  value={form.diastolic_bp}
                  onChange={(e) => setForm({ ...form, diastolic_bp: e.target.value })}
                  className="clinical-num h-11 w-full rounded-xl border border-border-warm bg-alabaster px-2.5 text-sm focus:border-teal-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-ink-primary">
                  {isBn ? 'Hb (g/dL)' : 'Hb'}
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="4"
                  max="18"
                  value={form.hemoglobin_g_dl}
                  onChange={(e) => setForm({ ...form, hemoglobin_g_dl: e.target.value })}
                  className="clinical-num h-11 w-full rounded-xl border border-border-warm bg-alabaster px-2.5 text-sm focus:border-teal-brand focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 4: 8 Danger Signs Screening */}
          <div>
            <p className="mb-2 text-xs font-bold text-ink-primary">
              {isBn
                ? 'বিপদচিহ্ন স্ক্রিনিং (থাকলে টিক দিন — অভিন্ন ৮টি বিপদচিহ্ন):'
                : 'Danger Sign Screening (Check if present — 8 standardized signs):'}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {DANGER_SIGNS.map((sign) => {
                const selected = form.danger_signs.includes(sign.id);
                return (
                  <label
                    key={sign.id}
                    className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                      selected
                        ? 'border-crimson-alert bg-crimson-alert/5 text-crimson-alert font-bold'
                        : 'border-border-warm bg-alabaster text-ink-primary hover:border-teal-brand/50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleDangerSign(sign.id)}
                      className="h-4 w-4 accent-crimson-alert"
                    />
                    <span>{isBn ? sign.title_bn : sign.title_en}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Live Auto-Triage Preview */}
          <div
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-bold ${
              liveTriage === 'RED'
                ? 'border-crimson-alert/40 bg-crimson-alert/10 text-crimson-alert'
                : liveTriage === 'YELLOW'
                  ? 'border-terracotta/50 bg-terracotta/15 text-ink-primary'
                  : 'border-teal-brand/30 bg-teal-brand/10 text-teal-brand'
            }`}
          >
            <span className="flex items-center gap-2">
              {liveTriage === 'RED' ? (
                <AlertTriangle className="h-4 w-4" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {isBn ? 'স্বয়ংক্রিয় ঝুঁকি মূল্যায়ন (Auto-Triage):' : 'Computed Auto-Triage:'}
            </span>
            <span className="clinical-num rounded-full bg-surface px-3 py-0.5 text-xs font-bold">
              {liveTriage}
            </span>
          </div>

          {/* Submit Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-border-warm pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] rounded-xl border border-border-warm bg-surface px-4 text-sm font-semibold text-ink-primary hover:border-ink-primary"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="touch-target flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-teal-brand px-5 text-sm font-bold text-white hover:bg-teal-brand/95 disabled:opacity-65"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {isOfflineMode
                  ? isBn
                    ? 'অফলাইনে সেভ করুন'
                    : 'Save Offline'
                  : isBn
                    ? 'নিবন্ধন সম্পন্ন করুন'
                    : 'Complete Registration'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
