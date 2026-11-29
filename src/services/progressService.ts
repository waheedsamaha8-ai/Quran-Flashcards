import {
  CustomSegmentAudioRange,
  SRSGroup,
  SRSItem,
  SurahProgressRecord,
  UserMemorizationProfile,
} from '../types/quran';

const PROFILE_STORAGE_KEY = 'quran_tahfeez_profile_v2';

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayDateKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createDefaultProfile(): UserMemorizationProfile {
  return {
    dailyGoal: 30,
    streakDays: 0,
    lastActiveDate: null,
    today: {
      dateKey: getTodayDateKey(),
      reviewedCount: 0,
      correctCount: 0,
      incorrectCount: 0,
    },
    srsQueue: {},
    srsGroups: {},
    completedGroupsCount: {},
    surahProgress: {},
    totalMasteredCards: 0,
    ayahNotes: {},
    cardMasteryScores: {},
    customAyahSplits: {},
    customAyahAudioSplits: {},
    customAyahWordTimings: {},
  };
}

export function loadMemorizationProfile(): UserMemorizationProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw) as UserMemorizationProfile;
    const todayKey = getTodayDateKey();
    const yesterdayKey = getYesterdayDateKey();

    let streakDays = parsed.streakDays || 0;
    if (parsed.lastActiveDate && parsed.lastActiveDate !== todayKey && parsed.lastActiveDate !== yesterdayKey) {
      streakDays = 0;
    }

    const today = parsed.today?.dateKey === todayKey
      ? parsed.today
      : { dateKey: todayKey, reviewedCount: 0, correctCount: 0, incorrectCount: 0 };

    return {
      dailyGoal: parsed.dailyGoal || 30,
      streakDays,
      lastActiveDate: parsed.lastActiveDate || null,
      today,
      srsQueue: parsed.srsQueue || {},
      srsGroups: parsed.srsGroups || {},
      completedGroupsCount: parsed.completedGroupsCount || {},
      surahProgress: parsed.surahProgress || {},
      totalMasteredCards: parsed.totalMasteredCards || 0,
      ayahNotes: parsed.ayahNotes || {},
      cardMasteryScores: parsed.cardMasteryScores || {},
      customAyahSplits: parsed.customAyahSplits || {},
      customAyahAudioSplits: parsed.customAyahAudioSplits || {},
      customAyahWordTimings: parsed.customAyahWordTimings || {},
    };
  } catch {
    return createDefaultProfile();
  }
}

export function saveMemorizationProfile(profile: UserMemorizationProfile): void {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch (e) {
    console.error('Failed to persist memorization profile', e);
  }
}

export function getAyahNoteKey(surahId: number, ayahNumber: number): string {
  return `${surahId}_${ayahNumber}`;
}

export function saveAyahNoteInProfile(
  profile: UserMemorizationProfile,
  surahId: number,
  ayahNumber: number,
  note: string
): UserMemorizationProfile {
  const key = getAyahNoteKey(surahId, ayahNumber);
  const trimmed = note.trim().slice(0, 500);
  const nextNotes = { ...(profile.ayahNotes || {}) };
  if (trimmed.length === 0) {
    delete nextNotes[key];
  } else {
    nextNotes[key] = trimmed;
  }
  return {
    ...profile,
    ayahNotes: nextNotes,
  };
}

export function getCustomSplitKey(surahId: number, ayahNumber: number): string {
  return `${surahId}_${ayahNumber}`;
}

export function saveCustomAyahSplitsInProfile(
  profile: UserMemorizationProfile,
  surahId: number,
  ayahNumber: number,
  splitAfterIndices: number[] | null
): UserMemorizationProfile {
  const key = getCustomSplitKey(surahId, ayahNumber);
  const nextSplits = { ...(profile.customAyahSplits || {}) };
  if (splitAfterIndices === null) {
    delete nextSplits[key];
  } else {
    const cleaned = Array.from(
      new Set(
        splitAfterIndices
          .map((n) => Math.floor(Number(n)))
          .filter((n) => Number.isFinite(n) && n >= 0)
      )
    ).sort((a, b) => a - b);
    nextSplits[key] = cleaned;
  }
  return {
    ...profile,
    customAyahSplits: nextSplits,
  };
}

export function getCustomAudioSplitKey(
  readerId: number,
  surahId: number,
  ayahNumber: number
): string {
  return `${readerId}_${surahId}_${ayahNumber}`;
}

