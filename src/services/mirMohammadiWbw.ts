import type { Word } from './quranApi';

export interface MirRecitationChunk {
  /** Inclusive 0-based index into ayah.words */
  startWordIndex: number;
  /** Inclusive 0-based index into ayah.words */
  endWordIndex: number;
  /** Exact chunk start time (seconds) inside the source verse MP3 */
  startTime: number;
  /** Exact chunk end time (seconds) inside the source verse MP3 */
  endTime: number;
  /** Optional source Ayah number when archive audio spilled into an adjacent Ayah's MP3 */
  sourceAyahNumber?: number;
}

export interface MirNeighborAyah {
  ayahNumber: number;
  words: Word[];
}

export interface MirNeighborContext {
  prevAyah?: MirNeighborAyah;
  nextAyah?: MirNeighborAyah;
}

export interface MirVerseAudioBundle {
  blobUrl: string;
  chunks: MirRecitationChunk[];
  duration: number;
}

// Verified complete 114-Surah / 6,236-Ayah Word-by-Word Quran by Sheikh Ibrahim Mir Mohammadi
// ("المصحف المعلم بالوقف على كل كلمة") on Internet Archive with CORS enabled.
const MIR_MOHAMMADI_ARCHIVE_BASE =
  'https://archive.org/download/eeee20261024_0531eeeee/%D9%85%D8%B5%D8%AD%D9%81%20%D8%A5%D8%A8%D8%B1%D8%A7%D9%87%D9%8A%D9%85%20%D9%85%D9%8A%D8%B1%20%D9%85%D8%AD%D9%85%D8%AF%D9%8A%20%D9%85%D9%82%D8%B3%D9%85%20%D8%A2%D9%8A%D8%A7%D8%AA%20%D9%83%D8%A7%D9%85%D9%84.zip/';

const CHUNKS_STORAGE_KEY = 'quran_mir_wbw_chunks_v8';
const LEGACY_CHUNKS_STORAGE_KEYS = ['quran_mir_wbw_chunks_v7', 'quran_mir_wbw_chunks_v6'];
const MAX_PERSISTED_VERSES = 400;
const MAX_BLOB_CACHE_SIZE = 32;

type PersistedMirChunkTuple =
  | [number, number, number, number]
  | [number, number, number, number, number];

interface PersistedMirChunksEntry {
  wordCount: number;
  duration: number;
  /** Compact tuples: [startWordIndex, endWordIndex, startTime, endTime, sourceAyahNumber?] */
  chunks: PersistedMirChunkTuple[];
}

interface TimedSpeechIsland {
  start: number;
  end: number;
  paddedStart: number;
  paddedEnd: number;
  sourceAyahNumber: number;
}

interface RawDecodedMirVerse {
  blobUrl: string;
  duration: number;
  islands: TimedSpeechIsland[];
}

const blobBundleCache = new Map<string, MirVerseAudioBundle>();
const decodedVerseCache = new Map<string, RawDecodedMirVerse>();
const rawBlobUrlCache = new Map<string, string>();
const inflightRequests = new Map<string, Promise<MirVerseAudioBundle | null>>();
const rawDecodeInflight = new Map<string, Promise<RawDecodedMirVerse | null>>();
const rawBlobInflight = new Map<string, Promise<string | null>>();
let persistedChunksCache: Record<string, PersistedMirChunksEntry> | null = null;
let protectedBlobUrl: string | null = null;

const pad3 = (n: number): string => String(n).padStart(3, '0');

export const getMirVerseKey = (surahId: number, ayahNumber: number): string =>
  `${surahId}:${ayahNumber}`;

export const getMirMohammadiDirectUrl = (surahId: number, ayahNumber: number): string =>
  `${MIR_MOHAMMADI_ARCHIVE_BASE}${pad3(surahId)}${pad3(ayahNumber)}.mp3`;

export const getMirMohammadiVerseUrl = (surahId: number, ayahNumber: number): string =>
  `/api/mir/audio/${pad3(surahId)}${pad3(ayahNumber)}.mp3`;

export const setProtectedMirBlobUrl = (url: string | null): void => {
  protectedBlobUrl = url;
};

