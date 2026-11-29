import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Play,
  Pause,
  Repeat,
  FastForward,
  Palette,
  Eye,
  EyeOff,
  BookOpen,
  X,
  Users,
  Download,
  Check,
  Volume2,
  RotateCcw,
  Search,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  GitCompareArrows,
  Link2,
  Map,
  Cloud,
  Upload,
  LogOut,
  StickyNote,
  BookMarked,
  RefreshCw,
  Layers,
  Plus,
  Share2,
  Scissors,
  Highlighter,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import Card from './components/Card';
import DraggableCard, {
  TopPullCard,
  HorizontalVerseCard,
  SwipeReleaseState,
} from './components/DraggableCard';
import SRSDrillView from './components/SRSDrillView';
import MasteryHeatmapModal from './components/MasteryHeatmapModal';
import MutashabihatModal from './components/MutashabihatModal';
import AyahLinkingModal from './components/AyahLinkingModal';
import AyahShareImageModal from './components/AyahShareImageModal';
import {
  SegmentSplitterModal,
  SegmentSplitSavePayload,
  SegmentEditorTab,
} from './components/SegmentSplitterModal';
import { AyahEndOrnament, getOrnamentPalette } from './components/ArabesqueOrnament';
import {
  Surah,
  Ayah,
  Segment,
  Word,
  ApiSurahInfo,
  ApiJuzInfo,
  ApiHizbQuarterInfo,
  fetchSurahsList,
  fetchJuzsList,
  fetchHizbQuartersList,
  fetchSurahDetails,
  buildAyahSegments,
} from './services/quranApi';
import {
  ThemeId,
  APP_THEMES,
  RepeatTarget,
  WordMushafId,
  AyahOrnamentStyle,
  AYAH_ORNAMENT_STYLES,
  ModeSettings,
  HistoryEntry,
  SRSItem,
  SRSGroup,
  ToastMessage,
  READERS,
  WORD_MUSHAFS,
} from './types/quran';
import {
  AcousticPauseBoundary,
  analyzeAyahAcousticPauses,
  getAcousticCacheKey,
  getCachedAcousticPauses,
  getCachedSpeechBounds,
  rescaleWordsToSpeechSpan,
  shouldRescaleWordTimings,
} from './services/audioSilenceAnalyzer';
import {
  MirNeighborContext,
  MirRecitationChunk,
  ensureMirVerseBlobUrl,
  getCachedMirBlobUrl,
  getCachedMirChunks,
  getCachedMirVerseBundle,
  getMirMohammadiVerseUrl,
  getMirVerseKey,
  loadMirMohammadiVerse,
  setProtectedMirBlobUrl,
} from './services/mirMohammadiWbw';
import {
  ElGamalSurahChunksMap,
  fitElGamalChunksToWordCount,
  getCachedElGamalSurahChunks,
  isHishamAlGamalAvailableForAyah,
  isHishamAlGamalAvailableForSurah,
  loadElGamalSurahConfig,
} from './services/hishamAlGamalWbw';
import {
  AudioMasteringProfile,
  createBoostedAudioElement,
  ensureAudioBoosterActive,
  resolveAudioProfileForUrl,
  cancelPendingFadePause,
  muteAudioEnvelopeForSeek,
  rampAudioEnvelopeIn,
  fadeOutAndPauseAudio,
  resumeAudioContextIfNeeded,
} from './services/audioBooster';
import {
  unlockBackgroundAudio,
  setBackgroundSessionActive,
  setWakeLockActive,
  updateMediaSessionMetadata,
  updateMediaSessionPlaybackState,
  updateMediaSessionPositionState,
  registerMediaSessionHandlers,
} from './services/backgroundAudioService';
import {
  loadMemorizationProfile,
  saveMemorizationProfile,
  recordMemorizationReview,
  recordGroupMastery,
  getDueSRSItems,
  getDueSRSGroups,
  getGroupMasteryStageInfo,
  getAyahNoteKey,
  saveAyahNoteInProfile,
  getCustomSplitKey,
  saveCustomAyahSplitsInProfile,
  getCustomAudioSplitKey,
  saveCustomAyahAudioSplitsInProfile,
  getCustomWordTimingsKey,
  saveCustomAyahWordTimingsInProfile,
  getCustomWordModeSplitKey,
  saveCustomWordModeSplitsInProfile,
  getCustomWordModeAudioSplitKey,
  saveCustomWordModeAudioSplitsInProfile,
  updateDailyGoalInProfile,
  CARD_MASTERY_MAX_SQUARES,
  getCardMasteryScore,
  setCardMasteryScore,
  upsertActiveMasteryPage,
} from './services/progressService';
import { getMutashabihatForAyah } from './services/mutashabihatService';
import {
  fetchAyahWordMeanings,
  GharibWordEntry,
} from './services/gharibWordsService';
import {
  exportBackupFile,
  loadProfileFromCloud,
  mergeProfilesSmart,
  parseBackupFile,
  saveProfileToCloud,
  signInWithGoogle,
  signOutFromCloud,
  subscribeToAuth,
} from './services/cloudSyncService';
import { formatRelativeInterval, toArabicDigits } from './utils/arabicNormalize';

type CoreMode = 'word' | 'segment' | 'verse';

interface CompletedPageSummary {
  pageNumber: number;
  ayahCount: number;
  cardCount: number;
  nextPageNumber: number | null;
  nextPageStartIndex: number | null;
  nextPageEndIndex: number | null;
}

interface MasteryLoopState {
  phase: 'page_auto_listen' | 'page_practice' | 'page_completed' | 'srs_page_review';
  activePageNumber: number | null;
  pageStartIndex: number;
  pageEndIndex: number | null;
  isListenPaused: boolean;
  passMistakeIndices: number[];
  passTotalMistakesSoFar: number;
  reviewingGroupId: string | null;
  returnAfterReviewIndex: number | null;
  returnAfterReviewPageNumber: number | null;
  completedPageSummary: CompletedPageSummary | null;
}

const createFreshMasteryLoop = (
  startIndex: number,
  pageNumber: number | null = null,
  pageEndIndex: number | null = null
): MasteryLoopState => ({
  phase: 'page_practice',
  activePageNumber: pageNumber,
  pageStartIndex: Math.max(0, startIndex),
  pageEndIndex,
  isListenPaused: false,
  passMistakeIndices: [],
  passTotalMistakesSoFar: 0,
  reviewingGroupId: null,
  returnAfterReviewIndex: null,
  returnAfterReviewPageNumber: null,
  completedPageSummary: null,
});

const findPageStartIndex = (cards: FlattenedCardItem[], pageNumber: number): number => {
  const idx = cards.findIndex((c) => c.pageNumber === pageNumber);
  return idx >= 0 ? idx : 0;
};

const findPageEndIndex = (cards: FlattenedCardItem[], pageNumber: number): number => {
  for (let i = cards.length - 1; i >= 0; i--) {
    if (cards[i].pageNumber === pageNumber) return i;
  }
  return Math.max(0, cards.length - 1);
};

const countUniqueAyahsInRange = (
  cards: FlattenedCardItem[],
  startIdx: number,
  endIdx: number
): number => {
  const set = new Set<number>();
  const safeStart = Math.max(0, startIdx);
  const safeEnd = Math.min(cards.length - 1, endIdx);
  for (let i = safeStart; i <= safeEnd; i++) {
    if (cards[i]) set.add(cards[i].ayahNumber);
  }
  return Math.max(1, set.size);
};

interface FlattenedCardItem {
  id: string;
  text: string;
  textTajweed?: string;
  audioUrl?: string;
  startTime?: number;
  endTime?: number;
  fallbackAudioUrl?: string;
  fallbackStartTime?: number;
  fallbackEndTime?: number;
  wordAudioSequence?: string[];
  wordIndexInAyah?: number;
  mirStartTime?: number;
  mirEndTime?: number;
  mirSourceAyahNumber?: number;
  isMirPending?: boolean;
  isSegmentPending?: boolean;
  ayahNumber: number;
  pageNumber: number;
  surahName: string;
  isLastOfSegment: boolean;
  isLastOfAyah: boolean;
  segmentText?: string;
  segmentTextTajweed?: string;
  segmentAudioUrl?: string;
  segmentStartTime?: number;
  segmentEndTime?: number;
  segmentWords?: Word[];
  segmentPositionLabel?: string;
}

interface FlyingRewindCard {
  key: string;
  item: FlattenedCardItem;
  startY: number;
  dropY: number;
  zIndex: number;
  durationMs?: number;
}

interface FlyingForwardCard {
  key: string;
  item: FlattenedCardItem;
  cardIndex: number;
  startTop: number;
  travelY: number;
  height: number;
  isRevealed: boolean;
  durationMs: number;
  initialX?: number;
  initialY?: number;
  initialRotate?: number;
  swipeDirection?: 'up' | 'down' | 'left' | 'right';
}

interface FlyingVerseCard {
  key: string;
  item: FlattenedCardItem;
  direction: 'next' | 'prev';
  initialX: number;
  initialY: number;
  initialRotate: number;
  exitX: number;
  durationMs: number;
}

interface FlyingUpwardPullCard {
  key: string;
  item: FlattenedCardItem;
  startTop: number;
  travelY: number;
  height: number;
  durationMs: number;
  zIndex: number;
  fadeOutAtTop?: boolean;
}

interface PendingSrsLaunch {
  dueGroup: SRSGroup;
  safeStart: number;
  safeEnd: number;
  resumeIdx: number;
  resumePageNumber: number | null;
  toastMessage: string;
  toastTone: ToastMessage['tone'];
  expectedCardIndex: number;
}

interface PendingMasteryRewind {
  targetIndex: number;
  pageEndIndex?: number;
  slowPageRewind?: boolean;
  expectedCardIndex: number;
  toastMessage: string;
  toastTone: ToastMessage['tone'];
  onComplete?: () => void;
}

interface CumulativeLoopState {
  active: boolean;
  isPaused: boolean;
  rootAnchorAyah: number; // First Ayah of Group 1 (fixed across added groups for cross-group linking)
  anchorAyah: number; // First Ayah of the current group
  frontierAyah: number; // Current highest Ayah reached in the current group
  groupEndAyah: number; // Last Ayah of the current group (0 when blockSize === 0 / open)
  groupCount: number; // Number of accumulated groups (1, 2, 3, ...)
  phase: 'learn_new' | 'link_pass' | 'group_link_pass';
  blockSize: number; // 3, 5, 7, or 0 = open/whole surah
}

const CUMULATIVE_BLOCK_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 3, label: '٣ آيات' },
  { value: 5, label: '٥ آيات' },
  { value: 7, label: '٧ آيات' },
  { value: 0, label: 'مفتوح' },
];

const VALID_READER_IDS: ReadonlyArray<number> = READERS.map((r) => r.id);
const sanitizeReaderId = (id?: number): number =>
  id && VALID_READER_IDS.includes(id) ? id : 6;

const sanitizeWordMushaf = (id?: string): WordMushafId =>
  id === 'qurancdn_wbw'
    ? 'qurancdn_wbw'
    : id === 'hisham_al_gamal'
      ? 'hisham_al_gamal'
      : 'mir_mohammadi';

const DEFAULT_MODE_SETTINGS: Record<CoreMode, ModeSettings> = {
  word: {
    playbackRate: 1.0,
    blurLevel: 5,
    readerId: 6,
    wordMushaf: 'mir_mohammadi',
    isTajweedEnabled: false,
    isLooping: false,
    isContinuousPlay: false,
    showContextText: true,
    fontSizeScale: 1.0,
    repeatTarget: 1,
    autoSmartReview: true,
  },
  segment: {
    playbackRate: 1.0,
    blurLevel: 5,
    readerId: 6,
    isTajweedEnabled: false,
    isLooping: false,
    isContinuousPlay: false,
    showContextText: true,
    fontSizeScale: 1.0,
    repeatTarget: 1,
    autoSmartReview: true,
  },
  verse: {
    playbackRate: 1.0,
    blurLevel: 0,
    readerId: 6,
    isTajweedEnabled: false,
    isLooping: false,
    isContinuousPlay: false,
    showContextText: true,
    fontSizeScale: 1.0,
    repeatTarget: 1,
    autoSmartReview: false,
  },
};

const REPEAT_CYCLE: RepeatTarget[] = [1, 3, 5, 7, 0];

const getSavedAppState = () => {
  try {
    const raw =
      localStorage.getItem('quran_app_state') ||
      localStorage.getItem('quran_app_state_v2');
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

export default function App() {
  const saved = useMemo(() => getSavedAppState(), []);

  // Core navigation & mode state
  const [mode, setMode] = useState<CoreMode>(() =>
    saved?.mode === 'verse' ? 'verse' : saved?.mode === 'segment' ? 'segment' : 'word'
  );
  const [theme, setTheme] = useState<ThemeId>(() => {
    const t = saved?.theme;
    return APP_THEMES.some((opt) => opt.id === t) ? (t as ThemeId) : 'olive';
  });
  const [ornamentStyle, setOrnamentStyle] = useState<AyahOrnamentStyle>(() => {
    const raw = saved?.ornamentStyle;
    return AYAH_ORNAMENT_STYLES.some((s) => s.id === raw) ? raw : 'madinah';
  });
  const [showEndOfAyahOrnament, setShowEndOfAyahOrnament] = useState<boolean>(() =>
    typeof saved?.showEndOfAyahOrnament === 'boolean' ? saved.showEndOfAyahOrnament : true
  );
  const [selectedSurahId, setSelectedSurahId] = useState<number>(
    () => (typeof saved?.selectedSurahId === 'number' && saved.selectedSurahId >= 1 && saved.selectedSurahId <= 114 ? saved.selectedSurahId : 1)
  );
  const [currentIndex, setCurrentIndex] = useState<number>(
    () => (typeof saved?.currentIndex === 'number' && saved.currentIndex >= 0 ? saved.currentIndex : 0)
  );
  const [history, setHistory] = useState<HistoryEntry[]>(() =>
    Array.isArray(saved?.history) ? saved.history : []
  );

  // Per-mode settings (autoSmartReview synced across both Word and Segment modes)
  const [modeSettings, setModeSettings] = useState<Record<CoreMode, ModeSettings>>(() => {
    const savedWordAuto = saved?.modeSettings?.word?.autoSmartReview;
    const savedSegAuto = saved?.modeSettings?.segment?.autoSmartReview;
    const sharedAutoSmartReview =
      savedWordAuto === false && savedSegAuto === false ? false : true;

    const mergeSettings = (m: CoreMode): ModeSettings => {
      const s = saved?.modeSettings?.[m] || {};
      const repeatTarget: RepeatTarget =
        s.repeatTarget === 1 || s.repeatTarget === 3 || s.repeatTarget === 5 || s.repeatTarget === 7 || s.repeatTarget === 0
          ? s.repeatTarget
          : s.isLooping
            ? 0
            : 1;
      return {
        ...DEFAULT_MODE_SETTINGS[m],
        ...s,
        autoSmartReview: m === 'verse' ? false : sharedAutoSmartReview,
        readerId: sanitizeReaderId(s.readerId),
        ...(m === 'word' ? { wordMushaf: sanitizeWordMushaf(s.wordMushaf) } : {}),
        repeatTarget,
        isLooping: repeatTarget === 0,
        fontSizeScale:
          typeof s.fontSizeScale === 'number' && s.fontSizeScale >= 0.8 && s.fontSizeScale <= 1.4
            ? s.fontSizeScale
            : 1.0,
      };
    };
    return {
      word: mergeSettings('word'),
      segment: mergeSettings('segment'),
      verse: mergeSettings('verse'),
    };
  });

  const activeSettings = modeSettings[mode] ?? DEFAULT_MODE_SETTINGS[mode] ?? DEFAULT_MODE_SETTINGS.word;
  const wordMushaf: WordMushafId = sanitizeWordMushaf(modeSettings.word.wordMushaf);
  const {
    playbackRate,
    blurLevel,
    readerId,
    isTajweedEnabled,
    isContinuousPlay,
    showContextText,
    fontSizeScale,
    repeatTarget,
    autoSmartReview: rawAutoSmartReview = true,
  } = activeSettings;
  const autoSmartReview = mode === 'verse' ? false : rawAutoSmartReview;

  const updateCurrentSetting = useCallback(
    <K extends keyof ModeSettings>(key: K, value: ModeSettings[K]) => {
      setModeSettings((prev) => ({
        ...prev,
        [mode]: {
          ...prev[mode],
          [key]: value,
          ...(key === 'repeatTarget' ? { isLooping: value === 0 } : {}),
        },
      }));
    },
    [mode]
  );

  // Quran data state
  const [surahsList, setSurahsList] = useState<ApiSurahInfo[]>([]);
  const [juzsList, setJuzsList] = useState<ApiJuzInfo[]>([]);
  const [hizbQuartersList, setHizbQuartersList] = useState<ApiHizbQuarterInfo[]>([]);
  const [currentSurah, setCurrentSurah] = useState<Surah | null>(null);
  const [acousticPausesMap, setAcousticPausesMap] = useState<
    Record<string, AcousticPauseBoundary[]>
  >({});
  const [acousticFailedKeys, setAcousticFailedKeys] = useState<Record<string, true>>({});
  const [mirChunksMap, setMirChunksMap] = useState<Record<string, MirRecitationChunk[]>>({});
  const [mirFailedKeys, setMirFailedKeys] = useState<Record<string, true>>({});
  const [elGamalSurahChunks, setElGamalSurahChunks] = useState<ElGamalSurahChunksMap | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Modals & UI interaction state
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isReaderModalOpen, setIsReaderModalOpen] = useState(false);
  const [isOrnamentModalOpen, setIsOrnamentModalOpen] = useState(false);
  const [isSRSOpen, setIsSRSOpen] = useState(false);
  const [isHeatmapOpen, setIsHeatmapOpen] = useState(false);
  const [isAyahLinkingOpen, setIsAyahLinkingOpen] = useState(false);
  const [mutashabihatAyah, setMutashabihatAyah] = useState<Ayah | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [isCloudSyncing, setIsCloudSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const cloudSyncTimerRef = useRef<number | null>(null);
  const hasHydratedCloudRef = useRef(false);
  const [surahSearch, setSurahSearch] = useState('');
  const [readerSearch, setReaderSearch] = useState('');
  const [isDownloadingAudio, setIsDownloadingAudio] = useState(false);
  const [selectedAyahDetails, setSelectedAyahDetails] = useState<Ayah | null>(null);
  const [isAyahShareModalOpen, setIsAyahShareModalOpen] = useState(false);
  const [editingSplitsAyahNumber, setEditingSplitsAyahNumber] = useState<number | null>(null);
  const [editingSplitsInitialTab, setEditingSplitsInitialTab] = useState<SegmentEditorTab>('text');
  const [editingSplitsMode, setEditingSplitsMode] = useState<CoreMode>('segment');
  const pendingSegmentSplitAyahRef = useRef<number | null>(null);
  const pendingManualPlayAfterPrepareRef = useRef<boolean>(false);
  const [ayahWordMeanings, setAyahWordMeanings] = useState<GharibWordEntry[]>([]);
  const [ayahWordMeaningsSource, setAyahWordMeaningsSource] = useState<string>('');
  const [isLoadingWordMeanings, setIsLoadingWordMeanings] = useState(false);
  const [isModalAyahPlaying, setIsModalAyahPlaying] = useState(false);
  const [isTopCardFlipped, setIsTopCardFlipped] = useState(false);
  const [isPeeking, setIsPeeking] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // End-of-Ayah pull-down cascading rewind, bottom-card drag-up layering & upward glide overlays
  const [flyingRewindCards, setFlyingRewindCards] = useState<FlyingRewindCard[]>([]);
  const [flyingForwardCard, setFlyingForwardCard] = useState<FlyingForwardCard | null>(null);
  const [flyingVerseCard, setFlyingVerseCard] = useState<FlyingVerseCard | null>(null);
  const [versePeekDirection, setVersePeekDirection] = useState<'next' | 'prev'>('next');
  const [flyingUpwardCards, setFlyingUpwardCards] = useState<FlyingUpwardPullCard[]>([]);
  const [isCascadingRewind, setIsCascadingRewind] = useState(false);
  const mainColumnRef = useRef<HTMLElement | null>(null);
  const cardStackRef = useRef<HTMLDivElement | null>(null);
  const topSlotRef = useRef<HTMLDivElement | null>(null);
  const bottomSlotRef = useRef<HTMLDivElement | null>(null);
  const bottomPreviewRef = useRef<HTMLDivElement | null>(null);
  const versePreviewRef = useRef<HTMLDivElement | null>(null);
  const verseFlyTimerRef = useRef<number | null>(null);
  const isDraggingTopRef = useRef(false);
  const isDraggingBottomRef = useRef(false);
  const rewindTimersRef = useRef<number[]>([]);

  // Zero-re-render DOM elevation while dragging so grabbing a card NEVER triggers a React tree render
  const syncDragLayeringDOM = useCallback(() => {
    const anyDrag = isDraggingTopRef.current || isDraggingBottomRef.current;
    if (mainColumnRef.current) {
      mainColumnRef.current.style.zIndex = anyDrag ? '35' : '';
    }
    if (topSlotRef.current) {
      topSlotRef.current.style.zIndex = isDraggingTopRef.current ? '40' : '';
    }
    if (bottomSlotRef.current) {
      bottomSlotRef.current.style.zIndex = isDraggingBottomRef.current ? '40' : '';
    }
    if (bottomPreviewRef.current) {
      bottomPreviewRef.current.style.transform = isDraggingBottomRef.current
        ? 'translateY(3px) scale(0.985)'
        : 'translateY(7px) scale(0.965)';
    }
  }, []);

  const handleTopDragStateChange = useCallback(
    (dragging: boolean) => {
      if (isDraggingTopRef.current === dragging) return;
      isDraggingTopRef.current = dragging;
      syncDragLayeringDOM();
    },
    [syncDragLayeringDOM]
  );

  const handleBottomDragStateChange = useCallback(
    (dragging: boolean) => {
      if (isDraggingBottomRef.current === dragging) return;
      isDraggingBottomRef.current = dragging;
      syncDragLayeringDOM();
    },
    [syncDragLayeringDOM]
  );
  const forwardGlideTimersRef = useRef<number[]>([]);
  const continuousAdvanceDelayRef = useRef<number | null>(null);
  const cumulativeDelayTimerRef = useRef<number | null>(null);
  const isForwardGlidingRef = useRef(false);
  const skipTopEntryAnimIdRef = useRef<string | null>(null);

  // Cumulative Sequential Linking (التكرار التراكمي: 1 -> 2 -> 1+2 -> 3 -> 1+2+3 + ربط المجموعات)
  const [cumulativeBlockSize, setCumulativeBlockSize] = useState<number>(5);
  const [cumulativeLoop, setCumulativeLoop] = useState<CumulativeLoopState>({
    active: false,
    isPaused: false,
    rootAnchorAyah: 1,
    anchorAyah: 1,
    frontierAyah: 1,
    groupEndAyah: 5,
    groupCount: 1,
    phase: 'learn_new',
    blockSize: 5,
  });
  const cumulativeLoopRef = useRef<CumulativeLoopState>(cumulativeLoop);
  cumulativeLoopRef.current = cumulativeLoop;
  const advanceCumulativeRef = useRef<(finishedCardIndex: number) => void>(() => {});
  const pendingCumulativeResumeRef = useRef<boolean>(false);

  // Audio playback & karaoke state
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeWordIndex, setActiveWordIndex] = useState(-1);
  const [audioProgress, setAudioProgress] = useState(0);
  const [currentRepeatNum, setCurrentRepeatNum] = useState(1);
  const lastActiveWordIndexRef = useRef(-1);
  const lastAudioProgressRef = useRef(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const modalAudioRef = useRef<HTMLAudioElement | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const segmentEndTimerRef = useRef<number | null>(null);
  const loadWatchdogTimerRef = useRef<number | null>(null);
  const seekSettleTimerRef = useRef<number | null>(null);
  const stallWatchdogIntervalRef = useRef<number | null>(null);
  const playRetryTimerRef = useRef<number | null>(null);
  const resumePlaybackRafRef = useRef<(() => void) | null>(null);
  const pendingJumpAyahRef = useRef<number | null>(null);
  const pendingJumpPageRef = useRef<number | null>(null);
  const pendingGroupReviewRef = useRef<SRSGroup | null>(null);
  const pendingSrsLaunchRef = useRef<PendingSrsLaunch | null>(null);
  const pendingSrsFallbackTimerRef = useRef<number | null>(null);
  const launchPendingSrsGroupRef = useRef<(pending: PendingSrsLaunch) => void>(() => {});
  const pendingMasteryRewindRef = useRef<PendingMasteryRewind | null>(null);
  const pendingMasteryRewindFallbackTimerRef = useRef<number | null>(null);
  const launchPendingMasteryRewindRef = useRef<(pending: PendingMasteryRewind) => void>(() => {});
  const pageAutoListenTimerRef = useRef<number | null>(null);
  const advancePageAutoListenRef = useRef<(finishedCardIndex: number) => void>(() => {});
  const startPageAutoListenRef = useRef<(targetPageNumber?: number) => void>(() => {});
  const pendingAutoListenAfterLoadRef = useRef<boolean>(false);
  const toastTimerRef = useRef<number | null>(null);
  const masteryTransitionTimerRef = useRef<number | null>(null);
  const isMasteryTransitioningRef = useRef(false);

  // Playback metadata ref for clean callbacks without stale closures
  const playbackSessionRef = useRef<{
    url: string;
    startTime: number;
    endTime: number;
    words?: Word[];
    repeatCount: number;
    cardIndex: number;
    seekReady: boolean;
    fallback?: { url: string; startTime: number; endTime: number };
    usedFallback?: boolean;
    recoveryAttempts?: number;
    sequenceUrls?: string[];
    sequenceIndex?: number;
  } | null>(null);

  // Spaced-repetition memorization profile (strictly separated per mode: 'word' vs 'segment')
  const [profile, setProfile] = useState(() => loadMemorizationProfile());
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const [srsClockTick, setSrsClockTick] = useState(0);

  // Page-by-Page 100% Automatic Mastery + Spaced Repetition state
  const [masteryLoop, setMasteryLoop] = useState<MasteryLoopState>(() =>
    createFreshMasteryLoop(
      typeof saved?.currentIndex === 'number' && saved.currentIndex >= 0 ? saved.currentIndex : 0
    )
  );
  const masteryLoopRef = useRef<MasteryLoopState>(masteryLoop);
  masteryLoopRef.current = masteryLoop;

  // Periodic 30s tick so short spaced-repetition intervals update live
  useEffect(() => {
    const id = window.setInterval(() => setSrsClockTick((t) => t + 1), 30000);
    return () => window.clearInterval(id);
  }, []);

  // Strictly mode-separated SRS items & mastered Pages Schedules ('word' vs 'segment')
  const srsMode: 'word' | 'segment' = mode === 'word' ? 'word' : 'segment';
  const nowDueSrsItems = useMemo(
    () => getDueSRSItems(profile, false, srsMode),
    [profile, srsMode, srsClockTick]
  );
  const allSrsItems = useMemo(
    () => getDueSRSItems(profile, true, srsMode),
    [profile, srsMode, srsClockTick]
  );
  const dueSrsGroups = useMemo(
    () => getDueSRSGroups(profile, srsMode, false),
    [profile, srsMode, srsClockTick]
  );
  const allSrsGroups = useMemo(
    () => getDueSRSGroups(profile, srsMode, true),
    [profile, srsMode, srsClockTick]
  );
  const otherMode: 'word' | 'segment' = srsMode === 'word' ? 'segment' : 'word';
  const otherModeDueSrsGroups = useMemo(
    () => getDueSRSGroups(profile, otherMode, false),
    [profile, otherMode, srsClockTick]
  );
  const otherModeAllSrsGroups = useMemo(
    () => getDueSRSGroups(profile, otherMode, true),
    [profile, otherMode, srsClockTick]
  );
  const totalDueForMode = dueSrsGroups.length;
  const totalScheduledForMode = allSrsGroups.length;

  const clearPendingSrsLaunch = useCallback(() => {
    pendingSrsLaunchRef.current = null;
    if (pendingSrsFallbackTimerRef.current !== null) {
      window.clearTimeout(pendingSrsFallbackTimerRef.current);
      pendingSrsFallbackTimerRef.current = null;
    }
  }, []);

  const clearPendingMasteryRewind = useCallback(() => {
    pendingMasteryRewindRef.current = null;
    if (pendingMasteryRewindFallbackTimerRef.current !== null) {
      window.clearTimeout(pendingMasteryRewindFallbackTimerRef.current);
      pendingMasteryRewindFallbackTimerRef.current = null;
    }
  }, []);

  const cancelForwardGlide = useCallback(() => {
    if (continuousAdvanceDelayRef.current !== null) {
      window.clearTimeout(continuousAdvanceDelayRef.current);
      continuousAdvanceDelayRef.current = null;
    }
    if (cumulativeDelayTimerRef.current !== null) {
      window.clearTimeout(cumulativeDelayTimerRef.current);
      cumulativeDelayTimerRef.current = null;
    }
    if (pageAutoListenTimerRef.current !== null) {
      window.clearTimeout(pageAutoListenTimerRef.current);
      pageAutoListenTimerRef.current = null;
    }
    pendingCumulativeResumeRef.current = false;
    forwardGlideTimersRef.current.forEach((id) => window.clearTimeout(id));
    forwardGlideTimersRef.current = [];
    isForwardGlidingRef.current = false;
    setFlyingForwardCard(null);
  }, []);

  const stopCumulativeLoop = useCallback((silent = true) => {
    if (cumulativeDelayTimerRef.current !== null) {
      window.clearTimeout(cumulativeDelayTimerRef.current);
      cumulativeDelayTimerRef.current = null;
    }
    pendingCumulativeResumeRef.current = false;
    setCumulativeLoop((prev) =>
      prev.active ? { ...prev, active: false, isPaused: false } : prev
    );
    if (!silent) {
      // Optional caller toast handled explicitly
    }
  }, []);

  const cancelCascadingRewind = useCallback(() => {
    clearPendingSrsLaunch();
    clearPendingMasteryRewind();
    cancelForwardGlide();
    rewindTimersRef.current.forEach((id) => window.clearTimeout(id));
    rewindTimersRef.current = [];
    if (masteryTransitionTimerRef.current !== null) {
      window.clearTimeout(masteryTransitionTimerRef.current);
      masteryTransitionTimerRef.current = null;
    }
    isMasteryTransitioningRef.current = false;
    setFlyingRewindCards([]);
    setFlyingUpwardCards([]);
    if (verseFlyTimerRef.current !== null) {
      window.clearTimeout(verseFlyTimerRef.current);
      verseFlyTimerRef.current = null;
    }
    setFlyingVerseCard(null);
    setIsCascadingRewind(false);
    handleTopDragStateChange(false);
  }, [cancelForwardGlide, clearPendingSrsLaunch, clearPendingMasteryRewind, handleTopDragStateChange]);

  // Cancel any queued continuous-play advance if user turns off continuous mode
  useEffect(() => {
    if (!isContinuousPlay && continuousAdvanceDelayRef.current !== null) {
      window.clearTimeout(continuousAdvanceDelayRef.current);
      continuousAdvanceDelayRef.current = null;
    }
  }, [isContinuousPlay]);

  useEffect(() => {
    return () => {
      cancelForwardGlide();
      if (verseFlyTimerRef.current !== null) {
        window.clearTimeout(verseFlyTimerRef.current);
        verseFlyTimerRef.current = null;
      }
    };
  }, [cancelForwardGlide]);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: String(Date.now()), text, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2600);
  }, []);

  // Sync note editor draft whenever the user opens a different Ayah in the Tafsir view
  useEffect(() => {
    if (!selectedAyahDetails || !currentSurah) {
      setNoteDraft('');
      return;
    }
    const key = getAyahNoteKey(currentSurah.number, selectedAyahDetails.number);
    setNoteDraft(profile.ayahNotes?.[key] || '');
  }, [selectedAyahDetails, currentSurah, profile.ayahNotes]);

  // Fetch authoritative Quranic word meanings (Al-Muyassar fi Gharib Al-Quran — Tafsir Center)
  useEffect(() => {
    if (!selectedAyahDetails || !currentSurah) {
      setAyahWordMeanings([]);
      setAyahWordMeaningsSource('');
      setIsLoadingWordMeanings(false);
      return;
    }
    let cancelled = false;
    setIsLoadingWordMeanings(true);
    fetchAyahWordMeanings(
      currentSurah.number,
      selectedAyahDetails.number,
      selectedAyahDetails.text
    )
      .then((res) => {
        if (cancelled) return;
        setAyahWordMeanings(res.entries);
        setAyahWordMeaningsSource(res.sourceName);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingWordMeanings(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedAyahDetails, currentSurah]);

  // Firebase Auth listener + initial cloud hydration & smart merge
  useEffect(() => {
    const unsubscribe = subscribeToAuth(async (user) => {
      setCloudUser(user);
      if (!user) {
        hasHydratedCloudRef.current = false;
        return;
      }
      setIsCloudSyncing(true);
      try {
        const remote = await loadProfileFromCloud(user.uid);
        if (remote) {
          const merged = mergeProfilesSmart(profileRef.current, remote.profile);
          setProfile(merged);
          saveMemorizationProfile(merged);
          setLastSyncedAt(Date.now());
        } else {
          await saveProfileToCloud(user, {
            profile: profileRef.current,
            theme,
            ornamentStyle,
          });
          setLastSyncedAt(Date.now());
        }
        hasHydratedCloudRef.current = true;
      } catch (err) {
        console.error('Cloud initial sync error:', err);
      } finally {
        setIsCloudSyncing(false);
      }
    });
    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced background cloud sync whenever profile, notes, theme, or ornament changes while signed in
  useEffect(() => {
    if (!cloudUser || !hasHydratedCloudRef.current) return;
    if (cloudSyncTimerRef.current) window.clearTimeout(cloudSyncTimerRef.current);
    cloudSyncTimerRef.current = window.setTimeout(async () => {
      try {
        await saveProfileToCloud(cloudUser, { profile, theme, ornamentStyle });
        setLastSyncedAt(Date.now());
      } catch (err) {
        console.error('Background cloud sync error:', err);
      }
    }, 2500);
    return () => {
      if (cloudSyncTimerRef.current) window.clearTimeout(cloudSyncTimerRef.current);
    };
  }, [cloudUser, profile, theme, ornamentStyle]);

  const handleCloudSignIn = useCallback(async () => {
    try {
      setIsCloudSyncing(true);
      await signInWithGoogle();
      showToast('تم تسجيل الدخول وتفعيل المزامنة السحابية', 'success');
    } catch {
      showToast('تعذر إتمام تسجيل الدخول الآن', 'warning');
    } finally {
      setIsCloudSyncing(false);
    }
  }, [showToast]);

  const handleCloudSyncNow = useCallback(async () => {
    if (!cloudUser) return;
    setIsCloudSyncing(true);
    try {
      const remote = await loadProfileFromCloud(cloudUser.uid);
      const merged = remote ? mergeProfilesSmart(profileRef.current, remote.profile) : profileRef.current;
      setProfile(merged);
      saveMemorizationProfile(merged);
      await saveProfileToCloud(cloudUser, { profile: merged, theme, ornamentStyle });
      setLastSyncedAt(Date.now());
      showToast('تمت المزامنة السحابية بنجاح', 'success');
    } catch {
      showToast('تعذرت المزامنة، تحقق من الاتصال بالإنترنت', 'warning');
    } finally {
      setIsCloudSyncing(false);
    }
  }, [cloudUser, theme, ornamentStyle, showToast]);

  const handleCloudSignOut = useCallback(async () => {
    try {
      await signOutFromCloud();
      setLastSyncedAt(null);
      showToast('تم تسجيل الخروج من المزامنة السحابية', 'info');
    } catch {
      // Ignore
    }
  }, [showToast]);

  const handleExportBackup = useCallback(() => {
    exportBackupFile({ profile: profileRef.current, theme, ornamentStyle });
    showToast('تم حفظ ملف النسخة الاحتياطية على جهازك', 'success');
  }, [theme, ornamentStyle, showToast]);

  const handleImportBackupFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = parseBackupFile(text);
        if (!parsed) {
          showToast('ملف النسخة الاحتياطية غير صالح', 'warning');
          return;
        }
        const merged = mergeProfilesSmart(profileRef.current, parsed.profile);
        setProfile(merged);
        saveMemorizationProfile(merged);
        setTheme(parsed.theme);
        setOrnamentStyle(parsed.ornamentStyle);
        showToast('تمت استعادة النسخة الاحتياطية بنجاح', 'success');
      } catch {
        showToast('تعذرت قراءة ملف النسخة الاحتياطية', 'warning');
      }
    },
    [showToast]
  );

  const handleSaveAyahNote = useCallback(
    (surahId: number, ayahNumber: number, noteText: string) => {
      setProfile((prev) => {
        const next = saveAyahNoteInProfile(prev, surahId, ayahNumber, noteText);
        saveMemorizationProfile(next);
        return next;
      });
      showToast(noteText.trim() ? 'تم حفظ ملاحظتك على الآية' : 'تم حذف الملاحظة', 'success');
    },
    [showToast]
  );

  const handleSaveCustomAyahSplits = useCallback(
    (
      surahId: number,
      ayahNumber: number,
      payload: SegmentSplitSavePayload,
      targetMode: CoreMode = 'segment'
    ) => {
      if (
        (modeRef.current === 'segment' || modeRef.current === 'word') &&
        currentSurahRef.current?.number === surahId
      ) {
        pendingSegmentSplitAyahRef.current = ayahNumber;
      }

      if (targetMode === 'word') {
        const activeWbwMushaf = wordMushafRef.current;
        const effectiveWordMushaf: WordMushafId =
          activeWbwMushaf === 'hisham_al_gamal' &&
          !isHishamAlGamalAvailableForAyah(surahId, ayahNumber)
            ? 'mir_mohammadi'
            : activeWbwMushaf;

        setProfile((prev) => {
          let next = saveCustomWordModeSplitsInProfile(
            prev,
            effectiveWordMushaf,
            surahId,
            ayahNumber,
            payload.textSplits
          );
          if (effectiveWordMushaf === 'mir_mohammadi') {
            next = saveCustomWordModeAudioSplitsInProfile(
              next,
              effectiveWordMushaf,
              surahId,
              ayahNumber,
              payload.audioRanges
            );
          }
          saveMemorizationProfile(next);
          return next;
        });

        const hasText = payload.textSplits !== null;
        const hasAudio = effectiveWordMushaf === 'mir_mohammadi' && payload.audioRanges !== null;
        if (!hasText && !hasAudio) {
          showToast('تمت استعادة تقطيع وضع كلمة بكلمة التلقائي', 'info');
        } else if (hasText && hasAudio) {
          const count = payload.textSplits!.length + 1;
          const unit = count === 1 ? 'كارت واحد' : count === 2 ? 'كارتين' : `${toArabicDigits(count)} كروت`;
          showToast(`تم حفظ تقطيع الكلمات والصوت (${unit})`, 'success');
        } else if (hasAudio) {
          showToast('تم حفظ ضبط الصوت لوضع كلمة بكلمة', 'success');
        } else if (hasText) {
          const count = payload.textSplits!.length + 1;
          const unit = count === 1 ? 'كارت واحد' : count === 2 ? 'كارتين' : `${toArabicDigits(count)} كروت`;
          showToast(`تم حفظ تقطيع وضع كلمة بكلمة (${unit})`, 'success');
        }
        return;
      }

      const activeReaderId = readerIdRef.current;
      setProfile((prev) => {
        let next = saveCustomAyahSplitsInProfile(prev, surahId, ayahNumber, payload.textSplits);
        next = saveCustomAyahAudioSplitsInProfile(
          next,
          activeReaderId,
          surahId,
          ayahNumber,
          payload.audioRanges
        );
        next = saveCustomAyahWordTimingsInProfile(
          next,
          activeReaderId,
          surahId,
          ayahNumber,
          payload.wordTimings
        );
        saveMemorizationProfile(next);
        return next;
      });
      const hasText = payload.textSplits !== null;
      const hasAudio = payload.audioRanges !== null;
      const hasWords = payload.wordTimings !== null;

      if (!hasText && !hasAudio && !hasWords) {
        showToast('تمت استعادة التقسيم وضبط العلامة التلقائي للقارئ', 'info');
      } else if (hasWords && !hasText && !hasAudio) {
        showToast('تم حفظ ضبط حركة العلامة على الكلمات', 'success');
      } else if (hasText && hasAudio && hasWords) {
        const count = payload.textSplits!.length + 1;
        const unit = count === 1 ? 'كارت واحد' : count === 2 ? 'كارتين' : `${toArabicDigits(count)} كروت`;
        showToast(`تم حفظ التقسيم وضبط حركة العلامة للآية (${unit})`, 'success');
      } else if (hasText && hasAudio) {
        const count = payload.textSplits!.length + 1;
        const unit = count === 1 ? 'كارت واحد' : count === 2 ? 'كارتين' : `${toArabicDigits(count)} كروت`;
        showToast(`تم حفظ التقسيم النصي والصوتي للآية (${unit})`, 'success');
      } else if (hasAudio && hasWords) {
        showToast('تم حفظ التقسيم الصوتي وضبط حركة العلامة للآية', 'success');
      } else if (hasText && hasWords) {
        const count = payload.textSplits!.length + 1;
        const unit = count === 1 ? 'كارت واحد' : count === 2 ? 'كارتين' : `${toArabicDigits(count)} كروت`;
        showToast(`تم حفظ التقسيم النصي وضبط حركة العلامة (${unit})`, 'success');
      } else if (hasAudio) {
        showToast('تم حفظ ضبط التقسيم الصوتي للآية', 'success');
      } else if (hasText) {
        const count = payload.textSplits!.length + 1;
        const unit = count === 1 ? 'كارت واحد' : count === 2 ? 'كارتين' : `${toArabicDigits(count)} كروت`;
        showToast(`تم حفظ التقسيم النصي للآية (${unit})`, 'success');
      }
    },
    [showToast]
  );

  const handleChangeDailyGoal = useCallback(
    (goal: number) => {
      setProfile((prev) => {
        const next = updateDailyGoalInProfile(prev, goal);
        saveMemorizationProfile(next);
        return next;
      });
      showToast(`تم ضبط الوِرد اليومي إلى ${toArabicDigits(goal)} بطاقة`, 'info');
    },
    [showToast]
  );

  // Persist app state cleanly (debounced off the animation frame + flushed on pagehide)
  useEffect(() => {
    const persistNow = () => {
      try {
        localStorage.setItem(
          'quran_app_state',
          JSON.stringify({
            mode,
            theme,
            ornamentStyle,
            showEndOfAyahOrnament,
            selectedSurahId,
            currentIndex,
            history: history.slice(-120),
            modeSettings,
          })
        );
      } catch {
        // Ignore storage quota issues
      }
    };
    const timer = window.setTimeout(persistNow, 350);
    window.addEventListener('pagehide', persistNow);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pagehide', persistNow);
    };
  }, [
    mode,
    theme,
    ornamentStyle,
    showEndOfAyahOrnament,
    selectedSurahId,
    currentIndex,
    history,
    modeSettings,
  ]);

  // Persist memorization profile (debounced so rapid swipes never block UI frames)
  useEffect(() => {
    const flushProfile = () => saveMemorizationProfile(profile);
    const timer = window.setTimeout(flushProfile, 350);
    window.addEventListener('pagehide', flushProfile);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pagehide', flushProfile);
    };
  }, [profile]);

  // Fetch initial Quran index metadata
  useEffect(() => {
    Promise.all([fetchSurahsList(), fetchJuzsList(), fetchHizbQuartersList()]).then(
      ([surahs, juzs, hizbs]) => {
        setSurahsList(surahs);
        setJuzsList(juzs);
        setHizbQuartersList(hizbs);
      }
    );
  }, []);

  // Fetch Surah verses & audio ONLY when surah or reciter changes
  const fetchSurahRequestIdRef = useRef(0);
  useEffect(() => {
    const reqId = ++fetchSurahRequestIdRef.current;
    setIsLoading(true);
    setLoadError(null);

    const surahMeta = surahsList.find((s) => s.id === selectedSurahId);
    const fallbackName = surahMeta?.name || `سورة ${toArabicDigits(selectedSurahId)}`;

    fetchSurahDetails(selectedSurahId, readerId)
      .then((ayahs) => {
        if (reqId !== fetchSurahRequestIdRef.current) return;
        setCurrentSurah({
          number: selectedSurahId,
          name: surahMeta?.name || fallbackName,
          ayahs,
        });
        setIsLoading(false);
      })
      .catch((err) => {
        if (reqId !== fetchSurahRequestIdRef.current) return;
        console.error(err);
        setLoadError('تعذر تحميل بيانات السورة. يرجى المحاولة مرة أخرى.');
        setIsLoading(false);
      });
  }, [selectedSurahId, readerId]);

  // Keep Surah Arabic name updated once surahsList arrives
  useEffect(() => {
    if (!currentSurah || surahsList.length === 0) return;
    const match = surahsList.find((s) => s.id === currentSurah.number);
    if (match && match.name !== currentSurah.name) {
      setCurrentSurah((prev) => (prev ? { ...prev, name: match.name } : prev));
    }
  }, [surahsList, currentSurah]);

  // Hydrate cached Web Audio API acoustic pause boundaries & Mir Mohammadi recitation chunks when Surah loads
  useEffect(() => {
    if (!currentSurah) return;
    const initialMap: Record<string, AcousticPauseBoundary[]> = {};
    const initialMirMap: Record<string, MirRecitationChunk[]> = {};
    for (const ayah of currentSurah.ayahs) {
      if (ayah.audioUrl) {
        const cached = getCachedAcousticPauses(readerId, ayah.audioUrl);
        if (cached) {
          initialMap[getAcousticCacheKey(readerId, ayah.audioUrl)] = cached;
        }
      }
      const cachedMir = getCachedMirChunks(currentSurah.number, ayah.number, ayah.words.length);
      if (cachedMir) {
        initialMirMap[getMirVerseKey(currentSurah.number, ayah.number)] = cachedMir;
      }
    }
    setAcousticPausesMap(initialMap);
    setMirChunksMap(initialMirMap);
    setMirFailedKeys({});
    setElGamalSurahChunks(getCachedElGamalSurahChunks(currentSurah.number) || null);
  }, [currentSurah, readerId]);

  // Load Sheikh Hisham Al-Gamal's exact word-by-word map when selected in Word Mode
  useEffect(() => {
    if (mode !== 'word' || wordMushaf !== 'hisham_al_gamal' || !currentSurah) return;
    let cancelled = false;

    if (!isHishamAlGamalAvailableForSurah(currentSurah.number)) {
      setElGamalSurahChunks(null);
      showToast(
        'الشيخ هشام الجمل مسجّل في الفاتحة وآية الكرسي ويس وجزئي تبارك وعمّ — يتم التشغيل بصوت الشيخ إبراهيم مير لهذه السورة',
        'info'
      );
      return;
    }

    const cached = getCachedElGamalSurahChunks(currentSurah.number);
    if (cached) {
      setElGamalSurahChunks(cached);
      return;
    }

    loadElGamalSurahConfig(currentSurah.number).then((map) => {
      if (!cancelled) {
        setElGamalSurahChunks(map || {});
      }
    });

    return () => {
      cancelled = true;
    };
  }, [mode, wordMushaf, currentSurah, showToast]);

  // Build segments STRICTLY from each reciter's real vocal pauses — or user's independent text, audio & word-highlight overrides
  const ayahsWithSegments = useMemo(() => {
    if (!currentSurah) return [];
    const customSplitsMap = profile.customAyahSplits || {};
    const customAudioMap = profile.customAyahAudioSplits || {};
    const customWordTimingsMap = profile.customAyahWordTimings || {};
    return currentSurah.ayahs.map((ayah) => {
      const cacheKey = ayah.audioUrl ? getAcousticCacheKey(readerId, ayah.audioUrl) : '';
      const acousticPauses = cacheKey
        ? (acousticPausesMap[cacheKey] ?? getCachedAcousticPauses(readerId, ayah.audioUrl))
        : undefined;
      const speechBounds = cacheKey ? getCachedSpeechBounds(readerId, ayah.audioUrl) : undefined;
      const calibratedWords =
        speechBounds && shouldRescaleWordTimings(readerId, ayah.words, speechBounds)
          ? rescaleWordsToSpeechSpan(ayah.words, speechBounds.speechStart, speechBounds.speechEnd)
          : ayah.words;
      const customWordTimings =
        customWordTimingsMap[getCustomWordTimingsKey(readerId, currentSurah.number, ayah.number)];
      let effectiveWords = calibratedWords;
      if (customWordTimings && customWordTimings.length > 0) {
        let wordTokenIdx = 0;
        effectiveWords = calibratedWords.map((w) => {
          if (w.charType !== 'word') return w;
          const customRange = customWordTimings[wordTokenIdx++];
          if (
            customRange &&
            Number.isFinite(customRange.startTime) &&
            Number.isFinite(customRange.endTime) &&
            customRange.endTime > customRange.startTime + 0.04
          ) {
            return {
              ...w,
              startTime: customRange.startTime,
              endTime: customRange.endTime,
            };
          }
          return w;
        });
      }
      const calibratedAyah = effectiveWords === ayah.words ? ayah : { ...ayah, words: effectiveWords };
      const customSplits = customSplitsMap[getCustomSplitKey(currentSurah.number, ayah.number)];
      const customAudioRanges =
        customAudioMap[getCustomAudioSplitKey(readerId, currentSurah.number, ayah.number)];
      const needsAcoustic =
        Boolean(ayah.audioUrl) &&
        ayah.words.length > 2 &&
        acousticPauses === undefined &&
        !acousticFailedKeys[cacheKey];
      return {
        ...calibratedAyah,
        isSegmentPending: needsAcoustic,
        segments: buildAyahSegments(
          calibratedAyah,
          acousticPauses,
          readerId,
          customSplits,
          customAudioRanges
        ),
      };
    });
  }, [
    currentSurah,
    readerId,
    acousticPausesMap,
    acousticFailedKeys,
    profile.customAyahSplits,
    profile.customAyahAudioSplits,
    profile.customAyahWordTimings,
  ]);

  // Build flattened cards list for ALL modes so switching modes is instantaneous
  const cardsByMode = useMemo((): Record<CoreMode, FlattenedCardItem[]> => {
    if (!currentSurah || ayahsWithSegments.length === 0) {
      return { word: [], segment: [], verse: [] };
    }

    const wordCards: FlattenedCardItem[] = [];
    const segmentCards: FlattenedCardItem[] = [];
    const verseCards: FlattenedCardItem[] = [];

    for (const ayah of ayahsWithSegments) {
      const segs: Segment[] = ayah.segments;

      // Full-Ayah card (one complete Ayah per full-height card with word-tap karaoke support)
      verseCards.push({
        id: `verse-${ayah.id}`,
        text: ayah.text,
        textTajweed: ayah.textTajweed,
        audioUrl: ayah.audioUrl,
        startTime: 0,
        endTime: 9999,
        ayahNumber: ayah.number,
        pageNumber: ayah.pageNumber,
        surahName: currentSurah.name,
        isLastOfSegment: true,
        isLastOfAyah: true,
        segmentWords: ayah.words,
      });

      // Track each word's containing vocal segment (for back-face segment flip & end-of-segment frame)
      const wordToSeg: Array<{ seg: Segment; isLastWordInSeg: boolean; segPosLabel?: string }> = [];

      for (const seg of segs) {
        const segPosLabel =
          seg.totalSegmentsInAyah > 1
            ? `مقطع ${toArabicDigits(seg.segmentIndexInAyah)}/${toArabicDigits(seg.totalSegmentsInAyah)}`
            : undefined;

        segmentCards.push({
          id: seg.id,
          text: seg.text,
          textTajweed: seg.textTajweed,
          audioUrl: seg.audioUrl,
          startTime: seg.startTime,
          endTime: seg.endTime,
          isSegmentPending: ayah.isSegmentPending,
          ayahNumber: ayah.number,
          pageNumber: ayah.pageNumber,
          surahName: currentSurah.name,
          isLastOfSegment: seg.segmentIndexInAyah === seg.totalSegmentsInAyah,
          isLastOfAyah: seg.segmentIndexInAyah === seg.totalSegmentsInAyah,
          segmentWords: seg.words,
          segmentPositionLabel: segPosLabel,
        });

        for (let wIdx = 0; wIdx < seg.words.length; wIdx++) {
          wordToSeg.push({
            seg,
            isLastWordInSeg: wIdx === seg.words.length - 1,
            segPosLabel,
          });
        }
      }

      // Resolve effective Word-by-Word reciter & any manual Word-Mode custom splits/audio overrides
      const isElGamalAyah =
        wordMushaf === 'hisham_al_gamal' &&
        isHishamAlGamalAvailableForAyah(currentSurah.number, ayah.number);
      const useMirForAyah =
        wordMushaf === 'mir_mohammadi' ||
        (wordMushaf === 'hisham_al_gamal' && !isElGamalAyah);
      const effectiveWordMushaf: WordMushafId = isElGamalAyah
        ? 'hisham_al_gamal'
        : useMirForAyah
          ? 'mir_mohammadi'
          : 'qurancdn_wbw';

      const customWbwSplits =
        profile.customAyahSplits?.[
          getCustomWordModeSplitKey(effectiveWordMushaf, currentSurah.number, ayah.number)
        ];
      const customWbwAudioRanges =
        profile.customAyahAudioSplits?.[
          getCustomWordModeAudioSplitKey(effectiveWordMushaf, currentSurah.number, ayah.number)
        ];

      // Helper to partition 0..wordCount-1 using manual splitAfterIndices
      const buildManualWordRanges = (
        splits: number[],
        wordCount: number
      ): Array<{ startWordIndex: number; endWordIndex: number }> => {
        const validCuts = Array.from(
          new Set(
            splits
              .map((n) => Math.floor(n))
              .filter((n) => Number.isFinite(n) && n >= 0 && n < wordCount - 1)
          )
        ).sort((a, b) => a - b);
        const ranges: Array<{ startWordIndex: number; endWordIndex: number }> = [];
        let cursor = 0;
        for (const cut of validCuts) {
          if (cut >= cursor) {
            ranges.push({ startWordIndex: cursor, endWordIndex: cut });
            cursor = cut + 1;
          }
        }
        if (cursor < wordCount) {
          ranges.push({ startWordIndex: cursor, endWordIndex: wordCount - 1 });
        }
        return ranges;
      };

      // 1. Sheikh Hisham Al-Gamal: exact 1-word / multi-word cards (or user's manual word splits)
      const rawElGamalAyahChunks = isElGamalAyah ? elGamalSurahChunks?.[ayah.number] : undefined;
      const elGamalChunks =
        rawElGamalAyahChunks && ayah.words.length > 0
          ? fitElGamalChunksToWordCount(rawElGamalAyahChunks, ayah.words.length)
          : undefined;

      // 2. Sheikh Ibrahim Mir Mohammadi (or fallback when Hisham Al-Gamal hasn't recorded this Ayah)
      const mirChunks = useMirForAyah
        ? mirChunksMap[getMirVerseKey(currentSurah.number, ayah.number)]
        : undefined;

      if (elGamalChunks && elGamalChunks.length > 0 && ayah.words.length > 0) {
        const effectiveElGamalGroups: Array<{
          startWordIndex: number;
          endWordIndex: number;
          audioUrls: string[];
        }> =
          customWbwSplits !== undefined
            ? buildManualWordRanges(customWbwSplits, ayah.words.length).map((r) => {
                const urls: string[] = [];
                for (let w = r.startWordIndex; w <= r.endWordIndex; w++) {
                  const match = elGamalChunks.find(
                    (c) => w >= c.startWordIndex && w <= c.endWordIndex
                  );
                  if (match?.audioUrl && urls[urls.length - 1] !== match.audioUrl) {
                    urls.push(match.audioUrl);
                  }
                }
                return { ...r, audioUrls: urls };
              })
            : elGamalChunks.map((c) => ({
                startWordIndex: c.startWordIndex,
                endWordIndex: c.endWordIndex,
                audioUrls: [c.audioUrl],
              }));

        const totalWordChunksInAyah = effectiveElGamalGroups.length;
        for (let cIdx = 0; cIdx < effectiveElGamalGroups.length; cIdx++) {
          const chunk = effectiveElGamalGroups[cIdx];
          const chunkWords = ayah.words.slice(chunk.startWordIndex, chunk.endWordIndex + 1);
          if (chunkWords.length === 0) continue;

          const firstWord = chunkWords[0];
          const lastWord = chunkWords[chunkWords.length - 1];
          const segMeta = wordToSeg[chunk.startWordIndex] || wordToSeg[0];
          const seg = segMeta?.seg || segs[0];
          const endsVocalSegment =
            cIdx === effectiveElGamalGroups.length - 1 ||
            Boolean(wordToSeg[chunk.endWordIndex]?.isLastWordInSeg);
          const wordPosLabel =
            totalWordChunksInAyah > 1
              ? `مقطع ${toArabicDigits(cIdx + 1)}/${toArabicDigits(totalWordChunksInAyah)}`
              : undefined;

          const chunkText = chunkWords.map((w) => w.arabic).join(' ');
          const hasAllTajweed = chunkWords.every((w) => Boolean(w.arabicTajweed));
          const chunkTajweed = hasAllTajweed
            ? chunkWords.map((w) => w.arabicTajweed).join(' ')
            : undefined;

          const isSingleWord = chunkWords.length === 1;
          const fallbackUrl = isSingleWord
            ? firstWord.audioUrl || firstWord.verseAudioUrl || seg?.audioUrl
            : firstWord.verseAudioUrl || seg?.audioUrl;
          const fallbackStart =
            isSingleWord && firstWord.audioUrl ? 0 : firstWord.startTime ?? seg?.startTime ?? 0;
          const fallbackEnd =
            isSingleWord && firstWord.audioUrl ? 9999 : lastWord.endTime ?? seg?.endTime ?? 9999;

          wordCards.push({
            id: `elgamal-${ayah.id}-${cIdx}-${chunk.startWordIndex}-${chunk.endWordIndex}`,
            text: chunkText,
            textTajweed: chunkTajweed,
            audioUrl: chunk.audioUrls[0],
            wordAudioSequence: chunk.audioUrls.length > 1 ? chunk.audioUrls : undefined,
            startTime: 0,
            endTime: 9999,
            fallbackAudioUrl: fallbackUrl,
            fallbackStartTime: fallbackStart,
            fallbackEndTime: fallbackEnd,
            wordIndexInAyah: chunk.startWordIndex,
            ayahNumber: ayah.number,
            pageNumber: firstWord.pageNumber || ayah.pageNumber,
            surahName: currentSurah.name,
            isLastOfSegment: endsVocalSegment,
            isLastOfAyah: cIdx === effectiveElGamalGroups.length - 1,
            segmentText: seg?.text,
            segmentTextTajweed: seg?.textTajweed,
            segmentAudioUrl: seg?.audioUrl,
            segmentStartTime: seg?.startTime,
            segmentEndTime: seg?.endTime,
            segmentWords: seg?.words,
            segmentPositionLabel: wordPosLabel,
          });
        }
      } else if (
        useMirForAyah &&
        ayah.words.length > 0 &&
        ((mirChunks && mirChunks.length > 0) || customWbwSplits !== undefined)
      ) {
        // Build Mir Mohammadi word cards honoring user's independent manual text & audio overrides
        let effectiveMirChunks: MirRecitationChunk[];
        if (customWbwSplits !== undefined) {
          // Build per-word time table from mirChunks (or fallback word timings) so manual text cuts inherit smooth Mir times
          const wordTimes: Array<{ s: number; e: number; src?: number }> = new Array(
            ayah.words.length
          );
          if (mirChunks && mirChunks.length > 0) {
            for (const mc of mirChunks) {
              const cnt = Math.max(1, mc.endWordIndex - mc.startWordIndex + 1);
              const span = Math.max(0.15, mc.endTime - mc.startTime);
              for (let w = mc.startWordIndex; w <= mc.endWordIndex && w < ayah.words.length; w++) {
                wordTimes[w] = {
                  s: mc.startTime + (span * (w - mc.startWordIndex)) / cnt,
                  e: mc.startTime + (span * (w - mc.startWordIndex + 1)) / cnt,
                  src: mc.sourceAyahNumber,
                };
              }
            }
          }
          const manualGroups = buildManualWordRanges(customWbwSplits, ayah.words.length);
          effectiveMirChunks = manualGroups.map((g, gIdx) => {
            const customRange = customWbwAudioRanges?.[gIdx];
            if (
              customRange &&
              Number.isFinite(customRange.startTime) &&
              Number.isFinite(customRange.endTime) &&
              customRange.endTime > customRange.startTime + 0.05
            ) {
              return {
                startWordIndex: g.startWordIndex,
                endWordIndex: g.endWordIndex,
                startTime: customRange.startTime,
                endTime: customRange.endTime,
              };
            }
            const exactMir = mirChunks?.find(
              (c) => c.startWordIndex === g.startWordIndex && c.endWordIndex === g.endWordIndex
            );
            if (exactMir) return exactMir;
            const wtStart = wordTimes[g.startWordIndex];
            const wtEnd = wordTimes[g.endWordIndex];
            const fallbackStart = wtStart?.s ?? ayah.words[g.startWordIndex]?.startTime ?? 0;
            const fallbackEnd =
              wtEnd?.e ?? ayah.words[g.endWordIndex]?.endTime ?? fallbackStart + 0.8;
            return {
              startWordIndex: g.startWordIndex,
              endWordIndex: g.endWordIndex,
              startTime: fallbackStart,
              endTime: Math.max(fallbackStart + 0.15, fallbackEnd),
              ...(wtStart?.src && wtStart.src === wtEnd?.src
                ? { sourceAyahNumber: wtStart.src }
                : {}),
            };
          });
        } else {
          effectiveMirChunks = (mirChunks || []).map((mc, idx) => {
            const customRange = customWbwAudioRanges?.[idx];
            if (
              customRange &&
              Number.isFinite(customRange.startTime) &&
              Number.isFinite(customRange.endTime) &&
              customRange.endTime > customRange.startTime + 0.05
            ) {
              return {
                ...mc,
                startTime: customRange.startTime,
                endTime: customRange.endTime,
                sourceAyahNumber: undefined,
              };
            }
            return mc;
          });
        }

        const totalWordChunksInAyah = effectiveMirChunks.length;
        for (let cIdx = 0; cIdx < effectiveMirChunks.length; cIdx++) {
          const chunk = effectiveMirChunks[cIdx];
          const chunkWords = ayah.words.slice(chunk.startWordIndex, chunk.endWordIndex + 1);
          if (chunkWords.length === 0) continue;

          const firstWord = chunkWords[0];
          const lastWord = chunkWords[chunkWords.length - 1];
          const segMeta = wordToSeg[chunk.startWordIndex] || wordToSeg[0];
          const seg = segMeta?.seg || segs[0];
          const endsVocalSegment =
            cIdx === effectiveMirChunks.length - 1 ||
            Boolean(wordToSeg[chunk.endWordIndex]?.isLastWordInSeg);
          const wordPosLabel =
            totalWordChunksInAyah > 1
              ? `مقطع ${toArabicDigits(cIdx + 1)}/${toArabicDigits(totalWordChunksInAyah)}`
              : undefined;

          const chunkText = chunkWords.map((w) => w.arabic).join(' ');
          const hasAllTajweed = chunkWords.every((w) => Boolean(w.arabicTajweed));
          const chunkTajweed = hasAllTajweed
            ? chunkWords.map((w) => w.arabicTajweed).join(' ')
            : undefined;

          // Fallback audio: standalone WBW MP3 for 1-word chunks, verse slice for multi-word chunks
          const isSingleWord = chunkWords.length === 1;
          const fallbackUrl = isSingleWord
            ? firstWord.audioUrl || firstWord.verseAudioUrl || seg?.audioUrl
            : firstWord.verseAudioUrl || seg?.audioUrl;
          const fallbackStart =
            isSingleWord && firstWord.audioUrl ? 0 : firstWord.startTime ?? seg?.startTime ?? 0;
          const fallbackEnd =
            isSingleWord && firstWord.audioUrl ? 9999 : lastWord.endTime ?? seg?.endTime ?? 9999;

          wordCards.push({
            id: `mir-${ayah.id}-${cIdx}-${chunk.startWordIndex}-${chunk.endWordIndex}`,
            text: chunkText,
            textTajweed: chunkTajweed,
            audioUrl: isSingleWord ? firstWord.audioUrl : undefined,
            startTime: 0,
            endTime: 9999,
            fallbackAudioUrl: fallbackUrl,
            fallbackStartTime: fallbackStart,
            fallbackEndTime: fallbackEnd,
            wordIndexInAyah: chunk.startWordIndex,
            mirStartTime: chunk.startTime,
            mirEndTime: chunk.endTime,
            mirSourceAyahNumber: chunk.sourceAyahNumber,
            ayahNumber: ayah.number,
            pageNumber: firstWord.pageNumber || ayah.pageNumber,
            surahName: currentSurah.name,
            isLastOfSegment: endsVocalSegment,
            isLastOfAyah: cIdx === effectiveMirChunks.length - 1,
            segmentText: seg?.text,
            segmentTextTajweed: seg?.textTajweed,
            segmentAudioUrl: seg?.audioUrl,
            segmentStartTime: seg?.startTime,
            segmentEndTime: seg?.endTime,
            segmentWords: seg?.words,
            segmentPositionLabel: wordPosLabel,
          });
        }
      } else if (
        effectiveWordMushaf === 'qurancdn_wbw' &&
        customWbwSplits !== undefined &&
        ayah.words.length > 0
      ) {
        const manualGroups = buildManualWordRanges(customWbwSplits, ayah.words.length);
        const totalWordChunksInAyah = manualGroups.length;
        for (let cIdx = 0; cIdx < manualGroups.length; cIdx++) {
          const g = manualGroups[cIdx];
          const chunkWords = ayah.words.slice(g.startWordIndex, g.endWordIndex + 1);
          if (chunkWords.length === 0) continue;
          const firstWord = chunkWords[0];
          const lastWord = chunkWords[chunkWords.length - 1];
          const segMeta = wordToSeg[g.startWordIndex] || wordToSeg[0];
          const seg = segMeta?.seg || segs[0];
          const endsVocalSegment =
            cIdx === manualGroups.length - 1 ||
            Boolean(wordToSeg[g.endWordIndex]?.isLastWordInSeg);
          const wordPosLabel =
            totalWordChunksInAyah > 1
              ? `مقطع ${toArabicDigits(cIdx + 1)}/${toArabicDigits(totalWordChunksInAyah)}`
              : undefined;
          const chunkText = chunkWords.map((w) => w.arabic).join(' ');
          const hasAllTajweed = chunkWords.every((w) => Boolean(w.arabicTajweed));
          const chunkTajweed = hasAllTajweed
            ? chunkWords.map((w) => w.arabicTajweed).join(' ')
            : undefined;
          const seqUrls = chunkWords
            .map((w) => w.audioUrl)
            .filter((u): u is string => Boolean(u));
          wordCards.push({
            id: `word-custom-${ayah.id}-${cIdx}-${g.startWordIndex}-${g.endWordIndex}`,
            text: chunkText,
            textTajweed: chunkTajweed,
            audioUrl: seqUrls[0] || firstWord.verseAudioUrl || seg?.audioUrl,
            wordAudioSequence: seqUrls.length > 1 ? seqUrls : undefined,
            startTime: 0,
            endTime: 9999,
            fallbackAudioUrl: firstWord.verseAudioUrl || seg?.audioUrl,
            fallbackStartTime: firstWord.startTime ?? seg?.startTime ?? 0,
            fallbackEndTime: lastWord.endTime ?? seg?.endTime ?? 9999,
            wordIndexInAyah: g.startWordIndex,
            ayahNumber: ayah.number,
            pageNumber: firstWord.pageNumber || ayah.pageNumber,
            surahName: currentSurah.name,
            isLastOfSegment: endsVocalSegment,
            isLastOfAyah: cIdx === manualGroups.length - 1,
            segmentText: seg?.text,
            segmentTextTajweed: seg?.textTajweed,
            segmentAudioUrl: seg?.audioUrl,
            segmentStartTime: seg?.startTime,
            segmentEndTime: seg?.endTime,
            segmentWords: seg?.words,
            segmentPositionLabel: wordPosLabel,
          });
        }
      } else {
        // Standalone single-word Mushaf (or pending Mir Mohammadi / Hisham Al-Gamal Ayah before analysis completes)
        const mirKey = getMirVerseKey(currentSurah.number, ayah.number);
        const isPendingMirAyah =
          useMirForAyah && !mirChunks && !mirFailedKeys[mirKey] && ayah.words.length > 0;
        const isPendingElGamalAyah =
          isElGamalAyah && !elGamalSurahChunks && ayah.words.length > 0;

        const totalWordsInAyah = segs.reduce((sum, s) => sum + s.words.length, 0);
        let wordIdxInAyah = 0;
        for (let segIdx = 0; segIdx < segs.length; segIdx++) {
          const seg = segs[segIdx];
          const words = seg.words;
          for (let wIdx = 0; wIdx < words.length; wIdx++) {
            const w = words[wIdx];
            const currentWordOrdinal = wordIdxInAyah + 1;
            const wordPosLabel =
              totalWordsInAyah > 1
                ? `مقطع ${toArabicDigits(currentWordOrdinal)}/${toArabicDigits(totalWordsInAyah)}`
                : undefined;
            const isLastWordInSeg = wIdx === words.length - 1;
            const isLastWordOfAyah = segIdx === segs.length - 1 && wIdx === words.length - 1;
            wordCards.push({
              id: `word-${ayah.id}-${w.id}-${wIdx}`,
              text: w.arabic,
              textTajweed: w.arabicTajweed,
              audioUrl: w.audioUrl,
              startTime: 0,
              endTime: 9999,
              fallbackAudioUrl: w.verseAudioUrl || seg.audioUrl,
              fallbackStartTime: w.startTime,
              fallbackEndTime: w.endTime,
              wordIndexInAyah: wordIdxInAyah++,
              isMirPending: isPendingMirAyah || isPendingElGamalAyah,
              ayahNumber: ayah.number,
              pageNumber: w.pageNumber || ayah.pageNumber,
              surahName: currentSurah.name,
              isLastOfSegment: isLastWordInSeg,
              isLastOfAyah: isLastWordOfAyah,
              segmentText: seg.text,
              segmentTextTajweed: seg.textTajweed,
              segmentAudioUrl: seg.audioUrl,
              segmentStartTime: seg.startTime,
              segmentEndTime: seg.endTime,
              segmentWords: seg.words,
              segmentPositionLabel: wordPosLabel,
            });
          }
        }
      }
    }

    return { word: wordCards, segment: segmentCards, verse: verseCards };
  }, [
    currentSurah,
    ayahsWithSegments,
    wordMushaf,
    mirChunksMap,
    mirFailedKeys,
    elGamalSurahChunks,
    profile.customAyahSplits,
    profile.customAyahAudioSplits,
  ]);

  const items = cardsByMode[mode] ?? [];

  // After editing an Ayah's manual segment/word splits, keep the user cleanly anchored at that Ayah
  useEffect(() => {
    const targetAyah = pendingSegmentSplitAyahRef.current;
    if (targetAyah === null || (mode !== 'segment' && mode !== 'word') || items.length === 0) return;
    pendingSegmentSplitAyahRef.current = null;
    const targetIdx = items.findIndex((c) => c.ayahNumber === targetAyah);
    if (targetIdx >= 0) {
      setCurrentIndex(targetIdx);
      setHistory([]);
    }
  }, [items, mode]);

  // Build deterministic mode-scoped SRS ID for any card
  const buildCardSrsId = useCallback(
    (surahId: number, cardItem: FlattenedCardItem, cardMode: CoreMode) =>
      `${surahId}:${cardItem.ayahNumber}:${cardMode}:${cardItem.text.slice(0, 32)}`,
    []
  );

  // Apply pending Page Review, Ayah, or Page jump after Surah loads
  useEffect(() => {
    if (items.length === 0) return;

    if (pendingGroupReviewRef.current !== null) {
      const targetGroup = pendingGroupReviewRef.current;
      if (currentSurah?.number === targetGroup.surahId && mode === targetGroup.mode) {
        pendingGroupReviewRef.current = null;
        const clampedStart =
          targetGroup.pageNumber !== undefined
            ? findPageStartIndex(items, targetGroup.pageNumber)
            : Math.min(Math.max(0, targetGroup.startIndex), items.length - 1);
        const clampedEnd =
          targetGroup.pageNumber !== undefined
            ? findPageEndIndex(items, targetGroup.pageNumber)
            : Math.min(Math.max(clampedStart, targetGroup.endIndex), items.length - 1);
        const resolvedPage = targetGroup.pageNumber ?? items[clampedStart]?.pageNumber ?? null;
        const isInProgressPage =
          targetGroup.repetitions <= 0 || (targetGroup.masteryPercent ?? 100) < 100;
        setCurrentIndex(clampedStart);
        setHistory([]);
        setMasteryLoop(
          isInProgressPage
            ? createFreshMasteryLoop(clampedStart, resolvedPage, clampedEnd)
            : {
                ...createFreshMasteryLoop(clampedStart, resolvedPage, clampedEnd),
                phase: 'srs_page_review',
                reviewingGroupId: targetGroup.id,
                returnAfterReviewIndex: clampedStart,
                returnAfterReviewPageNumber: resolvedPage,
              }
        );
        setIsTopCardFlipped(false);
        return;
      }
    }

    if (pendingJumpAyahRef.current !== null) {
      // Wait until the newly selected Surah has actually finished loading
      if (!currentSurah || currentSurah.number !== selectedSurahId) return;
      const targetAyah = pendingJumpAyahRef.current;
      pendingJumpAyahRef.current = null;
      const foundIdx = items.findIndex((it) => it.ayahNumber >= targetAyah);
      const safeIdx = foundIdx >= 0 ? foundIdx : 0;
      const targetPage = items[safeIdx]?.pageNumber ?? items[0]?.pageNumber ?? null;
      if (autoSmartReview && targetPage !== null) {
        const pStart = findPageStartIndex(items, targetPage);
        const pEnd = findPageEndIndex(items, targetPage);
        setCurrentIndex(pStart);
        setHistory([]);
        setMasteryLoop(createFreshMasteryLoop(pStart, targetPage, pEnd));
        if (pendingAutoListenAfterLoadRef.current) {
          pendingAutoListenAfterLoadRef.current = false;
          window.setTimeout(() => startPageAutoListenRef.current(targetPage), 140);
        }
      } else {
        pendingAutoListenAfterLoadRef.current = false;
        setCurrentIndex(safeIdx);
        setHistory(
          safeIdx > 0
            ? Array.from({ length: Math.min(safeIdx, 20) }, (_, i) => ({
                index: safeIdx - Math.min(safeIdx, 20) + i,
                status: 'correct' as const,
              }))
            : []
        );
        setMasteryLoop(createFreshMasteryLoop(safeIdx, targetPage, targetPage !== null ? findPageEndIndex(items, targetPage) : null));
      }
      setIsTopCardFlipped(false);
      return;
    }

    if (pendingJumpPageRef.current !== null) {
      // Wait until the newly selected Surah has actually finished loading
      if (!currentSurah || currentSurah.number !== selectedSurahId) return;
      const targetPage = pendingJumpPageRef.current;
      pendingJumpPageRef.current = null;
      const foundIdx = items.findIndex((it) => it.pageNumber >= targetPage);
      const safeIdx = foundIdx >= 0 ? foundIdx : 0;
      const resolvedPage = items[safeIdx]?.pageNumber ?? targetPage;
      const pStart = findPageStartIndex(items, resolvedPage);
      const pEnd = findPageEndIndex(items, resolvedPage);
      if (autoSmartReview) {
        setCurrentIndex(pStart);
        setHistory([]);
        setMasteryLoop(createFreshMasteryLoop(pStart, resolvedPage, pEnd));
        if (pendingAutoListenAfterLoadRef.current) {
          pendingAutoListenAfterLoadRef.current = false;
          window.setTimeout(() => startPageAutoListenRef.current(resolvedPage), 140);
        }
      } else {
        pendingAutoListenAfterLoadRef.current = false;
        setCurrentIndex(safeIdx);
        setHistory(
          safeIdx > 0
            ? Array.from({ length: Math.min(safeIdx, 20) }, (_, i) => ({
                index: safeIdx - Math.min(safeIdx, 20) + i,
                status: 'correct' as const,
              }))
            : []
        );
        setMasteryLoop(createFreshMasteryLoop(pStart, resolvedPage, pEnd));
      }
      setIsTopCardFlipped(false);
      return;
    }

    // Clamp index if out of bounds (e.g. after chunk refresh)
    if (currentIndex > items.length) {
      const p0 = items[0]?.pageNumber ?? null;
      setCurrentIndex(0);
      setHistory([]);
      setMasteryLoop(
        createFreshMasteryLoop(0, p0, p0 !== null ? findPageEndIndex(items, p0) : null)
      );
      return;
    }

    // Ensure Automatic Mastery always has valid page boundaries for the active page
    const curLoop = masteryLoopRef.current;
    if (autoSmartReview && curLoop.phase !== 'page_completed' && curLoop.phase !== 'srs_page_review') {
      const refItem = items[Math.min(currentIndex, items.length - 1)];
      if (refItem) {
        const expectedStart = findPageStartIndex(items, refItem.pageNumber);
        const expectedEnd = findPageEndIndex(items, refItem.pageNumber);
        if (
          curLoop.activePageNumber !== refItem.pageNumber ||
          curLoop.pageStartIndex !== expectedStart ||
          curLoop.pageEndIndex !== expectedEnd
        ) {
          setMasteryLoop((prev) => ({
            ...prev,
            activePageNumber: refItem.pageNumber,
            pageStartIndex: expectedStart,
            pageEndIndex: expectedEnd,
          }));
        }

        // Immediately register this active page in جدول الصفحات if not yet tracked (with its exact green-square %)
        if (currentSurah && currentSurah.number === selectedSurahId) {
          const pageGroupId = `${currentSurah.number}:${mode}:page:${refItem.pageNumber}`;
          if (!profileRef.current.srsGroups?.[pageGroupId]) {
            const pCardCount = Math.max(1, expectedEnd - expectedStart + 1);
            const pAyahCount = countUniqueAyahsInRange(items, expectedStart, expectedEnd);
            let pGreenSum = 0;
            for (let i = expectedStart; i <= expectedEnd; i++) {
              const card = items[i];
              if (!card) continue;
              const sc = getCardMasteryScore(
                profileRef.current,
                buildCardSrsId(currentSurah.number, card, mode)
              );
              if (sc > 0) pGreenSum += sc;
            }
            const firstCard = items[expectedStart];
            const lastCard = items[expectedEnd];
            const previewTxt = items
              .slice(expectedStart, Math.min(expectedEnd + 1, expectedStart + 3))
              .map((c) => c.text)
              .join(' ');
            setProfile((prev) =>
              upsertActiveMasteryPage(prev, {
                surahId: currentSurah.number,
                surahName: currentSurah.name,
                mode: mode === 'word' ? 'word' : 'segment',
                wordMushaf: mode === 'word' ? wordMushafRef.current : undefined,
                pageNumber: refItem.pageNumber,
                startIndex: expectedStart,
                endIndex: expectedEnd,
                startAyah: firstCard?.ayahNumber ?? 1,
                endAyah: lastCard?.ayahNumber ?? firstCard?.ayahNumber ?? 1,
                ayahCount: pAyahCount,
                cardCount: pCardCount,
                previewText: previewTxt || firstCard?.text || '',
                greenSquaresCount: pGreenSum,
                totalSquaresCount: pCardCount * CARD_MASTERY_MAX_SQUARES,
              })
            );
          }
        }
      }
    }
  }, [items, currentIndex, currentSurah, selectedSurahId, mode, autoSmartReview, buildCardSrsId]);

  // Token to cancel stale async word audio loads when user swipes rapidly
  const wordPlayTokenRef = useRef(0);

  const clearPlaybackWatchdogs = useCallback(() => {
    if (loadWatchdogTimerRef.current !== null) {
      window.clearTimeout(loadWatchdogTimerRef.current);
      loadWatchdogTimerRef.current = null;
    }
    if (seekSettleTimerRef.current !== null) {
      window.clearTimeout(seekSettleTimerRef.current);
      seekSettleTimerRef.current = null;
    }
    if (stallWatchdogIntervalRef.current !== null) {
      window.clearInterval(stallWatchdogIntervalRef.current);
      stallWatchdogIntervalRef.current = null;
    }
    if (playRetryTimerRef.current !== null) {
      window.clearTimeout(playRetryTimerRef.current);
      playRetryTimerRef.current = null;
    }
  }, []);

  // Stop audio cleanly with a micro fade-out so stopping never clicks or pops
  const stopAudio = useCallback(() => {
    cancelForwardGlide();
    wordPlayTokenRef.current += 1;
    clearPlaybackWatchdogs();
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    if (segmentEndTimerRef.current !== null) {
      window.clearTimeout(segmentEndTimerRef.current);
      segmentEndTimerRef.current = null;
    }
    resumePlaybackRafRef.current = null;
    if (audioRef.current) {
      audioRef.current.onloadedmetadata = null;
      audioRef.current.oncanplay = null;
      audioRef.current.onseeked = null;
      audioRef.current.onwaiting = null;
      audioRef.current.onstalled = null;
      audioRef.current.ontimeupdate = null;
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      fadeOutAndPauseAudio(audioRef.current, 0.016);
    }
    playbackSessionRef.current = null;
    setIsPlaying(false);
    lastActiveWordIndexRef.current = -1;
    lastAudioProgressRef.current = 0;
    setActiveWordIndex(-1);
    setAudioProgress(0);
    setCurrentRepeatNum(1);
  }, [cancelForwardGlide, clearPlaybackWatchdogs]);

  // Keep latest refs for audio auto-advance / repeat handlers
  const repeatTargetRef = useRef(repeatTarget);
  repeatTargetRef.current = repeatTarget;
  const isContinuousPlayRef = useRef(isContinuousPlay);
  isContinuousPlayRef.current = isContinuousPlay;
  const playbackRateRef = useRef(playbackRate);
  playbackRateRef.current = playbackRate;
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const wordMushafRef = useRef<WordMushafId>(wordMushaf);
  wordMushafRef.current = wordMushaf;
  const readerIdRef = useRef<number>(readerId);
  readerIdRef.current = readerId;

  const getCurrentAudioProfile = useCallback((): AudioMasteringProfile => {
    if (modeRef.current === 'word') {
      if (wordMushafRef.current === 'mir_mohammadi') return 'word_mir';
      if (wordMushafRef.current === 'hisham_al_gamal') return 'word_elgamal';
      return 'word_qurancdn';
    }
    return `reciter_${readerIdRef.current}`;
  }, []);
  const currentSurahRef = useRef<Surah | null>(currentSurah);
  currentSurahRef.current = currentSurah;

  // Ref for triggering next card in continuous play
  const advanceContinuousRef = useRef<() => void>(() => {});

  // Play an audio range with karaoke highlight, progress bar, repeat count, automatic fallback, and continuous play
  const playAudioSegment = useCallback(
    (
      url?: string,
      startTime?: number,
      endTime?: number,
      words?: Word[],
      cardIndex: number = -1,
      fallback?: { url?: string; startTime?: number; endTime?: number },
      audioSequence?: string[]
    ) => {
      if (!url) {
        // Ensure a queued mastery rewind, SRS launch, or page auto-listen never stalls if a card has no audio URL
        window.setTimeout(() => {
          const mLoop = masteryLoopRef.current;
          if (mLoop.phase === 'page_auto_listen' && !mLoop.isListenPaused) {
            advancePageAutoListenRef.current(cardIndex);
            return;
          }
          const pendingRewind = pendingMasteryRewindRef.current;
          if (pendingRewind && pendingRewind.expectedCardIndex === cardIndex) {
            pendingMasteryRewindRef.current = null;
            launchPendingMasteryRewindRef.current(pendingRewind);
            return;
          }
          const pendingSrs = pendingSrsLaunchRef.current;
          if (pendingSrs && pendingSrs.expectedCardIndex === cardIndex) {
            pendingSrsLaunchRef.current = null;
            launchPendingSrsGroupRef.current(pendingSrs);
          }
        }, 360);
        return;
      }

      if (!audioRef.current) {
        audioRef.current = createBoostedAudioElement();
      }
      const audio = audioRef.current;
      const audioProfile = resolveAudioProfileForUrl(url, readerIdRef.current);
      const isMirAudio = audioProfile === 'word_mir';
      ensureAudioBoosterActive(audio, audioProfile);
      const safeStart = startTime !== undefined && startTime >= 0 ? startTime : 0;
      const safeEnd = endTime !== undefined && endTime > safeStart ? endTime : 9999;

      const resolvedFallback =
        fallback?.url
          ? {
              url: fallback.url,
              startTime:
                fallback.startTime !== undefined && fallback.startTime > 0
                  ? Math.max(0, fallback.startTime - 0.03)
                  : 0,
              endTime:
                fallback.endTime !== undefined && fallback.endTime < 9000
                  ? fallback.endTime + 0.08
                  : 9999,
            }
          : undefined;

      const sessionObj = {
        url,
        startTime: safeStart,
        endTime: safeEnd,
        words,
        repeatCount: 1,
        cardIndex,
        seekReady: safeStart === 0 && safeEnd >= 9000,
        fallback: resolvedFallback,
        usedFallback: false,
        recoveryAttempts: 0,
        sequenceUrls: audioSequence && audioSequence.length > 1 ? audioSequence : undefined,
        sequenceIndex: 0,
      };
      playbackSessionRef.current = sessionObj;
      const initialWordIdx = words && words.length > 0 ? 0 : -1;
      lastActiveWordIndexRef.current = initialWordIdx;
      lastAudioProgressRef.current = 0;
      setCurrentRepeatNum(1);
      setAudioProgress(0);
      setActiveWordIndex(initialWordIdx);

      const clearSegmentEndTimer = () => {
        if (segmentEndTimerRef.current !== null) {
          window.clearTimeout(segmentEndTimerRef.current);
          segmentEndTimerRef.current = null;
        }
      };

      const stopRaf = () => {
        if (rafIdRef.current !== null) {
          window.cancelAnimationFrame(rafIdRef.current);
          rafIdRef.current = null;
        }
        clearSegmentEndTimer();
        clearPlaybackWatchdogs();
        resumePlaybackRafRef.current = null;
      };

      const triggerDeferredMasteryRewindIfPending = (delayMs = 150): boolean => {
        const pending = pendingMasteryRewindRef.current;
        if (!pending) return false;
        if (pending.expectedCardIndex !== cardIndex) return false;
        pendingMasteryRewindRef.current = null;
        if (pendingMasteryRewindFallbackTimerRef.current !== null) {
          window.clearTimeout(pendingMasteryRewindFallbackTimerRef.current);
          pendingMasteryRewindFallbackTimerRef.current = null;
        }
        pendingMasteryRewindFallbackTimerRef.current = window.setTimeout(() => {
          pendingMasteryRewindFallbackTimerRef.current = null;
          launchPendingMasteryRewindRef.current(pending);
        }, delayMs);
        return true;
      };

      const triggerDeferredSrsIfPending = (delayMs = 140): boolean => {
        const pending = pendingSrsLaunchRef.current;
        if (!pending) return false;
        if (pending.expectedCardIndex !== cardIndex) return false;
        pendingSrsLaunchRef.current = null;
        if (pendingSrsFallbackTimerRef.current !== null) {
          window.clearTimeout(pendingSrsFallbackTimerRef.current);
          pendingSrsFallbackTimerRef.current = null;
        }
        pendingSrsFallbackTimerRef.current = window.setTimeout(() => {
          pendingSrsFallbackTimerRef.current = null;
          launchPendingSrsGroupRef.current(pending);
        }, delayMs);
        return true;
      };

      // Clean unblocking exit if both primary source and fallback fail completely
      const handleUnrecoverableAudioFailure = () => {
        if (playbackSessionRef.current !== sessionObj) return;
        stopRaf();
        audio.onloadedmetadata = null;
        audio.oncanplay = null;
        audio.onseeked = null;
        audio.onwaiting = null;
        audio.onstalled = null;
        audio.pause();
        setIsPlaying(false);
        if (cumulativeLoopRef.current.active && !cumulativeLoopRef.current.isPaused) {
          if (cumulativeDelayTimerRef.current !== null) {
            window.clearTimeout(cumulativeDelayTimerRef.current);
          }
          cumulativeDelayTimerRef.current = window.setTimeout(() => {
            cumulativeDelayTimerRef.current = null;
            if (cumulativeLoopRef.current.active && !cumulativeLoopRef.current.isPaused) {
              advanceCumulativeRef.current(cardIndex);
            }
          }, 300);
        } else if (
          masteryLoopRef.current.phase === 'page_auto_listen' &&
          !masteryLoopRef.current.isListenPaused
        ) {
          if (pageAutoListenTimerRef.current !== null) {
            window.clearTimeout(pageAutoListenTimerRef.current);
          }
          pageAutoListenTimerRef.current = window.setTimeout(() => {
            pageAutoListenTimerRef.current = null;
            if (
              masteryLoopRef.current.phase === 'page_auto_listen' &&
              !masteryLoopRef.current.isListenPaused
            ) {
              advancePageAutoListenRef.current(cardIndex);
            }
          }, 320);
        } else if (!triggerDeferredMasteryRewindIfPending(200)) {
          triggerDeferredSrsIfPending(240);
        }
      };

      // Background-safe precision end-of-segment timer:
      // requestAnimationFrame pauses at 0fps when the mobile screen locks or tab backgrounds,
      // so this timer guarantees exact segment transitions even with the phone locked.
      const scheduleSegmentEndTimer = () => {
        clearSegmentEndTimer();
        const session = playbackSessionRef.current;
        if (!session || session !== sessionObj || audio.paused) return;
        if (session.endTime >= 9000) return;

        const rate = Math.max(0.25, audio.playbackRate || playbackRateRef.current || 1);
        const currentPos = session.seekReady ? audio.currentTime : session.startTime;
        const remainingSec = Math.max(0, session.endTime - currentPos);
        const waitMs = Math.max(25, Math.ceil((remainingSec / rate) * 1000) + 18);

        segmentEndTimerRef.current = window.setTimeout(() => {
          segmentEndTimerRef.current = null;
          const activeSession = playbackSessionRef.current;
          if (!activeSession || activeSession !== sessionObj || audio.paused) return;
          if (audio.seeking) {
            scheduleSegmentEndTimer();
            return;
          }
          const nowPos = audio.currentTime;
          if (nowPos >= activeSession.endTime - 0.04) {
            handleClipFinished();
          } else {
            // Audio buffered slightly; reschedule for remaining delta
            scheduleSegmentEndTimer();
          }
        }, waitMs);
      };

      const startStallWatchdog = () => {
        if (stallWatchdogIntervalRef.current !== null) {
          window.clearInterval(stallWatchdogIntervalRef.current);
          stallWatchdogIntervalRef.current = null;
        }
        let lastObservedTime = audio.currentTime;
        let stalledTicks = 0;

        stallWatchdogIntervalRef.current = window.setInterval(() => {
          const activeSession = playbackSessionRef.current;
          if (!activeSession || activeSession !== sessionObj) {
            if (stallWatchdogIntervalRef.current !== null) {
              window.clearInterval(stallWatchdogIntervalRef.current);
              stallWatchdogIntervalRef.current = null;
            }
            return;
          }
          if (audio.paused) return;

          const curTime = audio.currentTime;
          const hasFiniteDur = Number.isFinite(audio.duration) && audio.duration > 0;
          const effectiveEnd =
            activeSession.endTime < 9000
              ? activeSession.endTime
              : hasFiniteDur
                ? audio.duration
                : 9999;

          // If playback already reached end of clip/file and ended/timeupdate missed it, finish cleanly
          if (activeSession.seekReady && effectiveEnd < 9000 && curTime >= effectiveEnd - 0.05) {
            handleClipFinished();
            return;
          }

          if (Math.abs(curTime - lastObservedTime) >= 0.03) {
            lastObservedTime = curTime;
            stalledTicks = 0;
            return;
          }

          stalledTicks += 1;
          // At ~2.0s of zero time progression: nudge playback & resume AudioContext
          if (stalledTicks === 2) {
            resumeAudioContextIfNeeded();
            rampAudioEnvelopeIn(audio, 0.015);
            try {
              const nudgeTarget = Math.max(activeSession.startTime, curTime);
              if (audio.readyState >= 2) {
                audio.currentTime = nudgeTarget;
              }
              audio.play().catch(() => {});
            } catch {
              // Ignore nudge error; next tick will reload/fallback
            }
            return;
          }

          // At ~4.5s of persistent stall: force reload once or switch seamlessly to fallback
          if (stalledTicks >= 5) {
            stalledTicks = 0;
            recoverOrFallback(Math.max(activeSession.startTime, curTime));
          }
        }, 900);
      };

      const handleClipFinished = () => {
        const session = playbackSessionRef.current;
        if (!session || session !== sessionObj) return;

        // If this card is a multi-clip merged Word-by-Word sequence, play the next clip seamlessly
        if (
          session.sequenceUrls &&
          session.sequenceUrls.length > 1 &&
          (session.sequenceIndex ?? 0) + 1 < session.sequenceUrls.length
        ) {
          const nextClipIdx = (session.sequenceIndex ?? 0) + 1;
          const nextUrl = session.sequenceUrls[nextClipIdx];
          session.sequenceIndex = nextClipIdx;
          session.url = nextUrl;
          session.startTime = 0;
          session.endTime = 9999;
          session.seekReady = true;
          ensureAudioBoosterActive(audio, resolveAudioProfileForUrl(nextUrl, readerIdRef.current));
          loadSourceWithWatchdog(nextUrl, 0);
          return;
        }

        const cumState = cumulativeLoopRef.current;
        const isCumulativeRunning = cumState.active && !cumState.isPaused;
        const mLoop = masteryLoopRef.current;
        const isPageAutoListenRunning =
          mLoop.phase === 'page_auto_listen' && !mLoop.isListenPaused;
        const hasMatchingPendingSrs =
          pendingSrsLaunchRef.current?.expectedCardIndex === session.cardIndex;
        const hasMatchingPendingRewind =
          pendingMasteryRewindRef.current?.expectedCardIndex === session.cardIndex;
        const target = repeatTargetRef.current; // 0 = infinite

        // Repeat rules:
        // - During Page Automatic Listening ('page_auto_listen'), recite cleanly 1x per card across the whole page
        // - During Cumulative Linking 'link_pass' / 'group_link_pass', recite cleanly 1x so Ayahs flow together
        // - During Cumulative 'learn_new', honor finite repeat counts (ignore 0/infinite so it advances)
        // - If a mastery rewind or overdue SRS review is queued after the card finishes, finish cleanly without infinite loop
        const shouldRepeat = isPageAutoListenRunning
          ? false
          : isCumulativeRunning
            ? cumState.phase === 'learn_new' && target > 0 && session.repeatCount < target
            : (target === 0 && !hasMatchingPendingSrs && !hasMatchingPendingRewind) ||
              (target > 0 && session.repeatCount < target);

        if (shouldRepeat) {
          session.repeatCount += 1;
          setCurrentRepeatNum(session.repeatCount);
          // Multi-clip merged card repeat: restart from clip 0
          if (session.sequenceUrls && session.sequenceUrls.length > 1) {
            session.sequenceIndex = 0;
            session.url = session.sequenceUrls[0];
            session.startTime = 0;
            session.endTime = 9999;
            session.seekReady = true;
            ensureAudioBoosterActive(
              audio,
              resolveAudioProfileForUrl(session.url, readerIdRef.current)
            );
            loadSourceWithWatchdog(session.url, 0);
            return;
          }
          session.seekReady = false;
          muteAudioEnvelopeForSeek(audio);
          const settleRepeatSeek = () => {
            if (seekSettleTimerRef.current !== null) {
              window.clearTimeout(seekSettleTimerRef.current);
              seekSettleTimerRef.current = null;
            }
            if (playbackSessionRef.current === session) {
              session.seekReady = true;
              rampAudioEnvelopeIn(audio, 0.016);
              scheduleSegmentEndTimer();
            }
          };
          audio.onseeked = settleRepeatSeek;
          if (seekSettleTimerRef.current !== null) {
            window.clearTimeout(seekSettleTimerRef.current);
          }
          seekSettleTimerRef.current = window.setTimeout(settleRepeatSeek, 450);
          try {
            audio.currentTime = session.startTime;
          } catch {
            settleRepeatSeek();
          }
          audio.playbackRate = playbackRateRef.current;
          audio
            .play()
            .then(() => {
              if (playbackSessionRef.current === session) {
                scheduleSegmentEndTimer();
                startStallWatchdog();
                if (rafIdRef.current === null) {
                  rafIdRef.current = window.requestAnimationFrame(syncPlaybackFrame);
                }
              }
            })
            .catch((err: unknown) => {
              if (playbackSessionRef.current !== session) return;
              const errName = err instanceof Error ? err.name : '';
              if (errName === 'NotAllowedError') {
                stopRaf();
                setIsPlaying(false);
              } else {
                recoverOrFallback(session.startTime);
              }
            });
          return;
        }

        stopRaf();
        const isBgHidden = typeof document !== 'undefined' && document.hidden;
        const willAutoAdvanceImmediately =
          isCumulativeRunning || isPageAutoListenRunning || isContinuousPlayRef.current;

        // Avoid tearing down the hardware audio session mid-transition when locked in background
        if (!(isBgHidden && willAutoAdvanceImmediately)) {
          // True fade-out BEFORE pausing so segment endings NEVER produce pops or clicks
          fadeOutAndPauseAudio(audio, 0.022);
        } else {
          // Keep session clean; next segment will immediately seek/swap src in ~20ms
          audio.pause();
        }
        setIsPlaying(false);
        lastActiveWordIndexRef.current = -1;
        lastAudioProgressRef.current = 0;
        setActiveWordIndex(-1);
        setAudioProgress(0);
        setCurrentRepeatNum(1);

        // Cumulative Sequential Linking engine takes priority when active
        if (cumulativeLoopRef.current.active && !cumulativeLoopRef.current.isPaused) {
          advanceCumulativeRef.current(session.cardIndex);
          return;
        }

        // Page Automatic Listening (lifts cards 1-by-1 bottom->top across the whole page, then slowly drops them back down)
        if (
          masteryLoopRef.current.phase === 'page_auto_listen' &&
          !masteryLoopRef.current.isListenPaused
        ) {
          advancePageAutoListenRef.current(session.cardIndex);
          return;
        }

        // Launch queued page mastery rewind right AFTER the page's final card finishes reciting
        if (triggerDeferredMasteryRewindIfPending(isBgHidden ? 30 : 160)) {
          return;
        }

        // Launch queued Spaced Repetition review right after the final card audio finishes
        if (triggerDeferredSrsIfPending(isBgHidden ? 30 : 140)) {
          return;
        }

        if (isContinuousPlayRef.current) {
          if (continuousAdvanceDelayRef.current !== null) {
            window.clearTimeout(continuousAdvanceDelayRef.current);
          }
          continuousAdvanceDelayRef.current = window.setTimeout(() => {
            continuousAdvanceDelayRef.current = null;
            if (isContinuousPlayRef.current) {
              advanceContinuousRef.current();
            }
          }, isBgHidden ? 20 : 110);
        }
      };

      const isReadyToCheckEnd = (
        session: NonNullable<typeof playbackSessionRef.current>,
        now: number
      ): boolean => {
        if (audio.seeking) return false;
        if (!session.seekReady) {
          // Accept seek as settled once currentTime lands within the target clip window
          // (handles VBR MP3 frame seeks that land slightly past startTime without deadlocking)
          if (now >= session.startTime - 0.35 && now <= session.endTime + 0.5) {
            session.seekReady = true;
          } else {
            return false;
          }
        }
        return true;
      };

      const syncPlaybackFrame = () => {
        const session = playbackSessionRef.current;
        if (!session || session !== sessionObj || audio.paused) return;

        const now = audio.currentTime;
        const duration =
          session.endTime < 9000
            ? Math.max(0.1, session.endTime - session.startTime)
            : Math.max(0.1, (audio.duration || 1) - session.startTime);

        if (isReadyToCheckEnd(session, now)) {
          const hasWords = Boolean(session.words && session.words.length > 0);
          if (hasWords && session.words) {
            let matchedIdx = -1;
            for (let i = 0; i < session.words.length; i++) {
              const ws = session.words[i].startTime ?? 0;
              if (now >= ws - 0.02) {
                matchedIdx = i;
              } else {
                break;
              }
            }
            if (matchedIdx === -1 && session.words.length > 0) {
              const firstEnd = session.words[0].endTime ?? 0.5;
              if (now <= firstEnd + 0.05) {
                matchedIdx = 0;
              }
            }
            // Only trigger a React state update when the active word genuinely changes
            if (matchedIdx !== -1 && matchedIdx !== lastActiveWordIndexRef.current) {
              lastActiveWordIndexRef.current = matchedIdx;
              setActiveWordIndex(matchedIdx);
            }
          } else {
            // Only update audioProgress coarsely (~4% steps) when no word timestamps exist
            const progress = Math.min(1, Math.max(0, (now - session.startTime) / duration));
            if (Math.abs(progress - lastAudioProgressRef.current) >= 0.04 || progress >= 0.99) {
              lastAudioProgressRef.current = progress;
              setAudioProgress(progress);
            }
          }

          if (session.endTime < 9000 && now >= session.endTime) {
            handleClipFinished();
            return;
          }
        }

        rafIdRef.current = window.requestAnimationFrame(syncPlaybackFrame);
      };

      const loadSourceWithWatchdog = (targetUrl: string, targetStart: number) => {
        if (playbackSessionRef.current !== sessionObj) return;
        clearPlaybackWatchdogs();
        audio.onloadedmetadata = null;
        audio.oncanplay = null;

        let started = false;
        const beginOnce = () => {
          if (started || playbackSessionRef.current !== sessionObj) return;
          started = true;
          audio.onloadedmetadata = null;
          audio.oncanplay = null;
          if (loadWatchdogTimerRef.current !== null) {
            window.clearTimeout(loadWatchdogTimerRef.current);
            loadWatchdogTimerRef.current = null;
          }
          startPlayback(targetStart);
        };

        audio.src = targetUrl;
        audio.onloadedmetadata = beginOnce;
        audio.oncanplay = beginOnce;
        audio.load();

        // If browser already resolved cached/blob metadata synchronously, start immediately
        if (audio.readyState >= 1) {
          beginOnce();
          return;
        }

        // Load watchdog: never let a silent network drop or stalled TCP socket freeze the card
        loadWatchdogTimerRef.current = window.setTimeout(() => {
          loadWatchdogTimerRef.current = null;
          if (started || playbackSessionRef.current !== sessionObj) return;
          audio.onloadedmetadata = null;
          audio.oncanplay = null;
          recoverOrFallback(targetStart);
        }, 4500);
      };

      const recoverOrFallback = (resumeFromTime?: number) => {
        const session = playbackSessionRef.current;
        if (!session || session !== sessionObj) return;

        // First attempt: clean reload of current source (fixes transient HTTP range/socket stalls)
        const attempts = session.recoveryAttempts ?? 0;
        if (attempts < 1 && !session.usedFallback) {
          session.recoveryAttempts = attempts + 1;
          const retryStart =
            resumeFromTime !== undefined && resumeFromTime >= session.startTime
              ? resumeFromTime
              : session.startTime;
          const isBlobOrLocal =
            session.url.startsWith('blob:') || session.url.startsWith('/');
          const retryUrl = isBlobOrLocal
            ? session.url
            : `${session.url}${session.url.includes('?') ? '&' : '?'}_r=${Date.now()}`;
          loadSourceWithWatchdog(retryUrl, retryStart);
          return;
        }

        // Second attempt: switch seamlessly to fallback audio source if available
        if (!session.usedFallback && session.fallback) {
          session.usedFallback = true;
          session.recoveryAttempts = 0;
          session.url = session.fallback.url;
          session.startTime = session.fallback.startTime;
          session.endTime = session.fallback.endTime;
          session.seekReady = false;
          loadSourceWithWatchdog(session.fallback.url, session.fallback.startTime);
          return;
        }

        // Final fallback: never leave the card stuck in a frozen loading/playing state
        handleUnrecoverableAudioFailure();
      };

      const startPlayback = (targetStart: number, isPlayRetry = false) => {
        if (playbackSessionRef.current !== sessionObj) return;
        stopRaf();
        cancelPendingFadePause(audio);
        resumeAudioContextIfNeeded();
        audio.playbackRate = playbackRateRef.current;

        // Clamp targetStart safely within known finite duration so seeking never deadlocks past EOF
        const clampedTargetStart =
          Number.isFinite(audio.duration) && audio.duration > 0.2
            ? Math.min(targetStart, Math.max(0, audio.duration - 0.15))
            : targetStart;

        const needsSeek =
          audio.readyState >= 1 && Math.abs(audio.currentTime - clampedTargetStart) > 0.05;

        if (needsSeek) {
          sessionObj.seekReady = false;
          // Mute cleanly BEFORE seeking, then open smoothly AFTER seek finishes -> zero seek clicks!
          muteAudioEnvelopeForSeek(audio);
          const settleSeek = () => {
            if (seekSettleTimerRef.current !== null) {
              window.clearTimeout(seekSettleTimerRef.current);
              seekSettleTimerRef.current = null;
            }
            if (playbackSessionRef.current === sessionObj) {
              sessionObj.seekReady = true;
              rampAudioEnvelopeIn(audio, 0.018);
              scheduleSegmentEndTimer();
            }
          };
          audio.onseeked = settleSeek;
          // Failsafe: if browser drops `seeked` on a remote MP3 range request, unmute & settle cleanly
          seekSettleTimerRef.current = window.setTimeout(settleSeek, 450);
          try {
            audio.currentTime = clampedTargetStart;
          } catch {
            settleSeek();
          }
        } else {
          sessionObj.seekReady = true;
          audio.onseeked = null;
        }

        audio
          .play()
          .then(() => {
            if (playbackSessionRef.current !== sessionObj) return;
            if (loadWatchdogTimerRef.current !== null && audio.readyState >= 2) {
              window.clearTimeout(loadWatchdogTimerRef.current);
              loadWatchdogTimerRef.current = null;
            }
            if (!needsSeek || sessionObj.seekReady) {
              rampAudioEnvelopeIn(audio, isMirAudio || clampedTargetStart > 0.05 ? 0.018 : 0.012);
            }
            setIsPlaying(true);
            if (rafIdRef.current !== null) {
              window.cancelAnimationFrame(rafIdRef.current);
              rafIdRef.current = null;
            }
            clearSegmentEndTimer();
            scheduleSegmentEndTimer();
            startStallWatchdog();

            const segDur =
              sessionObj.endTime < 9000
                ? Math.max(0.2, sessionObj.endTime - sessionObj.startTime)
                : Number.isFinite(audio.duration) && audio.duration > 0
                  ? audio.duration
                  : 0;
            if (segDur > 0) {
              updateMediaSessionPositionState(segDur, 0, audio.playbackRate);
            }
            resumePlaybackRafRef.current = () => {
              if (playbackSessionRef.current !== sessionObj || audio.paused) return;
              if (
                sessionObj.endTime < 9000 &&
                isReadyToCheckEnd(sessionObj, audio.currentTime) &&
                audio.currentTime >= sessionObj.endTime
              ) {
                handleClipFinished();
                return;
              }
              scheduleSegmentEndTimer();
              if (rafIdRef.current === null) {
                rafIdRef.current = window.requestAnimationFrame(syncPlaybackFrame);
              }
            };
            rafIdRef.current = window.requestAnimationFrame(syncPlaybackFrame);
          })
          .catch((err: unknown) => {
            if (playbackSessionRef.current !== sessionObj) return;
            const errName = err instanceof Error ? err.name : '';
            if (errName === 'NotAllowedError') {
              // Autoplay blocked without gesture: show paused cleanly so user tap plays immediately
              stopRaf();
              setIsPlaying(false);
              return;
            }
            if (errName === 'AbortError' && !isPlayRetry) {
              // Transient pause/play same-tick race on active session: retry once cleanly
              playRetryTimerRef.current = window.setTimeout(() => {
                playRetryTimerRef.current = null;
                if (playbackSessionRef.current === sessionObj) {
                  startPlayback(clampedTargetStart, true);
                }
              }, 70);
              return;
            }
            // Any other playback failure (NotSupportedError, stalled decode, etc.): auto-recover or fallback
            recoverOrFallback(clampedTargetStart);
          });
      };

      audio.ontimeupdate = () => {
        const session = playbackSessionRef.current;
        if (!session || session !== sessionObj || audio.paused) return;
        if (
          session.endTime < 9000 &&
          isReadyToCheckEnd(session, audio.currentTime) &&
          audio.currentTime >= session.endTime
        ) {
          handleClipFinished();
        }
      };

      audio.onwaiting = () => {
        if (playbackSessionRef.current !== sessionObj || audio.paused) return;
        // Ensure stall watchdog is running without resetting its stall counter on repeated waiting events
        if (stallWatchdogIntervalRef.current === null) {
          startStallWatchdog();
        }
      };

      audio.onstalled = () => {
        if (playbackSessionRef.current !== sessionObj || audio.paused) return;
        if (stallWatchdogIntervalRef.current === null) {
          startStallWatchdog();
        }
      };

      audio.onended = () => {
        handleClipFinished();
      };

      audio.onerror = () => {
        if (playbackSessionRef.current !== sessionObj) return;
        recoverOrFallback(sessionObj.startTime);
      };

      stopRaf();
      cancelPendingFadePause(audio);
      audio.onloadedmetadata = null;
      audio.oncanplay = null;
      audio.onseeked = null;
      muteAudioEnvelopeForSeek(audio);

      // Only reuse the current <audio> element in-place if the URL matches AND metadata is genuinely loaded without error
      const isReusableSameSource =
        audio.src === url && audio.readyState >= 1 && !audio.error;
      const isHidden = typeof document !== 'undefined' && document.hidden;

      // When switching segments within the SAME healthy audio file while locked/backgrounded,
      // skip pausing so the mobile OS audio session stays 100% uninterrupted!
      if (!isReusableSameSource || !isHidden) {
        audio.pause();
      }
      if (!isReusableSameSource) {
        if (safeStart === 0 && safeEnd >= 9000) {
          // Standalone Word-by-Word recorded Quran MP3: play directly inside user gesture with load watchdog
          audio.src = url;
          startPlayback(0);
          loadWatchdogTimerRef.current = window.setTimeout(() => {
            loadWatchdogTimerRef.current = null;
            if (
              playbackSessionRef.current === sessionObj &&
              audio.readyState < 2 &&
              audio.currentTime === 0
            ) {
              recoverOrFallback(0);
            }
          }, 4500);
        } else {
          loadSourceWithWatchdog(url, safeStart);
        }
      } else {
        startPlayback(safeStart);
      }
    },
    [clearPlaybackWatchdogs]
  );

  // Keep playbackRate synced live while playing & reschedule background segment timer
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
      resumePlaybackRafRef.current?.();
    }
    if (modalAudioRef.current) {
      modalAudioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Preload the next 2 standalone / El-Gamal Word-by-Word MP3s for zero-latency swiping
  useEffect(() => {
    if (
      mode !== 'word' ||
      (wordMushaf !== 'qurancdn_wbw' && wordMushaf !== 'hisham_al_gamal') ||
      items.length === 0
    ) {
      return;
    }
    const preloads: HTMLAudioElement[] = [];
    for (let offset = 0; offset <= 2; offset++) {
      const nextUrl = items[currentIndex + offset]?.audioUrl;
      if (nextUrl) {
        const a = new Audio();
        a.crossOrigin = 'anonymous';
        a.preload = 'auto';
        a.src = nextUrl;
        preloads.push(a);
      }
    }
    return () => {
      preloads.forEach((a) => {
        a.src = '';
      });
    };
  }, [mode, wordMushaf, items, currentIndex]);

  // Cleanup audio & cascade timers on unmount
  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) window.cancelAnimationFrame(rafIdRef.current);
      if (segmentEndTimerRef.current !== null) window.clearTimeout(segmentEndTimerRef.current);
      clearPlaybackWatchdogs();
      if (pageAutoListenTimerRef.current !== null) window.clearTimeout(pageAutoListenTimerRef.current);
      if (continuousAdvanceDelayRef.current !== null) window.clearTimeout(continuousAdvanceDelayRef.current);
      if (cumulativeDelayTimerRef.current !== null) window.clearTimeout(cumulativeDelayTimerRef.current);
      if (audioRef.current) audioRef.current.pause();
      if (modalAudioRef.current) modalAudioRef.current.pause();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (masteryTransitionTimerRef.current !== null) {
        window.clearTimeout(masteryTransitionTimerRef.current);
      }
      if (pendingSrsFallbackTimerRef.current !== null) {
        window.clearTimeout(pendingSrsFallbackTimerRef.current);
      }
      if (pendingMasteryRewindFallbackTimerRef.current !== null) {
        window.clearTimeout(pendingMasteryRewindFallbackTimerRef.current);
      }
      rewindTimersRef.current.forEach((id) => window.clearTimeout(id));
      setBackgroundSessionActive(false);
      setWakeLockActive(false);
      updateMediaSessionPlaybackState('none');
    };
  }, []);

  // Top revealed card item (from history) & Bottom active card item
  const topHistoryEntry = history.length > 0 ? history[history.length - 1] : null;
  const topCardItem =
    topHistoryEntry && items[topHistoryEntry.index] ? items[topHistoryEntry.index] : null;
  const activeCardItem = currentIndex < items.length ? items[currentIndex] : null;

  // Progressive Web Audio API silence analyzer for the active verse (highest priority) + upcoming 8 verses
  // Detects every true vocal pause in the reciter's MP3 waveform so segment text matches audio 100%
  const activeAyahNumber = activeCardItem?.ayahNumber ?? topCardItem?.ayahNumber ?? 1;
  useEffect(() => {
    if (!currentSurah) return;
    let cancelled = false;

    const targetAyahs = currentSurah.ayahs.filter(
      (a) =>
        a.number >= activeAyahNumber &&
        a.number <= activeAyahNumber + 8 &&
        a.words.length > 2 &&
        Boolean(a.audioUrl)
    );
    if (targetAyahs.length === 0) return;

    const analyzeOne = async (ayah: (typeof targetAyahs)[number]) => {
      const key = getAcousticCacheKey(readerId, ayah.audioUrl);
      const cached = getCachedAcousticPauses(readerId, ayah.audioUrl);
      if (cached !== undefined) {
        setAcousticPausesMap((prev) => (prev[key] !== undefined ? prev : { ...prev, [key]: cached }));
        return;
      }

      const detected = await analyzeAyahAcousticPauses(ayah, readerId);
      if (cancelled) return;

      if (detected) {
        setAcousticPausesMap((prev) => (prev[key] !== undefined ? prev : { ...prev, [key]: detected }));
      } else {
        setAcousticFailedKeys((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
      }
    };

    const runAnalysis = async () => {
      // Analyze the currently visible Ayah FIRST for sub-200ms responsiveness
      const first = targetAyahs[0];
      if (first) {
        await analyzeOne(first);
      }
      // Prefetch upcoming verses in parallel batches of 3 so every subsequent card is 0ms instant
      const rest = targetAyahs.slice(1);
      for (let i = 0; i < rest.length; i += 3) {
        if (cancelled) break;
        await Promise.allSettled(rest.slice(i, i + 3).map((ayah) => analyzeOne(ayah)));
      }
    };

    runAnalysis();
    return () => {
      cancelled = true;
    };
  }, [currentSurah, readerId, activeAyahNumber]);

  const activeAyahNumberRef = useRef(activeAyahNumber);
  activeAyahNumberRef.current = activeAyahNumber;
  const topAyahNumberRef = useRef<number | null>(null);
  topAyahNumberRef.current = topCardItem?.ayahNumber ?? null;

  const isActiveCardPreparing =
    (mode === 'word' && Boolean(activeCardItem?.isMirPending)) ||
    (mode === 'segment' && Boolean(activeCardItem?.isSegmentPending));

  // Proactively prefetch & align Sheikh Ibrahim Mir Mohammadi's verses (active + next 6)
  // Also preloads Mir Mohammadi fallback verses when Hisham Al-Gamal is selected on an unrecorded Surah/Ayah
  useEffect(() => {
    if (mode !== 'word' || !currentSurah) return;
    if (wordMushaf !== 'mir_mohammadi' && wordMushaf !== 'hisham_al_gamal') return;
    let cancelled = false;

    const upcoming = currentSurah.ayahs.filter((a) => {
      if (a.number < activeAyahNumber || a.number > activeAyahNumber + 6) return false;
      if (wordMushaf === 'hisham_al_gamal' && isHishamAlGamalAvailableForAyah(currentSurah.number, a.number)) {
        return false;
      }
      return true;
    });
    if (upcoming.length === 0) return;

    const getNeighborContext = (ayahNumber: number): MirNeighborContext => {
      const prev = currentSurah.ayahs.find((a) => a.number === ayahNumber - 1);
      const next = currentSurah.ayahs.find((a) => a.number === ayahNumber + 1);
      return {
        prevAyah: prev && prev.words.length > 0 ? { ayahNumber: prev.number, words: prev.words } : undefined,
        nextAyah: next && next.words.length > 0 ? { ayahNumber: next.number, words: next.words } : undefined,
      };
    };

    const prefetchMir = async () => {
      const activeTarget = upcoming[0];
      const restBatch = upcoming.slice(1, 5);

      const processAyah = async (ayah: Ayah) => {
        if (cancelled) return;
        const key = getMirVerseKey(currentSurah.number, ayah.number);
        const bundle = await loadMirMohammadiVerse(
          currentSurah.number,
          ayah.number,
          ayah.words,
          getNeighborContext(ayah.number)
        );
        if (cancelled) return;

        if (!bundle) {
          setMirFailedKeys((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
          return;
        }

        // Update strictly upcoming Ayahs directly without touching history or an active mastery loop.
        // Only re-anchor on initial reload when no difficult cards / mastery pass are in progress.
        const isActiveAyahMidReload =
          ayah.number === activeAyahNumberRef.current && topAyahNumberRef.current === ayah.number;
        const hasActiveMasteryProgress =
          masteryLoopRef.current.phase === 'page_auto_listen' ||
          masteryLoopRef.current.phase === 'srs_page_review' ||
          masteryLoopRef.current.passMistakeIndices.length > 0;
        const isSafeToUpdate =
          ayah.number >= activeAyahNumberRef.current &&
          (!isActiveAyahMidReload || !hasActiveMasteryProgress);

        if (isSafeToUpdate) {
          if (isActiveAyahMidReload && !hasActiveMasteryProgress) {
            pendingJumpAyahRef.current = ayah.number;
          }
          setMirChunksMap((prev) => {
            if (prev[key]) return prev;
            return { ...prev, [key]: bundle.chunks };
          });
        }
      };

      // Prioritize the active Ayah FIRST & ALONE so zero concurrent fetches or decodes delay initial playback!
      if (activeTarget) {
        await processAyah(activeTarget);
      }
      for (const ayah of restBatch) {
        if (cancelled) break;
        await new Promise<void>((resolve) => window.setTimeout(resolve, 60));
        if (cancelled) break;
        await processAyah(ayah);
      }
    };

    prefetchMir();
    return () => {
      cancelled = true;
    };
  }, [mode, wordMushaf, currentSurah, activeAyahNumber]);

  // Unified Word-by-Word audio player supporting Sheikh Ibrahim Mir Mohammadi, Sheikh Hisham Al-Gamal,
  // and standalone Quran.com WBW MP3s with instant streaming startup and zero-silence fallback
  const playWordAudio = useCallback(
    (item: FlattenedCardItem, idx: number) => {
      const token = ++wordPlayTokenRef.current;
      const surah = currentSurahRef.current;

      // Multi-clip custom merged card (Hisham Al-Gamal or QuranCDN WBW)
      if (item.wordAudioSequence && item.wordAudioSequence.length > 1) {
        playAudioSegment(
          item.wordAudioSequence[0],
          0,
          9999,
          undefined,
          idx,
          {
            url: item.fallbackAudioUrl,
            startTime: item.fallbackStartTime,
            endTime: item.fallbackEndTime,
          },
          item.wordAudioSequence
        );
        return;
      }

      // Sheikh Hisham Al-Gamal: direct same-origin boosted MP3 for every recorded word/chunk
      if (
        wordMushafRef.current === 'hisham_al_gamal' &&
        surah &&
        isHishamAlGamalAvailableForAyah(surah.number, item.ayahNumber) &&
        item.audioUrl?.startsWith('/api/elgamal/audio/')
      ) {
        playAudioSegment(item.audioUrl, 0, 9999, undefined, idx, {
          url: item.fallbackAudioUrl,
          startTime: item.fallbackStartTime,
          endTime: item.fallbackEndTime,
        });
        return;
      }

      const shouldUseMir =
        surah &&
        (wordMushafRef.current === 'mir_mohammadi' ||
          (wordMushafRef.current === 'hisham_al_gamal' &&
            !isHishamAlGamalAvailableForAyah(surah.number, item.ayahNumber)));

      if (shouldUseMir && surah) {
        const fallbackConfig = {
          url: item.fallbackAudioUrl || item.audioUrl,
          startTime: item.fallbackAudioUrl ? item.fallbackStartTime : 0,
          endTime: item.fallbackAudioUrl ? item.fallbackEndTime : 9999,
        };

        const resolveChunkTiming = (chunks: MirRecitationChunk[]) => {
          if (item.mirStartTime !== undefined && item.mirEndTime !== undefined) {
            return {
              startTime: item.mirStartTime,
              endTime: item.mirEndTime,
              sourceAyahNumber: item.mirSourceAyahNumber,
            };
          }
          const wIdx = item.wordIndexInAyah ?? 0;
          const match = chunks.find(
            (c) => wIdx >= c.startWordIndex && wIdx <= c.endWordIndex
          );
          return match || chunks[0];
        };

        // Always start playback SYNCHRONOUSLY inside the click/swipe gesture:
        // use RAM Blob URL if already warmed, otherwise stream immediately from same-origin
        // HTTP-Range proxy `/api/mir/audio/SSSAAA.mp3` while warming the Blob silently in background!
        const playResolvedMirTiming = (
          timing: { startTime: number; endTime: number; sourceAyahNumber?: number },
          ownBlobUrl?: string
        ) => {
          const srcAyah = timing.sourceAyahNumber ?? item.ayahNumber;
          const directBlob =
            srcAyah === item.ayahNumber && ownBlobUrl && ownBlobUrl.startsWith('blob:')
              ? ownBlobUrl
              : getCachedMirBlobUrl(surah.number, srcAyah);

          if (directBlob) {
            setProtectedMirBlobUrl(directBlob);
            playAudioSegment(
              directBlob,
              timing.startTime,
              timing.endTime,
              undefined,
              idx,
              fallbackConfig
            );
            return;
          }

          const streamUrl = getMirMohammadiVerseUrl(surah.number, srcAyah);
          playAudioSegment(
            streamUrl,
            timing.startTime,
            timing.endTime,
            undefined,
            idx,
            fallbackConfig
          );
          void ensureMirVerseBlobUrl(surah.number, srcAyah);
        };

        // INSTANT FAST PATH: chunk already carries exact start/end timestamps (from localStorage, RAM, or custom edit)
        // -> play synchronously with ZERO network await and ZERO startup hang!
        if (item.mirStartTime !== undefined && item.mirEndTime !== undefined) {
          playResolvedMirTiming({
            startTime: item.mirStartTime,
            endTime: item.mirEndTime,
            sourceAyahNumber: item.mirSourceAyahNumber,
          });
          return;
        }

        const cached = getCachedMirVerseBundle(surah.number, item.ayahNumber);
        if (cached) {
          const timing = resolveChunkTiming(cached.chunks);
          if (timing) {
            playResolvedMirTiming(timing, cached.blobUrl);
            return;
          }
        }

        const ayah = surah.ayahs.find((a) => a.number === item.ayahNumber);
        if (ayah) {
          const prevAyah = surah.ayahs.find((a) => a.number === ayah.number - 1);
          const nextAyah = surah.ayahs.find((a) => a.number === ayah.number + 1);
          loadMirMohammadiVerse(surah.number, item.ayahNumber, ayah.words, {
            prevAyah:
              prevAyah && prevAyah.words.length > 0
                ? { ayahNumber: prevAyah.number, words: prevAyah.words }
                : undefined,
            nextAyah:
              nextAyah && nextAyah.words.length > 0
                ? { ayahNumber: nextAyah.number, words: nextAyah.words }
                : undefined,
          }).then((bundle) => {
            if (wordPlayTokenRef.current !== token) return;
            if (bundle) {
              const isSafeToUpdate =
                ayah.number > activeAyahNumberRef.current ||
                (ayah.number === activeAyahNumberRef.current &&
                  topAyahNumberRef.current !== ayah.number);
              if (isSafeToUpdate) {
                const key = getMirVerseKey(surah.number, ayah.number);
                setMirChunksMap((prev) => (prev[key] ? prev : { ...prev, [key]: bundle.chunks }));
              }
              const timing = resolveChunkTiming(bundle.chunks);
              if (timing) {
                playResolvedMirTiming(timing, bundle.blobUrl);
                return;
              }
            }
            // Automatic fallback so no card is ever silent
            playAudioSegment(
              fallbackConfig.url,
              fallbackConfig.startTime,
              fallbackConfig.endTime,
              undefined,
              idx
            );
          });
          return;
        }
      }

      // Standalone Word-by-Word recorded Quran MP3 (https://audio.qurancdn.com/wbw/...)
      playAudioSegment(item.audioUrl, 0, 9999, undefined, idx, {
        url: item.fallbackAudioUrl,
        startTime: item.fallbackStartTime,
        endTime: item.fallbackEndTime,
      });
    },
    [playAudioSegment]
  );

  // Play the top revealed card (or active card if nothing revealed yet)
  const playCardItem = useCallback(
    (item: FlattenedCardItem, idx: number, playWholeSegmentIfWord = false) => {
      if (modeRef.current === 'word') {
        if (playWholeSegmentIfWord) {
          // Flipped back face: play the reciter's full vocal segment
          wordPlayTokenRef.current += 1;
          playAudioSegment(
            item.segmentAudioUrl || item.audioUrl,
            item.segmentStartTime ?? 0,
            item.segmentEndTime ?? 9999,
            item.segmentWords,
            idx
          );
        } else {
          // Front face in word mode: play active Word-by-Word Mushaf (Sheikh Ibrahim Mir Mohammadi / standalone WBW)
          playWordAudio(item, idx);
        }
      } else {
        wordPlayTokenRef.current += 1;
        playAudioSegment(item.audioUrl, item.startTime, item.endTime, item.segmentWords, idx);
      }
    },
    [playAudioSegment, playWordAudio]
  );

  // Build deterministic audio metadata for any card
  const buildCardSrsAudioMeta = useCallback(
    (cardItem: FlattenedCardItem, cardMode: CoreMode) => {
      const resolvedUrl =
        cardItem.audioUrl || cardItem.fallbackAudioUrl || cardItem.segmentAudioUrl;
      const resolvedStart = cardItem.audioUrl
        ? cardItem.startTime ?? 0
        : cardItem.fallbackAudioUrl
          ? cardItem.fallbackStartTime ?? 0
          : cardItem.segmentStartTime ?? 0;
      const resolvedEnd = cardItem.audioUrl
        ? cardItem.endTime ?? 9999
        : cardItem.fallbackAudioUrl
          ? cardItem.fallbackEndTime ?? 9999
          : cardItem.segmentEndTime ?? 9999;

      return {
        audioUrl: resolvedUrl,
        startTime: resolvedStart,
        endTime: resolvedEnd,
        mirStartTime: cardItem.mirStartTime,
        mirEndTime: cardItem.mirEndTime,
        mirSourceAyahNumber: cardItem.mirSourceAyahNumber,
        wordMushaf: cardMode === 'word' ? wordMushafRef.current : undefined,
      };
    },
    []
  );

  // Medium-speed card-by-card cascading rewind animation gliding OVER TOP of the bottom card stack
  const triggerCascadingRewind = useCallback(
    (
      entriesToRewind: HistoryEntry[],
      initialDragY = 72,
      customStaggerMs?: number,
      onComplete?: () => void,
      revertScore = false
    ) => {
      if (entriesToRewind.length === 0) {
        onComplete?.();
        return;
      }
      cancelCascadingRewind();
      stopAudio();
      setIsTopCardFlipped(false);
      setIsCascadingRewind(true);

      // When the user manually pulls back/undoes a card, cleanly revert its mastery score & pass mistake record
      if (revertScore) {
        const entriesWithPrevScore = entriesToRewind.filter(
          (e) => e.itemId && typeof e.prevScore === 'number'
        );
        if (entriesWithPrevScore.length > 0) {
          setProfile((prev) => {
            let next = prev;
            for (const entry of entriesWithPrevScore) {
              if (entry.itemId && typeof entry.prevScore === 'number') {
                next = setCardMasteryScore(next, entry.itemId, entry.prevScore);
              }
            }
            // Keep active page's live green-square percentage in جدول الصفحات synchronized on undo
            const curLoopForSync = masteryLoopRef.current;
            const allCardsForSync = itemsRef.current;
            const activePage = curLoopForSync.activePageNumber;
            if (
              currentSurah &&
              activePage !== null &&
              curLoopForSync.pageEndIndex !== null &&
              allCardsForSync.length > 0
            ) {
              const pStart = curLoopForSync.pageStartIndex;
              const pEnd = Math.min(curLoopForSync.pageEndIndex, allCardsForSync.length - 1);
              const pCount = Math.max(1, pEnd - pStart + 1);
              let gSum = 0;
              for (let i = pStart; i <= pEnd; i++) {
                const c = allCardsForSync[i];
                if (!c) continue;
                const sc = getCardMasteryScore(
                  next,
                  buildCardSrsId(currentSurah.number, c, modeRef.current)
                );
                if (sc > 0) gSum += sc;
              }
              const fCard = allCardsForSync[pStart];
              const lCard = allCardsForSync[pEnd];
              const pTxt = allCardsForSync
                .slice(pStart, Math.min(pEnd + 1, pStart + 3))
                .map((c) => c.text)
                .join(' ');
              next = upsertActiveMasteryPage(next, {
                surahId: currentSurah.number,
                surahName: currentSurah.name,
                mode: modeRef.current === 'word' ? 'word' : 'segment',
                wordMushaf: modeRef.current === 'word' ? wordMushafRef.current : undefined,
                pageNumber: activePage,
                startIndex: pStart,
                endIndex: pEnd,
                startAyah: fCard?.ayahNumber ?? 1,
                endAyah: lCard?.ayahNumber ?? fCard?.ayahNumber ?? 1,
                ayahCount: countUniqueAyahsInRange(allCardsForSync, pStart, pEnd),
                cardCount: pCount,
                previewText: pTxt || fCard?.text || '',
                greenSquaresCount: gSum,
                totalSquaresCount: pCount * CARD_MASTERY_MAX_SQUARES,
              });
            }
            return next;
          });
        }
        const rewoundIndices = new Set(entriesToRewind.map((e) => e.index));
        const curLoop = masteryLoopRef.current;
        if (curLoop.passMistakeIndices.some((idx) => rewoundIndices.has(idx))) {
          const cleanedLoop: MasteryLoopState = {
            ...curLoop,
            passMistakeIndices: curLoop.passMistakeIndices.filter((idx) => !rewoundIndices.has(idx)),
          };
          masteryLoopRef.current = cleanedLoop;
          setMasteryLoop(cleanedLoop);
        }
      }

      const stackHeight = cardStackRef.current?.clientHeight || 520;
      const dropY = Math.round(stackHeight / 2 + 23);
      const staggerMs =
        customStaggerMs ?? (entriesToRewind.length > 16 ? 140 : 230);
      const glideDurationMs = 380;
      const batchId = Date.now();

      const launchStep = (entry: HistoryEntry, stepIdx: number) => {
        const cardItem = itemsRef.current[entry.index];
        setHistory((prev) => (prev.length > 0 ? prev.slice(0, -1) : prev));

        if (cardItem) {
          const flyKey = `rewind-${batchId}-${stepIdx}-${entry.index}`;
          const startY =
            stepIdx === 0
              ? Math.min(Math.max(initialDragY, 40), Math.round(dropY * 0.72))
              : 0;

          setFlyingRewindCards((prev) => [
            ...prev,
            {
              key: flyKey,
              item: cardItem,
              startY,
              dropY,
              zIndex: 10 + stepIdx,
            },
          ]);

          const landTimer = window.setTimeout(() => {
            setCurrentIndex(entry.index);
            setFlyingRewindCards((prev) => prev.filter((f) => f.key !== flyKey));
            if (stepIdx === entriesToRewind.length - 1) {
              setIsCascadingRewind(false);
              onComplete?.();
            }
          }, glideDurationMs);
          rewindTimersRef.current.push(landTimer);
        } else {
          setCurrentIndex(entry.index);
          if (stepIdx === entriesToRewind.length - 1) {
            setIsCascadingRewind(false);
            onComplete?.();
          }
        }
      };

      // Launch first card synchronously for zero-frame-glitch handoff
      launchStep(entriesToRewind[0], 0);

      for (let stepIdx = 1; stepIdx < entriesToRewind.length; stepIdx++) {
        const entry = entriesToRewind[stepIdx];
        const launchTimer = window.setTimeout(() => {
          launchStep(entry, stepIdx);
        }, stepIdx * staggerMs);
        rewindTimersRef.current.push(launchTimer);
      }
    },
    [cancelCascadingRewind, stopAudio, currentSurah, buildCardSrsId]
  );

  // Animated cascading rewind specifically tuned for Cumulative Sequential Linking (1+2, 1+2+3...)
  const animateRewindForCumulativeLink = useCallback(
    (anchorStartIdx: number, onArrived: () => void) => {
      const safeTarget = Math.max(
        0,
        Math.min(anchorStartIdx, Math.max(0, itemsRef.current.length - 1))
      );

      // When running in background / phone screen locked, skip visual cascade animation
      // so audio linking continues instantaneously with zero background timer throttling
      if (typeof document !== 'undefined' && document.hidden) {
        cancelCascadingRewind();
        stopAudio();
        setIsTopCardFlipped(false);
        const cleanBgHistory: HistoryEntry[] =
          safeTarget > 0
            ? Array.from({ length: Math.min(safeTarget, 20) }, (_, i) => ({
                index: safeTarget - Math.min(safeTarget, 20) + i,
                status: 'correct' as const,
              }))
            : [];
        setHistory(cleanBgHistory);
        setCurrentIndex(safeTarget);
        setIsCascadingRewind(false);
        onArrived();
        return;
      }

      const curHistory = historyRef.current;

      // If anchor is within the last 8 contiguous history cards, rewind every card smoothly!
      const exactEntries: HistoryEntry[] = [];
      let matched = false;
      for (let i = curHistory.length - 1; i >= 0 && exactEntries.length < 9; i--) {
        exactEntries.push(curHistory[i]);
        if (curHistory[i].index === safeTarget) {
          matched = true;
          break;
        }
      }

      if (matched && exactEntries.length > 0 && exactEntries.length <= 8) {
        triggerCascadingRewind(
          exactEntries,
          16,
          exactEntries.length > 5 ? 105 : 145,
          onArrived
        );
        return;
      }

      // For longer multi-word blocks (>8 cards), cascade 5 crisp visual cards downward and land cleanly on safeTarget
      cancelCascadingRewind();
      stopAudio();
      setIsTopCardFlipped(false);
      setIsCascadingRewind(true);

      const allCards = itemsRef.current;
      const stackHeight = cardStackRef.current?.clientHeight || 520;
      const dropY = Math.round(stackHeight / 2 + 23);
      const glideDurationMs = 380;
      const staggerMs = 115;
      const batchId = Date.now();

      const recentVisualEntries = curHistory.slice(-4).reverse();
      const targetEntry: HistoryEntry = { index: safeTarget, status: 'correct' };
      const visualSteps: HistoryEntry[] = [
        ...recentVisualEntries.filter((e) => e.index !== safeTarget),
        targetEntry,
      ];

      const cleanTargetHistory: HistoryEntry[] =
        safeTarget > 0
          ? Array.from({ length: Math.min(safeTarget, 20) }, (_, i) => ({
              index: safeTarget - Math.min(safeTarget, 20) + i,
              status: 'correct' as const,
            }))
          : [];

      const launchVisualStep = (entry: HistoryEntry, stepIdx: number) => {
        const cardItem = allCards[entry.index];
        const isLast = stepIdx === visualSteps.length - 1;

        if (isLast) {
          setHistory(cleanTargetHistory);
        } else {
          setHistory((prev) => (prev.length > 0 ? prev.slice(0, -1) : prev));
        }

        if (cardItem) {
          const flyKey = `cum-rewind-${batchId}-${stepIdx}-${entry.index}`;
          setFlyingRewindCards((prev) => [
            ...prev,
            {
              key: flyKey,
              item: cardItem,
              startY: stepIdx === 0 ? 16 : 0,
              dropY,
              zIndex: 12 + stepIdx,
            },
          ]);
          const landTimer = window.setTimeout(() => {
            setCurrentIndex(isLast ? safeTarget : entry.index);
            setFlyingRewindCards((prev) => prev.filter((f) => f.key !== flyKey));
            if (isLast) {
              setIsCascadingRewind(false);
              onArrived();
            }
          }, glideDurationMs);
          rewindTimersRef.current.push(landTimer);
        } else if (isLast) {
          setCurrentIndex(safeTarget);
          setIsCascadingRewind(false);
          onArrived();
        }
      };

      launchVisualStep(visualSteps[0], 0);
      for (let stepIdx = 1; stepIdx < visualSteps.length; stepIdx++) {
        const launchTimer = window.setTimeout(() => {
          launchVisualStep(visualSteps[stepIdx], stepIdx);
        }, stepIdx * staggerMs);
        rewindTimersRef.current.push(launchTimer);
      }
    },
    [triggerCascadingRewind, cancelCascadingRewind, stopAudio]
  );

  // Smoothly rewind/jump back to a specific card index (used by the 5-card 100% mastery loop & group spaced repetition)
  const historyRef = useRef<HistoryEntry[]>(history);
  historyRef.current = history;

  // Slow, smooth downward cascading rewind for an entire Mushaf page
  // Returns all cards of the page gracefully from top back down to the bottom stack (pageStartIdx)
  const triggerSlowPageRewind = useCallback(
    (pageStartIdx: number, pageEndIdx: number, onComplete?: () => void) => {
      cancelCascadingRewind();
      stopAudio();
      setIsTopCardFlipped(false);
      setIsPeeking(false);
      setIsCascadingRewind(true);

      const allCards = itemsRef.current;
      const safeStart = Math.max(0, Math.min(pageStartIdx, Math.max(0, allCards.length - 1)));
      const safeEnd = Math.max(safeStart, Math.min(pageEndIdx, Math.max(0, allCards.length - 1)));

      // When screen is locked / app in background, reset directly without slow visual cascade
      if (typeof document !== 'undefined' && document.hidden) {
        setHistory([]);
        setCurrentIndex(safeStart);
        setIsCascadingRewind(false);
        onComplete?.();
        return;
      }

      const span = safeEnd - safeStart + 1;

      // Build descending card indices from top of page back down to card 1 of the page
      // Cap visual cards to 8 evenly spaced steps for long pages so the slow animation stays rhythmic (~2.2s)
      const visualIndices: number[] = [];
      if (span <= 8) {
        for (let idx = safeEnd; idx >= safeStart; idx--) {
          visualIndices.push(idx);
        }
      } else {
        const visualCount = 8;
        for (let step = 0; step < visualCount; step++) {
          const ratio = step / (visualCount - 1);
          const idx = Math.round(safeEnd - ratio * (safeEnd - safeStart));
          if (visualIndices.length === 0 || visualIndices[visualIndices.length - 1] !== idx) {
            visualIndices.push(idx);
          }
        }
        if (visualIndices[visualIndices.length - 1] !== safeStart) {
          visualIndices[visualIndices.length - 1] = safeStart;
        }
      }

      if (visualIndices.length === 0) {
        setHistory([]);
        setCurrentIndex(safeStart);
        setIsCascadingRewind(false);
        onComplete?.();
        return;
      }

      const stackHeight = cardStackRef.current?.clientHeight || 520;
      const dropY = Math.round(stackHeight / 2 + 23);
      const glideDurationMs = 580; // Deliberately slow, smooth downward glide
      const staggerMs = visualIndices.length <= 5 ? 230 : 195;
      const batchId = Date.now();

      const launchStep = (cardIdx: number, stepIdx: number) => {
        const isLast = stepIdx === visualIndices.length - 1;
        const cardItem = allCards[cardIdx];

        if (isLast) {
          setHistory([]);
        } else {
          setHistory((prev) => (prev.length > 0 ? prev.slice(0, -1) : []));
        }

        if (cardItem) {
          const flyKey = `page-slow-rewind-${batchId}-${stepIdx}-${cardIdx}`;
          setFlyingRewindCards((prev) => [
            ...prev,
            {
              key: flyKey,
              item: cardItem,
              startY: stepIdx === 0 ? 12 : 0,
              dropY,
              zIndex: 12 + stepIdx,
              durationMs: glideDurationMs,
            },
          ]);

          const landTimer = window.setTimeout(() => {
            setCurrentIndex(isLast ? safeStart : cardIdx);
            setFlyingRewindCards((prev) => prev.filter((f) => f.key !== flyKey));
            if (isLast) {
              setHistory([]);
              setCurrentIndex(safeStart);
              setIsCascadingRewind(false);
              onComplete?.();
            }
          }, glideDurationMs);
          rewindTimersRef.current.push(landTimer);
        } else if (isLast) {
          setHistory([]);
          setCurrentIndex(safeStart);
          setIsCascadingRewind(false);
          onComplete?.();
        }
      };

      launchStep(visualIndices[0], 0);
      for (let stepIdx = 1; stepIdx < visualIndices.length; stepIdx++) {
        const launchTimer = window.setTimeout(() => {
          launchStep(visualIndices[stepIdx], stepIdx);
        }, stepIdx * staggerMs);
        rewindTimersRef.current.push(launchTimer);
      }
    },
    [cancelCascadingRewind, stopAudio]
  );

  const rewindToIndexSmoothly = useCallback(
    (targetIndex: number, delayMs = 420) => {
      if (masteryTransitionTimerRef.current !== null) {
        window.clearTimeout(masteryTransitionTimerRef.current);
      }
      isMasteryTransitioningRef.current = true;

      masteryTransitionTimerRef.current = window.setTimeout(() => {
        masteryTransitionTimerRef.current = null;
        isMasteryTransitioningRef.current = false;

        const curHistory = historyRef.current;
        const safeTarget = Math.max(0, Math.min(targetIndex, Math.max(0, itemsRef.current.length - 1)));

        const entriesToRewind: HistoryEntry[] = [];
        let matchedTarget = false;
        for (let i = curHistory.length - 1; i >= 0 && entriesToRewind.length < 11; i--) {
          entriesToRewind.push(curHistory[i]);
          if (curHistory[i].index === safeTarget) {
            matchedTarget = true;
            break;
          }
        }

        if (matchedTarget && entriesToRewind.length > 0 && entriesToRewind.length <= 10) {
          triggerCascadingRewind(entriesToRewind, 18, entriesToRewind.length > 6 ? 120 : 170);
          return;
        }

        stopAudio();
        setIsTopCardFlipped(false);
        setCurrentIndex(safeTarget);
        setHistory([]);
      }, delayMs);
    },
    [triggerCascadingRewind, stopAudio]
  );

  // Medium-speed smooth bottom-to-top cascading card pull to start a Spaced Repetition group review
  const triggerBottomToTopGroupPull = useCallback(
    (targetIndex: number, groupEndIndex?: number) => {
      cancelCascadingRewind();
      stopAudio();
      setIsTopCardFlipped(false);
      setIsPeeking(false);

      const allCards = itemsRef.current;
      const safeTarget = Math.max(0, Math.min(targetIndex, Math.max(0, allCards.length - 1)));
      const safeEnd = Math.max(
        safeTarget,
        Math.min(groupEndIndex ?? safeTarget + 3, Math.max(0, allCards.length - 1))
      );

      const stackEl = cardStackRef.current;
      const topEl = topSlotRef.current;
      const bottomEl = bottomSlotRef.current;
      const stackRect = stackEl?.getBoundingClientRect();
      const topRect = topEl?.getBoundingClientRect();
      const bottomRect = bottomEl?.getBoundingClientRect();

      const fallbackHeight = Math.round(((stackEl?.clientHeight || 520) - 8) / 2);
      const startTop =
        stackRect && bottomRect ? bottomRect.top - stackRect.top : fallbackHeight + 17;
      const travelY =
        topRect && bottomRect ? topRect.top - bottomRect.top : -(fallbackHeight + 26);
      const height = bottomRect?.height || fallbackHeight;

      const glideDurationMs = 460;
      const staggerMs = 135;
      const batchId = Date.now();

      isMasteryTransitioningRef.current = true;
      setIsCascadingRewind(true);

      // Case A: Pull the 4 cards immediately preceding the group bottom-to-top so card `safeTarget` rises cleanly into the bottom slot
      if (safeTarget > 0) {
        const pullCount = Math.min(4, safeTarget);
        const firstPulledIdx = safeTarget - pullCount;
        const baseHistoryStart = Math.max(0, firstPulledIdx - 16);
        const baseHistory: HistoryEntry[] = Array.from(
          { length: firstPulledIdx - baseHistoryStart },
          (_, i) => ({
            index: baseHistoryStart + i,
            status: 'correct' as const,
          })
        );

        setHistory(baseHistory);
        setCurrentIndex(safeTarget);

        const launchPullStep = (stepIdx: number) => {
          const pulledIdx = firstPulledIdx + stepIdx;
          const cardItem = allCards[pulledIdx];
          if (!cardItem) {
            if (stepIdx === pullCount - 1) {
              setIsCascadingRewind(false);
              isMasteryTransitioningRef.current = false;
            }
            return;
          }

          const flyKey = `srs-up-${batchId}-${stepIdx}-${pulledIdx}`;
          setFlyingUpwardCards((prev) => [
            ...prev,
            {
              key: flyKey,
              item: cardItem,
              startTop,
              travelY,
              height,
              durationMs: glideDurationMs,
              zIndex: 20 + stepIdx,
            },
          ]);

          const landTimer = window.setTimeout(() => {
            skipTopEntryAnimIdRef.current = cardItem.id;
            setHistory((prev) => [...prev, { index: pulledIdx, status: 'correct' as const }]);
            setFlyingUpwardCards((prev) => prev.filter((f) => f.key !== flyKey));
            if (stepIdx === pullCount - 1) {
              setIsCascadingRewind(false);
              isMasteryTransitioningRef.current = false;
            }
          }, glideDurationMs);
          rewindTimersRef.current.push(landTimer);
        };

        launchPullStep(0);
        for (let stepIdx = 1; stepIdx < pullCount; stepIdx++) {
          const launchTimer = window.setTimeout(() => {
            launchPullStep(stepIdx);
          }, stepIdx * staggerMs);
          rewindTimersRef.current.push(launchTimer);
        }
        return;
      }

      // Case B: Group starts at index 0 — pull 4 visual cards bottom-to-top while landing cleanly on index 0
      const visualIndices: number[] = [];
      const maxSpan = Math.min(4, Math.max(1, safeEnd - safeTarget + 1));
      for (let i = maxSpan - 1; i >= 0; i--) {
        if (allCards[safeTarget + i]) {
          visualIndices.push(safeTarget + i);
        }
      }
      if (visualIndices.length === 0) {
        setHistory([]);
        setCurrentIndex(0);
        setIsCascadingRewind(false);
        isMasteryTransitioningRef.current = false;
        return;
      }

      setHistory([]);
      setCurrentIndex(0);

      const launchZeroStep = (stepIdx: number) => {
        const pulledIdx = visualIndices[stepIdx];
        const cardItem = allCards[pulledIdx];
        const flyKey = `srs-up0-${batchId}-${stepIdx}-${pulledIdx}`;
        setFlyingUpwardCards((prev) => [
          ...prev,
          {
            key: flyKey,
            item: cardItem,
            startTop,
            travelY,
            height,
            durationMs: glideDurationMs,
            zIndex: 20 + stepIdx,
            fadeOutAtTop: true,
          },
        ]);

        const landTimer = window.setTimeout(() => {
          setFlyingUpwardCards((prev) => prev.filter((f) => f.key !== flyKey));
          if (stepIdx === visualIndices.length - 1) {
            setIsCascadingRewind(false);
            isMasteryTransitioningRef.current = false;
          }
        }, glideDurationMs);
        rewindTimersRef.current.push(landTimer);
      };

      launchZeroStep(0);
      for (let stepIdx = 1; stepIdx < visualIndices.length; stepIdx++) {
        const launchTimer = window.setTimeout(() => {
          launchZeroStep(stepIdx);
        }, stepIdx * staggerMs);
        rewindTimersRef.current.push(launchTimer);
      }
    },
    [cancelCascadingRewind, stopAudio]
  );

  // Wire deferred SRS page launcher so audio completion fires cleanly
  useEffect(() => {
    launchPendingSrsGroupRef.current = (pending: PendingSrsLaunch) => {
      const resolvedPage =
        pending.dueGroup.pageNumber ?? itemsRef.current[pending.safeStart]?.pageNumber ?? null;
      setMasteryLoop({
        ...createFreshMasteryLoop(pending.safeStart, resolvedPage, pending.safeEnd),
        phase: 'srs_page_review',
        reviewingGroupId: pending.dueGroup.id,
        returnAfterReviewIndex: pending.resumeIdx,
        returnAfterReviewPageNumber: pending.resumePageNumber,
      });
      showToast(pending.toastMessage, pending.toastTone);
      triggerBottomToTopGroupPull(pending.safeStart, pending.safeEnd);
    };
  }, [showToast, triggerBottomToTopGroupPull]);

  // Wire deferred mastery rewind launcher so page rewinds wait until the page's final card finishes reciting
  useEffect(() => {
    launchPendingMasteryRewindRef.current = (pending: PendingMasteryRewind) => {
      if (pending.toastMessage) {
        showToast(pending.toastMessage, pending.toastTone);
      }
      if (pending.slowPageRewind && pending.pageEndIndex !== undefined) {
        triggerSlowPageRewind(pending.targetIndex, pending.pageEndIndex, pending.onComplete);
      } else {
        rewindToIndexSmoothly(pending.targetIndex, 140);
      }
    };
  }, [showToast, triggerSlowPageRewind, rewindToIndexSmoothly]);

  // Handle swiping the active bottom card with the Page-by-Page 100% Automatic Mastery System
  const handleSwipe = useCallback(
    (direction: 'up' | 'down' | 'left' | 'right', isAutomated = false) => {
      if (isCascadingRewind || isMasteryTransitioningRef.current) return;
      if (isForwardGlidingRef.current) {
        cancelForwardGlide();
      }
      if (!activeCardItem || !currentSurah || isActiveCardPreparing) return;

      if (!isAutomated) {
        unlockBackgroundAudio();
      }

      // Manual swipe cleanly exits automated Cumulative Sequential Linking so user stays in control
      if (!isAutomated && cumulativeLoopRef.current.active) {
        stopCumulativeLoop();
      }

      // If a page mastery rewind was queued waiting for the final card's recitation to finish, launch it cleanly now
      if (pendingMasteryRewindRef.current) {
        const pendingRewind = pendingMasteryRewindRef.current;
        clearPendingMasteryRewind();
        launchPendingMasteryRewindRef.current(pendingRewind);
        return;
      }

      clearPendingSrsLaunch();

      const loop = masteryLoopRef.current;
      // Never allow manual swiping while waiting for user to tap "البدء في الصفحة التالية"
      if (!isAutomated && autoSmartReview && loop.phase === 'page_completed') {
        return;
      }

      const status: 'correct' | 'incorrect' = direction === 'left' ? 'incorrect' : 'correct';
      const swipedIndex = currentIndex;
      const swipedItem = activeCardItem;
      const allCards = itemsRef.current;

      const isPageAutoListen =
        isAutomated &&
        autoSmartReview &&
        !cumulativeLoopRef.current.active &&
        loop.phase === 'page_auto_listen';

      const activePageNum = loop.activePageNumber ?? swipedItem.pageNumber;
      const pageStartIdx =
        loop.phase === 'srs_page_review'
          ? loop.pageStartIndex
          : findPageStartIndex(allCards, activePageNum);
      const pageEndIdx =
        loop.phase === 'srs_page_review' && loop.pageEndIndex !== null
          ? loop.pageEndIndex
          : findPageEndIndex(allCards, activePageNum);

      // Hold index on the final card of the page so next-page cards NEVER appear prematurely!
      const isLastCardOfActivePage = swipedIndex >= pageEndIdx;
      const holdIndexAtPageEnd =
        autoSmartReview &&
        !isContinuousPlayRef.current &&
        !cumulativeLoopRef.current.active &&
        (isPageAutoListen || loop.phase === 'page_practice' || loop.phase === 'srs_page_review') &&
        isLastCardOfActivePage;

      const cardItemId = buildCardSrsId(currentSurah.number, swipedItem, mode);
      const shouldUpdateCardScore =
        autoSmartReview &&
        !isPageAutoListen &&
        !isContinuousPlayRef.current &&
        !cumulativeLoopRef.current.active;
      const prevCardScore = shouldUpdateCardScore
        ? getCardMasteryScore(profileRef.current, cardItemId)
        : undefined;

      setHistory((prev) => [
        ...prev,
        {
          index: swipedIndex,
          status,
          itemId: shouldUpdateCardScore ? cardItemId : undefined,
          prevScore: prevCardScore,
        },
      ]);
      if (!holdIndexAtPageEnd) {
        setCurrentIndex((prev) => prev + 1);
      }
      setIsTopCardFlipped(false);
      setIsPeeking(false);

      // Play audio for the just-revealed card
      if (mode === 'word') {
        playWordAudio(swipedItem, swipedIndex);
      } else {
        wordPlayTokenRef.current += 1;
        playAudioSegment(
          swipedItem.audioUrl,
          swipedItem.startTime,
          swipedItem.endTime,
          swipedItem.segmentWords,
          swipedIndex
        );
      }

      const cardHasAudio =
        mode === 'word'
          ? wordMushafRef.current === 'mir_mohammadi' ||
            Boolean(swipedItem.audioUrl || swipedItem.fallbackAudioUrl)
          : Boolean(swipedItem.audioUrl);

      const queueDeferredMasteryRewind = (pending: PendingMasteryRewind) => {
        pendingMasteryRewindRef.current = pending;
        if (!cardHasAudio) {
          pendingMasteryRewindFallbackTimerRef.current = window.setTimeout(() => {
            const p = pendingMasteryRewindRef.current;
            if (p && p.expectedCardIndex === pending.expectedCardIndex) {
              pendingMasteryRewindRef.current = null;
              pendingMasteryRewindFallbackTimerRef.current = null;
              launchPendingMasteryRewindRef.current(p);
            }
          }, 420);
        }
      };

      // If automated Cumulative Linking plays a card with no audio, still advance cleanly
      if (
        isAutomated &&
        cumulativeLoopRef.current.active &&
        !cumulativeLoopRef.current.isPaused &&
        !cardHasAudio
      ) {
        if (cumulativeDelayTimerRef.current !== null) {
          window.clearTimeout(cumulativeDelayTimerRef.current);
        }
        cumulativeDelayTimerRef.current = window.setTimeout(() => {
          cumulativeDelayTimerRef.current = null;
          if (cumulativeLoopRef.current.active && !cumulativeLoopRef.current.isPaused) {
            advanceCumulativeRef.current(swipedIndex);
          }
        }, 650);
      }

      // During Automatic Page Listening ('page_auto_listen'), do NOT record mistakes/stats — only recite & advance
      if (isPageAutoListen) {
        if (!cardHasAudio) {
          if (pageAutoListenTimerRef.current !== null) {
            window.clearTimeout(pageAutoListenTimerRef.current);
          }
          pageAutoListenTimerRef.current = window.setTimeout(() => {
            pageAutoListenTimerRef.current = null;
            if (
              masteryLoopRef.current.phase === 'page_auto_listen' &&
              !masteryLoopRef.current.isListenPaused
            ) {
              advancePageAutoListenRef.current(swipedIndex);
            }
          }, 680);
        }
        return;
      }

      // Record individual card progress strictly scoped to current SRS mode ('word' vs 'segment')
      const audioMeta = buildCardSrsAudioMeta(swipedItem, srsMode);
      const effectiveStatus: 'correct' | 'incorrect' = autoSmartReview ? status : 'correct';
      let nextProfile = recordMemorizationReview(profileRef.current, {
        surahId: currentSurah.number,
        surahName: currentSurah.name,
        totalAyahs: currentSurah.ayahs.length,
        ayahNumber: swipedItem.ayahNumber,
        pageNumber: swipedItem.pageNumber,
        mode: srsMode,
        itemId: cardItemId,
        text: swipedItem.text,
        textTajweed: swipedItem.textTajweed,
        ...audioMeta,
        outcome: effectiveStatus,
        updateCardScore: shouldUpdateCardScore,
      });

      // If Automatic Mastery is turned off, or during Continuous / Cumulative auto-play, allow smooth free flow
      if (!autoSmartReview || isContinuousPlayRef.current || cumulativeLoopRef.current.active) {
        setProfile(nextProfile);
        return;
      }

      const nextCardScore = getCardMasteryScore(nextProfile, cardItemId);

      // Helper to build a short preview string for the saved page entry
      const buildRangePreview = (startIdx: number, endIdx: number): string => {
        const txt = allCards
          .slice(startIdx, Math.min(endIdx + 1, startIdx + 3))
          .map((c) => c.text)
          .join(' ');
        return txt || swipedItem.text;
      };

      // Live Green-Squares Mastery Calculation across the entire active page (0%..100%)
      const pageSize = Math.max(1, pageEndIdx - pageStartIdx + 1);
      const pageAyahCountNow = countUniqueAyahsInRange(allCards, pageStartIdx, pageEndIdx);
      let unmasteredCardsCount = 0;
      let redCardsCount = 0;
      let totalGreenSquares = 0;

      for (let i = pageStartIdx; i <= pageEndIdx; i++) {
        const card = allCards[i];
        if (!card) continue;
        const score = getCardMasteryScore(
          nextProfile,
          buildCardSrsId(currentSurah.number, card, mode)
        );
        if (score < CARD_MASTERY_MAX_SQUARES) {
          unmasteredCardsCount += 1;
        }
        if (score < 0) {
          redCardsCount += 1;
        }
        if (score > 0) {
          totalGreenSquares += score;
        }
      }

      const pageTotalSquares = pageSize * CARD_MASTERY_MAX_SQUARES;
      const pageMasteryPct = Math.round((totalGreenSquares / pageTotalSquares) * 100);

      // Immediately persist the active page + its live green-square percentage in جدول الصفحات on EVERY swipe!
      nextProfile = upsertActiveMasteryPage(nextProfile, {
        surahId: currentSurah.number,
        surahName: currentSurah.name,
        mode: mode === 'word' ? 'word' : 'segment',
        wordMushaf: mode === 'word' ? wordMushafRef.current : undefined,
        pageNumber: activePageNum,
        startIndex: pageStartIdx,
        endIndex: pageEndIdx,
        startAyah: allCards[pageStartIdx]?.ayahNumber ?? swipedItem.ayahNumber,
        endAyah: allCards[pageEndIdx]?.ayahNumber ?? swipedItem.ayahNumber,
        ayahCount: pageAyahCountNow,
        cardCount: pageSize,
        previewText: buildRangePreview(pageStartIdx, pageEndIdx),
        greenSquaresCount: totalGreenSquares,
        totalSquaresCount: pageTotalSquares,
      });
      setProfile(nextProfile);

      const isSrsReviewPass = loop.phase === 'srs_page_review';
      const nextPassMistakes =
        status === 'incorrect' && !loop.passMistakeIndices.includes(swipedIndex)
          ? [...loop.passMistakeIndices, swipedIndex]
          : loop.passMistakeIndices;

      // Still inside the active page before its final card
      if (!isLastCardOfActivePage) {
        const updatedLoop: MasteryLoopState = {
          ...loop,
          phase: isSrsReviewPass ? 'srs_page_review' : 'page_practice',
          activePageNumber: activePageNum,
          pageStartIndex: pageStartIdx,
          pageEndIndex: pageEndIdx,
          passMistakeIndices: nextPassMistakes,
        };
        masteryLoopRef.current = updatedLoop;
        setMasteryLoop(updatedLoop);
        if (status === 'incorrect') {
          const msg =
            nextCardScore < 0
              ? `للمراجعة (${toArabicDigits(Math.abs(nextCardScore))}/٥ مربعات حمراء)`
              : nextCardScore > 0
                ? `تم خصم مربع أخضر (${toArabicDigits(nextCardScore)}/٥)`
                : 'تم تصفير المربعات الخضراء — يحتاج مراجعة';
          showToast(msg, 'warning');
        }
        return;
      }

      // Reached the FINAL card of the active page!
      // Rule 1: If ANY card does NOT have all 5 green squares yet (or had a left swipe in this pass),
      // drop ALL cards of the page slowly downward and restart from card 1 until 100% (5/5 green squares)!
      if (unmasteredCardsCount > 0 || nextPassMistakes.length > 0) {
        const resetLoop: MasteryLoopState = {
          ...loop,
          phase: isSrsReviewPass ? 'srs_page_review' : 'page_practice',
          activePageNumber: activePageNum,
          pageStartIndex: pageStartIdx,
          pageEndIndex: pageEndIdx,
          passMistakeIndices: [],
          passTotalMistakesSoFar: loop.passTotalMistakesSoFar + nextPassMistakes.length,
        };
        masteryLoopRef.current = resetLoop;
        setMasteryLoop(resetLoop);

        const rewindMsg =
          redCardsCount > 0 || nextPassMistakes.length > 0
            ? `توجد كروت تحتاج مراجعة في صفحة ${toArabicDigits(activePageNum)} (إتقان ${toArabicDigits(pageMasteryPct)}٪) — إعادة الصفحة حتى تكتمل ٥ مربعات خضراء لكل كارت`
            : `أحسنت! وصل إتقان صفحة ${toArabicDigits(activePageNum)} إلى ${toArabicDigits(pageMasteryPct)}٪ — إعادة الصفحة لإكمال المربعات الخضراء الخمسة (١٠٠٪)`;

        queueDeferredMasteryRewind({
          targetIndex: pageStartIdx,
          pageEndIndex: pageEndIdx,
          slowPageRewind: true,
          expectedCardIndex: swipedIndex,
          toastMessage: rewindMsg,
          toastTone: redCardsCount > 0 || nextPassMistakes.length > 0 ? 'warning' : 'info',
        });
        return;
      }

      // Rule 2: 100% MASTERY ACHIEVED ON THIS PAGE!
      // Save the page to جدول الصفحات for Spaced Repetition with its Ayah count & audio segments count!
      const firstCard = allCards[pageStartIdx];
      const lastCard = allCards[pageEndIdx];
      const pageCardCount = Math.max(1, pageEndIdx - pageStartIdx + 1);
      const pageAyahCount = countUniqueAyahsInRange(allCards, pageStartIdx, pageEndIdx);

      const { profile: profileWithPage, group: savedPage } = recordGroupMastery(nextProfile, {
        groupId: isSrsReviewPass ? loop.reviewingGroupId || undefined : undefined,
        surahId: currentSurah.number,
        surahName: currentSurah.name,
        mode: mode === 'word' ? 'word' : 'segment',
        wordMushaf: mode === 'word' ? wordMushafRef.current : undefined,
        groupKind: 'page',
        pageNumber: activePageNum,
        needsMoreRepetition: isSrsReviewPass ? undefined : loop.passTotalMistakesSoFar > 0,
        startIndex: pageStartIdx,
        endIndex: pageEndIdx,
        startAyah: firstCard?.ayahNumber ?? swipedItem.ayahNumber,
        endAyah: lastCard?.ayahNumber ?? swipedItem.ayahNumber,
        ayahCount: pageAyahCount,
        cardCount: pageCardCount,
        previewText: buildRangePreview(pageStartIdx, pageEndIdx),
        hadMistakesInSession: isSrsReviewPass ? loop.passTotalMistakesSoFar > 0 : false,
      });
      setProfile(profileWithPage);

      if (isSrsReviewPass) {
        const returnIdx = loop.returnAfterReviewIndex ?? pageStartIdx;
        const returnPageNum =
          loop.returnAfterReviewPageNumber ??
          allCards[returnIdx]?.pageNumber ??
          activePageNum;
        const returnPageStart = findPageStartIndex(allCards, returnPageNum);
        const returnPageEnd = findPageEndIndex(allCards, returnPageNum);

        const doneReviewLoop = createFreshMasteryLoop(returnPageStart, returnPageNum, returnPageEnd);
        masteryLoopRef.current = doneReviewLoop;
        setMasteryLoop(doneReviewLoop);

        queueDeferredMasteryRewind({
          targetIndex: returnPageStart,
          pageEndIndex: pageEndIdx,
          slowPageRewind: true,
          expectedCardIndex: swipedIndex,
          toastMessage: `أتممت مراجعة صفحة ${toArabicDigits(activePageNum)} بنسبة ١٠٠٪ · الموعد القادم بعد ${formatRelativeInterval(savedPage.intervalMinutes)}`,
          toastTone: 'success',
        });
        return;
      }

      // Compute the next page in this Surah (if any) and enter 'page_completed' awaiting user tap on "البدء في الصفحة التالية"
      const nextCardAfterPage = allCards[pageEndIdx + 1];
      const nextPageNum = nextCardAfterPage ? nextCardAfterPage.pageNumber : null;
      const nextPageStartIdx =
        nextPageNum !== null ? findPageStartIndex(allCards, nextPageNum) : null;
      const nextPageEndIdx =
        nextPageNum !== null ? findPageEndIndex(allCards, nextPageNum) : null;

      const completedLoop: MasteryLoopState = {
        phase: 'page_completed',
        activePageNumber: activePageNum,
        pageStartIndex: pageStartIdx,
        pageEndIndex: pageEndIdx,
        isListenPaused: false,
        passMistakeIndices: [],
        passTotalMistakesSoFar: 0,
        reviewingGroupId: null,
        returnAfterReviewIndex: null,
        returnAfterReviewPageNumber: null,
        completedPageSummary: {
          pageNumber: activePageNum,
          ayahCount: pageAyahCount,
          cardCount: pageCardCount,
          nextPageNumber: nextPageNum,
          nextPageStartIndex: nextPageStartIdx,
          nextPageEndIndex: nextPageEndIdx,
        },
      };
      masteryLoopRef.current = completedLoop;
      setMasteryLoop(completedLoop);

      showToast(
        `ما شاء الله! أتقنت صفحة ${toArabicDigits(activePageNum)} بنسبة ١٠٠٪ وحُفظت في جدول الصفحات للتكرار المتباعد`,
        'success'
      );
    },
    [
      isCascadingRewind,
      activeCardItem,
      currentSurah,
      isActiveCardPreparing,
      currentIndex,
      mode,
      autoSmartReview,
      playAudioSegment,
      playWordAudio,
      buildCardSrsId,
      buildCardSrsAudioMeta,
      cancelForwardGlide,
      clearPendingSrsLaunch,
      clearPendingMasteryRewind,
      stopCumulativeLoop,
      showToast,
    ]
  );

  // Smooth effortless bottom-to-top card glide on ANY manual swipe (right, left, or up!)
  const handleAnimatedSwipe = useCallback(
    (direction: 'up' | 'down' | 'left' | 'right', releaseState?: SwipeReleaseState): boolean => {
      if (isCascadingRewind || isMasteryTransitioningRef.current || isForwardGlidingRef.current) {
        return false;
      }

      // If a page mastery rewind was queued waiting for the final audio clip, launch it cleanly now
      if (pendingMasteryRewindRef.current) {
        const pendingRewind = pendingMasteryRewindRef.current;
        clearPendingMasteryRewind();
        launchPendingMasteryRewindRef.current(pendingRewind);
        return true;
      }

      if (!activeCardItem || !currentSurah || isActiveCardPreparing) return false;

      const loop = masteryLoopRef.current;
      // Ignore manual swipes during Page Automatic Listening or while Page Completed card is shown
      if (autoSmartReview && (loop.phase === 'page_auto_listen' || loop.phase === 'page_completed')) {
        return false;
      }

      // Manual swipe exits automated Cumulative Sequential Linking cleanly
      if (cumulativeLoopRef.current.active) {
        stopCumulativeLoop();
      }

      // Unlock/resume Web Audio synchronously inside the user gesture so mobile audio plays cleanly on landing
      if (!audioRef.current) {
        audioRef.current = createBoostedAudioElement();
      }
      ensureAudioBoosterActive(audioRef.current, getCurrentAudioProfile());

      const stackEl = cardStackRef.current;
      const topEl = topSlotRef.current;
      const bottomEl = bottomSlotRef.current;
      const stackRect = stackEl?.getBoundingClientRect();
      const topRect = topEl?.getBoundingClientRect();
      const bottomRect = bottomEl?.getBoundingClientRect();

      const fallbackHeight = Math.round(((stackEl?.clientHeight || 520) - 8) / 2);
      const startTop =
        stackRect && bottomRect ? bottomRect.top - stackRect.top : fallbackHeight + 17;
      const travelY =
        topRect && bottomRect ? topRect.top - bottomRect.top : -(fallbackHeight + 26);
      const height = bottomRect?.height || fallbackHeight;

      const glideItem = activeCardItem;
      const glideIndex = currentIndex;

      // Adapt glide duration naturally to remaining travel distance & flick velocity for fluid handoff
      let durationMs = 285;
      if (releaseState) {
        const totalDist = Math.max(120, Math.abs(travelY));
        const remainingY = Math.abs(travelY - releaseState.y);
        const speed = Math.hypot(releaseState.vx, releaseState.vy);
        const distFactor = Math.min(1, remainingY / totalDist);
        const speedBonus = Math.min(75, speed * 0.065);
        durationMs = Math.round(Math.max(185, Math.min(295, 195 + distFactor * 95 - speedBonus)));
      }
      const flyKey = `manual-${Date.now()}-${glideIndex}-${glideItem.id}`;

      const defaultX = direction === 'right' ? 28 : direction === 'left' ? -28 : 0;
      const defaultRotate = direction === 'right' ? 2.4 : direction === 'left' ? -2.4 : 0;

      isForwardGlidingRef.current = true;
      setIsPeeking(false);
      setFlyingForwardCard({
        key: flyKey,
        item: glideItem,
        cardIndex: glideIndex,
        startTop,
        travelY,
        height,
        isRevealed: false,
        durationMs,
        initialX: releaseState ? releaseState.x : defaultX,
        initialY: releaseState ? releaseState.y : 0,
        initialRotate: releaseState ? releaseState.rotate : defaultRotate,
        swipeDirection: direction,
      });

      const revealTimer = window.setTimeout(() => {
        setFlyingForwardCard((prev) =>
          prev && prev.key === flyKey ? { ...prev, isRevealed: true } : prev
        );
      }, 36);

      const landTimer = window.setTimeout(() => {
        forwardGlideTimersRef.current = [];
        isForwardGlidingRef.current = false;
        skipTopEntryAnimIdRef.current = glideItem.id;
        setFlyingForwardCard(null);
        handleSwipe(direction, false);
      }, durationMs);

      forwardGlideTimersRef.current = [revealTimer, landTimer];
      return true;
    },
    [
      isCascadingRewind,
      activeCardItem,
      currentSurah,
      isActiveCardPreparing,
      autoSmartReview,
      currentIndex,
      clearPendingMasteryRewind,
      stopCumulativeLoop,
      handleSwipe,
    ]
  );

  // Smooth bottom-to-top card glide choreography during Continuous, Cumulative, and Page Automatic Listening
  const triggerContinuousForwardGlide = useCallback(() => {
    if (
      isCascadingRewind ||
      isMasteryTransitioningRef.current ||
      isForwardGlidingRef.current ||
      !activeCardItem ||
      !currentSurah
    ) {
      return;
    }

    // If audio/pause analysis for the next Ayah is briefly prefetching, resume automatically once ready
    if (isActiveCardPreparing) {
      const mLoop = masteryLoopRef.current;
      if (
        (cumulativeLoopRef.current.active && !cumulativeLoopRef.current.isPaused) ||
        (mLoop.phase === 'page_auto_listen' && !mLoop.isListenPaused) ||
        isContinuousPlayRef.current
      ) {
        pendingCumulativeResumeRef.current = true;
      }
      return;
    }

    // When screen is locked or app is in background, skip the ~500ms visual card glide
    // and transition immediately so the next recitation starts with zero background lag
    if (typeof document !== 'undefined' && document.hidden) {
      setIsPeeking(false);
      skipTopEntryAnimIdRef.current = activeCardItem.id;
      handleSwipe('right', true);
      return;
    }

    const stackEl = cardStackRef.current;
    const topEl = topSlotRef.current;
    const bottomEl = bottomSlotRef.current;
    const stackRect = stackEl?.getBoundingClientRect();
    const topRect = topEl?.getBoundingClientRect();
    const bottomRect = bottomEl?.getBoundingClientRect();

    const fallbackHeight = Math.round(((stackEl?.clientHeight || 520) - 8) / 2);
    const startTop =
      stackRect && bottomRect ? bottomRect.top - stackRect.top : fallbackHeight + 17;
    const travelY =
      topRect && bottomRect ? topRect.top - bottomRect.top : -(fallbackHeight + 26);
    const height = bottomRect?.height || fallbackHeight;

    const glideItem = activeCardItem;
    const glideIndex = currentIndex;
    const durationMs = mode === 'word' ? 480 : 540;
    const flyKey = `forward-${Date.now()}-${glideIndex}-${glideItem.id}`;

    isForwardGlidingRef.current = true;
    setIsPeeking(false);
    setFlyingForwardCard({
      key: flyKey,
      item: glideItem,
      cardIndex: glideIndex,
      startTop,
      travelY,
      height,
      isRevealed: false,
      durationMs,
    });

    // Dissolve blur into crisp calligraphy right as the card lifts off the bottom stack
    const revealTimer = window.setTimeout(() => {
      setFlyingForwardCard((prev) =>
        prev && prev.key === flyKey ? { ...prev, isRevealed: true } : prev
      );
    }, 55);

    // Atomic zero-glitch handoff on landing into the top slot + start recitation
    const landTimer = window.setTimeout(() => {
      forwardGlideTimersRef.current = [];
      isForwardGlidingRef.current = false;
      skipTopEntryAnimIdRef.current = glideItem.id;
      setFlyingForwardCard(null);
      handleSwipe('right', true);
    }, durationMs);

    forwardGlideTimersRef.current = [revealTimer, landTimer];
  }, [
    isCascadingRewind,
    isActiveCardPreparing,
    activeCardItem,
    currentSurah,
    currentIndex,
    mode,
    handleSwipe,
  ]);

  // Auto-resume queued cumulative, page auto-listen, continuous glide, or manual play as soon as verse prefetch finishes
  useEffect(() => {
    if (modeRef.current === 'verse') return;
    if (isActiveCardPreparing || !activeCardItem) return;

    const mLoop = masteryLoopRef.current;
    if (
      pendingCumulativeResumeRef.current &&
      ((cumulativeLoopRef.current.active && !cumulativeLoopRef.current.isPaused) ||
        (mLoop.phase === 'page_auto_listen' && !mLoop.isListenPaused) ||
        isContinuousPlayRef.current)
    ) {
      pendingCumulativeResumeRef.current = false;
      pendingManualPlayAfterPrepareRef.current = false;
      triggerContinuousForwardGlide();
      return;
    }

    if (pendingManualPlayAfterPrepareRef.current) {
      pendingManualPlayAfterPrepareRef.current = false;
      playCardItem(activeCardItem, currentIndex, false);
    }
  }, [isActiveCardPreparing, activeCardItem, currentIndex, triggerContinuousForwardGlide, playCardItem]);

  // Stop Cumulative Sequential Linking automatically if Surah or Mode changes
  useEffect(() => {
    stopCumulativeLoop();
  }, [selectedSurahId, mode, stopCumulativeLoop]);

  // Page-by-Page Automatic Mastery: Start Phase 1 (auto-lifting every card of the page bottom->top with recitation)
  const startPageAutoListen = useCallback(
    (targetPageNumber?: number) => {
      const allCards = itemsRef.current;
      if (allCards.length === 0) return;

      stopCumulativeLoop();
      cancelCascadingRewind();
      stopAudio();
      setIsTopCardFlipped(false);
      setIsPeeking(false);
      setIsSettingsOpen(false);
      setIsSRSOpen(false);

      // Unlock Web Audio & background keep-alive bridge cleanly inside user interaction
      unlockBackgroundAudio();
      if (!audioRef.current) {
        audioRef.current = createBoostedAudioElement();
      }
      ensureAudioBoosterActive(audioRef.current, getCurrentAudioProfile());

      const resolvedPage =
        targetPageNumber ??
        allCards[Math.min(currentIndex, allCards.length - 1)]?.pageNumber ??
        allCards[0].pageNumber;
      const pageStart = findPageStartIndex(allCards, resolvedPage);
      const pageEnd = findPageEndIndex(allCards, resolvedPage);

      // Immediately save/register this page in جدول الصفحات with its exact green-square percentage (0%..100%)
      if (currentSurah) {
        const pCardCount = Math.max(1, pageEnd - pageStart + 1);
        const pAyahCount = countUniqueAyahsInRange(allCards, pageStart, pageEnd);
        const activeModeNow = modeRef.current;
        let pGreenSum = 0;
        for (let i = pageStart; i <= pageEnd; i++) {
          const c = allCards[i];
          if (!c) continue;
          const sc = getCardMasteryScore(
            profileRef.current,
            buildCardSrsId(currentSurah.number, c, activeModeNow)
          );
          if (sc > 0) pGreenSum += sc;
        }
        const firstCard = allCards[pageStart];
        const lastCard = allCards[pageEnd];
        const previewTxt = allCards
          .slice(pageStart, Math.min(pageEnd + 1, pageStart + 3))
          .map((c) => c.text)
          .join(' ');
        setProfile((prev) =>
          upsertActiveMasteryPage(prev, {
            surahId: currentSurah.number,
            surahName: currentSurah.name,
            mode: activeModeNow === 'word' ? 'word' : 'segment',
            wordMushaf: activeModeNow === 'word' ? wordMushafRef.current : undefined,
            pageNumber: resolvedPage,
            startIndex: pageStart,
            endIndex: pageEnd,
            startAyah: firstCard?.ayahNumber ?? 1,
            endAyah: lastCard?.ayahNumber ?? firstCard?.ayahNumber ?? 1,
            ayahCount: pAyahCount,
            cardCount: pCardCount,
            previewText: previewTxt || firstCard?.text || '',
            greenSquaresCount: pGreenSum,
            totalSquaresCount: pCardCount * CARD_MASTERY_MAX_SQUARES,
          })
        );
      }

      const listenState: MasteryLoopState = {
        phase: 'page_auto_listen',
        activePageNumber: resolvedPage,
        pageStartIndex: pageStart,
        pageEndIndex: pageEnd,
        isListenPaused: false,
        passMistakeIndices: [],
        passTotalMistakesSoFar: 0,
        reviewingGroupId: null,
        returnAfterReviewIndex: null,
        returnAfterReviewPageNumber: null,
        completedPageSummary: null,
      };
      masteryLoopRef.current = listenState;
      setMasteryLoop(listenState);
      setHistory([]);
      setCurrentIndex(pageStart);

      showToast(
        `بدء استماع صفحة ${toArabicDigits(resolvedPage)} تلقائياً قبل بدء الحفظ`,
        'info'
      );

      if (pageAutoListenTimerRef.current !== null) {
        window.clearTimeout(pageAutoListenTimerRef.current);
      }
      pageAutoListenTimerRef.current = window.setTimeout(() => {
        pageAutoListenTimerRef.current = null;
        if (
          masteryLoopRef.current.phase === 'page_auto_listen' &&
          !masteryLoopRef.current.isListenPaused
        ) {
          advanceContinuousRef.current();
        }
      }, 280);
    },
    [stopCumulativeLoop, cancelCascadingRewind, stopAudio, currentIndex, currentSurah, buildCardSrsId, showToast]
  );

  startPageAutoListenRef.current = startPageAutoListen;

  // Wire Page Automatic Listening advance ref (after each card's recitation finishes)
  useEffect(() => {
    advancePageAutoListenRef.current = (finishedCardIndex: number) => {
      const mLoop = masteryLoopRef.current;
      if (mLoop.phase !== 'page_auto_listen' || mLoop.isListenPaused) return;
      const pageEnd = mLoop.pageEndIndex ?? finishedCardIndex;
      const pageStart = mLoop.pageStartIndex;
      const pageNum = mLoop.activePageNumber;

      if (finishedCardIndex < pageEnd) {
        if (pageAutoListenTimerRef.current !== null) {
          window.clearTimeout(pageAutoListenTimerRef.current);
        }
        const isBgHidden = typeof document !== 'undefined' && document.hidden;
        pageAutoListenTimerRef.current = window.setTimeout(() => {
          pageAutoListenTimerRef.current = null;
          if (
            masteryLoopRef.current.phase === 'page_auto_listen' &&
            !masteryLoopRef.current.isListenPaused
          ) {
            advanceContinuousRef.current();
          }
        }, isBgHidden ? 25 : 140);
        return;
      }

      // Finished reciting the ENTIRE page! Slowly cascade all cards back down to the bottom stack and enter Phase 2 (practice)
      if (pageAutoListenTimerRef.current !== null) {
        window.clearTimeout(pageAutoListenTimerRef.current);
      }
      const isBgHiddenEnd = typeof document !== 'undefined' && document.hidden;
      pageAutoListenTimerRef.current = window.setTimeout(() => {
        pageAutoListenTimerRef.current = null;
        triggerSlowPageRewind(pageStart, pageEnd, () => {
          const practiceState = createFreshMasteryLoop(pageStart, pageNum, pageEnd);
          masteryLoopRef.current = practiceState;
          setMasteryLoop(practiceState);
          showToast(
            pageNum !== null
              ? `انتهت تلاوة صفحة ${toArabicDigits(pageNum)} — اسحب الكروت واحداً تلو الآخر (يمين: محفوظ · يسار: للمراجعة)`
              : 'انتهت تلاوة الصفحة — ابدأ بسحب الكروت واحداً تلو الآخر',
            'success'
          );
        });
      }, isBgHiddenEnd ? 40 : 260);
    };
  }, [triggerSlowPageRewind, showToast]);

  const handleTogglePageAutoListenPause = useCallback(() => {
    const mLoop = masteryLoopRef.current;
    if (mLoop.phase !== 'page_auto_listen') return;
    if (mLoop.isListenPaused) {
      unlockBackgroundAudio();
      resumeAudioContextIfNeeded();
      const resumed: MasteryLoopState = { ...mLoop, isListenPaused: false };
      masteryLoopRef.current = resumed;
      setMasteryLoop(resumed);
      if (audioRef.current && audioRef.current.src && audioRef.current.paused && !audioRef.current.ended) {
        audioRef.current
          .play()
          .then(() => {
            setIsPlaying(true);
            resumePlaybackRafRef.current?.();
          })
          .catch(() => {});
      } else {
        advanceContinuousRef.current();
      }
    } else {
      if (pageAutoListenTimerRef.current !== null) {
        window.clearTimeout(pageAutoListenTimerRef.current);
        pageAutoListenTimerRef.current = null;
      }
      cancelForwardGlide();
      if (audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
        setIsPlaying(false);
      }
      const paused: MasteryLoopState = { ...mLoop, isListenPaused: true };
      masteryLoopRef.current = paused;
      setMasteryLoop(paused);
    }
  }, [cancelForwardGlide]);

  const handleSkipPageAutoListenToPractice = useCallback(() => {
    const mLoop = masteryLoopRef.current;
    if (mLoop.phase !== 'page_auto_listen') return;
    const pageStart = mLoop.pageStartIndex;
    const pageEnd = mLoop.pageEndIndex ?? currentIndex;
    const pageNum = mLoop.activePageNumber;
    const highestRevealed = Math.max(pageStart, Math.min(pageEnd, currentIndex));
    triggerSlowPageRewind(pageStart, highestRevealed, () => {
      const practiceState = createFreshMasteryLoop(pageStart, pageNum, pageEnd);
      masteryLoopRef.current = practiceState;
      setMasteryLoop(practiceState);
      showToast(
        pageNum !== null
          ? `ابدأ الآن بحفظ صفحة ${toArabicDigits(pageNum)} كارتاً تلو الآخر`
          : 'ابدأ الآن بحفظ الصفحة كارتاً تلو الآخر',
        'info'
      );
    });
  }, [currentIndex, triggerSlowPageRewind, showToast]);

  const handleRestartCurrentMasteryPage = useCallback(
    (withAutoListen = false) => {
      const mLoop = masteryLoopRef.current;
      const allCards = itemsRef.current;
      const pageNum =
        mLoop.completedPageSummary?.pageNumber ??
        mLoop.activePageNumber ??
        allCards[Math.min(currentIndex, Math.max(0, allCards.length - 1))]?.pageNumber;
      if (pageNum === undefined) return;
      if (withAutoListen) {
        startPageAutoListen(pageNum);
        return;
      }
      const pageStart = findPageStartIndex(allCards, pageNum);
      const pageEnd = findPageEndIndex(allCards, pageNum);
      triggerSlowPageRewind(pageStart, pageEnd, () => {
        const fresh = createFreshMasteryLoop(pageStart, pageNum, pageEnd);
        masteryLoopRef.current = fresh;
        setMasteryLoop(fresh);
      });
    },
    [currentIndex, startPageAutoListen, triggerSlowPageRewind]
  );

  // Triggered when user clicks "البدء في الصفحة التالية" after achieving 100% mastery on the current page
  const handleStartNextMasteryPage = useCallback(() => {
    const summary = masteryLoopRef.current.completedPageSummary;
    if (!summary) return;

    if (summary.nextPageNumber !== null && summary.nextPageStartIndex !== null) {
      startPageAutoListen(summary.nextPageNumber);
      return;
    }

    // End of Surah: smoothly move to Next Surah and auto-start listening to its first page!
    if (selectedSurahId < 114) {
      pendingAutoListenAfterLoadRef.current = true;
      cancelCascadingRewind();
      stopAudio();
      setIsTopCardFlipped(false);
      pendingJumpAyahRef.current = 1;
      setSelectedSurahId(selectedSurahId + 1);
      setCurrentIndex(0);
      setHistory([]);
      setMasteryLoop(createFreshMasteryLoop(0));
    }
  }, [startPageAutoListen, selectedSurahId, cancelCascadingRewind, stopAudio]);

  // Wire Cumulative Sequential Linking state machine:
  // Inside each group: 1 -> 2 -> (1+2) -> 3 -> (1+2+3)
  // Stays inside the selected group(s) until the user taps "Next Group".
  // When Group 2 is added: 4 -> 5 -> (4+5) -> 6 -> (4+5+6) -> then rewinds to Group 1 and links (1..6)!
  // When Group 3 is added: 7 -> 8 -> (7+8) -> 9 -> (7+8+9) -> then rewinds to Group 1 and links (1..9), etc.
  useEffect(() => {
    const scheduleNextGlide = (delayMs: number) => {
      if (cumulativeDelayTimerRef.current !== null) {
        window.clearTimeout(cumulativeDelayTimerRef.current);
      }
      const isBgHidden = typeof document !== 'undefined' && document.hidden;
      cumulativeDelayTimerRef.current = window.setTimeout(() => {
        cumulativeDelayTimerRef.current = null;
        if (cumulativeLoopRef.current.active && !cumulativeLoopRef.current.isPaused) {
          advanceContinuousRef.current();
        }
      }, isBgHidden ? Math.min(delayMs, 30) : delayMs);
    };

    const triggerRewindToAyah = (targetAyah: number, delayBeforeRewindMs = 240) => {
      const allCards = itemsRef.current;
      const targetIdx = allCards.findIndex((c) => c.ayahNumber >= targetAyah);
      const safeTargetIdx = targetIdx >= 0 ? targetIdx : 0;

      if (cumulativeDelayTimerRef.current !== null) {
        window.clearTimeout(cumulativeDelayTimerRef.current);
      }
      const isBgHidden = typeof document !== 'undefined' && document.hidden;
      cumulativeDelayTimerRef.current = window.setTimeout(() => {
        cumulativeDelayTimerRef.current = null;
        if (!cumulativeLoopRef.current.active || cumulativeLoopRef.current.isPaused) return;
        animateRewindForCumulativeLink(safeTargetIdx, () => {
          scheduleNextGlide(isBgHidden ? 30 : 220);
        });
      }, isBgHidden ? 30 : delayBeforeRewindMs);
    };

    advanceCumulativeRef.current = (finishedCardIndex: number) => {
      const cum = cumulativeLoopRef.current;
      if (!cum.active || cum.isPaused) return;

      const allCards = itemsRef.current;
      const finishedCard = allCards[finishedCardIndex];
      const nextCard = allCards[finishedCardIndex + 1];

      if (!finishedCard) {
        stopCumulativeLoop();
        return;
      }

      const isGrouped = cum.blockSize > 0 && cum.groupEndAyah > 0;
      const lastCardAyah = allCards[allCards.length - 1]?.ayahNumber ?? cum.groupEndAyah;
      const hasMoreGroupsInSurah = isGrouped && cum.groupEndAyah < lastCardAyah;

      // PHASE 1: Introducing the current frontier Ayah (learn_new)
      if (cum.phase === 'learn_new') {
        // Still more cards in this same Ayah -> glide smoothly bottom-to-top to next card
        if (!finishedCard.isLastOfAyah && nextCard && nextCard.ayahNumber === finishedCard.ayahNumber) {
          scheduleNextGlide(120);
          return;
        }

        const reachedGroupEnd = isGrouped && cum.frontierAyah >= cum.groupEndAyah;

        // Just finished the very first Ayah of the current group -> advance directly to 2nd Ayah
        if (cum.frontierAyah <= cum.anchorAyah) {
          if (!nextCard || reachedGroupEnd) {
            if (isGrouped) {
              // Edge case: 1-Ayah group (e.g., final Ayah of Surah) -> link with all accumulated groups
              const nextState: CumulativeLoopState = {
                ...cum,
                phase: 'group_link_pass',
              };
              cumulativeLoopRef.current = nextState;
              setCumulativeLoop(nextState);
              showToast(
                cum.groupCount > 1
                  ? `ربط المجموعات (${toArabicDigits(cum.rootAnchorAyah)} ← ${toArabicDigits(cum.groupEndAyah)})`
                  : `تكرار المجموعة (${toArabicDigits(cum.rootAnchorAyah)} ← ${toArabicDigits(cum.groupEndAyah)})`,
                'info'
              );
              triggerRewindToAyah(cum.rootAnchorAyah, 240);
              return;
            }
            stopCumulativeLoop();
            showToast('أحسنت! أتممت التكرار التراكمي حتى نهاية السورة', 'success');
            return;
          }

          const nextAyahNum = nextCard.ayahNumber;
          const nextState: CumulativeLoopState = {
            ...cum,
            frontierAyah: nextAyahNum,
            phase: 'learn_new',
          };
          cumulativeLoopRef.current = nextState;
          setCumulativeLoop(nextState);
          showToast(
            `الآية ${toArabicDigits(nextAyahNum)} — ثم الربط التراكمي (${toArabicDigits(cum.anchorAyah)} ← ${toArabicDigits(nextAyahNum)})`,
            'info'
          );
          scheduleNextGlide(260);
          return;
        }

        // Finished Ayah 2, 3, ... of the current group -> rewind to current group's anchorAyah and link (1+2, 1+2+3...)
        const nextState: CumulativeLoopState = {
          ...cum,
          phase: 'link_pass',
        };
        cumulativeLoopRef.current = nextState;
        setCumulativeLoop(nextState);
        showToast(
          `الربط التراكمي: الآيات ${toArabicDigits(cum.anchorAyah)} ← ${toArabicDigits(cum.frontierAyah)}`,
          'info'
        );
        triggerRewindToAyah(cum.anchorAyah, 240);
        return;
      }

      // PHASE 2: Linking pass INSIDE the current group (anchorAyah .. frontierAyah)
      if (cum.phase === 'link_pass') {
        const reachedFrontierEnd =
          finishedCard.ayahNumber >= cum.frontierAyah && finishedCard.isLastOfAyah;

        if (!reachedFrontierEnd && nextCard) {
          scheduleNextGlide(115);
          return;
        }

        const reachedGroupEnd = isGrouped && cum.frontierAyah >= cum.groupEndAyah;

        // Completed the current group's internal cumulative linking!
        if (reachedGroupEnd || (isGrouped && !nextCard)) {
          // Stay strictly within the selected group(s): rewind back to rootAnchorAyah (Group 1 start)
          // to repeat Group 1, or link Group 1 + Group 2 (+ Group 3 ...) together!
          const nextState: CumulativeLoopState = {
            ...cum,
            phase: 'group_link_pass',
          };
          cumulativeLoopRef.current = nextState;
          setCumulativeLoop(nextState);

          if (cum.groupCount > 1) {
            showToast(
              `الربط بين المجموعات (${toArabicDigits(cum.groupCount)} مجموعات): الآيات ${toArabicDigits(cum.rootAnchorAyah)} ← ${toArabicDigits(cum.groupEndAyah)}`,
              'success'
            );
          } else {
            showToast(
              hasMoreGroupsInSurah
                ? `أتممت المجموعة ١ (${toArabicDigits(cum.rootAnchorAyah)} ← ${toArabicDigits(cum.groupEndAyah)}) · اضغط «التالية» لإضافة مجموعة جديدة`
                : `أتممت المجموعة (${toArabicDigits(cum.rootAnchorAyah)} ← ${toArabicDigits(cum.groupEndAyah)}) — جارٍ التكرار`,
              'success'
            );
          }

          triggerRewindToAyah(cum.rootAnchorAyah, 260);
          return;
        }

        // Open mode reached end of Surah
        if (!nextCard) {
          stopCumulativeLoop();
          showToast('أحسنت! أتممت التكرار التراكمي حتى نهاية السورة', 'success');
          return;
        }

        // More Ayahs remain inside the current group (or open mode) -> introduce next Ayah
        const nextFrontier = nextCard.ayahNumber;
        const nextState: CumulativeLoopState = {
          ...cum,
          frontierAyah: nextFrontier,
          phase: 'learn_new',
        };
        cumulativeLoopRef.current = nextState;
        setCumulativeLoop(nextState);
        showToast(
          `الآية ${toArabicDigits(nextFrontier)} — ثم ربط ${toArabicDigits(cum.anchorAyah)} ← ${toArabicDigits(nextFrontier)}`,
          'info'
        );
        scheduleNextGlide(280);
        return;
      }

      // PHASE 3: Cross-group cumulative linking pass (rootAnchorAyah .. groupEndAyah)
      // Repeats strictly within the accumulated group(s) until the user taps "Next Group"
      const targetEndAyah = cum.groupEndAyah > 0 ? cum.groupEndAyah : cum.frontierAyah;
      const reachedCombinedEnd =
        finishedCard.ayahNumber >= targetEndAyah && finishedCard.isLastOfAyah;

      if (!reachedCombinedEnd && nextCard && nextCard.ayahNumber <= targetEndAyah) {
        scheduleNextGlide(115);
        return;
      }

      // Finished full pass of all accumulated groups -> rewind smoothly to rootAnchorAyah and repeat
      showToast(
        cum.groupCount > 1
          ? hasMoreGroupsInSurah
            ? `تكرار ربط المجموعات (${toArabicDigits(cum.rootAnchorAyah)} ← ${toArabicDigits(targetEndAyah)}) · اضغط «التالية» للمجموعة ${toArabicDigits(cum.groupCount + 1)}`
            : `تكرار ربط المجموعات (${toArabicDigits(cum.rootAnchorAyah)} ← ${toArabicDigits(targetEndAyah)})`
          : hasMoreGroupsInSurah
            ? `تكرار المجموعة ١ (${toArabicDigits(cum.rootAnchorAyah)} ← ${toArabicDigits(targetEndAyah)}) · اضغط «التالية» للمجموعة ٢`
            : `تكرار المجموعة (${toArabicDigits(cum.rootAnchorAyah)} ← ${toArabicDigits(targetEndAyah)})`,
        'info'
      );
      triggerRewindToAyah(cum.rootAnchorAyah, 260);
    };
  }, [animateRewindForCumulativeLink, stopCumulativeLoop, showToast]);

  // Start / Next Group / Stop / Toggle Pause for Cumulative Sequential Linking
  const handleStartCumulativeLoop = useCallback(
    (customBlockSize?: number) => {
      if (!currentSurah || itemsRef.current.length === 0) return;

      const resolvedBlockSize = customBlockSize ?? cumulativeBlockSize;
      unlockBackgroundAudio();
      cancelCascadingRewind();
      stopAudio();
      // Mutually exclusive with standard continuous playback
      if (isContinuousPlayRef.current) {
        updateCurrentSetting('isContinuousPlay', false);
      }

      const refCard = activeCardItem || topCardItem || itemsRef.current[0];
      const startAyah = refCard?.ayahNumber ?? 1;
      const lastSurahAyah =
        currentSurah.ayahs[currentSurah.ayahs.length - 1]?.number ?? startAyah;
      const resolvedGroupEnd =
        resolvedBlockSize > 0
          ? Math.min(lastSurahAyah, startAyah + resolvedBlockSize - 1)
          : 0;
      const ayahStartIdx = itemsRef.current.findIndex((c) => c.ayahNumber >= startAyah);
      const safeStart = ayahStartIdx >= 0 ? ayahStartIdx : 0;

      setIsSettingsOpen(false);
      setIsTopCardFlipped(false);
      setIsPeeking(false);
      setCurrentIndex(safeStart);
      setHistory(
        safeStart > 0
          ? Array.from({ length: Math.min(safeStart, 20) }, (_, i) => ({
              index: safeStart - Math.min(safeStart, 20) + i,
              status: 'correct' as const,
            }))
          : []
      );

      const nextState: CumulativeLoopState = {
        active: true,
        isPaused: false,
        rootAnchorAyah: startAyah,
        anchorAyah: startAyah,
        frontierAyah: startAyah,
        groupEndAyah: resolvedGroupEnd,
        groupCount: 1,
        phase: 'learn_new',
        blockSize: resolvedBlockSize,
      };
      cumulativeLoopRef.current = nextState;
      setCumulativeLoop(nextState);

      showToast(
        resolvedBlockSize > 0
          ? `المجموعة ١: التكرار التراكمي للآيات ${toArabicDigits(startAyah)} ← ${toArabicDigits(resolvedGroupEnd)}`
          : `بدأ التكرار التراكمي المفتوح من الآية ${toArabicDigits(startAyah)}`,
        'info'
      );

      cumulativeDelayTimerRef.current = window.setTimeout(() => {
        cumulativeDelayTimerRef.current = null;
        if (cumulativeLoopRef.current.active && !cumulativeLoopRef.current.isPaused) {
          advanceContinuousRef.current();
        }
      }, 180);
    },
    [
      currentSurah,
      cumulativeBlockSize,
      cancelCascadingRewind,
      stopAudio,
      updateCurrentSetting,
      activeCardItem,
      topCardItem,
      showToast,
    ]
  );

  // Add the next equal-sized Ayah group and chain it cumulatively with all previous groups
  const handleAdvanceNextCumulativeGroup = useCallback(() => {
    const cum = cumulativeLoopRef.current;
    if (!cum.active || cum.blockSize <= 0 || !currentSurah || itemsRef.current.length === 0) {
      return;
    }

    const lastSurahAyah =
      currentSurah.ayahs[currentSurah.ayahs.length - 1]?.number ?? 0;
    const nextGroupStart = cum.groupEndAyah + 1;
    if (nextGroupStart > lastSurahAyah) {
      showToast('وصلت إلى نهاية السورة', 'info');
      return;
    }

    const nextGroupEnd = Math.min(lastSurahAyah, nextGroupStart + cum.blockSize - 1);
    const nextGroupCount = cum.groupCount + 1;
    const startIdx = itemsRef.current.findIndex((c) => c.ayahNumber >= nextGroupStart);
    if (startIdx < 0) {
      showToast('وصلت إلى نهاية السورة', 'info');
      return;
    }

    if (cumulativeDelayTimerRef.current !== null) {
      window.clearTimeout(cumulativeDelayTimerRef.current);
      cumulativeDelayTimerRef.current = null;
    }
    cancelCascadingRewind();
    stopAudio();

    setIsTopCardFlipped(false);
    setIsPeeking(false);
    setCurrentIndex(startIdx);
    setHistory(
      startIdx > 0
        ? Array.from({ length: Math.min(startIdx, 20) }, (_, i) => ({
            index: startIdx - Math.min(startIdx, 20) + i,
            status: 'correct' as const,
          }))
        : []
    );

    const nextState: CumulativeLoopState = {
      ...cum,
      active: true,
      isPaused: false,
      rootAnchorAyah: cum.rootAnchorAyah,
      anchorAyah: nextGroupStart,
      frontierAyah: nextGroupStart,
      groupEndAyah: nextGroupEnd,
      groupCount: nextGroupCount,
      phase: 'learn_new',
    };
    cumulativeLoopRef.current = nextState;
    setCumulativeLoop(nextState);

    showToast(
      `المجموعة ${toArabicDigits(nextGroupCount)} (${toArabicDigits(nextGroupStart)} ← ${toArabicDigits(nextGroupEnd)}) — ثم الربط مع المجموعات السابقة (${toArabicDigits(cum.rootAnchorAyah)} ← ${toArabicDigits(nextGroupEnd)})`,
      'success'
    );

    cumulativeDelayTimerRef.current = window.setTimeout(() => {
      cumulativeDelayTimerRef.current = null;
      if (cumulativeLoopRef.current.active && !cumulativeLoopRef.current.isPaused) {
        advanceContinuousRef.current();
      }
    }, 180);
  }, [currentSurah, cancelCascadingRewind, stopAudio, showToast]);

  const handleToggleCumulativePause = useCallback(() => {
    const cum = cumulativeLoopRef.current;
    if (!cum.active) return;

    if (!cum.isPaused) {
      // Pause audio & any scheduled glide
      if (cumulativeDelayTimerRef.current !== null) {
        window.clearTimeout(cumulativeDelayTimerRef.current);
        cumulativeDelayTimerRef.current = null;
      }
      cancelForwardGlide();
      if (audioRef.current) {
        audioRef.current.pause();
        setIsPlaying(false);
      }
      setCumulativeLoop((prev) => ({ ...prev, isPaused: true }));
    } else {
      unlockBackgroundAudio();
      resumeAudioContextIfNeeded();
      setCumulativeLoop((prev) => ({ ...prev, isPaused: false }));
      cumulativeLoopRef.current = { ...cum, isPaused: false };
      if (topCardItem && topHistoryEntry) {
        playCardItem(topCardItem, topHistoryEntry.index, false);
      } else {
        cumulativeDelayTimerRef.current = window.setTimeout(() => {
          cumulativeDelayTimerRef.current = null;
          if (cumulativeLoopRef.current.active && !cumulativeLoopRef.current.isPaused) {
            advanceContinuousRef.current();
          }
        }, 140);
      }
    }
  }, [cancelForwardGlide, topCardItem, topHistoryEntry, playCardItem]);

  const handleStopCumulativeLoop = useCallback(() => {
    cancelCascadingRewind();
    stopAudio();
    stopCumulativeLoop();
    showToast('تم إيقاف التكرار التراكمي', 'info');
  }, [cancelCascadingRewind, stopAudio, stopCumulativeLoop, showToast]);

  // Remove an individual item from the Smart Review queue
  const handleRemoveSrsItem = useCallback(
    (itemId: string) => {
      setProfile((prev) => {
        const nextQueue = { ...prev.srsQueue };
        delete nextQueue[itemId];
        return { ...prev, srsQueue: nextQueue };
      });
      showToast('أُزيلت البطاقة من جدول المراجعة', 'info');
    },
    [showToast]
  );

  // Remove a saved Page from جدول الصفحات
  const handleRemoveSrsGroup = useCallback(
    (groupId: string) => {
      setProfile((prev) => {
        const nextGroups = { ...prev.srsGroups };
        delete nextGroups[groupId];
        return { ...prev, srsGroups: nextGroups };
      });
      if (masteryLoopRef.current.reviewingGroupId === groupId) {
        const curPage = itemsRef.current[currentIndex]?.pageNumber ?? null;
        setMasteryLoop(
          createFreshMasteryLoop(
            currentIndex,
            curPage,
            curPage !== null ? findPageEndIndex(itemsRef.current, curPage) : null
          )
        );
      }
      showToast('أُزيلت الصفحة من جدول الصفحات', 'info');
    },
    [currentIndex, showToast]
  );

  // Launch a Spaced Repetition 100% review session for any saved page directly from جدول الصفحات
  const handleStartGroupReview = useCallback(
    (group: SRSGroup) => {
      stopCumulativeLoop();
      cancelCascadingRewind();
      stopAudio();
      setIsSRSOpen(false);
      setIsSettingsOpen(false);
      setIsTopCardFlipped(false);

      const isInProgressPage =
        group.repetitions <= 0 || (group.masteryPercent ?? 100) < 100;
      if (!autoSmartReview) {
        setModeSettings((prev) => ({
          ...prev,
          word: { ...prev.word, autoSmartReview: true },
          segment: { ...prev.segment, autoSmartReview: true },
        }));
      }

      if (group.surahId === selectedSurahId && group.mode === mode) {
        const safeStart =
          group.pageNumber !== undefined
            ? findPageStartIndex(items, group.pageNumber)
            : Math.min(Math.max(0, group.startIndex), Math.max(0, items.length - 1));
        const safeEnd =
          group.pageNumber !== undefined
            ? findPageEndIndex(items, group.pageNumber)
            : Math.min(Math.max(safeStart, group.endIndex), Math.max(0, items.length - 1));
        const resolvedPage = group.pageNumber ?? items[safeStart]?.pageNumber ?? null;
        const resumeIdx = currentIndex;
        const resumePageNum =
          items[Math.min(resumeIdx, Math.max(0, items.length - 1))]?.pageNumber ?? null;
        const nextLoop: MasteryLoopState = isInProgressPage
          ? createFreshMasteryLoop(safeStart, resolvedPage, safeEnd)
          : {
              ...createFreshMasteryLoop(safeStart, resolvedPage, safeEnd),
              phase: 'srs_page_review',
              reviewingGroupId: group.id,
              returnAfterReviewIndex: resumeIdx,
              returnAfterReviewPageNumber: resumePageNum,
            };
        masteryLoopRef.current = nextLoop;
        setMasteryLoop(nextLoop);
        setHistory([]);
        setCurrentIndex(safeStart);
        showToast(
          isInProgressPage
            ? resolvedPage !== null
              ? `متابعة حفظ صفحة ${toArabicDigits(resolvedPage)} حتى الإتقان ١٠٠٪`
              : 'متابعة حفظ الصفحة حتى الإتقان ١٠٠٪'
            : resolvedPage !== null
              ? `بدأت مراجعة صفحة ${toArabicDigits(resolvedPage)} حتى الإتقان ١٠٠٪`
              : 'بدأت مراجعة الصفحة حتى الإتقان ١٠٠٪',
          'info'
        );
        return;
      }

      pendingGroupReviewRef.current = group;
      if (group.mode !== mode) {
        setMode(group.mode);
      }
      if (group.surahId !== selectedSurahId) {
        setSelectedSurahId(group.surahId);
        setCurrentIndex(0);
        setHistory([]);
      }
      showToast(
        group.pageNumber
          ? `جاري فتح صفحة ${toArabicDigits(group.pageNumber)} من سورة ${group.surahName}...`
          : `جاري فتح سورة ${group.surahName}...`,
        'info'
      );
    },
    [
      stopCumulativeLoop,
      cancelCascadingRewind,
      stopAudio,
      selectedSurahId,
      mode,
      items,
      currentIndex,
      showToast,
    ]
  );

  // Undo last card (keyboard shortcut)
  const handleUndo = useCallback(() => {
    if (isCascadingRewind || isMasteryTransitioningRef.current || history.length === 0) return;
    const loop = masteryLoopRef.current;
    if (autoSmartReview && (loop.phase === 'page_auto_listen' || loop.phase === 'page_completed')) {
      return;
    }
    const last = history[history.length - 1];
    if (autoSmartReview && last.index < loop.pageStartIndex) return;
    triggerCascadingRewind([last], 16, undefined, undefined, true);
  }, [isCascadingRewind, history, autoSmartReview, triggerCascadingRewind]);

  // Instant mode switch (preserves exact Ayah/Page position & separates Word-by-Word vs Segment schedules cleanly)
  const handleSwitchMode = useCallback(
    (nextMode: CoreMode) => {
      if (nextMode === mode) return;
      cancelCascadingRewind();
      stopAudio();
      setIsTopCardFlipped(false);

      const referenceItem = activeCardItem || topCardItem;
      const targetAyah = referenceItem?.ayahNumber ?? 1;
      const targetList = cardsByMode[nextMode];
      const mappedIdx = targetList.findIndex((c) => c.ayahNumber >= targetAyah);
      const safeIdx = mappedIdx >= 0 ? mappedIdx : 0;
      const targetPage = targetList[safeIdx]?.pageNumber ?? null;

      setMode(nextMode);
      const willUseSmartReview = nextMode !== 'verse' && rawAutoSmartReview;
      if (willUseSmartReview && targetPage !== null) {
        const pStart = findPageStartIndex(targetList, targetPage);
        const pEnd = findPageEndIndex(targetList, targetPage);
        setCurrentIndex(pStart);
        setHistory([]);
        setMasteryLoop(createFreshMasteryLoop(pStart, targetPage, pEnd));
      } else {
        setCurrentIndex(safeIdx);
        setHistory(
          nextMode !== 'verse' && safeIdx > 0
            ? Array.from({ length: Math.min(safeIdx, 15) }, (_, i) => ({
                index: safeIdx - Math.min(safeIdx, 15) + i,
                status: 'correct' as const,
              }))
            : []
        );
        setMasteryLoop(
          createFreshMasteryLoop(
            safeIdx,
            targetPage,
            targetPage !== null ? findPageEndIndex(targetList, targetPage) : null
          )
        );
      }
    },
    [mode, rawAutoSmartReview, cancelCascadingRewind, stopAudio, activeCardItem, topCardItem, cardsByMode]
  );

  // Full-Ayah mode ('verse'): horizontal finger-glued swipe (Right = Next Ayah, Left = Previous Ayah)
  const handleVerseDragProgress = useCallback((progress: number, dragging: boolean) => {
    if (mainColumnRef.current) {
      mainColumnRef.current.style.zIndex = dragging ? '35' : '';
    }
    if (versePreviewRef.current) {
      const scale = 0.965 + progress * 0.035;
      const offsetY = 7 * (1 - progress);
      versePreviewRef.current.style.transition = dragging
        ? 'none'
        : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)';
      versePreviewRef.current.style.transform = `translateY(${offsetY.toFixed(2)}px) scale(${scale.toFixed(4)})`;
    }
  }, []);

  const handleVerseSwipe = useCallback(
    (direction: 'next' | 'prev', releaseState?: SwipeReleaseState): boolean => {
      if (modeRef.current !== 'verse') return false;
      const allCards = itemsRef.current;
      const curIdx = currentIndex;
      const curCard = allCards[curIdx];
      if (!curCard) return false;

      const targetIdx = direction === 'next' ? curIdx + 1 : curIdx - 1;
      if (targetIdx < 0 || targetIdx >= allCards.length) return false;

      const nextCard = allCards[targetIdx];
      if (!nextCard) return false;

      if (cumulativeLoopRef.current.active) {
        stopCumulativeLoop();
      }

      // Unlock Web Audio synchronously inside pointer gesture so audio plays cleanly on mobile
      if (!audioRef.current) {
        audioRef.current = createBoostedAudioElement();
      }
      ensureAudioBoosterActive(audioRef.current, getCurrentAudioProfile());

      const viewportW = typeof window !== 'undefined' ? window.innerWidth : 440;
      const exitX = (direction === 'next' ? 1 : -1) * Math.max(viewportW * 0.96, 440);
      const initX = releaseState ? releaseState.x : direction === 'next' ? 24 : -24;
      const initY = releaseState ? releaseState.y : 0;
      const initRot = releaseState ? releaseState.rotate : direction === 'next' ? 2.4 : -2.4;
      const speed = releaseState ? Math.abs(releaseState.vx) : 0;
      const remainingRatio = Math.min(1, Math.abs(exitX - initX) / Math.max(240, Math.abs(exitX)));
      const durationMs = Math.round(
        Math.max(195, Math.min(295, 195 + remainingRatio * 95 - Math.min(70, speed * 0.055)))
      );

      if (verseFlyTimerRef.current !== null) {
        window.clearTimeout(verseFlyTimerRef.current);
      }
      const flyKey = `verse-fly-${Date.now()}-${curIdx}-${direction}`;
      setFlyingVerseCard({
        key: flyKey,
        item: curCard,
        direction,
        initialX: initX,
        initialY: initY,
        initialRotate: initRot,
        exitX,
        durationMs,
      });

      verseFlyTimerRef.current = window.setTimeout(() => {
        verseFlyTimerRef.current = null;
        setFlyingVerseCard((prev) => (prev && prev.key === flyKey ? null : prev));
      }, durationMs + 20);

      // Immediately land on the target Ayah card underneath (zero flicker!) and recite it
      setCurrentIndex(targetIdx);
      setVersePeekDirection('next');
      playCardItem(nextCard, targetIdx, false);
      return true;
    },
    [currentIndex, stopCumulativeLoop, playCardItem]
  );

  // Wire continuous play advance ref (supports both dual-card modes and Full-Ayah mode)
  useEffect(() => {
    advanceContinuousRef.current = () => {
      if (modeRef.current === 'verse') {
        if (currentIndex < itemsRef.current.length - 1) {
          handleVerseSwipe('next');
        }
        return;
      }
      if (currentIndex < itemsRef.current.length) {
        triggerContinuousForwardGlide();
      }
    };
  }, [currentIndex, triggerContinuousForwardGlide, handleVerseSwipe]);

  const handleVerseCardClick = useCallback(() => {
    if (!activeCardItem) return;
    if (isPlaying && audioRef.current) {
      clearPlaybackWatchdogs();
      cancelPendingFadePause(audioRef.current);
      if (segmentEndTimerRef.current !== null) {
        window.clearTimeout(segmentEndTimerRef.current);
        segmentEndTimerRef.current = null;
      }
      audioRef.current.pause();
      setIsPlaying(false);
      return;
    }
    unlockBackgroundAudio();
    resumeAudioContextIfNeeded();
    playCardItem(activeCardItem, currentIndex, false);
  }, [activeCardItem, isPlaying, clearPlaybackWatchdogs, playCardItem, currentIndex]);

  // Toggle Play / Pause from Settings, Spacebar, or Mobile Lock Screen
  const handleTogglePlayPause = useCallback(() => {
    if (cumulativeLoopRef.current.active) {
      handleToggleCumulativePause();
      return;
    }

    if (masteryLoopRef.current.phase === 'page_auto_listen') {
      handleTogglePageAutoListenPause();
      return;
    }

    if (isPlaying && audioRef.current) {
      cancelForwardGlide();
      clearPlaybackWatchdogs();
      cancelPendingFadePause(audioRef.current);
      if (segmentEndTimerRef.current !== null) {
        window.clearTimeout(segmentEndTimerRef.current);
        segmentEndTimerRef.current = null;
      }
      audioRef.current.pause();
      setIsPlaying(false);
      return;
    }

    unlockBackgroundAudio();
    resumeAudioContextIfNeeded();

    if (mode === 'verse') {
      if (activeCardItem) {
        playCardItem(activeCardItem, currentIndex, false);
      }
      return;
    }

    if (isActiveCardPreparing && !topCardItem) {
      if (isContinuousPlay) {
        pendingCumulativeResumeRef.current = true;
      } else {
        pendingManualPlayAfterPrepareRef.current = true;
      }
      return;
    }

    if (!topCardItem && isContinuousPlay && activeCardItem) {
      triggerContinuousForwardGlide();
      return;
    }

    const targetItem = topCardItem || activeCardItem;
    const targetIdx = topHistoryEntry ? topHistoryEntry.index : currentIndex;
    if (!targetItem) return;

    playCardItem(targetItem, targetIdx, isTopCardFlipped);
  }, [
    mode,
    isActiveCardPreparing,
    handleToggleCumulativePause,
    handleTogglePageAutoListenPause,
    isPlaying,
    cancelForwardGlide,
    clearPlaybackWatchdogs,
    topCardItem,
    isContinuousPlay,
    activeCardItem,
    triggerContinuousForwardGlide,
    topHistoryEntry,
    currentIndex,
    isTopCardFlipped,
    playCardItem,
  ]);

  // Mobile background playback: keep-alive audio bridge, Wake Lock, visibility recovery & Lock-Screen MediaSession
  const isBackgroundAudioActive =
    isPlaying ||
    isModalAyahPlaying ||
    isContinuousPlay ||
    (cumulativeLoop.active && !cumulativeLoop.isPaused) ||
    (masteryLoop.phase === 'page_auto_listen' && !masteryLoop.isListenPaused);

  useEffect(() => {
    setBackgroundSessionActive(isBackgroundAudioActive);
    setWakeLockActive(isBackgroundAudioActive);
  }, [isBackgroundAudioActive]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        resumeAudioContextIfNeeded();
        resumePlaybackRafRef.current?.();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  useEffect(() => {
    const displayCard = topCardItem || activeCardItem;
    const surahLabel = currentSurah ? `سورة ${currentSurah.name}` : 'القرآن الكريم';
    const ayahSuffix = displayCard ? ` · آية ${toArabicDigits(displayCard.ayahNumber)}` : '';
    const readerLabel =
      mode === 'word'
        ? WORD_MUSHAFS.find((m) => m.id === wordMushaf)?.name || 'القارئ'
        : READERS.find((r) => r.id === readerId)?.name || 'القارئ';

    updateMediaSessionMetadata({
      title: `${surahLabel}${ayahSuffix}`,
      artist: readerLabel,
      album:
        mode === 'word'
          ? 'حفظ القرآن · كلمة بكلمة'
          : mode === 'verse'
            ? 'حفظ القرآن · الآية الكاملة'
            : 'حفظ القرآن · مقاطع صوتية',
    });
  }, [currentSurah, topCardItem, activeCardItem, mode, wordMushaf, readerId]);

  useEffect(() => {
    updateMediaSessionPlaybackState(
      isBackgroundAudioActive ? 'playing' : playbackSessionRef.current ? 'paused' : 'none'
    );
  }, [isBackgroundAudioActive]);

  useEffect(() => {
    return registerMediaSessionHandlers({
      onPlay: () => {
        unlockBackgroundAudio();
        resumeAudioContextIfNeeded();
        if (cumulativeLoopRef.current.active) {
          if (cumulativeLoopRef.current.isPaused) {
            handleToggleCumulativePause();
          }
          return;
        }
        if (masteryLoopRef.current.phase === 'page_auto_listen') {
          if (masteryLoopRef.current.isListenPaused) {
            handleTogglePageAutoListenPause();
          }
          return;
        }
        if (audioRef.current && audioRef.current.src && audioRef.current.paused && playbackSessionRef.current) {
          audioRef.current
            .play()
            .then(() => {
              setIsPlaying(true);
              resumePlaybackRafRef.current?.();
            })
            .catch(() => {
              handleTogglePlayPause();
            });
          return;
        }
        if (!isPlaying) {
          handleTogglePlayPause();
        }
      },
      onPause: () => {
        if (cumulativeLoopRef.current.active) {
          if (!cumulativeLoopRef.current.isPaused) {
            handleToggleCumulativePause();
          }
          return;
        }
        if (masteryLoopRef.current.phase === 'page_auto_listen') {
          if (!masteryLoopRef.current.isListenPaused) {
            handleTogglePageAutoListenPause();
          }
          return;
        }
        if (continuousAdvanceDelayRef.current !== null) {
          window.clearTimeout(continuousAdvanceDelayRef.current);
          continuousAdvanceDelayRef.current = null;
        }
        if (segmentEndTimerRef.current !== null) {
          window.clearTimeout(segmentEndTimerRef.current);
          segmentEndTimerRef.current = null;
        }
        cancelForwardGlide();
        if (audioRef.current && !audioRef.current.paused) {
          audioRef.current.pause();
        }
        setIsPlaying(false);
        if (isContinuousPlayRef.current) {
          updateCurrentSetting('isContinuousPlay', false);
        }
      },
      onNextTrack: () => {
        unlockBackgroundAudio();
        if (activeCardItem) {
          handleSwipe('right', true);
        }
      },
      onPreviousTrack: () => {
        unlockBackgroundAudio();
        handleUndo();
      },
      onStop: () => {
        stopCumulativeLoop();
        if (isContinuousPlayRef.current) {
          updateCurrentSetting('isContinuousPlay', false);
        }
        stopAudio();
      },
    });
  }, [
    isPlaying,
    activeCardItem,
    handleToggleCumulativePause,
    handleTogglePageAutoListenPause,
    handleTogglePlayPause,
    handleSwipe,
    handleUndo,
    cancelForwardGlide,
    updateCurrentSetting,
    stopCumulativeLoop,
    stopAudio,
  ]);

  // Cycle Huffaz repeat count (1 -> 3 -> 5 -> 7 -> ∞)
  const handleCycleRepeat = useCallback(() => {
    const idx = REPEAT_CYCLE.indexOf(repeatTarget);
    const next = REPEAT_CYCLE[(idx + 1) % REPEAT_CYCLE.length];
    updateCurrentSetting('repeatTarget', next);
    const label = next === 0 ? 'تكرار مستمر (∞)' : next === 1 ? 'بدون تكرار (١×)' : `التكرار ${toArabicDigits(next)} مرات`;
    showToast(label, 'info');
  }, [repeatTarget, updateCurrentSetting, showToast]);

  // Tap on individual word inside revealed segment card, flipped back face, or Full-Ayah card -> seek & play from that word
  const handleWordTapSeek = useCallback(
    (word: Word, wordIdx: number) => {
      const targetCard = mode === 'verse' ? activeCardItem : topCardItem;
      const targetIdx = mode === 'verse' ? currentIndex : (topHistoryEntry?.index ?? -1);
      if (!targetCard) return;
      const url = targetCard.segmentAudioUrl || targetCard.audioUrl;
      const end = targetCard.segmentEndTime ?? targetCard.endTime;
      if (!url) return;
      setActiveWordIndex(wordIdx);
      playAudioSegment(
        url,
        word.startTime ?? targetCard.segmentStartTime ?? targetCard.startTime,
        end,
        targetCard.segmentWords,
        targetIdx
      );
    },
    [mode, activeCardItem, currentIndex, topCardItem, topHistoryEntry, playAudioSegment]
  );

  // Click on Top Revealed Card
  const handleTopCardClick = useCallback(() => {
    if (isCascadingRewind || isMasteryTransitioningRef.current) return;
    if (!topCardItem) return;
    if (mode === 'word') {
      const nextFlip = !isTopCardFlipped;
      setIsTopCardFlipped(nextFlip);
      if (nextFlip) {
        wordPlayTokenRef.current += 1;
        playAudioSegment(
          topCardItem.segmentAudioUrl || topCardItem.audioUrl,
          topCardItem.segmentStartTime ?? topCardItem.startTime,
          topCardItem.segmentEndTime ?? topCardItem.endTime,
          topCardItem.segmentWords,
          topHistoryEntry?.index ?? -1
        );
      } else {
        playWordAudio(topCardItem, topHistoryEntry?.index ?? -1);
      }
    } else {
      wordPlayTokenRef.current += 1;
      playAudioSegment(
        topCardItem.audioUrl,
        topCardItem.startTime,
        topCardItem.endTime,
        topCardItem.segmentWords,
        topHistoryEntry?.index ?? -1
      );
    }
  }, [
    isCascadingRewind,
    topCardItem,
    mode,
    isTopCardFlipped,
    playAudioSegment,
    playWordAudio,
    topHistoryEntry,
  ]);

  // Dragging down on top card -> Pull OVER bottom stack & cascade entire Ayah card-by-card on end-of-Ayah card
  const handleTopCardPullDown = useCallback(
    (offsetY: number): boolean => {
      handleTopDragStateChange(false);
      if (isCascadingRewind || isMasteryTransitioningRef.current) return false;
      const loop = masteryLoopRef.current;
      if (autoSmartReview && (loop.phase === 'page_auto_listen' || loop.phase === 'page_completed')) {
        return false;
      }
      if (history.length === 0 || !topCardItem) return false;
      if (cumulativeLoopRef.current.active) {
        stopCumulativeLoop();
      }

      const minAllowedIdx = autoSmartReview ? loop.pageStartIndex : 0;

      if (topCardItem.isLastOfAyah) {
        const targetAyah = topCardItem.ayahNumber;
        const ayahEntries: HistoryEntry[] = [];
        for (let i = history.length - 1; i >= 0; i--) {
          const entry = history[i];
          if (entry.index < minAllowedIdx) break;
          const card = items[entry.index];
          if (!card || card.ayahNumber !== targetAyah) break;
          ayahEntries.push(entry);
        }
        if (ayahEntries.length > 0) {
          triggerCascadingRewind(ayahEntries, offsetY, undefined, undefined, true);
          return true;
        }
      }

      const lastEntry = history[history.length - 1];
      if (lastEntry.index < minAllowedIdx) return false;
      triggerCascadingRewind([lastEntry], offsetY, undefined, undefined, true);
      return true;
    },
    [
      handleTopDragStateChange,
      isCascadingRewind,
      autoSmartReview,
      history,
      topCardItem,
      items,
      triggerCascadingRewind,
      stopCumulativeLoop,
    ]
  );

  // Jump handlers (Surah, Page, Juz, Hizb Quarter, Ayah)
  const handleSelectSurah = useCallback(
    (surahId: number, startAyah = 1) => {
      cancelCascadingRewind();
      stopAudio();
      setIsTopCardFlipped(false);

      if (autoSmartReview) {
        setIsSettingsOpen(false);
        // Unlock Web Audio synchronously inside the user's Quick Index selection gesture
        if (!audioRef.current) {
          audioRef.current = createBoostedAudioElement();
        }
        ensureAudioBoosterActive(audioRef.current, getCurrentAudioProfile());
      }

      if (surahId === selectedSurahId) {
        const idx = items.findIndex((c) => c.ayahNumber >= startAyah);
        const safeIdx = idx >= 0 ? idx : 0;
        const targetPage = items[safeIdx]?.pageNumber ?? null;
        if (autoSmartReview && targetPage !== null) {
          startPageAutoListen(targetPage);
        } else {
          setCurrentIndex(safeIdx);
          setHistory([]);
          setMasteryLoop(
            createFreshMasteryLoop(
              safeIdx,
              targetPage,
              targetPage !== null ? findPageEndIndex(items, targetPage) : null
            )
          );
        }
      } else {
        pendingJumpAyahRef.current = startAyah;
        pendingAutoListenAfterLoadRef.current = Boolean(autoSmartReview);
        setSelectedSurahId(surahId);
        setCurrentIndex(0);
        setHistory([]);
        setMasteryLoop(createFreshMasteryLoop(0));
      }
    },
    [cancelCascadingRewind, stopAudio, selectedSurahId, items, autoSmartReview, startPageAutoListen]
  );

  const handleJumpToPage = useCallback(
    (pageNum: number) => {
      if (surahsList.length === 0) return;
      const targetSurah =
        surahsList.find((s) => pageNum >= s.startPage && pageNum <= s.endPage) ||
        surahsList.find((s) => s.startPage >= pageNum) ||
        surahsList[0];
      if (!targetSurah) return;

      cancelCascadingRewind();
      stopAudio();
      setIsTopCardFlipped(false);

      if (autoSmartReview) {
        setIsSettingsOpen(false);
        if (!audioRef.current) {
          audioRef.current = createBoostedAudioElement();
        }
        ensureAudioBoosterActive(audioRef.current, getCurrentAudioProfile());
      }

      if (targetSurah.id === selectedSurahId) {
        const idx = items.findIndex((c) => c.pageNumber >= pageNum);
        const safeIdx = idx >= 0 ? idx : 0;
        const resolvedPage = items[safeIdx]?.pageNumber ?? pageNum;
        if (autoSmartReview) {
          startPageAutoListen(resolvedPage);
        } else {
          const pStart = findPageStartIndex(items, resolvedPage);
          const pEnd = findPageEndIndex(items, resolvedPage);
          setCurrentIndex(safeIdx);
          setHistory([]);
          setMasteryLoop(createFreshMasteryLoop(pStart, resolvedPage, pEnd));
        }
      } else {
        pendingJumpPageRef.current = pageNum;
        pendingAutoListenAfterLoadRef.current = Boolean(autoSmartReview);
        setSelectedSurahId(targetSurah.id);
        setCurrentIndex(0);
        setHistory([]);
        setMasteryLoop(createFreshMasteryLoop(0));
      }
    },
    [surahsList, cancelCascadingRewind, stopAudio, selectedSurahId, items, autoSmartReview, startPageAutoListen]
  );

  const handleJumpFromMapping = useCallback(
    (mapping: Record<string, string>) => {
      const entries = Object.entries(mapping);
      if (entries.length === 0) return;
      const [surahStr, rangeStr] = entries[0];
      const surahId = parseInt(surahStr, 10);
      const startAyah = parseInt(rangeStr.split('-')[0], 10) || 1;
      if (!isNaN(surahId)) {
        handleSelectSurah(surahId, startAyah);
      }
    },
    [handleSelectSurah]
  );

  // Prefetch Surah audio files & pre-analyze timings for instant playback
  const handlePrefetchSurahAudio = useCallback(async () => {
    if (!currentSurah || isDownloadingAudio) return;
    setIsDownloadingAudio(true);
    try {
      let loaded = 0;
      const batchSize = 4;

      if (mode === 'word' && wordMushaf === 'mir_mohammadi') {
        const startIdx = Math.max(0, activeAyahNumber - 1);
        const targetAyahs = currentSurah.ayahs.slice(startIdx, startIdx + 24);
        const discoveredChunks: Record<string, MirRecitationChunk[]> = {};
        for (let i = 0; i < targetAyahs.length; i += batchSize) {
          const slice = targetAyahs.slice(i, i + batchSize);
          await Promise.allSettled(
            slice.map(async (ayah) => {
              const prevAyah = currentSurah.ayahs.find((a) => a.number === ayah.number - 1);
              const nextAyah = currentSurah.ayahs.find((a) => a.number === ayah.number + 1);
              const bundle = await loadMirMohammadiVerse(
                currentSurah.number,
                ayah.number,
                ayah.words,
                {
                  prevAyah:
                    prevAyah && prevAyah.words.length > 0
                      ? { ayahNumber: prevAyah.number, words: prevAyah.words }
                      : undefined,
                  nextAyah:
                    nextAyah && nextAyah.words.length > 0
                      ? { ayahNumber: nextAyah.number, words: nextAyah.words }
                      : undefined,
                }
              );
              if (bundle) {
                discoveredChunks[getMirVerseKey(currentSurah.number, ayah.number)] = bundle.chunks;
                loaded++;
              }
            })
          );
        }
        if (Object.keys(discoveredChunks).length > 0) {
          setMirChunksMap((prev) => ({ ...prev, ...discoveredChunks }));
        }
        showToast(
          `تم تجهيز تلاوة الشيخ إبراهيم مير محمدي (${toArabicDigits(loaded)} آية)`,
          'success'
        );
      } else if (mode === 'word' && wordMushaf === 'hisham_al_gamal') {
        const wordItems = cardsByMode.word.slice(currentIndex, currentIndex + 80);
        for (let i = 0; i < wordItems.length; i += 6) {
          const slice = wordItems.slice(i, i + 6);
          await Promise.allSettled(
            slice.map(async (it) => {
              if (!it.audioUrl) return;
              await fetch(it.audioUrl);
              loaded++;
            })
          );
        }
        showToast(
          `تم تجهيز تلاوة الشيخ هشام الجمل لسورة ${currentSurah.name} (${toArabicDigits(loaded)} مقطع)`,
          'success'
        );
      } else if (mode === 'word') {
        const wordItems = cardsByMode.word.slice(currentIndex, currentIndex + 80);
        for (let i = 0; i < wordItems.length; i += 8) {
          const slice = wordItems.slice(i, i + 8);
          await Promise.allSettled(
            slice.map(async (it) => {
              if (!it.audioUrl) return;
              await fetch(it.audioUrl, { mode: 'no-cors' });
              loaded++;
            })
          );
        }
        showToast(
          `تم تجهيز صوت الكلمات لسورة ${currentSurah.name} (${toArabicDigits(loaded)} كلمة)`,
          'success'
        );
      } else {
        const discovered: Record<string, AcousticPauseBoundary[]> = {};
        for (let i = 0; i < currentSurah.ayahs.length; i += batchSize) {
          const slice = currentSurah.ayahs.slice(i, i + batchSize);
          await Promise.allSettled(
            slice.map(async (ayah) => {
              if (!ayah.audioUrl) return;
              const pauses = await analyzeAyahAcousticPauses(ayah, readerId);
              if (pauses) {
                discovered[getAcousticCacheKey(readerId, ayah.audioUrl)] = pauses;
                loaded++;
              } else {
                await fetch(ayah.audioUrl, { mode: 'no-cors' });
                loaded++;
              }
            })
          );
        }

        if (Object.keys(discovered).length > 0) {
          setAcousticPausesMap((prev) => ({ ...prev, ...discovered }));
        }
        showToast(
          `تم تجهيز صوت سورة ${currentSurah.name} وتحليل وقفات القارئ (${toArabicDigits(loaded)} آية)`,
          'success'
        );
      }
    } catch {
      showToast('تعذر تحميل بعض المقاطع الصوتية', 'warning');
    } finally {
      setIsDownloadingAudio(false);
    }
  }, [
    currentSurah,
    isDownloadingAudio,
    mode,
    wordMushaf,
    activeAyahNumber,
    cardsByMode.word,
    currentIndex,
    readerId,
    showToast,
  ]);

  // Modal Ayah inline audio toggle (with Web Audio Studio Loudness Boost)
  const handleToggleModalAyahAudio = useCallback(() => {
    if (!selectedAyahDetails?.audioUrl) return;
    if (!modalAudioRef.current) {
      modalAudioRef.current = createBoostedAudioElement();
      modalAudioRef.current.onended = () => setIsModalAyahPlaying(false);
    }
    const audio = modalAudioRef.current;
    ensureAudioBoosterActive(audio, `reciter_${readerIdRef.current}`);
    if (isModalAyahPlaying) {
      audio.pause();
      setIsModalAyahPlaying(false);
      return;
    }
    stopAudio();
    audio.src = selectedAyahDetails.audioUrl;
    audio.playbackRate = playbackRate;
    audio
      .play()
      .then(() => setIsModalAyahPlaying(true))
      .catch(() => setIsModalAyahPlaying(false));
  }, [selectedAyahDetails, isModalAyahPlaying, stopAudio, playbackRate]);

  // Stop modal audio and close share dialog whenever Ayah details modal closes
  useEffect(() => {
    if (!selectedAyahDetails) {
      setIsAyahShareModalOpen(false);
      if (modalAudioRef.current) {
        modalAudioRef.current.pause();
        setIsModalAyahPlaying(false);
      }
    }
  }, [selectedAyahDetails]);

  // Open Ayah & Tafsir modal for a given ayah number
  const openAyahModal = useCallback(
    (ayahNumber: number) => {
      if (!currentSurah) return;
      const found = currentSurah.ayahs.find((a) => a.number === ayahNumber);
      if (found) setSelectedAyahDetails(found);
    },
    [currentSurah]
  );

  // Rate SRS item (inside SRSDrillView modal)
  const handleRateSrsItem = useCallback(
    (item: SRSItem, rating: 'incorrect' | 'hard' | 'correct') => {
      const nextProfile = recordMemorizationReview(profileRef.current, {
        surahId: item.surahId,
        surahName: item.surahName,
        totalAyahs: profileRef.current.surahProgress[item.surahId]?.totalAyahs || 7,
        ayahNumber: item.ayahNumber,
        pageNumber: item.pageNumber,
        mode: item.mode,
        wordMushaf: item.wordMushaf,
        itemId: item.id,
        text: item.text,
        textTajweed: item.textTajweed,
        audioUrl: item.audioUrl,
        startTime: item.startTime,
        endTime: item.endTime,
        mirStartTime: item.mirStartTime,
        mirEndTime: item.mirEndTime,
        mirSourceAyahNumber: item.mirSourceAyahNumber,
        outcome: rating,
      });
      setProfile(nextProfile);
    },
    []
  );

  // Keyboard shortcuts (non-intrusive, disabled when typing in search or inside modals)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if (e.key === 'Escape') {
        if (editingSplitsAyahNumber !== null) setEditingSplitsAyahNumber(null);
        else if (isAyahShareModalOpen) setIsAyahShareModalOpen(false);
        else if (isOrnamentModalOpen) setIsOrnamentModalOpen(false);
        else if (isReaderModalOpen) setIsReaderModalOpen(false);
        else if (isSRSOpen) setIsSRSOpen(false);
        else if (selectedAyahDetails) setSelectedAyahDetails(null);
        else if (isSettingsOpen) setIsSettingsOpen(false);
        return;
      }

      if (
        isSettingsOpen ||
        isReaderModalOpen ||
        isOrnamentModalOpen ||
        isSRSOpen ||
        selectedAyahDetails ||
        isAyahShareModalOpen ||
        editingSplitsAyahNumber !== null
      ) return;

      if (mode === 'verse') {
        if (e.key === 'ArrowRight' || e.key === 'Enter') {
          e.preventDefault();
          handleVerseSwipe('next');
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          handleVerseSwipe('prev');
        } else if (e.code === 'Space') {
          e.preventDefault();
          handleTogglePlayPause();
        }
        return;
      }

      if (e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'Enter') {
        e.preventDefault();
        handleAnimatedSwipe(e.key === 'ArrowUp' ? 'up' : 'right');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleAnimatedSwipe('left');
      } else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlayPause();
      } else if (e.key.toLowerCase() === 'f' && mode === 'word' && topCardItem) {
        e.preventDefault();
        handleTopCardClick();
      } else if (e.key.toLowerCase() === 'v') {
        setIsPeeking(true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'v') {
        setIsPeeking(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    isSettingsOpen,
    isReaderModalOpen,
    isOrnamentModalOpen,
    isSRSOpen,
    selectedAyahDetails,
    isAyahShareModalOpen,
    editingSplitsAyahNumber,
    handleAnimatedSwipe,
    handleVerseSwipe,
    handleUndo,
    handleTogglePlayPause,
    handleTopCardClick,
    mode,
    topCardItem,
  ]);

  // Context slices for top & bottom fading text areas
  const topContextItems = useMemo(() => {
    if (!showContextText) return [];
    if (mode === 'verse') {
      if (currentIndex <= 0) return [];
      return items.slice(Math.max(0, currentIndex - 2), currentIndex);
    }
    if (history.length === 0) return [];
    const windowSize = mode === 'word' ? 28 : 5;
    const startIdx = Math.max(0, currentIndex - windowSize);
    return items.slice(startIdx, currentIndex);
  }, [showContextText, history.length, mode, currentIndex, items]);

  const bottomContextItems = useMemo(() => {
    if (!showContextText || currentIndex >= items.length) return [];
    const windowSize = mode === 'word' ? 28 : mode === 'verse' ? 2 : 5;
    return items.slice(currentIndex + 1, currentIndex + 1 + windowSize);
  }, [showContextText, mode, currentIndex, items]);

  // Current active page number for select display
  const currentPageNumber =
    activeCardItem?.pageNumber || topCardItem?.pageNumber || currentSurah?.ayahs[0]?.pageNumber || 1;

  // Filtered surahs for quick search inside Settings
  const filteredSurahs = useMemo(() => {
    const q = surahSearch.trim();
    if (!q) return surahsList;
    return surahsList.filter(
      (s) => s.name.includes(q) || String(s.id).includes(q) || toArabicDigits(s.id).includes(q)
    );
  }, [surahsList, surahSearch]);

  // Repeat indicator label shown subtly on top card when repeating
  const repeatIndicatorLabel = useMemo(() => {
    if (!isPlaying) return undefined;
    if (repeatTarget === 0) return '∞';
    if (repeatTarget > 1) return `${toArabicDigits(currentRepeatNum)}/${toArabicDigits(repeatTarget)}`;
    return undefined;
  }, [isPlaying, repeatTarget, currentRepeatNum]);

  const currentReaderName =
    READERS.find((r) => r.id === readerId)?.name || READERS[0].name;

  const isCompletedSurah = !isLoading && items.length > 0 && currentIndex >= items.length;
  const isPageRestrictedMode =
    autoSmartReview &&
    !isContinuousPlay &&
    !cumulativeLoop.active &&
    masteryLoop.pageEndIndex !== null;
  const maxVisibleBottomIndex = isPageRestrictedMode
    ? Math.min(items.length - 1, masteryLoop.pageEndIndex!)
    : items.length - 1;
  const visibleBottomIndex = flyingForwardCard ? currentIndex + 1 : currentIndex;
  const visibleBottomCardItem =
    visibleBottomIndex <= maxVisibleBottomIndex ? items[visibleBottomIndex] || null : null;
  const nextBottomIndex = visibleBottomIndex + 1;
  const nextBottomCardItem =
    nextBottomIndex <= maxVisibleBottomIndex ? items[nextBottomIndex] || null : null;

  const computeBottomCardBadge = (cardItem: (typeof items)[number], cardIdx: number) => {
    if (!autoSmartReview || masteryLoop.pageEndIndex === null || !currentSurah) {
      return undefined;
    }
    const totalInPage = Math.max(1, masteryLoop.pageEndIndex - masteryLoop.pageStartIndex + 1);
    const posInPage = Math.min(totalInPage, Math.max(1, cardIdx - masteryLoop.pageStartIndex + 1));

    const cardId = buildCardSrsId(currentSurah.number, cardItem, mode);
    const cardScore = getCardMasteryScore(profile, cardId);
    const cardTone: 'green' | 'red' | 'neutral' =
      cardScore < 0 ? 'red' : cardScore > 0 ? 'green' : 'neutral';
    const cardFilledSquares = Math.abs(cardScore);

    let pageGreenSum = 0;
    for (let i = masteryLoop.pageStartIndex; i <= masteryLoop.pageEndIndex; i++) {
      const c = items[i];
      if (!c) continue;
      const sc = getCardMasteryScore(profile, buildCardSrsId(currentSurah.number, c, mode));
      if (sc > 0) pageGreenSum += sc;
    }
    const pageMasteryPct = Math.round(
      (pageGreenSum / (totalInPage * CARD_MASTERY_MAX_SQUARES)) * 100
    );

    if (masteryLoop.phase === 'page_auto_listen') {
      return {
        label: masteryLoop.activePageNumber
          ? `استماع صفحة ${toArabicDigits(masteryLoop.activePageNumber)} · ${toArabicDigits(posInPage)}/${toArabicDigits(totalInPage)}`
          : `استماع الصفحة · ${toArabicDigits(posInPage)}/${toArabicDigits(totalInPage)}`,
        stage: cardFilledSquares,
        maxStage: CARD_MASTERY_MAX_SQUARES,
        tone: cardTone,
        isMastered: cardScore >= CARD_MASTERY_MAX_SQUARES,
      };
    }
    if (masteryLoop.phase === 'srs_page_review') {
      const revGroup = masteryLoop.reviewingGroupId
        ? profile.srsGroups[masteryLoop.reviewingGroupId]
        : undefined;
      const pageNumLabel = masteryLoop.activePageNumber ?? revGroup?.pageNumber;
      return {
        label: `مراجعة صفحة ${pageNumLabel ? toArabicDigits(pageNumLabel) : ''} · ${toArabicDigits(posInPage)}/${toArabicDigits(totalInPage)} · ${toArabicDigits(pageMasteryPct)}٪`,
        stage: cardFilledSquares,
        maxStage: CARD_MASTERY_MAX_SQUARES,
        tone: cardTone,
        isMastered: cardScore >= CARD_MASTERY_MAX_SQUARES,
      };
    }
    if (masteryLoop.phase === 'page_practice') {
      const pageTitle = masteryLoop.activePageNumber
        ? `صفحة ${toArabicDigits(masteryLoop.activePageNumber)}`
        : 'الصفحة الحالية';
      return {
        label: `${pageTitle} · ${toArabicDigits(posInPage)}/${toArabicDigits(totalInPage)} · ${toArabicDigits(pageMasteryPct)}٪`,
        stage: cardFilledSquares,
        maxStage: CARD_MASTERY_MAX_SQUARES,
        tone: cardTone,
        isMastered: cardScore >= CARD_MASTERY_MAX_SQUARES,
      };
    }
    return undefined;
  };

  return (
    <div
      dir="rtl"
      className={`theme-${theme} h-[100dvh] w-full overflow-hidden flex flex-col items-center justify-center relative select-none transition-colors duration-300`}
      style={{
        backgroundColor: 'var(--app-bg)',
        backgroundImage: 'var(--app-bg-gradient)',
        color: 'var(--app-text)',
      }}
    >
      {/* Classic Background Pattern Harmonized with Theme Depth (isolated GPU layer for zero repaint jitter) */}
      <img
        src="./assets/art-8-pattern.png"
        alt=""
        aria-hidden="true"
        className={`fixed inset-0 w-full h-full object-cover pointer-events-none select-none z-0 ${
          theme === 'ivory' ? 'mix-blend-multiply' : 'mix-blend-screen'
        }`}
        style={{
          opacity: 'var(--app-pattern-opacity)' as unknown as number,
          transform: 'translateZ(0)',
          filter:
            theme === 'ivory'
              ? undefined
              : 'brightness(1.55) sepia(0.32) saturate(1.15)',
        }}
      />

      {/* Compact Floating Control Bar ONLY while Cumulative Sequential Linking is active */}
      <AnimatePresence>
        {cumulativeLoop.active && (() => {
          const lastSurahAyahNum =
            currentSurah?.ayahs[currentSurah.ayahs.length - 1]?.number ?? 0;
          const canAddNextGroup =
            cumulativeLoop.blockSize > 0 &&
            cumulativeLoop.groupEndAyah > 0 &&
            cumulativeLoop.groupEndAyah < lastSurahAyahNum;
          const isGroupLooping = cumulativeLoop.phase === 'group_link_pass';

          return (
            <motion.div
              initial={{ opacity: 0, y: -14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.2 }}
              className="fixed top-2.5 left-1/2 -translate-x-1/2 z-[45] max-w-[96vw]"
            >
              <div
                className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl border shadow-lg backdrop-blur-md"
                style={{
                  backgroundColor: 'var(--app-modal)',
                  borderColor: 'var(--app-accent)',
                  color: 'var(--app-modal-text)',
                }}
              >
                <Layers size={14} style={{ color: 'var(--app-accent-strong)' }} className="shrink-0" />
                <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-bold whitespace-nowrap">
                  <span>
                    {cumulativeLoop.phase === 'group_link_pass'
                      ? cumulativeLoop.groupCount > 1
                        ? `ربط ${toArabicDigits(cumulativeLoop.groupCount)} م: ${toArabicDigits(cumulativeLoop.rootAnchorAyah)} ← ${toArabicDigits(cumulativeLoop.groupEndAyah)}`
                        : `تكرار: ${toArabicDigits(cumulativeLoop.rootAnchorAyah)} ← ${toArabicDigits(cumulativeLoop.groupEndAyah)}`
                      : cumulativeLoop.phase === 'link_pass'
                        ? `ربط: ${toArabicDigits(cumulativeLoop.anchorAyah)} ← ${toArabicDigits(cumulativeLoop.frontierAyah)}`
                        : `تراكمي: آية ${toArabicDigits(cumulativeLoop.frontierAyah)}`}
                  </span>
                  <span
                    className="text-[10px] font-medium px-1.5 py-0.5 rounded-md"
                    style={{
                      backgroundColor: 'var(--app-modal-surface)',
                      color: 'var(--app-accent-strong)',
                    }}
                  >
                    {cumulativeLoop.phase === 'group_link_pass'
                      ? cumulativeLoop.groupCount > 1
                        ? 'ربط شامل'
                        : 'مكتملة'
                      : cumulativeLoop.phase === 'link_pass'
                        ? 'ربط'
                        : 'تثبيت'}
                  </span>
                </div>

                {/* Next Group Button — placed right between the phase badge and Pause button */}
                {canAddNextGroup && (
                  <button
                    type="button"
                    onClick={handleAdvanceNextCumulativeGroup}
                    title={`الانتقال إلى المجموعة ${toArabicDigits(cumulativeLoop.groupCount + 1)} (${toArabicDigits(cumulativeLoop.blockSize)} آيات) وربطها مع السابق`}
                    aria-label="إضافة المجموعة التالية والربط معها"
                    className="flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] sm:text-[11px] font-bold whitespace-nowrap cursor-pointer transition-all hover:opacity-90 active:scale-95 shrink-0"
                    style={{
                      backgroundColor: isGroupLooping
                        ? 'var(--app-button)'
                        : 'var(--app-modal-surface)',
                      color: isGroupLooping
                        ? 'var(--app-button-text)'
                        : 'var(--app-accent-strong)',
                      borderColor: 'var(--app-accent)',
                    }}
                  >
                    <Plus size={12} className="shrink-0" />
                    <span className="hidden sm:inline">المجموعة التالية</span>
                    <span className="sm:hidden">التالية</span>
                  </button>
                )}

                <div className="flex items-center gap-1 border-r pr-1.5 sm:pr-2 mr-0.5" style={{ borderColor: 'var(--app-modal-border)' }}>
                  <button
                    type="button"
                    onClick={handleToggleCumulativePause}
                    aria-label={cumulativeLoop.isPaused ? 'متابعة التكرار التراكمي' : 'إيقاف مؤقت للتكرار التراكمي'}
                    className="p-1 rounded-lg cursor-pointer transition-colors"
                    style={{
                      backgroundColor: 'var(--app-button)',
                      color: 'var(--app-button-text)',
                    }}
                  >
                    {cumulativeLoop.isPaused ? <Play size={13} /> : <Pause size={13} />}
                  </button>
                  <button
                    type="button"
                    onClick={handleStopCumulativeLoop}
                    aria-label="إنهاء التكرار التراكمي"
                    className="p-1 rounded-lg cursor-pointer transition-colors hover:opacity-80"
                    style={{
                      backgroundColor: 'var(--app-modal-surface)',
                      color: 'var(--app-modal-text)',
                    }}
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>
            </motion.div>
          );
        })()}

        {/* Compact Floating Control Bar while Automatic Page Listening is active */}
        {!cumulativeLoop.active && autoSmartReview && masteryLoop.phase === 'page_auto_listen' && (() => {
          const pageTotal =
            masteryLoop.pageEndIndex !== null
              ? Math.max(1, masteryLoop.pageEndIndex - masteryLoop.pageStartIndex + 1)
              : 1;
          const pagePos = Math.min(
            pageTotal,
            Math.max(1, currentIndex - masteryLoop.pageStartIndex + 1)
          );
          return (
            <motion.div
              initial={{ opacity: 0, y: -14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.2 }}
              className="fixed top-2.5 left-1/2 -translate-x-1/2 z-[45] max-w-[96vw]"
            >
              <div
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl border shadow-lg backdrop-blur-md"
                style={{
                  backgroundColor: 'var(--app-modal)',
                  borderColor: 'var(--app-accent)',
                  color: 'var(--app-modal-text)',
                }}
              >
                <Volume2 size={14} style={{ color: 'var(--app-accent-strong)' }} className="shrink-0" />
                <span className="text-[11px] sm:text-xs font-bold whitespace-nowrap tabular-nums">
                  {masteryLoop.activePageNumber !== null
                    ? `تلاوة صفحة ${toArabicDigits(masteryLoop.activePageNumber)} (${toArabicDigits(pagePos)}/${toArabicDigits(pageTotal)})`
                    : `تلاوة الصفحة (${toArabicDigits(pagePos)}/${toArabicDigits(pageTotal)})`}
                </span>
                <button
                  type="button"
                  onClick={handleSkipPageAutoListenToPractice}
                  className="px-2 py-1 rounded-lg border text-[10px] sm:text-[11px] font-bold whitespace-nowrap cursor-pointer transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--app-modal-surface)',
                    borderColor: 'var(--app-accent)',
                    color: 'var(--app-accent-strong)',
                  }}
                >
                  ابدأ الحفظ
                </button>
                <button
                  type="button"
                  onClick={handleTogglePageAutoListenPause}
                  aria-label={masteryLoop.isListenPaused ? 'متابعة التلاوة التلقائية' : 'إيقاف مؤقت للتلاوة التلقائية'}
                  className="p-1 rounded-lg cursor-pointer transition-colors"
                  style={{
                    backgroundColor: 'var(--app-button)',
                    color: 'var(--app-button-text)',
                  }}
                >
                  {masteryLoop.isListenPaused ? <Play size={13} /> : <Pause size={13} />}
                </button>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* Main Centered Distraction-Free Column (Original max-w-2xl Architecture) */}
      <main
        ref={mainColumnRef}
        className={`w-full max-w-2xl h-full flex flex-col justify-between relative px-1.5 sm:px-3 ${
          flyingRewindCards.length > 0 ||
          flyingUpwardCards.length > 0 ||
          Boolean(flyingForwardCard) ||
          Boolean(flyingVerseCard)
            ? 'z-[35]'
            : 'z-10'
        }`}
      >
        {/* Top Fading Context Lines — generous mb-8/mb-9 clears the 3-card upward stack completely */}
        <div
          className="flex-1 min-h-0 flex flex-col justify-end overflow-hidden px-3 mb-8 sm:mb-9"
          style={{
            WebkitMaskImage: 'linear-gradient(to top, black 62%, transparent 100%)',
            maskImage: 'linear-gradient(to top, black 62%, transparent 100%)',
          }}
        >
          {showContextText && topContextItems.length > 0 && (
            <div
              className="font-quran text-lg sm:text-xl leading-[2.05] text-center pb-1.5"
              style={{
                color: 'var(--app-context-text)',
                filter: 'drop-shadow(var(--context-shadow))',
              }}
            >
              {topContextItems.map((item, idx) => (
                <React.Fragment key={`top-${item.id}-${idx}`}>
                  <span
                    onClick={() => openAyahModal(item.ayahNumber)}
                    className="cursor-pointer hover:opacity-80 transition-opacity"
                  >
                    {item.text}
                  </span>{' '}
                </React.Fragment>
              ))}
            </div>
          )}
        </div>

        {/* Central Sharp-Cornered Card Stage — Full-Height Single Card in 'verse' mode, Dual 50/50 Stack otherwise */}
        <div
          ref={cardStackRef}
          className={`w-full flex-none h-[66vh] z-10 relative ${
            mode === 'verse'
              ? 'block'
              : 'grid grid-rows-[minmax(0,1fr)_minmax(0,1fr)] gap-2'
          }`}
        >
          {mode === 'verse' ? (
            (() => {
              const verseCard = activeCardItem || items[0] || null;
              const versePeekIdx =
                versePeekDirection === 'next' ? currentIndex + 1 : currentIndex - 1;
              const versePeekCard =
                versePeekIdx >= 0 && versePeekIdx < items.length ? items[versePeekIdx] : null;
              const verseAyahObj =
                (verseCard &&
                  currentSurah?.ayahs.find((a) => a.number === verseCard.ayahNumber)) ||
                null;
              const verseMutashabihat = getMutashabihatForAyah(currentSurah, verseAyahObj);
              const hasVerseNote = Boolean(
                currentSurah &&
                  verseCard &&
                  profile.ayahNotes?.[getAyahNoteKey(currentSurah.number, verseCard.ayahNumber)]
              );
              const remainingAhead = Math.max(0, items.length - 1 - currentIndex);
              const previousBehind = Math.max(0, currentIndex);

              return (
                <div
                  className="relative w-full"
                  style={{
                    top: '-0.25cm',
                    height: 'calc(100% + 0.5cm)',
                  }}
                >
                  {/* Subtle Top Stack Depth (Previous Ayahs) */}
                  {[3, 2, 1].map((offset) => {
                    if (previousBehind < offset) return null;
                    return (
                      <div
                        key={`verse-top-stack-${offset}`}
                        className="parchment-card absolute inset-0 rounded-none border pointer-events-none overflow-hidden"
                        style={{
                          backgroundColor: 'var(--app-stack-paper)',
                          borderColor: 'var(--app-stack-border)',
                          boxShadow: 'var(--app-stack-shadow)',
                          transform: `translateY(${-offset * 7}px) scale(${1 - offset * 0.035})`,
                          opacity: 1 - offset * 0.16,
                          zIndex: 4 - offset,
                        }}
                      />
                    );
                  })}

                  {/* Subtle Bottom Stack Depth (Upcoming Ayahs) */}
                  {[3, 2, 1].map((offset) => {
                    if (remainingAhead < offset) return null;
                    return (
                      <div
                        key={`verse-bottom-stack-${offset}`}
                        className="parchment-card absolute inset-0 rounded-none border pointer-events-none overflow-hidden"
                        style={{
                          backgroundColor: 'var(--app-stack-paper)',
                          borderColor: 'var(--app-stack-border)',
                          boxShadow: 'var(--app-stack-shadow)',
                          transform: `translateY(${offset * 7}px) scale(${1 - offset * 0.035})`,
                          opacity: 1 - offset * 0.16,
                          zIndex: 5 - offset,
                        }}
                      />
                    );
                  })}

                  {/* Live Peek Preview Card Underneath (scales seamlessly into place during horizontal drag) */}
                  {versePeekCard && (
                    <div
                      ref={versePreviewRef}
                      className="absolute inset-0 z-10 pointer-events-none will-change-transform"
                      style={{
                        transform: 'translateY(7px) scale(0.965)',
                      }}
                    >
                      <Card
                        text={versePeekCard.text}
                        textTajweed={versePeekCard.textTajweed}
                        isTajweedEnabled={isTajweedEnabled}
                        isBlurred={false}
                        blurLevel={0}
                        surahName={versePeekCard.surahName}
                        ayahNumber={versePeekCard.ayahNumber}
                        pageNumber={versePeekCard.pageNumber}
                        isLastOfSegment={versePeekCard.isLastOfSegment}
                        isLastOfAyah={versePeekCard.isLastOfAyah}
                        ornamentStyle={ornamentStyle}
                        hideFrame={!showEndOfAyahOrnament}
                        mode="verse"
                        theme={theme}
                        fontSizeScale={fontSizeScale}
                        segmentText={versePeekCard.segmentText}
                        segmentTextTajweed={versePeekCard.segmentTextTajweed}
                        segmentWords={versePeekCard.segmentWords}
                      />
                    </div>
                  )}

                  {/* Active Full-Height Ayah Card (Right swipe = Next Ayah, Left swipe = Previous Ayah) */}
                  <div className="relative w-full h-full z-20">
                    {verseCard ? (
                      <HorizontalVerseCard
                        key={`verse-card-${verseCard.id}`}
                        canGoNext={currentIndex < items.length - 1}
                        canGoPrev={currentIndex > 0}
                        disabled={isLoading}
                        onSwipeHorizontal={handleVerseSwipe}
                        onPeekDirectionChange={setVersePeekDirection}
                        onDragProgress={handleVerseDragProgress}
                      >
                        <Card
                          text={verseCard.text}
                          textTajweed={verseCard.textTajweed}
                          isTajweedEnabled={isTajweedEnabled}
                          isBlurred={false}
                          blurLevel={0}
                          onClick={handleVerseCardClick}
                          surahName={verseCard.surahName}
                          ayahNumber={verseCard.ayahNumber}
                          pageNumber={verseCard.pageNumber}
                          isLastOfSegment={verseCard.isLastOfSegment}
                          isLastOfAyah={verseCard.isLastOfAyah}
                          ornamentStyle={ornamentStyle}
                          hideFrame={!showEndOfAyahOrnament}
                          mode="verse"
                          theme={theme}
                          fontSizeScale={fontSizeScale}
                          segmentText={verseCard.segmentText}
                          segmentTextTajweed={verseCard.segmentTextTajweed}
                          segmentWords={verseCard.segmentWords}
                          activeWordIndex={isPlaying ? activeWordIndex : -1}
                          onWordTap={handleWordTapSeek}
                          onMetaClick={() => openAyahModal(verseCard.ayahNumber)}
                          audioProgress={isPlaying ? audioProgress : 0}
                          repeatIndicator={repeatIndicatorLabel}
                          mutashabihatCount={verseMutashabihat.length}
                          onOpenMutashabihat={
                            verseAyahObj && verseMutashabihat.length > 0
                              ? () => setMutashabihatAyah(verseAyahObj)
                              : undefined
                          }
                          hasPersonalNote={hasVerseNote}
                        />
                      </HorizontalVerseCard>
                    ) : (
                      <div
                        className="parchment-card w-full h-full rounded-none border flex flex-col items-center justify-center text-center px-6"
                        style={{
                          backgroundColor: 'var(--app-card)',
                          backgroundImage: 'var(--app-card-sheen)',
                          color: 'var(--app-card-text)',
                          borderColor: 'var(--app-stack-border)',
                          boxShadow: 'var(--app-card-shadow)',
                        }}
                      >
                        <div className="font-amiri text-2xl sm:text-3xl font-bold">
                          {currentSurah ? `سورة ${currentSurah.name}` : 'القرآن الكريم'}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Flying Horizontal Swipe Exit Overlay (velocity-adapted glide right or left) */}
                  {flyingVerseCard && (
                    <motion.div
                      key={flyingVerseCard.key}
                      initial={{
                        x: flyingVerseCard.initialX,
                        y: flyingVerseCard.initialY,
                        rotate: flyingVerseCard.initialRotate,
                        scale: 1.012,
                        opacity: 1,
                      }}
                      animate={{
                        x: flyingVerseCard.exitX,
                        y: flyingVerseCard.initialY + 18,
                        rotate: flyingVerseCard.direction === 'next' ? 11 : -11,
                        scale: 0.98,
                        opacity: 0.35,
                      }}
                      transition={{
                        duration: flyingVerseCard.durationMs / 1000,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="absolute inset-0 pointer-events-none z-50 will-change-transform"
                      style={{
                        boxShadow: '0 24px 48px rgba(0, 0, 0, 0.28)',
                      }}
                    >
                      <Card
                        text={flyingVerseCard.item.text}
                        textTajweed={flyingVerseCard.item.textTajweed}
                        isTajweedEnabled={isTajweedEnabled}
                        isBlurred={false}
                        blurLevel={0}
                        surahName={flyingVerseCard.item.surahName}
                        ayahNumber={flyingVerseCard.item.ayahNumber}
                        pageNumber={flyingVerseCard.item.pageNumber}
                        isLastOfSegment={flyingVerseCard.item.isLastOfSegment}
                        isLastOfAyah={flyingVerseCard.item.isLastOfAyah}
                        ornamentStyle={ornamentStyle}
                        hideFrame={!showEndOfAyahOrnament}
                        mode="verse"
                        theme={theme}
                        fontSizeScale={fontSizeScale}
                        segmentText={flyingVerseCard.item.segmentText}
                        segmentTextTajweed={flyingVerseCard.item.segmentTextTajweed}
                        segmentWords={flyingVerseCard.item.segmentWords}
                      />
                    </motion.div>
                  )}

                  {/* Bottom-Edge Menu FAB Anchored at the Center of the Full-Height Card Bottom Border */}
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => setIsSettingsOpen(true)}
                    aria-label="الإعدادات والفهرس"
                    className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 z-[35] w-11 h-11 rounded-full border-[1.5px] flex items-center justify-center hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--app-fab-bg)',
                      color: 'var(--app-fab-text)',
                      borderColor: 'var(--app-fab-border)',
                      boxShadow: 'var(--app-fab-shadow)',
                    }}
                  >
                    <BookOpen size={20} />
                    {totalScheduledForMode > 0 && (
                      <span
                        className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full border-2"
                        style={{
                          backgroundColor: totalDueForMode > 0 ? '#d97706' : '#1f7a3e',
                          borderColor: 'var(--app-fab-bg)',
                        }}
                      />
                    )}
                  </button>
                </div>
              );
            })()
          ) : (
            <>
          {/* TOP CARD SLOT: Revealed / History Card (z-20 idle, z-40 via DOM ref while dragging down over bottom stack) */}
          <div
            ref={topSlotRef}
            className="relative h-full min-h-0 z-20"
            style={{ transform: 'translateY(-0.25cm)' }}
          >
            {/* 3-Card Stack Depth Behind Top Card */}
            {[3, 2, 1].map((offset) => {
              if (history.length <= offset) return null;
              return (
                <div
                  key={`top-stack-${offset}`}
                  className="parchment-card absolute inset-0 rounded-none border pointer-events-none overflow-hidden"
                  style={{
                    backgroundColor: 'var(--app-stack-paper)',
                    borderColor: 'var(--app-stack-border)',
                    boxShadow: 'var(--app-stack-shadow)',
                    transform: `translateY(${-offset * 7}px) scale(${1 - offset * 0.035})`,
                    opacity: 1 - offset * 0.16,
                    zIndex: 5 - offset,
                  }}
                />
              );
            })}

            <div className="relative w-full h-full z-10">
              {topCardItem ? (
                (() => {
                  const topAyahObj = currentSurah?.ayahs.find(
                    (a) => a.number === topCardItem.ayahNumber
                  ) || null;
                  const topMutashabihat = getMutashabihatForAyah(currentSurah, topAyahObj);
                  const hasTopNote = Boolean(
                    currentSurah &&
                      profile.ayahNotes?.[getAyahNoteKey(currentSurah.number, topCardItem.ayahNumber)]
                  );
                  const skipTopEntryAnim = skipTopEntryAnimIdRef.current === topCardItem.id;
                  return (
                    <motion.div
                      key={`top-card-${topCardItem.id}`}
                      initial={skipTopEntryAnim ? { opacity: 1, y: 0 } : { opacity: 0.9, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={skipTopEntryAnim ? { duration: 0 } : { duration: 0.16 }}
                      onAnimationComplete={() => {
                        if (skipTopEntryAnimIdRef.current === topCardItem.id) {
                          skipTopEntryAnimIdRef.current = null;
                        }
                      }}
                      className="w-full h-full"
                    >
                      <TopPullCard
                        disabled={isCascadingRewind}
                        onPullDown={handleTopCardPullDown}
                        onDragStateChange={handleTopDragStateChange}
                      >
                        <Card
                          text={topCardItem.text}
                          textTajweed={topCardItem.textTajweed}
                          isTajweedEnabled={isTajweedEnabled}
                          isBlurred={false}
                          blurLevel={0}
                          onClick={handleTopCardClick}
                          surahName={topCardItem.surahName}
                          ayahNumber={topCardItem.ayahNumber}
                          pageNumber={topCardItem.pageNumber}
                          segmentPositionLabel={topCardItem.segmentPositionLabel}
                          isLastOfSegment={topCardItem.isLastOfSegment}
                          isLastOfAyah={topCardItem.isLastOfAyah}
                          ornamentStyle={ornamentStyle}
                          hideFrame={!showEndOfAyahOrnament}
                          mode={mode}
                          theme={theme}
                          fontSizeScale={fontSizeScale}
                          segmentText={topCardItem.segmentText}
                          segmentTextTajweed={topCardItem.segmentTextTajweed}
                          segmentWords={topCardItem.segmentWords}
                          isFlipped={isTopCardFlipped}
                          activeWordIndex={
                            isPlaying && (mode === 'segment' || isTopCardFlipped) ? activeWordIndex : -1
                          }
                          onWordTap={handleWordTapSeek}
                          onMetaClick={() => openAyahModal(topCardItem.ayahNumber)}
                          audioProgress={isPlaying ? audioProgress : 0}
                          repeatIndicator={repeatIndicatorLabel}
                          mutashabihatCount={topMutashabihat.length}
                          onOpenMutashabihat={
                            topAyahObj && topMutashabihat.length > 0
                              ? () => setMutashabihatAyah(topAyahObj)
                              : undefined
                          }
                          hasPersonalNote={hasTopNote}
                        />
                      </TopPullCard>
                    </motion.div>
                  );
                })()
              ) : (
                /* Initial Surah Cover Card before first swipe */
                <div
                  className="parchment-card w-full h-full rounded-none border flex flex-col items-center justify-center text-center px-6 relative overflow-hidden"
                  style={{
                    backgroundColor: 'var(--app-card)',
                    backgroundImage: 'var(--app-card-sheen)',
                    color: 'var(--app-card-text)',
                    borderColor: 'var(--app-stack-border)',
                    boxShadow: 'var(--app-card-shadow)',
                  }}
                >
                  <div className="font-amiri text-2xl sm:text-3xl font-bold mb-2">
                    {currentSurah ? `سورة ${currentSurah.name}` : 'القرآن الكريم'}
                  </div>
                  {currentSurah && currentSurah.number !== 9 && currentSurah.number !== 1 && (
                    <div
                      className="font-quran text-xl sm:text-2xl opacity-85"
                      style={{ color: 'var(--app-card-text)' }}
                    >
                      بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ
                    </div>
                  )}
                  <div
                    className="mt-3 text-xs font-sans"
                    style={{ color: 'var(--app-card-muted)' }}
                  >
                    اسحب البطاقة السفلية للبدء · اضغط الأيقونة الوسطى للفهرس والإعدادات
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* BOTTOM CARD SLOT: Active / Blurred Draggable Card (z-10 idle, z-40 via DOM ref while dragging upward OVER top stack) */}
          <div
            ref={bottomSlotRef}
            className="relative h-full min-h-0 z-10"
            style={{ transform: 'translateY(0.25cm)' }}
          >
            {/* 3-Card Stack Depth Behind Bottom Card (offset 1 renders the real next Card with ornaments, metadata, and visible/blurred segment!) */}
            {!(autoSmartReview && masteryLoop.phase === 'page_completed') &&
              [3, 2, 1].map((offset) => {
                if (visibleBottomIndex + offset > maxVisibleBottomIndex) return null;
                if (offset === 1 && nextBottomCardItem && !isActiveCardPreparing) {
                  const nextBottomBadge = computeBottomCardBadge(nextBottomCardItem, nextBottomIndex);
                  return (
                    <div
                      ref={bottomPreviewRef}
                      key={`bottom-stack-preview-${nextBottomCardItem.id}`}
                      className="absolute inset-0 rounded-none pointer-events-none overflow-hidden"
                      style={{
                        boxShadow: 'var(--app-stack-shadow)',
                        transform: 'translateY(7px) scale(0.965)',
                        opacity: 1,
                        zIndex: 4,
                        transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                    >
                      <Card
                        text={nextBottomCardItem.text}
                        textTajweed={nextBottomCardItem.textTajweed}
                        isTajweedEnabled={isTajweedEnabled}
                        isBlurred={true}
                        blurLevel={blurLevel}
                        isPeeking={isPeeking}
                        surahName={nextBottomCardItem.surahName}
                        ayahNumber={nextBottomCardItem.ayahNumber}
                        pageNumber={nextBottomCardItem.pageNumber}
                        segmentPositionLabel={nextBottomCardItem.segmentPositionLabel}
                        isLastOfSegment={nextBottomCardItem.isLastOfSegment}
                        isLastOfAyah={nextBottomCardItem.isLastOfAyah}
                        ornamentStyle={ornamentStyle}
                        hideFrame={!showEndOfAyahOrnament}
                        mode={mode}
                        theme={theme}
                        fontSizeScale={fontSizeScale}
                        srsBadge={nextBottomBadge}
                        isStackPreview={true}
                      />
                    </div>
                  );
                }
                return (
                  <div
                    key={`bottom-stack-${offset}`}
                    className="parchment-card absolute inset-0 rounded-none border pointer-events-none overflow-hidden"
                    style={{
                      backgroundColor: 'var(--app-stack-paper)',
                      borderColor: 'var(--app-stack-border)',
                      boxShadow: 'var(--app-stack-shadow)',
                      transform: `translateY(${offset * 7}px) scale(${1 - offset * 0.035})`,
                      opacity: 1 - offset * 0.16,
                      zIndex: 5 - offset,
                    }}
                  />
                );
              })}

            <div className="relative w-full h-full z-10">
              {autoSmartReview &&
              masteryLoop.phase === 'page_completed' &&
              masteryLoop.completedPageSummary &&
              !flyingForwardCard ? (
                <div
                  className="parchment-card relative overflow-hidden w-full h-full rounded-none border flex flex-col items-center justify-center text-center px-5 py-4 gap-2.5"
                  style={{
                    backgroundColor: 'var(--app-card)',
                    backgroundImage: 'var(--app-card-sheen)',
                    color: 'var(--app-card-text)',
                    borderColor: 'var(--app-accent-strong)',
                    boxShadow: 'var(--app-card-shadow)',
                  }}
                >
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'rgba(34, 197, 94, 0.15)', color: 'var(--app-success)' }}
                  >
                    <Check size={22} />
                  </div>
                  <div className="font-amiri text-xl sm:text-2xl font-bold leading-snug">
                    أتممت صفحة {toArabicDigits(masteryLoop.completedPageSummary.pageNumber)} بنسبة ١٠٠٪
                  </div>
                  <div
                    className="text-xs font-bold flex flex-wrap items-center justify-center gap-2"
                    style={{ color: 'var(--app-accent-strong)' }}
                  >
                    <span>
                      عدد الآيات: {toArabicDigits(masteryLoop.completedPageSummary.ayahCount)}
                    </span>
                    <span className="opacity-40">·</span>
                    <span>
                      عدد المقاطع الصوتية: {toArabicDigits(masteryLoop.completedPageSummary.cardCount)}
                    </span>
                  </div>
                  <p className="text-[11px] sm:text-xs" style={{ color: 'var(--app-card-muted)' }}>
                    تم حفظ الصفحة في جدول الصفحات للتكرار المتباعد
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                    {(masteryLoop.completedPageSummary.nextPageNumber !== null ||
                      selectedSurahId < 114) && (
                      <button
                        type="button"
                        onClick={handleStartNextMasteryPage}
                        className="px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold cursor-pointer flex items-center gap-1.5 shadow-sm transition-transform active:scale-95"
                        style={{
                          backgroundColor: 'var(--app-button)',
                          color: 'var(--app-button-text)',
                        }}
                      >
                        <Play size={14} />
                        <span>
                          {masteryLoop.completedPageSummary.nextPageNumber !== null
                            ? `البدء في الصفحة التالية (صفحة ${toArabicDigits(masteryLoop.completedPageSummary.nextPageNumber)})`
                            : 'البدء في السورة التالية'}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRestartCurrentMasteryPage(false)}
                      className="px-3.5 py-2.5 rounded-lg text-xs font-bold border cursor-pointer flex items-center gap-1.5"
                      style={{
                        borderColor: 'var(--app-modal-border)',
                        color: 'var(--app-card-text)',
                      }}
                    >
                      <RotateCcw size={13} />
                      <span>إعادة الصفحة</span>
                    </button>
                  </div>
                </div>
              ) : isActiveCardPreparing ? (
                <div
                  className="w-full h-full rounded-none border flex flex-col items-center justify-center text-center px-6 gap-3"
                  style={{
                    backgroundColor: 'var(--app-card)',
                    backgroundImage: 'var(--app-card-sheen)',
                    color: 'var(--app-card-text)',
                    borderColor: 'var(--app-stack-border)',
                    boxShadow: 'var(--app-card-shadow)',
                  }}
                >
                  <div
                    className="w-6 h-6 border-2 border-current border-t-transparent rounded-full animate-spin opacity-60"
                    aria-hidden="true"
                  />
                  <div
                    className="text-xs sm:text-sm font-sans opacity-75"
                    style={{ color: 'var(--app-card-muted)' }}
                  >
                    جارٍ مطابقة مقاطع التلاوة للآية...
                  </div>
                </div>
              ) : visibleBottomCardItem ? (
                (() => {
                  const bottomBadge = computeBottomCardBadge(
                    visibleBottomCardItem,
                    visibleBottomIndex
                  );

                  const cardNode = (
                    <Card
                      text={visibleBottomCardItem.text}
                      textTajweed={visibleBottomCardItem.textTajweed}
                      isTajweedEnabled={isTajweedEnabled}
                      isBlurred={true}
                      blurLevel={blurLevel}
                      isPeeking={isPeeking}
                      surahName={visibleBottomCardItem.surahName}
                      ayahNumber={visibleBottomCardItem.ayahNumber}
                      pageNumber={visibleBottomCardItem.pageNumber}
                      segmentPositionLabel={visibleBottomCardItem.segmentPositionLabel}
                      isLastOfSegment={visibleBottomCardItem.isLastOfSegment}
                      isLastOfAyah={visibleBottomCardItem.isLastOfAyah}
                      ornamentStyle={ornamentStyle}
                      hideFrame={!showEndOfAyahOrnament}
                      mode={mode}
                      theme={theme}
                      fontSizeScale={fontSizeScale}
                      srsBadge={bottomBadge}
                    />
                  );

                  return (
                    <motion.div
                      key={`active-card-${visibleBottomCardItem.id}-${masteryLoop.phase}`}
                      initial={
                        flyingForwardCard ? { scale: 0.985, y: 3, opacity: 1 } : false
                      }
                      animate={{ scale: 1, y: 0, opacity: 1 }}
                      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                      className="w-full h-full"
                    >
                      {autoSmartReview && masteryLoop.phase === 'page_auto_listen' ? (
                        cardNode
                      ) : (
                        <DraggableCard
                          onSwipe={handleAnimatedSwipe}
                          onDragStateChange={handleBottomDragStateChange}
                          showMasteryIndicators={autoSmartReview}
                        >
                          {cardNode}
                        </DraggableCard>
                      )}
                    </motion.div>
                  );
                })()
              ) : isPageRestrictedMode && flyingForwardCard ? (
                <div
                  className="w-full h-full rounded-none border opacity-35"
                  style={{
                    backgroundColor: 'var(--app-card)',
                    borderColor: 'var(--app-stack-border)',
                  }}
                />
              ) : isCompletedSurah ? (
                <div
                  className="w-full h-full rounded-none shadow-md border border-black/10 flex flex-col items-center justify-center text-center px-6 gap-3"
                  style={{
                    backgroundColor: 'var(--app-card)',
                    color: 'var(--app-card-text)',
                  }}
                >
                  <div className="font-amiri text-2xl font-bold">
                    أتممت سورة {currentSurah?.name}
                  </div>
                  <p className="text-xs sm:text-sm" style={{ color: 'var(--app-card-muted)' }}>
                    بارك الله في حفظك وتلاوتك
                  </p>
                  <div className="flex items-center gap-2.5 mt-1">
                    <button
                      type="button"
                      onClick={() => handleSelectSurah(selectedSurahId, 1)}
                      className="px-4 py-2 text-xs font-bold border cursor-pointer flex items-center gap-1.5"
                      style={{
                        borderColor: 'var(--app-modal-border)',
                        color: 'var(--app-card-text)',
                      }}
                    >
                      <RotateCcw size={14} />
                      <span>إعادة السورة</span>
                    </button>
                    {selectedSurahId < 114 && (
                      <button
                        type="button"
                        onClick={() => handleSelectSurah(selectedSurahId + 1, 1)}
                        className="px-4 py-2 text-xs font-bold cursor-pointer flex items-center gap-1.5"
                        style={{
                          backgroundColor: 'var(--app-button)',
                          color: 'var(--app-button-text)',
                        }}
                      >
                        <span>السورة التالية</span>
                        <ChevronLeft size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ) : loadError ? (
                <div
                  className="w-full h-full rounded-none shadow-md border border-black/10 flex flex-col items-center justify-center text-center px-6 gap-3"
                  style={{
                    backgroundColor: 'var(--app-card)',
                    color: 'var(--app-card-text)',
                  }}
                >
                  <p className="text-sm font-medium">{loadError}</p>
                  <button
                    type="button"
                    onClick={() => {
                      const current = selectedSurahId;
                      setSelectedSurahId(current === 1 ? 2 : 1);
                      window.setTimeout(() => setSelectedSurahId(current), 20);
                    }}
                    className="px-4 py-2 text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor: 'var(--app-button)',
                      color: 'var(--app-button-text)',
                    }}
                  >
                    إعادة المحاولة
                  </button>
                </div>
              ) : null}
            </div>
          </div>

          {/* Smooth Bottom-to-Top Card Glide Overlay (Manual Right/Left/Up Swipes + Auto Playback) */}
          {flyingForwardCard && (
            <div className="absolute inset-0 pointer-events-none z-50">
              <motion.div
                key={flyingForwardCard.key}
                initial={{
                  x: flyingForwardCard.initialX ?? 0,
                  y: flyingForwardCard.initialY ?? 0,
                  rotate: flyingForwardCard.initialRotate ?? 0,
                  scale: flyingForwardCard.initialX || flyingForwardCard.initialY ? 1.018 : 1,
                  boxShadow:
                    flyingForwardCard.initialX || flyingForwardCard.initialY
                      ? '0 22px 44px rgba(0, 0, 0, 0.28)'
                      : '0 6px 18px rgba(0, 0, 0, 0.12)',
                }}
                animate={{
                  x: 0,
                  y: flyingForwardCard.travelY,
                  rotate: 0,
                  scale: [
                    flyingForwardCard.initialX || flyingForwardCard.initialY ? 1.018 : 1,
                    1.034,
                    1.014,
                    1,
                  ],
                  boxShadow: [
                    flyingForwardCard.initialX || flyingForwardCard.initialY
                      ? '0 22px 44px rgba(0, 0, 0, 0.28)'
                      : '0 6px 18px rgba(0, 0, 0, 0.12)',
                    '0 28px 56px rgba(0, 0, 0, 0.26)',
                    '0 16px 34px rgba(0, 0, 0, 0.18)',
                    '0 8px 20px rgba(0, 0, 0, 0.12)',
                  ],
                }}
                transition={{
                  duration: flyingForwardCard.durationMs / 1000,
                  ease: [0.22, 1, 0.36, 1],
                  scale: {
                    duration: flyingForwardCard.durationMs / 1000,
                    times: [0, 0.38, 0.76, 1],
                    ease: 'easeInOut',
                  },
                  boxShadow: {
                    duration: flyingForwardCard.durationMs / 1000,
                    times: [0, 0.38, 0.76, 1],
                    ease: 'easeInOut',
                  },
                }}
                className="absolute left-0 right-0 will-change-transform"
                style={{
                  top: flyingForwardCard.startTop,
                  height: flyingForwardCard.height,
                  zIndex: 55,
                }}
              >
                <Card
                  text={flyingForwardCard.item.text}
                  textTajweed={flyingForwardCard.item.textTajweed}
                  isTajweedEnabled={isTajweedEnabled}
                  isBlurred={!flyingForwardCard.isRevealed}
                  blurLevel={flyingForwardCard.isRevealed ? 0 : blurLevel}
                  surahName={flyingForwardCard.item.surahName}
                  ayahNumber={flyingForwardCard.item.ayahNumber}
                  pageNumber={flyingForwardCard.item.pageNumber}
                  segmentPositionLabel={flyingForwardCard.item.segmentPositionLabel}
                  isLastOfSegment={flyingForwardCard.item.isLastOfSegment}
                  isLastOfAyah={flyingForwardCard.item.isLastOfAyah}
                  ornamentStyle={ornamentStyle}
                  hideFrame={!showEndOfAyahOrnament}
                  mode={mode}
                  theme={theme}
                  fontSizeScale={fontSizeScale}
                  segmentText={flyingForwardCard.item.segmentText}
                  segmentTextTajweed={flyingForwardCard.item.segmentTextTajweed}
                  segmentWords={flyingForwardCard.item.segmentWords}
                />
                {autoSmartReview && flyingForwardCard.swipeDirection === 'left' && (
                  <div className="pointer-events-none absolute inset-0 border-4 border-red-600/75 bg-red-600/10 flex items-start justify-start p-3 z-30">
                    <span className="bg-red-700 text-white text-xs font-bold px-2.5 py-1 shadow">
                      للمراجعة
                    </span>
                  </div>
                )}
              </motion.div>
            </div>
          )}

          {/* Medium-Speed Bottom-to-Top Spaced Repetition Group Pull Overlay */}
          {flyingUpwardCards.length > 0 && (
            <div className="absolute inset-0 pointer-events-none z-50">
              {flyingUpwardCards.map((fc) => (
                <motion.div
                  key={fc.key}
                  initial={{
                    y: 0,
                    scale: 0.985,
                    opacity: 1,
                    boxShadow: '0 8px 20px rgba(0, 0, 0, 0.16)',
                  }}
                  animate={{
                    y: fc.travelY,
                    scale: [0.985, 1.032, 1.012, 1],
                    opacity: fc.fadeOutAtTop ? [1, 1, 0.85, 0] : 1,
                    boxShadow: [
                      '0 8px 20px rgba(0, 0, 0, 0.16)',
                      '0 26px 50px rgba(0, 0, 0, 0.30)',
                      '0 16px 32px rgba(0, 0, 0, 0.20)',
                      '0 8px 18px rgba(0, 0, 0, 0.12)',
                    ],
                  }}
                  transition={{
                    duration: fc.durationMs / 1000,
                    ease: [0.22, 1, 0.36, 1],
                    scale: {
                      duration: fc.durationMs / 1000,
                      times: [0, 0.42, 0.78, 1],
                      ease: 'easeInOut',
                    },
                    boxShadow: {
                      duration: fc.durationMs / 1000,
                      times: [0, 0.42, 0.78, 1],
                      ease: 'easeInOut',
                    },
                  }}
                  className="absolute left-0 right-0 will-change-transform"
                  style={{
                    top: fc.startTop,
                    height: fc.height,
                    zIndex: fc.zIndex,
                  }}
                >
                  <Card
                    text={fc.item.text}
                    textTajweed={fc.item.textTajweed}
                    isTajweedEnabled={isTajweedEnabled}
                    isBlurred={false}
                    blurLevel={0}
                    surahName={fc.item.surahName}
                    ayahNumber={fc.item.ayahNumber}
                    pageNumber={fc.item.pageNumber}
                    segmentPositionLabel={fc.item.segmentPositionLabel}
                    isLastOfSegment={fc.item.isLastOfSegment}
                    isLastOfAyah={fc.item.isLastOfAyah}
                    ornamentStyle={ornamentStyle}
                    hideFrame={!showEndOfAyahOrnament}
                    mode={mode}
                    theme={theme}
                    fontSizeScale={fontSizeScale}
                    segmentText={fc.item.segmentText}
                    segmentTextTajweed={fc.item.segmentTextTajweed}
                    segmentWords={fc.item.segmentWords}
                  />
                </motion.div>
              ))}
            </div>
          )}

          {/* Flying Card-by-Card Cascading Rewind Overlay (glides physically OVER TOP of Bottom Card Stack) */}
          {flyingRewindCards.length > 0 && (
            <div className="absolute inset-0 pointer-events-none z-50">
              {flyingRewindCards.map((fc) => (
                <motion.div
                  key={fc.key}
                  initial={{ y: fc.startY, scale: 1.015, opacity: 1 }}
                  animate={{ y: fc.dropY, scale: 1, opacity: 1 }}
                  transition={{ duration: (fc.durationMs ?? 380) / 1000, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute left-0 right-0"
                  style={{
                    top: '-0.25cm',
                    height: 'calc(50% - 4px)',
                    zIndex: fc.zIndex,
                    boxShadow: '0 20px 40px rgba(0, 0, 0, 0.25)',
                  }}
                >
                  <Card
                    text={fc.item.text}
                    textTajweed={fc.item.textTajweed}
                    isTajweedEnabled={isTajweedEnabled}
                    isBlurred={false}
                    blurLevel={0}
                    surahName={fc.item.surahName}
                    ayahNumber={fc.item.ayahNumber}
                    pageNumber={fc.item.pageNumber}
                    segmentPositionLabel={fc.item.segmentPositionLabel}
                    isLastOfSegment={fc.item.isLastOfSegment}
                    isLastOfAyah={fc.item.isLastOfAyah}
                    ornamentStyle={ornamentStyle}
                    hideFrame={!showEndOfAyahOrnament}
                    mode={mode}
                    theme={theme}
                    fontSizeScale={fontSizeScale}
                  />
                </motion.div>
              ))}
            </div>
          )}
            </>
          )}
        </div>

        {/* Bottom Fading Context Lines — extra top margin in Full-Ayah mode clears the bottom-edge FAB cleanly */}
        <div
          className={`flex-1 min-h-0 flex flex-col justify-start overflow-hidden px-3 ${
            mode === 'verse' ? 'mt-11 sm:mt-12' : 'mt-8 sm:mt-9'
          }`}
          style={{
            WebkitMaskImage: 'linear-gradient(to bottom, black 62%, transparent 100%)',
            maskImage: 'linear-gradient(to bottom, black 62%, transparent 100%)',
          }}
        >
          {showContextText && bottomContextItems.length > 0 && (
            <div
              className="font-quran text-lg sm:text-xl leading-[2.05] text-center pt-1.5"
              style={{
                color: 'var(--app-context-text)',
                filter: 'drop-shadow(var(--context-shadow))',
              }}
            >
              {bottomContextItems.map((item, idx) => (
                <React.Fragment key={`bottom-${item.id}-${idx}`}>
                  <span
                    onClick={() => openAyahModal(item.ayahNumber)}
                    className="cursor-pointer hover:opacity-80 transition-opacity"
                  >
                    {item.text}
                  </span>{' '}
                </React.Fragment>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Theme-Harmonized Centered Floating Settings & Index Medallion (Dual-Card Modes only) */}
      {mode !== 'verse' && (
        <button
          type="button"
          onClick={() => setIsSettingsOpen(true)}
          aria-label="الإعدادات والفهرس"
          className="fixed top-1/2 left-1/2 z-20 -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full border-[1.5px] flex items-center justify-center hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer"
          style={{
            backgroundColor: 'var(--app-fab-bg)',
            color: 'var(--app-fab-text)',
            borderColor: 'var(--app-fab-border)',
            boxShadow: 'var(--app-fab-shadow)',
          }}
        >
          <BookOpen size={20} />
          {totalScheduledForMode > 0 && (
            <span
              className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full border-2"
              style={{
                backgroundColor: totalDueForMode > 0 ? '#d97706' : '#1f7a3e',
                borderColor: 'var(--app-fab-bg)',
              }}
            />
          )}
        </button>
      )}

      {/* Loading Overlay (z-[45] strictly below Settings Modal z-50 so switching inside Settings never flashes) */}
      <AnimatePresence>
        {isLoading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 z-[45] bg-black/40 flex items-center justify-center pointer-events-none"
          >
            <div
              className="px-5 py-3 rounded-xl shadow-xl flex items-center gap-3 text-sm font-medium"
              style={{
                backgroundColor: 'var(--app-modal)',
                color: 'var(--app-modal-text)',
              }}
            >
              <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              <span>جاري تحميل السورة...</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Original Compact Settings & Index Modal (z-50) */}
      <AnimatePresence>
        {isSettingsOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setIsSettingsOpen(false)}
            className="fixed inset-0 z-50 bg-black/62 flex items-center justify-center p-3 sm:p-4"
          >
            <motion.div
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 8, opacity: 0 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[90dvh] rounded-2xl shadow-2xl border flex flex-col overflow-hidden"
              style={{
                backgroundColor: 'var(--app-modal)',
                borderColor: 'var(--app-modal-border)',
                color: 'var(--app-modal-text)',
              }}
            >
              {/* Modal Top Row: Theme Circles + Close */}
              <div
                className="px-4 py-3 border-b flex items-center justify-between shrink-0"
                style={{ borderColor: 'var(--app-modal-border)' }}
              >
                <div className="flex items-center gap-2 flex-wrap">
                  {APP_THEMES.map((t) => {
                    const isSelected = theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTheme(t.id)}
                        title={t.name}
                        aria-label={t.name}
                        className="w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 cursor-pointer flex items-center justify-center relative"
                        style={{
                          background: `linear-gradient(135deg, ${t.swatch} 58%, ${t.accent} 100%)`,
                          borderColor: isSelected ? 'var(--app-accent-strong)' : 'rgba(128,128,128,0.32)',
                          boxShadow: isSelected ? `0 0 0 2px var(--app-modal), 0 0 0 4px ${t.accent}` : 'none',
                        }}
                      >
                        {isSelected && (
                          <Check
                            size={13}
                            strokeWidth={2.75}
                            className={t.isLight ? 'text-stone-900' : 'text-white drop-shadow'}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(false)}
                  className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/10 cursor-pointer"
                  aria-label="إغلاق"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar">
                {/* Mode Toggle: كلمة بكلمة | مقطع صوتي | آية كاملة (Instant Switching) */}
                <div
                  className="grid grid-cols-3 gap-1 p-1 rounded-xl border"
                  style={{
                    backgroundColor: 'var(--app-modal-surface)',
                    borderColor: 'var(--app-modal-border)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => handleSwitchMode('word')}
                    className="py-2 px-1 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: mode === 'word' ? 'var(--app-button)' : 'transparent',
                      color: mode === 'word' ? 'var(--app-button-text)' : 'var(--app-modal-muted)',
                    }}
                  >
                    كلمة بكلمة
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchMode('segment')}
                    className="py-2 px-1 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: mode === 'segment' ? 'var(--app-button)' : 'transparent',
                      color: mode === 'segment' ? 'var(--app-button-text)' : 'var(--app-modal-muted)',
                    }}
                  >
                    مقطع صوتي
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchMode('verse')}
                    className="py-2 px-1 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: mode === 'verse' ? 'var(--app-button)' : 'transparent',
                      color: mode === 'verse' ? 'var(--app-button-text)' : 'var(--app-modal-muted)',
                    }}
                  >
                    آية كاملة
                  </button>
                </div>

                {/* Audio & Display Quick Controls Bar */}
                <div className="grid grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={handleTogglePlayPause}
                    className="flex flex-col items-center justify-center gap-1 py-2.5 rounded-xl border text-[11px] font-bold cursor-pointer transition-colors"
                    style={{
                      backgroundColor: isPlaying ? 'var(--app-button)' : 'var(--app-modal-surface)',
                      color: isPlaying ? 'var(--app-button-text)' : 'var(--app-modal-text)',
                      borderColor: 'var(--app-modal-border)',
                    }}
                  >
                    {isPlaying ? <Pause size={18} /> : <Play size={18} />}
                    <span>{isPlaying ? 'إيقاف' : 'تشغيل'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCycleRepeat}
                    className="flex flex-col items-center justify-center gap-1 py-2.5 rounded-xl border text-[11px] font-bold cursor-pointer transition-colors relative"
                    style={{
                      backgroundColor: repeatTarget !== 1 ? 'var(--app-button)' : 'var(--app-modal-surface)',
                      color: repeatTarget !== 1 ? 'var(--app-button-text)' : 'var(--app-modal-text)',
                      borderColor: 'var(--app-modal-border)',
                    }}
                  >
                    <Repeat size={18} />
                    <span>
                      {repeatTarget === 0
                        ? 'تكرار ∞'
                        : repeatTarget === 1
                          ? 'تكرار ١×'
                          : `تكرار ${toArabicDigits(repeatTarget)}×`}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const nextVal = !isContinuousPlay;
                      if (nextVal) {
                        unlockBackgroundAudio();
                      }
                      if (nextVal && cumulativeLoopRef.current.active) {
                        stopCumulativeLoop();
                      }
                      updateCurrentSetting('isContinuousPlay', nextVal);
                    }}
                    className="flex flex-col items-center justify-center gap-1 py-2.5 rounded-xl border text-[11px] font-bold cursor-pointer transition-colors"
                    style={{
                      backgroundColor: isContinuousPlay ? 'var(--app-button)' : 'var(--app-modal-surface)',
                      color: isContinuousPlay ? 'var(--app-button-text)' : 'var(--app-modal-text)',
                      borderColor: 'var(--app-modal-border)',
                    }}
                  >
                    <FastForward size={18} />
                    <span>مستمر</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => updateCurrentSetting('isTajweedEnabled', !isTajweedEnabled)}
                    className="flex flex-col items-center justify-center gap-1 py-2.5 rounded-xl border text-[11px] font-bold cursor-pointer transition-colors"
                    style={{
                      backgroundColor: isTajweedEnabled ? 'var(--app-button)' : 'var(--app-modal-surface)',
                      color: isTajweedEnabled ? 'var(--app-button-text)' : 'var(--app-modal-text)',
                      borderColor: 'var(--app-modal-border)',
                    }}
                  >
                    <Palette size={18} />
                    <span>التجويد</span>
                  </button>
                </div>

                {/* Cumulative Sequential Linking (Dual-Card Modes) */}
                {mode !== 'verse' && (
                <div
                  className="p-3 rounded-xl border space-y-2.5"
                  style={{
                    backgroundColor: 'var(--app-modal-surface)',
                    borderColor: cumulativeLoop.active
                      ? 'var(--app-accent)'
                      : 'var(--app-modal-border)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        <Layers size={14} style={{ color: 'var(--app-accent-strong)' }} />
                        <span>التكرار التراكمي (الربط المتسلسل)</span>
                      </div>
                      <div
                        className="text-[11px] mt-0.5 leading-snug"
                        style={{ color: 'var(--app-modal-muted)' }}
                      >
                        تكرار تراكمي داخل المجموعة المحددة فقط، مع زر لإضافة المجموعة التالية وربط المجموعات معاً
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        cumulativeLoop.active
                          ? handleStopCumulativeLoop()
                          : handleStartCumulativeLoop()
                      }
                      className="px-3 py-1.5 rounded-lg border text-xs font-bold shrink-0 cursor-pointer transition-colors"
                      style={{
                        backgroundColor: cumulativeLoop.active
                          ? 'var(--app-danger)'
                          : 'var(--app-button)',
                        color: cumulativeLoop.active
                          ? '#ffffff'
                          : 'var(--app-button-text)',
                        borderColor: 'transparent',
                      }}
                    >
                      {cumulativeLoop.active ? 'إيقاف' : 'بدء الربط'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[11px] font-medium shrink-0"
                      style={{ color: 'var(--app-modal-muted)' }}
                    >
                      نطاق المجموعة:
                    </span>
                    <div className="grid grid-cols-4 gap-1 flex-1">
                      {CUMULATIVE_BLOCK_OPTIONS.map((opt) => {
                        const selected = cumulativeBlockSize === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setCumulativeBlockSize(opt.value);
                              if (cumulativeLoop.active) {
                                const lastAyahNum =
                                  currentSurah?.ayahs[currentSurah.ayahs.length - 1]?.number ?? 0;
                                setCumulativeLoop((prev) => {
                                  const nextGroupEnd =
                                    opt.value > 0
                                      ? Math.min(
                                          lastAyahNum || prev.anchorAyah + opt.value - 1,
                                          Math.max(prev.frontierAyah, prev.anchorAyah + opt.value - 1)
                                        )
                                      : 0;
                                  const nextPhase =
                                    opt.value === 0 && prev.phase === 'group_link_pass'
                                      ? 'link_pass'
                                      : prev.phase;
                                  const updated: CumulativeLoopState = {
                                    ...prev,
                                    blockSize: opt.value,
                                    groupEndAyah: nextGroupEnd,
                                    phase: nextPhase,
                                  };
                                  cumulativeLoopRef.current = updated;
                                  return updated;
                                });
                              }
                            }}
                            className="py-1 px-1.5 rounded-lg border text-[10px] sm:text-[11px] font-bold cursor-pointer transition-colors"
                            style={{
                              backgroundColor: selected
                                ? 'var(--app-button)'
                                : 'var(--app-modal)',
                              color: selected
                                ? 'var(--app-button-text)'
                                : 'var(--app-modal-text)',
                              borderColor: 'var(--app-modal-border)',
                            }}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
                )}

                {/* Sliders + Reciters & Context Controls */}
                <div
                  className="space-y-3 p-3 rounded-xl border"
                  style={{
                    backgroundColor: 'var(--app-modal-surface)',
                    borderColor: 'var(--app-modal-border)',
                  }}
                >
                  {/* Speed + Reciters Button */}
                  <div className="flex items-center gap-3">
                    <div className="flex-1">
                      <div className="flex justify-between text-xs font-medium mb-1">
                        <span>السرعة</span>
                        <span className="tabular-nums">{playbackRate.toFixed(1)}×</span>
                      </div>
                      <input
                        type="range"
                        min="0.7"
                        max="1.8"
                        step="0.1"
                        value={playbackRate}
                        onChange={(e) =>
                          updateCurrentSetting('playbackRate', parseFloat(e.target.value))
                        }
                        className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-[var(--app-button)] bg-black/15"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsReaderModalOpen(true)}
                      className="px-3 py-2 rounded-lg border text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer hover:opacity-90"
                      style={{
                        backgroundColor: 'var(--app-modal)',
                        borderColor: 'var(--app-modal-border)',
                        color: 'var(--app-modal-text)',
                      }}
                    >
                      <Users size={14} />
                      <span>{mode === 'word' ? 'القارئ' : 'القراء'}</span>
                    </button>
                  </div>

                  {/* Blur + Context Toggle */}
                  <div className="flex items-center gap-3">
                    {mode !== 'verse' ? (
                      <div className="flex-1">
                        <div className="flex justify-between text-xs font-medium mb-1">
                          <span>التمويه</span>
                          <span>
                            {blurLevel === 0
                              ? 'واضح'
                              : blurLevel >= 10
                                ? 'إخفاء تام'
                                : toArabicDigits(blurLevel)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="10"
                          step="1"
                          value={blurLevel}
                          onChange={(e) =>
                            updateCurrentSetting('blurLevel', parseInt(e.target.value, 10))
                          }
                          className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-[var(--app-button)] bg-black/15"
                        />
                      </div>
                    ) : (
                      <div className="flex-1 text-xs font-medium" style={{ color: 'var(--app-modal-muted)' }}>
                        اسحب يميناً للآية التالية ويساراً للآية السابقة
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => updateCurrentSetting('showContextText', !showContextText)}
                      className="px-3 py-2 rounded-lg border text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
                      style={{
                        backgroundColor: showContextText ? 'var(--app-button)' : 'var(--app-modal)',
                        borderColor: 'var(--app-modal-border)',
                        color: showContextText ? 'var(--app-button-text)' : 'var(--app-modal-text)',
                      }}
                    >
                      {showContextText ? <Eye size={14} /> : <EyeOff size={14} />}
                      <span>السياق</span>
                    </button>
                  </div>

                  {/* Font Size Slider */}
                  <div>
                    <div className="flex justify-between text-xs font-medium mb-1">
                      <span>حجم الخط</span>
                      <span>{toArabicDigits(Math.round(fontSizeScale * 100))}٪</span>
                    </div>
                    <input
                      type="range"
                      min="0.8"
                      max="1.35"
                      step="0.05"
                      value={fontSizeScale}
                      onChange={(e) =>
                        updateCurrentSetting('fontSizeScale', parseFloat(e.target.value))
                      }
                      className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-[var(--app-button)] bg-black/15"
                    />
                  </div>

                  {/* Manual Segment / Word-Mode Splitter & Word Highlight Calibration Row (All 3 Modes) */}
                  {(mode === 'segment' || mode === 'verse' || mode === 'word') && currentSurah && (() => {
                    const targetAyahNum =
                      mode === 'verse'
                        ? activeCardItem?.ayahNumber || 1
                        : topCardItem?.ayahNumber || activeCardItem?.ayahNumber || 1;
                    const targetAyah = ayahsWithSegments.find((a) => a.number === targetAyahNum);
                    if (!targetAyah || targetAyah.words.length <= 1) return null;

                    const effectiveWbwMushaf: WordMushafId =
                      wordMushaf === 'hisham_al_gamal' &&
                      !isHishamAlGamalAvailableForAyah(currentSurah.number, targetAyah.number)
                        ? 'mir_mohammadi'
                        : wordMushaf;

                    const hasCustomText =
                      mode === 'word'
                        ? profile.customAyahSplits?.[
                            getCustomWordModeSplitKey(
                              effectiveWbwMushaf,
                              currentSurah.number,
                              targetAyah.number
                            )
                          ] !== undefined
                        : profile.customAyahSplits?.[
                            getCustomSplitKey(currentSurah.number, targetAyah.number)
                          ] !== undefined;
                    const hasCustomAudio =
                      mode === 'word'
                        ? effectiveWbwMushaf === 'mir_mohammadi' &&
                          profile.customAyahAudioSplits?.[
                            getCustomWordModeAudioSplitKey(
                              effectiveWbwMushaf,
                              currentSurah.number,
                              targetAyah.number
                            )
                          ] !== undefined
                        : profile.customAyahAudioSplits?.[
                            getCustomAudioSplitKey(readerId, currentSurah.number, targetAyah.number)
                          ] !== undefined;
                    const hasCustomWords =
                      mode !== 'word' &&
                      profile.customAyahWordTimings?.[
                        getCustomWordTimingsKey(readerId, currentSurah.number, targetAyah.number)
                      ] !== undefined;
                    const hasCustom =
                      mode === 'verse'
                        ? hasCustomWords
                        : mode === 'word'
                          ? hasCustomText || hasCustomAudio
                          : hasCustomText || hasCustomAudio || hasCustomWords;

                    const wordModeAyahCardCount =
                      mode === 'word'
                        ? cardsByMode.word.filter((c) => c.ayahNumber === targetAyah.number).length
                        : targetAyah.segments.length;

                    return (
                      <div
                        className="flex items-center justify-between gap-2 pt-2 border-t"
                        style={{ borderColor: 'var(--app-modal-border)' }}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold flex items-center gap-1.5">
                            <span>
                              {mode === 'verse'
                                ? 'ضبط حركة العلامة على الكلمات'
                                : mode === 'word'
                                  ? 'تعديل تقطيع كلمات الآية'
                                  : 'تعديل تقطيع ومزامنة الآية'}
                            </span>
                            {hasCustom && (
                              <span
                                className="text-[10px] px-1.5 py-0.5 rounded font-bold"
                                style={{
                                  backgroundColor: 'var(--app-button)',
                                  color: 'var(--app-button-text)',
                                }}
                              >
                                مخصّص
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] truncate" style={{ color: 'var(--app-modal-muted)' }}>
                            {mode === 'verse' ? (
                              <>
                                سورة {currentSurah.name} · آية {toArabicDigits(targetAyah.number)} ({toArabicDigits(targetAyah.words.filter((w) => w.charType === 'word').length)} كلمة)
                              </>
                            ) : (
                              <>
                                سورة {currentSurah.name} · آية {toArabicDigits(targetAyah.number)} ({toArabicDigits(wordModeAyahCardCount)}{' '}
                                {wordModeAyahCardCount === 1 ? 'كارت' : wordModeAyahCardCount === 2 ? 'كارتان' : 'كروت'})
                              </>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            stopAudio();
                            setIsSettingsOpen(false);
                            setEditingSplitsMode(mode);
                            setEditingSplitsInitialTab(mode === 'verse' ? 'words' : 'text');
                            setEditingSplitsAyahNumber(targetAyah.number);
                          }}
                          className="px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer hover:opacity-90"
                          style={{
                            backgroundColor: 'var(--app-button)',
                            borderColor: 'var(--app-button)',
                            color: 'var(--app-button-text)',
                          }}
                        >
                          {mode === 'verse' ? <Highlighter size={13} /> : <Scissors size={13} />}
                          <span>{mode === 'verse' ? 'ضبط العلامة' : 'تعديل التقطيع'}</span>
                        </button>
                      </div>
                    );
                  })()}

                  {/* Card Ornament Manager Row */}
                  <div
                    className="flex items-center justify-between gap-2 pt-2 border-t"
                    style={{ borderColor: 'var(--app-modal-border)' }}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold">زخارف الكروت ونهاية الآية</div>
                      <div className="text-[11px] truncate" style={{ color: 'var(--app-modal-muted)' }}>
                        {showEndOfAyahOrnament
                          ? AYAH_ORNAMENT_STYLES.find((s) => s.id === ornamentStyle)?.name || 'المصحف الشريف'
                          : 'مخفية (إطار بسيط)'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsOrnamentModalOpen(true)}
                      className="px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer hover:opacity-90"
                      style={{
                        backgroundColor: 'var(--app-modal)',
                        borderColor: 'var(--app-modal-border)',
                        color: 'var(--app-modal-text)',
                      }}
                    >
                      <Sparkles size={13} />
                      <span>إدارة الزخارف ({toArabicDigits(AYAH_ORNAMENT_STYLES.length)})</span>
                    </button>
                  </div>

                  {/* Active Audio Source Indicator */}
                  <div
                    className="flex items-center justify-between text-[11px] pt-1 border-t gap-2"
                    style={{
                      borderColor: 'var(--app-modal-border)',
                      color: 'var(--app-modal-muted)',
                    }}
                  >
                    <span>
                      {mode === 'word'
                        ? wordMushaf === 'mir_mohammadi'
                          ? 'الشيخ إبراهيم مير محمدي · صوت نقي وموحّد المستوى'
                          : wordMushaf === 'hisham_al_gamal'
                            ? 'الشيخ هشام الجمل · صوت نقي وموحّد المستوى'
                            : 'مصحف الكلمات المنفردة · صوت نقي وموحّد المستوى'
                        : mode === 'verse'
                          ? `${currentReaderName} · تلاوة الآية كاملة بجودة عالية`
                          : `${currentReaderName} · جودة عالية وتقسيم بالوقفات الصوتية`}
                    </span>
                    {(mode === 'verse' ? activeCardItem : topCardItem) && (
                      <button
                        type="button"
                        onClick={() => {
                          const targetCard = mode === 'verse' ? activeCardItem : topCardItem;
                          if (targetCard) openAyahModal(targetCard.ayahNumber);
                          setIsSettingsOpen(false);
                        }}
                        className="font-bold hover:underline cursor-pointer shrink-0"
                        style={{ color: 'var(--app-accent-strong)' }}
                      >
                        تفسير الآية
                      </button>
                    )}
                  </div>
                </div>

                {/* Quick Index Navigation (Surah, Page, Juz, Hizb Quarter) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold" style={{ color: 'var(--app-modal-muted)' }}>
                      الفهرس السريع
                    </span>
                    <div className="relative w-40">
                      <Search
                        size={13}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 opacity-50 pointer-events-none"
                      />
                      <input
                        type="text"
                        value={surahSearch}
                        onChange={(e) => setSurahSearch(e.target.value)}
                        placeholder="بحث سورة..."
                        className="w-full pr-7 pl-2 py-1 text-xs rounded-lg border bg-transparent focus:outline-none"
                        style={{ borderColor: 'var(--app-modal-border)' }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {/* Surah Selector */}
                    <div>
                      <label className="text-[11px] block mb-1" style={{ color: 'var(--app-modal-muted)' }}>
                        السورة
                      </label>
                      <select
                        value={selectedSurahId}
                        onChange={(e) => {
                          handleSelectSurah(parseInt(e.target.value, 10), 1);
                        }}
                        className="w-full px-2.5 py-2 rounded-lg border text-xs font-medium cursor-pointer"
                        style={{
                          backgroundColor: 'var(--app-modal-surface)',
                          borderColor: 'var(--app-modal-border)',
                          color: 'var(--app-modal-text)',
                        }}
                      >
                        {filteredSurahs.map((s) => (
                          <option key={s.id} value={s.id}>
                            {toArabicDigits(s.id)}. {s.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Page Selector */}
                    <div>
                      <label className="text-[11px] block mb-1" style={{ color: 'var(--app-modal-muted)' }}>
                        الصفحة
                      </label>
                      <select
                        value={currentPageNumber}
                        onChange={(e) => handleJumpToPage(parseInt(e.target.value, 10))}
                        className="w-full px-2.5 py-2 rounded-lg border text-xs font-medium cursor-pointer"
                        style={{
                          backgroundColor: 'var(--app-modal-surface)',
                          borderColor: 'var(--app-modal-border)',
                          color: 'var(--app-modal-text)',
                        }}
                      >
                        {Array.from({ length: 604 }, (_, i) => i + 1).map((p) => (
                          <option key={p} value={p}>
                            صفحة {toArabicDigits(p)}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Juz Selector */}
                    <div>
                      <label className="text-[11px] block mb-1" style={{ color: 'var(--app-modal-muted)' }}>
                        الجزء
                      </label>
                      <select
                        value=""
                        onChange={(e) => {
                          const j = juzsList.find((x) => x.juz_number === parseInt(e.target.value, 10));
                          if (j) handleJumpFromMapping(j.verse_mapping);
                        }}
                        className="w-full px-2.5 py-2 rounded-lg border text-xs font-medium cursor-pointer"
                        style={{
                          backgroundColor: 'var(--app-modal-surface)',
                          borderColor: 'var(--app-modal-border)',
                          color: 'var(--app-modal-text)',
                        }}
                      >
                        <option value="" disabled>
                          اختر الجزء
                        </option>
                        {juzsList.map((j) => (
                          <option key={j.id} value={j.juz_number}>
                            الجزء {toArabicDigits(j.juz_number)}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Hizb Quarter Selector */}
                    <div>
                      <label className="text-[11px] block mb-1" style={{ color: 'var(--app-modal-muted)' }}>
                        أرباع الأحزاب
                      </label>
                      <select
                        value=""
                        onChange={(e) => {
                          const h = hizbQuartersList.find((x) => x.id === parseInt(e.target.value, 10));
                          if (h) handleJumpFromMapping(h.verse_mapping);
                        }}
                        className="w-full px-2.5 py-2 rounded-lg border text-xs font-medium cursor-pointer"
                        style={{
                          backgroundColor: 'var(--app-modal-surface)',
                          borderColor: 'var(--app-modal-border)',
                          color: 'var(--app-modal-text)',
                        }}
                      >
                        <option value="" disabled>
                          اختر الربع
                        </option>
                        {hizbQuartersList.map((h) => (
                          <option key={h.id} value={h.id}>
                            حزب {toArabicDigits(h.hizb_number)} · ربع {toArabicDigits(h.rub_el_hizb_number)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Page-by-Page Automatic Mastery Controls + Separate Pages Schedules */}
                <div
                  className="pt-2.5 border-t space-y-2.5"
                  style={{ borderColor: 'var(--app-modal-border)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold">نظام الإتقان التلقائي (صفحة بصفحة)</div>
                      <div className="text-[11px]" style={{ color: 'var(--app-modal-muted)' }}>
                        تلاوة الصفحة كاملة تلقائياً ثم حفظها كارتاً كارتاً حتى ١٠٠٪، وحفظها في جدول الصفحات الخاص بـ{mode === 'word' ? 'وضع كلمة بكلمة' : 'وضع المقاطع الصوتية'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const nextVal = !autoSmartReview;
                        setModeSettings((prev) => ({
                          ...prev,
                          word: { ...prev.word, autoSmartReview: nextVal },
                          segment: { ...prev.segment, autoSmartReview: nextVal },
                        }));
                        if (nextVal) {
                          const targetPage =
                            activeCardItem?.pageNumber ??
                            topCardItem?.pageNumber ??
                            items[0]?.pageNumber;
                          startPageAutoListen(targetPage);
                        } else {
                          cancelCascadingRewind();
                          stopAudio();
                          const curPage = items[currentIndex]?.pageNumber ?? null;
                          setMasteryLoop(
                            createFreshMasteryLoop(
                              currentIndex,
                              curPage,
                              curPage !== null ? findPageEndIndex(items, curPage) : null
                            )
                          );
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg border text-xs font-bold shrink-0 cursor-pointer transition-colors"
                      style={{
                        backgroundColor: autoSmartReview
                          ? 'var(--app-button)'
                          : 'var(--app-modal-surface)',
                        color: autoSmartReview
                          ? 'var(--app-button-text)'
                          : 'var(--app-modal-muted)',
                        borderColor: 'var(--app-modal-border)',
                      }}
                    >
                      {autoSmartReview ? 'مُفعّل' : 'متوقف'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[11px]" style={{ color: 'var(--app-modal-muted)' }}>
                      اليوم: <strong style={{ color: 'var(--app-modal-text)' }}>{toArabicDigits(profile.today.reviewedCount)}</strong> بطاقة
                      {profile.streakDays > 0 && (
                        <span> · سلسلة {toArabicDigits(profile.streakDays)} يوم</span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setIsSettingsOpen(false);
                        setIsSRSOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      style={{
                        backgroundColor:
                          totalDueForMode > 0 ? 'var(--app-warning)' : 'var(--app-button)',
                        color:
                          totalDueForMode > 0 ? '#ffffff' : 'var(--app-button-text)',
                      }}
                    >
                      <Sparkles size={13} />
                      <span>
                        {totalDueForMode > 0
                          ? `مراجعة الصفحات (${toArabicDigits(totalDueForMode)})`
                          : `جدول الصفحات (${toArabicDigits(totalScheduledForMode)})`}
                      </span>
                    </button>
                  </div>

                  {/* Quick Hifz Tools: Mastery Heatmap & Daily Wird + Ayah-Transition Linking */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setIsSettingsOpen(false);
                        setIsHeatmapOpen(true);
                      }}
                      className="p-2.5 rounded-xl border text-right flex items-center gap-2 cursor-pointer transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: 'var(--app-modal-surface)',
                        borderColor: 'var(--app-modal-border)',
                      }}
                    >
                      <Map size={16} style={{ color: 'var(--app-accent-strong)' }} className="shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">خريطة الإتقان والوِرد</div>
                        <div className="text-[10px] tabular-nums truncate" style={{ color: 'var(--app-modal-muted)' }}>
                          اليوم {toArabicDigits(profile.today.reviewedCount)}/{toArabicDigits(profile.dailyGoal)}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsSettingsOpen(false);
                        setIsAyahLinkingOpen(true);
                      }}
                      className="p-2.5 rounded-xl border text-right flex items-center gap-2 cursor-pointer transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: 'var(--app-modal-surface)',
                        borderColor: 'var(--app-modal-border)',
                      }}
                    >
                      <Link2 size={16} style={{ color: 'var(--app-accent-strong)' }} className="shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">ربط رؤوس الآيات</div>
                        <div className="text-[10px] truncate" style={{ color: 'var(--app-modal-muted)' }}>
                          تثبيت وصل الآية بالتالية
                        </div>
                      </div>
                    </button>
                  </div>

                  {/* Cloud Sync & Local Backup / Restore Section */}
                  <div
                    className="p-3 rounded-xl border space-y-2.5"
                    style={{
                      backgroundColor: 'var(--app-modal-surface)',
                      borderColor: 'var(--app-modal-border)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Cloud size={15} style={{ color: 'var(--app-accent-strong)' }} className="shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">المزامنة والنسخ الاحتياطي</div>
                          <div className="text-[10px] truncate" style={{ color: 'var(--app-modal-muted)' }}>
                            {cloudUser
                              ? `${cloudUser.displayName || cloudUser.email || 'متصل بالسحابة'}${
                                  lastSyncedAt ? ' · متزامن' : ''
                                }`
                              : 'احفظ تقدمك بين الهاتف والكمبيوتر أو كملف'}
                          </div>
                        </div>
                      </div>

                      {cloudUser ? (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={isCloudSyncing}
                            onClick={handleCloudSyncNow}
                            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            style={{
                              backgroundColor: 'var(--app-button)',
                              color: 'var(--app-button-text)',
                            }}
                          >
                            <RefreshCw size={12} className={isCloudSyncing ? 'animate-spin' : ''} />
                            <span>مزامنة</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleCloudSignOut}
                            className="w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer hover:opacity-80"
                            style={{ borderColor: 'var(--app-modal-border)' }}
                            title="تسجيل الخروج"
                            aria-label="تسجيل الخروج"
                          >
                            <LogOut size={12} />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isCloudSyncing}
                          onClick={handleCloudSignIn}
                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
                          style={{
                            backgroundColor: 'var(--app-button)',
                            color: 'var(--app-button-text)',
                          }}
                        >
                          <Cloud size={12} />
                          <span>مزامنة جوجل</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleExportBackup}
                        className="py-1.5 px-2.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-85"
                        style={{
                          backgroundColor: 'var(--app-modal)',
                          borderColor: 'var(--app-modal-border)',
                          color: 'var(--app-modal-text)',
                        }}
                      >
                        <Download size={12} />
                        <span>تصدير نسخة احتياطية</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => backupInputRef.current?.click()}
                        className="py-1.5 px-2.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-85"
                        style={{
                          backgroundColor: 'var(--app-modal)',
                          borderColor: 'var(--app-modal-border)',
                          color: 'var(--app-modal-text)',
                        }}
                      >
                        <Upload size={12} />
                        <span>استيراد نسخة</span>
                      </button>
                      <input
                        ref={backupInputRef}
                        type="file"
                        accept="application/json,.json"
                        onChange={handleImportBackupFile}
                        className="hidden"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Curated Reciters Sub-Modal (12 HQ Reciters / 3 Word-by-Word Voices) */}
      <AnimatePresence>
        {isReaderModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setIsReaderModalOpen(false)}
            className="fixed inset-0 z-[55] bg-black/62 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 8, opacity: 0 }}
              transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm max-h-[86dvh] rounded-2xl shadow-2xl border p-4 flex flex-col gap-3 overflow-hidden"
              style={{
                backgroundColor: 'var(--app-modal)',
                borderColor: 'var(--app-modal-border)',
                color: 'var(--app-modal-text)',
              }}
            >
              <div className="flex items-center justify-between pb-2 border-b shrink-0" style={{ borderColor: 'var(--app-modal-border)' }}>
                <h3 className="font-amiri text-xl font-bold">
                  {mode === 'word'
                    ? `قارئ وضع كلمة بكلمة (${toArabicDigits(WORD_MUSHAFS.length)})`
                    : `اختيار القارئ (${toArabicDigits(READERS.length)})`}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setReaderSearch('');
                    setIsReaderModalOpen(false);
                  }}
                  className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/10 cursor-pointer"
                >
                  <X size={17} />
                </button>
              </div>

              {mode !== 'word' && (
                <div className="relative shrink-0">
                  <Search
                    size={15}
                    className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: 'var(--app-modal-muted)' }}
                  />
                  <input
                    type="text"
                    value={readerSearch}
                    onChange={(e) => setReaderSearch(e.target.value)}
                    placeholder="ابحث عن الشيخ..."
                    className="w-full pr-9 pl-3 py-2 rounded-xl border text-xs outline-none"
                    style={{
                      backgroundColor: 'var(--app-modal-surface)',
                      borderColor: 'var(--app-modal-border)',
                      color: 'var(--app-modal-text)',
                    }}
                  />
                </div>
              )}

              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain no-scrollbar space-y-2 py-0.5">
                {mode === 'word'
                  ? WORD_MUSHAFS.map((m) => {
                      const isSelected = wordMushaf === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            if (wordMushaf !== m.id) {
                              stopAudio();
                              pendingJumpAyahRef.current = activeAyahNumber;
                              setModeSettings((prev) => ({
                                ...prev,
                                word: { ...prev.word, wordMushaf: m.id },
                              }));
                            }
                            setIsReaderModalOpen(false);
                          }}
                          className="w-full px-3.5 py-2.5 rounded-xl border flex items-center justify-between text-right cursor-pointer transition-colors"
                          style={{
                            backgroundColor: isSelected ? 'var(--app-modal-surface)' : 'transparent',
                            borderColor: isSelected ? 'var(--app-button)' : 'var(--app-modal-border)',
                          }}
                        >
                          <div>
                            <div className="font-amiri text-base font-bold">{m.name}</div>
                            <div className="text-[11px]" style={{ color: 'var(--app-modal-muted)' }}>
                              {m.style}
                            </div>
                          </div>
                          {isSelected && <Check size={17} style={{ color: 'var(--app-success)' }} />}
                        </button>
                      );
                    })
                  : READERS.filter((r) => {
                      const q = readerSearch
                        .trim()
                        .replace(/[أإآ]/g, 'ا')
                        .replace(/ة/g, 'ه')
                        .replace(/ى/g, 'ي');
                      if (!q) return true;
                      const hay = `${r.name} ${r.style}`
                        .replace(/[أإآ]/g, 'ا')
                        .replace(/ة/g, 'ه')
                        .replace(/ى/g, 'ي');
                      return hay.includes(q);
                    }).map((r) => {
                      const isSelected = readerId === r.id;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            stopAudio();
                            setModeSettings((prev) => ({
                              word: { ...prev.word, readerId: r.id },
                              segment: { ...prev.segment, readerId: r.id },
                              verse: { ...prev.verse, readerId: r.id },
                            }));
                            setReaderSearch('');
                            setIsReaderModalOpen(false);
                          }}
                          className="w-full px-3.5 py-2.5 rounded-xl border flex items-center justify-between text-right cursor-pointer transition-colors"
                          style={{
                            backgroundColor: isSelected ? 'var(--app-modal-surface)' : 'transparent',
                            borderColor: isSelected ? 'var(--app-button)' : 'var(--app-modal-border)',
                          }}
                        >
                          <div>
                            <div className="font-amiri text-base font-bold">{r.name}</div>
                            <div className="text-[11px]" style={{ color: 'var(--app-modal-muted)' }}>
                              {r.style}
                            </div>
                          </div>
                          {isSelected && <Check size={17} style={{ color: 'var(--app-success)' }} />}
                        </button>
                      );
                    })}
              </div>

              <button
                type="button"
                disabled={isDownloadingAudio || !currentSurah}
                onClick={handlePrefetchSurahAudio}
                className="w-full py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--app-modal-surface)',
                  borderColor: 'var(--app-modal-border)',
                  color: 'var(--app-modal-text)',
                }}
              >
                <Download size={15} />
                <span>
                  {isDownloadingAudio
                    ? 'جاري تجهيز الصوت...'
                    : `تحميل صوت سورة ${currentSurah?.name || ''} مسبقاً`}
                </span>
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* End-of-Ayah Ornament Studio / Manager Modal (12 Authentic Islamic Styles) */}
      <AnimatePresence>
        {isOrnamentModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setIsOrnamentModalOpen(false)}
            className="fixed inset-0 z-50 bg-black/68 flex items-center justify-center p-2 sm:p-4"
          >
            <motion.div
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 8, opacity: 0 }}
              transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl max-h-[90dvh] rounded-2xl shadow-2xl border flex flex-col overflow-hidden"
              style={{
                backgroundColor: 'var(--app-modal)',
                borderColor: 'var(--app-modal-border)',
                color: 'var(--app-modal-text)',
              }}
            >
              {/* Header */}
              <div
                className="px-4 py-3 border-b flex items-center justify-between shrink-0"
                style={{ borderColor: 'var(--app-modal-border)' }}
              >
                <div>
                  <h3 className="font-amiri text-xl font-bold">إدارة زخارف الكروت</h3>
                  <div className="text-[11px]" style={{ color: 'var(--app-modal-muted)' }}>
                    {toArabicDigits(AYAH_ORNAMENT_STYLES.length)} زخارف إسلامية مختارة · غنية لنهاية الآية وبسيطة للكروت العادية
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOrnamentModalOpen(false)}
                  className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-black/10 cursor-pointer"
                  aria-label="إغلاق"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Scrollable Preview + 14-Ornament Gallery */}
              <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3.5">
                {/* Enable / Disable Ornament Toggle */}
                <div
                  className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border"
                  style={{
                    backgroundColor: 'var(--app-modal-surface)',
                    borderColor: 'var(--app-modal-border)',
                  }}
                >
                  <span className="text-xs font-bold">تفعيل زخارف الكروت</span>
                  <button
                    type="button"
                    onClick={() => setShowEndOfAyahOrnament((v) => !v)}
                    className="px-3 py-1 rounded-lg border text-xs font-bold cursor-pointer transition-colors"
                    style={{
                      backgroundColor: showEndOfAyahOrnament
                        ? 'var(--app-button)'
                        : 'var(--app-modal)',
                      color: showEndOfAyahOrnament
                        ? 'var(--app-button-text)'
                        : 'var(--app-modal-muted)',
                      borderColor: 'var(--app-modal-border)',
                    }}
                  >
                    {showEndOfAyahOrnament ? 'مُفعّلة' : 'متوقفة'}
                  </button>
                </div>

                {/* Dual Live Preview: End-of-Ayah (Rich) vs Regular Card (Simple) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold" style={{ color: 'var(--app-accent-strong)' }}>
                      كارت نهاية الآية (زخرفة غنية)
                    </div>
                    <div className="w-full h-36">
                      <Card
                        text="عَظِيمٌ"
                        isBlurred={false}
                        blurLevel={0}
                        surahName="البقرة"
                        ayahNumber={49}
                        pageNumber={8}
                        segmentPositionLabel="مقطع ١٣/١٣"
                        isLastOfAyah={true}
                        ornamentStyle={ornamentStyle}
                        hideFrame={!showEndOfAyahOrnament}
                        mode="word"
                        theme={theme}
                        fontSizeScale={0.78}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="text-[11px] font-bold" style={{ color: 'var(--app-modal-muted)' }}>
                      الكارت العادي (زخرفة بسيطة)
                    </div>
                    <div className="w-full h-36">
                      <Card
                        text="بَلَآءٌ"
                        isBlurred={false}
                        blurLevel={0}
                        surahName="البقرة"
                        ayahNumber={49}
                        pageNumber={8}
                        segmentPositionLabel="مقطع ١١/١٣"
                        isLastOfAyah={false}
                        ornamentStyle={ornamentStyle}
                        hideFrame={!showEndOfAyahOrnament}
                        mode="word"
                        theme={theme}
                        fontSizeScale={0.78}
                      />
                    </div>
                  </div>
                </div>

                {/* Curated 8 Masterpiece Ornament Styles Gallery */}
                <div className="grid grid-cols-2 gap-3">
                  {AYAH_ORNAMENT_STYLES.map((styleOpt) => {
                    const isSelected = ornamentStyle === styleOpt.id && showEndOfAyahOrnament;
                    const p = getOrnamentPalette(theme, styleOpt.id);
                    return (
                      <button
                        key={styleOpt.id}
                        type="button"
                        onClick={() => {
                          setOrnamentStyle(styleOpt.id);
                          if (!showEndOfAyahOrnament) setShowEndOfAyahOrnament(true);
                        }}
                        className="flex flex-col text-right rounded-xl border p-2.5 transition-all cursor-pointer hover:opacity-95"
                        style={{
                          backgroundColor: isSelected
                            ? 'var(--app-modal-surface)'
                            : 'var(--app-modal)',
                          borderColor: isSelected
                            ? 'var(--app-accent-strong)'
                            : 'var(--app-modal-border)',
                          boxShadow: isSelected
                            ? '0 0 0 1.5px var(--app-accent-strong)'
                            : undefined,
                        }}
                      >
                        {/* High-Detail Illuminated Miniature Preview */}
                        <div
                          className="relative w-full h-24 sm:h-28 mb-2.5 border overflow-hidden flex items-center justify-center"
                          style={{
                            backgroundColor: 'var(--app-card)',
                            color: 'var(--app-card-text)',
                            borderColor: `${p.primary}44`,
                          }}
                        >
                          <AyahEndOrnament
                            styleId={styleOpt.id}
                            theme={theme}
                            ayahNumberLabel="٤٩"
                            showBottomRosette={true}
                            showTopCrest={true}
                            compact={true}
                          />
                          <span className="relative z-20 font-quran text-xl sm:text-2xl pt-2">عَظِيمٌ</span>
                        </div>

                        <div className="flex items-center justify-between gap-1.5 w-full">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="flex items-center shrink-0 -space-x-1 space-x-reverse">
                              <span
                                className="w-2.5 h-2.5 rounded-full border border-white/50"
                                style={{ backgroundColor: p.primary }}
                              />
                              <span
                                className="w-2.5 h-2.5 rounded-full border border-white/50"
                                style={{ backgroundColor: p.accent }}
                              />
                            </span>
                            <span className="text-xs sm:text-[13px] font-bold truncate">{styleOpt.name}</span>
                          </div>
                          {isSelected && (
                            <Check size={14} className="shrink-0" style={{ color: 'var(--app-accent-strong)' }} />
                          )}
                        </div>
                        <span
                          className="text-[10.5px] leading-snug line-clamp-2 mt-1"
                          style={{ color: 'var(--app-modal-muted)' }}
                        >
                          {styleOpt.subtitle}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full-Screen Ayah & Tafsir Page (Triggered by clicking Context lines, Card Surah/Ayah label, or Settings button) */}
      <AnimatePresence>
        {selectedAyahDetails && currentSurah && (() => {
          const currentAyahIdx = currentSurah.ayahs.findIndex(
            (a) => a.number === selectedAyahDetails.number
          );
          const prevAyah = currentAyahIdx > 0 ? currentSurah.ayahs[currentAyahIdx - 1] : null;
          const nextAyah =
            currentAyahIdx >= 0 && currentAyahIdx < currentSurah.ayahs.length - 1
              ? currentSurah.ayahs[currentAyahIdx + 1]
              : null;

          return (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 z-50 w-full h-[100dvh] flex flex-col overflow-hidden"
              style={{
                backgroundColor: 'var(--app-modal)',
                color: 'var(--app-modal-text)',
              }}
            >
              {/* Compact Full-Width Top Header */}
              <div
                className="px-3 sm:px-4 py-2.5 border-b flex items-center justify-between gap-2 shrink-0"
                style={{ borderColor: 'var(--app-modal-border)' }}
              >
                <div className="min-w-0">
                  <h3 className="font-amiri text-xl font-bold leading-tight truncate">
                    سورة {currentSurah.name} · آية {toArabicDigits(selectedAyahDetails.number)}
                  </h3>
                  <div className="text-[11px]" style={{ color: 'var(--app-modal-muted)' }}>
                    الجزء {toArabicDigits(selectedAyahDetails.juz)} · صفحة{' '}
                    {toArabicDigits(selectedAyahDetails.pageNumber)}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={!prevAyah}
                    onClick={() => {
                      if (!prevAyah) return;
                      if (modalAudioRef.current) {
                        modalAudioRef.current.pause();
                        setIsModalAyahPlaying(false);
                      }
                      setSelectedAyahDetails(prevAyah);
                    }}
                    className="w-10 h-10 rounded-lg flex items-center justify-center hover:bg-black/10 disabled:opacity-25 cursor-pointer disabled:cursor-default transition-colors"
                    title="الآية السابقة"
                    aria-label="الآية السابقة"
                  >
                    <ChevronRight size={19} />
                  </button>
                  <button
                    type="button"
                    disabled={!nextAyah}
                    onClick={() => {
                      if (!nextAyah) return;
                      if (modalAudioRef.current) {
                        modalAudioRef.current.pause();
                        setIsModalAyahPlaying(false);
                      }
                      setSelectedAyahDetails(nextAyah);
                    }}
                    className="w-10 h-10 rounded-lg flex items-center justify-center hover:bg-black/10 disabled:opacity-25 cursor-pointer disabled:cursor-default transition-colors"
                    title="الآية التالية"
                    aria-label="الآية التالية"
                  >
                    <ChevronLeft size={19} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedAyahDetails(null)}
                    className="w-10 h-10 rounded-lg flex items-center justify-center hover:bg-black/10 cursor-pointer transition-colors"
                    title="إغلاق"
                    aria-label="إغلاق"
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>

              {/* Full-Screen Scrollable Content with Minimal Side Margins */}
              <div className="flex-1 overflow-y-auto px-2 sm:px-4 py-3 space-y-3">
                <div
                  className="parchment-card relative overflow-hidden px-7 pt-11 pb-7 sm:px-10 sm:pt-12 sm:pb-8 rounded-none border text-center"
                  style={{
                    backgroundColor: 'var(--app-card)',
                    backgroundImage: 'var(--app-card-sheen)',
                    color: 'var(--app-card-text)',
                    borderColor: 'var(--app-stack-border)',
                    boxShadow: 'var(--app-card-shadow)',
                  }}
                >
                  <AyahEndOrnament
                    styleId={ornamentStyle}
                    theme={theme}
                    variant="ayah_end"
                    ayahNumberLabel={toArabicDigits(selectedAyahDetails.number)}
                    showBottomRosette={true}
                    showTopCrest={true}
                  />
                  <div
                    dir="rtl"
                    className="relative z-20 font-quran text-2xl sm:text-3xl md:text-4xl leading-[2.25]"
                    dangerouslySetInnerHTML={{
                      __html:
                        isTajweedEnabled && selectedAyahDetails.textTajweed
                          ? selectedAyahDetails.textTajweed
                          : selectedAyahDetails.text,
                    }}
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAyahShareModalOpen(true)}
                    className="min-h-[44px] py-2.5 px-3 sm:px-3.5 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--app-modal-surface)',
                      borderColor: 'var(--app-modal-border)',
                      color: 'var(--app-accent-strong)',
                    }}
                    title="مشاركة الآية كصورة عالية الجودة"
                    aria-label="مشاركة الآية كصورة عالية الجودة"
                  >
                    <Share2 size={16} />
                    <span>
                      مشاركة<span className="hidden sm:inline"> كصورة</span>
                    </span>
                  </button>

                  {selectedAyahDetails.audioUrl && (
                    <button
                      type="button"
                      onClick={handleToggleModalAyahAudio}
                      className="flex-1 min-h-[44px] py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                      style={{
                        backgroundColor: 'var(--app-button)',
                        color: 'var(--app-button-text)',
                      }}
                    >
                      {isModalAyahPlaying ? <Pause size={16} /> : <Volume2 size={16} />}
                      <span>{isModalAyahPlaying ? 'إيقاف التلاوة' : 'استماع للآية'}</span>
                    </button>
                  )}

                  {selectedAyahDetails.words.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        stopAudio();
                        setEditingSplitsMode(mode);
                        setEditingSplitsInitialTab(mode === 'verse' ? 'words' : 'text');
                        setEditingSplitsAyahNumber(selectedAyahDetails.number);
                      }}
                      className="min-h-[44px] py-2.5 px-3 sm:px-3.5 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap hover:opacity-90"
                      style={{
                        backgroundColor: 'var(--app-modal-surface)',
                        borderColor: 'var(--app-modal-border)',
                        color: 'var(--app-modal-text)',
                      }}
                      title="تعديل تقطيع المقاطع والكلمات وضبط حركة العلامة يدوياً"
                    >
                      {mode === 'verse' ? <Highlighter size={15} /> : <Scissors size={15} />}
                      <span>
                        {mode === 'verse'
                          ? 'ضبط العلامة'
                          : mode === 'word'
                            ? 'تقطيع الكلمات'
                            : 'تقطيع ومزامنة'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      handleSelectSurah(currentSurah.number, selectedAyahDetails.number);
                      setIsAyahShareModalOpen(false);
                      setSelectedAyahDetails(null);
                    }}
                    className="min-h-[44px] py-2.5 px-3 sm:px-4 rounded-xl border text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap"
                    style={{
                      borderColor: 'var(--app-modal-border)',
                      color: 'var(--app-modal-text)',
                    }}
                  >
                    الانتقال لهذه الآية
                  </button>
                </div>

                <div
                  className="px-3 py-3.5 sm:px-5 sm:py-4 rounded-xl border space-y-2"
                  style={{
                    backgroundColor: 'var(--app-modal-surface)',
                    borderColor: 'var(--app-modal-border)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs sm:text-sm font-bold" style={{ color: 'var(--app-accent-strong)' }}>
                      التفسير الميسر
                    </div>
                    {(() => {
                      const matches = getMutashabihatForAyah(currentSurah, selectedAyahDetails);
                      if (matches.length === 0) return null;
                      return (
                        <button
                          type="button"
                          onClick={() => setMutashabihatAyah(selectedAyahDetails)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer"
                          style={{
                            backgroundColor: 'var(--app-button)',
                            color: 'var(--app-button-text)',
                          }}
                        >
                          <GitCompareArrows size={12} />
                          <span>المتشابهات ({toArabicDigits(matches.length)})</span>
                        </button>
                      );
                    })()}
                  </div>
                  <p className="text-base sm:text-lg leading-[2.05] font-sans text-justify">
                    {selectedAyahDetails.tafsir}
                  </p>
                </div>

                {/* Trusted Quranic Word Meanings (Al-Muyassar fi Gharib Al-Quran — Tafsir Center) */}
                {(isLoadingWordMeanings || ayahWordMeanings.length > 0) && (
                  <div
                    className="px-3 py-3.5 sm:px-5 sm:py-4 rounded-xl border space-y-2.5"
                    style={{
                      backgroundColor: 'var(--app-modal-surface)',
                      borderColor: 'var(--app-modal-border)',
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div
                        className="flex items-center gap-1.5 text-xs sm:text-sm font-bold"
                        style={{ color: 'var(--app-accent-strong)' }}
                      >
                        <BookMarked size={14} />
                        <span>معاني الكلمات</span>
                      </div>
                      {ayahWordMeaningsSource && !isLoadingWordMeanings && (
                        <span
                          className="text-[10px] sm:text-[11px] font-medium"
                          style={{ color: 'var(--app-modal-muted)' }}
                        >
                          {ayahWordMeaningsSource}
                        </span>
                      )}
                    </div>

                    {isLoadingWordMeanings ? (
                      <div
                        className="py-3 text-center text-xs sm:text-sm"
                        style={{ color: 'var(--app-modal-muted)' }}
                      >
                        جاري تحميل معاني الكلمات...
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {ayahWordMeanings.map((entry, idx) => (
                          <div
                            key={`meaning-${idx}`}
                            className="px-3 py-2 rounded-lg border flex items-baseline gap-2"
                            style={{
                              backgroundColor: 'var(--app-modal)',
                              borderColor: 'var(--app-modal-border)',
                            }}
                          >
                            <span
                              className="font-quran text-lg shrink-0"
                              style={{ color: 'var(--app-accent-strong)' }}
                            >
                              {entry.wordInAyah}:
                            </span>
                            <span className="text-xs sm:text-sm leading-relaxed">
                              {entry.meaning}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Personal Hifz Notes & Mental Links */}
                <div
                  className="px-3 py-3.5 sm:px-5 sm:py-4 rounded-xl border space-y-2.5"
                  style={{
                    backgroundColor: 'var(--app-modal-surface)',
                    borderColor: 'var(--app-modal-border)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold" style={{ color: 'var(--app-accent-strong)' }}>
                      <StickyNote size={14} />
                      <span>ملاحظاتي ورابط الحفظ الخاص</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleSaveAyahNote(currentSurah.number, selectedAyahDetails.number, noteDraft)
                      }
                      className="px-3 py-1 rounded-lg text-xs font-bold cursor-pointer"
                      style={{
                        backgroundColor: 'var(--app-button)',
                        color: 'var(--app-button-text)',
                      }}
                    >
                      حفظ الملاحظة
                    </button>
                  </div>
                  <textarea
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    maxLength={500}
                    rows={2}
                    placeholder="اكتب رابطاً ذهنياً أو تذكيراً بمتشابهة أو فائدة لتثبيت هذه الآية..."
                    className="w-full p-2.5 rounded-lg border text-sm font-sans outline-none resize-none"
                    style={{
                      backgroundColor: 'var(--app-modal)',
                      borderColor: 'var(--app-modal-border)',
                      color: 'var(--app-modal-text)',
                    }}
                  />
                </div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* Manual Segment / Word-Mode Splitter & Word Highlight Calibration Modal */}
      {editingSplitsAyahNumber !== null && currentSurah && (() => {
        const splitAyah = ayahsWithSegments.find((a) => a.number === editingSplitsAyahNumber);
        if (!splitAyah) return null;
        const rawAyah = currentSurah.ayahs.find((a) => a.number === editingSplitsAyahNumber) ?? splitAyah;
        const wordTokens = splitAyah.words.filter((w) => w.charType === 'word');

        if (editingSplitsMode === 'word') {
          const isElGamalAyah =
            wordMushaf === 'hisham_al_gamal' &&
            isHishamAlGamalAvailableForAyah(currentSurah.number, splitAyah.number);
          const effectiveWbwMushaf: WordMushafId = isElGamalAyah
            ? 'hisham_al_gamal'
            : wordMushaf === 'mir_mohammadi' || wordMushaf === 'hisham_al_gamal'
              ? 'mir_mohammadi'
              : 'qurancdn_wbw';
          const wordMushafName =
            WORD_MUSHAFS.find((m) => m.id === effectiveWbwMushaf)?.name || 'قارئ كلمة بكلمة';

          const existingWbwTextSplits =
            profile.customAyahSplits?.[
              getCustomWordModeSplitKey(effectiveWbwMushaf, currentSurah.number, splitAyah.number)
            ];
          const existingWbwAudioRanges =
            effectiveWbwMushaf === 'mir_mohammadi'
              ? profile.customAyahAudioSplits?.[
                  getCustomWordModeAudioSplitKey(
                    effectiveWbwMushaf,
                    currentSurah.number,
                    splitAyah.number
                  )
                ]
              : undefined;

          let initialAutoSplits: number[] = [];
          let initialAutoAudio: Array<{ startTime: number; endTime: number }> | undefined;
          let overrideAudioUrl: string | undefined;
          let wordAudioClipsByWordIndex: Array<string | undefined> | undefined;

          if (effectiveWbwMushaf === 'mir_mohammadi') {
            overrideAudioUrl =
              getCachedMirBlobUrl(currentSurah.number, splitAyah.number) ||
              getMirMohammadiVerseUrl(currentSurah.number, splitAyah.number);
            const mirChunks = mirChunksMap[getMirVerseKey(currentSurah.number, splitAyah.number)];
            if (mirChunks && mirChunks.length > 0) {
              initialAutoSplits = mirChunks
                .slice(0, -1)
                .map((c) => c.endWordIndex)
                .filter((idx) => idx >= 0 && idx < wordTokens.length - 1);
              initialAutoAudio = mirChunks.map((c) => ({
                startTime: c.startTime,
                endTime: c.endTime,
              }));
            } else {
              initialAutoSplits = Array.from({ length: Math.max(0, wordTokens.length - 1) }, (_, i) => i);
            }
          } else if (effectiveWbwMushaf === 'hisham_al_gamal') {
            const rawElGamal = elGamalSurahChunks?.[splitAyah.number];
            const fitted =
              rawElGamal && wordTokens.length > 0
                ? fitElGamalChunksToWordCount(rawElGamal, wordTokens.length)
                : [];
            if (fitted.length > 0) {
              initialAutoSplits = fitted
                .slice(0, -1)
                .map((c) => c.endWordIndex)
                .filter((idx) => idx >= 0 && idx < wordTokens.length - 1);
              wordAudioClipsByWordIndex = wordTokens.map((_, wIdx) => {
                const match = fitted.find((c) => wIdx >= c.startWordIndex && wIdx <= c.endWordIndex);
                return match?.audioUrl;
              });
            } else {
              initialAutoSplits = Array.from({ length: Math.max(0, wordTokens.length - 1) }, (_, i) => i);
              wordAudioClipsByWordIndex = wordTokens.map((w) => w.audioUrl);
            }
          } else {
            initialAutoSplits = Array.from({ length: Math.max(0, wordTokens.length - 1) }, (_, i) => i);
            wordAudioClipsByWordIndex = wordTokens.map((w) => w.audioUrl);
          }

          return (
            <SegmentSplitterModal
              isOpen={true}
              onClose={() => setEditingSplitsAyahNumber(null)}
              initialTab="text"
              modeLabel="وضع كلمة بكلمة"
              surahName={currentSurah.name}
              ayah={splitAyah}
              overrideAudioUrl={overrideAudioUrl}
              initialAutoSplitIndices={initialAutoSplits}
              initialAutoAudioRanges={initialAutoAudio}
              wordAudioClipsByWordIndex={wordAudioClipsByWordIndex}
              hideAudioTab={effectiveWbwMushaf !== 'mir_mohammadi'}
              hideWordsTab={true}
              readerId={readerId}
              readerName={wordMushafName}
              playbackRate={playbackRate}
              isTajweedEnabled={isTajweedEnabled}
              currentCustomTextSplits={existingWbwTextSplits}
              currentCustomAudioRanges={existingWbwAudioRanges}
              onSave={(payload) => {
                stopAudio();
                handleSaveCustomAyahSplits(currentSurah.number, splitAyah.number, payload, 'word');
              }}
            />
          );
        }

        const cacheKey = splitAyah.audioUrl ? getAcousticCacheKey(readerId, splitAyah.audioUrl) : '';
        const acousticPauses = cacheKey
          ? (acousticPausesMap[cacheKey] ?? getCachedAcousticPauses(readerId, splitAyah.audioUrl))
          : undefined;
        const speechBounds = cacheKey ? getCachedSpeechBounds(readerId, splitAyah.audioUrl) : undefined;
        const autoBaseWords =
          speechBounds && shouldRescaleWordTimings(readerId, rawAyah.words, speechBounds)
            ? rescaleWordsToSpeechSpan(rawAyah.words, speechBounds.speechStart, speechBounds.speechEnd)
            : rawAyah.words;
        const existingCustomSplits =
          profile.customAyahSplits?.[getCustomSplitKey(currentSurah.number, splitAyah.number)];
        const existingCustomAudioRanges =
          profile.customAyahAudioSplits?.[
            getCustomAudioSplitKey(readerId, currentSurah.number, splitAyah.number)
          ];
        const existingCustomWordTimings =
          profile.customAyahWordTimings?.[
            getCustomWordTimingsKey(readerId, currentSurah.number, splitAyah.number)
          ];
        return (
          <SegmentSplitterModal
            isOpen={true}
            onClose={() => setEditingSplitsAyahNumber(null)}
            initialTab={editingSplitsInitialTab}
            surahName={currentSurah.name}
            ayah={splitAyah}
            autoBaseWords={autoBaseWords}
            readerId={readerId}
            readerName={currentReaderName}
            playbackRate={playbackRate}
            isTajweedEnabled={isTajweedEnabled}
            acousticPauses={acousticPauses}
            currentCustomTextSplits={existingCustomSplits}
            currentCustomAudioRanges={existingCustomAudioRanges}
            currentCustomWordTimings={existingCustomWordTimings}
            onSave={(payload) => {
              stopAudio();
              handleSaveCustomAyahSplits(
                currentSurah.number,
                splitAyah.number,
                payload,
                editingSplitsMode
              );
            }}
          />
        );
      })()}

      {/* High-Resolution Ayah Share Image & Video Modal */}
      {selectedAyahDetails && currentSurah && (() => {
        const shareAyah =
          ayahsWithSegments.find((a) => a.number === selectedAyahDetails.number) ??
          selectedAyahDetails;
        return (
          <AyahShareImageModal
            isOpen={isAyahShareModalOpen}
            onClose={() => setIsAyahShareModalOpen(false)}
            surahName={currentSurah.name}
            surahNumber={currentSurah.number}
            ayahNumber={shareAyah.number}
            juz={shareAyah.juz}
            pageNumber={shareAyah.pageNumber}
            ayahText={shareAyah.text}
            tafsir={shareAyah.tafsir}
            segments={shareAyah.segments}
            audioUrl={shareAyah.audioUrl}
            readerName={currentReaderName}
            initialTheme={theme}
            initialOrnamentStyle={ornamentStyle}
            onNotify={showToast}
          />
        );
      })()}

      {/* Mutashabihat Side-by-Side Comparison Modal */}
      <MutashabihatModal
        isOpen={Boolean(mutashabihatAyah)}
        onClose={() => setMutashabihatAyah(null)}
        surah={currentSurah}
        ayah={mutashabihatAyah}
        matches={getMutashabihatForAyah(currentSurah, mutashabihatAyah)}
        onNavigateToAyah={(surahId, ayahNum) => {
          setSelectedAyahDetails(null);
          handleSelectSurah(surahId, ayahNum);
        }}
      />

      {/* Ayah-Transition Linking Drill Modal (ربط رؤوس الآيات) */}
      <AyahLinkingModal
        isOpen={isAyahLinkingOpen}
        onClose={() => setIsAyahLinkingOpen(false)}
        surah={currentSurah}
        initialAyahNumber={topCardItem?.ayahNumber || activeCardItem?.ayahNumber || 1}
        theme={theme}
        ornamentStyle={ornamentStyle}
        playbackRate={playbackRate}
        onFlagWeakTransition={(weakAyah) => {
          if (!currentSurah) return;
          setProfile((prev) => {
            const next = recordMemorizationReview(prev, {
              surahId: currentSurah.number,
              surahName: currentSurah.name,
              totalAyahs: currentSurah.ayahs.length,
              ayahNumber: weakAyah.number,
              pageNumber: weakAyah.pageNumber,
              mode: srsMode,
              itemId: `${currentSurah.number}:link:${weakAyah.number}`,
              text: weakAyah.text,
              textTajweed: weakAyah.textTajweed,
              audioUrl: weakAyah.audioUrl,
              outcome: 'incorrect',
            });
            saveMemorizationProfile(next);
            return next;
          });
          showToast(`تمت إضافة رأس الآية ${toArabicDigits(weakAyah.number)} للمراجعة الذكية`, 'warning');
        }}
      />

      {/* Mastery Heatmap & Daily Wird Dashboard Modal */}
      <MasteryHeatmapModal
        isOpen={isHeatmapOpen}
        onClose={() => setIsHeatmapOpen(false)}
        surahsList={surahsList}
        juzsList={juzsList}
        hizbQuartersList={hizbQuartersList}
        currentSurah={currentSurah}
        currentAyahNumber={topCardItem?.ayahNumber || activeCardItem?.ayahNumber}
        profile={profile}
        onChangeDailyGoal={handleChangeDailyGoal}
        onSelectSurah={(surahId, targetAyah) => handleSelectSurah(surahId, targetAyah)}
        onSelectPage={(pageNum) => handleJumpToPage(pageNum)}
        onSelectJuz={(juz) => handleJumpFromMapping(juz.verse_mapping)}
        onSelectRub={(rub) => handleJumpFromMapping(rub.verse_mapping)}
      />

      {/* Smart Review (Spaced Repetition) Modal Overlay */}
      <AnimatePresence>
        {isSRSOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 z-50 bg-black/68 flex items-center justify-center p-3 sm:p-6"
          >
            <div
              className="w-full max-w-2xl h-[86dvh] rounded-2xl p-4 sm:p-5 border shadow-2xl overflow-hidden"
              style={{
                backgroundColor: 'var(--app-bg)',
                backgroundImage: 'var(--app-bg-gradient)',
                borderColor: 'var(--app-modal-border)',
              }}
            >
              <SRSDrillView
                mode={srsMode}
                dueNowItems={nowDueSrsItems}
                allItems={allSrsItems}
                dueGroups={dueSrsGroups}
                allGroups={allSrsGroups}
                otherModeDueGroups={otherModeDueSrsGroups}
                otherModeAllGroups={otherModeAllSrsGroups}
                playbackRate={playbackRate}
                onRateItem={handleRateSrsItem}
                onRemoveItem={handleRemoveSrsItem}
                onStartGroupReview={handleStartGroupReview}
                onRemoveGroup={handleRemoveSrsGroup}
                onClose={() => setIsSRSOpen(false)}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Non-blocking In-App Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-lg shadow-xl text-xs font-bold pointer-events-none whitespace-nowrap"
            style={{
              backgroundColor:
                toast.tone === 'warning'
                  ? '#b45309'
                  : toast.tone === 'success'
                    ? '#2e7d32'
                    : 'var(--app-modal)',
              color: toast.tone === 'info' ? 'var(--app-modal-text)' : '#ffffff',
            }}
          >
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
