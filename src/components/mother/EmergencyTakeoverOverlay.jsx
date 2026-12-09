import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Ambulance,
  ArrowLeft,
  Building2,
  Car,
  CheckCircle2,
  Loader2,
  MessageCircle,
  MessageSquareText,
  PhoneCall,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  DANGER_SIGNS,
  EMERGENCY_HOTLINE,
  EMERGENCY_HOTLINE_BN,
} from '../../constants/clinicalRules';
import {
  getBirthPreparedness,
  requestAmbulanceDispatch,
} from '../../services/api';
import { formatNum } from '../../utils/locale';

export default function EmergencyTakeoverOverlay({
  isOpen,
  onClose,
  detectedSigns = [],
  caregiverSmsPreview = null,
  hospitalInfo = null,
}) {
  const { language, motherDashboard } = useApp();
  const isBn = language === 'bn';

  const [dispatching, setDispatching] = useState(false);
  const [dispatchInfo, setDispatchInfo] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    setDispatchInfo(null);
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const motherId = motherDashboard?.mother?.id;
  const birthPrep = getBirthPreparedness(motherId);

  const resolvedSigns = detectedSigns
    .map((item) => {
      if (typeof item === 'string') {
        return DANGER_SIGNS.find((s) => s.id === item) || { id: item, title_bn: item, title_en: item };
      }
      return item;
    })
    .filter(Boolean);

  const motherNameBn = motherDashboard?.mother?.name_bn || 'সামিয়া আক্তার';
  const motherNameEn = motherDashboard?.mother?.name_en || 'Samia Akter';
  const weeks = motherDashboard?.pregnancy?.gestational_weeks || 24;

  const caregiverName =
    caregiverSmsPreview?.recipient_name || motherDashboard?.caregiver?.name_bn || 'রাফি আহমেদ';
  const caregiverPhone =
    caregiverSmsPreview?.recipient_phone || motherDashboard?.caregiver?.phone || '01712-XXXXXX';
  const cleanCaregiverDigits = String(caregiverPhone).replace(/\D/g, '');

  const hospitalName = isBn
    ? hospitalInfo?.name_bn ||
      motherDashboard?.nearest_hospital?.name_bn ||
      'সাভার উপজেলা স্বাস্থ্য কমপ্লেক্স'
    : hospitalInfo?.name_en ||
      motherDashboard?.nearest_hospital?.name_en ||
      'Savar Upazila Health Complex';

  const hospitalDistance = isBn
    ? hospitalInfo?.distance_bn || motherDashboard?.nearest_hospital?.distance_bn || '২.৪ কিমি'
    : hospitalInfo?.distance_en || motherDashboard?.nearest_hospital?.distance_en || '2.4 km';

  const symptomSummaryBn =
    resolvedSigns.map((s) => s.title_bn).join(', ') || 'জরুরি বিপদচিহ্ন';
  const symptomSummaryEn =
    resolvedSigns.map((s) => s.title_en).join(', ') || 'Maternal danger sign';

  const smsTextBn =
    caregiverSmsPreview?.message_bn ||
    `জরুরি বার্তা (MaaPath): ${motherNameBn}-এর (${formatNum(weeks, true)} সপ্তাহ) ${symptomSummaryBn} দেখা দিয়েছে। অনুগ্রহ করে দ্রুত ${
      motherDashboard?.nearest_hospital?.name_bn || 'সাভার উপজেলা স্বাস্থ্য কমপ্লেক্স'
    }-এ যোগাযোগ করুন বা ১৬২৬৩-এ কল করুন।`;

  const smsTextEn = `Urgent Alert (MaaPath): ${motherNameEn} (${weeks}w) reported ${symptomSummaryEn}. Please contact ${
    motherDashboard?.nearest_hospital?.name_en || 'Savar Upazila Health Complex'
  } immediately or call 16263.`;

  const encodedMessage = encodeURIComponent(isBn ? smsTextBn : smsTextEn);

  const handleDispatch = async () => {
    setDispatching(true);
    try {
      const res = await requestAmbulanceDispatch({
        motherId,
        ambulanceId: 'amb_savar_uhc',
        pickupLocation: motherDashboard?.mother?.location_bn || 'সাভার, ঢাকা',
        destinationFacility: hospitalName,
      });
      setDispatchInfo(res);
    } finally {
      setDispatching(false);
    }
  };

  return (
    <div
      className="animate-fade-slide fixed inset-0 z-50 overflow-y-auto bg-alabaster"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="emergency-takeover-title"
    >
      {/* Full-width Alert Crimson Header */}
      <div className="bg-crimson-alert px-4 py-6 text-white">
        <div className="mx-auto max-w-lg">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <ShieldAlert className="h-6 w-6" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-white/90">
                {isBn ? 'তাৎক্ষণিক মাতৃসুরক্ষা ব্যবস্থা' : 'Immediate Maternal Safety Alert'}
              </p>
              <h1
                id="emergency-takeover-title"
                className="font-bn-heading text-xl font-bold sm:text-2xl"
              >
                {isBn
                  ? 'জরুরি সতর্কতা! দেরি না করে চিকিৎসকের সাহায্য নিন'
                  : 'Urgent Alert! Seek Medical Help Immediately'}
              </h1>
            </div>
          </div>

          {resolvedSigns.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {resolvedSigns.map((sign) => (
                <span
                  key={sign.id}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-crimson-alert"
                >
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>{isBn ? sign.title_bn : sign.title_en}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Action-Focused White Cards */}
      <div className="mx-auto max-w-lg space-y-4 px-4 py-6">
        {/* Step 1: Call 16263 + 999 */}
        <div className="card-editorial rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-crimson-alert">
            {isBn ? 'ধাপ ১ · এখনই কথা বলুন' : 'Step 1 · Call Emergency Helpline'}
          </p>
          <div className="mt-3 space-y-2.5">
            <a
              href={`tel:${EMERGENCY_HOTLINE}`}
              className="touch-target flex min-h-[56px] w-full items-center justify-between rounded-xl bg-crimson-alert px-4 py-3 text-white hover:bg-crimson-alert/90"
            >
              <span className="flex items-center gap-3">
                <PhoneCall className="h-5 w-5 shrink-0" />
                <span className="font-bn-heading text-base font-bold">
                  {isBn
                    ? `স্বাস্থ্য বাতায়ন (${EMERGENCY_HOTLINE_BN})-এ কল করুন`
                    : `Call Shastho Batayon (${EMERGENCY_HOTLINE})`}
                </span>
              </span>
              <span className="clinical-num rounded-lg bg-white/15 px-2.5 py-1 text-xs font-bold">
                24/7
              </span>
            </a>

            <a
              href="tel:999"
              className="touch-target flex min-h-[48px] w-full items-center justify-between rounded-xl border border-crimson-alert/40 bg-crimson-alert/5 px-4 py-2.5 text-sm font-semibold text-crimson-alert hover:bg-crimson-alert/10"
            >
              <span className="flex items-center gap-2.5">
                <PhoneCall className="h-4 w-4 shrink-0" />
                <span>
                  {isBn ? 'জরুরি অ্যাম্বুলেন্স (৯৯৯)-এ কল করুন' : 'Call National Ambulance (999)'}
                </span>
              </span>
              <span className="clinical-num font-bold">999</span>
            </a>
          </div>
        </div>

        {/* Step 2: Caregiver SMS Loop + 1-Tap Native Share */}
        <div className="card-editorial rounded-2xl p-4 sm:p-5">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-brand" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-teal-brand">
                {isBn ? 'ধাপ ২ · পরিবারকে জানানো হয়েছে' : 'Step 2 · Family Notified'}
              </p>
              <p className="font-bn-heading mt-0.5 text-sm font-bold text-ink-primary">
                {isBn
                  ? `স্বামী ${caregiverName} (${formatNum(caregiverPhone, true)})-এর ফোনে জরুরি SMS পাঠানো হয়েছে`
                  : `Urgent SMS sent to ${caregiverName} (${caregiverPhone})`}
              </p>
            </div>
          </div>

          <div className="mt-3 rounded-xl border border-border-warm bg-alabaster p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-muted">
              <MessageSquareText className="h-3.5 w-3.5 text-teal-brand" />
              <span>{isBn ? 'পাঠানো SMS বার্তা' : 'Dispatched SMS Preview'}</span>
            </div>
            <p className="font-bn-body mt-1.5 text-sm text-ink-primary">
              {isBn ? smsTextBn : smsTextEn}
            </p>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <a
              href={`sms:${cleanCaregiverDigits}?body=${encodedMessage}`}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-border-warm bg-surface px-3 text-xs font-bold text-ink-primary hover:border-teal-brand"
            >
              <MessageSquareText className="h-3.5 w-3.5 text-teal-brand" />
              <span>{isBn ? 'SMS পাঠান' : 'Send SMS'}</span>
            </a>
            <a
              href={`https://wa.me/${cleanCaregiverDigits ? `88${cleanCaregiverDigits}` : ''}?text=${encodedMessage}`}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-teal-brand px-3 text-xs font-bold text-white hover:bg-teal-brand/95"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>{isBn ? 'WhatsApp-এ জানান' : 'Send WhatsApp'}</span>
            </a>
          </div>
        </div>

        {/* Step 3: Ambulance Dispatch & Saved Local Driver (Delay #2) */}
        <div className="card-editorial rounded-2xl p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <Ambulance className="h-4 w-4 text-crimson-alert" />
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-primary">
              {isBn ? 'ধাপ ৩ · জরুরি অ্যাম্বুলেন্স ও গাড়ি' : 'Step 3 · Ambulance & Transport'}
            </p>
          </div>

          {dispatchInfo ? (
            <div className="animate-fade-slide mt-3 rounded-xl border border-teal-brand/30 bg-teal-brand/10 p-3.5 text-xs">
              <p className="font-bn-heading font-bold text-teal-brand">
                {isBn
                  ? `অ্যাম্বুলেন্স রওনা হয়েছে (${dispatchInfo.dispatch_id})`
                  : `Ambulance Dispatched (${dispatchInfo.dispatch_id})`}
              </p>
              <p className="mt-1 text-ink-primary">
                {isBn ? dispatchInfo.ambulance_name_bn : dispatchInfo.ambulance_name_en} ·{' '}
                <span className="clinical-num font-bold">
                  {isBn ? `~${formatNum(dispatchInfo.eta_minutes, true)} মি.` : `~${dispatchInfo.eta_minutes}m`}
                </span>
              </p>
            </div>
          ) : (
            <button
              type="button"
              disabled={dispatching}
              onClick={handleDispatch}
              className="touch-target mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-crimson-alert bg-crimson-alert/5 px-4 text-xs font-bold text-crimson-alert hover:bg-crimson-alert hover:text-white disabled:opacity-65"
            >
              {dispatching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Ambulance className="h-4 w-4" />
              )}
              <span>
                {isBn
                  ? '১-ক্লিকে নিকটস্থ অ্যাম্বুলেন্স ডাকুন'
                  : '1-Tap Nearest Ambulance Dispatch'}
              </span>
            </button>
          )}

          {birthPrep?.driver_phone && (
            <a
              href={`tel:${birthPrep.driver_phone}`}
              className="mt-2.5 flex min-h-[44px] items-center justify-between rounded-xl border border-border-warm bg-alabaster px-3.5 text-xs font-bold text-ink-primary hover:border-teal-brand"
            >
              <span className="flex items-center gap-2">
                <Car className="h-4 w-4 text-teal-brand" />
                <span>
                  {birthPrep.driver_name || (isBn ? 'পরিচিত ড্রাইভার' : 'Saved Driver')} (
                  {birthPrep.vehicle_type_bn})
                </span>
              </span>
              <span className="clinical-num text-teal-brand">
                {formatNum(birthPrep.driver_phone, isBn)}
              </span>
            </a>
          )}
        </div>

        {/* Nearest Facility Card */}
        <div className="card-editorial rounded-2xl p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-brand/10 text-teal-brand">
              <Building2 className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs font-medium text-ink-muted">
                {isBn ? 'নিকটস্থ স্বাস্থ্যকেন্দ্র' : 'Nearest Health Center'}
              </p>
              <p className="font-bn-heading mt-0.5 text-base font-bold text-ink-primary">
                {hospitalName}
              </p>
              <p className="clinical-num mt-1 text-xs text-ink-muted">
                {isBn
                  ? `দূরত্ব: ${hospitalDistance} · জরুরি বিভাগ: ০২-৭৭৪৪১১২`
                  : `Distance: ${hospitalDistance} · Emergency Ward: 02-7744112`}
              </p>
            </div>
          </div>
        </div>

        {/* Safe Return Button */}
        <button
          type="button"
          onClick={onClose}
          className="touch-target flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl border border-border-warm bg-surface px-4 py-3 text-sm font-semibold text-ink-primary hover:border-ink-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{isBn ? 'ফিরে যান' : 'Go Back'}</span>
        </button>
      </div>
    </div>
  );
}
