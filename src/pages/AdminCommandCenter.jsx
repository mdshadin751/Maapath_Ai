import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BarChart3, Cpu, Moon, ShieldCheck, Stethoscope, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  getAiOpsStatus,
  getChwPatients,
  getDoctorView,
  getPilotAnalytics,
  resolveHitlItem,
  USE_MOCK_DATA,
} from '../services/api';
import DoctorViewTab from '../components/admin/DoctorViewTab';
import AiOpsTab from '../components/admin/AiOpsTab';
import PilotAnalyticsTab from '../components/admin/PilotAnalyticsTab';

export default function AdminCommandCenter() {
  const { language, toggleLanguage, theme, toggleTheme } = useApp();
  const isBn = language === 'bn';

  const [activeTab, setActiveTab] = useState('doctor');
  const [roster, setRoster] = useState([]);
  const [selectedMotherId, setSelectedMotherId] = useState('MP-BD-2026-0388');
  const [doctorView, setDoctorView] = useState(null);
  const [doctorLoading, setDoctorLoading] = useState(true);

  const [aiOps, setAiOps] = useState(null);
  const [aiOpsLoading, setAiOpsLoading] = useState(true);

  const [analytics, setAnalytics] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    getChwPatients().then((data) => {
      if (mounted && data?.patients) {
        setRoster(data.patients);
      }
    });
    getAiOpsStatus().then((data) => {
      if (mounted) {
        setAiOps(data);
        setAiOpsLoading(false);
      }
    });
    getPilotAnalytics().then((data) => {
      if (mounted) {
        setAnalytics(data);
        setAnalyticsLoading(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    setDoctorLoading(true);
    getDoctorView(selectedMotherId).then((data) => {
      if (mounted) {
        setDoctorView(data);
        setDoctorLoading(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, [selectedMotherId]);

  const handleResolveHitl = useCallback(async (hitlId, decision) => {
    await resolveHitlItem(hitlId, decision);
    const updated = await getAiOpsStatus();
    setAiOps(updated);
  }, []);

  const handleInspectMother = useCallback((motherId) => {
    setSelectedMotherId(motherId);
    setActiveTab('doctor');
  }, []);

  const tabs = [
    {
      id: 'doctor',
      icon: Stethoscope,
      labelBn: 'ডাক্তার ৩৬০° ভিউ',
      labelEn: 'Doctor 360° View',
    },
    {
      id: 'ai-ops',
      icon: Cpu,
      labelBn: 'AI এজেন্ট ও সেফটি অপস',
      labelEn: 'AI Agents & Safety Ops',
    },
    {
      id: 'analytics',
      icon: BarChart3,
      labelBn: 'সাভার পাইলট অ্যানালিটিক্স',
      labelEn: 'Savar Pilot Analytics',
    },
  ];

  return (
    <div className="mother-canvas min-h-screen text-ink-primary">
      {/* Top Clinical Command Header */}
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
                {isBn ? 'ক্লিনিক্যাল ও AI কমান্ড সেন্টার' : 'Clinical & AI Command Center'}
              </p>
              <p className="text-xs text-ink-muted">
                {isBn
                  ? 'ডা. ফারহানা ইয়াসমিন · সাভার উপজেলা স্বাস্থ্য কমপ্লেক্স'
                  : 'Dr. Farhana Yasmin · Savar Upazila Health Complex'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-teal-brand/20 bg-sage px-3 py-1 text-xs font-semibold text-teal-brand sm:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5" />
              Deterministic Safety: Active
            </span>

            <span className="clinical-num rounded-full border border-rose-coral/15 bg-surface px-2.5 py-1 text-[11px] font-bold text-ink-muted">
              {USE_MOCK_DATA ? 'Mock Mode' : 'Live API'}
            </span>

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
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border-warm bg-surface text-terracotta transition-all hover:border-rose-coral"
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
              className="inline-flex h-9 items-center rounded-full border border-rose-coral/15 bg-surface px-3.5 text-xs font-semibold text-ink-primary hover:border-rose-coral"
            >
              <span className={isBn ? 'text-accent-text' : 'text-ink-muted'}>বাংলা</span>
              <span className="mx-1.5 text-border-warm">/</span>
              <span className={!isBn ? 'font-en text-accent-text' : 'font-en text-ink-muted'}>
                EN
              </span>
            </button>
          </div>
        </div>

        {/* 3 Clean Pill Tabs */}
        <div className="border-t border-border-warm bg-surface/75">
          <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 py-2.5 sm:px-6 no-scrollbar">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-bold transition-all sm:text-sm ${
                    active
                      ? 'border-rose-coral bg-teal-brand text-white'
                      : 'border-rose-coral/15 bg-surface text-ink-primary hover:border-rose-coral'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{isBn ? tab.labelBn : tab.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {activeTab === 'doctor' && (
          <DoctorViewTab
            roster={roster}
            selectedMotherId={selectedMotherId}
            onSelectMother={setSelectedMotherId}
            doctorView={doctorView}
            loading={doctorLoading}
          />
        )}

        {activeTab === 'ai-ops' && (
          <AiOpsTab
            aiOps={aiOps}
            loading={aiOpsLoading}
            onResolveHitl={handleResolveHitl}
            onInspectMother={handleInspectMother}
          />
        )}

        {activeTab === 'analytics' && (
          <PilotAnalyticsTab analytics={analytics} loading={analyticsLoading} />
        )}
      </main>
    </div>
  );
}
