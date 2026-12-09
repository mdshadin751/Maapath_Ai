import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Baby,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Droplets,
  EyeOff,
  Hand,
  HeartPulse,
  MapPin,
  PhoneCall,
  ShieldCheck,
  Thermometer,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import BabyProgressDial from '../components/mother/BabyProgressDial';
import {
  HospitalBagArt,
  MotherWarmHeroArt,
  NutritionPlateArt,
} from '../components/ui/MaternalIllustrations';
import { useApp } from '../context/AppContext';
import {
  DANGER_SIGNS,
  EMERGENCY_HOTLINE,
  EMERGENCY_HOTLINE_BN,
} from '../constants/clinicalRules';
import { getMotherSchedules } from '../services/api';
import { formatNum, toBnDigits } from '../utils/locale';

const BAG_STORAGE_KEY = 'maapath_hospital_bag_v1';

const ICON_MAP = {
  droplets: Droplets,
  activity: Activity,
  'eye-off': EyeOff,
  zap: Zap,
  thermometer: Thermometer,
  baby: Baby,
  hand: Hand,
  wind: Wind,
};

const MONTH_JOURNEY = [
  {
    month: 1,
    week: 4,
    pillBn: '১ম মাস',
    pillEn: '1m',
    titleBn: 'নতুন প্রাণের সূচনা · ৪ সপ্তাহ',
    titleEn: 'A Quiet Beginning · Week 4',
    statsBn: 'প্রাথমিক কোষ ও হৃদস্পন্দনের সূচনা',
    statsEn: 'Early cells & foundation of heartbeat',
    storyBn:
      'একটি নতুন জীবনের শুরু হয়েছে। শরীরে হরমোনের পরিবর্তনে একটু ক্লান্তি বা বমি ভাব হতে পারে—নিজেকে সময় দিয়ে পর্যাপ্ত বিশ্রাম নিন।',
    storyEn:
      'A new life has begun. Hormonal shifts may bring mild fatigue or nausea—give yourself gentle rest.',
    caresBn: [
      'একসাথে বেশি না খেয়ে অল্প করে বারবার শুকনো খাবার খান।',
      'ভারী কাজ বা ভারী বালতি তোলা এড়িয়ে চলুন।',
      'স্বাস্থ্যকেন্দ্রে প্রথম গর্ভকালীন নিবন্ধন করান।',
    ],
    caresEn: [
      'Eat small, frequent snacks if morning nausea occurs.',
      'Avoid heavy lifting or strenuous household chores.',
      'Register your first antenatal visit at a nearby clinic.',
    ],
  },
  {
    month: 2,
    week: 8,
    pillBn: '২য় মাস',
    pillEn: '2m',
    titleBn: 'হৃদস্পন্দন ও আকার গঠন · ৮ সপ্তাহ',
    titleEn: 'Tiny Heartbeat & Limbs · Week 8',
    statsBn: 'দৈর্ঘ্য ~১.৬ সেমি · হৃদস্পন্দন সচল',
    statsEn: 'Length ~1.6 cm · Active heartbeat',
    storyBn:
      'বাচ্চার ছোট্ট হৃদপিণ্ড স্পন্দিত হতে শুরু করেছে। আপনার ঘ্রাণ ও খাবারের রুচিতে পরিবর্তন আসা এই সময়ে খুবই স্বাভাবিক।',
    storyEn:
      'Your baby’s tiny heart is beating steadily. Shifts in appetite or smell sensitivity are natural.',
    caresBn: [
      'অল্প করে বারবার নিরাপদ পানি ও ডাবের পানি পান করুন।',
      'পছন্দের ঘরোয়া খাবার যেমন ডাল-ভাত, ডিম ও সবজি খান।',
      'মন অস্থির লাগলে স্বামী ও পরিবারের সাথে কথা বলুন।',
    ],
    caresEn: [
      'Sip safe water and tender coconut water often.',
      'Eat comforting home meals like lentils, eggs, and greens.',
      'Share feelings openly with your husband or family.',
    ],
  },
  {
    month: 3,
    week: 12,
    pillBn: '৩য় মাস',
    pillEn: '3m',
    titleBn: 'প্রথম ধাপ সম্পূর্ণ · ১২ সপ্তাহ',
    titleEn: 'First Phase Complete · Week 12',
    statsBn: 'ওজন ~১৪ গ্রাম · দৈর্ঘ্য ~৫.৪ সেমি',
    statsEn: 'Weight ~14 g · Length ~5.4 cm',
    storyBn:
      'বাচ্চার মূল অঙ্গপ্রত্যঙ্গ গঠনের প্রথম ধাপ শেষ। এখন ধীরে ধীরে বমি ভাব কমবে এবং আপনার শরীরে শক্তি ফিরবে।',
    storyEn:
      'Major organ formation is completing, and early nausea typically eases as your energy returns.',
    caresBn: [
      'প্রথম ANC চেকআপে রক্তচাপ ও রক্তের গ্রুপ পরীক্ষা করান।',
      'দুপুরে অন্তত ১–২ ঘণ্টা শান্তভাবে বিশ্রাম নিন।',
      'ডাক্তারের প্রেসক্রিপশন ছাড়া কোনো ওষুধ খাবেন না।',
    ],
    caresEn: [
      'Check blood pressure and blood group at your first ANC visit.',
      'Rest peacefully for 1–2 hours every afternoon.',
      'Never take any unprescribed over-the-counter pills.',
    ],
  },
  {
    month: 4,
    week: 16,
    pillBn: '৪র্থ মাস',
    pillEn: '4m',
    titleBn: 'হাড় শক্ত হচ্ছে · ১৬ সপ্তাহ',
    titleEn: 'Growing Stronger · Week 16',
    statsBn: 'ওজন ~১০০ গ্রাম · দৈর্ঘ্য ~১১.৬ সেমি',
    statsEn: 'Weight ~100 g · Length ~11.6 cm',
    storyBn:
      'বাচ্চার হাড় ধীরে ধীরে শক্ত হচ্ছে এবং চোখ-কান স্থির হচ্ছে। এখন ক্ষুধা বাড়বে—তাই পাতে প্রোটিন ও শাকসবজি বাড়ান।',
    storyEn:
      'Baby’s bones are strengthening. As appetite returns, enrich your plate with protein and leafy greens.',
    caresBn: [
      'রোজ ডিম, ছোট মাছ, ডাল এবং কচুশাক বা লালশাক খান।',
      'রক্তের হিমোগ্লোবিন পরীক্ষার জন্য স্বাস্থ্যকর্মীর সাথে কথা বলুন।',
      'ঢিলেঢালা ও আরামদায়ক সুতি কাপড় পরুন।',
    ],
    caresEn: [
      'Include eggs, small fish, lentils, and dark greens daily.',
      'Schedule a hemoglobin check with your health worker.',
      'Wear loose breathable cotton clothing.',
    ],
  },
  {
    month: 5,
    week: 20,
    pillBn: '৫ম মাস',
    pillEn: '5m',
    titleBn: 'প্রথম মৃদু নড়াচড়া · ২০ সপ্তাহ',
    titleEn: 'First Gentle Movements · Week 20',
    statsBn: 'ওজন ~৩০০ গ্রাম · দৈর্ঘ্য ~১৬.৪ সেমি',
    statsEn: 'Weight ~300 g · Length ~16.4 cm',
    storyBn:
      'প্রথমবারের মতো পেটের ভেতর মৃদু নড়াচড়া টের পেতে পারেন! টিটি (TT) টিকা ও মাঝারি চেকআপ নিশ্চিত করার সেরা সময়।',
    storyEn:
      'You may feel gentle fluttering kicks for the first time—an ideal window for TT vaccines and checkups.',
    caresBn: [
      'বাম কাত হয়ে ঘুমানোর অভ্যাস করুন—রক্ত চলাচল ভালো থাকে।',
      'টিটি (TT) টিকার ডোজ সম্পন্ন হয়েছে কিনা মিলিয়ে নিন।',
      'দিনে অন্তত ৮–১০ গ্লাস নিরাপদ পানি পান করুন।',
    ],
    caresEn: [
      'Practice sleeping on your left side to support blood flow.',
      'Verify your recommended TT vaccine doses on your card.',
      'Drink at least 8–10 glasses of safe water daily.',
    ],
  },
  {
    month: 6,
    week: 24,
    pillBn: '৬ষ্ঠ মাস',
    pillEn: '6m',
    titleBn: 'মায়ের কণ্ঠ চিনতে পারছে · ২৪ সপ্তাহ',
    titleEn: 'Hearing Your Voice · Week 24',
    statsBn: 'ওজন ~৬০০ গ্রাম · দৈর্ঘ্য ~৩০ সেমি',
    statsEn: 'Weight ~600 g · Length ~30 cm',
    storyBn:
      'এই সময়ে বাচ্চা আপনার কণ্ঠস্বর শুনতে পায় এবং নড়াচড়া স্পষ্ট বোঝা যায়। বাচ্চার সাথে কথা বলুন, মৃদু স্বরে গল্প শোনান।',
    storyEn:
      'Your baby now hears your voice and movements feel clearer. Speaking or humming nurtures an early bond.',
    caresBn: [
      'শাকসবজির সাথে লেবু বা পেয়ারা খান—এতে আয়রন ভালো শোষিত হয়।',
      'বসার সময় পিঠের নিচে নরম বালিশ রাখুন।',
      'নিয়মিত ANC চেকআপ ও রক্তচাপ পরীক্ষা করান।',
    ],
    caresEn: [
      'Pair iron-rich greens with lime or guava for better absorption.',
      'Support your lower back with a cushion when seated.',
      'Keep up scheduled ANC checkups and BP tracking.',
    ],
  },
  {
    month: 7,
    week: 28,
    pillBn: '৭ম মাস',
    pillEn: '7m',
    titleBn: 'শেষ ধাপে প্রবেশ · ২৮ সপ্তাহ',
    titleEn: 'Final Stretch Begins · Week 28',
    statsBn: 'ওজন ~১.০ কেজি · দৈর্ঘ্য ~৩৭ সেমি',
    statsEn: 'Weight ~1.0 kg · Length ~37 cm',
    storyBn:
      'বাচ্চা এখন চোখ মেলে ও ঘুমায়। এখন থেকে প্রতিদিন বাচ্চার নড়াচড়া খেয়াল রাখা খুব গুরুত্বপূর্ণ।',
    storyEn:
      'Your baby opens and closes its eyes and develops sleep cycles. Noting daily kicks is vital from here.',
    caresBn: [
      'খাবার পর বাম কাত হয়ে শুয়ে বাচ্চার নড়াচড়া গুনুন।',
      'হিমোগ্লোবিন ও ব্লাড সুগার আরেকবার পরীক্ষা করান।',
      'পরিবারের সাথে ডেলিভারির হাসপাতাল ও গাড়ি ঠিক করে রাখুন।',
    ],
    caresEn: [
      'Count daily baby kicks calmly after meals.',
      'Repeat hemoglobin and blood sugar checks as advised.',
      'Finalize your delivery hospital and transport plan.',
    ],
  },
  {
    month: 8,
    week: 34,
    pillBn: '৮ম মাস',
    pillEn: '8m',
    titleBn: 'ওজন বৃদ্ধি ও ফুসফুস প্রস্তুতি · ৩৪ সপ্তাহ',
    titleEn: 'Rapid Weight Gain · Week 34',
    statsBn: 'ওজন ~২.১ কেজি · দৈর্ঘ্য ~৪৫ সেমি',
    statsEn: 'Weight ~2.1 kg · Length ~45 cm',
    storyBn:
      'বাচ্চা দ্রুত ওজন বাড়াচ্ছে ও ফুসফুস প্রস্তুত হচ্ছে। হসপিটাল ব্যাগ ও রক্তদাতার তালিকা আগেই গুছিয়ে রাখলে মন শান্ত থাকবে।',
    storyEn:
      'Baby is gaining weight steadily while lungs mature. Packing your hospital bag brings calm readiness.',
    caresBn: [
      'মা ও নবজাতকের কাপড়, কাঁথা ও কার্ডসহ হসপিটাল ব্যাগ গুছিয়ে রাখুন।',
      'নিজের রক্তের গ্রুপ জানা ২ জন রক্তদাতার নম্বর ফোনে রাখুন।',
      'তীব্র মাথাব্যথা, ঝাপসা দেখা বা হাত-পা ফুললে দ্রুত হাসপাতালে যান।',
    ],
    caresEn: [
      'Pack clothes, kantha wraps, documents, and emergency cash.',
      'Save 2 standby blood donor numbers matching your blood group.',
      'Seek urgent hospital care for headache, blurred vision, or swelling.',
    ],
  },
  {
    month: 9,
    week: 38,
    pillBn: '৯ম মাস',
    pillEn: '9m',
    titleBn: 'আগমনের অপেক্ষা · ৩৮ সপ্তাহ',
    titleEn: 'Ready to Meet Baby · Week 38',
    statsBn: 'ওজন ~৩.০ কেজি · পূর্ণ পরিপক্বতা',
    statsEn: 'Weight ~3.0 kg · Full term',
    storyBn:
      'বাচ্চা জন্মের জন্য প্রস্তুত অবস্থায় এসেছে। ভয় না পেয়ে শান্ত থাকুন, প্রিয়জনকে পাশে রাখুন এবং প্রসবের লক্ষণ চিনে রাখুন।',
    storyEn:
      'Your baby has settled into a birth-ready position. Stay calm, rested, and close to family.',
    caresBn: [
      'প্রতি সপ্তাহে নিয়মিত ডাক্তারের চেকআপে যান।',
      'নিয়মিত ব্যথা, রক্তপাত বা পানি ভাঙলে দেরি না করে হাসপাতালে যান।',
      'জরুরি নম্বর ১৬২৬৩ ও নির্ধারিত গাড়ির নম্বর হাতের কাছে রাখুন।',
    ],
    caresEn: [
      'Attend weekly antenatal visits as advised.',
      'Leave for the hospital promptly if labor pains, bleeding, or water breaks.',
      'Keep 16263 and your transport driver contact handy.',
    ],
  },
];

