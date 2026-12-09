import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Ambulance,
  ArrowRight,
  Building2,
  Car,
  CheckCircle2,
  Loader2,
  Phone,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EMERGENCY_HOTLINE, EMERGENCY_HOTLINE_BN } from '../constants/clinicalRules';
import {
  getAmbulanceDirectory,
  getBirthPreparedness,
  requestAmbulanceDispatch,
} from '../services/api';
import { formatNum } from '../utils/locale';

export default function SosModal({ isOpen, onClose }) {
  const { language, motherDashboard } = useApp();
  const isBn = language === 'bn';

  const ambulances = getAmbulanceDirectory();
  const [dispatchingId, setDispatchingId] = useState(null);
  const [dispatchResult, setDispatchResult] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    setDispatchResult(null);
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const motherId = motherDashboard?.mother?.id;
  const birthPrep = getBirthPreparedness(motherId);

  const hospitalName = isBn
    ? motherDashboard?.nearest_hospital?.name_bn || 'সাভার উপজেলা স্বাস্থ্য কমপ্লেক্স'
    : motherDashboard?.nearest_hospital?.name_en || 'Savar Upazila Health Complex';

  const hospitalDistance = isBn
    ? motherDashboard?.nearest_hospital?.distance_bn || '২.৪ কিমি'
    : motherDashboard?.nearest_hospital?.distance_en || '2.4 km';

  const handleDispatchAmbulance = async (ambulanceId) => {
    setDispatchingId(ambulanceId);
    try {
      const res = await requestAmbulanceDispatch({
        motherId,
        ambulanceId,
        pickupLocation: motherDashboard?.mother?.location_bn || 'সাভার, ঢাকা',
        destinationFacility: hospitalName,
      });
      setDispatchResult(res);
    } finally {
      setDispatchingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sos-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-sheet-in bento-card flex max-h-[92vh] w-full max-w-lg flex-col rounded-t-[30px] sm:rounded-[30px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-rose-coral/12 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-crimson-alert/10 text-crimson-alert">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-crimson-alert">
                {isBn ? 'জরুরি মাতৃসুরক্ষা ও অ্যাম্বুলেন্স' : 'Emergency Support & Ambulance'}
              </p>
              <h2
                id="sos-modal-title"
                className="font-bn-heading text-xl font-bold text-ink-primary"
              >
                {isBn ? 'দ্রুত সাহায্য ও অ্যাম্বুলেন্স নিন' : 'Immediate Help & Transport'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isBn ? 'বন্ধ করুন' : 'Close'}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-rose-coral/15 bg-canvas-sub text-ink-muted hover:border-rose-coral hover:text-ink-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* National Helplines */}
          <div className="space-y-2.5">
            <a
              href={`tel:${EMERGENCY_HOTLINE}`}
              className="touch-target flex w-full items-center justify-between rounded-2xl bg-crimson-alert px-4 py-3 text-white hover:bg-crimson-alert/90"
            >
              <div className="flex items-center gap-3">
                <Phone className="h-5 w-5 shrink-0" />
                <div>
                  <p className="font-bn-heading text-base font-bold">
                    {isBn
                      ? `স্বাস্থ্য বাতায়ন — ${EMERGENCY_HOTLINE_BN}`
                      : `Shastho Batayon — ${EMERGENCY_HOTLINE}`}
                  </p>
                  <p className="text-xs text-white/90">
                    {isBn
                      ? '২৪ ঘণ্টা সরকারি স্বাস্থ্য ও ডাক্তার পরামর্শ'
                      : '24/7 National Health & Doctor Helpline'}
                  </p>
                </div>
              </div>
              <span className="clinical-num rounded-lg bg-white/15 px-2.5 py-1 text-sm font-bold">
                {isBn ? 'কল করুন' : 'Call'}
              </span>
            </a>

            {/* Saved Personal Driver if available */}
            {birthPrep?.driver_phone && (
              <a
                href={`tel:${birthPrep.driver_phone}`}
                className="touch-target flex w-full items-center justify-between rounded-xl border border-teal-brand/35 bg-teal-brand/[0.06] px-4 py-2.5 text-ink-primary hover:bg-teal-brand/10"
              >
                <div className="flex items-center gap-3">
                  <Car className="h-5 w-5 shrink-0 text-teal-brand" />
                  <div>
                    <p className="font-bn-heading text-sm font-bold">
                      {birthPrep.driver_name || (isBn ? 'সংরক্ষিত ড্রাইভার' : 'Saved Driver')} (
                      {birthPrep.vehicle_type_bn})
                    </p>
                    <p className="clinical-num text-xs text-ink-muted">
                      {formatNum(birthPrep.driver_phone, isBn)}
                    </p>
                  </div>
                </div>
                <span className="rounded-lg bg-teal-brand px-2.5 py-1 text-xs font-bold text-white">
                  {isBn ? 'কল করুন' : 'Call'}
                </span>
              </a>
            )}
          </div>

          {/* Live Ambulance Dispatch Confirmation */}
          {dispatchResult && (
            <div className="animate-fade-slide rounded-2xl border border-teal-brand/35 bg-teal-brand/10 p-4 text-xs">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-brand" />
                <div>
                  <p className="font-bn-heading text-sm font-bold text-teal-brand">
                    {isBn
                      ? `অ্যাম্বুলেন্স কনফার্মড (${dispatchResult.dispatch_id})`
                      : `Ambulance Confirmed (${dispatchResult.dispatch_id})`}
                  </p>
                  <p className="font-bn-body mt-1 text-ink-primary">
                    {isBn ? dispatchResult.ambulance_name_bn : dispatchResult.ambulance_name_en} ·{' '}
                    <span className="clinical-num font-bold">
                      {isBn
                        ? `আনুমানিক ~${formatNum(dispatchResult.eta_minutes, true)} মিনিটে পৌঁছাবে`
                        : `ETA ~${dispatchResult.eta_minutes} mins`}
                    </span>
                  </p>
                  <a
                    href={`tel:${dispatchResult.driver_phone}`}
                    className="clinical-num mt-2 inline-flex items-center gap-1.5 rounded-lg bg-teal-brand px-3 py-1.5 font-bold text-white"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {formatNum(dispatchResult.driver_phone, isBn)}
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* Area Ambulance Directory with 1-Tap Dispatch & Call */}
          <section>
            <div className="mb-2.5 flex items-center gap-2">
              <Ambulance className="h-4 w-4 text-crimson-alert" />
              <h3 className="font-bn-heading text-sm font-bold text-ink-primary">
                {isBn ? 'নিকটস্থ অ্যাম্বুলেন্স ও ১-ট্যাপ রিকোয়েস্ট' : 'Nearby Ambulances & 1-Tap Dispatch'}
              </h3>
            </div>

            <div className="space-y-2.5">
              {ambulances.map((amb) => (
                <div
                  key={amb.id}
                  className="rounded-2xl border border-rose-coral/12 bg-canvas-sub p-3.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bn-heading font-bold text-ink-primary">
                        {isBn ? amb.name_bn : amb.name_en}
                      </p>
                      <p className="mt-0.5 text-[11px] text-ink-muted">
                        {isBn ? amb.area_bn : amb.area_en} ·{' '}
                        <span className="font-semibold text-teal-brand">
                          {isBn ? amb.cost_bn : amb.cost_en}
                        </span>
                      </p>
                    </div>
                    <span className="clinical-num shrink-0 rounded-full bg-surface px-2 py-0.5 text-[10px] font-bold text-ink-primary border border-border-warm">
                      {isBn ? `~${formatNum(amb.eta_minutes, true)} মি.` : `~${amb.eta_minutes}m`}
                    </span>
                  </div>

                  <div className="mt-2.5 flex gap-2">
                    <a
                      href={`tel:${amb.phone}`}
                      className="clinical-num flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-border-warm bg-surface px-2.5 font-bold text-ink-primary hover:border-teal-brand"
                    >
                      <Phone className="h-3.5 w-3.5 text-crimson-alert" />
                      {formatNum(amb.phone, isBn)}
                    </a>
                    <button
                      type="button"
                      disabled={dispatchingId === amb.id}
                      onClick={() => handleDispatchAmbulance(amb.id)}
                      className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-crimson-alert px-2.5 font-bold text-white hover:bg-crimson-alert/90 disabled:opacity-65"
                    >
                      {dispatchingId === amb.id && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      )}
                      <span>{isBn ? 'অ্যাম্বুলেন্স ডাকুন' : 'Dispatch'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Nearest Hospital Box */}
          <div className="rounded-2xl border border-rose-coral/12 bg-canvas-sub p-3.5">
            <div className="flex items-start gap-3">
              <Building2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-brand" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-ink-muted">
                  {isBn ? 'নিকটস্থ রেফারেল হাসপাতাল' : 'Nearest Referral Hospital'}
                </p>
                <p className="font-bn-heading mt-0.5 text-sm font-semibold text-ink-primary">
                  {hospitalName}
                </p>
                <p className="clinical-num mt-0.5 text-xs text-ink-muted">
                  {isBn
                    ? `দূরত্ব: ${hospitalDistance} · জরুরি ওয়ার্ড: ০২-৭৭৪৪১১২`
                    : `Distance: ${hospitalDistance} · Emergency: 02-7744112`}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="border-t border-rose-coral/12 px-5 py-3.5">
          <Link
            to="/mother/chat"
            onClick={onClose}
            className="touch-target flex w-full items-center justify-between rounded-full bg-blush-tint px-4 py-3 text-sm font-bold text-accent-text hover:bg-rose-coral hover:text-white transition-colors"
          >
            <span className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4" />
              {isBn ? 'বিপদচিহ্ন যাচাই করুন (কথা বলে বা লিখে)' : 'Check Danger Signs (Voice or Text)'}
            </span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
