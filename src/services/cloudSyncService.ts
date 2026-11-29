import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  AYAH_ORNAMENT_STYLES,
  APP_THEMES,
  AyahOrnamentStyle,
  ThemeId,
  UserMemorizationProfile,
} from '../types/quran';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { getTodayDateKey } from './progressService';

export interface CloudSyncPayload {
  profile: UserMemorizationProfile;
  theme: ThemeId;
  ornamentStyle: AyahOrnamentStyle;
}

export interface BackupFileEnvelope {
  version: 1;
  exportedAt: string;
  profile: UserMemorizationProfile;
  theme: ThemeId;
  ornamentStyle: AyahOrnamentStyle;
}

const VALID_THEMES = new Set<string>(APP_THEMES.map((t) => t.id));
const VALID_ORNAMENTS = new Set<string>(AYAH_ORNAMENT_STYLES.map((o) => o.id));

function clampInt(n: unknown, min: number, max: number, fallback: number): number {
  const v = typeof n === 'number' && Number.isFinite(n) ? Math.round(n) : fallback;
  return Math.max(min, Math.min(max, v));
}

function limitRecord<T>(rec: Record<string, T> | undefined, maxKeys: number): Record<string, T> {
  if (!rec || typeof rec !== 'object') return {};
  const entries = Object.entries(rec);
  if (entries.length <= maxKeys) return rec;
  return Object.fromEntries(entries.slice(0, maxKeys));
}

function sanitizeNotes(notes: Record<string, string> | undefined): Record<string, string> {
  if (!notes || typeof notes !== 'object') return {};
  const cleaned: Record<string, string> = {};
  const entries = Object.entries(notes).slice(0, 600);
  for (const [key, val] of entries) {
    if (typeof val === 'string' && val.trim().length > 0) {
      cleaned[key.slice(0, 32)] = val.trim().slice(0, 500);
    }
  }
  return cleaned;
}

/**
 * Strips undefined values recursively because Firestore rejects undefined map values.
 */
function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

export function subscribeToAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutFromCloud(): Promise<void> {
  await firebaseSignOut(auth);
}

/**
 * Merges local and cloud memorization profiles intelligently so progress from phone & desktop
 * never overwrites or loses mastered cards, SRS items, or personal notes.
 */
