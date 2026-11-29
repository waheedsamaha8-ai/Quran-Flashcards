import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Check,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  Sparkles,
  X,
  Layers,
  Volume2,
  SlidersHorizontal,
  Link2,
  Unlink,
  Flag,
  Highlighter,
  Hand,
  Gauge,
} from 'lucide-react';
import { Ayah, Segment, buildAyahSegments } from '../services/quranApi';
import type { AcousticPauseBoundary } from '../services/audioSilenceAnalyzer';
import type { CustomSegmentAudioRange } from '../types/quran';
import {
  createBoostedAudioElement,
  ensureAudioBoosterActive,
  fadeOutAndPauseAudio,
  muteAudioEnvelopeForSeek,
  rampAudioEnvelopeIn,
  resolveAudioProfileForUrl,
} from '../services/audioBooster';
import { toArabicDigits } from '../utils/arabicNormalize';

export type SegmentEditorTab = 'text' | 'audio' | 'words';

export interface SegmentSplitSavePayload {
  textSplits: number[] | null;
  audioRanges: CustomSegmentAudioRange[] | null;
  wordTimings: CustomSegmentAudioRange[] | null;
}

interface SegmentSplitterModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: SegmentEditorTab;
  modeLabel?: string;
  surahName: string;
  ayah: Ayah;
  /** Original un-overridden word timings (used when restoring automatic word highlight sync) */
  autoBaseWords?: Ayah['words'];
  /** Optional override continuous verse MP3 URL (e.g. Sheikh Ibrahim Mir Mohammadi) */
  overrideAudioUrl?: string;
  /** Optional custom automatic split boundaries (used in Word-by-Word mode) */
  initialAutoSplitIndices?: number[];
  /** Optional automatic chunk audio ranges matching initialAutoSplitIndices (e.g. Mir Mohammadi) */
  initialAutoAudioRanges?: CustomSegmentAudioRange[];
  /** Optional per-word audio clip URLs for multi-file Word-by-Word mushafs (Hisham Al-Gamal / QuranCDN WBW) */
  wordAudioClipsByWordIndex?: Array<string | undefined>;
  hideAudioTab?: boolean;
  hideWordsTab?: boolean;
  readerId: number;
  readerName: string;
  playbackRate: number;
  isTajweedEnabled: boolean;
  acousticPauses?: AcousticPauseBoundary[];
  currentCustomTextSplits?: number[];
  currentCustomAudioRanges?: CustomSegmentAudioRange[];
  currentCustomWordTimings?: CustomSegmentAudioRange[];
  onSave: (payload: SegmentSplitSavePayload) => void;
}

const WAVEFORM_BARS = 84;

const computeAutoSplitIndices = (
  ayah: Ayah,
  acousticPauses: AcousticPauseBoundary[] | undefined,
  readerId: number
): number[] => {
  const autoSegments = buildAyahSegments(ayah, acousticPauses, readerId, undefined, undefined);
  const splits: number[] = [];
  let cursor = 0;
  for (let i = 0; i < autoSegments.length - 1; i++) {
    cursor += autoSegments[i].words.length;
    if (cursor > 0) {
      splits.push(cursor - 1);
    }
  }
  return splits;
};

const formatSec = (sec: number): string => {
  if (!Number.isFinite(sec) || sec < 0) return '0:00.0';
  const mins = Math.floor(sec / 60);
  const rem = sec - mins * 60;
  const whole = Math.floor(rem);
  const tenths = Math.floor((rem - whole) * 10);
  return `${mins}:${String(whole).padStart(2, '0')}.${tenths}`;
};

