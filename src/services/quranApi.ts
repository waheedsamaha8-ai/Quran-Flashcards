import type { AcousticPauseBoundary } from './audioSilenceAnalyzer';
import type { CustomSegmentAudioRange } from '../types/quran';

export interface Word {
  id: string;
  arabic: string;
  arabicTajweed?: string;
  meaning: string;
  audioUrl?: string; // Standalone Word-by-Word recorded Quran MP3 (https://audio.qurancdn.com/wbw/SSS_AAA_WWW.mp3)
  verseAudioUrl?: string;
  charType: string;
  startTime?: number;
  endTime?: number;
  lineNumber?: number;
  pageNumber?: number;
  verseNumber?: number;
  hasPauseAfter?: boolean;
}

export interface Segment {
  id: string;
  verseNumber: number;
  segmentIndexInAyah: number;
  totalSegmentsInAyah: number;
  text: string;
  textTajweed?: string;
  words: Word[];
  audioUrl: string;
  startTime: number;
  endTime: number;
}

export interface Ayah {
  id: number;
  number: number;
  text: string;
  textTajweed?: string;
  tafsir: string;
  words: Word[];
  segments: Segment[];
  audioUrl: string;
  juz: number;
  pageNumber: number;
}

export interface Surah {
  number: number;
  name: string;
  ayahs: Ayah[];
}

export interface ApiSurahInfo {
  id: number;
  name: string;
  startPage: number;
  endPage: number;
}

export interface ApiJuzInfo {
  id: number;
  juz_number: number;
  verse_mapping: Record<string, string>;
}

export interface ApiHizbQuarterInfo {
  id: number;
  hizb_number: number;
  rub_el_hizb_number: number;
  verse_mapping: Record<string, string>;
}

export const sanitizeAudioUrl = (url: string): string => {
  if (!url) return '';
  return url.replace('mirrors.quranicaudio.com/everyayah', 'everyayah.com/data');
};

export const fetchSurahsList = async (): Promise<ApiSurahInfo[]> => {
  try {
    const res = await fetch('https://api.quran.com/api/v4/chapters?language=ar');
    const data = await res.json();
    return (data.chapters || []).map((c: any) => ({
      id: c.id,
      name: c.name_arabic,
      startPage: c.pages[0],
      endPage: c.pages[1],
    }));
  } catch (e) {
    console.error('Failed to fetch surahs', e);
    return [];
  }
};

export const fetchJuzsList = async (): Promise<ApiJuzInfo[]> => {
  try {
    const res = await fetch('https://api.quran.com/api/v4/juzs');
    const data = await res.json();
    return data.juzs;
  } catch (e) {
    console.error('Failed to fetch juzs', e);
    return [];
  }
};

export const fetchHizbQuartersList = async (): Promise<ApiHizbQuarterInfo[]> => {
  try {
    const res = await fetch('https://api.quran.com/api/v4/rub_el_hizbs');
    if (!res.ok) throw new Error('Failed to fetch rub_el_hizbs');
    const data = await res.json();
    return data.rub_el_hizbs.map((r: any) => ({
      ...r,
      hizb_number: Math.ceil(r.rub_el_hizb_number / 4),
      rub_el_hizb_number: ((r.rub_el_hizb_number - 1) % 4) + 1,
    }));
  } catch (e) {
    console.error('Failed to fetch rub_el_hizbs', e);
    return [];
  }
};

export const getPageImageUrl = (pageNumber: number): string => {
  const paddedPage = pageNumber.toString().padStart(3, '0');
  return `https://quran-images.quran.com/images/page/${paddedPage}.png`;
};

const PAUSE_SYMBOL_REGEX = /[ۖۗۘۙۚۛۜ]/;

/**
 * Pure Reciter Vocal-Pause Segmentation Engine:
 * Splits each Ayah STRICTLY at the actual vocal pauses / silence gaps of the
 * selected reciter — combining:
 *   1. Exact reciter word-alignment silence gaps (gap >= 80ms; continuous speech is 0–20ms)
 *   2. Real Web Audio API acoustic silence boundaries detected directly from the MP3 waveform
 *
 * Zero artificial word-count chopping and zero forced splitting where the reciter did not stop.
 * If a reciter recites an entire verse in one continuous breath without stopping, it stays 1 card.
 */