const NUTRITION_EAT = [
  {
    titleBn: 'আয়রন ও রক্তবর্ধক খাবার',
    titleEn: 'Iron-Rich Everyday Foods',
    descBn: 'কচুশাক, লালশাক, পালংশাক, কলিজা, ডিম ও মসুর ডাল—রক্তস্বল্পতা রোধে প্রতিদিন খান।',
    descEn: 'Taro leaves, red amaranth, spinach, liver, eggs, and lentils help prevent anemia.',
  },
  {
    titleBn: 'ক্যালসিয়াম ও প্রোটিন',
    titleEn: 'Calcium & Protein',
    descBn: 'দুধ, দই, কাঁটাসহ ছোট মাছ (মলা/ঢেলা), ডিম ও বাদাম বাচ্চার হাড় গঠনে সাহায্য করে।',
    descEn: 'Milk, yogurt, small fish with soft bones, eggs, and nuts support healthy bone growth.',
  },
  {
    titleBn: 'ভিটামিন-সি ও নিরাপদ পানি',
    titleEn: 'Vitamin C & Safe Water',
    descBn: 'খাবারের পর পেয়ারা, লেবু বা কমলা খেলে আয়রন শোষিত হয়। দিনে ৮–১০ গ্লাস পানি পান করুন।',
    descEn: 'Guava, lemon, or orange after meals boost iron absorption alongside 8–10 glasses of water.',
  },
];

