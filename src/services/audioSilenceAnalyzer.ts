import { Ayah } from './quranApi';

export interface AcousticPauseBoundary {
  afterWordIndex: number; // 0-based index into ayah.words (word tokens)
  silenceStart: number; // seconds: where reciter's voice stops
  silenceEnd: number; // seconds: where next phrase begins
  durationMs: number;
}

const CACHE_STORAGE_KEY = 'quran_acoustic_pauses_v4';
const LEGACY_CACHE_STORAGE_KEYS = ['quran_acoustic_pauses_v3'];
const MAX_CACHED_VERSES = 800;

const memoryCache = new Map<string, AcousticPauseBoundary[]>();
const inflightRequests = new Map<string, Promise<AcousticPauseBoundary[] | null>>();

let storageCacheLoaded = false;

function ensureStorageLoaded() {
  if (storageCacheLoaded) return;
  storageCacheLoaded = true;
  try {
    for (const legacyKey of LEGACY_CACHE_STORAGE_KEYS) {
      localStorage.removeItem(legacyKey);
    }
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, AcousticPauseBoundary[]>;
    for (const [k, v] of Object.entries(parsed)) {
      if (Array.isArray(v)) {
        memoryCache.set(k, v);
      }
    }
  } catch {
    // Ignore storage read errors
  }
}

function persistStorageCache() {
  try {
    const entries = Array.from(memoryCache.entries());
    const trimmed = entries.slice(-MAX_CACHED_VERSES);
    const obj: Record<string, AcousticPauseBoundary[]> = {};
    for (const [k, v] of trimmed) {
      obj[k] = v;
    }
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore quota errors
  }
}

export function getAcousticCacheKey(readerId: number, audioUrl: string): string {
  return `${readerId}::${audioUrl}`;
}

export function getCachedAcousticPauses(
  readerId: number,
  audioUrl: string
): AcousticPauseBoundary[] | undefined {
  ensureStorageLoaded();
  return memoryCache.get(getAcousticCacheKey(readerId, audioUrl));
}

/**
 * Decodes an MP3 audio buffer via OfflineAudioContext (works without user gesture)
 * and extracts genuine reciter vocal silence intervals inside the verse.
 */