export function saveCustomAyahAudioSplitsInProfile(
  profile: UserMemorizationProfile,
  readerId: number,
  surahId: number,
  ayahNumber: number,
  ranges: CustomSegmentAudioRange[] | null
): UserMemorizationProfile {
  const key = getCustomAudioSplitKey(readerId, surahId, ayahNumber);
  const nextAudioSplits = { ...(profile.customAyahAudioSplits || {}) };
  if (ranges === null || ranges.length === 0) {
    delete nextAudioSplits[key];
  } else {
    nextAudioSplits[key] = ranges.map((r) => {
      const start = Number.isFinite(r.startTime) ? Math.max(0, Number(r.startTime)) : 0;
      const end =
        Number.isFinite(r.endTime) && r.endTime > start ? Number(r.endTime) : start + 0.25;
      return {
        startTime: Math.round(start * 1000) / 1000,
        endTime: Math.round(end * 1000) / 1000,
      };
    });
  }
  return {
    ...profile,
    customAyahAudioSplits: nextAudioSplits,
  };
}

export function getCustomWordTimingsKey(
  readerId: number,
  surahId: number,
  ayahNumber: number
): string {
  return `${readerId}_${surahId}_${ayahNumber}`;
}

export function saveCustomAyahWordTimingsInProfile(
  profile: UserMemorizationProfile,
  readerId: number,
  surahId: number,
  ayahNumber: number,
  timings: CustomSegmentAudioRange[] | null
): UserMemorizationProfile {
  const key = getCustomWordTimingsKey(readerId, surahId, ayahNumber);
  const nextWordTimings = { ...(profile.customAyahWordTimings || {}) };
  if (timings === null || timings.length === 0) {
    delete nextWordTimings[key];
  } else {
    nextWordTimings[key] = timings.map((r) => {
      const start = Number.isFinite(r.startTime) ? Math.max(0, Number(r.startTime)) : 0;
      const end =
        Number.isFinite(r.endTime) && r.endTime > start ? Number(r.endTime) : start + 0.15;
      return {
        startTime: Math.round(start * 1000) / 1000,
        endTime: Math.round(end * 1000) / 1000,
      };
    });
  }
  return {
    ...profile,
    customAyahWordTimings: nextWordTimings,
  };
}

export function getCustomWordModeSplitKey(
  wordMushaf: string,
  surahId: number,
  ayahNumber: number
): string {
  return `wbw_${wordMushaf}_${surahId}_${ayahNumber}`;
}

export function saveCustomWordModeSplitsInProfile(
  profile: UserMemorizationProfile,
  wordMushaf: string,
  surahId: number,
  ayahNumber: number,
  splitAfterIndices: number[] | null
): UserMemorizationProfile {
  const key = getCustomWordModeSplitKey(wordMushaf, surahId, ayahNumber);
  const nextSplits = { ...(profile.customAyahSplits || {}) };
  if (splitAfterIndices === null) {
    delete nextSplits[key];
  } else {
    const cleaned = Array.from(
      new Set(
        splitAfterIndices
          .map((n) => Math.floor(Number(n)))
          .filter((n) => Number.isFinite(n) && n >= 0)
      )
    ).sort((a, b) => a - b);
    nextSplits[key] = cleaned;
  }
  return {
    ...profile,
    customAyahSplits: nextSplits,
  };
}

export function getCustomWordModeAudioSplitKey(
  wordMushaf: string,
  surahId: number,
  ayahNumber: number
): string {
  return `wbw_${wordMushaf}_${surahId}_${ayahNumber}`;
}

export function saveCustomWordModeAudioSplitsInProfile(
  profile: UserMemorizationProfile,
  wordMushaf: string,
  surahId: number,
  ayahNumber: number,
  ranges: CustomSegmentAudioRange[] | null
): UserMemorizationProfile {
  const key = getCustomWordModeAudioSplitKey(wordMushaf, surahId, ayahNumber);
  const nextAudioSplits = { ...(profile.customAyahAudioSplits || {}) };
  if (ranges === null || ranges.length === 0) {
    delete nextAudioSplits[key];
  } else {
    nextAudioSplits[key] = ranges.map((r) => {
      const start = Number.isFinite(r.startTime) ? Math.max(0, Number(r.startTime)) : 0;
      const end =
        Number.isFinite(r.endTime) && r.endTime > start ? Number(r.endTime) : start + 0.25;
      return {
        startTime: Math.round(start * 1000) / 1000,
        endTime: Math.round(end * 1000) / 1000,
      };
    });
  }
  return {
    ...profile,
    customAyahAudioSplits: nextAudioSplits,
  };
}

