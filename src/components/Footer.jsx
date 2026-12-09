import { Link } from 'react-router-dom';
import { ShieldCheck, PhoneCall } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function Footer() {
  const { language } = useApp();
  const isBn = language === 'bn';

  return (
    <footer className="border-t border-rose-coral/12 bg-surface">
      {/* Clinical Safety & Credibility Strip */}
      <div className="border-b border-rose-coral/10 bg-canvas-sub">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sage text-teal-brand">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <p className="font-bn-heading text-sm font-semibold text-ink-primary">
                {isBn
                  ? 'ডাক্তার-ভেরিফায়েড গাইডলাইন (WHO ও DGHS বাংলাদেশ)'
                  : 'Doctor-Verified Guidelines (WHO & DGHS Bangladesh)'}
              </p>
              <p className="font-bn-body text-xs text-ink-muted">
                {isBn
                  ? 'MaaPath AI কখনোই ওষুধ প্রেসক্রাইব করে না। কোনো বিপদচিহ্ন শনাক্ত হলে সরাসরি চিকিৎসক, নিকটস্থ হাসপাতাল ও ১৬২৬৩ হেল্পলাইনের সাথে যুক্ত করে।'
                  : 'MaaPath AI never prescribes medications. When any danger sign is detected, it immediately connects you to doctors, nearest hospitals, and 16263.'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <a
              href="tel:16263"
              className="clinical-num inline-flex items-center gap-1.5 rounded-full border border-crimson-alert/25 bg-crimson-tint px-3.5 py-1.5 text-xs font-bold text-crimson-alert hover:bg-crimson-alert hover:text-white transition-colors"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              {isBn ? '১৬২৬৩' : '16263'}
            </a>
            <a
              href="tel:999"
              className="clinical-num inline-flex items-center gap-1.5 rounded-full border border-rose-coral/20 bg-surface px-3.5 py-1.5 text-xs font-bold text-ink-primary hover:border-rose-coral transition-colors"
            >
              {isBn ? '৯৯৯' : '999'}
            </a>
          </div>
        </div>
      </div>

      {/* Minimal Footer Links */}
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <span className="font-en font-bold text-ink-primary">
            MaaPath <span className="text-accent-text">AI</span>
          </span>
          <span>·</span>
          <span>
            {isBn
              ? 'নিরাপদ মাতৃত্ব ও নবজাতকের স্বাস্থ্যসঙ্গী · বাংলাদেশ'
              : 'Maternal & Newborn Safety Navigator · Bangladesh'}
          </span>
        </div>

        <nav
          aria-label={isBn ? 'ফুটার লিংক' : 'Footer links'}
          className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-ink-muted"
        >
          <Link to="/guide" className="hover:text-accent-text">
            {isBn ? 'গর্ভকালীন গাইড' : 'Maternal Guide'}
          </Link>
          <Link to="/mother" className="hover:text-accent-text">
            {isBn ? 'মায়ের অ্যাপ' : 'Mother App'}
          </Link>
          <Link to="/chw" className="hover:text-accent-text">
            {isBn ? 'স্বাস্থ্যকর্মী (CHW)' : 'CHW Portal'}
          </Link>
          <Link to="/admin" className="hover:text-accent-text">
            {isBn ? 'ডাক্তার ও অ্যাডমিন' : 'Doctor & Admin'}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