const loadPersistedChunksStore = (): Record<string, PersistedMirChunksEntry> => {
  if (persistedChunksCache) return persistedChunksCache;
  try {
    for (const legacyKey of LEGACY_CHUNKS_STORAGE_KEYS) {
      localStorage.removeItem(legacyKey);
    }
    const raw = localStorage.getItem(CHUNKS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        persistedChunksCache = parsed;
        return persistedChunksCache;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  persistedChunksCache = {};
  return persistedChunksCache;
};

const serializeChunkTuple = (
  c: MirRecitationChunk,
  ownAyahNumber: number
): PersistedMirChunkTuple => {
  const s = Number(c.startTime.toFixed(3));
  const e = Number(c.endTime.toFixed(3));
  if (c.sourceAyahNumber !== undefined && c.sourceAyahNumber !== ownAyahNumber) {
    return [c.startWordIndex, c.endWordIndex, s, e, c.sourceAyahNumber];
  }
  return [c.startWordIndex, c.endWordIndex, s, e];
};

const deserializeChunkTuple = (tuple: PersistedMirChunkTuple): MirRecitationChunk => {
  const [startWordIndex, endWordIndex, startTime, endTime, sourceAyahNumber] = tuple;
  return sourceAyahNumber !== undefined
    ? { startWordIndex, endWordIndex, startTime, endTime, sourceAyahNumber }
    : { startWordIndex, endWordIndex, startTime, endTime };
};

const savePersistedChunks = (
  key: string,
  ownAyahNumber: number,
  wordCount: number,
  duration: number,
  chunks: MirRecitationChunk[]
): void => {
  const store = loadPersistedChunksStore();
  store[key] = {
    wordCount,
    duration: Number(duration.toFixed(3)),
    chunks: chunks.map((c) => serializeChunkTuple(c, ownAyahNumber)),
  };

  const keys = Object.keys(store);
  if (keys.length > MAX_PERSISTED_VERSES) {
    const excess = keys.length - MAX_PERSISTED_VERSES;
    for (let i = 0; i < excess; i++) {
      delete store[keys[i]];
    }
  }

  try {
    localStorage.setItem(CHUNKS_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
};

/**
 * Synchronously retrieves already-analyzed Sheikh Ibrahim Mir Mohammadi recitation chunks
 * from RAM or localStorage so card boundaries match his recitation from the very first render.
 */
export const getCachedMirChunks = (
  surahId: number,
  ayahNumber: number,
  expectedWordCount: number
): MirRecitationChunk[] | undefined => {
  const key = getMirVerseKey(surahId, ayahNumber);
  const mem = blobBundleCache.get(key);
  if (mem && mem.chunks.length > 0) {
    const lastEnd = mem.chunks[mem.chunks.length - 1].endWordIndex;
    if (lastEnd === expectedWordCount - 1) {
      return mem.chunks;
    }
  }

  const persisted = loadPersistedChunksStore()[key];
  if (persisted && persisted.wordCount === expectedWordCount && persisted.chunks.length > 0) {
    return persisted.chunks.map(deserializeChunkTuple);
  }

  return undefined;
};

const WASL_BOUND_WORDS = new Set([
  'في',
  'من',
  'عن',
  'على',
  'علي',
  'إلى',
  'الي',
  'إلا',
  'الا',
  'إن',
  'ان',
  'أن',
  'ذو',
  'ذي',
  'ذات',
  'أولو',
  'أولي',
  'دون',
  'بين',
  'عند',
  'غير',
  'مثل',
  'مع',
  'حتى',
  'حتي',
  'لا',
  'لم',
  'لن',
  'لو',
  'قد',
  'يا',
  'أي',
  'اي',
  'بما',
  'مما',
  'عما',
  'وفي',
  'ومن',
  'وعلى',
  'وإلى',
  'فمن',
  'وإن',
  'فإن',
  'وأن',
]);

const stripArabicMarks = (text: string): string =>
  text.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u06DF\u06E0\u200C]/g, '').replace(/ٱ/g, 'ا');

/**
 * Detects an Uthmani cross-word Idgham Shaddah placed on the very first base letter of a word
 * (e.g. لِّلنَّاسِ, مِّنْ, نَّفْسٍ, مُّحْكَمَـٰتٌ). Reciters almost never break across this liaison.
 */
const startsWithIdghamShaddah = (wordText: string): boolean => {
  const t = wordText.trim();
  if (!t) return false;
  let i = 1;
  while (i < t.length && /[\u064B-\u065F\u0670\u06D6-\u06ED]/.test(t[i])) {
    if (t[i] === 'ّ') return true;
    i++;
  }
  return false;
};

interface UthmaniToken {
  ch: string;
  marks: string;
}

/**
 * Contextual Uthmani Mora / Tajweed Duration Estimator:
 * Computes the true spoken duration weight (in morae/beats) of an Arabic Quranic word
 * strictly from Uthmani script & Tajweed rules — accurately modeling stop (وقف) vs. connect (وصل):
 * - Iltiqa' as-Sakinayn: final long vowels (e.g. فِى ٱلسَّمَآءِ, أُو۟لُوا۟ ٱلْأَلْبَـٰبِ) drop when connected to ٱ.
 * - Madd Munfasil elongates ONLY when connected to a following Hamza, and drops to natural Madd on stop.
 * - Madd Muttasil / Madd Lazim stay elongated even on stop.
 * - Madd 'Arid lis-Sukun elongates on chunk/Ayah stops when ending on a consonant after a long vowel.
 * - Ghunnah (نّ, مّ, internal unvoweled Noon Sakinah, cross-word Idgham/Ikhfa/Ikhfa Shafawi) adds exact beats.
 */
const estimateWordMorae = (
  wordText: string,
  isChunkStart: boolean,
  isChunkEnd: boolean,
  isAyahEnd: boolean,
  nextWordText?: string
): number => {
  const parts = wordText
    .trim()
    .split(/\s+/)
    .filter((p) => /[أ-يٱء]/.test(p));
  if (parts.length > 1) {
    let total = 0;
    for (let idx = 0; idx < parts.length; idx++) {
      total += estimateWordMorae(
        parts[idx],
        isChunkStart && idx === 0,
        isChunkEnd && idx === parts.length - 1,
        isAyahEnd && idx === parts.length - 1,
        idx + 1 < parts.length ? parts[idx + 1] : nextWordText
      );
    }
    return total;
  }

  const t = wordText.replace(/[ۖۗۘۙۚۛۜ۠ۡۢ۞۩\u0640\u200C]/g, '').trim();
  const rawTokens: UthmaniToken[] = [];

  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (/[\u064B-\u065F\u0670\u06D6-\u06ED]/.test(ch)) {
      if (rawTokens.length > 0) {
        rawTokens[rawTokens.length - 1].marks += ch;
      }
    } else if (!/\s/.test(ch)) {
      rawTokens.push({ ch, marks: '' });
    }
  }

  // Strip silent trailing Alif al-Fariqah (ا۟ or silent ا after و, e.g., ءَامِنُوا۟, قَالُوٓا۟)
  const tokens: UthmaniToken[] = [];
  for (let i = 0; i < rawTokens.length; i++) {
    const tok = rawTokens[i];
    const isLastRaw = i === rawTokens.length - 1;
    if (
      tok.marks.includes('\u06DF') ||
      (isLastRaw && tok.ch === 'ا' && i > 0 && rawTokens[i - 1].ch === 'و')
    ) {
      continue;
    }
    tokens.push(tok);
  }

  const L = tokens.length;
  if (L === 0) return 1.5;

  const lastIdx = L - 1;
  const lastTok = tokens[lastIdx];
  const cleanWord = stripArabicMarks(t);
  const isLafzJalalah =
    cleanWord === 'الله' ||
    cleanWord === 'لله' ||
    cleanWord === 'بالله' ||
    cleanWord === 'والله' ||
    cleanWord === 'فالله' ||
    cleanWord === 'تالله' ||
    cleanWord === 'ولله';
  const hasTerminalMunfasil =
    (lastTok.marks.includes('ٓ') && /[اويى]/.test(lastTok.ch)) ||
    (lastTok.marks.includes('ٰ') && lastTok.marks.includes('ٓ'));
  const nextStartsWasl = Boolean(!isChunkEnd && nextWordText && nextWordText.trim().startsWith('ٱ'));

  let morae = 0;

  for (let i = 0; i < L; i++) {
    const { ch, marks } = tokens[i];
    const isLastTok = i === lastIdx;

    // Hamzat al-Wasl (ٱ): silent when connected mid-chunk; brief onset when starting a chunk
    if (ch === 'ٱ') {
      if (i === 0 && isChunkStart) morae += 0.65;
      continue;
    }

    // Unvoweled Lam Shamsiyah before Shaddah -> silent
    if (ch === 'ل' && marks === '' && i + 1 < L && tokens[i + 1].marks.includes('ّ')) {
      continue;
    }

    const hasShortVowel = /[\u064E\u064F\u0650]/.test(marks);
    const hasTanween = /[\u064B\u064C\u064D]/.test(marks);
    const hasSukun = /[\u0652\u06E1]/.test(marks);
    const hasShaddah = marks.includes('ّ');
    const hasDagger = marks.includes('ٰ');
    const hasMaddah = marks.includes('ٓ');

    const isPureLongVowel =
      /[اويى]/.test(ch) && !hasShortVowel && !hasTanween && !hasSukun && !hasShaddah && i > 0;

    if (isPureLongVowel) {
      // Iltiqa' as-Sakinayn: trailing long vowel drops completely when connected to ٱ
      morae += isLastTok && nextStartsWasl ? 0.05 : 1.25;
    } else if (hasShortVowel || hasTanween) {
      if (isLastTok && isChunkEnd && !hasTanween) {
        morae += 0.65;
      } else if (isLastTok && isChunkEnd && marks.includes('\u064B')) {
        morae += 1.45; // Madd 'Iwad on Fathatayn stop (e.g. كُفُوًا)
      } else {
        morae += 1.0;
      }
    } else if (hasSukun) {
      morae += 0.55;
    } else if (ch === 'ن' && marks === '' && !isLastTok) {
      // Unvoweled Noon Sakinah inside word (Ikhfa/Idgham, e.g. عِندِ, أَنزَلَ, كُنتُمْ) -> full 2-beat Ghunnah
      morae += 2.35;
    } else {
      morae += 0.5;
    }

    if (hasDagger) {
      morae += isLastTok && nextStartsWasl ? 0.05 : 1.25;
    }

    // Leading Shaddah (i === 0) in Uthmani script marks cross-word Idgham (e.g. مِّن, لِّلنَّاسِ);
    // it is ONLY pronounced when connected to a preceding word, never at chunk start.
    if (hasShaddah && !(i === 0 && isChunkStart)) {
      morae += ch === 'ن' || ch === 'م' ? 2.15 : 0.75;
    }

    if (hasMaddah) {
      const isThisTerminalMunfasil = hasTerminalMunfasil && isLastTok;
      if (isThisTerminalMunfasil) {
        if (!isChunkEnd && nextWordText && /^[ءأإآ]/.test(stripArabicMarks(nextWordText))) {
          morae += 3.5; // Madd Munfasil active ONLY when connected to Hamza
        }
      } else {
        // Madd Muttasil or Madd Lazim (always elongated even on stop)
        const nextHasShaddah = i + 1 < L && tokens[i + 1].marks.includes('ّ');
        morae += nextHasShaddah ? 5.6 : 4.2;
        if (isChunkEnd && i + 1 < L && tokens[i + 1].ch === 'ء') {
          morae += 1.2;
        }
      }
    }
  }

  // Lafz al-Jalalah (ٱللَّهِ / لِلَّهِ): spoken elongated Alif on Lam is unwritten in Uthmani text
  if (isLafzJalalah && !t.includes('ٰ')) {
    morae += 1.65;
    if (isChunkEnd) {
      morae += isAyahEnd ? 2.6 : 1.5; // Madd 'Arid lis-Sukun on stopping at ٱللَّاهْ
    }
  }

  // Small Waw/Ya Silah (ۥ / ۦ) when connected
  if (/[ۥۦ]/.test(t) && !isChunkEnd) {
    morae += 1.0;
  }

  // Madd 'Arid lis-Sukun on chunk/Ayah stop (ONLY when final spoken token is a consonant preceded by a long vowel
  // and not a bound non-stop particle like دُونِ)
  if (
    isChunkEnd &&
    !isLafzJalalah &&
    !hasTerminalMunfasil &&
    !t.includes('ٓ') &&
    !WASL_BOUND_WORDS.has(cleanWord) &&
    L >= 2
  ) {
    const lastIsConsonant = !(/[اويى]/.test(lastTok.ch) && !/[\u064E\u064F\u0650\u0652\u06E1ّ]/.test(lastTok.marks));
    const penult = tokens[L - 2];
    const penultIsLong =
      (/[اويى]/.test(penult.ch) && !/[\u064E\u064F\u0650\u0652\u06E1ّ]/.test(penult.marks)) ||
      penult.marks.includes('ٰ');

    if (lastIsConsonant && penultIsLong) {
      morae += isAyahEnd ? 3.2 : 1.5;
    } else if (isAyahEnd) {
      morae += 1.0;
    }
  }

  // Cross-word Ikhfa / Idgham / Ikhfa Shafawi Ghunnah when connected to next word
  // Skip if next word ALREADY begins with an Uthmani Idgham Shaddah (avoid double-counting Ghunnah)
  if (!isChunkEnd && nextWordText && !startsWithIdghamShaddah(nextWordText)) {
    const nClean = stripArabicMarks(nextWordText);
    const endsTanween = /[\u064B\u064C\u064D]/.test(lastTok.marks);
    const endsUnvoweledNoon = lastTok.ch === 'ن' && !/[\u064E\u064F\u0650]/.test(lastTok.marks);
    const endsMeemBeforeBaMeem = lastTok.ch === 'م' && /^[بم]/.test(nClean);
    if ((endsTanween || endsUnvoweledNoon) && !/^[ءهعحغخلر]/.test(nClean)) {
      morae += 1.85;
    } else if (endsMeemBeforeBaMeem) {
      morae += 1.6;
    }
  }

  return Math.max(1.3, morae);
};

interface AlignmentSubWord {
  arabic: string;
  hasPauseAfter: boolean;
  origIdx: number;
}

const computePairLiaisonScore = (prevWord: AlignmentSubWord, nextWord: AlignmentSubWord): number => {
  // Never join across an explicit Quranic Waqf pause sign
  if (prevWord.hasPauseAfter) return -5.0;

  let bonus = 0;
  const pRaw = prevWord.arabic.trim();
  const nRaw = nextWord.arabic.trim();
  const pClean = stripArabicMarks(pRaw);
  const nClean = stripArabicMarks(nRaw);

  // 1. Cross-word Uthmani Idgham Shaddah (e.g. هُدًى لِّلنَّاسِ, كُلٌّ مِّنْ, مِّن نَّفْسٍ)
  if (startsWithIdghamShaddah(nRaw)) {
    bonus += 1.85;
  }

  // 2. Lafz al-Jalalah / Hamzat Wasl (ٱل)
  if (nClean === 'الله' || nClean === 'لله') {
    bonus += 1.2;
  } else if (nRaw.startsWith('ٱ') || nClean.startsWith('ال')) {
    bonus += 0.85;
  }

  // 3. Tanween / unvoweled Noon Sakinah Ikhfa/Idgham (Izhar carries explicit sukun ۡ in Uthmani)
  if (!startsWithIdghamShaddah(nRaw)) {
    const pEndsTanween = /[\u064B\u064C\u064D]/.test(pRaw.slice(-3));
    const pEndsIkhfaNoon = pRaw.endsWith('ن');
    if ((pEndsTanween || pEndsIkhfaNoon) && !/^[ءهعحغخلر]/.test(nClean)) {
      bonus += 0.7;
    }
  }

  // 4. Ikhfa Shafawi / Idgham Mithlayn (م + ب/م)
  if (pClean.endsWith('م') && /^[بم]/.test(nClean)) {
    bonus += 0.55;
  }

  // 5. Bound preposition / particle specifically before ٱ (e.g. فِى ٱلسَّمَآءِ, إِلَى ٱلْمَوْتِ, أُو۟لُوا۟ ٱلْأَلْبَـٰبِ)
  if (WASL_BOUND_WORDS.has(pClean)) {
    if (nRaw.startsWith('ٱ') || nClean.startsWith('ال')) {
      bonus += 1.15;
    } else {
      bonus += 0.25;
    }
  }

  return bonus;
};

interface SpeechIsland {
  start: number;
  end: number;
}

const buildAlignmentSubWords = (words: Word[]): AlignmentSubWord[] => {
  const subWords: AlignmentSubWord[] = [];
  for (let origIdx = 0; origIdx < words.length; origIdx++) {
    const w = words[origIdx];
    const hasExplicitPause = Boolean(w.hasPauseAfter) || /[ۖۗۘۙۚۛۜ]/.test(w.arabic);
    // Filter strictly to tokens containing real Arabic letters so standalone Waqf signs (ۖ ۗ ۘ ۙ ۚ ۛ ۜ),
    // Rub el Hizb marks (۞), or Sajdah signs (۩) never become ghost sub-words that steal speech islands.
    const parts = w.arabic
      .trim()
      .split(/\s+/)
      .filter((p) => /[أ-يٱء]/.test(p));
    if (parts.length === 0) {
      subWords.push({ arabic: w.arabic, hasPauseAfter: hasExplicitPause, origIdx });
    } else {
      for (let pIdx = 0; pIdx < parts.length; pIdx++) {
        subWords.push({
          arabic: parts[pIdx],
          hasPauseAfter: pIdx === parts.length - 1 ? hasExplicitPause : false,
          origIdx,
        });
      }
    }
  }
  return subWords;
};

/**
 * Extracts raw acoustic speech islands from Sheikh Ibrahim Mir Mohammadi's MP3 waveform
 * across ALL 114 Surahs (handling BOTH long-pause Surahs like 2–3 and truncated-silence Surahs 4–114)
 * via a Hybrid Digital-Zero Splice + Long-Pause Detector, computing zero-bleed padded audio bounds
 * inside the source MP3 before any cross-Ayah spillover adjustment occurs.
 */
const extractAcousticIslands = (
  audioBuffer: AudioBuffer,
  sourceAyahNumber: number
): TimedSpeechIsland[] => {
  const duration = audioBuffer.duration;
  const sampleRate = audioBuffer.sampleRate;
  const channelData = audioBuffer.getChannelData(0);

  if (duration <= 0.1 || channelData.length === 0) {
    return [
      {
        start: 0,
        end: Math.max(0.4, duration),
        paddedStart: 0,
        paddedEnd: Math.max(0.4, duration),
        sourceAyahNumber,
      },
    ];
  }

  // 15ms RMS energy envelope: fine enough to catch 30ms–120ms digital-zero splice markers
  // in Surah 4+ truncated-silence recordings while suppressing single-cycle waveform noise.
  const frameSec = 0.015;
  const frameSamples = Math.max(1, Math.round(sampleRate * frameSec));
  const numFrames = Math.floor(channelData.length / frameSamples);

  if (numFrames < 6) {
    return [
      {
        start: 0,
        end: duration,
        paddedStart: 0,
        paddedEnd: duration,
        sourceAyahNumber,
      },
    ];
  }

  const rms = new Float32Array(numFrames);
  for (let f = 0; f < numFrames; f++) {
    const base = f * frameSamples;
    let sumSq = 0;
    for (let s = 0; s < frameSamples; s++) {
      const v = channelData[base + s];
      sumSq += v * v;
    }
    rms[f] = Math.sqrt(sumSq / frameSamples);
  }

  // Adaptive vocal energy threshold calibrated across all 114 Surahs
  const sortedRms = Array.from(rms).sort((a, b) => a - b);
  const p10 = sortedRms[Math.floor(sortedRms.length * 0.1)] || 0.002;
  const p75 = sortedRms[Math.floor(sortedRms.length * 0.75)] || 0.05;
  const p90 = sortedRms[Math.floor(sortedRms.length * 0.9)] || p75;
  const speechThreshold = Math.max(0.005, Math.min(p75 * 0.14, Math.max(p10 * 2.2, p75 * 0.11)));

  // 1. Extract raw audible islands above speechThreshold
  const rawIslands: SpeechIsland[] = [];
  let inSpeech = false;
  let speechStart = 0;

  for (let f = 0; f < numFrames; f++) {
    const isAudible = rms[f] >= speechThreshold;
    if (isAudible && !inSpeech) {
      inSpeech = true;
      speechStart = f * frameSec;
    } else if (!isAudible && inSpeech) {
      inSpeech = false;
      rawIslands.push({ start: speechStart, end: f * frameSec });
    }
  }
  if (inSpeech) {
    rawIslands.push({ start: speechStart, end: duration });
  }

  // 2. Hybrid Splice + Long-Pause Boundary Classifier
  const DIGITAL_ZERO_RMS = 0.00025;
  const hasDigitalZeroSplice = (gapStart: number, gapEnd: number): boolean => {
    if (gapEnd - gapStart < 0.06) return false;
    const f0 = Math.max(0, Math.floor(gapStart / frameSec));
    const f1 = Math.min(numFrames, Math.ceil(gapEnd / frameSec));
    let consecutiveZeros = 0;
    for (let f = f0; f < f1; f++) {
      if (rms[f] < DIGITAL_ZERO_RMS) {
        consecutiveZeros++;
        if (consecutiveZeros >= 2) return true; // >= 30ms digital zero
      } else {
        consecutiveZeros = 0;
      }
    }
    return false;
  };

  const isTruePauseGap = (gapStart: number, gapEnd: number): boolean => {
    if (gapEnd - gapStart >= 0.56) return true;
    return hasDigitalZeroSplice(gapStart, gapEnd);
  };

  const bridged: SpeechIsland[] = [];
  for (const isl of rawIslands) {
    if (bridged.length > 0 && !isTruePauseGap(bridged[bridged.length - 1].end, isl.start)) {
      bridged[bridged.length - 1].end = isl.end;
    } else {
      bridged.push({ ...isl });
    }
  }

  // 3. Validate each island's real vocal energy & duration
  const measureIslandP80 = (isl: SpeechIsland): number => {
    const f0 = Math.max(0, Math.floor(isl.start / frameSec));
    const f1 = Math.min(numFrames, Math.ceil(isl.end / frameSec));
    if (f1 <= f0) return 0;
    const vals: number[] = [];
    for (let f = f0; f < f1; f++) vals.push(rms[f]);
    vals.sort((a, b) => a - b);
    return vals[Math.floor(vals.length * 0.8)] || 0;
  };

  const islands = bridged.filter(
    (isl) => isl.end - isl.start >= 0.22 && measureIslandP80(isl) >= p90 * 0.25
  );

  if (islands.length === 0) {
    return [
      {
        start: 0,
        end: duration,
        paddedStart: 0,
        paddedEnd: duration,
        sourceAyahNumber,
      },
    ];
  }

  // 4. Intra-word fragment protection ONLY for non-spliced analog pauses
  if (islands.length >= 3) {
    const gapList: number[] = [];
    for (let i = 0; i < islands.length - 1; i++) {
      gapList.push(islands[i + 1].start - islands[i].end);
    }
    const sortedGaps = [...gapList].sort((a, b) => a - b);
    const medianGap = sortedGaps[Math.floor(sortedGaps.length * 0.5)] || 0.9;

    if (medianGap >= 0.65) {
      const intraWordGapLimit = Math.min(0.68, medianGap * 0.65);
      let mergedAny = true;
      while (mergedAny && islands.length >= 2) {
        mergedAny = false;
        for (let i = 0; i < islands.length - 1; i++) {
          const gap = islands[i + 1].start - islands[i].end;
          const leftDur = islands[i].end - islands[i].start;
          const rightDur = islands[i + 1].end - islands[i + 1].start;
          if (
            gap < intraWordGapLimit &&
            (leftDur < 0.45 || rightDur < 0.45) &&
            !hasDigitalZeroSplice(islands[i].end, islands[i + 1].start)
          ) {
            islands[i] = { start: islands[i].start, end: islands[i + 1].end };
            islands.splice(i + 1, 1);
            mergedAny = true;
            break;
          }
        }
      }
    }
  }

  // 5. Attach zero-bleed padded audio bounds within this source MP3
  const K = islands.length;
  return islands.map((isl, idx) => {
    const prevEnd = idx > 0 ? islands[idx - 1].end : 0;
    const nextStart = idx < K - 1 ? islands[idx + 1].start : duration;
    const minStart = idx > 0 ? (prevEnd + isl.start) / 2 : 0;
    const maxEnd = idx < K - 1 ? (isl.end + nextStart) / 2 : duration;
    const paddedStart = Number(Math.max(minStart, Math.max(0, isl.start - 0.045)).toFixed(3));
    const paddedEnd = Number(
      Math.max(paddedStart + 0.16, Math.min(maxEnd, Math.min(duration, isl.end + 0.1))).toFixed(3)
    );
    return {
      start: isl.start,
      end: isl.end,
      paddedStart,
      paddedEnd,
      sourceAyahNumber,
    };
  });
};

interface DpSpanResult {
  startSubIdx: number;
  endSubIdx: number;
  islandIdx: number;
  morae: number;
}

interface AlignmentEvaluation {
  spans: DpSpanResult[];
  durCost: number;
  avgDurCost: number;
  rate: number;
}

const computeApproxVerseMorae = (subWords: AlignmentSubWord[]): number => {
  let total = 0;
  for (let m = 0; m < subWords.length; m++) {
    total += estimateWordMorae(
      subWords[m].arabic,
      true,
      m === subWords.length - 1,
      m === subWords.length - 1,
      subWords[m + 1]?.arabic
    );
  }
  return total;
};

/**
 * Runs two-pass Contextual Tajweed Mora Dynamic Programming aligning N sub-words onto K islands.
 * When `forcedRate` is supplied (joint two-verse spillover comparison), evaluates duration fit at
 * the shared speaking rate while still returning each verse's own implied speaking rate.
 */
const evaluateSubWordAlignment = (
  subWords: AlignmentSubWord[],
  islands: TimedSpeechIsland[],
  forcedRate?: number
): AlignmentEvaluation => {
  const N = subWords.length;
  const K = islands.length;
  if (N === 0 || K === 0 || K > N) {
    return { spans: [], durCost: 1e9, avgDurCost: 1e9, rate: 0 };
  }

  const totalIslandDur = islands.reduce((acc, isl) => acc + Math.max(0.25, isl.end - isl.start), 0) || 1;

  if (K === 1) {
    let sum = 0;
    for (let m = 0; m < N; m++) {
      sum += estimateWordMorae(
        subWords[m].arabic,
        m === 0,
        m === N - 1,
        m === N - 1,
        m < N - 1 ? subWords[m + 1].arabic : undefined
      );
    }
    const morae = sum + 0.55;
    const rate = totalIslandDur / Math.max(1, morae);
    const evalRate = forcedRate ?? rate;
    const predDur = Math.max(0.25, morae * evalRate);
    const actualDur = Math.max(0.25, islands[0].end - islands[0].start);
    const logRatio = Math.log(predDur / actualDur);
    const relErr = (predDur - actualDur) / Math.max(1.0, actualDur);
    const durCost = logRatio * logRatio * 3.5 + relErr * relErr * 1.5;
    return {
      spans: [{ startSubIdx: 0, endSubIdx: N - 1, islandIdx: 0, morae }],
      durCost,
      avgDurCost: durCost,
      rate,
    };
  }

  const spanMorae: Float64Array[] = Array.from({ length: N }, () => new Float64Array(N + 1));
  for (let i = 0; i < N; i++) {
    for (let j = i + 1; j <= N; j++) {
      let sum = 0;
      for (let m = i; m < j; m++) {
        sum += estimateWordMorae(
          subWords[m].arabic,
          m === i,
          m === j - 1,
          m === N - 1,
          m < j - 1 ? subWords[m + 1].arabic : undefined
        );
      }
      // Small vocal onset/release margin per spoken island
      spanMorae[i][j] = sum + 0.55;
    }
  }

  const runContextualDP = (
    secPerMora: number
  ): { spans: DpSpanResult[]; durCost: number } => {
    const INF = 1e9;
    const dp: number[][] = Array.from({ length: K + 1 }, () => new Array<number>(N + 1).fill(INF));
    const durDp: number[][] = Array.from({ length: K + 1 }, () => new Array<number>(N + 1).fill(INF));
    const parent: number[][] = Array.from({ length: K + 1 }, () => new Array<number>(N + 1).fill(-1));
    dp[0][0] = 0;
    durDp[0][0] = 0;

    for (let k = 1; k <= K; k++) {
      const actualDur = Math.max(0.25, islands[k - 1].end - islands[k - 1].start);
      const maxJ = N - (K - k);

      for (let j = k; j <= maxJ; j++) {
        for (let i = k - 1; i < j; i++) {
          if (dp[k - 1][i] >= INF) continue;

          const predDur = Math.max(0.25, spanMorae[i][j] * secPerMora);
          const logRatio = Math.log(predDur / actualDur);
          const relErr = (predDur - actualDur) / Math.max(1.0, actualDur);
          const dCost = logRatio * logRatio * 3.5 + relErr * relErr * 1.5;

          // Reward natural Quranic liaisons (Idgham Shaddah, Hamzat Wasl, Ikhfa, bound prepositions)
          // and strongly penalize crossing explicit Waqf pause signs
          let liaisonSum = 0;
          for (let m = i; m < j - 1; m++) {
            liaisonSum += computePairLiaisonScore(subWords[m], subWords[m + 1]);
          }
          let cost = dCost - liaisonSum * 0.34;

          // Conditional non-final stop penalties: only heavy when breaking an active Idgham or Wasl bond
          if (j < N) {
            const lastWordClean = stripArabicMarks(subWords[j - 1].arabic);
            const nextRaw = subWords[j].arabic.trim();
            const nextClean = stripArabicMarks(nextRaw);

            if (startsWithIdghamShaddah(nextRaw)) {
              cost += 0.9;
            }
            if (WASL_BOUND_WORDS.has(lastWordClean)) {
              if (nextRaw.startsWith('ٱ') || nextClean.startsWith('ال')) {
                cost += 0.85;
              } else {
                cost += 0.12;
              }
            }
          }

          const candidate = dp[k - 1][i] + cost;
          if (candidate < dp[k][j]) {
            dp[k][j] = candidate;
            durDp[k][j] = durDp[k - 1][i] + dCost;
            parent[k][j] = i;
          }
        }
      }
    }

    const spans: DpSpanResult[] = new Array(K);
    let cursor = N;
    for (let k = K; k >= 1; k--) {
      const startIdx = parent[k][cursor];
      const safeStart = startIdx >= 0 ? startIdx : Math.max(0, k - 1);
      spans[k - 1] = {
        startSubIdx: safeStart,
        endSubIdx: cursor - 1,
        islandIdx: k - 1,
        morae: spanMorae[safeStart][cursor],
      };
      cursor = safeStart;
    }
    return { spans, durCost: durDp[K][N] };
  };

  // Pass 1: initial verse speaking rate estimate
  const approxTotalMorae = computeApproxVerseMorae(subWords);
  const initialRate = forcedRate ?? totalIslandDur / Math.max(1, approxTotalMorae + K * 0.55);
  const pass1 = runContextualDP(initialRate);

  // Pass 2: refine exact speaking rate from Pass 1's contextual morae sum
  const refinedTotalMorae = pass1.spans.reduce((acc, s) => acc + s.morae, 0) || 1;
  const finalRate = forcedRate ?? totalIslandDur / refinedTotalMorae;
  const pass2 = runContextualDP(finalRate);
  const impliedMorae = pass2.spans.reduce((acc, s) => acc + s.morae, 0) || 1;

  return {
    spans: pass2.spans,
    durCost: pass2.durCost,
    avgDurCost: pass2.durCost / K,
    rate: totalIslandDur / impliedMorae,
  };
};

/**
 * Symmetric joint two-verse boundary spillover detector.
 * Detects when the archive MP3 slicer cut Verse A early so Verse A's ending fell into the
 * beginning of Verse B's MP3 (e.g., Al-Baqarah 2:147 -> 2:148, Al-An'am 6:159 -> 6:160,
 * Al-Jathiyah 45:6 -> 45:7, 45:10 -> 45:11, 45:12 -> 45:13).
 *
 * Returns `k >= 0`: the exact number of leading islands to move from start of B to end of A.
 * Because both A (forward check) and B (backward check) call this exact deterministic function
 * on the same `(A, B)` pair, both verses always agree 100% on the repaired boundary.
 */
const findForwardBoundaryShift = (
  wordsA: Word[],
  islandsA: TimedSpeechIsland[],
  wordsB: Word[],
  islandsB: TimedSpeechIsland[]
): number => {
  if (wordsA.length === 0 || wordsB.length === 0 || islandsA.length === 0 || islandsB.length < 2) {
    return 0;
  }

  const subA = buildAlignmentSubWords(wordsA);
  const subB = buildAlignmentSubWords(wordsB);
  const totalK = islandsA.length + islandsB.length;
  const totalDur =
    islandsA.reduce((a, x) => a + Math.max(0.25, x.end - x.start), 0) +
    islandsB.reduce((a, x) => a + Math.max(0.25, x.end - x.start), 0);
  const sharedRate =
    totalDur /
    Math.max(1, computeApproxVerseMorae(subA) + computeApproxVerseMorae(subB) + totalK * 0.55);

  const scoreShift = (
    k: number
  ): { k: number; score: number; rateA: number; rateB: number } | null => {
    const aIslands = k > 0 ? [...islandsA, ...islandsB.slice(0, k)] : islandsA;
    const bIslands = k > 0 ? islandsB.slice(k) : islandsB;
    if (aIslands.length === 0 || bIslands.length === 0) return null;
    if (aIslands.length > subA.length || bIslands.length > subB.length) return null;

    const evalA = evaluateSubWordAlignment(subA, aIslands, sharedRate);
    const evalB = evaluateSubWordAlignment(subB, bIslands, sharedRate);
    const rateRatio = Math.log(Math.max(0.05, evalA.rate) / Math.max(0.05, evalB.rate));
    const ratePenalty = rateRatio * rateRatio * 6.0;
    const avgDurCost = (evalA.durCost + evalB.durCost) / totalK;
    return {
      k,
      score: avgDurCost + ratePenalty,
      rateA: evalA.rate,
      rateB: evalB.rate,
    };
  };

  const base = scoreShift(0);

  // Guard against false shifts on normal boundaries: only test forward stealing when
  // either B overflows its word count (impossible without spillover) OR A is clearly shorter than B.
  if (base && base.rateA >= base.rateB * 0.86 && base.score < 0.75) {
    return 0;
  }

  const maxShift = Math.min(islandsB.length - 1, Math.max(0, subA.length - islandsA.length), 8);
  if (maxShift < 1) return 0;

  let best = base;
  for (let k = 1; k <= maxShift; k++) {
    const cand = scoreShift(k);
    if (!cand) continue;
    if (!best || cand.score < best.score) {
      best = cand;
    }
  }

  if (!best || best.k === 0) return 0;

  // When base (shift=0) was invalid (e.g. B had more islands than words), always accept the best valid shift.
  if (!base) return best.k;

  // Otherwise require a decisive improvement (>45% combined score reduction AND >= 0.18 absolute drop)
  if (best.score < base.score * 0.55 && base.score - best.score > 0.18) {
    return best.k;
  }

  return 0;
};

/**
 * Aligns an Ayah's words onto its finalized (spillover-repaired) acoustic speech islands,
 * collapsing multi-word Rasm Uthmani tokens cleanly back onto original word indices while
 * preserving per-chunk `sourceAyahNumber` whenever a chunk plays from a neighbor's MP3.
 */
const alignWordsToTimedIslands = (
  words: Word[],
  rawIslands: TimedSpeechIsland[],
  ownAyahNumber: number,
  fallbackDuration: number
): MirRecitationChunk[] => {
  const origN = words.length;
  if (origN === 0) return [];

  if (origN === 1 || rawIslands.length === 0) {
    const isl = rawIslands[0];
    return [
      {
        startWordIndex: 0,
        endWordIndex: origN - 1,
        startTime: isl ? isl.paddedStart : 0,
        endTime: isl ? isl.paddedEnd : Math.max(0.4, fallbackDuration),
        ...(isl && isl.sourceAyahNumber !== ownAyahNumber
          ? { sourceAyahNumber: isl.sourceAyahNumber }
          : {}),
      },
    ];
  }

  const subWords = buildAlignmentSubWords(words);
  const N = subWords.length;

  // Guarantee islands.length <= N (never split a single sub-word across two cards),
  // merging only adjacent islands that belong to the same source MP3 first.
  const islands: TimedSpeechIsland[] = rawIslands.map((isl) => ({ ...isl }));
  while (islands.length > N) {
    let minGap = Infinity;
    let mergeIdx = -1;
    for (let i = 0; i < islands.length - 1; i++) {
      if (islands[i].sourceAyahNumber !== islands[i + 1].sourceAyahNumber) continue;
      const gap = islands[i + 1].start - islands[i].end;
      if (gap < minGap) {
        minGap = gap;
        mergeIdx = i;
      }
    }
    if (mergeIdx === -1) {
      // Drop shortest trailing overflow island if no same-file pair remains
      islands.pop();
      continue;
    }
    islands[mergeIdx] = {
      start: islands[mergeIdx].start,
      end: islands[mergeIdx + 1].end,
      paddedStart: islands[mergeIdx].paddedStart,
      paddedEnd: islands[mergeIdx + 1].paddedEnd,
      sourceAyahNumber: islands[mergeIdx].sourceAyahNumber,
    };
    islands.splice(mergeIdx + 1, 1);
  }

  const K = islands.length;

  const collapseToOriginalWords = (
    rawSpans: Array<{ startSubIdx: number; endSubIdx: number; islandIdx: number }>
  ): MirRecitationChunk[] => {
    const merged: Array<{
      startWordIndex: number;
      endWordIndex: number;
      startIslandIdx: number;
      endIslandIdx: number;
      sourceAyahNumber: number;
    }> = [];

    for (const s of rawSpans) {
      const oStart = subWords[s.startSubIdx].origIdx;
      const oEnd = subWords[s.endSubIdx].origIdx;
      const isl = islands[s.islandIdx];

      if (merged.length > 0 && oStart <= merged[merged.length - 1].endWordIndex) {
        const last = merged[merged.length - 1];
        last.endWordIndex = Math.max(last.endWordIndex, oEnd);
        if (last.sourceAyahNumber === isl.sourceAyahNumber) {
          last.endIslandIdx = s.islandIdx;
        }
      } else {
        merged.push({
          startWordIndex: oStart,
          endWordIndex: oEnd,
          startIslandIdx: s.islandIdx,
          endIslandIdx: s.islandIdx,
          sourceAyahNumber: isl.sourceAyahNumber,
        });
      }
    }

    return merged.map((m) => ({
      startWordIndex: m.startWordIndex,
      endWordIndex: m.endWordIndex,
      startTime: islands[m.startIslandIdx].paddedStart,
      endTime: islands[m.endIslandIdx].paddedEnd,
      ...(m.sourceAyahNumber !== ownAyahNumber ? { sourceAyahNumber: m.sourceAyahNumber } : {}),
    }));
  };

  if (K === 1) {
    return collapseToOriginalWords([{ startSubIdx: 0, endSubIdx: N - 1, islandIdx: 0 }]);
  }

  if (K === N) {
    return collapseToOriginalWords(
      islands.map((_, k) => ({ startSubIdx: k, endSubIdx: k, islandIdx: k }))
    );
  }

  const evaluation = evaluateSubWordAlignment(subWords, islands);
  return collapseToOriginalWords(evaluation.spans);
};

const isBlobUrlReferenced = (url: string): boolean => {
  if (url === protectedBlobUrl) return true;
  for (const b of blobBundleCache.values()) {
    if (b.blobUrl === url) return true;
  }
  for (const d of decodedVerseCache.values()) {
    if (d.blobUrl === url) return true;
  }
  for (const u of rawBlobUrlCache.values()) {
    if (u === url) return true;
  }
  return false;
};

const safeRevokeBlobUrl = (url: string): void => {
  if (isBlobUrlReferenced(url)) return;
  try {
    URL.revokeObjectURL(url);
  } catch {
    // Ignore revoke errors
  }
};

const putInDecodedCache = (key: string, entry: RawDecodedMirVerse): void => {
  if (decodedVerseCache.has(key)) {
    decodedVerseCache.delete(key);
  }
  decodedVerseCache.set(key, entry);
  rawBlobUrlCache.set(key, entry.blobUrl);

  if (decodedVerseCache.size > MAX_BLOB_CACHE_SIZE) {
    for (const [oldKey, oldEntry] of decodedVerseCache.entries()) {
      if (decodedVerseCache.size <= MAX_BLOB_CACHE_SIZE) break;
      if (oldKey === key || oldEntry.blobUrl === protectedBlobUrl) continue;
      decodedVerseCache.delete(oldKey);
      if (rawBlobUrlCache.get(oldKey) === oldEntry.blobUrl && !blobBundleCache.has(oldKey)) {
        rawBlobUrlCache.delete(oldKey);
      }
      safeRevokeBlobUrl(oldEntry.blobUrl);
    }
  }
};

const putInBlobCache = (key: string, bundle: MirVerseAudioBundle): void => {
  if (blobBundleCache.has(key)) {
    blobBundleCache.delete(key);
  }
  blobBundleCache.set(key, bundle);
  rawBlobUrlCache.set(key, bundle.blobUrl);

  if (blobBundleCache.size > MAX_BLOB_CACHE_SIZE) {
    for (const [oldKey, oldBundle] of blobBundleCache.entries()) {
      if (blobBundleCache.size <= MAX_BLOB_CACHE_SIZE) break;
      if (oldKey === key || oldBundle.blobUrl === protectedBlobUrl) continue;
      blobBundleCache.delete(oldKey);
      if (rawBlobUrlCache.get(oldKey) === oldBundle.blobUrl && !decodedVerseCache.has(oldKey)) {
        rawBlobUrlCache.delete(oldKey);
      }
      safeRevokeBlobUrl(oldBundle.blobUrl);
    }
  }
};

export const getCachedMirVerseBundle = (
  surahId: number,
  ayahNumber: number
): MirVerseAudioBundle | undefined => {
  const key = getMirVerseKey(surahId, ayahNumber);
  const existing = blobBundleCache.get(key);
  if (existing) {
    blobBundleCache.delete(key);
    blobBundleCache.set(key, existing);
  }
  return existing;
};

export const getCachedMirBlobUrl = (surahId: number, ayahNumber: number): string | undefined => {
  const key = getMirVerseKey(surahId, ayahNumber);
  return (
    blobBundleCache.get(key)?.blobUrl ||
    decodedVerseCache.get(key)?.blobUrl ||
    rawBlobUrlCache.get(key)
  );
};

const MIR_FETCH_TIMEOUT_MS = 6000;

const fetchArrayBufferWithTimeout = async (
  url: string,
  timeoutMs: number = MIR_FETCH_TIMEOUT_MS
): Promise<ArrayBuffer | null> => {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timerId = controller
    ? window.setTimeout(() => {
        try {
          controller.abort();
        } catch {
          // Ignore abort errors
        }
      }, timeoutMs)
    : null;

  try {
    const isSameOrigin = url.startsWith('/');
    const response = await fetch(url, {
      ...(isSameOrigin ? {} : { mode: 'cors' as RequestMode }),
      signal: controller?.signal,
    });
    if (!response.ok) return null;
    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength < 1024) return null;
    return arrayBuffer;
  } catch {
    return null;
  } finally {
    if (timerId !== null) {
      window.clearTimeout(timerId);
    }
  }
};