export function updateDailyGoalInProfile(
  profile: UserMemorizationProfile,
  dailyGoal: number
): UserMemorizationProfile {
  const safeGoal = Math.max(5, Math.min(500, Math.round(dailyGoal)));
  return {
    ...profile,
    dailyGoal: safeGoal,
  };
}

export interface RecordReviewPayload {
  surahId: number;
  surahName: string;
  totalAyahs: number;
  ayahNumber: number;
  pageNumber?: number;
  mode?: 'word' | 'segment';
  wordMushaf?: SRSItem['wordMushaf'];
  itemId: string;
  text: string;
  textTajweed?: string;
  audioUrl?: string;
  startTime?: number;
  endTime?: number;
  mirStartTime?: number;
  mirEndTime?: number;
  mirSourceAyahNumber?: number;
  outcome: 'correct' | 'hard' | 'incorrect';
  /** When true, applies the ±1 signed 5-square mastery progression (-5..+5) for this card */
  updateCardScore?: boolean;
}

export const SRS_MASTERY_STAGE_COUNT = 5;
export const CARD_MASTERY_MAX_SQUARES = 5;

export function getCardMasteryScore(
  profile: UserMemorizationProfile,
  itemId: string
): number {
  const raw = profile.cardMasteryScores?.[itemId];
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 0;
  return Math.max(-CARD_MASTERY_MAX_SQUARES, Math.min(CARD_MASTERY_MAX_SQUARES, Math.round(raw)));
}

export function setCardMasteryScore(
  profile: UserMemorizationProfile,
  itemId: string,
  score: number
): UserMemorizationProfile {
  const clamped = Math.max(
    -CARD_MASTERY_MAX_SQUARES,
    Math.min(CARD_MASTERY_MAX_SQUARES, Math.round(score))
  );
  const nextScores = { ...(profile.cardMasteryScores || {}) };
  if (clamped === 0) {
    delete nextScores[itemId];
  } else {
    nextScores[itemId] = clamped;
  }
  return {
    ...profile,
    cardMasteryScores: nextScores,
  };
}

/**
 * Computes the next SM-2 adapted Quran Tahfeez interval (in minutes)
 * bridging intra-session reinforcement (1m -> 4m -> 15m) into long-term spaced repetition (1d -> 3d -> 7d -> 14d+).
 */
export function computeNextIntervalMinutes(
  existing: Pick<SRSItem, 'repetitions' | 'intervalMinutes' | 'easeFactor'> | undefined,
  outcome: 'incorrect' | 'hard' | 'correct'
): number {
  if (outcome === 'incorrect') {
    return 1; // Immediate intra-session return until mastered
  }

  const prevReps = existing?.repetitions ?? 0;
  const prevInterval = existing?.intervalMinutes ?? 1;
  const ease = existing?.easeFactor ?? 2.3;

  if (outcome === 'hard') {
    if (prevReps <= 0) return 2;
    if (prevReps === 1) return 8;
    if (prevReps === 2) return 360; // 6 hours
    return Math.max(60, Math.round(prevInterval * 1.35));
  }

  // outcome === 'correct'
  const nextReps = prevReps + 1;
  if (nextReps === 1) return 4; // Short intra-session reinforcement
  if (nextReps === 2) return 15; // Consolidation pass
  if (nextReps === 3) return 1440; // 1 day
  if (nextReps === 4) return 4320; // 3 days
  if (nextReps === 5) return 10080; // 7 days
  return Math.min(86400, Math.round(Math.max(10080, prevInterval) * ease)); // Up to 60 days
}

export function getMasteryStageInfo(item: SRSItem): {
  stage: number;
  maxStage: number;
  label: string;
  isMastered: boolean;
} {
  const stage = Math.min(SRS_MASTERY_STAGE_COUNT, Math.max(0, item.repetitions));
  const isMastered = Boolean(item.isMastered || item.repetitions >= SRS_MASTERY_STAGE_COUNT);
  let label = 'يحتاج تثبيتاً';
  if (isMastered) label = 'مُتقَن';
  else if (stage === 0) label = 'جديد في المراجعة';
  else if (stage === 1) label = 'تثبيت أولي';
  else if (stage === 2) label = 'تثبيت متوسط';
  else if (stage === 3) label = 'مراجعة متباعدة';
  else if (stage === 4) label = 'قارب الإتقان';
  return { stage, maxStage: SRS_MASTERY_STAGE_COUNT, label, isMastered };
}

/**
 * Records a user memorization review, updates streak, daily goal, Surah mastery,
 * and schedules Spaced Repetition (SM-2 adapted intervals for Quran Tahfeez).
 */
