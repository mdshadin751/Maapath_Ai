import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  FileCheck2,
  Loader2,
  MapPin,
  PhoneCall,
  Pill,
  Syringe,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import MotherLayout from '../components/mother/MotherLayout';
import { useApp } from '../context/AppContext';
import {
  getMotherSchedules,
  getOcrSamples,
  getSavedOcrRecords,
  parseClinicalOcr,
  saveMotherOcrRecord,
  updateScheduleStatus,
} from '../services/api';
import { EMERGENCY_HOTLINE, EMERGENCY_HOTLINE_BN } from '../constants/clinicalRules';
import { formatNum } from '../utils/locale';

export default function MotherRecords() {
  const { language, motherDashboard, refreshMotherDashboard } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const isBn = language === 'bn';

  const initialTab = searchParams.get('tab') === 'schedule' ? 'schedule' : 'ocr';
  const [activeTab, setActiveTab] = useState(initialTab);

  // OCR State
  const fileInputRef = useRef(null);
  const ocrSamples = getOcrSamples();
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [parsedResult, setParsedResult] = useState(null);
  const [savingRecord, setSavingRecord] = useState(false);
  const [saveConfirmation, setSaveConfirmation] = useState(false);
  const [speakingPlainSummary, setSpeakingPlainSummary] = useState(false);
  const [savedHistory, setSavedHistory] = useState(() =>
    getSavedOcrRecords(motherDashboard?.mother?.id)
  );

  useEffect(() => {
    setSpeakingPlainSummary(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [parsedResult?.record_id]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleSpeakPlainSummary = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();

    if (speakingPlainSummary) {
      setSpeakingPlainSummary(false);
      return;
    }

    const text = isBn
      ? parsedResult?.plain_summary_bn
      : parsedResult?.plain_summary_en;
    if (!text) return;

    const utterance = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const targetLang = isBn ? 'bn' : 'en';
    const matchedVoice = voices.find((v) =>
      v.lang?.toLowerCase().startsWith(targetLang)
    );
    if (matchedVoice) utterance.voice = matchedVoice;
    utterance.lang = isBn ? 'bn-BD' : 'en-US';
    utterance.rate = 0.94;
    utterance.onend = () => setSpeakingPlainSummary(false);
    utterance.onerror = () => setSpeakingPlainSummary(false);

    setSpeakingPlainSummary(true);
    window.speechSynthesis.speak(utterance);
  };

  // Schedule State
  const [scheduleType, setScheduleType] = useState('ANC');
  const [schedules, setSchedules] = useState({ anc_schedules: [], epi_schedules: [] });
  const [scheduleLoading, setScheduleLoading] = useState(true);
  const [updatingScheduleId, setUpdatingScheduleId] = useState(null);

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab === 'schedule' || paramTab === 'ocr') {
      setActiveTab(paramTab);
    }
  }, [searchParams]);

  useEffect(() => {
    setSavedHistory(getSavedOcrRecords(motherDashboard?.mother?.id));
  }, [motherDashboard?.mother?.id]);

  useEffect(() => {
    let mounted = true;
    setScheduleLoading(true);
    getMotherSchedules(motherDashboard?.mother?.id).then((data) => {
      if (mounted && data) {
        setSchedules(data);
        setScheduleLoading(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, [motherDashboard?.mother?.id]);

  const switchMainTab = (tab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  const runOcrParse = async ({ sampleId = 'rx_sample_1', fileName = '', imageBase64 = null }) => {
    setOcrLoading(true);
    setSaveConfirmation(false);
    setParsedResult(null);
    try {
      const result = await parseClinicalOcr({
        motherId: motherDashboard?.mother?.id,
        sampleId,
        imageBase64,
        fileName,
      });
      setParsedResult(result);
    } finally {
      setOcrLoading(false);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : null;
      setUploadedPreviewUrl(dataUrl);
      runOcrParse({
        sampleId: 'rx_sample_1',
        fileName: file.name,
        imageBase64: dataUrl,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleSampleClick = (sampleId) => {
    setUploadedPreviewUrl(null);
    runOcrParse({ sampleId });
  };

  const handleSaveParsedToProfile = async () => {
    if (!parsedResult || savingRecord) return;
    setSavingRecord(true);
    try {
      const res = await saveMotherOcrRecord(parsedResult, motherDashboard?.mother?.id);
      setSavedHistory(res.history);
      setSaveConfirmation(true);
      await refreshMotherDashboard(motherDashboard?.mother?.id);
    } finally {
      setSavingRecord(false);
    }
  };

  const handleToggleScheduleStatus = async (item) => {
    if (updatingScheduleId) return;
    const nextStatus = item.status === 'completed' ? 'upcoming' : 'completed';
    setUpdatingScheduleId(item.id);
    try {
      await updateScheduleStatus(item.id, nextStatus, motherDashboard?.mother?.id);
      const refreshed = await getMotherSchedules(motherDashboard?.mother?.id);
      setSchedules(refreshed);
    } finally {
      setUpdatingScheduleId(null);
    }
  };

  const parsedSys = Number(parsedResult?.parsed_data?.systolic_bp || 0);
  const parsedDia = Number(parsedResult?.parsed_data?.diastolic_bp || 0);
  const parsedHighBp = parsedSys >= 140 || parsedDia >= 90;

  const activeScheduleList =
    scheduleType === 'ANC' ? schedules.anc_schedules || [] : schedules.epi_schedules || [];

  const husbandName = isBn
    ? motherDashboard?.caregiver?.name_bn?.split(' ')[0] || 'রাফি'
    : motherDashboard?.caregiver?.name_en?.split(' ')[0] || 'Rafi';

  return (
    <MotherLayout>
      <div className="space-y-4">
        {/* Top 2-Tab Pill Switcher */}
        <div
          role="tablist"
          aria-label={isBn ? 'রিপোর্ট ও সূচি ট্যাব' : 'Records and schedule tabs'}
          className="grid max-w-md grid-cols-2 gap-1.5 rounded-full border border-rose-coral/15 bg-surface p-1.5 shadow-hairline"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'ocr'}
            onClick={() => switchMainTab('ocr')}
            className={`min-h-[44px] rounded-full px-3 py-2 text-xs font-bold transition-all sm:text-sm ${
              activeTab === 'ocr'
                ? 'bg-rose-coral text-white'
                : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            {isBn ? 'রিপোর্ট ও প্রেসক্রিপশন' : 'Reports & Rx'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'schedule'}
            onClick={() => switchMainTab('schedule')}
            className={`min-h-[44px] rounded-full px-3 py-2 text-xs font-bold transition-all sm:text-sm ${
              activeTab === 'schedule'
                ? 'bg-rose-coral text-white'
                : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            {isBn ? 'চেকআপ ও টিকার সূচি' : 'Checkups & EPI'}
          </button>
        </div>

        {/* TAB 1: Prescription & Report Scanner (OCR) */}
        {activeTab === 'ocr' && (
          <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
            {/* Camera & File Upload Box */}
            <section className="bento-card rounded-[28px] p-4 sm:p-5 lg:col-span-5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[140px] w-full flex-col items-center justify-center rounded-3xl border-2 border-dashed border-rose-coral/35 bg-canvas-sub px-4 py-5 text-center transition-all active:scale-[0.99] hover:border-rose-coral hover:bg-blush-tint/50"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-blush-tint text-accent-text">
                  <Camera className="h-6 w-6" />
                </span>
                <p className="font-bn-heading mt-3 text-sm font-bold text-ink-primary">
                  {isBn
                    ? 'ডাক্তারের প্রেসক্রিপশন বা টেস্ট রিপোর্টের ছবি তুলুন বা আপলোড করুন'
                    : 'Take a photo or upload a prescription / lab report'}
                </p>
                <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-surface px-3.5 py-1.5 text-xs font-bold text-accent-text shadow-hairline">
                  <Upload className="h-3.5 w-3.5" />
                  {isBn ? 'ছবি নির্বাচন করুন' : 'Choose Image'}
                </span>
              </button>

              {uploadedPreviewUrl && (
                <div className="mt-3 overflow-hidden rounded-2xl bg-canvas-sub p-2">
                  <img
                    src={uploadedPreviewUrl}
                    alt={isBn ? 'আপলোড করা প্রেসক্রিপশন' : 'Uploaded prescription'}
                    className="max-h-40 w-full rounded-xl object-contain"
                  />
                </div>
              )}

              {/* 1-Click Demo Prescription Buttons */}
              <div className="mt-4 border-t border-rose-coral/12 pt-3.5">
                <p className="mb-2 text-xs font-semibold text-ink-muted">
                  {isBn
                    ? 'দ্রুত যাচাইয়ের জন্য নমুনা প্রেসক্রিপশন ব্যবহার করুন:'
                    : 'Try with a 1-click sample prescription:'}
                </p>
                <div className="grid gap-2">
                  {ocrSamples.map((sample) => (
                    <button
                      key={sample.sample_id}
                      type="button"
                      disabled={ocrLoading}
                      onClick={() => handleSampleClick(sample.sample_id)}
                      className="touch-target flex items-center justify-between rounded-2xl border border-rose-coral/15 bg-canvas-sub px-3.5 py-2.5 text-left text-xs font-semibold text-ink-primary transition-colors hover:border-rose-coral disabled:opacity-60"
                    >
                      <span>{isBn ? sample.label_bn : sample.label_en}</span>
                      <span className="shrink-0 font-bold text-accent-text">
                        {isBn ? 'পড়ুন →' : 'Scan →'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <div className="space-y-4 lg:col-span-7">
            {/* Calm Loading State */}
            {ocrLoading && (
              <div className="bento-card flex items-center justify-center gap-2.5 rounded-[28px] p-6 text-sm font-semibold text-accent-text">
                <Loader2 className="h-5 w-5 animate-spin" />
                <span>{isBn ? 'প্রেসক্রিপশন পড়া হচ্ছে...' : 'Reading prescription...'}</span>
              </div>
            )}

            {/* Structured Parsed Result Card */}
            {parsedResult && !ocrLoading && (
              <section className="animate-fade-slide bento-card rounded-[28px] p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-brand">
                      {isBn ? 'প্রেসক্রিপশন থেকে পাওয়া তথ্য' : 'Extracted Clinical Summary'}
                    </p>
                    <h2 className="font-bn-heading mt-0.5 text-base font-bold text-ink-primary">
                      {isBn ? parsedResult.doctor_name_bn : parsedResult.doctor_name_en}
                    </h2>
                  </div>

                  {parsedHighBp ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-crimson-alert/10 px-2.5 py-1 text-xs font-bold text-crimson-alert">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {isBn ? 'উচ্চ রক্তচাপ সতর্কতা' : 'High BP Alert'}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-brand/10 px-2.5 py-1 text-xs font-semibold text-teal-brand">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {isBn ? 'স্বাভাবিক' : 'Normal'}
                    </span>
                  )}
                </div>

                {/* Vitals Metrics Grid */}
                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <div
                    className={`rounded-xl border p-3 ${
                      parsedHighBp
                        ? 'border-crimson-alert/40 bg-crimson-alert/[0.04]'
                        : 'border-border-warm bg-alabaster'
                    }`}
                  >
                    <p className="text-[11px] font-medium text-ink-muted">
                      {isBn ? 'রক্তচাপ (BP)' : 'Blood Pressure'}
                    </p>
                    <div className="mt-1 flex items-baseline gap-1.5">
                      <span className="clinical-num text-base font-bold text-ink-primary">
                        {formatNum(parsedResult.parsed_data.bp, isBn)}
                      </span>
                      <span
                        className={`text-[11px] font-bold ${
                          parsedHighBp ? 'text-crimson-alert' : 'text-teal-brand'
                        }`}
                      >
                        {parsedHighBp
                          ? isBn
                            ? 'সতর্কতা'
                            : 'Alert'
                          : isBn
                            ? 'স্বাভাবিক'
                            : 'Normal'}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-border-warm bg-alabaster p-3">
                    <p className="text-[11px] font-medium text-ink-muted">
                      {isBn ? 'হিমোগ্লোবিন (Hb)' : 'Hemoglobin (Hb)'}
                    </p>
                    <p className="clinical-num mt-1 text-base font-bold text-ink-primary">
                      {formatNum(parsedResult.parsed_data.hemoglobin_g_dl, isBn)} g/dL
                    </p>
                  </div>

                  <div className="rounded-xl border border-border-warm bg-alabaster p-3">
                    <p className="text-[11px] font-medium text-ink-muted">
                      {isBn ? 'ব্লাড সুগার' : 'Blood Sugar'}
                    </p>
                    <p className="clinical-num mt-1 text-base font-bold text-ink-primary">
                      {formatNum(parsedResult.parsed_data.blood_sugar_mmol, isBn)} mmol/L
                    </p>
                  </div>

                  <div className="rounded-xl border border-border-warm bg-alabaster p-3">
                    <p className="text-[11px] font-medium text-ink-muted">
                      {isBn ? 'পরবর্তী চেকআপ' : 'Next Visit'}
                    </p>
                    <p className="clinical-num mt-1 text-xs font-bold text-ink-primary">
                      {isBn
                        ? parsedResult.parsed_data.next_visit_label_bn
                        : parsedResult.parsed_data.next_visit_label_en ||
                          parsedResult.parsed_data.next_visit_date}
                    </p>
                  </div>
                </div>

                {/* Prescribed Medicines — ONLY shown when parsed from uploaded prescription */}
                {parsedResult.parsed_data.prescribed_medicines?.length > 0 && (
                  <div className="mt-3 rounded-xl border border-teal-brand/25 bg-teal-brand/[0.04] p-3.5">
                    <p className="flex items-center gap-1.5 text-[11px] font-bold text-teal-brand">
                      <Pill className="h-3.5 w-3.5" />
                      <span>
                        {isBn
                          ? 'প্রেসক্রিপশন থেকে পাওয়া ওষুধ (শুধু ডাক্তারের লেখা)'
                          : 'Medicines Extracted from Uploaded Prescription'}
                      </span>
                    </p>
                    <ul className="mt-2 space-y-1.5">
                      {parsedResult.parsed_data.prescribed_medicines.map((med, idx) => (
                        <li
                          key={`${med.name}-${idx}`}
                          className="rounded-lg border border-border-warm bg-surface px-3 py-2 text-xs"
                        >
                          <p className="font-en font-bold text-ink-primary">{med.name}</p>
                          <p className="font-bn-body text-ink-muted">
                            {isBn ? med.timing_bn : med.timing_en}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Plain-Bangla AI Summary + Audio Playback */}
                {(parsedResult.plain_summary_bn || parsedResult.plain_summary_en) && (
                  <div className="animate-fade-slide mt-3 rounded-xl border border-teal-brand/25 bg-teal-brand/[0.05] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-brand">
                        <BookOpen className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {isBn
                            ? 'সহজ বাংলায় রিপোর্টের সারসংক্ষেপ'
                            : 'Plain-Language Report Summary'}
                        </span>
                      </span>

                      <button
                        type="button"
                        onClick={handleSpeakPlainSummary}
                        className={`touch-target inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold transition-all active:scale-[0.98] ${
                          speakingPlainSummary
                            ? 'border-terracotta bg-terracotta text-white'
                            : 'border-teal-brand/30 bg-surface text-teal-brand hover:border-teal-brand'
                        }`}
                      >
                        {speakingPlainSummary ? (
                          <VolumeX className="h-3.5 w-3.5" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {speakingPlainSummary
                            ? isBn
                              ? 'থামুন'
                              : 'Stop'
                            : isBn
                              ? 'সহজ বাংলায় শুনুন'
                              : 'Listen Summary'}
                        </span>
                      </button>
                    </div>

                    <p className="font-bn-body mt-2 text-xs leading-relaxed text-ink-primary sm:text-sm">
                      {isBn ? parsedResult.plain_summary_bn : parsedResult.plain_summary_en}
                    </p>
                  </div>
                )}

                {/* Doctor's Brief Notes */}
                <div className="mt-3 rounded-xl border border-border-warm bg-alabaster p-3.5">
                  <p className="text-[11px] font-semibold text-ink-muted">
                    {isBn ? 'ডাক্তারের সংক্ষিপ্ত নোট' : "Doctor's Brief Note"}
                  </p>
                  <p className="font-bn-body mt-1 text-xs text-ink-primary">
                    {isBn
                      ? parsedResult.parsed_data.doctor_notes_bn
                      : parsedResult.parsed_data.doctor_notes_en}
                  </p>
                </div>

                {/* High BP Alert CTA */}
                {parsedHighBp && (
                  <div className="mt-3 rounded-xl border border-crimson-alert/40 bg-crimson-alert/5 p-3.5">
                    <p className="font-bn-body text-xs font-semibold text-crimson-alert">
                      {isBn
                        ? 'এই রিপোর্টে রক্তচাপ ১৪০/৯০-এর বেশি দেখা যাচ্ছে। অনুগ্রহ করে আজই চিকিৎসকের পরামর্শ নিন।'
                        : 'Blood pressure is above 140/90 mmHg. Please consult a doctor today.'}
                    </p>
                    <a
                      href={`tel:${EMERGENCY_HOTLINE}`}
                      className="touch-target mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl bg-crimson-alert px-4 py-2.5 text-xs font-bold text-white hover:bg-crimson-alert/90"
                    >
                      <PhoneCall className="h-4 w-4" />
                      <span className="clinical-num">
                        {isBn
                          ? `চিকিৎসকের সাথে যোগাযোগ করুন (${EMERGENCY_HOTLINE_BN})`
                          : `Contact Doctor Now (${EMERGENCY_HOTLINE})`}
                      </span>
                    </a>
                  </div>
                )}

                {/* Save to Profile Button & Confirmation */}
                <div className="mt-4">
                  {saveConfirmation ? (
                    <div className="flex items-start gap-2.5 rounded-xl border border-teal-brand/30 bg-teal-brand/10 p-3.5 text-xs font-semibold text-teal-brand">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                      <span className="font-bn-body">
                        {isBn
                          ? `সংরক্ষিত হয়েছে · স্বামী ${husbandName}-এর ফোনে পরবর্তী চেকআপের রিমাইন্ডার আপডেট করা হয়েছে`
                          : `Saved · Next checkup reminder updated on ${husbandName}'s phone`}
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={savingRecord}
                      onClick={handleSaveParsedToProfile}
                      className="touch-target flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-teal-brand px-4 py-3 text-sm font-bold text-white hover:bg-teal-brand/95 disabled:opacity-70"
                    >
                      <FileCheck2 className="h-4 w-4" />
                      <span>
                        {savingRecord
                          ? isBn
                            ? 'সংরক্ষণ করা হচ্ছে...'
                            : 'Saving...'
                          : isBn
                            ? 'আমার রেকর্ডে সেভ করুন'
                            : 'Save to My Records'}
                      </span>
                    </button>
                  )}
                </div>
              </section>
            )}

            {/* Saved History List */}
            <section className="bento-card rounded-[28px] p-4 sm:p-5">
              <h3 className="font-bn-heading text-sm font-bold text-ink-primary">
                {isBn ? 'পূর্বের সংরক্ষিত রিপোর্ট ও ভাইটালস' : 'Saved Reports & Vitals History'}
              </h3>
              <div className="mt-3 space-y-2.5">
                {savedHistory.map((item) => {
                  const sys = Number(item.parsed_data?.systolic_bp || 0);
                  const dia = Number(item.parsed_data?.diastolic_bp || 0);
                  const isHigh = sys >= 140 || dia >= 90;
                  return (
                    <div
                      key={item.record_id}
                      className="rounded-2xl bg-canvas-sub p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bn-heading text-xs font-bold text-ink-primary">
                            {isBn ? item.title_bn : item.title_en}
                          </p>
                          <p className="mt-0.5 text-[11px] text-ink-muted">
                            {isBn ? item.doctor_name_bn : item.doctor_name_en}
                          </p>
                        </div>
                        <span
                          className={`clinical-num shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            isHigh
                              ? 'bg-crimson-alert/10 text-crimson-alert'
                              : 'bg-teal-brand/10 text-teal-brand'
                          }`}
                        >
                          BP {formatNum(item.parsed_data?.bp, isBn)}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-ink-muted">
                        <span className="clinical-num">
                          Hb: {formatNum(item.parsed_data?.hemoglobin_g_dl, isBn)} g/dL
                        </span>
                        <span className="clinical-num">
                          {isBn ? 'পরবর্তী: ' : 'Next: '}
                          {isBn
                            ? item.parsed_data?.next_visit_label_bn
                            : item.parsed_data?.next_visit_date}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
            </div>
          </div>
        )}

        {/* TAB 2: ANC & Newborn EPI Schedule Tracker */}
        {activeTab === 'schedule' && (
          <div className="space-y-4">
            {/* Segmented Toggle: ANC vs EPI */}
            <div className="grid max-w-md grid-cols-2 gap-1.5 rounded-full border border-rose-coral/15 bg-surface p-1 shadow-hairline">
              <button
                type="button"
                onClick={() => setScheduleType('ANC')}
                className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-full px-3 text-xs font-bold transition-all ${
                  scheduleType === 'ANC'
                    ? 'bg-rose-coral text-white'
                    : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>{isBn ? 'গর্ভকালীন চেকআপ (ANC)' : 'Antenatal Checkups'}</span>
              </button>
              <button
                type="button"
                onClick={() => setScheduleType('EPI')}
                className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-full px-3 text-xs font-bold transition-all ${
                  scheduleType === 'EPI'
                    ? 'bg-rose-coral text-white'
                    : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                <Syringe className="h-3.5 w-3.5" />
                <span>{isBn ? 'নবজাতকের টিকা (EPI)' : 'Newborn Vaccines (EPI)'}</span>
              </button>
            </div>

            {scheduleLoading ? (
              <div className="bento-card flex items-center justify-center gap-2 rounded-[26px] p-6 text-sm text-ink-muted">
                <Loader2 className="h-4 w-4 animate-spin text-accent-text" />
                <span>{isBn ? 'তালিকা লোড হচ্ছে...' : 'Loading schedules...'}</span>
              </div>
            ) : (
              <div className="grid gap-3.5 md:grid-cols-2">
                {activeScheduleList.map((item) => {
                  const isCompleted = item.status === 'completed';
                  const isMissed = item.status === 'missed';

                  return (
                    <article
                      key={item.id}
                      className="animate-fade-slide bento-card rounded-[26px] p-4 sm:p-5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-bn-heading text-sm font-bold text-ink-primary">
                            {isBn ? item.title_bn : item.title_en}
                          </h3>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                            <span className="clinical-num inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5 text-terracotta" />
                              {isBn ? item.date_label_bn : item.due_date}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-teal-brand" />
                              {isBn ? item.facility_bn : item.facility_en}
                            </span>
                          </div>
                        </div>

                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            isCompleted
                              ? 'bg-teal-brand/10 text-teal-brand'
                              : isMissed
                                ? 'bg-crimson-alert/10 text-crimson-alert'
                                : 'bg-terracotta/15 text-terracotta'
                          }`}
                        >
                          {isCompleted
                            ? isBn
                              ? 'সম্পন্ন'
                              : 'Completed'
                            : isMissed
                              ? isBn
                                ? 'মিসড'
                                : 'Missed'
                              : isBn
                                ? 'আসন্ন'
                                : 'Upcoming'}
                        </span>
                      </div>

                      {(item.description_bn || item.description_en) && (
                        <p className="font-bn-body mt-2.5 text-xs text-ink-muted">
                          {isBn ? item.description_bn : item.description_en}
                        </p>
                      )}

                      {!isCompleted && (
                        <div className="mt-3 flex items-center gap-2 rounded-xl border border-teal-brand/20 bg-teal-brand/[0.05] px-3 py-2 text-[11px] font-medium text-teal-brand">
                          <span className="h-2 w-2 shrink-0 rounded-full bg-teal-brand" />
                          <span>
                            {isBn
                              ? `চেকআপের আগে স্বামী ${husbandName}-এর ফোনে SMS রিমাইন্ডার যাবে`
                              : `SMS reminder will be sent to ${husbandName}'s phone before this visit`}
                          </span>
                        </div>
                      )}

                      <div className="mt-3 border-t border-border-warm pt-3">
                        <button
                          type="button"
                          disabled={updatingScheduleId === item.id}
                          onClick={() => handleToggleScheduleStatus(item)}
                          className={`touch-target flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors active:scale-[0.99] disabled:opacity-60 ${
                            isCompleted
                              ? 'border-border-warm bg-alabaster text-ink-muted hover:border-ink-primary'
                              : 'border-teal-brand bg-teal-brand/10 text-teal-brand hover:bg-teal-brand hover:text-white'
                          }`}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          <span>
                            {isCompleted
                              ? isBn
                                ? 'সম্পন্ন হয়েছে (আসন্ন-তে ফিরিয়ে নিন)'
                                : 'Completed (Undo)'
                              : isBn
                                ? 'সম্পন্ন হিসেবে চিহ্নিত করুন'
                                : 'Mark as Completed'}
                          </span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </MotherLayout>
  );
}
