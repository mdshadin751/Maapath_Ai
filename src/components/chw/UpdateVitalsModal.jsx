import { useEffect, useState } from 'react';
import { Activity, Loader2, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DANGER_SIGNS } from '../../constants/clinicalRules';
import { computeTriageLevel, updateChwPatientVitals } from '../../services/api';

export default function UpdateVitalsModal({ isOpen, onClose, patient, onUpdated }) {
  const { language } = useApp();
  const isBn = language === 'bn';

  const [systolic, setSystolic] = useState('120');
  const [diastolic, setDiastolic] = useState('80');
  const [hb, setHb] = useState('11.0');
  const [dangerSigns, setDangerSigns] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen || !patient) return;
    setSystolic(String(patient.systolic_bp || 120));
    setDiastolic(String(patient.diastolic_bp || 80));
    setHb(String(patient.hemoglobin_g_dl || 11.0));
    setDangerSigns(patient.danger_signs || []);
  }, [isOpen, patient]);

  if (!isOpen || !patient) return null;

  const previewTriage = computeTriageLevel({
    systolic_bp: systolic,
    diastolic_bp: diastolic,
    hemoglobin_g_dl: hb,
    danger_signs: dangerSigns,
  });

  const toggleSign = (signId) => {
    setDangerSigns((prev) =>
      prev.includes(signId) ? prev.filter((id) => id !== signId) : [...prev, signId]
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await updateChwPatientVitals(patient.id, {
        systolic_bp: Number(systolic),
        diastolic_bp: Number(diastolic),
        hemoglobin_g_dl: Number(hb),
        danger_signs: dangerSigns,
      });
      onUpdated(updated);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink-primary/45 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-vitals-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl border border-border-warm bg-surface p-5 shadow-hairline sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border-warm pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-brand/10 text-teal-brand">
              <Activity className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-semibold text-teal-brand">
                {isBn ? 'ভাইটালস আপডেট' : 'Update Field Vitals'}
              </p>
              <h2 id="update-vitals-title" className="font-bn-heading text-base font-bold">
                {isBn ? patient.name_bn : patient.name_en} ({patient.id})
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isBn ? 'বন্ধ করুন' : 'Close'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-warm text-ink-muted hover:text-ink-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-primary">
                {isBn ? 'BP (উপর)' : 'BP Sys'}
              </label>
              <input
                type="number"
                min="70"
                max="240"
                value={systolic}
                onChange={(e) => setSystolic(e.target.value)}
                className="clinical-num h-11 w-full rounded-xl border border-border-warm bg-alabaster px-3 text-sm focus:border-teal-brand focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-primary">
                {isBn ? 'BP (নিচ)' : 'BP Dia'}
              </label>
              <input
                type="number"
                min="40"
                max="160"
                value={diastolic}
                onChange={(e) => setDiastolic(e.target.value)}
                className="clinical-num h-11 w-full rounded-xl border border-border-warm bg-alabaster px-3 text-sm focus:border-teal-brand focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-primary">
                {isBn ? 'Hb (g/dL)' : 'Hb'}
              </label>
              <input
                type="number"
                step="0.1"
                min="4"
                max="18"
                value={hb}
                onChange={(e) => setHb(e.target.value)}
                className="clinical-num h-11 w-full rounded-xl border border-border-warm bg-alabaster px-3 text-sm focus:border-teal-brand focus:outline-none"
              />
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-semibold text-ink-primary">
              {isBn ? 'বিপদচিহ্ন যাচাই:' : 'Danger signs:'}
            </p>
            <div className="grid max-h-40 grid-cols-1 gap-1.5 overflow-y-auto pr-1">
              {DANGER_SIGNS.map((sign) => {
                const checked = dangerSigns.includes(sign.id);
                return (
                  <label
                    key={sign.id}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                      checked
                        ? 'border-crimson-alert bg-crimson-alert/5 font-bold text-crimson-alert'
                        : 'border-border-warm bg-alabaster text-ink-primary'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSign(sign.id)}
                      className="h-3.5 w-3.5 accent-crimson-alert"
                    />
                    <span>{isBn ? sign.title_bn : sign.title_en}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border-warm bg-alabaster px-3.5 py-2.5 text-xs font-bold">
            <span>{isBn ? 'নতুন ঝুঁকি স্তর:' : 'Updated Triage:'}</span>
            <span
              className={`clinical-num rounded-full px-2.5 py-0.5 ${
                previewTriage === 'RED'
                  ? 'bg-crimson-alert text-white'
                  : previewTriage === 'YELLOW'
                    ? 'bg-terracotta text-white'
                    : 'bg-teal-brand text-white'
              }`}
            >
              {previewTriage}
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-border-warm px-4 text-xs font-semibold text-ink-primary"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-teal-brand px-4 text-xs font-bold text-white hover:bg-teal-brand/95 disabled:opacity-65"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{isBn ? 'সেভ করুন' : 'Save Vitals'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