export function recordMemorizationReview(
  profile: UserMemorizationProfile,
  payload: RecordReviewPayload
): UserMemorizationProfile {
  const now = Date.now();
  const todayKey = getTodayDateKey();
  const yesterdayKey = getYesterdayDateKey();

  const isCorrect = payload.outcome !== 'incorrect';

  // 1. Update Today & Streak
  const currentToday = profile.today.dateKey === todayKey
    ? { ...profile.today }
    : { dateKey: todayKey, reviewedCount: 0, correctCount: 0, incorrectCount: 0 };

  currentToday.reviewedCount += 1;
  if (isCorrect) currentToday.correctCount += 1;
  else currentToday.incorrectCount += 1;

  let streakDays = profile.streakDays;
  if (profile.lastActiveDate !== todayKey) {
    if (profile.lastActiveDate === yesterdayKey) {
      streakDays = Math.max(1, streakDays + 1);
    } else {
      streakDays = 1;
    }
  }

  // 2. Update Surah Progress
  const existingSurah: SurahProgressRecord = profile.surahProgress[payload.surahId] || {
    surahId: payload.surahId,
    totalAyahs: payload.totalAyahs,
    correctCount: 0,
    incorrectCount: 0,
    masteredAyahs: [],
    weakAyahs: [],
    lastPracticedAt: now,
  };

  const masteredSet = new Set(existingSurah.masteredAyahs);
  const weakSet = new Set(existingSurah.weakAyahs);

  if (payload.outcome === 'incorrect') {
    weakSet.add(payload.ayahNumber);
    masteredSet.delete(payload.ayahNumber);
  } else if (payload.outcome === 'correct') {
    masteredSet.add(payload.ayahNumber);
    weakSet.delete(payload.ayahNumber);
  }

  const updatedSurah: SurahProgressRecord = {
    ...existingSurah,
    totalAyahs: Math.max(existingSurah.totalAyahs, payload.totalAyahs),
    correctCount: existingSurah.correctCount + (isCorrect ? 1 : 0),
    incorrectCount: existingSurah.incorrectCount + (isCorrect ? 0 : 1),
    masteredAyahs: Array.from(masteredSet),
    weakAyahs: Array.from(weakSet),
    lastPracticedAt: now,
  };

  // 3. Update SRS Queue
  const nextSrsQueue = { ...profile.srsQueue };
  const existingSrs = nextSrsQueue[payload.itemId];

  if (payload.outcome === 'incorrect') {
    const intervalMinutes = computeNextIntervalMinutes(existingSrs, 'incorrect');
    nextSrsQueue[payload.itemId] = {
      id: payload.itemId,
      surahId: payload.surahId,
      surahName: payload.surahName,
      ayahNumber: payload.ayahNumber,
      pageNumber: payload.pageNumber ?? existingSrs?.pageNumber,
      mode: payload.mode ?? existingSrs?.mode,
      wordMushaf: payload.wordMushaf ?? existingSrs?.wordMushaf,
      text: payload.text,
      textTajweed: payload.textTajweed ?? existingSrs?.textTajweed,
      audioUrl: payload.audioUrl ?? existingSrs?.audioUrl,
      startTime: payload.startTime ?? existingSrs?.startTime,
      endTime: payload.endTime ?? existingSrs?.endTime,
      mirStartTime: payload.mirStartTime ?? existingSrs?.mirStartTime,
      mirEndTime: payload.mirEndTime ?? existingSrs?.mirEndTime,
      mirSourceAyahNumber: payload.mirSourceAyahNumber ?? existingSrs?.mirSourceAyahNumber,
      intervalMinutes,
      easeFactor: Math.max(1.3, (existingSrs?.easeFactor ?? 2.3) - 0.2),
      repetitions: 0,
      lapses: (existingSrs?.lapses ?? 0) + 1,
      nextReviewAt: now + intervalMinutes * 60 * 1000,
      lastReviewedAt: now,
      isMastered: false,
    };
  } else if (existingSrs) {
    const nextReps = payload.outcome === 'hard' ? Math.max(1, existingSrs.repetitions) : existingSrs.repetitions + 1;
    const nextIntervalMinutes = computeNextIntervalMinutes(existingSrs, payload.outcome);
    const isMastered = payload.outcome === 'correct' && nextReps >= SRS_MASTERY_STAGE_COUNT;

    nextSrsQueue[payload.itemId] = {
      ...existingSrs,
      pageNumber: payload.pageNumber ?? existingSrs.pageNumber,
      mode: payload.mode ?? existingSrs.mode,
      wordMushaf: payload.wordMushaf ?? existingSrs.wordMushaf,
      text: payload.text || existingSrs.text,
      textTajweed: payload.textTajweed || existingSrs.textTajweed,
      audioUrl: payload.audioUrl ?? existingSrs.audioUrl,
      startTime: payload.startTime ?? existingSrs.startTime,
      endTime: payload.endTime ?? existingSrs.endTime,
      mirStartTime: payload.mirStartTime ?? existingSrs.mirStartTime,
      mirEndTime: payload.mirEndTime ?? existingSrs.mirEndTime,
      mirSourceAyahNumber: payload.mirSourceAyahNumber ?? existingSrs.mirSourceAyahNumber,
      intervalMinutes: nextIntervalMinutes,
      easeFactor: Math.min(2.8, Math.max(1.3, existingSrs.easeFactor + (payload.outcome === 'correct' ? 0.1 : -0.08))),
      repetitions: nextReps,
      nextReviewAt: now + nextIntervalMinutes * 60 * 1000,
      lastReviewedAt: now,
      isMastered,
    };
  } else if (payload.outcome === 'hard') {
    const intervalMinutes = computeNextIntervalMinutes(undefined, 'hard');
    nextSrsQueue[payload.itemId] = {
      id: payload.itemId,
      surahId: payload.surahId,
      surahName: payload.surahName,
      ayahNumber: payload.ayahNumber,
      pageNumber: payload.pageNumber,
      mode: payload.mode,
      wordMushaf: payload.wordMushaf,
      text: payload.text,
      textTajweed: payload.textTajweed,
      audioUrl: payload.audioUrl,
      startTime: payload.startTime,
      endTime: payload.endTime,
      mirStartTime: payload.mirStartTime,
      mirEndTime: payload.mirEndTime,
      mirSourceAyahNumber: payload.mirSourceAyahNumber,
      intervalMinutes,
      easeFactor: 2.1,
      repetitions: 1,
      lapses: 0,
      nextReviewAt: now + intervalMinutes * 60 * 1000,
      lastReviewedAt: now,
      isMastered: false,
    };
  }

  // 4. Update signed 5-square card mastery score (-5 red squares to +5 green squares)
  let nextCardMasteryScores = profile.cardMasteryScores || {};
  if (payload.updateCardScore) {
    const prevScore = getCardMasteryScore(profile, payload.itemId);
    const delta = payload.outcome === 'incorrect' ? -1 : payload.outcome === 'correct' ? 1 : 0;
    const nextScore = Math.max(
      -CARD_MASTERY_MAX_SQUARES,
      Math.min(CARD_MASTERY_MAX_SQUARES, prevScore + delta)
    );
    nextCardMasteryScores = { ...nextCardMasteryScores };
    if (nextScore === 0) {
      delete nextCardMasteryScores[payload.itemId];
    } else {
      nextCardMasteryScores[payload.itemId] = nextScore;
    }

    // Keep SRSItem.isMastered strictly aligned: 100% mastered ONLY when all 5 green squares are present (+5)
    if (nextSrsQueue[payload.itemId]) {
      nextSrsQueue[payload.itemId] = {
        ...nextSrsQueue[payload.itemId],
        isMastered: nextScore >= CARD_MASTERY_MAX_SQUARES,
      };
    }
  }

  return {
    ...profile,
    streakDays,
    lastActiveDate: todayKey,
    today: currentToday,
    srsQueue: nextSrsQueue,
    surahProgress: {
      ...profile.surahProgress,
      [payload.surahId]: updatedSurah,
    },
    totalMasteredCards: profile.totalMasteredCards + (isCorrect ? 1 : 0),
    cardMasteryScores: nextCardMasteryScores,
  };
}

