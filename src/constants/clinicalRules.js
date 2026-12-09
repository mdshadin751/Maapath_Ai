/**
 * Standardized Clinical Rules & The 8 Maternal Danger Signs
 * Used across Mother SOS, Bangla Voice/Chat Red-Flag Detection,
 * CHW Triage, and Emergency Takeover Card so there is zero inconsistency.
 */

export const EMERGENCY_HOTLINE = '16263';
export const EMERGENCY_HOTLINE_BN = '১৬২৬৩';

export const DANGER_SIGNS = [
  {
    id: 'heavy_bleeding',
    order: 1,
    title_bn: 'অতিরিক্ত রক্তপাত',
    title_en: 'Heavy vaginal bleeding',
    short_bn: 'রক্তপাত হলে',
    icon: 'droplets',
    keywords: [
      'রক্তপাত',
      'রক্ত যাচ্ছে',
      'রক্ত বের',
      'ব্লিডিং',
      'bleeding',
      'blood',
      'hemorrhage',
    ],
  },
  {
    id: 'severe_abdominal_pain',
    order: 2,
    title_bn: 'তীব্র পেটব্যথা',
    title_en: 'Severe abdominal pain',
    short_bn: 'তীব্র পেটব্যথা',
    icon: 'activity',
    keywords: [
      'পেটব্যথা',
      'পেট ব্যথা',
      'তলপেটে ব্যথা',
      'পেটে তীব্র ব্যথা',
      'abdominal pain',
      'stomach pain',
      'severe pain',
    ],
  },
  {
    id: 'severe_headache_vision',
    order: 3,
    title_bn: 'তীব্র মাথাব্যথা বা চোখে ঝাপসা দেখা',
    title_en: 'Severe headache or blurred vision',
    short_bn: 'মাথাব্যথা / ঝাপসা দেখা',
    icon: 'eye-off',
    keywords: [
      'মাথাব্যথা',
      'মাথা ব্যথা',
      'ঝাপসা',
      'চোখে ঝাপসা',
      'চোখ ঝাপসা',
      'headache',
      'blurred vision',
      'blurry vision',
    ],
  },
  {
    id: 'convulsions',
    order: 4,
    title_bn: 'খিঁচুনি',
    title_en: 'Convulsions or seizures',
    short_bn: 'খিঁচুনি হলে',
    icon: 'zap',
    keywords: [
      'খিঁচুনি',
      'খিচুনি',
      'অজ্ঞান',
      'কাঁপুনি',
      'convulsion',
      'seizure',
      'fits',
    ],
  },
  {
    id: 'high_fever',
    order: 5,
    title_bn: 'অতিরিক্ত জ্বর',
    title_en: 'High fever',
    short_bn: 'অতিরিক্ত জ্বর',
    icon: 'thermometer',
    keywords: [
      'অতিরিক্ত জ্বর',
      'খুব জ্বর',
      'তীব্র জ্বর',
      'জ্বর',
      'high fever',
      'fever',
    ],
  },
  {
    id: 'reduced_fetal_movement',
    order: 6,
    title_bn: 'বাচ্চার নড়াচড়া কমে যাওয়া',
    title_en: 'Reduced fetal movement',
    short_bn: 'বাচ্চা কম নড়লে',
    icon: 'baby',
    keywords: [
      'নড়াচড়া কম',
      'নড়ে না',
      'নড়ছে না',
      'বাচ্চা নড়ছে না',
      'নড়াচড়া কমে',
      'fetal movement',
      'baby not moving',
      'stopped moving',
    ],
  },
  {
    id: 'face_hand_swelling',
    order: 7,
    title_bn: 'মুখ বা হাত-পা হঠাৎ ফুলে যাওয়া',
    title_en: 'Sudden swelling of face, hands, or feet',
    short_bn: 'মুখ / হাত-পা ফোলা',
    icon: 'hand',
    keywords: [
      'ফুলে যাওয়া',
      'ফুলে গেছে',
      'মুখ ফোলা',
      'হাত ফোলা',
      'পা ফোলা',
      'হাত-পা ফুলে',
      'swelling',
      'swollen',
      'edema',
    ],
  },
  {
    id: 'water_break_breathing',
    order: 8,
    title_bn: 'সময়ের আগে পানি ভাঙা বা তীব্র শ্বাসকষ্ট',
    title_en: 'Premature water breaking or difficulty breathing',
    short_bn: 'পানি ভাঙা / শ্বাসকষ্ট',
    icon: 'wind',
    keywords: [
      'পানি ভাঙা',
      'পানি ভেঙে',
      'পানি ভাঙছে',
      'শ্বাসকষ্ট',
      'শ্বাস নিতে কষ্ট',
      'দম বন্ধ',
      'water broke',
      'water breaking',
      'breathing',
      'shortness of breath',
    ],
  },
];

/**
 * Deterministic safety detector for chat & voice inputs.
 * Matches any of the 8 standardized danger signs without relying on LLM latency.
 */
export function detectDangerSignsFromText(message = '', explicitSignIds = []) {
  const normalized = String(message).toLowerCase().trim();
  const matchedIds = new Set(explicitSignIds);

  if (normalized) {
    for (const sign of DANGER_SIGNS) {
      const hasMatch = sign.keywords.some((kw) => normalized.includes(kw.toLowerCase()));
      if (hasMatch) {
        matchedIds.add(sign.id);
      }
    }
  }

  return DANGER_SIGNS.filter((sign) => matchedIds.has(sign.id));
}

export const CLINICAL_SAFETY_POLICY = {
  neverPrescribeMedication: true,
  requireEmergencyOverrideOnRedFlag: true,
  standardizedDangerSignCount: DANGER_SIGNS.length,
};