const fetchMirVerseArrayBuffer = async (
  surahId: number,
  ayahNumber: number,
  timeoutMs: number = MIR_FETCH_TIMEOUT_MS
): Promise<ArrayBuffer | null> => {
  const proxyUrl = getMirMohammadiVerseUrl(surahId, ayahNumber);
  const proxyBuf = await fetchArrayBufferWithTimeout(proxyUrl, timeoutMs);
  if (proxyBuf) return proxyBuf;
  const directUrl = getMirMohammadiDirectUrl(surahId, ayahNumber);
  return fetchArrayBufferWithTimeout(directUrl, timeoutMs);
};

/**
 * Ensures the raw MP3 Blob URL for a given verse is loaded in memory without running waveform
 * decoding. Used for instant cross-Ayah playback when a repaired chunk plays from a neighbor MP3.
 */
export const ensureMirVerseBlobUrl = async (
  surahId: number,
  ayahNumber: number
): Promise<string | null> => {
  const existing = getCachedMirBlobUrl(surahId, ayahNumber);
  if (existing) return existing;

  const key = getMirVerseKey(surahId, ayahNumber);
  const inflight = rawBlobInflight.get(key);
  if (inflight) return inflight;

  const task = (async (): Promise<string | null> => {
    try {
      const arrayBuffer = await fetchMirVerseArrayBuffer(surahId, ayahNumber, 6500);
      if (!arrayBuffer) return null;
      const blobUrl = URL.createObjectURL(new Blob([arrayBuffer], { type: 'audio/mpeg' }));
      rawBlobUrlCache.set(key, blobUrl);
      return blobUrl;
    } catch {
      return null;
    } finally {
      rawBlobInflight.delete(key);
    }
  })();

  rawBlobInflight.set(key, task);
  return task;
};