export function inferSrsItemMode(item: SRSItem): 'word' | 'segment' {
  if (item.mode === 'word' || item.mode === 'segment') return item.mode;
  if (item.wordMushaf || item.mirStartTime !== undefined || item.id.includes(':word:')) {
    return 'word';
  }
  return 'segment';
}

export function getDueSRSItems(
  profile: UserMemorizationProfile,
  includeUpcoming = false,
  filterMode?: 'word' | 'segment'
): SRSItem[] {
  const now = Date.now();
  const items = Object.values(profile.srsQueue).filter((item) =>
    filterMode ? inferSrsItemMode(item) === filterMode : true
  );
  const filtered = includeUpcoming
    ? items
    : items.filter((item) => item.nextReviewAt <= now);
  return filtered.sort((a, b) => {
    const aDue = a.nextReviewAt <= now ? 0 : 1;
    const bDue = b.nextReviewAt <= now ? 0 : 1;
    if (aDue !== bDue) return aDue - bDue;
    return a.nextReviewAt - b.nextReviewAt;
  });
}

export interface RecordGroupMasteryPayload {
  groupId?: string;
  surahId: number;
  surahName: string;
  mode: 'word' | 'segment';
  wordMushaf?: SRSGroup['wordMushaf'];
  groupKind?: 'page' | 'subgroup';
  pageNumber?: number;
  needsMoreRepetition?: boolean;
  startIndex: number;
  endIndex: number;
  startAyah: number;
  endAyah: number;
  ayahCount?: number;
  cardCount: number;
  previewText: string;
  hadMistakesInSession: boolean;
}