export const buildAyahSegments = (
  ayah: Pick<Ayah, 'id' | 'number' | 'text' | 'textTajweed' | 'words' | 'audioUrl'>,
  acousticPauses?: AcousticPauseBoundary[],
  readerId?: number,
  customSplitAfterIndices?: number[],
  customAudioRanges?: CustomSegmentAudioRange[]
): Segment[] => {
  const words = ayah.words.filter((w) => w.charType === 'word');
  if (words.length === 0) {
    return [
      {
        id: `seg-${ayah.id}-0`,
        verseNumber: ayah.number,
        segmentIndexInAyah: 1,
        totalSegmentsInAyah: 1,
        text: ayah.text,
        textTajweed: ayah.textTajweed || ayah.text,
        words: [],
        audioUrl: ayah.audioUrl,
        startTime: 0,
        endTime: 9999,
      },
    ];
  }

  const hasAcousticAnalysis = acousticPauses !== undefined;
  const isMuallim = readerId === 12;

  // Index real acoustic pauses by afterWordIndex
  const acousticMap = new Map<number, AcousticPauseBoundary>();
  if (acousticPauses && acousticPauses.length > 0) {
    for (const p of acousticPauses) {
      if (p.afterWordIndex >= 0 && p.afterWordIndex < words.length - 1) {
        acousticMap.set(p.afterWordIndex, p);
      }
    }
  }

  // Collect split boundaries (0-based index of last word before split):
  // - If the user defined manual splits for this Ayah, honor them strictly (even [] for 1 unified card).
  // - Otherwise use exact reciter acoustic silences + calibrated timestamp-gap fallback.
  const splitAfterIndices: number[] = [];

  if (customSplitAfterIndices !== undefined) {
    const validManual = Array.from(
      new Set(
        customSplitAfterIndices
          .map((n) => Math.floor(n))
          .filter((n) => Number.isFinite(n) && n >= 0 && n < words.length - 1)
      )
    ).sort((a, b) => a - b);
    splitAfterIndices.push(...validManual);
  } else {
    const fallbackGapThresholdSec = isMuallim ? 0.55 : 0.14;
    const acousticBackupGapSec = isMuallim ? 1.2 : 0.55;

    for (let i = 0; i < words.length - 1; i++) {
      const cur = words[i];
      const next = words[i + 1];

      const timestampGap =
        cur.endTime !== undefined && next.startTime !== undefined
          ? next.startTime - cur.endTime
          : 0;

      if (hasAcousticAnalysis) {
        const hasAcousticPause = acousticMap.has(i);
        const hasAdjacentAcoustic = acousticMap.has(i - 1) || acousticMap.has(i + 1);
        const hasLargeBackupGap = !hasAdjacentAcoustic && timestampGap >= acousticBackupGapSec;
        if (hasAcousticPause || hasLargeBackupGap) {
          splitAfterIndices.push(i);
        }
      } else if (timestampGap >= fallbackGapThresholdSec) {
        splitAfterIndices.push(i);
      }
    }
  }

  // Partition words into exact reciter breath phrases
  const chunks: Array<{ startIdx: number; endIdx: number; words: Word[] }> = [];
  let segStartIdx = 0;

  for (const splitAfter of splitAfterIndices) {
    if (splitAfter >= segStartIdx) {
      chunks.push({
        startIdx: segStartIdx,
        endIdx: splitAfter,
        words: words.slice(segStartIdx, splitAfter + 1),
      });
      segStartIdx = splitAfter + 1;
    }
  }

  if (segStartIdx < words.length) {
    chunks.push({
      startIdx: segStartIdx,
      endIdx: words.length - 1,
      words: words.slice(segStartIdx),
    });
  }

  const total = chunks.length;

  return chunks.map((chunk, idx) => {
    const firstWord = chunk.words[0];
    const lastWord = chunk.words[chunk.words.length - 1];
    const isFirstChunk = idx === 0;
    const isLastChunk = idx === total - 1;
    const prevSplitAcoustic = chunk.startIdx > 0 ? acousticMap.get(chunk.startIdx - 1) : undefined;
    const endSplitAcoustic = acousticMap.get(chunk.endIdx);
    const nextChunkFirstWord = !isLastChunk ? chunks[idx + 1].words[0] : undefined;

    // Precise startTime: aligns strictly with the first written word on THIS card
    let startTime = 0;
    if (firstWord.startTime !== undefined) {
      if (isFirstChunk) {
        startTime = Math.max(0, firstWord.startTime - 0.08);
      } else if (prevSplitAcoustic) {
        const alignedStart = firstWord.startTime;
        if (prevSplitAcoustic.silenceEnd > alignedStart + 0.12) {
          // Head-stretched silence: aligner prepended the pause onto firstWord -> skip silence
          startTime = Math.max(0, prevSplitAcoustic.silenceEnd - 0.025);
        } else if (alignedStart - prevSplitAcoustic.silenceEnd > 0.45) {
          // Ibtida repetition: reciter re-recited earlier words between silenceEnd and alignedStart ->
          // start strictly at firstWord so audio matches the written card text 100%
          startTime = Math.max(0, alignedStart - 0.03);
        } else {
          // Standard pause: start tightly at the exact vocal onset after the silence
          startTime = Math.max(0, prevSplitAcoustic.silenceEnd - 0.025);
        }
      } else {
        startTime = Math.max(0, firstWord.startTime - 0.035);
      }
    } else if (prevSplitAcoustic) {
      startTime = Math.max(0, prevSplitAcoustic.silenceEnd - 0.025);
    }

    // Precise endTime: stops cleanly inside the reciter's silence pause (never bleeding into next phrase or Ibtida)
    let endTime = 9999;
    if (lastWord.endTime !== undefined) {
      if (isLastChunk) {
        endTime = lastWord.endTime + 0.45;
      } else if (endSplitAcoustic) {
        endTime = Math.min(endSplitAcoustic.silenceStart + 0.07, endSplitAcoustic.silenceEnd - 0.03);
      } else {
        const nextStart = nextChunkFirstWord?.startTime ?? lastWord.endTime + 0.15;
        endTime = Math.min(lastWord.endTime + 0.08, nextStart - 0.025);
      }
      if (endTime <= startTime) {
        endTime = Math.max(startTime + 0.25, lastWord.endTime + 0.12);
      }
    }

    // Apply user's independent manual audio boundaries when defined for this segment
    const manualAudio = customAudioRanges?.[idx];
    if (
      manualAudio &&
      Number.isFinite(manualAudio.startTime) &&
      Number.isFinite(manualAudio.endTime) &&
      manualAudio.endTime > manualAudio.startTime + 0.05
    ) {
      startTime = Math.max(0, manualAudio.startTime);
      endTime = manualAudio.endTime;
    }

    return {
      id: `seg-${ayah.id}-${idx}-${chunk.startIdx}-${chunk.endIdx}`,
      verseNumber: ayah.number,
      segmentIndexInAyah: idx + 1,
      totalSegmentsInAyah: total,
      text: chunk.words.map((w) => w.arabic).join(' ').replace(/\s+/g, ' ').trim(),
      textTajweed: chunk.words
        .map((w) => w.arabicTajweed || w.arabic)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim(),
      words: chunk.words,
      audioUrl: ayah.audioUrl,
      startTime,
      endTime,
    };
  });
};

