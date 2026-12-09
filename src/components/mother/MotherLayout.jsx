import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, BookOpen, FileText, Home, Mic, Moon, PhoneCall, Sun } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import SosModal from '../SosModal';

export default function MotherLayout({ children }) {
  const { language, toggleLanguage, theme, toggleTheme } = useApp();
  const [sosOpen, setSosOpen] = useState(false);
  const location = useLocation();
  const isBn = language === 'bn';

  const isHome = location.pathname === '/mother';
  const isChat = location.pathname === '/mother/chat';
  const isRecords = location.pathname === '/mother/records';

  return (
    <div className="mother-canvas min-h-screen text-ink-primary flex flex-col">
      {/* Warm Blush Frosted Header */}
      <header className="sticky top-0 z-40 border-b border-rose-coral/12 bg-alabaster/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Link
              to="/"
              aria-label={isBn ? 'মূল পাতায় ফিরে যান' : 'Back to landing'}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-rose-coral/15 bg-surface text-ink-primary transition-all hover:border-rose-coral hover:text-accent-text active:scale-[0.96]"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <Link to="/mother" className="group flex items-center gap-2">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-2xl bg-rose-coral text-white transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                >
                  <path d="M12 20.5s-7-4.35-7-10.1a4.2 4.2 0 0 1 7-3.1 4.2 4.2 0 0 1 7 3.1c0 5.75-7 10.1-7 10.1Z" />
                </svg>
              </span>
              <span className="font-en text-base font-bold tracking-tight text-ink-primary sm:text-lg">
                MaaPath <span className="text-accent-text">AI</span>
              </span>
            </Link>
          </div>

          {/* Desktop Center Pill Navigation */}
          <nav
            aria-label={isBn ? 'মায়ের ডেস্কটপ নেভিগেশন' : 'Desktop mother navigation'}
            className="hidden items-center gap-1.5 rounded-full border border-rose-coral/15 bg-surface/90 p-1 md:flex"
          >
            <Link
              to="/mother"
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-all ${
                isHome
                  ? 'bg-rose-coral text-white'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              <Home className="h-4 w-4" />
              <span>{isBn ? 'হোম' : 'Home'}</span>
            </Link>

            <Link
              to="/mother/chat"
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-all ${
                isChat
                  ? 'bg-rose-coral text-white'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              <Mic className="h-4 w-4" />
              <span>{isBn ? 'কথা বলুন' : 'Voice'}</span>
            </Link>

            <Link
              to="/mother/records"
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-all ${
                isRecords
                  ? 'bg-rose-coral text-white'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              <FileText className="h-4 w-4" />
              <span>{isBn ? 'রিপোর্ট ও টিকা' : 'Reports'}</span>
            </Link>

            <Link
              to="/guide"
              className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold text-ink-muted transition-all hover:text-accent-text"
            >
              <BookOpen className="h-4 w-4" />
              <span>{isBn ? 'গাইড' : 'Guide'}</span>
            </Link>
          </nav>

          {/* Right Controls: Theme Toggle + Language Pill Toggle + Desktop SOS */}
          <div className="flex items-center gap-2">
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
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border-warm bg-surface text-terracotta transition-all hover:border-rose-coral active:scale-[0.97]"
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
              aria-label={isBn ? 'Switch to English' : 'বাংলায় দেখুন'}
              className="inline-flex h-9 items-center rounded-full border border-rose-coral/15 bg-surface px-3 text-xs font-semibold text-ink-primary transition-all hover:border-rose-coral active:scale-[0.97]"
            >
              <span className={isBn ? 'text-accent-text' : 'text-ink-muted'}>বাংলা</span>
              <span className="mx-1.5 text-border-warm">/</span>
              <span className={!isBn ? 'font-en text-accent-text' : 'font-en text-ink-muted'}>
                EN
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSosOpen(true)}
              className="hidden h-9 items-center gap-1.5 rounded-full bg-crimson-alert px-3.5 text-xs font-bold text-white transition-all hover:bg-crimson-alert/90 active:scale-[0.97] md:inline-flex"
            >
              <span className="h-2 w-2 rounded-full bg-white animate-heartbeat" aria-hidden="true" />
              <PhoneCall className="h-3.5 w-3.5" />
              <span className="clinical-num">{isBn ? 'SOS · ১৬২৬৩' : 'SOS · 16263'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area: Spacious breathing room */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-5 sm:px-6 md:pb-12 md:pt-7">
        {children}
      </main>

      {/* Mobile-Only Floating Rounded Sanctuary Bottom Dock */}
      <nav
        aria-label={isBn ? 'মায়ের মোবাইল নেভিগেশন' : 'Mobile mother navigation'}
        className="fixed bottom-3 left-3 right-3 z-30 md:hidden"
      >
        <div className="grid min-h-[64px] grid-cols-4 items-center gap-1 rounded-[24px] border border-rose-coral/15 bg-surface/95 p-1.5 backdrop-blur-md shadow-[0_10px_28px_-8px_rgba(20,184,166,0.22)]">
          <Link
            to="/mother"
            className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-2 text-[11px] font-semibold transition-all active:scale-[0.96] ${
              isHome
                ? 'bg-blush-tint text-accent-text'
                : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            <Home className={`h-5 w-5 ${isHome ? 'stroke-[2.3]' : ''}`} />
            <span>{isBn ? 'হোম' : 'Home'}</span>
          </Link>

          <Link
            to="/mother/chat"
            className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-2 text-[11px] font-semibold transition-all active:scale-[0.96] ${
              isChat
                ? 'bg-blush-tint text-accent-text'
                : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            <Mic className={`h-5 w-5 ${isChat ? 'stroke-[2.3]' : ''}`} />
            <span>{isBn ? 'কথা বলুন' : 'Voice'}</span>
          </Link>

          <Link
            to="/mother/records"
            className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-2 text-[11px] font-semibold transition-all active:scale-[0.96] ${
              isRecords
                ? 'bg-blush-tint text-accent-text'
                : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            <FileText className={`h-5 w-5 ${isRecords ? 'stroke-[2.3]' : ''}`} />
            <span>{isBn ? 'রিপোর্ট ও টিকা' : 'Records'}</span>
          </Link>

          <button
            type="button"
            onClick={() => setSosOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 rounded-2xl bg-crimson-alert/10 py-2 text-[11px] font-bold text-crimson-alert transition-all hover:bg-crimson-alert/15 active:scale-[0.96]"
          >
            <PhoneCall className="h-5 w-5" />
            <span>{isBn ? 'জরুরি SOS' : 'SOS'}</span>
          </button>
        </div>
      </nav>

      <SosModal isOpen={sosOpen} onClose={() => setSosOpen(false)} />
    </div>
  );
}