export function getGroupCounterKey(surahId: number, mode: 'word' | 'segment'): string {
  return `${surahId}:${mode}`;
}

export function computeNextGroupIntervalMinutes(
  existing: Pick<SRSGroup, 'repetitions' | 'intervalMinutes' | 'easeFactor' | 'needsMoreRepetition'> | undefined,
  hadMistakesInSession: boolean,
  needsMoreRepetition = false,
  groupKind: 'page' | 'subgroup' = 'page'
): number {
  const intensive = needsMoreRepetition || Boolean(existing?.needsMoreRepetition);

  if (!existing) {
    if (intensive) return 15; // Page that required extra passes -> review sooner
    if (groupKind === 'page') return 30; // Cleanly mastered full page -> scheduled for spaced repetition
    return 15;
  }
  if (hadMistakesInSession) {
    return existing.repetitions <= 1
      ? 10
      : Math.max(15, Math.round(existing.intervalMinutes * 0.5));
  }
  const nextReps = existing.repetitions + 1;
  if (intensive) {
    if (nextReps === 2) return 60; // 1 hour
    if (nextReps === 3) return 720; // 12 hours
    if (nextReps === 4) return 2880; // 2 days
    if (nextReps === 5) return 7200; // 5 days
    return Math.min(86400, Math.round(Math.max(7200, existing.intervalMinutes) * existing.easeFactor));
  }
  if (nextReps === 2) return 120; // 2 hours
  if (nextReps === 3) return 1440; // 1 day
  if (nextReps === 4) return 4320; // 3 days
  if (nextReps === 5) return 10080; // 7 days (Mastered!)
  return Math.min(86400, Math.round(Math.max(10080, existing.intervalMinutes) * existing.easeFactor));
}

export interface UpsertActivePagePayload {
  surahId: number;
  surahName: string;
  mode: 'word' | 'segment';
  wordMushaf?: SRSGroup['wordMushaf'];
  pageNumber: number;
  startIndex: number;
  endIndex: number;
  startAyah: number;
  endAyah: number;
  ayahCount: number;
  cardCount: number;
  previewText: string;
  greenSquaresCount: number;
  totalSquaresCount: number;
}

/**
 * Registers or updates an active Mushaf page immediately in جدول الصفحات
 * with its exact live memorization percentage calculated strictly from green squares (0%..100%).
 */
export function upsertActiveMasteryPage(
  profile: UserMemorizationProfile,
  payload: UpsertActivePagePayload
): UserMemorizationProfile {
  const now = Date.now();
  const groupId = `${payload.surahId}:${payload.mode}:page:${payload.pageNumber}`;
  const existing = profile.srsGroups?.[groupId];
  const safeTotal = Math.max(1, payload.totalSquaresCount);
  const safeGreen = Math.max(0, Math.min(safeTotal, Math.round(payload.greenSquaresCount)));
  const masteryPercent = Math.round((safeGreen / safeTotal) * 100);

  const counterKey = getGroupCounterKey(payload.surahId, payload.mode);
  const existingCount = Object.values(profile.srsGroups || {}).filter(
    (g) => g.mode === payload.mode && g.groupKind !== 'subgroup'
  ).length;

  const group: SRSGroup = existing
    ? {
        ...existing,
        surahName: payload.surahName,
        wordMushaf: payload.wordMushaf ?? existing.wordMushaf,
        groupKind: 'page',
        pageNumber: payload.pageNumber,
        startIndex: payload.startIndex,
        endIndex: payload.endIndex,
        startAyah: payload.startAyah,
        endAyah: payload.endAyah,
        ayahCount: payload.ayahCount,
        cardCount: payload.cardCount,
        previewText: payload.previewText || existing.previewText,
        lastReviewedAt: now,
        masteryPercent,
        greenSquaresCount: safeGreen,
        totalSquaresCount: safeTotal,
        isMastered: masteryPercent >= 100 && existing.repetitions >= SRS_MASTERY_STAGE_COUNT,
      }
    : {
        id: groupId,
        surahId: payload.surahId,
        surahName: payload.surahName,
        mode: payload.mode,
        wordMushaf: payload.wordMushaf,
        groupKind: 'page',
        pageNumber: payload.pageNumber,
        needsMoreRepetition: false,
        startIndex: payload.startIndex,
        endIndex: payload.endIndex,
        startAyah: payload.startAyah,
        endAyah: payload.endAyah,
        ayahCount: payload.ayahCount,
        cardCount: payload.cardCount,
        previewText: payload.previewText,
        groupNumber: (profile.completedGroupsCount[counterKey] || existingCount) + 1,
        intervalMinutes: 0,
        easeFactor: 2.3,
        repetitions: 0,
        lapses: 0,
        nextReviewAt: now,
        lastReviewedAt: now,
        isMastered: false,
        masteryPercent,
        greenSquaresCount: safeGreen,
        totalSquaresCount: safeTotal,
      };

  return {
    ...profile,
    srsGroups: {
      ...(profile.srsGroups || {}),
      [groupId]: group,
    },
  };
}