const formatSecPrecise = (sec: number): string => {
  if (!Number.isFinite(sec) || sec < 0) return '0:00.00';
  const mins = Math.floor(sec / 60);
  const rem = sec - mins * 60;
  const whole = Math.floor(rem);
  const hundredths = Math.floor((rem - whole) * 100);
  return `${mins}:${String(whole).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
};

const clampRange = (
  start: number,
  end: number,
  maxDur: number,
  minSpan = 0.15
): CustomSegmentAudioRange => {
  const safeMax = Math.max(0.5, maxDur);
  const s = Math.max(0, Math.min(safeMax - minSpan, start));
  const e = Math.max(s + minSpan, Math.min(safeMax, end));
  return {
    startTime: Math.round(s * 100) / 100,
    endTime: Math.round(e * 100) / 100,
  };
};

const deriveWordTimingsFromWords = (
  wordList: Ayah['words'],
  maxDur: number
): CustomSegmentAudioRange[] => {
  const tokens = wordList.filter((w) => w.charType === 'word');
  const safeDur = Math.max(1, maxDur);
  const step = safeDur / Math.max(1, tokens.length);
  return tokens.map((w, idx) => {
    const start =
      w.startTime !== undefined && Number.isFinite(w.startTime)
        ? Math.max(0, w.startTime)
        : idx * step;
    const end =
      w.endTime !== undefined && Number.isFinite(w.endTime) && w.endTime > start + 0.04
        ? Math.min(safeDur, w.endTime)
        : Math.min(safeDur, start + Math.max(0.15, step));
    return clampRange(start, end, safeDur, 0.08);
  });
};

export const SegmentSplitterModal: React.FC<SegmentSplitterModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'text',
  modeLabel,
  surahName,
  ayah,
  autoBaseWords,
  overrideAudioUrl,
  initialAutoSplitIndices,
  initialAutoAudioRanges,
  wordAudioClipsByWordIndex,
  hideAudioTab = false,
  hideWordsTab = false,
  readerId,
  readerName,
  playbackRate,
  isTajweedEnabled,
  acousticPauses,
  currentCustomTextSplits,
  currentCustomAudioRanges,
  currentCustomWordTimings,
  onSave,
}) => {
  const effectiveAudioUrl = overrideAudioUrl || ayah.audioUrl;
  const words = useMemo(() => ayah.words.filter((w) => w.charType === 'word'), [ayah.words]);
  const baseWordsForAuto = useMemo(
    () => (autoBaseWords || ayah.words).filter((w) => w.charType === 'word'),
    [autoBaseWords, ayah.words]
  );

  const autoSplitIndices = useMemo(() => {
    if (initialAutoSplitIndices !== undefined) {
      return Array.from(
        new Set(initialAutoSplitIndices.filter((i) => i >= 0 && i < words.length - 1))
      ).sort((a, b) => a - b);
    }
    return computeAutoSplitIndices(ayah, acousticPauses, readerId);
  }, [initialAutoSplitIndices, words.length, ayah, acousticPauses, readerId]);
  const autoSplitSet = useMemo(() => new Set<number>(autoSplitIndices), [autoSplitIndices]);

  const resolvedInitialTab: SegmentEditorTab =
    initialTab === 'words' && hideWordsTab
      ? 'text'
      : initialTab === 'audio' && hideAudioTab
        ? 'text'
        : initialTab;
  const [activeTab, setActiveTab] = useState<SegmentEditorTab>(resolvedInitialTab);

  // Tab 1: Text splits
  const [draftTextSplits, setDraftTextSplits] = useState<number[]>([]);
  const [isTextCustom, setIsTextCustom] = useState(false);

  // Tab 2: Segment audio ranges
  const [draftAudioRanges, setDraftAudioRanges] = useState<CustomSegmentAudioRange[]>([]);
  const [isAudioCustom, setIsAudioCustom] = useState(false);
  const [selectedCardIdx, setSelectedCardIdx] = useState(0);
  const [chainAdjacentAudio, setChainAdjacentAudio] = useState(true);

  // Tab 3: Word highlight timings
  const [draftWordTimings, setDraftWordTimings] = useState<CustomSegmentAudioRange[]>([]);
  const [isWordsCustom, setIsWordsCustom] = useState(false);
  const [selectedWordIdx, setSelectedWordIdx] = useState(0);
  const [isLiveWordSyncing, setIsLiveWordSyncing] = useState(false);
  const [liveSyncCursor, setLiveSyncCursor] = useState(0);
  const [liveSyncCount, setLiveSyncCount] = useState(0);
  const [useSlowSyncSpeed, setUseSlowSyncSpeed] = useState(false);
  const [previewHighlightWordIdx, setPreviewHighlightWordIdx] = useState(-1);

  // Waveform & true MP3 duration decoded directly from the reciter's MP3
  const [audioDuration, setAudioDuration] = useState<number>(0);
  const [waveformPeaks, setWaveformPeaks] = useState<number[]>([]);
  const [isDecodingWaveform, setIsDecodingWaveform] = useState(false);

  // Live audio audition state
  const [playingMode, setPlayingMode] = useState<
    'idle' | 'segment' | 'full' | 'words_preview' | 'words_sync' | 'single_word'
  >('idle');
  const [playingSegIdx, setPlayingSegIdx] = useState<number | null>(null);
  const [playheadSec, setPlayheadSec] = useState<number>(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const endTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const waveformRef = useRef<HTMLDivElement | null>(null);
  const draftWordTimingsRef = useRef<CustomSegmentAudioRange[]>([]);
  draftWordTimingsRef.current = draftWordTimings;
  const wordPreviewBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Fallback estimated duration from word timestamps or auto word-mode audio ranges until real MP3 decodes
  const estimatedDuration = useMemo(() => {
    const lastAutoAudioEnd =
      initialAutoAudioRanges && initialAutoAudioRanges.length > 0
        ? initialAutoAudioRanges[initialAutoAudioRanges.length - 1].endTime
        : 0;
    const lastEnd = Math.max(words[words.length - 1]?.endTime ?? 0, lastAutoAudioEnd);
    return Math.max(audioDuration, lastEnd > 0 ? lastEnd + 0.5 : 8);
  }, [audioDuration, words, initialAutoAudioRanges]);

  // Compute default auto audio ranges for any given text split array
  const deriveDefaultAudioRanges = useCallback(
    (splits: number[], maxDur: number): CustomSegmentAudioRange[] => {
      const safeDur = Math.max(1, maxDur);
      if (initialAutoAudioRanges && initialAutoAudioRanges.length > 0) {
        // Build word-level approximate timeline from initialAutoSplitIndices + initialAutoAudioRanges (e.g. Mir Mohammadi)
        const baseBounds: Array<{ sIdx: number; eIdx: number; range: CustomSegmentAudioRange }> = [];
        let cursor = 0;
        for (let i = 0; i < initialAutoAudioRanges.length; i++) {
          const splitAfter = autoSplitIndices[i];
          const eIdx =
            i === initialAutoAudioRanges.length - 1 || splitAfter === undefined
              ? words.length - 1
              : Math.min(words.length - 1, splitAfter);
          baseBounds.push({ sIdx: cursor, eIdx: Math.max(cursor, eIdx), range: initialAutoAudioRanges[i] });
          cursor = eIdx + 1;
        }
        const wordSpanTimes: Array<{ s: number; e: number }> = new Array(words.length);
        for (const b of baseBounds) {
          const count = Math.max(1, b.eIdx - b.sIdx + 1);
          const span = Math.max(0.15, b.range.endTime - b.range.startTime);
          for (let w = b.sIdx; w <= b.eIdx && w < words.length; w++) {
            const rel0 = (w - b.sIdx) / count;
            const rel1 = (w - b.sIdx + 1) / count;
            wordSpanTimes[w] = {
              s: b.range.startTime + span * rel0,
              e: b.range.startTime + span * rel1,
            };
          }
        }
        const validSplits = Array.from(
          new Set(splits.filter((i) => i >= 0 && i < words.length - 1))
        ).sort((a, b) => a - b);
        const ranges: CustomSegmentAudioRange[] = [];
        let startW = 0;
        const cutPoints = [...validSplits, words.length - 1];
        for (const endW of cutPoints) {
          if (endW < startW) continue;
          const exactBase = baseBounds.find((b) => b.sIdx === startW && b.eIdx === endW);
          if (exactBase) {
            ranges.push(clampRange(exactBase.range.startTime, exactBase.range.endTime, safeDur));
          } else {
            const firstT = wordSpanTimes[startW]?.s ?? 0;
            const lastT = wordSpanTimes[endW]?.e ?? Math.min(safeDur, firstT + 1.2);
            ranges.push(clampRange(firstT, lastT, safeDur));
          }
          startW = endW + 1;
        }
        if (ranges.length > 0) return ranges;
      }

      const segs = buildAyahSegments(ayah, acousticPauses, readerId, splits, undefined);
      return segs.map((seg, idx) => {
        const isLast = idx === segs.length - 1;
        const rawStart = Number.isFinite(seg.startTime) ? Math.max(0, seg.startTime) : 0;
        const rawEnd =
          seg.endTime < 9000 && Number.isFinite(seg.endTime)
            ? Math.min(safeDur, seg.endTime)
            : isLast
              ? safeDur
              : Math.min(safeDur, rawStart + 2);
        return clampRange(rawStart, rawEnd, safeDur);
      });
    },
    [ayah, acousticPauses, readerId, initialAutoAudioRanges, autoSplitIndices, words.length]
  );

  // Initialize state cleanly whenever modal opens or Ayah/reader changes
  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(resolvedInitialTab);
    setSelectedCardIdx(0);
    setSelectedWordIdx(0);
    setIsLiveWordSyncing(false);
    setLiveSyncCursor(0);
    setLiveSyncCount(0);
    setPreviewHighlightWordIdx(-1);

    const hasCustomText = currentCustomTextSplits !== undefined;
    const initTextSplits = hasCustomText
      ? Array.from(
          new Set(currentCustomTextSplits.filter((idx) => idx >= 0 && idx < words.length - 1))
        ).sort((a, b) => a - b)
      : autoSplitIndices;

    setDraftTextSplits(initTextSplits);
    setIsTextCustom(hasCustomText);

    const baseRanges = deriveDefaultAudioRanges(initTextSplits, estimatedDuration);
    const hasCustomAudio =
      Array.isArray(currentCustomAudioRanges) && currentCustomAudioRanges.length > 0;
    if (hasCustomAudio) {
      const merged = baseRanges.map((def, idx) => {
        const saved = currentCustomAudioRanges[idx];
        if (
          saved &&
          Number.isFinite(saved.startTime) &&
          Number.isFinite(saved.endTime) &&
          saved.endTime > saved.startTime + 0.05
        ) {
          return { startTime: saved.startTime, endTime: saved.endTime };
        }
        return def;
      });
      setDraftAudioRanges(merged);
      setIsAudioCustom(true);
    } else {
      setDraftAudioRanges(baseRanges);
      setIsAudioCustom(false);
    }

    const autoWordTimings = deriveWordTimingsFromWords(baseWordsForAuto, estimatedDuration);
    const hasCustomWords =
      Array.isArray(currentCustomWordTimings) && currentCustomWordTimings.length > 0;
    if (hasCustomWords) {
      const mergedWords = autoWordTimings.map((def, idx) => {
        const saved = currentCustomWordTimings[idx];
        if (
          saved &&
          Number.isFinite(saved.startTime) &&
          Number.isFinite(saved.endTime) &&
          saved.endTime > saved.startTime + 0.04
        ) {
          return { startTime: saved.startTime, endTime: saved.endTime };
        }
        return def;
      });
      setDraftWordTimings(mergedWords);
      setIsWordsCustom(true);
    } else {
      setDraftWordTimings(autoWordTimings);
      setIsWordsCustom(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, ayah.id, readerId, initialTab]);

  // Decode actual MP3 waveform & exact duration in background when modal opens
  useEffect(() => {
    if (!isOpen || !effectiveAudioUrl || hideAudioTab) return;
    let cancelled = false;
    setWaveformPeaks([]);
    setIsDecodingWaveform(true);

    (async () => {
      try {
        const OfflineCtx =
          window.OfflineAudioContext ||
          (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
            .webkitOfflineAudioContext;
        if (!OfflineCtx) {
          setIsDecodingWaveform(false);
          return;
        }
        const isLocalOrBlob =
          effectiveAudioUrl.startsWith('/') || effectiveAudioUrl.startsWith('blob:');
        const res = await fetch(
          effectiveAudioUrl,
          isLocalOrBlob ? undefined : { mode: 'cors' }
        );
        if (!res.ok || cancelled) {
          setIsDecodingWaveform(false);
          return;
        }
        const arrayBuffer = await res.arrayBuffer();
        if (cancelled) return;
        const ctx = new OfflineCtx(1, 1, 22050);
        const decoded = await ctx.decodeAudioData(arrayBuffer);
        if (cancelled) return;

        const dur = decoded.duration;
        const samples = decoded.getChannelData(0);
        const blockSize = Math.max(1, Math.floor(samples.length / WAVEFORM_BARS));
        const rawPeaks: number[] = [];
        let maxPeak = 0.01;

        for (let b = 0; b < WAVEFORM_BARS; b++) {
          const start = b * blockSize;
          const end = Math.min(samples.length, start + blockSize);
          let sumSq = 0;
          for (let i = start; i < end; i += 4) {
            const s = samples[i];
            sumSq += s * s;
          }
          const count = Math.max(1, Math.ceil((end - start) / 4));
          const rms = Math.sqrt(sumSq / count);
          rawPeaks.push(rms);
          if (rms > maxPeak) maxPeak = rms;
        }

        const normalized = rawPeaks.map((p) => Math.max(0.08, Math.min(1, p / maxPeak)));
        setAudioDuration(dur);
        setWaveformPeaks(normalized);
        setIsDecodingWaveform(false);

        setDraftAudioRanges((prev) => {
          if (prev.length === 0) return prev;
          return prev.map((r, idx) => {
            const isLast = idx === prev.length - 1;
            const cappedEnd = isLast && !isAudioCustom ? dur : Math.min(dur, r.endTime);
            return clampRange(Math.min(r.startTime, dur - 0.15), cappedEnd, dur);
          });
        });
      } catch {
        if (!cancelled) setIsDecodingWaveform(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, effectiveAudioUrl, hideAudioTab, isAudioCustom]);

  const stopPreviewAudio = useCallback(() => {
    if (endTimerRef.current !== null) {
      window.clearTimeout(endTimerRef.current);
      endTimerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.ontimeupdate = null;
      audioRef.current.onended = null;
      audioRef.current.onseeked = null;
      fadeOutAndPauseAudio(audioRef.current, 0.018);
    }
    setPlayingMode('idle');
    setPlayingSegIdx(null);
    setIsLiveWordSyncing(false);
    setPreviewHighlightWordIdx(-1);
  }, []);

  useEffect(() => {
    if (!isOpen) stopPreviewAudio();
    return () => stopPreviewAudio();
  }, [isOpen, stopPreviewAudio]);

  // Auto-scroll highlighted word into view inside the Words tab during live preview / sync
  useEffect(() => {
    const idxToCenter = isLiveWordSyncing ? liveSyncCursor : previewHighlightWordIdx;
    if (activeTab !== 'words' || idxToCenter < 0) return;
    const el = wordPreviewBtnRefs.current[idxToCenter];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }
  }, [activeTab, isLiveWordSyncing, liveSyncCursor, previewHighlightWordIdx]);

  // Synchronize draftAudioRanges cleanly whenever text splits change (preserving untouched audio trims!)
  const updateTextSplits = useCallback(
    (nextSplits: number[], markCustom: boolean) => {
      stopPreviewAudio();
      const prevSegs = buildAyahSegments(ayah, acousticPauses, readerId, draftTextSplits, undefined);
      const prevSpanToRange = new Map<string, CustomSegmentAudioRange>();
      prevSegs.forEach((s, idx) => {
        if (draftAudioRanges[idx]) {
          prevSpanToRange.set(s.text, draftAudioRanges[idx]);
        }
      });

      const nextDefaultRanges = deriveDefaultAudioRanges(nextSplits, estimatedDuration);
      const nextSegs = buildAyahSegments(ayah, acousticPauses, readerId, nextSplits, undefined);

      const reconciledRanges = nextDefaultRanges.map((def, idx) => {
        const preserved = prevSpanToRange.get(nextSegs[idx]?.text || '');
        return isAudioCustom && preserved ? preserved : def;
      });

      setDraftTextSplits(nextSplits);
      setIsTextCustom(markCustom);
      setDraftAudioRanges(reconciledRanges);
      setSelectedCardIdx((cur) => Math.max(0, Math.min(cur, reconciledRanges.length - 1)));
    },
    [
      stopPreviewAudio,
      ayah,
      acousticPauses,
      readerId,
      draftTextSplits,
      draftAudioRanges,
      deriveDefaultAudioRanges,
      estimatedDuration,
      isAudioCustom,
    ]
  );

  const draftSplitSet = useMemo(() => new Set<number>(draftTextSplits), [draftTextSplits]);

  // Live preview segments combining BOTH text splits and independent audio ranges
  const previewSegments: Segment[] = useMemo(
    () =>
      buildAyahSegments(
        ayah,
        acousticPauses,
        readerId,
        draftTextSplits,
        isAudioCustom ? draftAudioRanges : undefined
      ),
    [ayah, acousticPauses, readerId, draftTextSplits, isAudioCustom, draftAudioRanges]
  );

  const wordIndexToCardStart = useMemo(() => {
    const map = new Map<number, number>();
    let cursor = 0;
    previewSegments.forEach((seg, idx) => {
      map.set(cursor, idx + 1);
      cursor += seg.words.length;
    });
    return map;
  }, [previewSegments]);

  const toggleSplitAfterWord = useCallback(
    (wordIdx: number) => {
      if (wordIdx < 0 || wordIdx >= words.length - 1) return;
      const next = draftTextSplits.includes(wordIdx)
        ? draftTextSplits.filter((x) => x !== wordIdx)
        : [...draftTextSplits, wordIdx].sort((a, b) => a - b);
      updateTextSplits(next, true);
    },
    [words.length, draftTextSplits, updateTextSplits]
  );

  const applyEvenSplitPreset = useCallback(
    (wordsPerCard: number) => {
      if (words.length <= wordsPerCard) {
        updateTextSplits([], true);
        return;
      }
      const next: number[] = [];
      let idx = wordsPerCard - 1;
      while (idx < words.length - 1) {
        if (words.length - 1 - idx === 1) break;
        next.push(idx);
        idx += wordsPerCard;
      }
      updateTextSplits(next, true);
    },
    [words.length, updateTextSplits]
  );

  // Update a single card's audio start or end independently (with optional chaining to adjacent card)
  const updateCardAudioRange = useCallback(
    (cardIdx: number, field: 'startTime' | 'endTime', newValue: number) => {
      setIsAudioCustom(true);
      setDraftAudioRanges((prev) => {
        if (!prev[cardIdx]) return prev;
        const next = prev.map((r) => ({ ...r }));
        const maxDur = estimatedDuration;
        const cur = next[cardIdx];

        if (field === 'startTime') {
          const clampedStart = Math.max(0, Math.min(cur.endTime - 0.15, newValue));
          next[cardIdx] = clampRange(clampedStart, cur.endTime, maxDur);
          if (chainAdjacentAudio && cardIdx > 0 && next[cardIdx - 1]) {
            const prevCard = next[cardIdx - 1];
            if (clampedStart > prevCard.startTime + 0.15) {
              next[cardIdx - 1] = clampRange(prevCard.startTime, clampedStart, maxDur);
            }
          }
        } else {
          const clampedEnd = Math.max(cur.startTime + 0.15, Math.min(maxDur, newValue));
          next[cardIdx] = clampRange(cur.startTime, clampedEnd, maxDur);
          if (chainAdjacentAudio && cardIdx < next.length - 1 && next[cardIdx + 1]) {
            const nextCard = next[cardIdx + 1];
            if (clampedEnd < nextCard.endTime - 0.15) {
              next[cardIdx + 1] = clampRange(clampedEnd, nextCard.endTime, maxDur);
            }
          }
        }
        return next;
      });
    },
    [estimatedDuration, chainAdjacentAudio]
  );

  // --- WORD HIGHLIGHT TIMING CONTROLS ---
  const shiftAllWordTimings = useCallback(
    (deltaSec: number) => {
      setIsWordsCustom(true);
      setDraftWordTimings((prev) => {
        const maxDur = estimatedDuration;
        return prev.map((r) => {
          const span = Math.max(0.08, r.endTime - r.startTime);
          const nextStart = Math.max(0, Math.min(maxDur - 0.08, r.startTime + deltaSec));
          const nextEnd = Math.max(nextStart + 0.08, Math.min(maxDur, nextStart + span));
          return {
            startTime: Math.round(nextStart * 100) / 100,
            endTime: Math.round(nextEnd * 100) / 100,
          };
        });
      });
    },
    [estimatedDuration]
  );

  const updateSingleWordTiming = useCallback(
    (wordIdx: number, field: 'startTime' | 'endTime', newValue: number) => {
      setIsWordsCustom(true);
      setDraftWordTimings((prev) => {
        if (!prev[wordIdx]) return prev;
        const next = prev.map((r) => ({ ...r }));
        const maxDur = estimatedDuration;
        const cur = next[wordIdx];

        if (field === 'startTime') {
          const clampedStart = Math.max(0, Math.min(cur.endTime - 0.08, newValue));
          next[wordIdx] = clampRange(clampedStart, cur.endTime, maxDur, 0.08);
          if (wordIdx > 0 && next[wordIdx - 1] && clampedStart > next[wordIdx - 1].startTime + 0.06) {
            next[wordIdx - 1] = clampRange(next[wordIdx - 1].startTime, clampedStart, maxDur, 0.06);
          }
        } else {
          const clampedEnd = Math.max(cur.startTime + 0.08, Math.min(maxDur, newValue));
          next[wordIdx] = clampRange(cur.startTime, clampedEnd, maxDur, 0.08);
          if (wordIdx < next.length - 1 && next[wordIdx + 1] && clampedEnd < next[wordIdx + 1].endTime - 0.06) {
            next[wordIdx + 1] = clampRange(clampedEnd, next[wordIdx + 1].endTime, maxDur, 0.06);
          }
        }
        return next;
      });
    },
    [estimatedDuration]
  );

  // Unified audio engine for segment audition, full Ayah scrubbing, word preview, and live tap-sync
  const startAudioPlayback = useCallback(
    (
      modeType: 'segment' | 'full' | 'words_preview' | 'words_sync' | 'single_word',
      segIdx: number | null,
      startSec: number,
      endSec: number,
      rateOverride?: number
    ) => {
      if (!effectiveAudioUrl) return;
      stopPreviewAudio();

      if (!audioRef.current) {
        audioRef.current = createBoostedAudioElement();
      }
      const audio = audioRef.current;
      ensureAudioBoosterActive(audio, resolveAudioProfileForUrl(effectiveAudioUrl, readerId));
      const effectiveRate = rateOverride ?? playbackRate;
      audio.playbackRate = effectiveRate;

      const safeStart = Math.max(0, startSec);
      const safeEnd = endSec > safeStart ? endSec : 9999;

      const tickPlayhead = () => {
        if (!audioRef.current || audioRef.current.paused) return;
        const t = audioRef.current.currentTime;
        setPlayheadSec(t);

        if (modeType === 'words_preview') {
          const timings = draftWordTimingsRef.current;
          let matched = -1;
          for (let i = 0; i < timings.length; i++) {
            if (t >= timings[i].startTime - 0.02) {
              matched = i;
            } else {
              break;
            }
          }
          if (matched === -1 && timings.length > 0 && t <= timings[0].endTime) {
            matched = 0;
          }
          setPreviewHighlightWordIdx((prev) => (prev === matched ? prev : matched));
        }

        if (safeEnd < 9000 && t >= safeEnd - 0.02) {
          stopPreviewAudio();
          return;
        }
        rafRef.current = window.requestAnimationFrame(tickPlayhead);
      };

      const launch = () => {
        const begin = () => {
          audio.onended = () => stopPreviewAudio();
          audio
            .play()
            .then(() => {
              rampAudioEnvelopeIn(audio, 0.015);
              setPlayheadSec(audio.currentTime);
              rafRef.current = window.requestAnimationFrame(tickPlayhead);
              if (safeEnd < 9000) {
                const durMs = Math.max(
                  150,
                  ((safeEnd - safeStart) / Math.max(0.5, effectiveRate)) * 1000 + 90
                );
                endTimerRef.current = window.setTimeout(() => {
                  stopPreviewAudio();
                }, durMs);
              }
            })
            .catch(() => stopPreviewAudio());
        };

        if (safeStart > 0.02) {
          muteAudioEnvelopeForSeek(audio);
          audio.onseeked = () => {
            audio.onseeked = null;
            begin();
          };
          try {
            audio.currentTime = safeStart;
          } catch {
            audio.onseeked = null;
            begin();
          }
        } else {
          try {
            audio.currentTime = 0;
          } catch {
            // Ignore
          }
          begin();
        }
      };

      setPlayingMode(modeType);
      setPlayingSegIdx(segIdx);
      setPlayheadSec(safeStart);
      if (modeType === 'words_sync') {
        setIsLiveWordSyncing(true);
      }

      const resolvedSrc = effectiveAudioUrl.startsWith('/')
        ? `${window.location.origin}${effectiveAudioUrl}`
        : effectiveAudioUrl;
      if (audio.src !== resolvedSrc && audio.src !== effectiveAudioUrl) {
        audio.src = effectiveAudioUrl;
        audio.onloadedmetadata = () => {
          audio.onloadedmetadata = null;
          if (Number.isFinite(audio.duration) && audio.duration > 0) {
            setAudioDuration(audio.duration);
          }
          launch();
        };
        audio.load();
      } else {
        if (Number.isFinite(audio.duration) && audio.duration > 0 && audioDuration === 0) {
          setAudioDuration(audio.duration);
        }
        launch();
      }
    },
    [effectiveAudioUrl, stopPreviewAudio, readerId, playbackRate, audioDuration]
  );

  // Sequential multi-clip audio audition for multi-file Word-by-Word mushafs (Hisham Al-Gamal / QuranCDN WBW)
  const playClipSequence = useCallback(
    (segIdx: number, urls: string[]) => {
      if (urls.length === 0) return;
      stopPreviewAudio();
      if (!audioRef.current) {
        audioRef.current = createBoostedAudioElement();
      }
      const audio = audioRef.current;
      let clipIdx = 0;
      setPlayingMode('segment');
      setPlayingSegIdx(segIdx);

      const playNext = () => {
        if (clipIdx >= urls.length) {
          stopPreviewAudio();
          return;
        }
        const clipUrl = urls[clipIdx++];
        ensureAudioBoosterActive(audio, resolveAudioProfileForUrl(clipUrl, readerId));
        audio.playbackRate = playbackRate;
        audio.onended = () => {
          if (clipIdx < urls.length) {
            playNext();
          } else {
            stopPreviewAudio();
          }
        };
        audio.onerror = () => {
          if (clipIdx < urls.length) {
            playNext();
          } else {
            stopPreviewAudio();
          }
        };
        audio.src = clipUrl;
        audio.load();
        audio
          .play()
          .then(() => rampAudioEnvelopeIn(audio, 0.015))
          .catch(() => stopPreviewAudio());
      };

      playNext();
    },
    [stopPreviewAudio, readerId, playbackRate]
  );

  // Start Live Tap-to-Sync from any word (default 0 or selectedWordIdx)
  const startLiveWordSync = useCallback(
    (startFromWordIdx: number) => {
      const safeIdx = Math.max(0, Math.min(words.length - 1, startFromWordIdx));
      const startAt =
        safeIdx === 0
          ? 0
          : Math.max(0, (draftWordTimingsRef.current[safeIdx]?.startTime ?? 0) - 0.12);
      setSelectedWordIdx(safeIdx);
      setLiveSyncCursor(safeIdx);
      setLiveSyncCount(0);
      const syncRate = useSlowSyncSpeed ? 0.75 : playbackRate;
      startAudioPlayback('words_sync', null, startAt, 9999, syncRate);
    },
    [words.length, useSlowSyncSpeed, playbackRate, startAudioPlayback]
  );

  // Stamp the next word boundary during Live Tap-to-Sync
  const stampWordAtCurrentPlayhead = useCallback(
    (targetWordIdx?: number) => {
      if (!isLiveWordSyncing || !audioRef.current) return;
      const now = Math.max(0, Math.round(audioRef.current.currentTime * 100) / 100);
      const maxDur = Math.max(estimatedDuration, now + 0.5);

      setIsWordsCustom(true);

      // Final word completion tap
      if (targetWordIdx === undefined && liveSyncCursor >= words.length - 1) {
        setDraftWordTimings((prev) => {
          const next = prev.map((r) => ({ ...r }));
          const last = next[words.length - 1];
          if (last) {
            next[words.length - 1] = clampRange(last.startTime, Math.max(last.startTime + 0.1, now), maxDur, 0.08);
          }
          return next;
        });
        setLiveSyncCount((c) => c + 1);
        stopPreviewAudio();
        return;
      }

      const nextIdx =
        targetWordIdx !== undefined
          ? Math.max(0, Math.min(words.length - 1, targetWordIdx))
          : Math.min(words.length - 1, liveSyncCursor + 1);

      if (nextIdx <= liveSyncCursor) {
        // Re-stamping current word start (useful if leading silence precedes word 0)
        setDraftWordTimings((prev) => {
          const next = prev.map((r) => ({ ...r }));
          if (next[nextIdx]) {
            const oldEnd = next[nextIdx].endTime;
            next[nextIdx] = clampRange(now, Math.max(now + 0.25, oldEnd), maxDur, 0.08);
          }
          return next;
        });
        setLiveSyncCount((c) => c + 1);
        return;
      }

      setDraftWordTimings((prev) => {
        const next = prev.map((r) => ({ ...r }));
        const fromIdx = liveSyncCursor;
        const fromStart = next[fromIdx]?.startTime ?? 0;
        const spanCount = nextIdx - fromIdx;
        const totalGap = Math.max(0.08 * spanCount, now - fromStart);
        const step = totalGap / spanCount;

        // Smoothly fill [fromIdx .. nextIdx - 1] ending right at `now`
        for (let k = fromIdx; k < nextIdx; k++) {
          const s = fromStart + (k - fromIdx) * step;
          const e = k === nextIdx - 1 ? now : fromStart + (k - fromIdx + 1) * step;
          next[k] = clampRange(s, Math.max(s + 0.06, e), maxDur, 0.06);
        }

        // Start `nextIdx` right at `now` and ensure subsequent words stay monotonic
        const curNextEnd = next[nextIdx]?.endTime ?? now + 0.45;
        const newNextEnd = Math.max(now + 0.25, curNextEnd);
        next[nextIdx] = clampRange(now, newNextEnd, maxDur, 0.08);

        for (let m = nextIdx + 1; m < next.length; m++) {
          const prevEnd = next[m - 1].endTime;
          if (next[m].startTime < prevEnd) {
            const origDur = Math.max(0.15, next[m].endTime - next[m].startTime);
            next[m] = clampRange(prevEnd, prevEnd + origDur, maxDur, 0.08);
          }
        }
        return next;
      });

      setLiveSyncCursor(nextIdx);
      setSelectedWordIdx(nextIdx);
      setLiveSyncCount((c) => c + 1);
    },
    [isLiveWordSyncing, estimatedDuration, liveSyncCursor, words.length, stopPreviewAudio]
  );

  // Keyboard Space / Enter shortcut while Live Tap-to-Sync is active
  useEffect(() => {
    if (!isOpen || activeTab !== 'words' || !isLiveWordSyncing) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        stampWordAtCurrentPlayhead();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, activeTab, isLiveWordSyncing, stampWordAtCurrentPlayhead]);

  const handleTogglePlaySegment = useCallback(
    (idx: number) => {
      if (playingMode === 'segment' && playingSegIdx === idx) {
        stopPreviewAudio();
        return;
      }
      // If editing a multi-file Word-by-Word mushaf (Hisham Al-Gamal / QuranCDN WBW), audition the card's exact clip sequence
      if (wordAudioClipsByWordIndex && wordAudioClipsByWordIndex.length > 0) {
        let wordOffset = 0;
        for (let s = 0; s < idx && s < previewSegments.length; s++) {
          wordOffset += previewSegments[s].words.length;
        }
        const segLen = previewSegments[idx]?.words.length ?? 0;
        const clipUrls: string[] = [];
        for (let w = wordOffset; w < wordOffset + segLen; w++) {
          const url = wordAudioClipsByWordIndex[w];
          if (url && clipUrls[clipUrls.length - 1] !== url) {
            clipUrls.push(url);
          }
        }
        if (clipUrls.length > 0) {
          playClipSequence(idx, clipUrls);
          return;
        }
      }
      const range = draftAudioRanges[idx];
      const seg = previewSegments[idx];
      const start = range?.startTime ?? seg?.startTime ?? 0;
      const end = range?.endTime ?? seg?.endTime ?? estimatedDuration;
      startAudioPlayback('segment', idx, start, end);
    },
    [
      playingMode,
      playingSegIdx,
      stopPreviewAudio,
      wordAudioClipsByWordIndex,
      playClipSequence,
      draftAudioRanges,
      previewSegments,
      estimatedDuration,
      startAudioPlayback,
    ]
  );

  const handleTogglePlayFull = useCallback(() => {
    if (playingMode === 'full') {
      stopPreviewAudio();
      return;
    }
    const range = draftAudioRanges[selectedCardIdx];
    const startAt = Math.max(0, (range?.startTime ?? 0) - 0.35);
    startAudioPlayback('full', null, startAt, 9999);
  }, [playingMode, stopPreviewAudio, draftAudioRanges, selectedCardIdx, startAudioPlayback]);

  const handleToggleWordsPreview = useCallback(() => {
    if (playingMode === 'words_preview') {
      stopPreviewAudio();
      return;
    }
    const startAt =
      selectedWordIdx > 0
        ? Math.max(0, (draftWordTimingsRef.current[selectedWordIdx]?.startTime ?? 0) - 0.15)
        : 0;
    startAudioPlayback('words_preview', null, startAt, 9999);
  }, [playingMode, stopPreviewAudio, selectedWordIdx, startAudioPlayback]);

  const handlePlaySingleWord = useCallback(
    (wordIdx: number) => {
      const r = draftWordTimingsRef.current[wordIdx];
      if (!r) return;
      startAudioPlayback('single_word', null, r.startTime, r.endTime);
    },
    [startAudioPlayback]
  );

  const handleWaveformClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = waveformRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const clickedSec = ratio * estimatedDuration;
    setPlayheadSec(clickedSec);
    startAudioPlayback('full', null, clickedSec, 9999);
  };

  const handleResetAudioToAuto = () => {
    stopPreviewAudio();
    const autoRanges = deriveDefaultAudioRanges(draftTextSplits, estimatedDuration);
    setDraftAudioRanges(autoRanges);
    setIsAudioCustom(false);
  };

  const handleResetTextToAuto = () => {
    updateTextSplits(autoSplitIndices, false);
  };

  const handleResetWordsToAuto = () => {
    stopPreviewAudio();
    const autoWords = deriveWordTimingsFromWords(baseWordsForAuto, estimatedDuration);
    setDraftWordTimings(autoWords);
    setIsWordsCustom(false);
  };

  const handleResetAll = () => {
    stopPreviewAudio();
    onSave({ textSplits: null, audioRanges: null, wordTimings: null });
    onClose();
  };

  const handleSaveAll = () => {
    stopPreviewAudio();
    onSave({
      textSplits: isTextCustom ? draftTextSplits : null,
      audioRanges: isAudioCustom ? draftAudioRanges : null,
      wordTimings: isWordsCustom ? draftWordTimings : null,
    });
    onClose();
  };

  const isMatchesAutoText = useMemo(() => {
    if (draftTextSplits.length !== autoSplitIndices.length) return false;
    return draftTextSplits.every((val, idx) => val === autoSplitIndices[idx]);
  }, [draftTextSplits, autoSplitIndices]);

  const activeRange = draftAudioRanges[selectedCardIdx] ?? {
    startTime: 0,
    endTime: estimatedDuration,
  };
  const activeSegment = previewSegments[selectedCardIdx];
  const selectedWord = words[selectedWordIdx];
  const selectedWordRange = draftWordTimings[selectedWordIdx] ?? {
    startTime: 0,
    endTime: 0.5,
  };

  const hasAnyExistingCustom =
    currentCustomTextSplits !== undefined ||
    currentCustomAudioRanges !== undefined ||
    currentCustomWordTimings !== undefined;

  const customCountBadges = [
    isTextCustom ? 'نصي' : null,
    isAudioCustom ? 'صوتي' : null,
    isWordsCustom ? 'علامة الكلمات' : null,
  ].filter(Boolean);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-[95] bg-black/65 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            dir="rtl"
            className="w-full max-w-xl max-h-[92dvh] rounded-2xl shadow-2xl border flex flex-col overflow-hidden"
            style={{
              backgroundColor: 'var(--app-modal)',
              borderColor: 'var(--app-modal-border)',
              color: 'var(--app-modal-text)',
            }}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between gap-2 px-4 py-3 border-b shrink-0"
              style={{ borderColor: 'var(--app-modal-border)' }}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <Scissors size={18} style={{ color: 'var(--app-accent-strong)' }} />
                  <h3 className="font-amiri text-lg sm:text-xl font-bold truncate">
                    {modeLabel ? `تعديل التقطيع (${modeLabel})` : 'ضبط تقطيع ومزامنة الآية'}
                  </h3>
                  {customCountBadges.length > 0 && (
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0"
                      style={{
                        backgroundColor: 'var(--app-button)',
                        color: 'var(--app-button-text)',
                      }}
                    >
                      {customCountBadges.join(' + ')}
                    </span>
                  )}
                </div>
                <p className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--app-modal-muted)' }}>
                  سورة {surahName} · آية {toArabicDigits(ayah.number)} · {toArabicDigits(previewSegments.length)}{' '}
                  {previewSegments.length === 1 ? 'كارت' : previewSegments.length === 2 ? 'كارتان' : 'كروت'} ·{' '}
                  {readerName}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/10 cursor-pointer shrink-0"
                aria-label="إغلاق"
              >
                <X size={18} />
              </button>
            </div>

            {/* Independent Tab Switcher: Text Splitting | Audio Splitting | Word Marker Sync */}
            {(!hideAudioTab || !hideWordsTab) && (
              <div
                className="px-4 pt-3 pb-2 border-b shrink-0"
                style={{ borderColor: 'var(--app-modal-border)' }}
              >
                <div
                  className={`grid gap-1 p-1 rounded-xl border ${
                    !hideAudioTab && !hideWordsTab ? 'grid-cols-3' : 'grid-cols-2'
                  }`}
                  style={{
                    backgroundColor: 'var(--app-modal-surface)',
                    borderColor: 'var(--app-modal-border)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      stopPreviewAudio();
                      setActiveTab('text');
                    }}
                    className="py-2 px-2 rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                    style={{
                      backgroundColor: activeTab === 'text' ? 'var(--app-button)' : 'transparent',
                      color: activeTab === 'text' ? 'var(--app-button-text)' : 'var(--app-modal-text)',
                    }}
                  >
                    <Scissors size={13} />
                    <span>التقسيم النصي</span>
                    {isTextCustom && (
                      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-85" />
                    )}
                  </button>

                  {!hideAudioTab && (
                    <button
                      type="button"
                      onClick={() => {
                        stopPreviewAudio();
                        setActiveTab('audio');
                      }}
                      className="py-2 px-2 rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      style={{
                        backgroundColor: activeTab === 'audio' ? 'var(--app-button)' : 'transparent',
                        color: activeTab === 'audio' ? 'var(--app-button-text)' : 'var(--app-modal-text)',
                      }}
                    >
                      <SlidersHorizontal size={13} />
                      <span>التقسيم الصوتي</span>
                      {isAudioCustom && (
                        <span className="w-1.5 h-1.5 rounded-full bg-current opacity-85" />
                      )}
                    </button>
                  )}

                  {!hideWordsTab && (
                    <button
                      type="button"
                      onClick={() => {
                        stopPreviewAudio();
                        setActiveTab('words');
                      }}
                      className="py-2 px-2 rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      style={{
                        backgroundColor: activeTab === 'words' ? 'var(--app-button)' : 'transparent',
                        color: activeTab === 'words' ? 'var(--app-button-text)' : 'var(--app-modal-text)',
                      }}
                    >
                      <Highlighter size={13} />
                      <span>علامة الكلمات</span>
                      {isWordsCustom && (
                        <span className="w-1.5 h-1.5 rounded-full bg-current opacity-85" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Scrollable Body */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3 space-y-3.5">
              {activeTab === 'text' ? (
                <>
                  {/* TAB 1: TEXT SPLITTING */}
                  <div className="space-y-2">
                    <div
                      className="text-[11px] font-bold flex items-center justify-between gap-2"
                      style={{ color: 'var(--app-modal-muted)' }}
                    >
                      <span>اضغط على أي كلمة لوضع أو إزالة فاصل تقطيع نصي بعدها:</span>
                      <span className="shrink-0">{toArabicDigits(words.length)} كلمة</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleResetTextToAuto}
                        className="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                        style={{
                          backgroundColor:
                            !isTextCustom && isMatchesAutoText
                              ? 'var(--app-button)'
                              : 'var(--app-modal-surface)',
                          borderColor: 'var(--app-modal-border)',
                          color:
                            !isTextCustom && isMatchesAutoText
                              ? 'var(--app-button-text)'
                              : 'var(--app-modal-text)',
                        }}
                      >
                        <Sparkles size={12} />
                        <span>تلقائي (وقفات القارئ)</span>
                      </button>

                      {words.length >= 6 && (
                        <button
                          type="button"
                          onClick={() => applyEvenSplitPreset(4)}
                          className="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer hover:opacity-90"
                          style={{
                            backgroundColor: 'var(--app-modal-surface)',
                            borderColor: 'var(--app-modal-border)',
                            color: 'var(--app-modal-text)',
                          }}
                        >
                          كل ٤ كلمات
                        </button>
                      )}

                      {words.length >= 8 && (
                        <button
                          type="button"
                          onClick={() => applyEvenSplitPreset(6)}
                          className="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer hover:opacity-90"
                          style={{
                            backgroundColor: 'var(--app-modal-surface)',
                            borderColor: 'var(--app-modal-border)',
                            color: 'var(--app-modal-text)',
                          }}
                        >
                          كل ٦ كلمات
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => updateTextSplits([], true)}
                        className="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer hover:opacity-90"
                        style={{
                          backgroundColor:
                            draftTextSplits.length === 0
                              ? 'var(--app-button)'
                              : 'var(--app-modal-surface)',
                          borderColor: 'var(--app-modal-border)',
                          color:
                            draftTextSplits.length === 0
                              ? 'var(--app-button-text)'
                              : 'var(--app-modal-text)',
                        }}
                      >
                        <Layers size={12} />
                        <span>دمج ككارت واحد</span>
                      </button>
                    </div>
                  </div>

                  {/* Interactive Word-by-Word Text Cut Canvas */}
                  <div
                    className="rounded-xl border p-3.5 sm:p-4"
                    style={{
                      backgroundColor: 'var(--app-modal-surface)',
                      borderColor: 'var(--app-modal-border)',
                    }}
                  >
                    <div className="flex flex-wrap items-center gap-y-2.5 gap-x-1 leading-relaxed">
                      {words.map((word, idx) => {
                        const isLast = idx === words.length - 1;
                        const hasSplitAfter = draftSplitSet.has(idx);
                        const hasNaturalPause = autoSplitSet.has(idx);
                        const startsCardNumber = wordIndexToCardStart.get(idx);

                        return (
                          <React.Fragment key={`${word.id}-${idx}`}>
                            {startsCardNumber !== undefined && (
                              <span
                                className="inline-flex items-center justify-center min-w-[20px] h-5 px-1 rounded-md text-[10px] font-bold select-none ml-0.5"
                                style={{
                                  backgroundColor: 'var(--app-button)',
                                  color: 'var(--app-button-text)',
                                  opacity: 0.9,
                                }}
                                title={`بداية كارت ${toArabicDigits(startsCardNumber)}`}
                              >
                                {toArabicDigits(startsCardNumber)}
                              </span>
                            )}

                            <button
                              type="button"
                              disabled={isLast}
                              onClick={() => toggleSplitAfterWord(idx)}
                              title={
                                isLast
                                  ? 'نهاية الآية'
                                  : hasSplitAfter
                                    ? 'اضغط لإزالة الفاصل بعد هذه الكلمة'
                                    : 'اضغط لوضع فاصل تقطيع بعد هذه الكلمة'
                              }
                              className={`relative px-1.5 py-0.5 rounded-lg transition-all font-quran text-[1.45rem] sm:text-[1.65rem] leading-[1.9] ${
                                isLast
                                  ? 'cursor-default opacity-90'
                                  : 'cursor-pointer hover:bg-black/10 active:scale-95'
                              }`}
                              style={
                                hasSplitAfter
                                  ? {
                                      boxShadow: 'inset 0 -2px 0 var(--app-accent-strong)',
                                      backgroundColor: 'rgba(212, 175, 55, 0.14)',
                                    }
                                  : undefined
                              }
                            >
                              {isTajweedEnabled && word.arabicTajweed ? (
                                <span
                                  className="tajweed-text"
                                  dangerouslySetInnerHTML={{ __html: word.arabicTajweed }}
                                />
                              ) : (
                                <span>{word.arabic}</span>
                              )}
                              {hasNaturalPause && !isLast && (
                                <span
                                  className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full"
                                  style={{ backgroundColor: 'var(--app-accent-strong)', opacity: 0.7 }}
                                  title="وقفة طبيعية للقارئ"
                                />
                              )}
                            </button>

                            {!isLast && hasSplitAfter && (
                              <button
                                type="button"
                                onClick={() => toggleSplitAfterWord(idx)}
                                title="إزالة هذا الفاصل ودمج الكارتين"
                                className="inline-flex items-center gap-0.5 px-1.5 py-1 mx-0.5 rounded-lg border text-[10px] font-bold cursor-pointer transition-transform active:scale-95"
                                style={{
                                  backgroundColor: 'var(--app-accent-strong)',
                                  borderColor: 'var(--app-accent-strong)',
                                  color: '#1b1409',
                                }}
                              >
                                <Scissors size={11} />
                              </button>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </div>

                    <div
                      className="mt-3 pt-2 border-t flex flex-wrap items-center gap-3 text-[10px]"
                      style={{
                        borderColor: 'var(--app-modal-border)',
                        color: 'var(--app-modal-muted)',
                      }}
                    >
                      <span className="inline-flex items-center gap-1">
                        <span
                          className="w-2 h-2 rounded-full inline-block"
                          style={{ backgroundColor: 'var(--app-accent-strong)' }}
                        />
                        نقطة ذهبية = وقفة طبيعية للقارئ
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Scissors size={10} style={{ color: 'var(--app-accent-strong)' }} />
                        فاصل كارت جديد
                      </span>
                    </div>
                  </div>

                  {/* Resulting Text Cards List */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold flex items-center justify-between">
                      <span>الكروت النصية ({toArabicDigits(previewSegments.length)})</span>
                      <span className="text-[11px] font-normal" style={{ color: 'var(--app-modal-muted)' }}>
                        اضغط «ضبط الصوت» لتعديل توقيت أي كارت
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {previewSegments.map((seg, idx) => {
                        const isPlayingThis = playingMode === 'segment' && playingSegIdx === idx;
                        const range = draftAudioRanges[idx];
                        return (
                          <div
                            key={seg.id}
                            className="rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2"
                            style={{
                              backgroundColor: isPlayingThis
                                ? 'var(--app-modal-surface)'
                                : 'transparent',
                              borderColor: isPlayingThis
                                ? 'var(--app-button)'
                                : 'var(--app-modal-border)',
                            }}
                          >
                            <div className="min-w-0 flex-1">
                              <div
                                className="text-[10px] font-bold mb-0.5 flex flex-wrap items-center gap-1.5"
                                style={{ color: 'var(--app-modal-muted)' }}
                              >
                                <span>كارت {toArabicDigits(idx + 1)}</span>
                                <span>·</span>
                                <span>{toArabicDigits(seg.words.length)} كلمات</span>
                                {range && (
                                  <>
                                    <span>·</span>
                                    <span dir="ltr" className="font-mono">
                                      {formatSec(range.startTime)} – {formatSec(range.endTime)}
                                    </span>
                                  </>
                                )}
                              </div>
                              <div className="font-quran text-lg sm:text-xl leading-[1.9] break-words">
                                {isTajweedEnabled && seg.textTajweed ? (
                                  <span
                                    className="tajweed-text"
                                    dangerouslySetInnerHTML={{ __html: seg.textTajweed }}
                                  />
                                ) : (
                                  seg.text
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  stopPreviewAudio();
                                  setSelectedCardIdx(idx);
                                  setActiveTab('audio');
                                }}
                                className="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer hover:opacity-90"
                                style={{
                                  backgroundColor: 'var(--app-modal-surface)',
                                  borderColor: 'var(--app-modal-border)',
                                  color: 'var(--app-modal-text)',
                                }}
                                title="ضبط توقيت صوت هذا الكارت"
                              >
                                <SlidersHorizontal size={12} />
                                <span className="hidden sm:inline">ضبط الصوت</span>
                              </button>

                              {seg.audioUrl && (
                                <button
                                  type="button"
                                  onClick={() => handleTogglePlaySegment(idx)}
                                  className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-95"
                                  style={{
                                    backgroundColor: isPlayingThis
                                      ? 'var(--app-accent-strong)'
                                      : 'var(--app-button)',
                                    color: isPlayingThis ? '#1b1409' : 'var(--app-button-text)',
                                  }}
                                  title={isPlayingThis ? 'إيقاف المعاينة' : 'استماع لهذا الكارت'}
                                >
                                  {isPlayingThis ? (
                                    <Pause size={15} />
                                  ) : (
                                    <Play size={15} className="mr-0.5" />
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : activeTab === 'audio' ? (
                <>
                  {/* TAB 2: AUDIO SPLITTING */}
                  <div className="space-y-3">
                    {/* Card selector pills */}
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                      {previewSegments.map((seg, idx) => {
                        const isSel = selectedCardIdx === idx;
                        return (
                          <button
                            key={seg.id}
                            type="button"
                            onClick={() => {
                              stopPreviewAudio();
                              setSelectedCardIdx(idx);
                            }}
                            className="px-3 py-1.5 rounded-lg border text-xs font-bold shrink-0 cursor-pointer transition-colors"
                            style={{
                              backgroundColor: isSel
                                ? 'var(--app-button)'
                                : 'var(--app-modal-surface)',
                              borderColor: isSel ? 'var(--app-button)' : 'var(--app-modal-border)',
                              color: isSel ? 'var(--app-button-text)' : 'var(--app-modal-text)',
                            }}
                          >
                            كارت {toArabicDigits(idx + 1)}
                          </button>
                        );
                      })}
                    </div>

                    {/* Selected card text reference */}
                    {activeSegment && (
                      <div
                        className="rounded-xl border px-3.5 py-2.5 text-center"
                        style={{
                          backgroundColor: 'var(--app-modal-surface)',
                          borderColor: 'var(--app-modal-border)',
                        }}
                      >
                        <div
                          className="text-[10px] font-bold mb-1"
                          style={{ color: 'var(--app-modal-muted)' }}
                        >
                          نص كارت {toArabicDigits(selectedCardIdx + 1)} (ثابت لا يتأثر بضبط الصوت)
                        </div>
                        <div className="font-quran text-xl sm:text-2xl leading-[1.95]">
                          {isTajweedEnabled && activeSegment.textTajweed ? (
                            <span
                              className="tajweed-text"
                              dangerouslySetInnerHTML={{ __html: activeSegment.textTajweed }}
                            />
                          ) : (
                            activeSegment.text
                          )}
                        </div>
                      </div>
                    )}

                    {/* Real Decoded MP3 Waveform Timeline */}
                    <div
                      className="rounded-xl border p-3 space-y-2.5"
                      style={{
                        backgroundColor: 'var(--app-modal-surface)',
                        borderColor: 'var(--app-modal-border)',
                      }}
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="flex items-center gap-1.5">
                          <Volume2 size={13} style={{ color: 'var(--app-accent-strong)' }} />
                          <span>الموجة الصوتية للآية</span>
                        </span>
                        <span dir="ltr" className="font-mono text-[11px]" style={{ color: 'var(--app-modal-muted)' }}>
                          {formatSec(playheadSec)} / {formatSec(estimatedDuration)}
                        </span>
                      </div>

                      {/* Waveform Scrubber (LTR timeline) */}
                      <div
                        ref={waveformRef}
                        dir="ltr"
                        onClick={handleWaveformClick}
                        className="relative h-20 w-full rounded-lg overflow-hidden cursor-pointer select-none border flex items-center px-1 gap-[2px]"
                        style={{
                          backgroundColor: 'var(--app-modal)',
                          borderColor: 'var(--app-modal-border)',
                        }}
                        title="اضغط على أي نقطة في الموجة الصوتية للاستماع من عندها"
                      >
                        <div
                          className="absolute top-0 bottom-0 pointer-events-none transition-all duration-75"
                          style={{
                            left: `${Math.max(0, Math.min(100, (activeRange.startTime / Math.max(0.1, estimatedDuration)) * 100))}%`,
                            width: `${Math.max(1.5, Math.min(100, ((activeRange.endTime - activeRange.startTime) / Math.max(0.1, estimatedDuration)) * 100))}%`,
                            backgroundColor: 'rgba(212, 175, 55, 0.24)',
                            borderLeft: '2px solid var(--app-accent-strong)',
                            borderRight: '2px solid var(--app-accent-strong)',
                          }}
                        />

                        {draftAudioRanges.map((r, i) => {
                          if (i === 0) return null;
                          const pct = Math.max(
                            0,
                            Math.min(100, (r.startTime / Math.max(0.1, estimatedDuration)) * 100)
                          );
                          return (
                            <div
                              key={`div-${i}`}
                              className="absolute top-0 bottom-0 w-px pointer-events-none"
                              style={{
                                left: `${pct}%`,
                                backgroundColor: 'var(--app-modal-muted)',
                                opacity: 0.45,
                              }}
                            />
                          );
                        })}

                        {(waveformPeaks.length > 0
                          ? waveformPeaks
                          : Array.from({ length: WAVEFORM_BARS }, (_, i) =>
                              isDecodingWaveform ? 0.25 + ((i * 7) % 5) * 0.08 : 0.35
                            )
                        ).map((peak, idx) => {
                          const barTime = ((idx + 0.5) / WAVEFORM_BARS) * estimatedDuration;
                          const insideActive =
                            barTime >= activeRange.startTime && barTime <= activeRange.endTime;
                          return (
                            <div
                              key={idx}
                              className="flex-1 rounded-full transition-colors"
                              style={{
                                height: `${Math.round(Math.max(12, peak * 88))}%`,
                                backgroundColor: insideActive
                                  ? 'var(--app-accent-strong)'
                                  : 'var(--app-modal-muted)',
                                opacity: insideActive ? 0.95 : 0.35,
                              }}
                            />
                          );
                        })}

                        <div
                          className="absolute top-0 bottom-0 w-[2px] pointer-events-none"
                          style={{
                            left: `${Math.max(0, Math.min(100, (playheadSec / Math.max(0.1, estimatedDuration)) * 100))}%`,
                            backgroundColor: 'var(--app-button)',
                            boxShadow: '0 0 6px var(--app-button)',
                          }}
                        />
                      </div>

                      {/* Audition + Live Stamp Action Bar */}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleTogglePlaySegment(selectedCardIdx)}
                          className="py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                          style={{
                            backgroundColor:
                              playingMode === 'segment' && playingSegIdx === selectedCardIdx
                                ? 'var(--app-accent-strong)'
                                : 'var(--app-button)',
                            color:
                              playingMode === 'segment' && playingSegIdx === selectedCardIdx
                                ? '#1b1409'
                                : 'var(--app-button-text)',
                          }}
                        >
                          {playingMode === 'segment' && playingSegIdx === selectedCardIdx ? (
                            <Pause size={14} />
                          ) : (
                            <Play size={14} />
                          )}
                          <span>
                            {playingMode === 'segment' && playingSegIdx === selectedCardIdx
                              ? 'إيقاف المقطع'
                              : `استماع لكارت ${toArabicDigits(selectedCardIdx + 1)}`}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={handleTogglePlayFull}
                          className="py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                          style={{
                            backgroundColor:
                              playingMode === 'full' ? 'var(--app-accent-strong)' : 'var(--app-modal)',
                            borderColor: 'var(--app-modal-border)',
                            color: playingMode === 'full' ? '#1b1409' : 'var(--app-modal-text)',
                          }}
                        >
                          {playingMode === 'full' ? <Pause size={14} /> : <Volume2 size={14} />}
                          <span>{playingMode === 'full' ? 'إيقاف الآية' : 'تشغيل الآية للتثبيت'}</span>
                        </button>
                      </div>

                      {/* Live Millisecond Stamp Buttons */}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateCardAudioRange(selectedCardIdx, 'startTime', playheadSec)
                          }
                          className="py-1.5 px-2.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer hover:opacity-90"
                          style={{
                            backgroundColor: 'var(--app-modal)',
                            borderColor: 'var(--app-modal-border)',
                            color: 'var(--app-modal-text)',
                          }}
                        >
                          <Flag size={12} style={{ color: 'var(--app-accent-strong)' }} />
                          <span>تثبيت البداية هنا ({formatSec(playheadSec)})</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            updateCardAudioRange(selectedCardIdx, 'endTime', playheadSec)
                          }
                          className="py-1.5 px-2.5 rounded-lg border text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer hover:opacity-90"
                          style={{
                            backgroundColor: 'var(--app-modal)',
                            borderColor: 'var(--app-modal-border)',
                            color: 'var(--app-modal-text)',
                          }}
                        >
                          <Flag size={12} style={{ color: 'var(--app-accent-strong)' }} />
                          <span>تثبيت النهاية هنا ({formatSec(playheadSec)})</span>
                        </button>
                      </div>
                    </div>

                    {/* Precision Start & End Sliders + Fine Nudge Buttons */}
                    <div
                      className="rounded-xl border p-3.5 space-y-3.5"
                      style={{
                        backgroundColor: 'var(--app-modal-surface)',
                        borderColor: 'var(--app-modal-border)',
                      }}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span>بداية صوت كارت {toArabicDigits(selectedCardIdx + 1)}</span>
                          <span dir="ltr" className="font-mono" style={{ color: 'var(--app-accent-strong)' }}>
                            {formatSec(activeRange.startTime)}
                          </span>
                        </div>
                        <input
                          type="range"
                          dir="ltr"
                          min={0}
                          max={Math.max(0.2, activeRange.endTime - 0.15)}
                          step={0.05}
                          value={activeRange.startTime}
                          onChange={(e) =>
                            updateCardAudioRange(
                              selectedCardIdx,
                              'startTime',
                              parseFloat(e.target.value)
                            )
                          }
                          className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-[var(--app-button)] bg-black/15"
                        />
                        <div className="flex flex-wrap items-center gap-1.5">
                          {[-0.5, -0.1, 0.1, 0.5].map((delta) => (
                            <button
                              key={`s-${delta}`}
                              type="button"
                              onClick={() =>
                                updateCardAudioRange(
                                  selectedCardIdx,
                                  'startTime',
                                  activeRange.startTime + delta
                                )
                              }
                              className="px-2 py-1 rounded-md border text-[11px] font-bold cursor-pointer hover:opacity-90"
                              style={{
                                backgroundColor: 'var(--app-modal)',
                                borderColor: 'var(--app-modal-border)',
                                color: 'var(--app-modal-text)',
                              }}
                              dir="ltr"
                            >
                              {delta > 0 ? `+${delta}s` : `${delta}s`}
                            </button>
                          ))}
                          {selectedCardIdx > 0 && draftAudioRanges[selectedCardIdx - 1] && (
                            <button
                              type="button"
                              onClick={() =>
                                updateCardAudioRange(
                                  selectedCardIdx,
                                  'startTime',
                                  draftAudioRanges[selectedCardIdx - 1].endTime
                                )
                              }
                              className="mr-auto px-2 py-1 rounded-md border text-[10px] font-bold cursor-pointer hover:opacity-90"
                              style={{
                                backgroundColor: 'var(--app-modal)',
                                borderColor: 'var(--app-modal-border)',
                                color: 'var(--app-accent-strong)',
                              }}
                            >
                              من نهاية السابق
                            </button>
                          )}
                        </div>
                      </div>

                      <div
                        className="space-y-1.5 pt-2.5 border-t"
                        style={{ borderColor: 'var(--app-modal-border)' }}
                      >
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span>نهاية صوت كارت {toArabicDigits(selectedCardIdx + 1)}</span>
                          <span dir="ltr" className="font-mono" style={{ color: 'var(--app-accent-strong)' }}>
                            {formatSec(activeRange.endTime)}
                          </span>
                        </div>
                        <input
                          type="range"
                          dir="ltr"
                          min={Math.min(estimatedDuration, activeRange.startTime + 0.15)}
                          max={estimatedDuration}
                          step={0.05}
                          value={activeRange.endTime}
                          onChange={(e) =>
                            updateCardAudioRange(
                              selectedCardIdx,
                              'endTime',
                              parseFloat(e.target.value)
                            )
                          }
                          className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-[var(--app-button)] bg-black/15"
                        />
                        <div className="flex flex-wrap items-center gap-1.5">
                          {[-0.5, -0.1, 0.1, 0.5].map((delta) => (
                            <button
                              key={`e-${delta}`}
                              type="button"
                              onClick={() =>
                                updateCardAudioRange(
                                  selectedCardIdx,
                                  'endTime',
                                  activeRange.endTime + delta
                                )
                              }
                              className="px-2 py-1 rounded-md border text-[11px] font-bold cursor-pointer hover:opacity-90"
                              style={{
                                backgroundColor: 'var(--app-modal)',
                                borderColor: 'var(--app-modal-border)',
                                color: 'var(--app-modal-text)',
                              }}
                              dir="ltr"
                            >
                              {delta > 0 ? `+${delta}s` : `${delta}s`}
                            </button>
                          ))}
                          {selectedCardIdx < draftAudioRanges.length - 1 ? (
                            <button
                              type="button"
                              onClick={() =>
                                updateCardAudioRange(
                                  selectedCardIdx,
                                  'endTime',
                                  draftAudioRanges[selectedCardIdx + 1].startTime
                                )
                              }
                              className="mr-auto px-2 py-1 rounded-md border text-[10px] font-bold cursor-pointer hover:opacity-90"
                              style={{
                                backgroundColor: 'var(--app-modal)',
                                borderColor: 'var(--app-modal-border)',
                                color: 'var(--app-accent-strong)',
                              }}
                            >
                              مع بداية التالي
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                updateCardAudioRange(selectedCardIdx, 'endTime', estimatedDuration)
                              }
                              className="mr-auto px-2 py-1 rounded-md border text-[10px] font-bold cursor-pointer hover:opacity-90"
                              style={{
                                backgroundColor: 'var(--app-modal)',
                                borderColor: 'var(--app-modal-border)',
                                color: 'var(--app-accent-strong)',
                              }}
                            >
                              حتى آخر الآية
                            </button>
                          )}
                        </div>
                      </div>

                      <div
                        className="pt-2.5 border-t flex flex-wrap items-center justify-between gap-2"
                        style={{ borderColor: 'var(--app-modal-border)' }}
                      >
                        <button
                          type="button"
                          onClick={() => setChainAdjacentAudio((v) => !v)}
                          className="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                          style={{
                            backgroundColor: chainAdjacentAudio
                              ? 'var(--app-button)'
                              : 'var(--app-modal)',
                            borderColor: 'var(--app-modal-border)',
                            color: chainAdjacentAudio
                              ? 'var(--app-button-text)'
                              : 'var(--app-modal-muted)',
                          }}
                        >
                          {chainAdjacentAudio ? <Link2 size={12} /> : <Unlink size={12} />}
                          <span>
                            {chainAdjacentAudio
                              ? 'ربط تلقائي مع الكارت المجاور'
                              : 'ضبط مستقل لكل كارت'}
                          </span>
                        </button>

                        {isAudioCustom && (
                          <button
                            type="button"
                            onClick={handleResetAudioToAuto}
                            className="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer hover:opacity-90"
                            style={{
                              backgroundColor: 'var(--app-modal)',
                              borderColor: 'var(--app-modal-border)',
                              color: 'var(--app-modal-text)',
                            }}
                          >
                            <RotateCcw size={12} />
                            <span>إعادة التوقيت الصوتي فقط</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* TAB 3: MANUAL WORD HIGHLIGHT MARKER SYNC (ضبط حركة العلامة على الكلمات) */}
                  <div className="space-y-3">
                    {/* Top Action Bar: Live Tap-to-Sync + Preview Marker + Slow Speed */}
                    <div
                      className="rounded-xl border p-3 space-y-2.5"
                      style={{
                        backgroundColor: 'var(--app-modal-surface)',
                        borderColor: 'var(--app-modal-border)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-bold flex items-center gap-1.5">
                          <Hand size={14} style={{ color: 'var(--app-accent-strong)' }} />
                          <span>المزامنة الحية بالضغط أثناء التلاوة</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setUseSlowSyncSpeed((v) => !v)}
                          className="px-2 py-1 rounded-lg border text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                          style={{
                            backgroundColor: useSlowSyncSpeed
                              ? 'var(--app-button)'
                              : 'var(--app-modal)',
                            borderColor: 'var(--app-modal-border)',
                            color: useSlowSyncSpeed
                              ? 'var(--app-button-text)'
                              : 'var(--app-modal-muted)',
                          }}
                          title="إبطاء التلاوة إلى 0.75x لتسهيل الضغط الدقيق على الكلمات"
                        >
                          <Gauge size={11} />
                          <span>سرعة هادئة ٠.٧٥×</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (isLiveWordSyncing) {
                              stopPreviewAudio();
                            } else {
                              startLiveWordSync(0);
                            }
                          }}
                          className="py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                          style={{
                            backgroundColor: isLiveWordSyncing
                              ? '#b91c1c'
                              : 'var(--app-button)',
                            color: isLiveWordSyncing ? '#ffffff' : 'var(--app-button-text)',
                          }}
                        >
                          {isLiveWordSyncing ? <Pause size={14} /> : <Hand size={14} />}
                          <span>
                            {isLiveWordSyncing ? 'إيقاف المزامنة' : 'بدء المزامنة من البداية'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={handleToggleWordsPreview}
                          className="py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                          style={{
                            backgroundColor:
                              playingMode === 'words_preview'
                                ? 'var(--app-accent-strong)'
                                : 'var(--app-modal)',
                            borderColor: 'var(--app-modal-border)',
                            color:
                              playingMode === 'words_preview'
                                ? '#1b1409'
                                : 'var(--app-modal-text)',
                          }}
                        >
                          {playingMode === 'words_preview' ? <Pause size={14} /> : <Play size={14} />}
                          <span>
                            {playingMode === 'words_preview'
                              ? 'إيقاف المعاينة'
                              : 'معاينة حركة العلامة'}
                          </span>
                        </button>
                      </div>

                      {/* Big Tactile Thumb Tap Button when Live Sync is Running */}
                      {isLiveWordSyncing && (
                        <div className="space-y-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => stampWordAtCurrentPlayhead()}
                            className="w-full py-3.5 px-4 rounded-xl shadow-md text-sm sm:text-base font-bold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
                            style={{
                              backgroundColor: 'var(--app-accent-strong)',
                              color: '#1b1409',
                            }}
                          >
                            <Hand size={18} />
                            {liveSyncCursor < words.length - 1 ? (
                              <span className="flex items-center gap-2">
                                <span>اضغط عند بداية:</span>
                                <span className="font-quran text-xl sm:text-2xl">
                                  «{words[liveSyncCursor + 1].arabic}»
                                </span>
                              </span>
                            ) : (
                              <span>اضغط عند انتهاء آخر كلمة للإنهاء</span>
                            )}
                          </button>
                          <div
                            className="text-[10px] text-center flex items-center justify-center gap-3"
                            style={{ color: 'var(--app-modal-muted)' }}
                          >
                            <span>
                              الكلمة الحالية: {toArabicDigits(liveSyncCursor + 1)} /{' '}
                              {toArabicDigits(words.length)}
                            </span>
                            <span dir="ltr" className="font-mono">
                              {formatSecPrecise(playheadSec)}
                            </span>
                            {liveSyncCount > 0 && (
                              <span>تم ضبط {toArabicDigits(liveSyncCount)}</span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Interactive Words Preview & Selection Canvas */}
                    <div
                      className="rounded-xl border p-3.5 max-h-48 overflow-y-auto overscroll-contain"
                      style={{
                        backgroundColor: 'var(--app-modal-surface)',
                        borderColor: 'var(--app-modal-border)',
                      }}
                    >
                      <div
                        className="text-[10px] font-bold mb-2 flex items-center justify-between"
                        style={{ color: 'var(--app-modal-muted)' }}
                      >
                        <span>
                          {isLiveWordSyncing
                            ? 'أو اضغط مباشرة على أي كلمة لحظة نطق القارئ لها:'
                            : 'اضغط على أي كلمة لتعديل توقيتها بدقة أو بدء المزامنة من عندها:'}
                        </span>
                        <span dir="ltr" className="font-mono">
                          {formatSec(playheadSec)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-y-2 gap-x-1 leading-relaxed">
                        {words.map((word, idx) => {
                          const isLiveActive = isLiveWordSyncing && idx === liveSyncCursor;
                          const isLiveNext = isLiveWordSyncing && idx === liveSyncCursor + 1;
                          const isLiveDone = isLiveWordSyncing && idx < liveSyncCursor;
                          const isPreviewActive =
                            playingMode === 'words_preview' && idx === previewHighlightWordIdx;
                          const isSelected = !isLiveWordSyncing && idx === selectedWordIdx;

                          return (
                            <button
                              key={`wsync-${word.id}-${idx}`}
                              ref={(el) => {
                                wordPreviewBtnRefs.current[idx] = el;
                              }}
                              type="button"
                              onClick={() => {
                                if (isLiveWordSyncing) {
                                  stampWordAtCurrentPlayhead(idx);
                                } else {
                                  setSelectedWordIdx(idx);
                                }
                              }}
                              className="px-1.5 py-0.5 rounded-lg font-quran text-[1.4rem] sm:text-[1.6rem] leading-[1.85] cursor-pointer transition-all"
                              style={
                                isLiveActive || isPreviewActive
                                  ? {
                                      backgroundColor: 'rgba(212, 175, 55, 0.34)',
                                      boxShadow: 'inset 0 0 0 1.5px var(--app-accent-strong)',
                                      transform: 'scale(1.04)',
                                    }
                                  : isLiveNext
                                    ? {
                                        backgroundColor: 'rgba(212, 175, 55, 0.14)',
                                        boxShadow: 'inset 0 -2px 0 var(--app-accent-strong)',
                                      }
                                    : isLiveDone
                                      ? {
                                          opacity: 0.6,
                                        }
                                      : isSelected
                                        ? {
                                            backgroundColor: 'var(--app-button)',
                                            color: 'var(--app-button-text)',
                                          }
                                        : undefined
                              }
                            >
                              {isTajweedEnabled && word.arabicTajweed && !isSelected ? (
                                <span
                                  className="tajweed-text"
                                  dangerouslySetInnerHTML={{ __html: word.arabicTajweed }}
                                />
                              ) : (
                                <span>{word.arabic}</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Global Offset Shift (Quick 1-Tap Fix when entire Ayah is slightly early/late) */}
                    <div
                      className="rounded-xl border p-3 space-y-2"
                      style={{
                        backgroundColor: 'var(--app-modal-surface)',
                        borderColor: 'var(--app-modal-border)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                        <span>إزاحة العلامة لكل الكلمات معاً (تقديم / تأخير)</span>
                        {isWordsCustom && (
                          <button
                            type="button"
                            onClick={handleResetWordsToAuto}
                            className="inline-flex items-center gap-1 text-[10px] hover:underline cursor-pointer"
                            style={{ color: 'var(--app-accent-strong)' }}
                          >
                            <RotateCcw size={11} />
                            <span>إعادة التلقائي</span>
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-6 gap-1.5" dir="ltr">
                        {[-0.5, -0.2, -0.1, 0.1, 0.2, 0.5].map((delta) => (
                          <button
                            key={`shift-${delta}`}
                            type="button"
                            onClick={() => shiftAllWordTimings(delta)}
                            className="py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer hover:opacity-90 active:scale-95 transition-transform"
                            style={{
                              backgroundColor: 'var(--app-modal)',
                              borderColor: 'var(--app-modal-border)',
                              color: 'var(--app-modal-text)',
                            }}
                          >
                            {delta > 0 ? `+${delta}s` : `${delta}s`}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Single Selected Word Fine-Tuning Panel */}
                    {selectedWord && (
                      <div
                        className="rounded-xl border p-3 space-y-2.5"
                        style={{
                          backgroundColor: 'var(--app-modal-surface)',
                          borderColor: 'var(--app-modal-border)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2">
                            <span
                              className="text-[11px] font-bold"
                              style={{ color: 'var(--app-modal-muted)' }}
                            >
                              كلمة {toArabicDigits(selectedWordIdx + 1)}:
                            </span>
                            <span className="font-quran text-xl font-bold">
                              {selectedWord.arabic}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handlePlaySingleWord(selectedWordIdx)}
                              className="px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                              style={{
                                backgroundColor: 'var(--app-modal)',
                                borderColor: 'var(--app-modal-border)',
                                color: 'var(--app-modal-text)',
                              }}
                            >
                              <Play size={11} />
                              <span>استماع</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => startLiveWordSync(selectedWordIdx)}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                              style={{
                                backgroundColor: 'var(--app-button)',
                                color: 'var(--app-button-text)',
                              }}
                            >
                              <Hand size={11} />
                              <span>مزامنة من هنا</span>
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {/* Word Start Fine-Tune */}
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-bold">
                              <span>بداية الكلمة</span>
                              <span
                                dir="ltr"
                                className="font-mono"
                                style={{ color: 'var(--app-accent-strong)' }}
                              >
                                {formatSecPrecise(selectedWordRange.startTime)}
                              </span>
                            </div>
                            <div className="grid grid-cols-4 gap-1" dir="ltr">
                              {[-0.2, -0.05, 0.05, 0.2].map((d) => (
                                <button
                                  key={`ws-${d}`}
                                  type="button"
                                  onClick={() =>
                                    updateSingleWordTiming(
                                      selectedWordIdx,
                                      'startTime',
                                      selectedWordRange.startTime + d
                                    )
                                  }
                                  className="py-1 rounded-md border text-[10px] font-bold cursor-pointer hover:opacity-90"
                                  style={{
                                    backgroundColor: 'var(--app-modal)',
                                    borderColor: 'var(--app-modal-border)',
                                    color: 'var(--app-modal-text)',
                                  }}
                                >
                                  {d > 0 ? `+${d}` : `${d}`}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Word End Fine-Tune */}
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-bold">
                              <span>نهاية الكلمة</span>
                              <span
                                dir="ltr"
                                className="font-mono"
                                style={{ color: 'var(--app-accent-strong)' }}
                              >
                                {formatSecPrecise(selectedWordRange.endTime)}
                              </span>
                            </div>
                            <div className="grid grid-cols-4 gap-1" dir="ltr">
                              {[-0.2, -0.05, 0.05, 0.2].map((d) => (
                                <button
                                  key={`we-${d}`}
                                  type="button"
                                  onClick={() =>
                                    updateSingleWordTiming(
                                      selectedWordIdx,
                                      'endTime',
                                      selectedWordRange.endTime + d
                                    )
                                  }
                                  className="py-1 rounded-md border text-[10px] font-bold cursor-pointer hover:opacity-90"
                                  style={{
                                    backgroundColor: 'var(--app-modal)',
                                    borderColor: 'var(--app-modal-border)',
                                    color: 'var(--app-modal-text)',
                                  }}
                                >
                                  {d > 0 ? `+${d}` : `${d}`}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Footer */}
            <div
              className="px-4 py-3 border-t flex flex-wrap items-center gap-2 shrink-0"
              style={{ borderColor: 'var(--app-modal-border)' }}
            >
              <button
                type="button"
                onClick={handleSaveAll}
                className="flex-1 min-h-[42px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--app-button)',
                  color: 'var(--app-button-text)',
                }}
              >
                <Check size={16} />
                <span>حفظ التعديلات</span>
              </button>

              {hasAnyExistingCustom && (
                <button
                  type="button"
                  onClick={handleResetAll}
                  className="min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--app-modal-surface)',
                    borderColor: 'var(--app-modal-border)',
                    color: 'var(--app-modal-text)',
                  }}
                  title="إلغاء جميع التعديلات والعودة للضبط التلقائي"
                >
                  <RotateCcw size={14} />
                  <span>استعادة الكل</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer hover:opacity-90"
                style={{
                  borderColor: 'var(--app-modal-border)',
                  color: 'var(--app-modal-muted)',
                }}
              >
                إلغاء
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
