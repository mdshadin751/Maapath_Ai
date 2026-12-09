const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

/**
 * Convert ASCII digits (0-9) into Bengali digits (০-৯).
 */
export function toBnDigits(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\d/g, (digit) => BN_DIGITS[Number(digit)]);
}

/**
 * Format numeric strings cleanly for the active UI language.
 */
export function formatNum(value, isBn) {
  if (value === null || value === undefined) return '';
  return isBn ? toBnDigits(value) : String(value);
}
