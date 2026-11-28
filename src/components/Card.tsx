import React, { useEffect, useMemo, useRef, useState } from 'react';
import { GitCompareArrows, StickyNote } from 'lucide-react';
import { Word } from '../services/quranApi';
import { AyahOrnamentStyle, ThemeId } from '../types/quran';
import { toArabicDigits } from '../utils/arabicNormalize';
import { AyahEndOrnament } from './ArabesqueOrnament';

export interface CardProps {
  text: string;
  textTajweed?: string;
  isTajweedEnabled?: boolean;
  isBlurred: boolean;
  blurLevel?: number;
  isPeeking?: boolean;
  onClick?: () => void;
  className?: string;
  surahName?: string;
  ayahNumber?: number;
  pageNumber?: number;
  segmentPositionLabel?: string;
  isLastOfSegment?: boolean;
  isLastOfAyah?: boolean;
  ornamentStyle?: AyahOrnamentStyle;
  hideFrame?: boolean;
  mode?: 'segment' | 'word' | 'verse' | 'tahfeez' | 'page';
  theme?: ThemeId;
  fontSizeScale?: number;
  segmentText?: string;
  segmentTextTajweed?: string;
  segmentWords?: Word[];
  isFlipped?: boolean;
  activeWordIndex?: number;
  onWordTap?: (word: Word, index: number) => void;
  onMetaClick?: () => void;
  audioProgress?: number;
  repeatIndicator?: string;
  srsBadge?: {
    label: string;
    stage: number;
    maxStage: number;
    tone?: 'green' | 'red' | 'neutral';
    nextIntervalLabel?: string;
    isMastered?: boolean;
  };
  onMarkHardQuick?: () => void;
  mutashabihatCount?: number;
  onOpenMutashabihat?: () => void;
  hasPersonalNote?: boolean;
  isStackPreview?: boolean;
}

const TAJWEED_RULES_MAP: Record<string, { label: string; lightColor: string; darkColor: string }> = {
  ghunnah: { label: 'غنة', lightColor: '#2e7d32', darkColor: '#4ade80' },
  ikhafa: { label: 'إخفاء', lightColor: '#ef6c00', darkColor: '#fdba74' },
  ikhafa_shafawi: { label: 'إخفاء شفوي', lightColor: '#e65100', darkColor: '#fb923c' },
  idgham_ghunnah: { label: 'إدغام بغنة', lightColor: '#1b5e20', darkColor: '#34d399' },
  idgham_wo_ghunnah: { label: 'إدغام بلا غنة', lightColor: '#546e7a', darkColor: '#94a3b8' },
  idgham_shafawi: { label: 'إدغام شفوي', lightColor: '#2e7d32', darkColor: '#4ade80' },
  idgham_mutajanisayn: { label: 'إدغام متجانسين', lightColor: '#546e7a', darkColor: '#94a3b8' },
  idgham_mutaqaribayn: { label: 'إدغام متقاربين', lightColor: '#546e7a', darkColor: '#94a3b8' },
  iqlab: { label: 'إقلاب', lightColor: '#00838f', darkColor: '#22d3ee' },
  qalqalah: { label: 'قلقلة', lightColor: '#1565c0', darkColor: '#60a5fa' },
  madda_obligatory: { label: 'مد واجب', lightColor: '#b71c1c', darkColor: '#f87171' },
  madda_necessary: { label: 'مد لازم', lightColor: '#880e4f', darkColor: '#fb7185' },
  madda_permissible: { label: 'مد جائز', lightColor: '#d81b60', darkColor: '#f472b6' },
  madda_normal: { label: 'مد طبيعي', lightColor: '#9c27b0', darkColor: '#e091f5' },
  laam_shamsiyah: { label: 'لام شمسية', lightColor: '#757575', darkColor: '#9ca3af' },
  ham_wasl: { label: 'همزة وصل', lightColor: '#757575', darkColor: '#9ca3af' },
  slnt: { label: 'حرف صامت', lightColor: '#757575', darkColor: '#9ca3af' },
};

/**
 * Safely strips Quranic pause marks in word mode WITHOUT ever removing regular Arabic letters (e.g. ج in والنجم).
 */
const stripPauseMarksSafely = (raw: string): string => {
  if (!raw) return '';
  return raw
    .replace(/[ۖۗۘۙۚۛۜ۠ۡۢ]/g, '')
    .replace(/\s+(صلى|قلى|مـ|لا|ط|قف|ج)$/g, '')
    .trim();
};

