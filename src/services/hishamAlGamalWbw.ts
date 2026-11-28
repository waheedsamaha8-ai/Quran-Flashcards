export interface ElGamalChunk {
  /** Inclusive 0-based index into ayah.words */
  startWordIndex: number;
  /** Inclusive 0-based index into ayah.words */
  endWordIndex: number;
  /** Same-origin CORS-safe URL served via /api/elgamal/audio/... */
  audioUrl: string;
}

export type ElGamalSurahChunksMap = Record<number, ElGamalChunk[]>;

interface ApiElGamalConfigResponse {
  surahId: number;
  available: boolean;
  ayahs: Record<
    string,
    Array<{
      startWordIndex: number;
      endWordIndex: number;
      audioFile: string;
    }>
  >;
}

const STORAGE_KEY = 'quran_elgamal_chunks_v1';
const memoryCache = new Map<number, ElGamalSurahChunksMap>();
const inflightMap = new Map<number, Promise<ElGamalSurahChunksMap | null>>();

/**
 * Sheikh Hisham Al-Gamal's authentic Word-by-Word Quran catalog covers:
 * - Surah 1 (Al-Fatihah)
 * - Surah 2, Ayah 255 (Ayat al-Kursi)
 * - Surah 36 (Ya-Sin)
 * - Surahs 67–114 (Juz Tabarak & Juz Amma — all 48 Surahs)
 */
export const isHishamAlGamalAvailableForSurah = (surahId: number): boolean =>
  surahId === 1 || surahId === 2 || surahId === 36 || (surahId >= 67 && surahId <= 114);

export const isHishamAlGamalAvailableForAyah = (surahId: number, ayahNumber: number): boolean => {
  if (surahId === 1 || surahId === 36 || (surahId >= 67 && surahId <= 114)) return true;
  if (surahId === 2 && ayahNumber === 255) return true;
  return false;
};

const readPersistedStore = (): Record<string, ElGamalSurahChunksMap> => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return {};
};

const writePersistedSurah = (surahId: number, map: ElGamalSurahChunksMap): void => {
  try {
    const store = readPersistedStore();
    store[String(surahId)] = map;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore quota errors
  }
};

export const getCachedElGamalSurahChunks = (
  surahId: number
): ElGamalSurahChunksMap | undefined => {
  const mem = memoryCache.get(surahId);
  if (mem) return mem;

  const persisted = readPersistedStore()[String(surahId)];
  if (persisted && typeof persisted === 'object') {
    memoryCache.set(surahId, persisted);
    return persisted;
  }
  return undefined;
};

/**
 * Aligns Sheikh Hisham Al-Gamal's parsed WINFO chunks cleanly onto our Uthmani `ayahWordCount`
 * so zero words are ever dropped or duplicated even if orthography splits a particle differently.
 */
export const fitElGamalChunksToWordCount = (
  rawChunks: ElGamalChunk[],
  ayahWordCount: number
): ElGamalChunk[] => {
  if (ayahWordCount <= 0 || rawChunks.length === 0) return [];

  const rawMaxIdx = rawChunks[rawChunks.length - 1].endWordIndex;
  const rawTotal = rawMaxIdx + 1;

  // Exact word count match (vast majority of verses)
  if (rawTotal === ayahWordCount) {
    return rawChunks;
  }

  // Proportionally map chunk end boundaries onto 0..ayahWordCount-1 preserving every word
  const fitted: ElGamalChunk[] = [];
  let cursor = 0;

  for (let i = 0; i < rawChunks.length; i++) {
    if (cursor >= ayahWordCount) break;
    const rc = rawChunks[i];
    const isLast = i === rawChunks.length - 1;
    let targetEnd: number;

    if (isLast) {
      targetEnd = ayahWordCount - 1;
    } else {
      const ratio = (rc.endWordIndex + 1) / rawTotal;
      const remainingChunks = rawChunks.length - 1 - i;
      const maxAllowedEnd = Math.max(cursor, ayahWordCount - 1 - remainingChunks);
      targetEnd = Math.min(maxAllowedEnd, Math.max(cursor, Math.round(ratio * ayahWordCount) - 1));
    }

    fitted.push({
      startWordIndex: cursor,
      endWordIndex: targetEnd,
      audioUrl: rc.audioUrl,
    });
    cursor = targetEnd + 1;
  }

  // Ensure the final word of the Ayah is always covered
  if (fitted.length > 0 && fitted[fitted.length - 1].endWordIndex < ayahWordCount - 1) {
    fitted[fitted.length - 1].endWordIndex = ayahWordCount - 1;
  }

  return fitted;
};

/**
 * Fetches Sheikh Hisham Al-Gamal's word-by-word chunk config for a Surah via /api/elgamal/config/:surahId.
 */
export const loadElGamalSurahConfig = async (
  surahId: number
): Promise<ElGamalSurahChunksMap | null> => {
  if (!isHishamAlGamalAvailableForSurah(surahId)) return null;

  const cached = getCachedElGamalSurahChunks(surahId);
  if (cached) return cached;

  const inflight = inflightMap.get(surahId);
  if (inflight) return inflight;

  const task = (async (): Promise<ElGamalSurahChunksMap | null> => {
    try {
      const res = await fetch(`/api/elgamal/config/${surahId}`);
      if (!res.ok) return null;
      const data: ApiElGamalConfigResponse = await res.json();
      if (!data.available || !data.ayahs) return null;

      const map: ElGamalSurahChunksMap = {};
      for (const [ayahKey, chunks] of Object.entries(data.ayahs)) {
        const ayahNum = parseInt(ayahKey, 10);
        if (isNaN(ayahNum) || !Array.isArray(chunks) || chunks.length === 0) continue;
        map[ayahNum] = chunks.map((c) => ({
          startWordIndex: c.startWordIndex,
          endWordIndex: c.endWordIndex,
          audioUrl: `/api/elgamal/audio/${encodeURIComponent(c.audioFile)}`,
        }));
      }

      memoryCache.set(surahId, map);
      writePersistedSurah(surahId, map);
      return map;
    } catch {
      return null;
    } finally {
      inflightMap.delete(surahId);
    }
  })();

  inflightMap.set(surahId, task);
  return task;
};
