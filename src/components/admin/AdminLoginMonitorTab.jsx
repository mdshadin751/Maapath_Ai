import { useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  Loader2,
  LogIn,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatNum, toBnDigits } from '../../utils/locale';

function formatLoginTime(iso, isBn) {
  if (!iso) return isBn ? 'এখনো লগইন করেননি' : 'Not logged in yet';
  try {
    const dt = new Date(iso);
    return dt.toLocaleString(isBn ? 'bn-BD' : 'en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function AdminLoginMonitorTab({ overview, loading, onRefresh }) {
  const { language } = useApp();
  const isBn = language === 'bn';
  const [query, setQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const summary = overview?.summary || {
    logged_in_count: 0,
    logged_in_mothers_count: 0,
    total_registered_mothers: 0,
    total_login_events: 0,
    red_risk_count: 0,
    yellow_risk_count: 0,
    green_risk_count: 0,
  };

  const activeSessions = overview?.active_sessions || [];
  const registeredAccounts = overview?.registered_accounts || [];

  const filteredMothers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return registeredAccounts;
    return registeredAccounts.filter(
      (m) =>
        (m.name || '').toLowerCase().includes(q) ||
        (m.mother_id || '').toLowerCase().includes(q) ||
        (m.phone || '').toLowerCase().includes(q) ||
        (m.area || '').toLowerCase().includes(q)
    );
  }, [registeredAccounts, query]);

  const handleManualRefresh = async () => {
    if (!onRefresh) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  if (loading && !overview) {
    return (
      <div className="bento-card flex items-center justify-center gap-2 rounded-[26px] p-10 text-sm text-ink-muted">
        <Loader2 className="h-5 w-5 animate-spin text-accent-text" />
        <span>{isBn ? 'লগইন তথ্য লোড হচ্ছে...' : 'Loading login status...'}</span>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* KPI Overview Row */}
      <section className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bento-blush rounded-[26px] p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-accent-text shadow-hairline">
              <UserCheck className="h-5 w-5" />
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 text-[11px] font-bold text-accent-text">
              <span className="h-2 w-2 rounded-full bg-rose-coral animate-heartbeat" />
              {isBn ? 'লাইভ' : 'Live'}
            </span>
          </div>
          <p className="mt-3 text-xs font-semibold text-ink-muted">
            {isBn ? 'এখন লগইন আছেন' : 'Currently Logged In'}
          </p>
          <p className="clinical-num mt-1 text-3xl font-bold text-ink-primary">
            {formatNum(summary.logged_in_count, isBn)}{' '}
            <span className="text-base font-semibold text-ink-muted">
              {isBn ? 'জন' : 'users'}
            </span>
          </p>
        </div>

        <div className="bento-card rounded-[26px] p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blush-tint text-accent-text">
              <Users className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs font-semibold text-ink-muted">
            {isBn ? 'লগইনকৃত মা' : 'Logged-In Mothers'}
          </p>
          <p className="clinical-num mt-1 text-3xl font-bold text-ink-primary">
            {formatNum(summary.logged_in_mothers_count, isBn)}{' '}
            <span className="text-base font-semibold text-ink-muted">
              {isBn ? 'জন' : ''}
            </span>
          </p>
        </div>

        <div className="bento-card rounded-[26px] p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-canvas-sub text-ink-primary">
              <ShieldCheck className="h-5 w-5 text-accent-text" />
            </span>
          </div>
          <p className="mt-3 text-xs font-semibold text-ink-muted">
            {isBn ? 'মোট নিবন্ধিত মা' : 'Total Registered Mothers'}
          </p>
          <p className="clinical-num mt-1 text-3xl font-bold text-ink-primary">
            {formatNum(summary.total_registered_mothers, isBn)}{' '}
            <span className="text-base font-semibold text-ink-muted">
              {isBn ? 'জন' : ''}
            </span>
          </p>
        </div>

        <div className="bento-card rounded-[26px] p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-canvas-sub text-accent-text">
              <LogIn className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs font-semibold text-ink-muted">
            {isBn ? 'মোট লগইন সেশন' : 'Total Login Sessions'}
          </p>
          <p className="clinical-num mt-1 text-3xl font-bold text-ink-primary">
            {formatNum(summary.total_login_events, isBn)}{' '}
            <span className="text-base font-semibold text-ink-muted">
              {isBn ? 'বার' : ''}
            </span>
          </p>
        </div>
      </section>

      {/* Active Logged-In Sessions */}
      <section className="bento-card rounded-[28px] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-bn-heading text-base font-bold text-ink-primary">
              {isBn ? 'বর্তমানে লগইন করা ইউজারদের তালিকা' : 'Currently Logged-In Users'}
            </h2>
            <p className="text-xs text-ink-muted">
              {isBn
                ? 'OTP যাচাই বা নিবন্ধনের মাধ্যমে যুক্ত হওয়া সক্রিয় অ্যাকাউন্টসমূহ'
                : 'Active accounts authenticated via OTP or registration'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-full border border-rose-coral/20 bg-surface px-3.5 py-2 text-xs font-bold text-accent-text transition-all hover:bg-blush-tint active:scale-95 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{isBn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>

        {activeSessions.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-border-warm bg-canvas-sub p-5 text-center text-xs text-ink-muted">
            {isBn
              ? 'এখনো কোনো ইউজার OTP দিয়ে লগইন করেননি। কোনো মা লগইন করলে এখানে সরাসরি দেখা যাবে।'
              : 'No active login sessions recorded yet. New OTP logins and registrations will appear here.'}
          </div>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {activeSessions.map((sess) => (
              <div
                key={`${sess.role}-${sess.id}`}
                className="rounded-2xl border border-border-warm bg-canvas-sub p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bn-heading text-sm font-bold text-ink-primary">
                      {sess.name}
                    </p>
                    {sess.mother_id && (
                      <p className="clinical-num text-[11px] font-semibold text-ink-muted">
                        {sess.mother_id}
                      </p>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-blush-tint px-2.5 py-0.5 text-[11px] font-bold text-accent-text">
                    <CheckCircle2 className="h-3 w-3" />
                    {sess.role === 'admin'
                      ? isBn
                        ? 'অ্যাডমিন'
                        : 'Admin'
                      : isBn
                        ? 'মা (সক্রিয়)'
                        : 'Mother (Active)'}
                  </span>
                </div>

                <div className="mt-2.5 space-y-1 text-xs text-ink-muted">
                  <p className="clinical-num flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-accent-text" />
                    <span>{formatNum(sess.phone, isBn)}</span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-accent-text" />
                    <span>{sess.area}</span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-accent-text" />
                    <span>{formatLoginTime(sess.logged_in_at, isBn)}</span>
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Registered Mothers Roster */}
      <section className="bento-card rounded-[28px] p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-bn-heading text-base font-bold text-ink-primary">
              {isBn ? 'সকল নিবন্ধিত মায়েদের অ্যাকাউন্ট' : 'All Registered Mother Accounts'}
            </h2>
            <p className="text-xs text-ink-muted">
              {isBn
                ? `মোট ${toBnDigits(registeredAccounts.length)} জন মা সিস্টেমে নিবন্ধিত আছেন`
                : `${registeredAccounts.length} registered mothers in system`}
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isBn ? 'নাম, ফোন বা ID খুঁজুন...' : 'Search name, phone, or ID...'}
              className="h-10 w-full rounded-full border border-border-warm bg-canvas-sub pl-10 pr-4 text-xs text-ink-primary placeholder:text-ink-muted focus:border-rose-coral focus:bg-surface focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-border-warm text-[11px] font-bold uppercase text-ink-muted">
                <th className="py-2.5 pr-3">{isBn ? 'নাম ও ID' : 'Name & ID'}</th>
                <th className="py-2.5 pr-3">{isBn ? 'ফোন' : 'Phone'}</th>
                <th className="py-2.5 pr-3">{isBn ? 'সপ্তাহ / এলাকা' : 'Week / Area'}</th>
                <th className="py-2.5 pr-3">{isBn ? 'ভাইটালস ও ঝুঁকি' : 'Vitals & Risk'}</th>
                <th className="py-2.5">{isBn ? 'লগইন অবস্থা' : 'Login Status'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-warm/60">
              {filteredMothers.map((m) => {
                const isRed = m.risk_level === 'RED';
                const isYellow = m.risk_level === 'YELLOW';
                return (
                  <tr key={m.mother_id} className="hover:bg-canvas-sub/60">
                    <td className="py-3 pr-3">
                      <p className="font-bn-heading font-bold text-ink-primary">{m.name}</p>
                      <p className="clinical-num text-[11px] text-ink-muted">{m.mother_id}</p>
                    </td>
                    <td className="clinical-num py-3 pr-3 font-medium text-ink-primary">
                      {formatNum(m.phone, isBn)}
                    </td>
                    <td className="py-3 pr-3 text-ink-muted">
                      <p className="clinical-num font-semibold text-ink-primary">
                        {formatNum(m.gestational_week, isBn)} {isBn ? 'সপ্তাহ' : 'w'}
                      </p>
                      <p>{m.area}</p>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="clinical-num rounded-md border border-border-warm bg-canvas-sub px-2 py-0.5 font-semibold">
                          BP {formatNum(m.bp, isBn)}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            isRed
                              ? 'bg-crimson-alert text-white'
                              : isYellow
                                ? 'bg-peach-soft text-terracotta'
                                : 'bg-blush-tint text-accent-text'
                          }`}
                        >
                          <Activity className="h-3 w-3" />
                          {m.risk_level}
                        </span>
                      </div>
                    </td>
                    <td className="py-3">
                      {m.is_logged_in ? (
                        <div>
                          <span className="inline-flex items-center gap-1 rounded-full bg-blush-tint px-2.5 py-0.5 text-[11px] font-bold text-accent-text">
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-coral" />
                            {isBn ? 'লগইন আছেন' : 'Logged In'}
                          </span>
                          <p className="mt-0.5 text-[10px] text-ink-muted">
                            {formatLoginTime(m.last_login_at, isBn)}
                          </p>
                        </div>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-canvas-sub px-2.5 py-0.5 text-[11px] font-semibold text-ink-muted">
                          {isBn ? 'নিবন্ধিত' : 'Registered'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