async function detectSilenceIntervalsFromUrl(
  audioUrl: string,
  minPauseSec: number
): Promise<Array<{ start: number; end: number }> | null> {
  if (typeof window === 'undefined') return null;

  const OfflineCtx =
    window.OfflineAudioContext ||
    (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
      .webkitOfflineAudioContext;

  if (!OfflineCtx) return null;

  try {
    const response = await fetch(audioUrl, { mode: 'cors' });
    if (!response.ok) return null;
    const arrayBuffer = await response.arrayBuffer();

    const offlineCtx = new OfflineCtx(1, 1, 22050);
    const audioBuffer = await offlineCtx.decodeAudioData(arrayBuffer);

    const sampleRate = audioBuffer.sampleRate;
    const channelData = audioBuffer.getChannelData(0);
    const totalSamples = channelData.length;

    // 15ms RMS window for sharp vocal onset/offset resolution
    const frameSec = 0.015;
    const frameSize = Math.max(1, Math.floor(sampleRate * frameSec));
    const numFrames = Math.floor(totalSamples / frameSize);
    if (numFrames < 20) return [];

    const rmsValues = new Float32Array(numFrames);
    const allRmsSorted: number[] = new Array(numFrames);
    const activeRmsSample: number[] = [];

    for (let f = 0; f < numFrames; f++) {
      let sumSq = 0;
      const offset = f * frameSize;
      for (let i = 0; i < frameSize; i++) {
        const s = channelData[offset + i];
        sumSq += s * s;
      }
      const rms = Math.sqrt(sumSq / frameSize);
      rmsValues[f] = rms;
      allRmsSorted[f] = rms;
      if (rms > 0.008) {
        activeRmsSample.push(rms);
      }
    }

    if (activeRmsSample.length < 10) return [];

    // Adaptive boundary threshold + true noise-floor verification:
    // Ensures sustained voiceless Arabic fricatives (سْ / صْ / شْ / حْ / فْ e.g. "بِئْسَمَا")
    // whose energy sits well above the recording's noise floor are NEVER mistaken for a vocal pause.
    allRmsSorted.sort((a, b) => a - b);
    activeRmsSample.sort((a, b) => a - b);
    const noiseFloor = allRmsSorted[Math.floor(numFrames * 0.05)] || 0.0005;
    const medianSpeechRms = activeRmsSample[Math.floor(activeRmsSample.length * 0.5)];
    const silenceThreshold = Math.max(0.004, Math.min(0.025, medianSpeechRms * 0.11));
    const trueFloorCap = Math.max(noiseFloor * 4.0, 0.0028, medianSpeechRms * 0.04);

    // Mark silent frames
    const isSilent = new Uint8Array(numFrames);
    for (let f = 0; f < numFrames; f++) {
      isSilent[f] = rmsValues[f] < silenceThreshold ? 1 : 0;
    }

    // Bridge brief breath/noise clicks (<= 60ms = 4 frames) inside genuine silence
    const maxBridgeFrames = 4;
    let f = 0;
    while (f < numFrames) {
      if (isSilent[f] === 0) {
        let nonSilentRun = 0;
        const startRun = f;
        while (f < numFrames && isSilent[f] === 0) {
          nonSilentRun++;
          f++;
        }
        if (
          nonSilentRun <= maxBridgeFrames &&
          startRun > 0 &&
          f < numFrames &&
          isSilent[startRun - 1] === 1 &&
          isSilent[f] === 1
        ) {
          for (let k = startRun; k < f; k++) isSilent[k] = 1;
        }
      } else {
        f++;
      }
    }

    // Extract continuous silence spans >= minPauseSec whose core genuinely drops to the noise floor
    const intervals: Array<{ start: number; end: number }> = [];
    let runStart = -1;

    for (let i = 0; i <= numFrames; i++) {
      if (i < numFrames && isSilent[i] === 1) {
        if (runStart === -1) runStart = i;
      } else if (runStart !== -1) {
        const start = runStart * frameSec;
        const end = i * frameSec;
        if (end - start >= minPauseSec) {
          const sliceLen = i - runStart;
          const sliceRms: number[] = new Array(sliceLen);
          for (let k = 0; k < sliceLen; k++) {
            sliceRms[k] = rmsValues[runStart + k];
          }
          sliceRms.sort((a, b) => a - b);
          const intervalP25 = sliceRms[Math.floor(sliceLen * 0.25)];
          if (intervalP25 <= trueFloorCap) {
            intervals.push({ start, end });
          }
        }
        runStart = -1;
      }
    }

    return intervals;
  } catch {
    return null;
  }
}

/**
 * Maps real acoustic silence intervals from the reciter's MP3 recording
 * onto the exact word boundaries inside the Ayah — handling:
 *   1. Standard inter-word boundary & tail-stretched silences
 *   2. Ibtida (reciter breath pause followed by repeating earlier words)
 *   3. Head-stretched silences dumped at the start of the following word by forced aligners
 *   4. Mid-word Ibtida silences enclosed inside a single word's aligned window
 */
export async function analyzeAyahAcousticPauses(
  ayah: Ayah,
  readerId: number
): Promise<AcousticPauseBoundary[] | null> {
  if (!ayah.audioUrl || ayah.words.length <= 2) return [];

  ensureStorageLoaded();
  const cacheKey = getAcousticCacheKey(readerId, ayah.audioUrl);
  const cached = memoryCache.get(cacheKey);
  if (cached) return cached;

  const existingPromise = inflightRequests.get(cacheKey);
  if (existingPromise) return existingPromise;

  const task = (async () => {
    // Al-Husary Al-Muallim (readerId 12) leaves long student-repeat pauses (3.5s–6.5s) and has
    // slower deliberate consonant articulations (~300–450ms) that must not trigger false splits.
    // For Murattal reciters (Minshawi, Husary, AbdulBaset, etc.), capture candidate noise-floor
    // silences down to 280ms so crisp pauses at explicit Waqf marks (ۖ ۗ ۚ etc., e.g. Minshawi 2:148
    // after "مُوَلِّيهَا ۖ" at 420ms) are captured while non-Waqf boundaries still require >= 460ms.
    const isMuallim = readerId === 12;
    const minCandidatePauseSec = isMuallim ? 0.85 : 0.28;
    const minRegularPauseSec = isMuallim ? 0.85 : 0.46;
    const minWaqfPauseSec = isMuallim ? 0.85 : 0.28;

    const rawIntervals = await detectSilenceIntervalsFromUrl(ayah.audioUrl, minCandidatePauseSec);
    if (!rawIntervals) return null;

    const words = ayah.words.filter((w) => w.charType === 'word');
    if (words.length <= 1) {
      memoryCache.set(cacheKey, []);
      persistStorageCache();
      return [];
    }

    const firstStart = words[0].startTime ?? 0;
    const lastEnd = words[words.length - 1].endTime ?? 9999;

    // Keep only silences strictly inside the recited verse body
    const internalSilences = rawIntervals.filter(
      (iv) => iv.start > firstStart + 0.2 && iv.end < lastEnd - 0.12
    );

    const boundariesMap = new Map<number, AcousticPauseBoundary>();

    for (const sil of internalSilences) {
      const silMid = (sil.start + sil.end) / 2;
      let bestWordIdx = -1;
      let bestScore = Infinity;

      // Pass 1: Boundary, tail-stretched, and Ibtida-gap matching between words[i] and words[i+1]
      for (let i = 0; i < words.length - 1; i++) {
        const cur = words[i];
        const next = words[i + 1];
        if (
          cur.startTime === undefined ||
          cur.endTime === undefined ||
          next.startTime === undefined
        ) {
          continue;
        }

        const boundaryMid = (cur.endTime + next.startTime) / 2;
        const distToBoundary = Math.abs(silMid - boundaryMid);

        // Case A: Silence sits right around the boundary [cur.endTime .. next.startTime]
        const spansBoundary =
          sil.start <= next.startTime + 0.25 && sil.end >= cur.endTime - 0.25;

        // Case B: Forced aligner stretched cur.endTime across the silence tail
        const isStretchedTailSilence =
          sil.start >= cur.startTime + 0.22 && Math.abs(sil.end - next.startTime) <= 0.4;

        // Case C: Ibtida gap — reciter paused after cur, then repeated earlier words before next.startTime
        const isInIbtidaGap =
          next.startTime - cur.endTime > 0.8 &&
          sil.start >= cur.startTime + 0.2 &&
          sil.start <= cur.endTime + 0.5 &&
          sil.end <= next.startTime + 0.2;

        if (spansBoundary || isStretchedTailSilence || isInIbtidaGap) {
          let score = isInIbtidaGap
            ? Math.abs(sil.start - cur.endTime) * 0.5
            : isStretchedTailSilence
              ? Math.abs(sil.end - next.startTime)
              : distToBoundary;

          // Prefer Waqf-marked word boundaries when distances are close
          if (cur.hasPauseAfter) {
            score *= 0.65;
          }

          if (score < bestScore) {
            bestScore = score;
            bestWordIdx = i;
          }
        }
      }

      // Pass 2: Silence completely enclosed inside a single word's aligned window [w.startTime .. w.endTime]
      // Covers BOTH head-stretched silences (aligner prepended silence onto next word, e.g. Husary 2:255)
      // AND genuine tail/mid-word Ibtida silences (e.g. Muallim 2:20 & 4:3 where word window is stretched >= 2.6s).
      if (bestWordIdx === -1 || bestScore > 0.6) {
        const silDur = sil.end - sil.start;
        for (let i = 0; i < words.length; i++) {
          const w = words[i];
          if (w.startTime === undefined || w.endTime === undefined) continue;
          if (sil.start >= w.startTime - 0.15 && sil.end <= w.endTime + 0.15) {
            const speechBefore = sil.start - w.startTime;
            const speechAfter = w.endTime - sil.end;
            const wordDur = w.endTime - w.startTime;
            const prevHasWaqf = i > 0 && Boolean(words[i - 1].hasPauseAfter);

            if (i > 0 && speechBefore <= (prevHasWaqf ? 0.45 : 0.32) && speechAfter >= 0.18) {
              // Head-stretched silence sits BEFORE word i => split AFTER word i - 1
              bestWordIdx = i - 1;
              bestScore = 0.05;
              break;
            } else if (
              i < words.length - 1 &&
              speechBefore >= 0.3 &&
              (speechAfter <= 0.25 || (silDur >= 0.7 && wordDur >= 2.6))
            ) {
              // Tail-stretched pause or genuine long Ibtida pause inside stretched word => split AFTER word i
              bestWordIdx = i;
              bestScore = 0.05;
              break;
            }
          }
        }
      }

      if (bestWordIdx >= 0 && bestScore <= 0.85) {
        const silDurSec = sil.end - sil.start;
        const matchedWord = words[bestWordIdx];
        const hasWaqfSign =
          Boolean(matchedWord?.hasPauseAfter) || /[ۖۗۘۙۚۛۜ]/.test(matchedWord?.arabic || '');
        const requiredPauseSec = hasWaqfSign ? minWaqfPauseSec : minRegularPauseSec;

        if (silDurSec >= requiredPauseSec) {
          const existing = boundariesMap.get(bestWordIdx);
          const durationMs = Math.round(silDurSec * 1000);
          if (!existing || durationMs > existing.durationMs) {
            boundariesMap.set(bestWordIdx, {
              afterWordIndex: bestWordIdx,
              silenceStart: sil.start,
              silenceEnd: sil.end,
              durationMs,
            });
          }
        }
      }
    }

    const result = Array.from(boundariesMap.values()).sort(
      (a, b) => a.afterWordIndex - b.afterWordIndex
    );
    memoryCache.set(cacheKey, result);
    persistStorageCache();
    return result;
  })();

  inflightRequests.set(cacheKey, task);
  try {
    return await task;
  } finally {
    inflightRequests.delete(cacheKey);
  }
}