export const isNativeQuranComReciter = (readerId: number): boolean =>
  readerId >= 1 && readerId <= 12;

export const isQdcSyncedReciter = (readerId: number): boolean =>
  readerId === 97 || readerId === 161;

interface QdcVerseTiming {
  verse_key: string;
  timestamp_from: number;
  timestamp_to: number;
  segments?: Array<number[]>;
}

const fetchQdcVerseTimingsMap = async (
  surahId: number,
  readerId: number
): Promise<Record<string, QdcVerseTiming>> => {
  try {
    const res = await fetch(
      `https://api.qurancdn.com/api/qdc/audio/reciters/${readerId}/audio_files?chapter=${surahId}&segments=true`
    );
    if (!res.ok) return {};
    const data = await res.json();
    const timings: QdcVerseTiming[] = data?.audio_files?.[0]?.verse_timings || [];
    const map: Record<string, QdcVerseTiming> = {};
    for (const t of timings) {
      if (t?.verse_key) map[t.verse_key] = t;
    }
    return map;
  } catch {
    return {};
  }
};

export const fetchSurahDetails = async (surahId: number, readerId: number = 6): Promise<Ayah[]> => {
  // Native Quran.com reciters (1..12) fetch their exact alignment directly;
  // QDC reciters (97, 161) fetch exact QDC alignments in parallel;
  // Additional EveryAyah Studio-HQ reciters use Al-Husary (6) as phonetic word-weight seed
  // which is then duration-calibrated to the real decoded MP3 waveform inside audioSilenceAnalyzer.
  const apiAudioId = isNativeQuranComReciter(readerId) ? readerId : 6;
  const [versesRes, qdcTimingsMap] = await Promise.all([
    fetch(
      `https://api.quran.com/api/v4/verses/by_chapter/${surahId}?language=ar&words=true&word_fields=text_uthmani,text_uthmani_simple,translation,audio_url,text_uthmani_tajweed,line_number,page_number&fields=text_uthmani,text_uthmani_tajweed,juz_number,page_number&audio=${apiAudioId}&per_page=300`
    ),
    isQdcSyncedReciter(readerId) ? fetchQdcVerseTimingsMap(surahId, readerId) : Promise.resolve({}),
  ]);
  const versesData = await versesRes.json();

  if (!versesData.verses) {
    throw new Error(`Failed to fetch verses for surah ${surahId}: ${versesData.error || 'Unknown error'}`);
  }

  let tafsirsMap: Record<string, string> = {};
  try {
    const tafsirRes = await fetch(`https://api.quran.com/api/v4/tafsirs/16/by_chapter/${surahId}?per_page=300`);
    const tafsirData = await tafsirRes.json();
    if (tafsirData.tafsirs) {
      tafsirData.tafsirs.forEach((t: any) => {
        tafsirsMap[t.verse_key] = t.text.replace(/<[^>]*>?/gm, '');
      });
    }
  } catch (e) {
    console.error('Failed to fetch tafsir', e);
  }

  return versesData.verses.map((v: any) =>
    mapVerseToAyah(v, surahId, readerId, tafsirsMap, qdcTimingsMap[v.verse_key])
  );
};