const NUTRITION_AVOID = [
  {
    titleBn: 'অতিরিক্ত কাঁচা লবণ ও পান-জর্দা',
    titleEn: 'Excess Salt & Tobacco',
    descBn: 'বাড়তি লবণ রক্তচাপ বাড়ায়। জর্দা, গুল ও ধূমপান বাচ্চার ওজন ও স্বাস্থ্যের ক্ষতি করে।',
    descEn: 'Added raw salt raises blood pressure; tobacco and smoke harm fetal growth.',
  },
  {
    titleBn: 'খোলা খাবার ও খাবারের ঠিক পরই চা-কফি',
    titleEn: 'Uncovered Street Food & Tea After Meals',
    descBn: 'খোলা খাবার সংক্রমণ ঘটায় এবং খাওয়ার পর চা-কফি খেলে শরীরের আয়রন শোষণ কমে যায়।',
    descEn: 'Street food risks infection; tea/coffee right after meals blocks iron absorption.',
  },
  {
    titleBn: 'ডাক্তারের পরামর্শ ছাড়া কোনো ওষুধ নয়',
    titleEn: 'No Unprescribed Medicines',
    descBn: 'দোকান থেকে কিনে আনা ব্যথানাশক বা অন্য কোনো ওষুধ প্রেসক্রিপশন ছাড়া খাবেন না।',
    descEn: 'Never take over-the-counter medicines without a qualified doctor’s prescription.',
  },
];