const fetchAndDecodeMirVerse = async (
  surahId: number,
  ayahNumber: number
): Promise<RawDecodedMirVerse | null> => {
  const key = getMirVerseKey(surahId, ayahNumber);
  const cached = decodedVerseCache.get(key);
  if (cached) {
    decodedVerseCache.delete(key);
    decodedVerseCache.set(key, cached);
    return cached;
  }

  const inflight = rawDecodeInflight.get(key);
  if (inflight) return inflight;

  const task = (async (): Promise<RawDecodedMirVerse | null> => {
    try {
      const arrayBuffer = await fetchMirVerseArrayBuffer(surahId, ayahNumber, MIR_FETCH_TIMEOUT_MS);
      if (!arrayBuffer) return null;

      const existingBlob = rawBlobUrlCache.get(key);
      const blobUrl =
        existingBlob || URL.createObjectURL(new Blob([arrayBuffer], { type: 'audio/mpeg' }));

      const OfflineCtx =
        window.OfflineAudioContext ||
        (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
          .webkitOfflineAudioContext;

      if (!OfflineCtx) {
        if (!existingBlob) safeRevokeBlobUrl(blobUrl);
        return null;
      }

      const offlineCtx = new OfflineCtx(1, 1, 24000);
      const audioBuffer = await offlineCtx.decodeAudioData(arrayBuffer.slice(0));
      const duration = audioBuffer.duration;
      const islands = extractAcousticIslands(audioBuffer, ayahNumber);

      const decoded: RawDecodedMirVerse = { blobUrl, duration, islands };
      putInDecodedCache(key, decoded);
      return decoded;
    } catch {
      return null;
    } finally {
      rawDecodeInflight.delete(key);
    }
  })();

  rawDecodeInflight.set(key, task);
  return task;
};

/**
 * Fetches Sheikh Ibrahim Mir Mohammadi's verse MP3 and extracts (or retrieves from cache)
 * his exact recitation chunks (1-word, 2-word, etc.) immediately without blocking startup
 * on neighbor fetches or full blob downloads. Any cross-Ayah spillover boundary refinement
 * runs asynchronously in the background.
 */
export const loadMirMohammadiVerse = async (
  surahId: number,
  ayahNumber: number,
  words: Word[],
  neighborContext?: MirNeighborContext
): Promise<MirVerseAudioBundle | null> => {
  const key = getMirVerseKey(surahId, ayahNumber);

  const cached = getCachedMirVerseBundle(surahId, ayahNumber);
  if (
    cached &&
    cached.chunks.length > 0 &&
    cached.chunks[cached.chunks.length - 1].endWordIndex === words.length - 1
  ) {
    return cached;
  }

  const inflight = inflightRequests.get(key);
  if (inflight) return inflight;

  const task = (async (): Promise<MirVerseAudioBundle | null> => {
    try {
      // Fast path 1: Persisted chunks already in localStorage -> return IMMEDIATELY with
      // streamable same-origin Range URL while warming the Blob URL silently in the background.
      const persisted = loadPersistedChunksStore()[key];
      const persistedChunks =
        persisted && persisted.wordCount === words.length && persisted.chunks.length > 0
          ? persisted.chunks.map(deserializeChunkTuple)
          : null;

      if (persistedChunks) {
        const immediateUrl =
          getCachedMirBlobUrl(surahId, ayahNumber) || getMirMohammadiVerseUrl(surahId, ayahNumber);

        // Warm own + any cross-Ayah MP3s into Blob cache non-blocking
        void ensureMirVerseBlobUrl(surahId, ayahNumber).then((warmBlob) => {
          if (!warmBlob) return;
          const existing = blobBundleCache.get(key);
          if (existing && !existing.blobUrl.startsWith('blob:')) {
            putInBlobCache(key, { ...existing, blobUrl: warmBlob });
          }
        });

        const extraAyahs = new Set<number>();
        for (const c of persistedChunks) {
          if (c.sourceAyahNumber !== undefined && c.sourceAyahNumber !== ayahNumber) {
            extraAyahs.add(c.sourceAyahNumber);
          }
        }
        for (const extraAyah of extraAyahs) {
          void ensureMirVerseBlobUrl(surahId, extraAyah);
        }

        const cachedBundle: MirVerseAudioBundle = {
          blobUrl: immediateUrl,
          chunks: persistedChunks,
          duration: persisted!.duration,
        };
        putInBlobCache(key, cachedBundle);
        return cachedBundle;
      }

      // Fast path 2: Decode ONLY this verse first and return immediately so playback never stalls!
      const decoded = await fetchAndDecodeMirVerse(surahId, ayahNumber);
      if (!decoded) return null;

      const immediateChunks = alignWordsToTimedIslands(
        words,
        decoded.islands,
        ayahNumber,
        decoded.duration
      );
      savePersistedChunks(key, ayahNumber, words.length, decoded.duration, immediateChunks);

      const bundle: MirVerseAudioBundle = {
        blobUrl: decoded.blobUrl,
        chunks: immediateChunks,
        duration: decoded.duration,
      };
      putInBlobCache(key, bundle);

      // Background-only spillover check: never delays initial verse card readiness or playback
      if (neighborContext?.prevAyah || neighborContext?.nextAyah) {
        const subWords = buildAlignmentSubWords(words);
        const overflowsWords = decoded.islands.length > subWords.length;
        const soloEval = !overflowsWords
          ? evaluateSubWordAlignment(subWords, decoded.islands)
          : null;

        const lastSpan = soloEval?.spans[soloEval.spans.length - 1];
        const lastSpanWordCount = lastSpan ? lastSpan.endSubIdx - lastSpan.startSubIdx + 1 : 0;
        const lastIslandDur =
          decoded.islands.length > 0
            ? Math.max(
                0.25,
                decoded.islands[decoded.islands.length - 1].end -
                  decoded.islands[decoded.islands.length - 1].start
              )
            : 1;
        const lastSpanPredRatio =
          lastSpan && soloEval ? (lastSpan.morae * soloEval.rate) / lastIslandDur : 1;

        const firstSpan = soloEval?.spans[0];
        const firstIslandDur =
          decoded.islands.length > 0
            ? Math.max(0.25, decoded.islands[0].end - decoded.islands[0].start)
            : 0;
        const firstSpanPredRatio =
          firstSpan && soloEval
            ? (firstSpan.morae * soloEval.rate) / Math.max(0.25, firstIslandDur)
            : 1;

        const shouldCheckPrevBoundary =
          Boolean(neighborContext?.prevAyah && neighborContext.prevAyah.words.length > 0) &&
          decoded.islands.length >= 2 &&
          (overflowsWords ||
            (soloEval !== null &&
              (soloEval.rate > 0.36 ||
                soloEval.avgDurCost > 0.35 ||
                (firstIslandDur >= 2.8 && firstSpanPredRatio < 0.72))));

        const shouldCheckNextBoundary =
          Boolean(neighborContext?.nextAyah && neighborContext.nextAyah.words.length > 0) &&
          !overflowsWords &&
          (soloEval === null ||
            soloEval.rate < 0.24 ||
            soloEval.avgDurCost > 0.35 ||
            (lastSpanWordCount >= 3 && lastSpanPredRatio > 1.3) ||
            decoded.islands.length <= Math.max(1, Math.floor(subWords.length * 0.45)));

        if (shouldCheckPrevBoundary || shouldCheckNextBoundary) {
          void (async () => {
            try {
              let refinedIslands = decoded.islands;
              let changed = false;

              if (shouldCheckPrevBoundary && neighborContext?.prevAyah) {
                const prevDecoded = await fetchAndDecodeMirVerse(
                  surahId,
                  neighborContext.prevAyah.ayahNumber
                );
                if (prevDecoded) {
                  const dropCount = findForwardBoundaryShift(
                    neighborContext.prevAyah.words,
                    prevDecoded.islands,
                    words,
                    decoded.islands
                  );
                  if (dropCount > 0 && dropCount < refinedIslands.length) {
                    refinedIslands = refinedIslands.slice(dropCount);
                    changed = true;
                  }
                }
              }

              if (shouldCheckNextBoundary && neighborContext?.nextAyah) {
                const nextDecoded = await fetchAndDecodeMirVerse(
                  surahId,
                  neighborContext.nextAyah.ayahNumber
                );
                if (nextDecoded) {
                  const stealCount = findForwardBoundaryShift(
                    words,
                    refinedIslands,
                    neighborContext.nextAyah.words,
                    nextDecoded.islands
                  );
                  if (stealCount > 0 && stealCount < nextDecoded.islands.length) {
                    refinedIslands = [...refinedIslands, ...nextDecoded.islands.slice(0, stealCount)];
                    changed = true;
                  }
                }
              }

              if (changed) {
                const refinedChunks = alignWordsToTimedIslands(
                  words,
                  refinedIslands,
                  ayahNumber,
                  decoded.duration
                );
                savePersistedChunks(key, ayahNumber, words.length, decoded.duration, refinedChunks);
                putInBlobCache(key, {
                  blobUrl: decoded.blobUrl,
                  chunks: refinedChunks,
                  duration: decoded.duration,
                });
              }
            } catch {
              // Ignore background spillover refinement errors
            }
          })();
        }
      }

      return bundle;
    } catch {
      return null;
    } finally {
      inflightRequests.delete(key);
    }
  })();

  inflightRequests.set(key, task);
  return task;
};