/**
 * Counts base Arabic letters (ignoring tashkeel diacritics & HTML tags)
 * so richly vowelized Quranic words never falsely trigger text shrinking.
 */
const countBaseChars = (raw: string): number => {
  if (!raw) return 0;
  const plain = raw
    .replace(/<[^>]*>/g, '')
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0610-\u061A\u0640]/g, '')
    .trim();
  return plain.length;
};

/**
 * Extracts unique Tajweed rule descriptors present in a Tajweed HTML string.
 */
const extractTajweedRules = (tajweedHtml?: string, isMidnight?: boolean) => {
  if (!tajweedHtml) return [];
  const matches = tajweedHtml.match(/class=["']?([a-z_]+)["']?/gi);
  if (!matches) return [];

  const seen = new Set<string>();
  const rules: { key: string; label: string; color: string }[] = [];

  for (const m of matches) {
    const classMatch = m.match(/class=["']?([a-z_]+)["']?/i);
    const key = classMatch?.[1];
    if (!key || seen.has(key)) continue;
    const meta = TAJWEED_RULES_MAP[key];
    if (meta) {
      seen.add(key);
      rules.push({
        key,
        label: meta.label,
        color: isMidnight ? meta.darkColor : meta.lightColor,
      });
    }
  }
  return rules;
};

const countWords = (raw: string): number => {
  if (!raw) return 0;
  const plain = stripPauseMarksSafely(raw.replace(/<[^>]*>/g, '')).trim();
  if (!plain) return 0;
  return plain.split(/\s+/).filter(Boolean).length;
};

/**
 * Unified middle font size for word mode (consistent across single-word and multi-word cards,
 * stepping down only for unusually long multi-word chunks so text never overflows the frame).
 */
const getWordFontSize = (rawText: string, fontSizeScale: number): string => {
  const cleanText = stripPauseMarksSafely(rawText);
  const baseLen = countBaseChars(cleanText);
  const clampedScale = Math.min(1.25, Math.max(0.8, fontSizeScale));

  let baseClamp: string;
  if (baseLen <= 34) {
    baseClamp = 'clamp(2.65rem, 8.6vw, 4.65rem)';
  } else if (baseLen <= 54) {
    baseClamp = 'clamp(2.05rem, 6.2vw, 3.35rem)';
  } else {
    baseClamp = 'clamp(1.65rem, 4.8vw, 2.55rem)';
  }

  return clampedScale === 1 ? baseClamp : `calc(${baseClamp} * ${clampedScale.toFixed(2)})`;
};

const getSegmentFontSize = (rawText: string, fontSizeScale: number): string => {
  const baseLen = countBaseChars(rawText);
  const clampedScale = Math.min(1.35, Math.max(0.8, fontSizeScale));

  // Unified segment font size so top and bottom cards share the exact same crisp size;
  // only steps down gently for exceptionally long multi-line segments to avoid clipping.
  let baseClamp: string;
  if (baseLen <= 85) {
    baseClamp = 'clamp(1.75rem, 4.9vw, 2.55rem)';
  } else if (baseLen <= 135) {
    baseClamp = 'clamp(1.48rem, 4.1vw, 2.15rem)';
  } else {
    baseClamp = 'clamp(1.28rem, 3.4vw, 1.8rem)';
  }

  return clampedScale === 1 ? baseClamp : `calc(${baseClamp} * ${clampedScale.toFixed(2)})`;
};

const getVerseFontSize = (_rawText: string, fontSizeScale: number): string => {
  const clampedScale = Math.min(1.35, Math.max(0.8, fontSizeScale));

  // Consistent, comfortable Mushaf font size across ALL Ayahs (including long Ayahs like Al-Baqarah 282)
  // so long Ayahs stay crisp and readable while scrolling smoothly inside the framed viewport.
  const baseClamp = 'clamp(1.78rem, 5.0vw, 2.55rem)';

  return clampedScale === 1 ? baseClamp : `calc(${baseClamp} * ${clampedScale.toFixed(2)})`;
};

const Card: React.FC<CardProps> = ({
  text,
  textTajweed,
  isTajweedEnabled = false,
  isBlurred,
  blurLevel = 5,
  isPeeking = false,
  onClick,
  className = '',
  surahName,
  ayahNumber,
  pageNumber,
  segmentPositionLabel,
  isLastOfSegment = false,
  isLastOfAyah,
  ornamentStyle = 'madinah',
  hideFrame = false,
  mode = 'word',
  theme = 'olive',
  fontSizeScale = 1,
  segmentText,
  segmentTextTajweed,
  segmentWords,
  isFlipped = false,
  activeWordIndex = -1,
  onWordTap,
  onMetaClick,
  audioProgress = 0,
  repeatIndicator,
  srsBadge,
  onMarkHardQuick,
  mutashabihatCount = 0,
  onOpenMutashabihat,
  hasPersonalNote = false,
  isStackPreview = false,
}) => {
  const isWordMode = mode === 'word';
  const isVerseMode = mode === 'verse';
  const isMidnight = theme === 'midnight';
  const effectivelyBlurred = isBlurred && !isPeeking && blurLevel > 0;
  const showEndOfAyahOrnament = (isLastOfAyah ?? isLastOfSegment) && !hideFrame;
  const showSubtleOrnament = !showEndOfAyahOrnament && !hideFrame;

  const verseScrollRef = useRef<HTMLDivElement | null>(null);
  const wordSpanRefs = useRef<Map<number, HTMLSpanElement>>(new Map());
  const userScrollPauseUntilRef = useRef<number>(0);
  const [isVerseScrollable, setIsVerseScrollable] = useState(false);

  // Detect whether the full-Ayah viewport overflows vertically & reset scroll to top on Ayah change
  useEffect(() => {
    if (!isVerseMode) {
      setIsVerseScrollable(false);
      return;
    }
    const el = verseScrollRef.current;
    if (!el) return;
    el.scrollTop = 0;
    userScrollPauseUntilRef.current = 0;

    const measureOverflow = () => {
      const node = verseScrollRef.current;
      if (!node) return;
      setIsVerseScrollable(node.scrollHeight > node.clientHeight + 6);
    };

    measureOverflow();
    const rafId = window.requestAnimationFrame(measureOverflow);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measureOverflow) : null;
    resizeObserver?.observe(el);
    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
    };
  }, [isVerseMode, text, ayahNumber, fontSizeScale, showEndOfAyahOrnament]);

  // Smooth automatic vertical scrolling during recitation in Full-Ayah mode
  useEffect(() => {
    if (!isVerseMode) return;
    const el = verseScrollRef.current;
    if (!el || el.scrollHeight <= el.clientHeight + 6) return;
    if (Date.now() < userScrollPauseUntilRef.current) return;

    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll <= 0) return;

    if (activeWordIndex >= 0) {
      const wordEl = wordSpanRefs.current.get(activeWordIndex);
      if (wordEl) {
        const containerRect = el.getBoundingClientRect();
        const wordRect = wordEl.getBoundingClientRect();
        const wordCenterInScroll =
          wordRect.top - containerRect.top + el.scrollTop + wordRect.height / 2;
        const desiredTop = Math.max(
          0,
          Math.min(maxScroll, wordCenterInScroll - el.clientHeight * 0.38)
        );
        if (Math.abs(desiredTop - el.scrollTop) > 14) {
          el.scrollTo({ top: desiredTop, behavior: 'smooth' });
        }
        return;
      }
    }

    // Gentle fallback if recitation is playing without word-level timestamps
    if (audioProgress > 0) {
      const normalized = Math.max(0, Math.min(1, (audioProgress - 0.08) / 0.84));
      const desiredTop = normalized * maxScroll;
      if (Math.abs(desiredTop - el.scrollTop) > 18) {
        el.scrollTo({ top: desiredTop, behavior: 'smooth' });
      }
    }
  }, [isVerseMode, activeWordIndex, audioProgress]);

  const markManualVerseScroll = () => {
    userScrollPauseUntilRef.current = Date.now() + 2600;
  };

  const displayText = useMemo(() => {
    const raw = isTajweedEnabled && textTajweed ? textTajweed : text;
    if (isWordMode) {
      return stripPauseMarksSafely(raw);
    }
    return raw;
  }, [text, textTajweed, isTajweedEnabled, isWordMode]);

  const frontTajweedRules = useMemo(() => {
    if (!isTajweedEnabled || effectivelyBlurred) return [];
    return extractTajweedRules(textTajweed, isMidnight).slice(0, 5);
  }, [isTajweedEnabled, effectivelyBlurred, textTajweed, isMidnight]);

  const backTajweedRules = useMemo(() => {
    if (!isTajweedEnabled || !isFlipped) return [];
    return extractTajweedRules(segmentTextTajweed, isMidnight).slice(0, 6);
  }, [isTajweedEnabled, isFlipped, segmentTextTajweed, isMidnight]);

  const isMultiWordCard = useMemo(
    () => isWordMode && countWords(text) > 1,
    [isWordMode, text]
  );

  const frontFontSize = useMemo(
    () =>
      isWordMode
        ? getWordFontSize(text, fontSizeScale)
        : mode === 'verse'
          ? getVerseFontSize(text, fontSizeScale)
          : getSegmentFontSize(text, fontSizeScale),
    [isWordMode, mode, text, fontSizeScale]
  );

  const backFontSize = useMemo(
    () => getSegmentFontSize(segmentText || text, fontSizeScale),
    [segmentText, text, fontSizeScale]
  );

  const badgeTone: 'green' | 'red' | 'neutral' | null = srsBadge
    ? srsBadge.tone ?? (srsBadge.isMastered ? 'green' : 'neutral')
    : null;

  const frameBorderClass = srsBadge ? 'border-[2px]' : 'border';

  const frameBorderColor = srsBadge
    ? badgeTone === 'red'
      ? isMidnight
        ? '#ef4444'
        : '#dc2626'
      : badgeTone === 'green'
        ? isMidnight
          ? '#22c55e'
          : '#16a34a'
        : isMidnight
          ? 'rgba(232, 196, 94, 0.58)'
          : 'rgba(166, 124, 24, 0.55)'
    : showEndOfAyahOrnament
      ? theme === 'turquoise'
        ? 'rgba(8, 91, 97, 0.44)'
        : theme === 'lapis'
          ? 'rgba(22, 53, 112, 0.44)'
          : theme === 'burgundy'
            ? 'rgba(100, 29, 53, 0.44)'
            : isMidnight
              ? 'rgba(232, 193, 86, 0.44)'
              : 'rgba(166, 124, 24, 0.42)'
      : isMidnight
        ? 'rgba(232, 193, 86, 0.16)'
        : 'rgba(138, 106, 36, 0.18)';

  const blurStyle: React.CSSProperties = effectivelyBlurred
    ? blurLevel >= 10
      ? { opacity: 0, userSelect: 'none' }
      : { filter: `blur(${blurLevel * 1.5}px)`, userSelect: 'none' }
    : {};

  const renderInteractiveWords = (words: Word[], allowTap: boolean) => (
    <span className="inline">
      {words.map((w, idx) => {
        const isCurrentWord = activeWordIndex === idx;
        const rawHtml = isTajweedEnabled && w.arabicTajweed ? w.arabicTajweed : w.arabic;
        return (
          <React.Fragment key={`${w.id}-${idx}`}>
            <span
              ref={
                isVerseMode
                  ? (node) => {
                      if (node) {
                        wordSpanRefs.current.set(idx, node);
                      } else {
                        wordSpanRefs.current.delete(idx);
                      }
                    }
                  : undefined
              }
              onClick={
                allowTap && onWordTap
                  ? (e) => {
                      e.stopPropagation();
                      onWordTap(w, idx);
                    }
                  : undefined
              }
              className={`audio-word-token ${isCurrentWord ? 'audio-word-active' : ''} ${
                allowTap && onWordTap ? 'cursor-pointer hover:bg-black/5' : ''
              }`}
              dangerouslySetInnerHTML={{ __html: rawHtml }}
            />
            {idx < words.length - 1 ? ' ' : ''}
          </React.Fragment>
        );
      })}
    </span>
  );

  const renderFaceFooter = (interactiveMeta: boolean) => (
    <>
      {surahName && ayahNumber !== undefined && (
        <button
          type="button"
          disabled={!interactiveMeta || !onMetaClick}
          onClick={(e) => {
            if (!interactiveMeta || !onMetaClick) return;
            e.stopPropagation();
            onMetaClick();
          }}
          className={`absolute ${
            showEndOfAyahOrnament
              ? 'bottom-3.5 right-5 sm:right-6'
              : showSubtleOrnament
                ? 'bottom-2.5 right-4 sm:right-5'
                : 'bottom-1.5 right-2.5'
          } text-[11px] sm:text-xs font-amiri leading-none z-20 inline-flex items-center gap-1.5 ${
            interactiveMeta && onMetaClick ? 'cursor-pointer hover:underline' : 'pointer-events-none'
          }`}
          style={{ color: 'var(--app-card-muted)' }}
          title={interactiveMeta && onMetaClick ? 'عرض الآية والتفسير والملاحظات' : undefined}
        >
          <span>
            {surahName} - آية {toArabicDigits(ayahNumber)}
            {segmentPositionLabel ? ` · ${segmentPositionLabel}` : ''}
          </span>
          {hasPersonalNote && (
            <StickyNote
              size={11}
              style={{ color: 'var(--app-accent-strong)' }}
              aria-label="توجد ملاحظة شخصية"
            />
          )}
        </button>
      )}

      {pageNumber !== undefined && (
        <div
          className={`absolute ${
            showEndOfAyahOrnament
              ? 'bottom-3.5 left-5 sm:left-6'
              : showSubtleOrnament
                ? 'bottom-2.5 left-4 sm:left-5'
                : 'bottom-1.5 left-2.5'
          } text-[11px] sm:text-xs font-amiri leading-none pointer-events-none z-20 flex items-center gap-2`}
          style={{ color: 'var(--app-card-muted)' }}
        >
          {repeatIndicator && (
            <span
              className="font-sans text-[10px] font-bold"
              style={{ color: 'var(--app-accent-strong)' }}
            >
              {repeatIndicator}
            </span>
          )}
          <span>صفحة {toArabicDigits(pageNumber)}</span>
        </div>
      )}
    </>
  );

  const hasTopRightMutashabih = Boolean(
    !isBlurred && mutashabihatCount && onOpenMutashabihat && !srsBadge
  );
  const hasTopLeftAction = Boolean(!isBlurred && onMarkHardQuick);

  const renderTajweedStrip = (rules: { key: string; label: string; color: string }[]) => {
    if (rules.length === 0) return null;
    const topPos = showEndOfAyahOrnament
      ? 'top-3.5'
      : showSubtleOrnament
        ? 'top-2.5'
        : 'top-1.5';
    const leftClearance = hasTopLeftAction
      ? onMarkHardQuick
        ? showEndOfAyahOrnament
          ? 'left-[5rem] sm:left-[5.4rem]'
          : 'left-[4.5rem]'
        : showEndOfAyahOrnament
          ? 'left-[3.3rem] sm:left-[3.6rem]'
          : showSubtleOrnament
            ? 'left-[2.9rem]'
            : 'left-[2.4rem]'
      : showEndOfAyahOrnament
        ? 'left-8'
        : showSubtleOrnament
          ? 'left-6'
          : 'left-2.5';
    const rightClearance = hasTopRightMutashabih
      ? showEndOfAyahOrnament
        ? 'right-[5.1rem] sm:right-[5.6rem]'
        : showSubtleOrnament
          ? 'right-[4.5rem] sm:right-[5rem]'
          : 'right-[4.1rem]'
      : showEndOfAyahOrnament
        ? 'right-8'
        : showSubtleOrnament
          ? 'right-6'
          : 'right-2.5';

    return (
      <div
        className={`absolute ${topPos} ${leftClearance} ${rightClearance} flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 pointer-events-none z-20`}
        dir="rtl"
      >
        {rules.map((r, i) => (
          <React.Fragment key={r.key}>
            <span
              className="text-[9px] sm:text-[10px] font-bold font-sans leading-tight whitespace-nowrap"
              style={{ color: r.color }}
            >
              {r.label}
            </span>
            {i < rules.length - 1 && (
              <span className="text-[8px] opacity-35" style={{ color: 'var(--app-card-muted)' }}>
                ·
              </span>
            )}
          </React.Fragment>
        ))}
      </div>
    );
  };


  const renderSrsHeader = () => {
    if (!srsBadge) return null;
    const squareFillColor =
      badgeTone === 'red'
        ? isMidnight
          ? '#ef4444'
          : '#dc2626'
        : badgeTone === 'green'
          ? isMidnight
            ? '#22c55e'
            : '#16a34a'
          : isMidnight
            ? '#e8c45e'
            : '#8b621c';
    const labelColor =
      badgeTone === 'red'
        ? isMidnight
          ? '#f87171'
          : '#dc2626'
        : badgeTone === 'green'
          ? isMidnight
            ? '#34d399'
            : '#15803d'
          : isMidnight
            ? '#e8c45e'
            : '#8b621c';

    return (
      <div
        className={`absolute ${
          showEndOfAyahOrnament
            ? 'top-3.5 right-5 left-12'
            : showSubtleOrnament
              ? 'top-2.5 right-4 left-10'
              : 'top-1.5 right-2.5 left-10'
        } flex items-center justify-between gap-2 pointer-events-none z-20`}
        dir="rtl"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="text-[11px] font-sans font-bold truncate"
            style={{ color: labelColor }}
          >
            {srsBadge.label}
          </span>
          <span className="inline-flex items-center gap-1 shrink-0" aria-hidden="true">
            {Array.from({ length: srsBadge.maxStage }).map((_, idx) => {
              const filled = idx < srsBadge.stage;
              return (
                <span
                  key={idx}
                  className="w-2 h-2 rounded-[2px] block transition-colors duration-200"
                  style={{
                    backgroundColor: filled ? squareFillColor : 'rgba(148,163,184,0.32)',
                  }}
                />
              );
            })}
          </span>
        </div>
        {srsBadge.nextIntervalLabel && (
          <span
            className="text-[10px] font-sans shrink-0 opacity-80"
            style={{ color: 'var(--app-card-muted)' }}
          >
            {srsBadge.nextIntervalLabel}
          </span>
        )}
      </div>
    );
  };

  const renderTopLeftAction = () => {
    if (isBlurred) return null;
    if (onMarkHardQuick) {
      return (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onMarkHardQuick();
          }}
          className={`absolute ${
            showEndOfAyahOrnament
              ? 'top-3.5 left-6 sm:left-7'
              : showSubtleOrnament
                ? 'top-2.5 left-5'
                : 'top-1.5 left-2'
          } z-30 px-2 py-0.5 text-[10px] font-sans font-bold border transition-opacity opacity-80 hover:opacity-100 cursor-pointer`}
          style={{
            borderColor: isMidnight ? '#f59e0b' : '#b45309',
            color: isMidnight ? '#fbbf24' : '#b45309',
            backgroundColor: 'var(--app-card)',
          }}
          title="تقييم كمقطع صعب لإعادته قريباً"
        >
          بصعوبة
        </button>
      );
    }
    return null;
  };

  const renderTopRightMutashabih = () => {
    if (!hasTopRightMutashabih || !onOpenMutashabihat) return null;
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onOpenMutashabihat();
        }}
        className={`absolute ${
          showEndOfAyahOrnament
            ? 'top-3.5 right-5 sm:right-6'
            : showSubtleOrnament
              ? 'top-2.5 right-4 sm:right-5'
              : 'top-1.5 right-2.5'
        } z-30 inline-flex items-center gap-0.5 px-1 py-0.5 text-[9px] sm:text-[9.5px] font-sans font-bold leading-none transition-opacity opacity-75 hover:opacity-100 cursor-pointer whitespace-nowrap`}
        style={{
          color: 'var(--app-accent-strong)',
        }}
        title="تنبيه متشابهات لفظية — اضغط للمقارنة"
        aria-label="المتشابهات اللفظية"
      >
        <GitCompareArrows size={10} />
        <span>متشابهة</span>
      </button>
    );
  };

  // Word mode with 3D flip to reveal full segment on back face
  if (isWordMode && segmentText) {
    return (
      <div
        onClick={onClick}
        className={`relative w-full h-full perspective-1000 select-none touch-none ${className}`}
        style={{ borderRadius: 0 }}
      >
        <div
          className="relative w-full h-full preserve-3d transition-transform duration-500 ease-out"
          style={{ transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)' }}
        >
          {/* Front Face (Single Word) */}
          <div
            className={`parchment-card absolute inset-0 backface-hidden rounded-none flex items-center justify-center overflow-hidden ${
              showEndOfAyahOrnament ? 'px-3.5 sm:px-4' : 'px-3 sm:px-3.5'
            } ${frameBorderClass}`}
            style={{
              borderRadius: 0,
              backgroundColor: 'var(--app-card)',
              backgroundImage: 'var(--app-card-sheen)',
              color: 'var(--app-card-text)',
              borderColor: frameBorderColor,
              boxShadow: isStackPreview ? 'none' : 'var(--app-card-shadow)',
            }}
          >
            {(showEndOfAyahOrnament || showSubtleOrnament) && (
              <AyahEndOrnament
                styleId={ornamentStyle}
                theme={theme}
                variant={showEndOfAyahOrnament ? 'ayah_end' : 'subtle'}
                ayahNumberLabel={ayahNumber !== undefined ? toArabicDigits(ayahNumber) : undefined}
                showBottomRosette={!isBlurred}
                showTopCrest={!srsBadge && frontTajweedRules.length === 0}
              />
            )}
            {srsBadge ? renderSrsHeader() : renderTajweedStrip(frontTajweedRules)}
            {renderTopLeftAction()}
            {renderTopRightMutashabih()}

            <div
              className={`relative z-20 w-full h-full flex flex-col items-center touch-none ${
                isMultiWordCard && !isBlurred
                  ? showEndOfAyahOrnament
                    ? 'py-9 overflow-y-auto no-scrollbar'
                    : 'py-7 overflow-y-auto no-scrollbar'
                  : isMultiWordCard
                    ? showEndOfAyahOrnament
                      ? 'py-9 overflow-hidden'
                      : 'py-7 overflow-hidden'
                    : showEndOfAyahOrnament
                      ? 'py-8 justify-center overflow-hidden'
                      : 'py-5 justify-center overflow-hidden'
              }`}
            >
              <span
                dir="rtl"
                className={`font-quran text-center transition-opacity duration-150 ease-out max-w-full my-auto ${
                  isMultiWordCard
                    ? 'w-full whitespace-normal break-words leading-[1.82]'
                    : 'whitespace-nowrap leading-[1.55]'
                }`}
                style={{
                  fontSize: frontFontSize,
                  ...blurStyle,
                }}
                dangerouslySetInnerHTML={{ __html: displayText }}
              />
            </div>

            {isBlurred && blurLevel > 0 && !isPeeking && (
              <div
                className={`absolute ${
                  showEndOfAyahOrnament ? 'bottom-3.5' : 'bottom-3'
                } left-1/2 -translate-x-1/2 text-xs font-sans font-medium tracking-wide pointer-events-none opacity-65 z-20`}
                style={{ color: 'var(--app-card-muted)' }}
              >
                اسحب
              </div>
            )}

            {renderFaceFooter(!isBlurred)}
          </div>

          {/* Back Face (Full Segment for Context & Audio Karaoke) */}
          <div
            className={`parchment-card absolute inset-0 backface-hidden rounded-none flex items-center justify-center overflow-hidden ${
              showEndOfAyahOrnament ? 'px-3.5 sm:px-4' : 'px-3 sm:px-3.5'
            } ${frameBorderClass}`}
            style={{
              borderRadius: 0,
              transform: 'rotateY(180deg)',
              backgroundColor: 'var(--app-card)',
              backgroundImage: 'var(--app-card-sheen)',
              color: 'var(--app-card-text)',
              borderColor: frameBorderColor,
              boxShadow: 'var(--app-card-shadow)',
            }}
          >
            {(showEndOfAyahOrnament || showSubtleOrnament) && (
              <AyahEndOrnament
                styleId={ornamentStyle}
                theme={theme}
                variant={showEndOfAyahOrnament ? 'ayah_end' : 'subtle'}
                ayahNumberLabel={ayahNumber !== undefined ? toArabicDigits(ayahNumber) : undefined}
                showBottomRosette={true}
                showTopCrest={backTajweedRules.length === 0}
              />
            )}
            {renderTajweedStrip(backTajweedRules)}

            <div
              className={`relative z-20 w-full h-full flex flex-col items-center touch-none ${
                showEndOfAyahOrnament ? 'py-9' : 'py-7'
              } overflow-y-auto no-scrollbar`}
            >
              <div
                dir="rtl"
                className="font-quran text-center w-full leading-[1.9] my-auto"
                style={{ fontSize: backFontSize }}
              >
                {segmentWords && segmentWords.length > 0 ? (
                  renderInteractiveWords(segmentWords, true)
                ) : (
                  <span
                    dangerouslySetInnerHTML={{
                      __html:
                        isTajweedEnabled && segmentTextTajweed
                          ? segmentTextTajweed
                          : segmentText,
                    }}
                  />
                )}
              </div>
            </div>

            {renderFaceFooter(true)}
          </div>
        </div>
      </div>
    );
  }

  // Standard Single-Face Card (Segment Mode or Word Card without Back)
  const useInteractiveWords = !isWordMode && !effectivelyBlurred && segmentWords && segmentWords.length > 0;

  return (
      <div
      onClick={onClick}
      className={`parchment-card relative w-full h-full rounded-none flex items-center justify-center overflow-hidden ${
        isVerseMode ? 'touch-pan-y' : 'touch-none'
      } ${
        showEndOfAyahOrnament ? 'px-3.5 sm:px-4' : 'px-3 sm:px-3.5'
      } select-none ${frameBorderClass} ${className}`}
      style={{
        borderRadius: 0,
        backgroundColor: 'var(--app-card)',
        backgroundImage: 'var(--app-card-sheen)',
        color: 'var(--app-card-text)',
        borderColor: frameBorderColor,
        boxShadow: isStackPreview ? 'none' : 'var(--app-card-shadow)',
      }}
    >
      {(showEndOfAyahOrnament || showSubtleOrnament) && (
        <AyahEndOrnament
          styleId={ornamentStyle}
          theme={theme}
          variant={showEndOfAyahOrnament ? 'ayah_end' : 'subtle'}
          ayahNumberLabel={ayahNumber !== undefined ? toArabicDigits(ayahNumber) : undefined}
          showBottomRosette={!isBlurred}
          showTopCrest={!srsBadge && frontTajweedRules.length === 0}
        />
      )}
      {srsBadge ? renderSrsHeader() : renderTajweedStrip(frontTajweedRules)}
      {renderTopLeftAction()}
      {renderTopRightMutashabih()}

      {isVerseMode ? (
        <div
          ref={verseScrollRef}
          onWheel={markManualVerseScroll}
          onTouchMove={markManualVerseScroll}
          className={`absolute z-20 left-4 right-4 sm:left-6 sm:right-6 ${
            showEndOfAyahOrnament
              ? 'top-[52px] sm:top-[58px] bottom-[46px] sm:bottom-[52px]'
              : showSubtleOrnament
                ? 'top-[40px] sm:top-[46px] bottom-[42px] sm:bottom-[46px]'
                : 'top-[34px] sm:top-[38px] bottom-[38px] sm:bottom-[42px]'
          } flex flex-col items-center px-1 py-2 touch-pan-y overscroll-contain overflow-y-auto no-scrollbar`}
          style={
            isVerseScrollable
              ? {
                  WebkitMaskImage:
                    'linear-gradient(to bottom, transparent 0%, black 14px, black calc(100% - 14px), transparent 100%)',
                  maskImage:
                    'linear-gradient(to bottom, transparent 0%, black 14px, black calc(100% - 14px), transparent 100%)',
                }
              : undefined
          }
        >
          <div
            dir="rtl"
            className="font-quran text-center w-full max-w-full leading-[1.95] transition-opacity duration-150 ease-out my-auto"
            style={{
              fontSize: frontFontSize,
              ...blurStyle,
            }}
          >
            {useInteractiveWords ? (
              renderInteractiveWords(segmentWords!, true)
            ) : (
              <span dangerouslySetInnerHTML={{ __html: displayText }} />
            )}
          </div>
        </div>
      ) : (
        <div
          className={`relative z-20 w-full h-full flex flex-col items-center touch-none ${
            showEndOfAyahOrnament ? 'py-9' : 'py-7'
          } ${isBlurred ? 'overflow-hidden' : 'overflow-y-auto no-scrollbar'}`}
        >
          <div
            dir="rtl"
            className={`font-quran text-center w-full max-w-full transition-opacity duration-150 ease-out my-auto ${
              isWordMode && !isMultiWordCard
                ? 'whitespace-nowrap leading-[1.55]'
                : isMultiWordCard
                  ? 'whitespace-normal break-words leading-[1.82]'
                  : 'leading-[1.9]'
            }`}
            style={{
              fontSize: frontFontSize,
              ...blurStyle,
            }}
          >
            {useInteractiveWords ? (
              renderInteractiveWords(segmentWords!, true)
            ) : (
              <span dangerouslySetInnerHTML={{ __html: displayText }} />
            )}
          </div>
        </div>
      )}

      {isBlurred && blurLevel > 0 && !isPeeking && (
        <div
          className={`absolute ${
            showEndOfAyahOrnament ? 'bottom-3.5' : 'bottom-3'
          } left-1/2 -translate-x-1/2 text-xs font-sans font-medium tracking-wide pointer-events-none opacity-65 z-20`}
          style={{ color: 'var(--app-card-muted)' }}
        >
          اسحب
        </div>
      )}

      {renderFaceFooter(!isBlurred)}
    </div>
  );
};

export default React.memo(Card);