const HOSPITAL_BAG_ITEMS = [
  {
    id: 'bag_docs',
    labelBn: 'আগের সব চেকআপ কার্ড, প্রেসক্রিপশন ও জাতীয় পরিচয়পত্র (NID)',
    labelEn: 'All ANC cards, prescriptions, lab reports & NID copy',
  },
  {
    id: 'bag_mother_clothes',
    labelBn: 'মায়ের জন্য ৩–৪ সেট পরিষ্কার সুতি কাপড় ও স্যানিটারি প্যাড',
    labelEn: '3–4 sets of clean cotton clothes & maternity pads for mother',
  },
  {
    id: 'bag_baby_kantha',
    labelBn: 'নবজাতকের জন্য নরম সুতির কাঁথা, টুপি, মোজা ও তোয়ালে',
    labelEn: 'Soft clean cotton kantha wraps, cap, socks & towel for newborn',
  },
  {
    id: 'bag_emergency_contacts',
    labelBn: 'স্বামী, স্বাস্থ্যকর্মী, হাসপাতাল ও ১৬২৬৩ / ৯৯৯ নম্বর',
    labelEn: 'Written phone numbers of husband, CHW, hospital & 999 / 16263',
  },
  {
    id: 'bag_blood_donor',
    labelBn: 'মায়ের রক্তের গ্রুপ জানা ও ২ জন প্রস্তুত রক্তদাতার নম্বর',
    labelEn: 'Confirmed maternal blood group & 2 standby blood donor contacts',
  },
  {
    id: 'bag_cash_transport',
    labelBn: 'জরুরি খরচ ও পরিবহনের জন্য নগদ টাকা এবং গাড়ির ব্যবস্থা',
    labelEn: 'Emergency cash reserve & pre-arranged transport contact',
  },
];