const pad3 = (n: number) => String(n).padStart(3, '0');

// Highest available Studio HQ (128kbps–192kbps, CORS: *) audio directories for all 13 natively-word-synced Sheikhs
export const HQ_RECITER_AUDIO_BASE: Record<number, string> = {
  // 12 Quran.com native word-synced reciters (max studio bitrate)
  6: 'https://everyayah.com/data/Husary_128kbps/',
  12: 'https://everyayah.com/data/Husary_Muallim_128kbps/',
  9: 'https://everyayah.com/data/Minshawy_Murattal_128kbps/',
  2: 'https://everyayah.com/data/Abdul_Basit_Murattal_192kbps/',
  11: 'https://everyayah.com/data/Mohammad_al_Tablaway_128kbps/',
  7: 'https://everyayah.com/data/Alafasy_128kbps/',
  3: 'https://everyayah.com/data/Abdurrahmaan_As-Sudais_192kbps/',
  10: 'https://everyayah.com/data/Saood_ash-Shuraym_128kbps/',
  4: 'https://everyayah.com/data/Abu_Bakr_Ash-Shaatree_128kbps/',
  5: 'https://everyayah.com/data/Hani_Rifai_192kbps/',
  8: 'https://everyayah.com/data/Minshawy_Mujawwad_192kbps/',
  1: 'https://everyayah.com/data/Abdul_Basit_Mujawwad_128kbps/',
  // QDC word-synced reciters
  97: 'https://everyayah.com/data/Yasser_Ad-Dussary_128kbps/',
  161: 'https://everyayah.com/data/khalefa_al_tunaiji_64kbps/',
  // Additional requested reciters (calibrated via real MP3 acoustic pause & speech-span analysis)
  109: 'https://everyayah.com/data/Fares_Abbad_64kbps/',
  112: 'https://everyayah.com/data/Ayman_Sowaid_64kbps/',
};

