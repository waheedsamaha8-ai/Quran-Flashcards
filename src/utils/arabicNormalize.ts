/**
 * Normalizes Arabic Quranic text by stripping tashkeel (diacritics),
 * Uthmanic pause marks, tatweel, and unifying Alef/Yaa/Taa forms
 * for reliable matching during Voice Recitation.
 */
export function normalizeArabicText(input: string): string {
  if (!input) return '';
  return input
    // Remove Quranic annotation signs & pause symbols
    .replace(/[\u06D6-\u06ED]/g, '')
    // Remove standard Arabic diacritics & superscript alef
    .replace(/[\u064B-\u065F\u0670\u0610-\u061A]/g, '')
    // Remove tatweel
    .replace(/\u0640/g, '')
    // Remove verse markers and numbers
    .replace(/[﴿﴾0-9٠-٩۞]/g, '')
    // Normalize Alef variants (أ إ آ ٱ -> ا)
    .replace(/[أإآٱ]/g, 'ا')
    // Normalize Alef Maksura to Yaa
    .replace(/ى/g, 'ي')
    // Normalize Taa Marbuta to Haa
    .replace(/ة/g, 'ه')
    // Normalize Waw/Yaa with Hamza
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    // Strip punctuation
    .replace(/[^\u0621-\u064A\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Simple Levenshtein similarity between two normalized Arabic words (0..1)
 */
export function arabicWordSimilarity(a: string, b: string): number {
  const s1 = normalizeArabicText(a);
  const s2 = normalizeArabicText(b);
  if (!s1 || !s2) return 0;
  if (s1 === s2) return 1;
  if (s1.includes(s2) || s2.includes(s1)) {
    const ratio = Math.min(s1.length, s2.length) / Math.max(s1.length, s2.length);
    if (ratio >= 0.72) return 0.9;
  }

  const m = s1.length;
  const n = s2.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }

  const maxLen = Math.max(m, n);
  return maxLen === 0 ? 1 : 1 - dp[m][n] / maxLen;
}

export function toArabicDigits(num: number | string): string {
  const digits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(num).replace(/\d/g, (d) => digits[parseInt(d, 10)] ?? d);
}

export function formatRelativeInterval(minutes: number): string {
  if (minutes < 60) return `بعد ${toArabicDigits(Math.max(1, Math.round(minutes)))} د`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `بعد ${toArabicDigits(hours)} س`;
  const days = Math.round(hours / 24);
  if (days === 1) return 'غداً';
  if (days === 2) return 'بعد يومين';
  return `بعد ${toArabicDigits(days)} أيام`;
}