export default function GuidePage() {
  const { language } = useApp();
  const isBn = language === 'bn';

  const [activeTab, setActiveTab] = useState('stages');
  const [selectedMonth, setSelectedMonth] = useState(6);
  const [nutritionFilter, setNutritionFilter] = useState('all');
  const [speakingGuide, setSpeakingGuide] = useState(false);
  const [schedules, setSchedules] = useState(null);
  const [checkedBagIds, setCheckedBagIds] = useState(() => {
    try {
      const saved = window.localStorage.getItem(BAG_STORAGE_KEY);
      return saved ? JSON.parse(saved) : ['bag_docs'];
    } catch {
      return ['bag_docs'];
    }
  });

  useEffect(() => {
    let mounted = true;
    getMotherSchedules().then((data) => {
      if (mounted) setSchedules(data);
    });
    return () => {
      mounted = false;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    setSpeakingGuide(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [activeTab, selectedMonth, language]);

  const toggleBagItem = (id) => {
    setCheckedBagIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        window.localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const currentStage =
    MONTH_JOURNEY.find((m) => m.month === selectedMonth) || MONTH_JOURNEY[5];

  const handleSpeakText = (textToSpeak) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();

    if (speakingGuide) {
      setSpeakingGuide(false);
      return;
    }

    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    const voices = window.speechSynthesis.getVoices();
    const targetLang = isBn ? 'bn' : 'en';
    const matchedVoice = voices.find((v) =>
      v.lang?.toLowerCase().startsWith(targetLang)
    );
    if (matchedVoice) utterance.voice = matchedVoice;
    utterance.lang = isBn ? 'bn-BD' : 'en-US';
    utterance.rate = 0.94;
    utterance.onend = () => setSpeakingGuide(false);
    utterance.onerror = () => setSpeakingGuide(false);

    setSpeakingGuide(true);
    window.speechSynthesis.speak(utterance);
  };

  const getTabAudioSummary = () => {
    if (activeTab === 'stages') {
      const title = isBn ? currentStage.titleBn : currentStage.titleEn;
      const story = isBn ? currentStage.storyBn : currentStage.storyEn;
      const cares = (isBn ? currentStage.caresBn : currentStage.caresEn).join('। ');
      return `${title}। ${story}। ${cares}`;
    }
    if (activeTab === 'nutrition') {
      const items = NUTRITION_EAT.map((i) => `${isBn ? i.titleBn : i.titleEn}: ${isBn ? i.descBn : i.descEn}`).join('। ');
      return isBn ? `মায়ের প্রতিদিনের পুষ্টি ও খাবার। ${items}` : `Daily maternal nutrition. ${items}`;
    }
    if (activeTab === 'danger') {
      const signs = DANGER_SIGNS.map((s) => (isBn ? s.title_bn : s.title_en)).join(', ');
      return isBn
        ? `জরুরি ৮টি বিপদচিহ্ন: ${signs}। যেকোনো একটি দেখলে সাথে সাথে ১৬২৬৩ নম্বরে কল করুন।`
        : `8 standardized danger signs: ${signs}. Call 16263 immediately if any occur.`;
    }
    return isBn
      ? `আপনার হসপিটাল ব্যাগ ${bagProgressPct} শতাংশ প্রস্তুত আছে।`
      : `Your hospital bag checklist is ${bagProgressPct} percent complete.`;
  };

  const bagProgressPct = Math.round((checkedBagIds.length / HOSPITAL_BAG_ITEMS.length) * 100);

  const tabs = [
    { id: 'stages', labelBn: 'মাসভিত্তিক সফর', labelEn: 'Month Journey' },
    { id: 'nutrition', labelBn: 'খাবার ও পুষ্টি', labelEn: 'Nutrition' },
    { id: 'danger', labelBn: '৮টি বিপদচিহ্ন', labelEn: '8 Danger Signs' },
    { id: 'bag', labelBn: 'চেকআপ ও ব্যাগ', labelEn: 'Checkups & Bag' },
  ];

  return (
    <div className="min-h-screen text-ink-primary flex flex-col">
      <Navbar />

      <main className="flex-1">
        {/* Open Blush Hero */}
        <section className="mx-auto max-w-5xl px-4 pb-6 pt-8 sm:px-6 sm:pt-12">
          <div className="grid items-center gap-8 md:grid-cols-12">
            <div className="animate-fade-slide md:col-span-7">
              <p className="inline-flex items-center gap-2 rounded-full border border-rose-coral/20 bg-surface px-3.5 py-1 text-xs font-bold tracking-wide text-accent-text shadow-hairline">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>{isBn ? 'ডাক্তার-ভেরিফায়েড গাইড' : 'Doctor-Verified Guide'}</span>
              </p>

              <h1 className="font-bn-heading mt-3.5 text-3xl font-bold tracking-tight text-ink-primary sm:text-4xl">
                {isBn
                  ? 'মা ও বাচ্চার প্রতিদিনের যত্ন—খুব সহজ ভাষায়'
                  : 'Gentle Everyday Care for Mother & Baby'}
              </h1>

              <p className="font-bn-body mt-3 max-w-xl text-base text-ink-muted">
                {isBn
                  ? 'মাস অনুযায়ী বাচ্চার বেড়ে ওঠা দেখুন, দেশি পুষ্টিকর খাবার জানুন অথবা নিচে চেপে পুরো কথা শুনে নিন।'
                  : 'Follow baby’s growth month by month, explore everyday meals, or tap below to listen aloud.'}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => handleSpeakText(getTabAudioSummary())}
                  className={`touch-target inline-flex min-h-[46px] items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold transition-all active:scale-[0.97] ${
                    speakingGuide
                      ? 'bg-rose-coral text-white'
                      : 'bg-rose-coral text-white hover:bg-rose-coral'
                  }`}
                >
                  {speakingGuide ? (
                    <VolumeX className="h-4 w-4" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                  <span>
                    {speakingGuide
                      ? isBn
                        ? 'পড়া থামান'
                        : 'Stop'
                      : isBn
                        ? 'বাংলায় শুনুন'
                        : 'Listen'}
                  </span>
                </button>

                <Link
                  to="/mother/chat"
                  className="inline-flex items-center gap-1.5 rounded-full bg-surface px-4 py-2.5 text-sm font-bold text-accent-text shadow-hairline transition-colors hover:bg-blush-tint"
                >
                  <span>{isBn ? 'স্বাস্থ্য সঙ্গীকে প্রশ্ন করুন' : 'Ask Companion'}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="animate-soft-pop flex justify-center md:col-span-5 md:justify-end">
              <MotherWarmHeroArt className="w-56 sm:w-64" />
            </div>
          </div>
        </section>

        {/* Clean Underline Tab Navigation */}
        <div className="sticky top-[65px] z-30 border-b border-rose-coral/12 bg-canvas-sub/92 backdrop-blur-md">
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <div
              role="tablist"
              aria-label={isBn ? 'গাইড বিভাগসমূহ' : 'Guide categories'}
              className="flex gap-6 overflow-x-auto no-scrollbar sm:gap-8"
            >
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
                const isDangerTab = tab.id === 'danger';
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.id)}
                    className={`shrink-0 border-b-2 py-3.5 text-sm font-bold transition-colors ${
                      isActive
                        ? isDangerTab
                          ? 'border-crimson-alert text-crimson-alert'
                          : 'border-rose-coral text-accent-text'
                        : isDangerTab
                          ? 'border-transparent text-crimson-alert/75 hover:text-crimson-alert'
                          : 'border-transparent text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    {isBn ? tab.labelBn : tab.labelEn}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Open Whitespace Tab Content */}
        <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
          {/* TAB 1: Month-by-Month Journey */}
          {activeTab === 'stages' && (
            <div key="tab-stages" className="animate-fade-slide space-y-8">
              {/* Minimal Borderless Month Scrubber */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-1 gap-1.5 overflow-x-auto pb-1 no-scrollbar sm:gap-2">
                  {MONTH_JOURNEY.map((m) => {
                    const active = m.month === selectedMonth;
                    return (
                      <button
                        key={m.month}
                        type="button"
                        onClick={() => setSelectedMonth(m.month)}
                        className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition-all active:scale-[0.96] ${
                          active
                            ? 'bg-rose-coral text-white'
                            : 'bg-surface text-ink-muted hover:text-accent-text'
                        }`}
                      >
                        {isBn ? m.pillBn : m.pillEn}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={selectedMonth <= 1}
                    onClick={() => setSelectedMonth((m) => Math.max(1, m - 1))}
                    aria-label={isBn ? 'আগের মাস' : 'Previous month'}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-ink-primary transition-colors hover:text-accent-text disabled:opacity-35"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={selectedMonth >= 9}
                    onClick={() => setSelectedMonth((m) => Math.min(9, m + 1))}
                    aria-label={isBn ? 'পরের মাস' : 'Next month'}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-surface text-ink-primary transition-colors hover:text-accent-text disabled:opacity-35"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Flo Blush Story Surface */}
              <div
                key={`month-card-${currentStage.month}`}
                className="animate-soft-pop bento-blush rounded-[32px] p-6 sm:p-10"
              >
                <div className="grid items-center gap-8 md:grid-cols-12">
                  <div className="flex flex-col items-center text-center md:col-span-5">
                    <BabyProgressDial
                      weeks={currentStage.week}
                      condition="GREEN"
                      size={188}
                    />
                    <p className="clinical-num mt-4 text-xs font-bold text-accent-text">
                      {isBn ? currentStage.statsBn : currentStage.statsEn}
                    </p>
                  </div>

                  <div className="md:col-span-7">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-surface px-3 py-1 text-xs font-bold text-accent-text">
                        {isBn ? currentStage.pillBn : currentStage.pillEn}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleSpeakText(
                            `${isBn ? currentStage.titleBn : currentStage.titleEn}। ${
                              isBn ? currentStage.storyBn : currentStage.storyEn
                            }`
                          )
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-accent-text hover:underline"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        <span>{isBn ? 'গল্পটি শুনুন' : 'Listen'}</span>
                      </button>
                    </div>

                    <h2 className="font-bn-heading mt-3 text-2xl font-bold text-ink-primary sm:text-[28px]">
                      {isBn ? currentStage.titleBn : currentStage.titleEn}
                    </h2>

                    <p className="font-bn-body mt-2.5 text-sm leading-relaxed text-ink-muted sm:text-base">
                      {isBn ? currentStage.storyBn : currentStage.storyEn}
                    </p>

                    {/* Clean Hairline Care Rows */}
                    <div className="mt-6 divide-y divide-border-warm">
                      {(isBn ? currentStage.caresBn : currentStage.caresEn).map((care, idx) => (
                        <div
                          key={idx}
                          style={{ animationDelay: `${idx * 65}ms` }}
                          className="animate-fade-slide flex items-start gap-3 py-3"
                        >
                          <span className="clinical-num mt-0.5 text-xs font-bold text-accent-text">
                            {formatNum(`0${idx + 1}`, isBn)}
                          </span>
                          <p className="font-bn-body text-sm text-ink-primary">{care}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Balanced Bangladeshi Meal Plate */}
          {activeTab === 'nutrition' && (
            <div key="tab-nutrition" className="animate-fade-slide space-y-10">
              {/* Soft Mint-White Meal Feature */}
              <div className="bento-mint rounded-[32px] p-6 sm:p-10">
                <div className="grid items-center gap-8 md:grid-cols-12">
                  <div className="md:col-span-7">
                    <span className="text-xs font-bold uppercase tracking-wider text-teal-brand">
                      {isBn ? 'মায়ের প্রতিদিনের দেশি পুষ্টি' : 'Everyday Balanced Nutrition'}
                    </span>
                    <h2 className="font-bn-heading mt-2 text-2xl font-bold text-ink-primary sm:text-[28px]">
                      {isBn
                        ? 'এক থালায় মা ও বাচ্চার সম্পূর্ণ শক্তি'
                        : 'One Balanced Plate for Two'}
                    </h2>
                    <p className="font-bn-body mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
                      {isBn
                        ? 'বাড়ির প্রতিদিনের ভাত, মসুর ডাল, লালশাক বা কচুশাক, ডিম, ছোট মাছ ও লেবুতেই আছে সুস্থতার আসল ভিত্তি।'
                        : 'Everyday rice, red lentils, dark leafy greens, eggs, small fish, and lime offer essential iron, protein, and calcium.'}
                    </p>
                  </div>

                  <div className="flex justify-center md:col-span-5 md:justify-end">
                    <NutritionPlateArt className="w-52 sm:w-60" />
                  </div>
                </div>
              </div>

              {/* Minimal Filter */}
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'all', bn: 'সব পরামর্শ', en: 'All Guidance' },
                  { id: 'eat', bn: 'প্রতিদিন খাবেন', en: 'Eat Daily' },
                  { id: 'avoid', bn: 'এড়িয়ে চলবেন', en: 'Avoid' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setNutritionFilter(f.id)}
                    className={`rounded-full px-4 py-1.5 text-xs font-bold transition-colors ${
                      nutritionFilter === f.id
                        ? 'bg-rose-coral text-white'
                        : 'bg-surface text-ink-muted hover:text-ink-primary'
                    }`}
                  >
                    {isBn ? f.bn : f.en}
                  </button>
                ))}
              </div>

              {/* Clean Hairline Editorial Columns */}
              <div className="grid gap-10 md:grid-cols-2">
                {nutritionFilter !== 'avoid' && (
                  <div>
                    <h3 className="font-bn-heading text-lg font-bold text-teal-brand">
                      {isBn ? 'প্রতিদিন যা খাবেন' : 'Eat Every Day'}
                    </h3>
                    <div className="mt-3 divide-y divide-border-warm">
                      {NUTRITION_EAT.map((item, idx) => (
                        <div key={idx} className="py-4">
                          <p className="font-bn-heading text-sm font-bold text-ink-primary">
                            {isBn ? item.titleBn : item.titleEn}
                          </p>
                          <p className="font-bn-body mt-1 text-sm text-ink-muted">
                            {isBn ? item.descBn : item.descEn}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {nutritionFilter !== 'eat' && (
                  <div>
                    <h3 className="font-bn-heading text-lg font-bold text-terracotta">
                      {isBn ? 'যা এড়িয়ে চলবেন' : 'What to Avoid'}
                    </h3>
                    <div className="mt-3 divide-y divide-border-warm">
                      {NUTRITION_AVOID.map((item, idx) => (
                        <div key={idx} className="py-4">
                          <p className="font-bn-heading text-sm font-bold text-ink-primary">
                            {isBn ? item.titleBn : item.titleEn}
                          </p>
                          <p className="font-bn-body mt-1 text-sm text-ink-muted">
                            {isBn ? item.descBn : item.descEn}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: Standardized 8 Danger Signs */}
          {activeTab === 'danger' && (
            <div key="tab-danger" className="animate-fade-slide space-y-8">
              <div className="rounded-[28px] bg-crimson-tint p-6 sm:p-8">
                <div className="flex items-start gap-3.5">
                  <HeartPulse className="mt-1 h-6 w-6 shrink-0 text-crimson-alert animate-heartbeat" />
                  <div>
                    <h2 className="font-bn-heading text-xl font-bold text-crimson-alert sm:text-2xl">
                      {isBn
                        ? 'অভিন্ন ৮টি জরুরি বিপদচিহ্ন'
                        : 'The 8 Standardized Danger Signs'}
                    </h2>
                    <p className="font-bn-body mt-1.5 text-sm text-ink-primary sm:text-base">
                      {isBn
                        ? 'নিচের যেকোনো একটি লক্ষণ দেখা দিলে একটুও অপেক্ষা না করে নিকটস্থ হাসপাতালে নিন এবং ১৬২৬৩ নম্বরে কল করুন।'
                        : 'If any single sign below appears, seek hospital care without delay and call 16263.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid gap-x-10 sm:grid-cols-2">
                {DANGER_SIGNS.map((sign, idx) => {
                  const Icon = ICON_MAP[sign.icon] || AlertTriangle;
                  return (
                    <div
                      key={sign.id}
                      style={{ animationDelay: `${idx * 40}ms` }}
                      className="animate-fade-slide flex items-center gap-4 border-b border-crimson-alert/15 py-4"
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-crimson-alert/10 text-crimson-alert">
                        <Icon className="h-5 w-5" />
                      </span>
                      <div>
                        <span className="clinical-num text-[11px] font-bold text-crimson-alert">
                          {isBn ? `লক্ষণ ${toBnDigits(sign.order)}` : `Sign ${sign.order}`}
                        </span>
                        <p className="font-bn-heading text-base font-bold text-ink-primary">
                          {isBn ? sign.title_bn : sign.title_en}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-col gap-3 pt-2 sm:flex-row">
                <a
                  href={`tel:${EMERGENCY_HOTLINE}`}
                  className="touch-target flex flex-1 items-center justify-center gap-2 rounded-full bg-crimson-alert px-6 py-3.5 text-base font-bold text-white transition-all hover:bg-crimson-alert/90 active:scale-[0.98]"
                >
                  <PhoneCall className="h-5 w-5" />
                  <span className="clinical-num">
                    {isBn
                      ? `জরুরি কল: ${EMERGENCY_HOTLINE_BN}`
                      : `Call Emergency: ${EMERGENCY_HOTLINE}`}
                  </span>
                </a>
                <Link
                  to="/mother/chat"
                  className="touch-target flex flex-1 items-center justify-center gap-2 rounded-full border border-teal-brand px-6 py-3.5 text-base font-semibold text-teal-brand transition-all hover:bg-teal-brand/5 active:scale-[0.98]"
                >
                  <span>{isBn ? 'এখনই লক্ষণ যাচাই করুন' : 'Check Symptoms Now'}</span>
                  <ArrowRight className="h-5 w-5" />
                </Link>
              </div>
            </div>
          )}

          {/* TAB 4: ANC Checkups & Illustrated Hospital Bag */}
          {activeTab === 'bag' && (
            <div key="tab-bag" className="animate-fade-slide space-y-10">
              <div className="rounded-[32px] bento-blush p-6 sm:p-8">
                <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
                  <div className="max-w-lg">
                    <span className="clinical-num text-xs font-bold text-accent-text">
                      {formatNum(checkedBagIds.length, isBn)} /{' '}
                      {formatNum(HOSPITAL_BAG_ITEMS.length, isBn)} ({formatNum(bagProgressPct, isBn)}%)
                    </span>
                    <h2 className="font-bn-heading mt-1 text-2xl font-bold text-ink-primary">
                      {bagProgressPct === 100
                        ? isBn
                          ? 'হসপিটাল ব্যাগ সম্পূর্ণ প্রস্তুত'
                          : 'Your Hospital Bag Is Ready'
                        : isBn
                          ? 'হসপিটাল ব্যাগ প্রস্তুতি'
                          : 'Hospital Bag Preparation'}
                    </h2>
                    <p className="font-bn-body mt-1.5 text-sm text-ink-muted">
                      {isBn
                        ? 'আগে থেকেই ব্যাগ গোছানো থাকলে প্রসবের দিন তাড়াহুড়ো হয় না।'
                        : 'Preparing early keeps delivery day calm and stress-free.'}
                    </p>
                    <div className="mt-4 h-2 w-full max-w-sm overflow-hidden rounded-full bg-surface">
                      <div
                        className="h-full rounded-full bg-rose-coral transition-all duration-500"
                        style={{ width: `${bagProgressPct}%` }}
                      />
                    </div>
                  </div>

                  <HospitalBagArt className="w-32 sm:w-40 shrink-0" />
                </div>
              </div>

              <div className="grid gap-10 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <h3 className="font-bn-heading text-lg font-bold text-ink-primary">
                    {isBn ? 'প্রয়োজনীয় জিনিসের চেকলিস্ট' : 'Essential Packing Checklist'}
                  </h3>
                  <div className="mt-3 divide-y divide-border-warm">
                    {HOSPITAL_BAG_ITEMS.map((item) => {
                      const checked = checkedBagIds.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleBagItem(item.id)}
                          aria-pressed={checked}
                          className="flex w-full items-center gap-3.5 py-3.5 text-left transition-colors hover:text-teal-brand"
                        >
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                              checked
                                ? 'border-teal-brand bg-teal-brand text-white'
                                : 'border-border-warm bg-surface'
                            }`}
                          >
                            {checked && <Check className="h-3.5 w-3.5" />}
                          </span>
                          <span
                            className={`font-bn-body text-sm ${
                              checked ? 'font-semibold text-teal-brand' : 'text-ink-primary'
                            }`}
                          >
                            {isBn ? item.labelBn : item.labelEn}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-5">
                  <h3 className="font-bn-heading text-lg font-bold text-ink-primary">
                    {isBn ? 'নিয়মিত চেকআপ সূচি' : 'Standard ANC Visits'}
                  </h3>
                  <div className="mt-3 divide-y divide-border-warm">
                    {(schedules?.anc_schedules || []).map((item) => (
                      <div key={item.id} className="flex items-start justify-between gap-3 py-3.5">
                        <div>
                          <p className="font-bn-heading text-sm font-semibold text-ink-primary">
                            {isBn ? item.title_bn : item.title_en}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                            <Clock className="h-3 w-3 text-terracotta" />
                            <span className="clinical-num">
                              {isBn ? item.date_label_bn : item.due_date}
                            </span>
                            <MapPin className="ml-1 h-3 w-3 text-teal-brand" />
                            <span>{isBn ? item.facility_bn : item.facility_en}</span>
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            item.status === 'completed'
                              ? 'bg-teal-brand/12 text-teal-brand'
                              : 'bg-terracotta/15 text-terracotta'
                          }`}
                        >
                          {item.status === 'completed'
                            ? isBn
                              ? 'সম্পন্ন'
                              : 'Done'
                            : isBn
                              ? 'আসন্ন'
                              : 'Upcoming'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