export function recordGroupMastery(
  profile: UserMemorizationProfile,
  payload: RecordGroupMasteryPayload
): { profile: UserMemorizationProfile; group: SRSGroup } {
  const now = Date.now();
  const resolvedKind = payload.groupKind ?? 'page';
  const groupId =
    payload.groupId ||
    (resolvedKind === 'page' && payload.pageNumber !== undefined
      ? `${payload.surahId}:${payload.mode}:page:${payload.pageNumber}`
      : `${payload.surahId}:${payload.mode}:${payload.startIndex}-${payload.endIndex}`);
  const existing = profile.srsGroups[groupId];
  const hasCompletedBefore = Boolean(existing && existing.repetitions > 0);
  const counterKey = getGroupCounterKey(payload.surahId, payload.mode);
  const currentCompleted = profile.completedGroupsCount[counterKey] || 0;
  const nextCompletedCount = hasCompletedBefore ? currentCompleted : currentCompleted + 1;

  const intensive = Boolean(
    payload.needsMoreRepetition ??
      (existing?.needsMoreRepetition && (!existing.isMastered || payload.hadMistakesInSession))
  );

  const nextReps = hasCompletedBefore && existing
    ? payload.hadMistakesInSession
      ? Math.max(1, existing.repetitions)
      : existing.repetitions + 1
    : 1;
  const intervalMinutes = computeNextGroupIntervalMinutes(
    hasCompletedBefore ? existing : undefined,
    payload.hadMistakesInSession,
    intensive,
    payload.groupKind ?? existing?.groupKind ?? 'page'
  );
  const nextEase = hasCompletedBefore && existing
    ? Math.min(
        2.8,
        Math.max(1.3, existing.easeFactor + (payload.hadMistakesInSession ? -0.15 : 0.1))
      )
    : intensive
      ? 2.0
      : 2.3;

  const dueAfterCompletedGroups =
    nextReps === 1
      ? nextCompletedCount + (intensive ? 1 : 2)
      : nextReps === 2
        ? nextCompletedCount + 2
        : undefined;

  const isMastered = nextReps >= SRS_MASTERY_STAGE_COUNT && !payload.hadMistakesInSession;
  const resolvedAyahCount =
    payload.ayahCount ??
    existing?.ayahCount ??
    Math.max(1, payload.endAyah - payload.startAyah + 1);
  const totalSquares = Math.max(1, payload.cardCount) * CARD_MASTERY_MAX_SQUARES;

  const group: SRSGroup = {
    id: groupId,
    surahId: payload.surahId,
    surahName: payload.surahName,
    mode: payload.mode,
    wordMushaf: payload.wordMushaf ?? existing?.wordMushaf,
    groupKind: payload.groupKind ?? existing?.groupKind ?? 'page',
    pageNumber: payload.pageNumber ?? existing?.pageNumber,
    needsMoreRepetition: isMastered ? false : intensive,
    startIndex: payload.startIndex,
    endIndex: payload.endIndex,
    startAyah: payload.startAyah,
    endAyah: payload.endAyah,
    ayahCount: resolvedAyahCount,
    cardCount: payload.cardCount,
    previewText: payload.previewText,
    groupNumber: existing?.groupNumber ?? nextCompletedCount,
    intervalMinutes,
    easeFactor: nextEase,
    repetitions: nextReps,
    lapses: (existing?.lapses ?? 0) + (hasCompletedBefore && payload.hadMistakesInSession ? 1 : 0),
    nextReviewAt: now + intervalMinutes * 60 * 1000,
    lastReviewedAt: now,
    dueAfterCompletedGroups,
    isMastered,
    masteryPercent: 100,
    greenSquaresCount: totalSquares,
    totalSquaresCount: totalSquares,
  };

  return {
    group,
    profile: {
      ...profile,
      srsGroups: {
        ...profile.srsGroups,
        [groupId]: group,
      },
      completedGroupsCount: {
        ...profile.completedGroupsCount,
        [counterKey]: nextCompletedCount,
      },
    },
  };
}