const mapVerseToAyah = (
  v: any,
  surahId: number,
  readerId: number,
  tafsirsMap: Record<string, string>,
  qdcTiming?: QdcVerseTiming
): Ayah => {
  const verseNumber = parseInt(v.verse_key.split(':')[1], 10);

  const rawAudioUrl = v.audio?.url || '';
  const hqBase = HQ_RECITER_AUDIO_BASE[readerId];
  const audioUrl = hqBase
    ? `${hqBase}${pad3(surahId)}${pad3(verseNumber)}.mp3`
    : rawAudioUrl
      ? sanitizeAudioUrl(
          rawAudioUrl.startsWith('http')
            ? rawAudioUrl
            : rawAudioUrl.startsWith('//')
              ? `https:${rawAudioUrl}`
              : `https://audio.qurancdn.com/${rawAudioUrl}`
        )
      : '';

  // Prefer QDC verse-relative word segments when available (reciters 97, 161);
  // otherwise use Quran.com v4 segments [startWord0, endWord1Exclusive, startMs, endMs]
  let numericSegments: Array<[number, number, number, number]> = [];
  if (qdcTiming?.segments && qdcTiming.segments.length > 0) {
    const baseMs = Number.isFinite(qdcTiming.timestamp_from) ? qdcTiming.timestamp_from : 0;
    numericSegments = qdcTiming.segments
      .filter((s) => Array.isArray(s) && s.length >= 3)
      .map((s): [number, number, number, number] => {
        const wordIdx0 = Math.max(0, Number(s[0]) - 1);
        const startMs = Math.max(0, Number(s[1]) - baseMs);
        const endMs = Math.max(startMs + 10, Number(s[2]) - baseMs);
        return [wordIdx0, wordIdx0 + 1, startMs, endMs];
      })
      .filter((s) => s.every((n) => Number.isFinite(n)));
  } else {
    const rawAudioSegments: any[] = v.audio?.segments || [];
    numericSegments = rawAudioSegments
      .filter((s: any) => Array.isArray(s) && s.length >= 4)
      .map(
        (s: any): [number, number, number, number] => [
          Number(s[0]),
          Number(s[1]),
          Number(s[2]),
          Number(s[3]),
        ]
      )
      .filter((s) => s.every((n) => Number.isFinite(n)));
  }

  // Map word timings accurately — supports both exact 1-word tuples and multi-word merged tuples [start, end)
  const rawWordsList: any[] = v.words || [];
  let wordCounter = 0;

  const processedWordsData = rawWordsList.map((w: any, index: number) => {
    const isWord = w.char_type_name === 'word';
    const currentWordIdx = wordCounter;
    if (isWord) wordCounter++;

    let startTime: number | undefined;
    let endTime: number | undefined;

    if (isWord) {
      const exactSeg = numericSegments.find(
        (s) => s[0] === currentWordIdx && s[1] === currentWordIdx + 1
      );
      if (exactSeg) {
        startTime = exactSeg[2] / 1000;
        endTime = exactSeg[3] / 1000;
      } else {
        const rangeSeg = numericSegments.find(
          (s) => currentWordIdx >= s[0] && currentWordIdx < s[1]
        );
        if (rangeSeg) {
          const span = Math.max(1, rangeSeg[1] - rangeSeg[0]);
          const frac0 = (currentWordIdx - rangeSeg[0]) / span;
          const frac1 = (currentWordIdx - rangeSeg[0] + 1) / span;
          const durMs = Math.max(10, rangeSeg[3] - rangeSeg[2]);
          startTime = (rangeSeg[2] + durMs * frac0) / 1000;
          endTime = (rangeSeg[2] + durMs * frac1) / 1000;
        } else {
          const fallbackSeg =
            numericSegments.find((s) => s[0] === currentWordIdx || s[1] === w.position) ||
            numericSegments.find((s) => s[0] === index);
          if (fallbackSeg) {
            startTime = fallbackSeg[2] / 1000;
            endTime = fallbackSeg[3] / 1000;
          }
        }
      }
    }

    return {
      ...w,
      index,
      wordPos: isWord ? wordCounter : 0,
      startTime,
      endTime,
    };
  });

  // Interpolate missing timings smoothly without introducing fake pause gaps
  let lastEndTime = 0;
  for (let i = 0; i < processedWordsData.length; i++) {
    if (processedWordsData[i].char_type_name !== 'word') continue;
    if (processedWordsData[i].startTime === undefined) {
      let nextStartTime = lastEndTime + 0.45;
      for (let j = i + 1; j < processedWordsData.length; j++) {
        if (processedWordsData[j].startTime !== undefined) {
          nextStartTime = processedWordsData[j].startTime;
          break;
        }
      }
      processedWordsData[i].startTime = lastEndTime;
      processedWordsData[i].endTime = Math.max(lastEndTime + 0.05, nextStartTime - 0.01);
    }
    lastEndTime = processedWordsData[i].endTime ?? lastEndTime;
  }

  const normalizeWordSkeleton = (s: string): string =>
    s
      .replace(/<[^>]*>/g, '')
      .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u06DF\u06E0\u200C\s]/g, '')
      .replace(/ٱ/g, 'ا');

  // Split verse-level Tajweed HTML into whitespace-delimited tokens while keeping <tajweed> tags balanced
  const tokenizeVerseTajweed = (html: string): string[] => {
    if (!html) return [];
    const cleaned = html.replace(/<span\s+class=["']?end["']?[^>]*>[\s\S]*?<\/span>/gi, '').trim();
    const rawTokens: string[] = [];
    let cur = '';
    let inTag = false;
    for (let idx = 0; idx < cleaned.length; idx++) {
      const ch = cleaned[idx];
      if (ch === '<') {
        inTag = true;
        cur += ch;
      } else if (ch === '>') {
        inTag = false;
        cur += ch;
      } else if (/\s/.test(ch) && !inTag) {
        if (cur) {
          rawTokens.push(cur);
          cur = '';
        }
      } else {
        cur += ch;
      }
    }
    if (cur) rawTokens.push(cur);

    // Balance any <tajweed ...>...</tajweed> tags that span across whitespace
    const balanced: string[] = [];
    let openTag: string | null = null;
    for (const tok of rawTokens) {
      let piece = openTag ? `${openTag}${tok}` : tok;
      const tagMatches = piece.match(/<\/?tajweed\b[^>]*>/gi) || [];
      let activeTag: string | null = null;
      for (const m of tagMatches) {
        if (m.startsWith('</')) {
          activeTag = null;
        } else {
          activeTag = m;
        }
      }
      if (activeTag) {
        piece += '</tajweed>';
        openTag = activeTag;
      } else {
        openTag = null;
      }
      if (normalizeWordSkeleton(piece)) {
        balanced.push(piece);
      }
    }
    return balanced;
  };

  const verseTajweedTokens = tokenizeVerseTajweed(v.text_uthmani_tajweed || '');
  let verseTajweedCursor = 0;

  // Track Waqf / pause tokens and attach `hasPauseAfter` to the preceding word
  const cleanWords: Word[] = [];
  for (let i = 0; i < processedWordsData.length; i++) {
    const w = processedWordsData[i];
    if (w.char_type_name === 'pause') {
      if (cleanWords.length > 0) {
        cleanWords[cleanWords.length - 1].hasPauseAfter = true;
      }
      continue;
    }
    if (w.char_type_name !== 'word') continue;

    // Always treat w.text_uthmani as authoritative: Quran.com API v4 shifts w.text_uthmani_tajweed
    // whenever a word contains a space (e.g., 8:6 "بَعْدَ مَا"), which previously dropped the final word.
    const wordTajweedRaw = w.text_uthmani_tajweed || '';
    const plainFromTajweed = wordTajweedRaw.replace(/<[^>]*>/g, '');
    const arabicText = w.text_uthmani || plainFromTajweed || w.text_uthmani_simple || '';

    const expectedSkel = normalizeWordSkeleton(arabicText);
    const wordPartsNeeded = Math.max(
      1,
      arabicText
        .trim()
        .split(/\s+/)
        .filter((p: string) => Boolean(normalizeWordSkeleton(p))).length
    );

    const verseSlice = verseTajweedTokens
      .slice(verseTajweedCursor, verseTajweedCursor + wordPartsNeeded)
      .join(' ');
    verseTajweedCursor += wordPartsNeeded;

    let resolvedTajweed = arabicText;
    if (wordTajweedRaw && normalizeWordSkeleton(plainFromTajweed) === expectedSkel) {
      resolvedTajweed = wordTajweedRaw;
    } else if (verseSlice && normalizeWordSkeleton(verseSlice) === expectedSkel) {
      resolvedTajweed = verseSlice;
    }

    // Dedicated standalone Word-by-Word recorded Quran MP3.
    // Always index by exact 1-based word number (ignoring Waqf pause tokens),
    // avoiding Quran.com API v4's pause-offset bug that shifts filenames and 404s trailing words.
    const exactWordNumber = cleanWords.length + 1;
    const wbwUrl = `https://audio.qurancdn.com/wbw/${pad3(surahId)}_${pad3(verseNumber)}_${pad3(exactWordNumber)}.mp3`;

    cleanWords.push({
      id: w.id.toString(),
      arabic: arabicText,
      arabicTajweed: resolvedTajweed,
      meaning: w.translation?.text || '',
      audioUrl: wbwUrl,
      verseAudioUrl: audioUrl,
      charType: w.char_type_name,
      startTime: w.startTime,
      endTime: w.endTime,
      lineNumber: w.line_number,
      pageNumber: w.page_number,
      verseNumber,
      hasPauseAfter: PAUSE_SYMBOL_REGEX.test(arabicText),
    });
  }

  const baseAyah = {
    id: v.id,
    number: verseNumber,
    text: v.text_uthmani,
    textTajweed: v.text_uthmani_tajweed || v.text_uthmani,
    tafsir: tafsirsMap[v.verse_key] || 'التفسير غير متوفر',
    words: cleanWords,
    audioUrl,
    juz: v.juz_number,
    pageNumber: v.page_number,
  };

  return {
    ...baseAyah,
    segments: buildAyahSegments(baseAyah, undefined, readerId),
  };
};