export function mergeProfilesSmart(
  local: UserMemorizationProfile,
  remote: Partial<UserMemorizationProfile>
): UserMemorizationProfile {
  const todayKey = getTodayDateKey();
  const localToday = local.today?.dateKey === todayKey ? local.today : { dateKey: todayKey, reviewedCount: 0, correctCount: 0, incorrectCount: 0 };
  const remoteToday = remote.today?.dateKey === todayKey ? remote.today : { dateKey: todayKey, reviewedCount: 0, correctCount: 0, incorrectCount: 0 };

  // Merge SRS queue by keeping whichever item was reviewed more recently
  const mergedSrsQueue = { ...(remote.srsQueue || {}), ...(local.srsQueue || {}) };
  for (const [id, rItem] of Object.entries(remote.srsQueue || {})) {
    const lItem = local.srsQueue?.[id];
    if (!lItem || (rItem.lastReviewedAt || 0) > (lItem.lastReviewedAt || 0)) {
      mergedSrsQueue[id] = rItem;
    }
  }

  // Merge SRS groups by most recent review
  const mergedSrsGroups = { ...(remote.srsGroups || {}), ...(local.srsGroups || {}) };
  for (const [id, rGrp] of Object.entries(remote.srsGroups || {})) {
    const lGrp = local.srsGroups?.[id];
    if (!lGrp || (rGrp.lastReviewedAt || 0) > (lGrp.lastReviewedAt || 0)) {
      mergedSrsGroups[id] = rGrp;
    }
  }

  // Merge completedGroupsCount by max per key
  const mergedCompleted: Record<string, number> = { ...(remote.completedGroupsCount || {}) };
  for (const [k, v] of Object.entries(local.completedGroupsCount || {})) {
    mergedCompleted[k] = Math.max(v || 0, mergedCompleted[k] || 0);
  }

  // Merge SurahProgress by union of masteredAyahs and max counts
  const mergedSurahProgress: UserMemorizationProfile['surahProgress'] = {
    ...(remote.surahProgress || {}),
  };
  for (const [k, lRec] of Object.entries(local.surahProgress || {})) {
    const surahId = Number(k);
    const rRec = mergedSurahProgress[surahId];
    if (!rRec) {
      mergedSurahProgress[surahId] = lRec;
    } else {
      const masteredSet = new Set<number>([...(rRec.masteredAyahs || []), ...(lRec.masteredAyahs || [])]);
      const weakSet = new Set<number>(
        [...(rRec.weakAyahs || []), ...(lRec.weakAyahs || [])].filter((a) => !masteredSet.has(a))
      );
      mergedSurahProgress[surahId] = {
        surahId,
        totalAyahs: Math.max(rRec.totalAyahs || 0, lRec.totalAyahs || 0),
        correctCount: Math.max(rRec.correctCount || 0, lRec.correctCount || 0),
        incorrectCount: Math.max(rRec.incorrectCount || 0, lRec.incorrectCount || 0),
        masteredAyahs: Array.from(masteredSet).sort((a, b) => a - b),
        weakAyahs: Array.from(weakSet).sort((a, b) => a - b),
        lastPracticedAt: Math.max(rRec.lastPracticedAt || 0, lRec.lastPracticedAt || 0),
      };
    }
  }

  const mergedNotes: Record<string, string> = {
    ...(remote.ayahNotes || {}),
    ...(local.ayahNotes || {}),
  };

  const lastActiveDate =
    [local.lastActiveDate || '', remote.lastActiveDate || ''].sort().pop() || null;

  return {
    dailyGoal: clampInt(local.dailyGoal || remote.dailyGoal, 1, 500, 30),
    streakDays: Math.max(local.streakDays || 0, remote.streakDays || 0),
    lastActiveDate,
    today: {
      dateKey: todayKey,
      reviewedCount: Math.max(localToday.reviewedCount, remoteToday.reviewedCount),
      correctCount: Math.max(localToday.correctCount, remoteToday.correctCount),
      incorrectCount: Math.max(localToday.incorrectCount, remoteToday.incorrectCount),
    },
    srsQueue: limitRecord(mergedSrsQueue, 400),
    srsGroups: limitRecord(mergedSrsGroups, 250),
    completedGroupsCount: limitRecord(mergedCompleted, 300),
    surahProgress: limitRecord(mergedSurahProgress, 114),
    totalMasteredCards: Math.max(local.totalMasteredCards || 0, remote.totalMasteredCards || 0),
    ayahNotes: sanitizeNotes(mergedNotes),
    cardMasteryScores: local.cardMasteryScores || {},
    customAyahSplits: local.customAyahSplits || {},
    customAyahAudioSplits: local.customAyahAudioSplits || {},
    customAyahWordTimings: local.customAyahWordTimings || {},
  };
}

/**
 * Loads the authenticated user's cloud sync document from Firestore `/users/{uid}`.
 */
