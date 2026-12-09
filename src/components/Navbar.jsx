import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, PhoneCall, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import SosModal from './SosModal';

export default function Navbar() {
  const { language, toggleLanguage } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sosOpen, setSosOpen] = useState(false);
  const location = useLocation();
  const isBn = language === 'bn';

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#E85D75]/12 bg-[#FFF8F9]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Item 1: MaaPath AI wordmark + friendly heart/care emblem */}
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="group flex items-center gap-2.5 focus:outline-none"
          >
            <span
              aria-hidden="true"
              className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#E85D75] text-white transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
              >
                <path d="M12 20.5s-7-4.35-7-10.1a4.2 4.2 0 0 1 7-3.1 4.2 4.2 0 0 1 7 3.1c0 5.75-7 10.1-7 10.1Z" />
                <path d="M12 10.5v4" />
                <path d="M10 12.5h4" />
              </svg>
            </span>
            <span className="font-en text-lg font-bold tracking-tight text-ink-primary">
              MaaPath <span className="text-[#E85D75]">AI</span>
            </span>
          </Link>

          {/* Items 2 & 3 (Desktop Center): Pill Navigation */}
          <nav
            aria-label={isBn ? 'প্রধান নেভিগেশন' : 'Primary navigation'}
            className="hidden items-center gap-1.5 rounded-full border border-[#E85D75]/15 bg-white/90 p-1 md:flex"
          >
            <Link
              to="/#how-it-works"
              className="font-bn-body rounded-full px-4 py-1.5 text-sm font-medium text-ink-muted transition-all hover:text-[#E85D75]"
            >
              {isBn ? 'কীভাবে কাজ করে' : 'How it works'}
            </Link>
            <Link
              to="/guide"
              className={`font-bn-body rounded-full px-4 py-1.5 text-sm font-semibold transition-all ${
                location.pathname === '/guide'
                  ? 'bg-[#E85D75] text-white'
                  : 'text-ink-muted hover:text-[#E85D75]'
              }`}
            >
              {isBn ? 'গর্ভকালীন গাইড' : 'Maternal Guide'}
            </Link>
          </nav>

          {/* Items 4 & 5 (Right): Pill Language Toggle & SOS 16263 */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={toggleLanguage}
              aria-label={isBn ? 'Switch to English' : 'বাংলায় পরিবর্তন করুন'}
              className="hidden h-10 items-center rounded-full border border-[#E85D75]/15 bg-white px-3.5 text-xs font-semibold text-ink-primary transition-all hover:border-[#E85D75] active:scale-[0.97] sm:inline-flex"
            >
              <span className={isBn ? 'text-[#E85D75]' : 'text-ink-muted'}>বাংলা</span>
              <span className="mx-1.5 text-border-warm">/</span>
              <span className={!isBn ? 'font-en text-[#E85D75]' : 'font-en text-ink-muted'}>EN</span>
            </button>

            <button
              type="button"
              onClick={() => setSosOpen(true)}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-crimson-alert px-4 text-sm font-bold text-white transition-all hover:bg-crimson-alert/90 active:scale-[0.97]"
            >
              <span className="h-2 w-2 rounded-full bg-white animate-heartbeat" aria-hidden="true" />
              <PhoneCall className="h-4 w-4 shrink-0" />
              <span className="clinical-num">
                {isBn ? 'SOS · ১৬২৬৩' : 'SOS · 16263'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={isBn ? 'মেনু খুলুন' : 'Toggle menu'}
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E85D75]/15 bg-white text-ink-primary transition-colors hover:border-[#E85D75] md:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile slide-down menu */}
        {mobileMenuOpen && (
          <div className="animate-fade-slide border-t border-[#E85D75]/10 bg-white px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1.5">
              <Link
                to="/#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="touch-target flex items-center rounded-2xl px-3.5 text-sm font-medium text-ink-primary hover:bg-[#FFF8F9]"
              >
                {isBn ? 'কীভাবে কাজ করে' : 'How it works'}
              </Link>
              <Link
                to="/guide"
                onClick={() => setMobileMenuOpen(false)}
                className={`touch-target flex items-center rounded-2xl px-3.5 text-sm font-medium hover:bg-[#FFF8F9] ${
                  location.pathname === '/guide' ? 'bg-[#FFEFF2] text-[#E85D75] font-semibold' : 'text-ink-primary'
                }`}
              >
                {isBn ? 'গর্ভকালীন গাইড' : 'Maternal Guide'}
              </Link>
              <button
                type="button"
                onClick={() => {
                  toggleLanguage();
                  setMobileMenuOpen(false);
                }}
                className="touch-target mt-1 flex items-center justify-between rounded-2xl border border-[#E85D75]/15 bg-[#FFF8F9] px-3.5 text-sm font-medium text-ink-primary"
              >
                <span>{isBn ? 'ভাষা পরিবর্তন করুন' : 'Change Language'}</span>
                <span className="font-semibold text-[#E85D75]">
                  {isBn ? 'বাংলা / EN' : 'EN / বাংলা'}
                </span>
              </button>
            </div>
          </div>
        )}
      </header>

      <SosModal isOpen={sosOpen} onClose={() => setSosOpen(false)} />
    </>
  );
}