export function isGroupCurrentlyDue(
  group: SRSGroup,
  profile: UserMemorizationProfile,
  now = Date.now()
): boolean {
  // In-progress pages (not yet mastered to 100% at least once) are listed in جدول الصفحات with their live %, not flagged as overdue SRS reviews
  if (group.repetitions <= 0) return false;
  if (group.nextReviewAt <= now) return true;
  if (group.dueAfterCompletedGroups !== undefined) {
    const counterKey = getGroupCounterKey(group.surahId, group.mode);
    const completed = profile.completedGroupsCount[counterKey] || 0;
    if (completed >= group.dueAfterCompletedGroups) return true;
  }
  return false;
}

export function getDueSRSGroups(
  profile: UserMemorizationProfile,
  filterMode: 'word' | 'segment',
  includeUpcoming = false,
  surahId?: number
): SRSGroup[] {
  const now = Date.now();
  const groups = Object.values(profile.srsGroups || {}).filter((g) => {
    if (g.mode !== filterMode) return false;
    // Only show saved full pages in جدول الصفحات (exclude legacy 5-error subgroup items)
    if (g.groupKind === 'subgroup') return false;
    if (surahId !== undefined && g.surahId !== surahId) return false;
    return true;
  });

  const filtered = includeUpcoming
    ? groups
    : groups.filter((g) => isGroupCurrentlyDue(g, profile, now));

  return filtered.sort((a, b) => {
    const aDue = isGroupCurrentlyDue(a, profile, now) ? 0 : 1;
    const bDue = isGroupCurrentlyDue(b, profile, now) ? 0 : 1;
    if (aDue !== bDue) return aDue - bDue;
    const aInProgress = (a.masteryPercent ?? (a.repetitions > 0 ? 100 : 0)) < 100 ? 0 : 1;
    const bInProgress = (b.masteryPercent ?? (b.repetitions > 0 ? 100 : 0)) < 100 ? 0 : 1;
    if (aInProgress !== bInProgress) return aInProgress - bInProgress;
    if (aInProgress === 0 && bInProgress === 0) {
      return b.lastReviewedAt - a.lastReviewedAt;
    }
    return a.nextReviewAt - b.nextReviewAt;
  });
}

export function getGroupMasteryStageInfo(group: SRSGroup): {
  stage: number;
  maxStage: number;
  label: string;
  isMastered: boolean;
} {
  const pct =
    typeof group.masteryPercent === 'number'
      ? group.masteryPercent
      : group.repetitions > 0
        ? 100
        : 0;
  if (group.repetitions <= 0 || pct < 100) {
    return {
      stage: Math.min(SRS_MASTERY_STAGE_COUNT, Math.floor(pct / 20)),
      maxStage: SRS_MASTERY_STAGE_COUNT,
      label: 'قيد الحفظ',
      isMastered: false,
    };
  }
  const stage = Math.min(SRS_MASTERY_STAGE_COUNT, Math.max(1, group.repetitions));
  const isMastered = Boolean(group.isMastered || group.repetitions >= SRS_MASTERY_STAGE_COUNT);
  let label = 'تثبيت أولي';
  if (isMastered) label = 'صفحة مُتقنة';
  else if (stage === 1) label = 'تثبيت أولي';
  else if (stage === 2) label = 'تثبيت متوسط';
  else if (stage === 3) label = 'تباعد يومي';
  else if (stage === 4) label = 'قاربت الإتقان';
  return { stage, maxStage: SRS_MASTERY_STAGE_COUNT, label, isMastered };
}

export function getSurahMasteryStatus(record?: SurahProgressRecord): 'unstarted' | 'learning' | 'review' | 'mastered' {
  if (!record || (record.correctCount === 0 && record.incorrectCount === 0)) return 'unstarted';
  const total = Math.max(1, record.totalAyahs);
  const masteredRatio = record.masteredAyahs.length / total;
  if (record.weakAyahs.length > 0 && record.weakAyahs.length >= record.masteredAyahs.length * 0.4) {
    return 'review';
  }
  if (masteredRatio >= 0.85 && record.weakAyahs.length === 0) {
    return 'mastered';
  }
  return 'learning';
}