export async function loadProfileFromCloud(uid: string): Promise<CloudSyncPayload | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();

    const safeTheme: ThemeId =
      typeof data.theme === 'string' && VALID_THEMES.has(data.theme)
        ? (data.theme as ThemeId)
        : 'olive';
    const safeOrnament: AyahOrnamentStyle =
      typeof data.ornamentStyle === 'string' && VALID_ORNAMENTS.has(data.ornamentStyle)
        ? (data.ornamentStyle as AyahOrnamentStyle)
        : 'madinah';

    const profile: UserMemorizationProfile = {
      dailyGoal: clampInt(data.dailyGoal, 1, 500, 30),
      streakDays: clampInt(data.streakDays, 0, 10000, 0),
      lastActiveDate: typeof data.lastActiveDate === 'string' && data.lastActiveDate ? data.lastActiveDate : null,
      today:
        data.today && typeof data.today === 'object'
          ? {
              dateKey: String(data.today.dateKey || getTodayDateKey()),
              reviewedCount: clampInt(data.today.reviewedCount, 0, 100000, 0),
              correctCount: clampInt(data.today.correctCount, 0, 100000, 0),
              incorrectCount: clampInt(data.today.incorrectCount, 0, 100000, 0),
            }
          : { dateKey: getTodayDateKey(), reviewedCount: 0, correctCount: 0, incorrectCount: 0 },
      srsQueue: (data.srsQueue as UserMemorizationProfile['srsQueue']) || {},
      srsGroups: (data.srsGroups as UserMemorizationProfile['srsGroups']) || {},
      completedGroupsCount: (data.completedGroupsCount as Record<string, number>) || {},
      surahProgress: (data.surahProgress as UserMemorizationProfile['surahProgress']) || {},
      totalMasteredCards: clampInt(data.totalMasteredCards, 0, 1000000, 0),
      ayahNotes: sanitizeNotes(data.ayahNotes as Record<string, string> | undefined),
    };

    return {
      profile,
      theme: safeTheme,
      ornamentStyle: safeOrnament,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Saves the user's memorization profile & notes to Firestore `/users/{uid}`
 * strictly adhering to firebase-blueprint.json & firestore.rules constraints.
 */
export async function saveProfileToCloud(
  user: User,
  payload: CloudSyncPayload
): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);

  const safeTheme = VALID_THEMES.has(payload.theme) ? payload.theme : 'olive';
  const safeOrnament = VALID_ORNAMENTS.has(payload.ornamentStyle) ? payload.ornamentStyle : 'madinah';

  const baseFields = stripUndefinedDeep({
    displayName: (user.displayName || 'حافظ القرآن').slice(0, 120),
    dailyGoal: clampInt(payload.profile.dailyGoal, 1, 500, 30),
    streakDays: clampInt(payload.profile.streakDays, 0, 10000, 0),
    lastActiveDate: (payload.profile.lastActiveDate || '').slice(0, 20),
    totalMasteredCards: clampInt(payload.profile.totalMasteredCards, 0, 1000000, 0),
    theme: safeTheme,
    ornamentStyle: safeOrnament,
    today: {
      dateKey: (payload.profile.today?.dateKey || getTodayDateKey()).slice(0, 20),
      reviewedCount: clampInt(payload.profile.today?.reviewedCount, 0, 100000, 0),
      correctCount: clampInt(payload.profile.today?.correctCount, 0, 100000, 0),
      incorrectCount: clampInt(payload.profile.today?.incorrectCount, 0, 100000, 0),
    },
    srsQueue: limitRecord(payload.profile.srsQueue, 400),
    srsGroups: limitRecord(payload.profile.srsGroups, 250),
    completedGroupsCount: limitRecord(payload.profile.completedGroupsCount, 300),
    surahProgress: limitRecord(payload.profile.surahProgress, 114),
    ayahNotes: sanitizeNotes(payload.profile.ayahNotes),
    updatedAt: serverTimestamp(),
  });

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, baseFields);
    } else {
      await setDoc(ref, {
        ownerId: user.uid,
        ...baseFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Exports a portable JSON backup file to the user's device.
 */
export function exportBackupFile(payload: CloudSyncPayload): void {
  const envelope: BackupFileEnvelope = {
    version: 1,
    exportedAt: new Date().toISOString(),
    profile: payload.profile,
    theme: payload.theme,
    ornamentStyle: payload.ornamentStyle,
  };
  const blob = new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const datePart = getTodayDateKey();
  a.href = url;
  a.download = `quran-hifz-backup-${datePart}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Parses and validates an imported JSON backup file.
 */
export function parseBackupFile(rawText: string): CloudSyncPayload | null {
  try {
    const parsed = JSON.parse(rawText) as Partial<BackupFileEnvelope>;
    if (!parsed || typeof parsed !== 'object' || !parsed.profile || typeof parsed.profile !== 'object') {
      return null;
    }
    const safeTheme: ThemeId =
      typeof parsed.theme === 'string' && VALID_THEMES.has(parsed.theme)
        ? (parsed.theme as ThemeId)
        : 'olive';
    const safeOrnament: AyahOrnamentStyle =
      typeof parsed.ornamentStyle === 'string' && VALID_ORNAMENTS.has(parsed.ornamentStyle)
        ? (parsed.ornamentStyle as AyahOrnamentStyle)
        : 'madinah';

    return {
      profile: {
        dailyGoal: clampInt(parsed.profile.dailyGoal, 1, 500, 30),
        streakDays: clampInt(parsed.profile.streakDays, 0, 10000, 0),
        lastActiveDate: parsed.profile.lastActiveDate || null,
        today: parsed.profile.today || {
          dateKey: getTodayDateKey(),
          reviewedCount: 0,
          correctCount: 0,
          incorrectCount: 0,
        },
        srsQueue: parsed.profile.srsQueue || {},
        srsGroups: parsed.profile.srsGroups || {},
        completedGroupsCount: parsed.profile.completedGroupsCount || {},
        surahProgress: parsed.profile.surahProgress || {},
        totalMasteredCards: clampInt(parsed.profile.totalMasteredCards, 0, 1000000, 0),
        ayahNotes: sanitizeNotes(parsed.profile.ayahNotes),
      },
      theme: safeTheme,
      ornamentStyle: safeOrnament,
    };
  } catch {
    return null;
  }
}
