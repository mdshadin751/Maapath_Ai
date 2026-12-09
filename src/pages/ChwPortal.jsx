import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  Loader2,
  MapPin,
  Moon,
  Phone,
  QrCode,
  RefreshCw,
  Search,
  Sun,
  UserPlus,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getChwPatients, getChwVisitBrief } from '../services/api';
import { DANGER_SIGNS } from '../constants/clinicalRules';
import { formatNum, toBnDigits } from '../utils/locale';
import RegisterMotherModal from '../components/chw/RegisterMotherModal';
import DigitalReferralModal from '../components/chw/DigitalReferralModal';
import UpdateVitalsModal from '../components/chw/UpdateVitalsModal';

export default function ChwPortal() {
  const {
    language,
    toggleLanguage,
    theme,
    toggleTheme,
    isOfflineMode,
    setIsOfflineMode,
    offlineQueue,
    syncOfflineQueue,
  } = useApp();
  const isBn = language === 'bn';

  const [chwProfile, setChwProfile] = useState(null);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [statusBanner, setStatusBanner] = useState('');

  const [activeFilter, setActiveFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [registerOpen, setRegisterOpen] = useState(false);
  const [referralPatient, setReferralPatient] = useState(null);
  const [vitalsPatient, setVitalsPatient] = useState(null);
  const [visitBriefs, setVisitBriefs] = useState({});

  const handleToggleVisitBrief = async (patient) => {
    const existing = visitBriefs[patient.id];
    if (existing && !existing.loading && existing.bullets_bn) {
      setVisitBriefs((prev) => ({
        ...prev,
        [patient.id]: { ...existing, open: !existing.open },
      }));
      return;
    }

    setVisitBriefs((prev) => ({
      ...prev,
      [patient.id]: { loading: true, open: true, bullets_bn: [], bullets_en: [] },
    }));

    try {
      const res = await getChwVisitBrief(patient);
      setVisitBriefs((prev) => ({
        ...prev,
        [patient.id]: {
          loading: false,
          open: true,
          bullets_bn: res.bullets_bn || [],
          bullets_en: res.bullets_en || [],
        },
      }));
    } catch {
      setVisitBriefs((prev) => ({
        ...prev,
        [patient.id]: { loading: false, open: false, bullets_bn: [], bullets_en: [] },
      }));
    }
  };

  const loadPatients = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getChwPatients();
      setChwProfile(data.chw);
      setPatients(data.patients || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  const handleSyncNow = async () => {
    if (syncing || offlineQueue.length === 0) return;
    setSyncing(true);
    try {
      await syncOfflineQueue();
      setIsOfflineMode(false);
      await loadPatients();
      setStatusBanner(
        isBn
          ? 'সব তথ্য সফলভাবে সার্ভারে সিঙ্ক হয়েছে'
          : 'All offline records have been synced to the server successfully'
      );
    } finally {
      setSyncing(false);
    }
  };

  const handleRegistered = async ({ mode, name }) => {
    if (mode === 'offline') {
      setStatusBanner(
        isBn
          ? `${name}-এর তথ্য অফলাইন কিউতে সেভ হয়েছে (ইন্টারনেট এলে সিঙ্ক হবে)`
          : `${name} saved to offline device queue`
      );
    } else {
      await loadPatients();
      setStatusBanner(
        isBn
          ? `${name}-এর নিবন্ধন সফলভাবে সম্পন্ন হয়েছে`
          : `${name} registered and triaged successfully`
      );
    }
  };

  const handleVitalsUpdated = (updatedPatient) => {
    if (!updatedPatient) return;
    setPatients((prev) =>
      prev.map((p) => (p.id === updatedPatient.id ? updatedPatient : p))
    );
    setStatusBanner(
      isBn
        ? `${updatedPatient.name_bn}-এর ভাইটালস আপডেট হয়েছে (ঝুঁকি: ${updatedPatient.triage_level})`
        : `Updated vitals for ${updatedPatient.name_en} (Triage: ${updatedPatient.triage_level})`
    );
  };

  const kpis = useMemo(() => {
    const total = patients.length;
    const red = patients.filter((p) => p.triage_level === 'RED').length;
    const yellow = patients.filter((p) => p.triage_level === 'YELLOW').length;
    const missed = patients.filter((p) => p.missed_checkup).length;
    return { total, red, yellow, missed };
  }, [patients]);

  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return patients.filter((p) => {
      if (activeFilter === 'RED' && p.triage_level !== 'RED') return false;
      if (activeFilter === 'YELLOW' && p.triage_level !== 'YELLOW') return false;
      if (activeFilter === 'GREEN' && p.triage_level !== 'GREEN') return false;
      if (activeFilter === 'MISSED' && !p.missed_checkup) return false;

      if (!q) return true;
      return (
        p.id.toLowerCase().includes(q) ||
        p.name_bn.toLowerCase().includes(q) ||
        p.name_en.toLowerCase().includes(q) ||
        (p.upazila_bn || '').toLowerCase().includes(q)
      );
    });
  }, [patients, activeFilter, searchQuery]);

  const filterTabs = [
    {
      id: 'ALL',
      labelBn: `সবাই (${toBnDigits(kpis.total)})`,
      labelEn: `All (${kpis.total})`,
    },
    {
      id: 'RED',
      labelBn: `জরুরি ঝুঁকি (${toBnDigits(kpis.red)})`,
      labelEn: `Red (${kpis.red})`,
    },
    {
      id: 'YELLOW',
      labelBn: `সতর্কতা (${toBnDigits(kpis.yellow)})`,
      labelEn: `Yellow (${kpis.yellow})`,
    },
    {
      id: 'GREEN',
      labelBn: `স্বাভাবিক (${toBnDigits(patients.filter((p) => p.triage_level === 'GREEN').length)})`,
      labelEn: `Green (${patients.filter((p) => p.triage_level === 'GREEN').length})`,
    },
    {
      id: 'MISSED',
      labelBn: `চেকআপ মিসড (${toBnDigits(kpis.missed)})`,
      labelEn: `Missed (${kpis.missed})`,
    },
  ];

  const resolveDangerSignTitle = (id) => {
    const found = DANGER_SIGNS.find((s) => s.id === id);
    if (!found) return id;
    return isBn ? found.title_bn : found.title_en;
  };

  return (
    <div className="mother-canvas min-h-screen text-ink-primary">
      {/* Top CHW Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-rose-coral/12 bg-alabaster/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              aria-label={isBn ? 'হোমে ফিরে যান' : 'Back to landing'}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-rose-coral/15 bg-surface text-ink-primary hover:border-rose-coral hover:text-accent-text"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <p className="font-bn-heading text-sm font-bold text-ink-primary sm:text-base">
                <span className="font-en text-accent-text">MaaPath</span> ·{' '}
                {isBn ? 'স্বাস্থ্যকর্মী পোর্টাল' : 'CHW Field Portal'}
              </p>
              <p className="text-xs text-ink-muted">
                {chwProfile
                  ? `${isBn ? chwProfile.name_bn : chwProfile.name_en} · ${
                      isBn ? chwProfile.area_bn : chwProfile.area_en
                    }`
                  : isBn
                    ? 'লোড হচ্ছে...'
                    : 'Loading...'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Online / Offline Simulator Toggle */}
            <button
              type="button"
              onClick={() => setIsOfflineMode((prev) => !prev)}
              aria-pressed={isOfflineMode}
              className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors ${
                isOfflineMode
                  ? 'border-terracotta bg-peach-soft text-ink-primary'
                  : 'border-teal-brand/25 bg-sage text-teal-brand'
              }`}
            >
              {isOfflineMode ? (
                <>
                  <WifiOff className="h-3.5 w-3.5 text-terracotta" />
                  <span>{isBn ? 'অফলাইন মোড' : 'Offline Mode'}</span>
                </>
              ) : (
                <>
                  <Wifi className="h-3.5 w-3.5" />
                  <span>{isBn ? 'অনলাইন' : 'Online'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark'
                  ? isBn
                    ? 'হোয়াইট মোডে দেখুন'
                    : 'Switch to light mode'
                  : isBn
                    ? 'ডার্ক মোডে দেখুন'
                    : 'Switch to dark mode'
              }
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border-warm bg-surface text-terracotta transition-all hover:border-rose-coral"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4 text-ink-primary" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex h-10 items-center rounded-full border border-rose-coral/15 bg-surface px-3.5 text-xs font-semibold text-ink-primary hover:border-rose-coral"
            >
              <span className={isBn ? 'text-accent-text' : 'text-ink-muted'}>বাংলা</span>
              <span className="mx-1.5 text-border-warm">/</span>
              <span className={!isBn ? 'font-en text-accent-text' : 'font-en text-ink-muted'}>
                EN
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        {/* Offline Status & Sync Banner */}
        {(isOfflineMode || offlineQueue.length > 0) && (
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-terracotta/40 bg-terracotta/10 px-4 py-3.5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5">
              <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-terracotta" />
              <div>
                <p className="font-bn-heading text-sm font-bold text-ink-primary">
                  {isOfflineMode
                    ? isBn
                      ? 'অফলাইন মোড চালু · নতুন নিবন্ধন ও তথ্য ফোনে সংরক্ষিত হচ্ছে (নেট এলে সিঙ্ক হবে)'
                      : 'Offline Mode Active · New registrations are saving locally to your phone'
                    : isBn
                      ? 'অফলাইনে সংরক্ষিত তথ্য সিঙ্কের জন্য প্রস্তুত'
                      : 'Offline records ready to sync'}
                </p>
                <p className="clinical-num mt-0.5 text-xs font-semibold text-ink-muted">
                  {isBn
                    ? `পেন্ডিং রেকর্ড: ${toBnDigits(offlineQueue.length)}টি (ফোনে সুরক্ষিত)`
                    : `Pending records in localStorage: ${offlineQueue.length}`}
                </p>
              </div>
            </div>

            {offlineQueue.length > 0 && (
              <button
                type="button"
                disabled={syncing}
                onClick={handleSyncNow}
                className="touch-target inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-brand px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-brand/95 disabled:opacity-65"
              >
                <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
                <span>
                  {syncing
                    ? isBn
                      ? 'সিঙ্ক হচ্ছে...'
                      : 'Syncing...'
                    : isBn
                      ? 'এখনই সিঙ্ক করুন (Sync Now)'
                      : 'Sync Now'}
                </span>
              </button>
            )}
          </div>
        )}

        {/* Sync / Action Confirmation Banner */}
        {statusBanner && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-teal-brand/30 bg-teal-brand/10 px-4 py-3 text-xs font-semibold text-teal-brand">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {statusBanner}
            </span>
            <button
              type="button"
              onClick={() => setStatusBanner('')}
              className="underline"
            >
              {isBn ? 'বন্ধ করুন' : 'Dismiss'}
            </button>
          </div>
        )}

        {/* 4 Field Summary KPI Cards + Primary Registration CTA */}
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="bento-card rounded-[24px] p-4">
            <p className="text-xs font-medium text-ink-muted">
              {isBn ? 'মোট নিবন্ধিত মা' : 'Registered Mothers'}
            </p>
            <p className="clinical-num mt-1 text-2xl font-bold text-ink-primary">
              {formatNum(kpis.total, isBn)} {isBn ? 'জন' : ''}
            </p>
          </div>

          <div className="bento-card rounded-[24px] border-crimson-alert/30 p-4">
            <p className="text-xs font-medium text-crimson-alert">
              {isBn ? 'জরুরি ঝুঁকি (Red)' : 'High Risk (Red)'}
            </p>
            <p className="clinical-num mt-1 text-2xl font-bold text-crimson-alert">
              {formatNum(kpis.red, isBn)} {isBn ? 'জন' : ''}
            </p>
          </div>

          <div className="bento-card rounded-[24px] p-4">
            <p className="text-xs font-medium text-ink-muted">
              {isBn ? 'সতর্ক পর্যবেক্ষণ (Yellow)' : 'Moderate (Yellow)'}
            </p>
            <p className="clinical-num mt-1 text-2xl font-bold text-terracotta">
              {formatNum(kpis.yellow, isBn)} {isBn ? 'জন' : ''}
            </p>
          </div>

          <div className="bento-card rounded-[24px] p-4">
            <p className="text-xs font-medium text-ink-muted">
              {isBn ? 'চেকআপ মিসড (Missed)' : 'Missed ANC'}
            </p>
            <p className="clinical-num mt-1 text-2xl font-bold text-ink-primary">
              {formatNum(kpis.missed, isBn)} {isBn ? 'জন' : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setRegisterOpen(true)}
            className="touch-target flex min-h-[76px] items-center justify-center gap-2 rounded-[24px] bg-teal-brand px-4 py-3 text-center text-sm font-bold text-white shadow-[0_10px_24px_-8px_rgba(232,93,117,0.4)] transition-all hover:bg-rose-coral sm:col-span-2 lg:col-span-1"
          >
            <UserPlus className="h-5 w-5 shrink-0" />
            <span>
              {isBn ? '+ নতুন মা নিবন্ধন করুন (৬০ সেকেন্ড)' : '+ Register Mother (60s)'}
            </span>
          </button>
        </section>

        {/* Filter Pills + Search */}
        <section className="bento-card rounded-[26px] p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
              {filterTabs.map((tab) => {
                const active = activeFilter === tab.id;
                const isRedTab = tab.id === 'RED';
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveFilter(tab.id)}
                    className={`shrink-0 rounded-full border px-4 py-2 text-xs font-bold transition-all ${
                      active
                        ? isRedTab
                          ? 'border-crimson-alert bg-crimson-alert text-white'
                          : 'border-rose-coral bg-teal-brand text-white'
                        : 'border-rose-coral/15 bg-canvas-sub text-ink-primary hover:border-rose-coral'
                    }`}
                  >
                    {isBn ? tab.labelBn : tab.labelEn}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isBn ? 'নাম বা ID (MP-BD-...) দিয়ে খুঁজুন' : 'Search by name or ID...'
                }
                className="h-10 w-full rounded-full border border-rose-coral/15 bg-canvas-sub pl-10 pr-4 text-xs text-ink-primary placeholder:text-ink-muted focus:border-rose-coral focus:bg-surface focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Patient Roster Cards */}
        {loading ? (
          <div className="bento-card flex items-center justify-center gap-2 rounded-[26px] p-8 text-sm text-ink-muted">
            <Loader2 className="h-5 w-5 animate-spin text-accent-text" />
            <span>{isBn ? 'মায়েদের তালিকা লোড হচ্ছে...' : 'Loading mother roster...'}</span>
          </div>
        ) : filteredPatients.length === 0 ? (
          <div className="bento-card rounded-[26px] p-8 text-center text-sm text-ink-muted">
            {isBn
              ? 'এই ফিল্টার বা সার্চে কোনো মায়ের তথ্য পাওয়া যায়নি।'
              : 'No mothers match the selected filter or search query.'}
          </div>
        ) : (
          <section className="grid gap-4 md:grid-cols-2">
            {filteredPatients.map((patient, idx) => {
              const isRed = patient.triage_level === 'RED';
              const isYellow = patient.triage_level === 'YELLOW';
              const briefState = visitBriefs[patient.id];
              const briefBullets = isBn
                ? briefState?.bullets_bn || []
                : briefState?.bullets_en || [];

              return (
                <article
                  key={patient.id}
                  style={{ animationDelay: `${Math.min(idx, 7) * 55}ms` }}
                  className={`animate-fade-slide bento-card flex flex-col justify-between rounded-[28px] p-4 sm:p-5 ${
                    isRed ? 'border-crimson-alert/40' : ''
                  }`}
                >
                  <div>
                    {/* Top Row: Name + Triage Badge */}
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-bn-heading text-base font-bold text-ink-primary">
                            {isBn ? patient.name_bn : patient.name_en}
                          </h2>
                          <span className="clinical-num rounded-md bg-alabaster px-2 py-0.5 text-[11px] font-semibold text-ink-muted border border-border-warm">
                            {patient.id}
                          </span>
                        </div>
                        <p className="clinical-num mt-1 text-xs text-ink-muted">
                          {isBn
                            ? `বয়স ${toBnDigits(patient.age)} · ${toBnDigits(patient.gestational_weeks)} সপ্তাহ · রক্ত ${patient.blood_group || 'B+'}`
                            : `Age ${patient.age} · ${patient.gestational_weeks}w · Blood ${patient.blood_group || 'B+'}`}
                        </p>
                      </div>

                      <span
                        className={`clinical-num shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
                          isRed
                            ? 'bg-crimson-alert text-white'
                            : isYellow
                              ? 'bg-terracotta/20 text-ink-primary border border-terracotta/40'
                              : 'bg-teal-brand/10 text-teal-brand'
                        }`}
                      >
                        {patient.triage_level}
                      </span>
                    </div>

                    {/* Area & Caregiver Contact */}
                    <div className="mt-3 space-y-1.5 rounded-xl border border-border-warm bg-alabaster p-3 text-xs">
                      <p className="flex items-center gap-1.5 text-ink-primary">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-brand" />
                        <span>{isBn ? patient.upazila_bn : patient.upazila_en}</span>
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-ink-muted">
                          {isBn ? 'স্বামী/অভিভাবক: ' : 'Guardian: '}
                          <span className="font-semibold text-ink-primary">
                            {isBn
                              ? patient.husband_name_bn
                              : patient.husband_name_en || patient.husband_name_bn}
                          </span>
                        </span>
                        <a
                          href={`tel:${patient.husband_phone || patient.phone}`}
                          className="clinical-num inline-flex items-center gap-1 font-semibold text-teal-brand hover:underline"
                        >
                          <Phone className="h-3 w-3" />
                          {formatNum(patient.husband_phone || patient.phone, isBn)}
                        </a>
                      </div>
                    </div>

                    {/* Vitals & Alerts */}
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                      <span className="clinical-num rounded-lg border border-border-warm bg-surface px-2.5 py-1 font-semibold">
                        BP: {formatNum(patient.bp, isBn)}
                      </span>
                      <span className="clinical-num rounded-lg border border-border-warm bg-surface px-2.5 py-1 font-semibold">
                        Hb: {formatNum(patient.hemoglobin_g_dl, isBn)} g/dL
                      </span>
                      {patient.missed_checkup && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-terracotta/15 px-2.5 py-1 font-bold text-terracotta">
                          <Clock className="h-3 w-3" />
                          {isBn ? 'চেকআপ মিসড' : 'Missed ANC'}
                        </span>
                      )}
                    </div>

                    {patient.danger_signs?.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-crimson-alert">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {patient.danger_signs.map(resolveDangerSignTitle).join(', ')}
                        </span>
                      </div>
                    )}

                    {/* Expandable AI Field Visit Briefing */}
                    {briefState?.open && (
                      <div className="animate-fade-slide mt-3 rounded-xl border border-teal-brand/25 bg-teal-brand/[0.05] p-3">
                        <p className="flex items-center gap-1.5 text-[11px] font-bold text-teal-brand">
                          <ClipboardList className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {isBn ? 'ভিজিটের আগে জরুরি ব্রিফ' : 'Pre-Visit Clinical Brief'}
                          </span>
                        </p>
                        {briefState.loading ? (
                          <div className="mt-2 flex items-center gap-2 text-xs text-ink-muted">
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-brand" />
                            <span>
                              {isBn ? 'ব্রিফ তৈরি হচ্ছে...' : 'Preparing visit brief...'}
                            </span>
                          </div>
                        ) : (
                          <ul className="font-bn-body mt-1.5 space-y-1 text-xs text-ink-primary">
                            {briefBullets.map((line, bIdx) => (
                              <li key={bIdx} className="flex items-start gap-1.5 leading-relaxed">
                                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-brand" />
                                <span>{line}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Quick Actions */}
                  <div className="mt-4 space-y-2 border-t border-rose-coral/12 pt-3">
                    <button
                      type="button"
                      onClick={() => handleToggleVisitBrief(patient)}
                      aria-expanded={Boolean(briefState?.open)}
                      className={`touch-target flex min-h-[42px] w-full items-center justify-between rounded-full border px-4 py-2 text-xs font-bold transition-all active:scale-[0.99] ${
                        briefState?.open
                          ? 'border-teal-brand bg-sage text-teal-brand'
                          : 'border-teal-brand/20 bg-sage/60 text-teal-brand hover:border-teal-brand'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <ClipboardList className="h-3.5 w-3.5" />
                        <span>{isBn ? 'ভিজিট ব্রিফ' : 'Visit Brief'}</span>
                      </span>
                      {briefState?.open ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setVitalsPatient(patient)}
                        className="touch-target flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-rose-coral/15 bg-canvas-sub px-3 py-2 text-xs font-bold text-ink-primary transition-colors hover:border-rose-coral hover:text-accent-text"
                      >
                        <Activity className="h-3.5 w-3.5" />
                        <span>{isBn ? 'ভাইটালস আপডেট' : 'Update Vitals'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setReferralPatient(patient)}
                        className={`touch-target flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold text-white transition-colors ${
                          isRed
                            ? 'bg-crimson-alert hover:bg-crimson-alert/90'
                            : 'bg-teal-brand hover:bg-rose-coral'
                        }`}
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        <span>{isBn ? 'QR রেফারেল স্লিপ' : 'QR Referral Slip'}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}
      </main>

      {/* Modals */}
      <RegisterMotherModal
        isOpen={registerOpen}
        onClose={() => setRegisterOpen(false)}
        onRegistered={handleRegistered}
      />

      <UpdateVitalsModal
        isOpen={Boolean(vitalsPatient)}
        onClose={() => setVitalsPatient(null)}
        patient={vitalsPatient}
        onUpdated={handleVitalsUpdated}
      />

      <DigitalReferralModal
        isOpen={Boolean(referralPatient)}
        onClose={() => setReferralPatient(null)}
        patient={referralPatient}
      />
    </div>
  );
}
