import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  Heart,
  Mic,
  MicOff,
  Pause,
  PhoneCall,
  Play,
  RotateCcw,
  SendHorizontal,
  ShieldCheck,
  Square,
  Volume2,
  Wind,
} from 'lucide-react';
import MotherLayout from '../components/mother/MotherLayout';
import EmergencyTakeoverOverlay from '../components/mother/EmergencyTakeoverOverlay';
import { useApp } from '../context/AppContext';
import { sendAiChat } from '../services/api';
import { DANGER_SIGNS, EMERGENCY_HOTLINE, EMERGENCY_HOTLINE_BN } from '../constants/clinicalRules';
import { formatNum } from '../utils/locale';

const INLINE_BREATH_PHASES = [
  { id: 'inhale', duration: 4, bn: 'নাক দিয়ে শ্বাস নিন', en: 'Inhale gently' },
  { id: 'hold', duration: 4, bn: 'শান্তভাবে ধরে রাখুন', en: 'Hold softly' },
  { id: 'exhale', duration: 6, bn: 'মুখ দিয়ে ধীরে ছাড়ুন', en: 'Exhale slowly' },
];

function InlineBreathingWidget({ isBn }) {
  const [active, setActive] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(INLINE_BREATH_PHASES[0].duration);
  const [cycles, setCycles] = useState(0);

  useEffect(() => {
    if (!active) return undefined;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;
        setPhaseIdx((cur) => {
          const next = (cur + 1) % INLINE_BREATH_PHASES.length;
          if (next === 0) setCycles((c) => c + 1);
          setSecondsLeft(INLINE_BREATH_PHASES[next].duration);
          return next;
        });
        return 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [active]);

  const handleReset = () => {
    setActive(false);
    setPhaseIdx(0);
    setSecondsLeft(INLINE_BREATH_PHASES[0].duration);
    setCycles(0);
  };

  const phase = INLINE_BREATH_PHASES[phaseIdx];

  return (
    <div className="animate-fade-slide mt-3 rounded-xl border border-teal-brand/25 bg-teal-brand/[0.05] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-brand">
          <Heart className="h-3.5 w-3.5 shrink-0" />
          <span>{isBn ? '৪-৪-৬ শান্ত শ্বাস-প্রশ্বাস অনুশীলন' : '4-4-6 Calming Breathing Exercise'}</span>
        </span>
        {cycles > 0 && (
          <span className="clinical-num rounded-full bg-teal-brand/10 px-2 py-0.5 text-[10px] font-bold text-teal-brand">
            {isBn ? `${formatNum(cycles, true)} চক্র` : `${cycles} cycles`}
          </span>
        )}
      </div>

      <div className="mt-3 flex items-center gap-3">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-teal-brand/35 bg-surface text-base font-bold text-teal-brand clinical-num transition-transform duration-700 ${
            active ? 'animate-aura-breath scale-105' : ''
          }`}
        >
          {isBn ? `${formatNum(secondsLeft, true)}সে.` : `${secondsLeft}s`}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-bn-heading text-xs font-bold text-ink-primary">
            {isBn ? phase.bn : phase.en}
          </p>
          <p className="font-bn-body mt-0.5 text-[11px] text-ink-muted">
            {isBn
              ? 'ধীরে ৪ সেকেন্ড শ্বাস নিন, ৪ সেকেন্ড রাখুন, ৬ সেকেন্ড ছাড়ুন।'
              : 'Inhale 4s, hold 4s, exhale slowly for 6s.'}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActive((v) => !v)}
          className={`touch-target inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all active:scale-[0.98] ${
            active
              ? 'border border-terracotta bg-terracotta text-white'
              : 'bg-teal-brand text-white hover:bg-teal-brand/95'
          }`}
        >
          {active ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span>
            {active
              ? isBn
                ? 'বিরতি'
                : 'Pause'
              : isBn
                ? 'শুরু করুন'
                : 'Start Breathing'}
          </span>
        </button>

        <button
          type="button"
          onClick={handleReset}
          className="touch-target inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-border-warm bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink-muted hover:border-teal-brand hover:text-ink-primary"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{isBn ? 'রিসেট' : 'Reset'}</span>
        </button>

        <span className="ml-auto inline-flex items-center gap-1 text-[10px] font-medium text-ink-muted">
          <Wind className="h-3 w-3 text-teal-brand" />
          {isBn ? 'মানসিক প্রশান্তি' : 'Calm Support'}
        </span>
      </div>
    </div>
  );
}

const QUICK_PROMPTS = [
  {
    id: 'qp_food',
    isDangerDemo: false,
    textBn: 'আজ আমার কী কী পুষ্টিকর খাবার খাওয়া উচিত?',
    textEn: 'What nutritious foods should I eat today?',
  },
  {
    id: 'qp_back',
    isDangerDemo: false,
    textBn: 'কোমর ব্যথা ও পা হালকা ফুলে গেলে কী করব?',
    textEn: 'What should I do for mild back pain or slight ankle swelling?',
  },
  {
    id: 'qp_kicks',
    isDangerDemo: false,
    textBn: 'বাচ্চার নড়াচড়া দিনে কতবার হওয়া স্বাভাবিক?',
    textEn: 'How often should the baby move during the day?',
  },
  {
    id: 'qp_emotion',
    isDangerDemo: false,
    isEmotionalDemo: true,
    textBn: 'আজ মনটা অস্থির ও ভয় লাগছে',
    textEn: 'I am feeling anxious and overwhelmed today',
  },
  {
    id: 'qp_danger_demo',
    isDangerDemo: true,
    textBn: 'আমার প্রচণ্ড মাথাব্যথা করছে ও চোখে ঝাপসা দেখছি',
    textEn: 'I have a severe headache and blurred vision',
  },
];

export default function MotherChat() {
  const { language, motherDashboard } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const isBn = language === 'bn';
  const initialQueryHandledRef = useRef(false);

  const [messages, setMessages] = useState([
    {
      id: 'msg_welcome',
      role: 'companion',
      triageLevel: 'GREEN',
      isEmergencyOverride: false,
      textBn:
        'আসসালামু আলাইকুম। আমি আপনার মা-পাথ স্বাস্থ্য সঙ্গী। গর্ভাবস্থার খাবার, বিশ্রাম, চেকআপ বা শরীরের কোনো অস্বস্তি নিয়ে সহজ বাংলায় লিখে বা মুখে বলে জিজ্ঞেস করতে পারেন।',
      textEn:
        'Assalamu Alaikum. I am your MaaPath Health Companion. You can type or speak in simple Bangla or English about diet, rest, checkups, or any discomfort.',
      citations: [
        { source: 'WHO ANC গাইডলাইন / DGHS বাংলাদেশ', section: 'Safe Motherhood Companion' },
      ],
    },
  ]);

  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState('');
  const [speakingMsgId, setSpeakingMsgId] = useState(null);

  const [emergencyState, setEmergencyState] = useState({
    isOpen: false,
    detectedSigns: [],
    caregiverSmsPreview: null,
  });

  const recognitionRef = useRef(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore cleanup errors
        }
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleSpeakToggle = (msg) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceNotice(
        isBn
          ? 'এই ব্রাউজারে অডিও প্লেব্যাক সাপোর্ট করছে না।'
          : 'Audio playback is not supported in this browser.'
      );
      return;
    }

    window.speechSynthesis.cancel();

    if (speakingMsgId === msg.id) {
      setSpeakingMsgId(null);
      return;
    }

    const content = isBn ? msg.textBn : msg.textEn;
    const utterance = new SpeechSynthesisUtterance(content);
    const voices = window.speechSynthesis.getVoices();
    const targetLang = isBn ? 'bn' : 'en';
    const preferredVoice = voices.find((v) =>
      v.lang?.toLowerCase().startsWith(targetLang)
    );
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }
    utterance.lang = isBn ? 'bn-BD' : 'en-US';
    utterance.rate = 0.95;

    utterance.onend = () => setSpeakingMsgId(null);
    utterance.onerror = () => setSpeakingMsgId(null);

    setSpeakingMsgId(msg.id);
    window.speechSynthesis.speak(utterance);
  };

  const submitMessage = async (rawText, mode = 'text') => {
    const trimmed = rawText.trim();
    if (!trimmed || sending) return;

    setVoiceNotice('');
    setInputText('');

    const userMessage = {
      id: `msg_u_${Date.now()}`,
      role: 'mother',
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMessage]);
    setSending(true);

    try {
      const response = await sendAiChat({
        motherId: motherDashboard?.mother?.id,
        message: trimmed,
        language,
        inputMode: mode,
      });

      const isEmergency =
        Boolean(response.is_emergency_override) || response.triage_level === 'RED';

      const companionMessage = {
        id: `msg_c_${Date.now()}`,
        role: 'companion',
        triageLevel: response.triage_level || 'GREEN',
        isEmergencyOverride: isEmergency,
        emotionalSupport: Boolean(response.emotional_support),
        detectedDangerSigns: response.detected_danger_signs || [],
        caregiverSmsPreview: response.caregiver_sms_preview || null,
        textBn: response.reply_bn,
        textEn: response.reply_en,
        citations: response.citations || [],
      };

      setMessages((prev) => [...prev, companionMessage]);

      if (isEmergency) {
        setEmergencyState({
          isOpen: true,
          detectedSigns: response.detected_danger_signs || [],
          caregiverSmsPreview: response.caregiver_sms_preview || null,
        });
      }
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    const initialQ = searchParams.get('q');
    if (initialQ && !initialQueryHandledRef.current) {
      initialQueryHandledRef.current = true;
      setSearchParams({}, { replace: true });
      submitMessage(initialQ, 'text');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleToggleMic = () => {
    setVoiceNotice('');

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      setIsListening(false);
      return;
    }

    const SpeechRecognition =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRecognition) {
      setVoiceNotice(
        isBn
          ? 'আপনার বর্তমান ব্রাউজারে ভয়েস ইনপুট সাপোর্ট নেই—অনুগ্রহ করে নিচে লিখে প্রশ্ন করুন বা কুইক প্রশ্ন ট্যাপ করুন।'
          : 'Voice input is not supported in this browser—please type below or tap a quick question.'
      );
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = isBn ? 'bn-BD' : 'en-US';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    let finalTranscript = '';

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result.isFinal) {
          finalTranscript += result[0].transcript;
        } else {
          interim += result[0].transcript;
        }
      }
      setInputText(finalTranscript || interim);
    };

    recognition.onerror = () => {
      setIsListening(false);
      setVoiceNotice(
        isBn
          ? 'মাইক্রোফোন শুনতে সমস্যা হয়েছে। অনুগ্রহ করে মাইক্রোফোন অনুমতি দিন অথবা লিখে প্রশ্ন করুন।'
          : 'Could not capture audio. Please allow microphone permission or type your question.'
      );
    };

    recognition.onend = () => {
      setIsListening(false);
      const spoken = finalTranscript.trim();
      if (spoken) {
        submitMessage(spoken, 'voice');
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceNotice(
        isBn
          ? 'ভয়েস ইনপুট চালু করা যায়নি। নিচে লিখে বা কুইক প্রশ্ন ট্যাপ করে জিজ্ঞেস করুন।'
          : 'Could not start voice input. Please type below or tap a quick question.'
      );
    }
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    submitMessage(inputText, 'text');
  };

  const resolveSignLabel = (signId) => {
    const found = DANGER_SIGNS.find((s) => s.id === signId);
    if (!found) return signId;
    return isBn ? found.title_bn : found.title_en;
  };

  return (
    <MotherLayout>
      <div className="grid gap-5 pb-36 md:pb-0 lg:grid-cols-12 lg:items-start">
        {/* Left Sidebar on Desktop / Top Section on Mobile: Safety Banner + Quick Prompts */}
        <aside className="space-y-3.5 lg:sticky lg:top-20 lg:col-span-4">
          <div className="bento-mint rounded-[24px] px-4 py-3.5">
            <div className="flex items-start gap-2.5 text-xs font-semibold text-teal-brand">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="font-bn-body">
                {isBn
                  ? 'ডাক্তার-ভেরিফায়েড গাইড (WHO ও DGHS) · কোনো ওষুধ প্রেসক্রাইব করা হয় না'
                  : 'Doctor-Verified Guide (WHO & DGHS) · Medications are never prescribed'}
              </span>
            </div>
          </div>

          <section
            className="bento-card rounded-[28px] p-4 sm:p-5"
            aria-label={isBn ? 'দ্রুত প্রশ্ন' : 'Quick questions'}
          >
            <p className="mb-3 text-xs font-bold text-accent-text">
              {isBn ? 'টাইপ না করে এক ট্যাপে জিজ্ঞেস করুন:' : 'Tap a question to ask immediately:'}
            </p>
            <div className="flex flex-wrap gap-2 lg:flex-col">
              {QUICK_PROMPTS.map((chip) => {
                const label = isBn ? chip.textBn : chip.textEn;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    disabled={sending}
                    onClick={() => submitMessage(label, 'text')}
                    className={`rounded-2xl border px-3.5 py-2.5 text-left text-xs font-semibold transition-all active:scale-[0.98] disabled:opacity-60 ${
                      chip.isDangerDemo
                        ? 'border-crimson-alert/30 bg-crimson-tint text-crimson-alert hover:bg-crimson-alert/10'
                        : 'border-rose-coral/15 bg-canvas-sub text-ink-primary hover:border-rose-coral hover:bg-blush-tint/60'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </section>
        </aside>

        {/* Right Chat Workspace on Desktop / Main Thread on Mobile */}
        <div className="flex flex-col lg:col-span-8 lg:rounded-[30px] lg:border lg:border-rose-coral/15 lg:bg-surface lg:shadow-[0_8px_24px_-12px_rgba(232,93,117,0.14)]">
          <section
            className="space-y-3.5 lg:max-h-[calc(100vh-250px)] lg:min-h-[440px] lg:overflow-y-auto lg:p-5"
            aria-label={isBn ? 'কথোপকথন' : 'Conversation'}
          >
            {messages.map((msg) => {
              if (msg.role === 'mother') {
                return (
                  <div key={msg.id} className="animate-fade-slide flex justify-end">
                    <div className="max-w-[85%] rounded-3xl rounded-br-md bg-rose-coral px-4 py-3 text-sm text-white shadow-hairline">
                      <p className="font-bn-body">{msg.text}</p>
                    </div>
                  </div>
                );
              }

              if (msg.isEmergencyOverride) {
                return (
                  <div key={msg.id} className="flex justify-start">
                    <div className="w-full rounded-2xl border-2 border-crimson-alert bg-surface p-4 shadow-hairline">
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-crimson-alert" />
                        <div>
                          <p className="font-bn-heading text-sm font-bold text-crimson-alert">
                            {isBn
                              ? 'জরুরি বিপদচিহ্ন শনাক্ত হয়েছে'
                              : 'Urgent Danger Sign Detected'}
                          </p>
                          {msg.detectedDangerSigns?.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {msg.detectedDangerSigns.map((signId) => (
                                <span
                                  key={signId}
                                  className="rounded-md bg-crimson-alert/10 px-2 py-0.5 text-[11px] font-bold text-crimson-alert"
                                >
                                  {resolveSignLabel(signId)}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      <p className="font-bn-body mt-2.5 text-sm text-ink-primary">
                        {isBn ? msg.textBn : msg.textEn}
                      </p>

                      <div className="mt-3.5 flex flex-col gap-2 sm:flex-row">
                        <button
                          type="button"
                          onClick={() =>
                            setEmergencyState({
                              isOpen: true,
                              detectedSigns: msg.detectedDangerSigns || [],
                              caregiverSmsPreview: msg.caregiverSmsPreview || null,
                            })
                          }
                          className="touch-target flex flex-1 items-center justify-center gap-2 rounded-xl bg-crimson-alert px-3.5 py-2.5 text-xs font-bold text-white hover:bg-crimson-alert/90"
                        >
                          {isBn ? 'আবার জরুরি কার্ড দেখুন' : 'Reopen Emergency Card'}
                        </button>

                        <a
                          href={`tel:${EMERGENCY_HOTLINE}`}
                          className="touch-target flex items-center justify-center gap-1.5 rounded-xl border border-crimson-alert/40 bg-crimson-alert/5 px-3.5 py-2.5 text-xs font-bold text-crimson-alert hover:bg-crimson-alert/10"
                        >
                          <PhoneCall className="h-3.5 w-3.5" />
                          <span className="clinical-num">
                            {isBn ? `কল ${EMERGENCY_HOTLINE_BN}` : `Call ${EMERGENCY_HOTLINE}`}
                          </span>
                        </a>
                      </div>
                    </div>
                  </div>
                );
              }

              const isSpeaking = speakingMsgId === msg.id;

              return (
                <div key={msg.id} className="flex justify-start">
                  <div className="animate-soft-pop bento-card max-w-[92%] rounded-3xl rounded-bl-md p-4 sm:max-w-[82%]">
                    <p className="text-[11px] font-bold text-accent-text">
                      {isBn ? 'স্বাস্থ্য সঙ্গী' : 'Health Companion'}
                    </p>
                    <p className="font-bn-body mt-1 text-sm text-ink-primary">
                      {isBn ? msg.textBn : msg.textEn}
                    </p>
                    {msg.emotionalSupport && <InlineBreathingWidget isBn={isBn} />}

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-rose-coral/10 pt-2.5">
                      <button
                        type="button"
                        onClick={() => handleSpeakToggle(msg)}
                        className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition-all active:scale-[0.97] ${
                          isSpeaking
                            ? 'border-rose-coral bg-rose-coral text-white'
                            : 'border-rose-coral/20 bg-canvas-sub text-ink-primary hover:border-rose-coral'
                        }`}
                      >
                        {isSpeaking ? (
                          <>
                            <Square className="h-3.5 w-3.5 fill-current" />
                            <span>{isBn ? 'থামুন' : 'Stop'}</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-3.5 w-3.5 text-accent-text" />
                            <span>{isBn ? 'শুনুন' : 'Listen'}</span>
                          </>
                        )}
                      </button>

                      {msg.citations?.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-ink-muted">
                          <BookOpen className="h-3 w-3 shrink-0" />
                          <span>
                            {isBn ? 'তথ্যসূত্র: ' : 'Source: '}
                            {msg.citations[0].source}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {sending && (
              <div className="flex justify-start">
                <div className="bento-card rounded-2xl px-4 py-3 text-xs font-medium text-ink-muted">
                  {isBn ? 'উত্তর প্রস্তুত করা হচ্ছে...' : 'Preparing verified guidance...'}
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </section>

          {/* Responsive Voice-First Input Bar: Floating cleanly above mobile dock, docked cleanly on desktop */}
          <div className="fixed bottom-[82px] left-3 right-3 z-20 rounded-[24px] border border-rose-coral/15 bg-surface/95 px-3 py-2.5 backdrop-blur-md shadow-[0_8px_24px_-8px_rgba(232,93,117,0.2)] md:static md:rounded-t-none md:rounded-b-[30px] md:border-x-0 md:border-b-0 md:border-t md:px-4 md:py-3 md:shadow-none">
            {isListening && (
              <div className="animate-fade-slide mb-2 flex items-center justify-between rounded-2xl border border-rose-coral/25 bg-blush-tint px-3 py-2 text-xs font-bold text-accent-text">
                <span className="flex items-center gap-2.5">
                  <span className="flex h-4 items-end gap-0.5" aria-hidden="true">
                    <span
                      className="animate-voice-bar h-3.5 w-1 rounded-full bg-rose-coral"
                      style={{ animationDelay: '0ms' }}
                    />
                    <span
                      className="animate-voice-bar h-4 w-1 rounded-full bg-rose-coral"
                      style={{ animationDelay: '150ms' }}
                    />
                    <span
                      className="animate-voice-bar h-2.5 w-1 rounded-full bg-rose-coral"
                      style={{ animationDelay: '300ms' }}
                    />
                    <span
                      className="animate-voice-bar h-4 w-1 rounded-full bg-rose-coral"
                      style={{ animationDelay: '450ms' }}
                    />
                  </span>
                  {isBn ? 'শুনছি... বাংলায় বলুন' : 'Listening... Speak now'}
                </span>
                <button
                  type="button"
                  onClick={handleToggleMic}
                  className="underline"
                >
                  {isBn ? 'বন্ধ করুন' : 'Stop'}
                </button>
              </div>
            )}

            {voiceNotice && (
              <p className="font-bn-body mb-2 rounded-xl border border-terracotta/30 bg-peach-soft px-3 py-1.5 text-xs text-ink-primary">
                {voiceNotice}
              </p>
            )}

            <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleMic}
                aria-label={isBn ? 'ভয়েস ইনপুট' : 'Voice input'}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-all active:scale-95 ${
                  isListening
                    ? 'border-crimson-alert bg-crimson-alert text-white'
                    : 'border-rose-coral/25 bg-blush-tint text-accent-text hover:bg-rose-coral hover:text-white'
                }`}
              >
                {isListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </button>

              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={
                  isBn ? 'এখানে লিখুন বা মাইকে বলুন...' : 'Type here or tap mic to speak...'
                }
                className="font-bn-body h-11 min-w-0 flex-1 rounded-full border border-rose-coral/15 bg-canvas-sub px-4 text-sm text-ink-primary placeholder:text-ink-muted focus:border-rose-coral focus:bg-surface focus:outline-none"
              />

              <button
                type="submit"
                disabled={!inputText.trim() || sending}
                aria-label={isBn ? 'পাঠান' : 'Send'}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-rose-coral text-white transition-all active:scale-95 disabled:opacity-45 hover:bg-rose-coral"
              >
                <SendHorizontal className="h-5 w-5" />
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Reusable Full-Screen Red Emergency Takeover Overlay */}
      <EmergencyTakeoverOverlay
        isOpen={emergencyState.isOpen}
        onClose={() => setEmergencyState((prev) => ({ ...prev, isOpen: false }))}
        detectedSigns={emergencyState.detectedSigns}
        caregiverSmsPreview={emergencyState.caregiverSmsPreview}
      />
    </MotherLayout>
  );
}
