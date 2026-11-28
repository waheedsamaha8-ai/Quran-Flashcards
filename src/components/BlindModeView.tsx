import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Ayah, Surah } from '../services/quranApi';
import { Eye, EyeOff, Volume2, Pause, Check, RotateCcw, ChevronLeft, ChevronRight } from 'lucide-react';
import { toArabicDigits } from '../utils/arabicNormalize';

type BlindLevel = '35' | '65' | '100' | 'first-only';

interface BlindModeViewProps {
  surah: Surah;
  initialAyahNumber?: number;
  playbackRate: number;
  onRecordResult: (ayah: Ayah, outcome: 'correct' | 'incorrect') => void;
  onOpenTafsir: (ayah: Ayah) => void;
}

const BlindModeView: React.FC<BlindModeViewProps> = ({
  surah,
  initialAyahNumber = 1,
  playbackRate,
  onRecordResult,
  onOpenTafsir,
}) => {
  const [blindLevel, setBlindLevel] = useState<BlindLevel>('65');
  const [ayahCursor, setAyahCursor] = useState(() => {
    const idx = surah.ayahs.findIndex((a) => a.number === initialAyahNumber);
    return idx >= 0 ? idx : 0;
  });
  const [revealedWordIds, setRevealedWordIds] = useState<Set<string>>(new Set());
  const [peekWordId, setPeekWordId] = useState<string | null>(null);
  const [isPlayingAyah, setIsPlayingAyah] = useState(false);
  const [revealedAll, setRevealedAll] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const peekTimerRef = useRef<number | null>(null);

  // Show a window of 3 consecutive verses at a time for focused visual memory
  const PAGE_SIZE = 3;
  const visibleAyahs = useMemo(
    () => surah.ayahs.slice(ayahCursor, ayahCursor + PAGE_SIZE),
    [surah.ayahs, ayahCursor]
  );

  useEffect(() => {
    setAyahCursor(0);
    setRevealedWordIds(new Set());
    setRevealedAll(false);
  }, [surah.number]);

  useEffect(() => {
    return () => {
      if (peekTimerRef.current) window.clearTimeout(peekTimerRef.current);
      if (audioRef.current) audioRef.current.pause();
    };
  }, []);

  const isWordInitiallyHidden = (wordIdx: number, totalWords: number, ayahNumber: number): boolean => {
    if (revealedAll) return false;
    if (blindLevel === '100') return true;
    if (blindLevel === 'first-only') return wordIdx > 0;
    // Deterministic pattern per verse so layout doesn't jump on re-render
    const hash = ((ayahNumber * 31 + wordIdx * 17) % 100);
    if (blindLevel === '35') return hash < 38 && wordIdx > 0;
    if (blindLevel === '65') return hash < 68 || (totalWords > 3 && wordIdx === totalWords - 1);
    return true;
  };

  const handleWordTap = (wordId: string, hidden: boolean) => {
    if (!hidden) return;
    if (revealedWordIds.has(wordId)) {
      setRevealedWordIds((prev) => {
        const next = new Set(prev);
        next.delete(wordId);
        return next;
      });
      return;
    }

    // Brief 2.2s flash peek to strengthen photographic memory, or double tap to keep revealed
    setPeekWordId(wordId);
    setRevealedWordIds((prev) => {
      const next = new Set(prev);
      next.add(wordId);
      return next;
    });
    if (peekTimerRef.current) window.clearTimeout(peekTimerRef.current);
    peekTimerRef.current = window.setTimeout(() => {
      setPeekWordId(null);
    }, 2200);
  };

  const playAyahAudio = (ayah: Ayah) => {
    if (!ayah.audioUrl) return;
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.onended = () => setIsPlayingAyah(false);
    }
    const audio = audioRef.current;
    if (isPlayingAyah && audio.src === ayah.audioUrl) {
      audio.pause();
      setIsPlayingAyah(false);
      return;
    }
    audio.src = ayah.audioUrl;
    audio.playbackRate = playbackRate;
    audio.play().then(() => setIsPlayingAyah(true)).catch(() => setIsPlayingAyah(false));
  };

  const goNextGroup = () => {
    if (ayahCursor + PAGE_SIZE < surah.ayahs.length) {
      setAyahCursor((prev) => prev + PAGE_SIZE);
      setRevealedWordIds(new Set());
      setRevealedAll(false);
    }
  };

  const goPrevGroup = () => {
    if (ayahCursor > 0) {
      setAyahCursor((prev) => Math.max(0, prev - PAGE_SIZE));
      setRevealedWordIds(new Set());
      setRevealedAll(false);
    }
  };

  const levels: { id: BlindLevel; label: string }[] = [
    { id: '35', label: 'إخفاء ٣٥٪' },
    { id: '65', label: 'إخفاء ٦٥٪' },
    { id: 'first-only', label: 'أول كلمة فقط' },
    { id: '100', label: 'إخفاء كامل ١٠٠٪' },
  ];

  return (
    <div className="w-full h-full flex flex-col justify-between gap-4 py-2 overflow-hidden">
      {/* Level Selector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div
          className="inline-flex items-center p-1 rounded-xl border"
          style={{ backgroundColor: 'var(--app-surface)', borderColor: 'var(--app-border)' }}
        >
          {levels.map((lvl) => {
            const active = blindLevel === lvl.id;
            return (
              <button
                key={lvl.id}
                type="button"
                onClick={() => {
                  setBlindLevel(lvl.id);
                  setRevealedWordIds(new Set());
                  setRevealedAll(false);
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer min-h-[36px]"
                style={{
                  backgroundColor: active ? 'var(--app-card)' : 'transparent',
                  color: active ? 'var(--app-card-text)' : 'var(--app-text-muted)',
                }}
              >
                {lvl.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setRevealedAll((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer min-h-[40px] whitespace-nowrap"
            style={{
              backgroundColor: 'var(--app-surface)',
              borderColor: 'var(--app-border)',
              color: 'var(--app-text)',
            }}
          >
            {revealedAll ? <EyeOff size={15} /> : <Eye size={15} />}
            <span>{revealedAll ? 'إعادة الإخفاء' : 'كشف الكل مؤقتاً'}</span>
          </button>
        </div>
      </div>

      {/* Manuscript Passage Surface */}
      <div
        className="flex-1 overflow-y-auto rounded-[18px] p-5 md:p-7 border shadow-md space-y-6"
        style={{
          backgroundColor: 'var(--app-card)',
          borderColor: 'var(--app-border)',
          color: 'var(--app-card-text)',
        }}
      >
        <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--app-modal-border)' }}>
          <div>
            <h3 className="font-amiri text-xl font-bold">سورة {surah.name}</h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--app-card-muted)' }}>
              انقر على أي فراغ لكشف الكلمة واختبار ذاكرتك التصويرية
            </p>
          </div>
          <span className="text-xs font-medium tabular-nums" style={{ color: 'var(--app-card-muted)' }}>
            الآيات {toArabicDigits(visibleAyahs[0]?.number || 1)} – {toArabicDigits(visibleAyahs[visibleAyahs.length - 1]?.number || 1)} من {toArabicDigits(surah.ayahs.length)}
          </span>
        </div>

        <div className="space-y-6">
          {visibleAyahs.map((ayah) => (
            <div
              key={ayah.id}
              className="pb-5 border-b last:border-b-0 last:pb-0"
              style={{ borderColor: 'var(--app-modal-border)' }}
            >
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-3 leading-[2.4] font-quran text-2xl md:text-3xl" dir="rtl">
                {ayah.words.map((word, wIdx) => {
                  const initiallyHidden = isWordInitiallyHidden(wIdx, ayah.words.length, ayah.number);
                  const isRevealed = !initiallyHidden || revealedWordIds.has(word.id);
                  const isPeeking = peekWordId === word.id;

                  return (
                    <button
                      key={word.id}
                      type="button"
                      onClick={() => handleWordTap(word.id, initiallyHidden)}
                      className={`inline-flex items-center justify-center rounded-lg px-2 py-0.5 transition-all duration-200 min-h-[42px] ${
                        initiallyHidden ? 'cursor-pointer' : 'cursor-default'
                      }`}
                      style={{
                        backgroundColor: !isRevealed
                          ? 'rgba(130, 120, 95, 0.14)'
                          : isPeeking
                            ? 'rgba(46, 139, 87, 0.14)'
                            : 'transparent',
                        borderBottom: initiallyHidden
                          ? `1.5px dashed ${isRevealed ? 'var(--app-success)' : 'var(--app-accent-strong)'}`
                          : 'none',
                      }}
                      aria-label={isRevealed ? word.arabic : 'كلمة مخفية، انقر للكشف'}
                    >
                      <span
                        className="transition-all duration-200"
                        style={{
                          filter: isRevealed ? 'none' : 'blur(9px)',
                          opacity: isRevealed ? 1 : 0.18,
                          userSelect: isRevealed ? 'auto' : 'none',
                        }}
                      >
                        {word.arabic}
                      </span>
                    </button>
                  );
                })}
                <span className="text-lg mx-1 opacity-75 font-quran" style={{ color: 'var(--app-accent-strong)' }}>
                  ﴿{toArabicDigits(ayah.number)}﴾
                </span>
              </div>

              {/* Per-Ayah Micro Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 mt-4 pt-2">
                <div className="flex items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => playAyahAudio(ayah)}
                    className="inline-flex items-center gap-1.5 font-medium cursor-pointer hover:underline min-h-[36px]"
                    style={{ color: 'var(--app-accent-strong)' }}
                  >
                    {isPlayingAyah && audioRef.current?.src === ayah.audioUrl ? <Pause size={14} /> : <Volume2 size={14} />}
                    <span>استماع للآية</span>
                  </button>
                  <span aria-hidden="true" className="opacity-30">·</span>
                  <button
                    type="button"
                    onClick={() => onOpenTafsir(ayah)}
                    className="font-medium cursor-pointer hover:underline min-h-[36px]"
                    style={{ color: 'var(--app-card-muted)' }}
                  >
                    التفسير الميسر
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onRecordResult(ayah, 'incorrect')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer min-h-[36px]"
                    style={{
                      borderColor: 'var(--app-warning)',
                      color: 'var(--app-warning)',
                    }}
                  >
                    <RotateCcw size={13} />
                    <span>تحتاج مراجعة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRecordResult(ayah, 'correct')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-white transition-opacity hover:opacity-90 cursor-pointer min-h-[36px]"
                    style={{ backgroundColor: 'var(--app-success)' }}
                  >
                    <Check size={13} />
                    <span>أتقنت الآية</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Group Pagination Footer */}
      <div className="flex items-center justify-between shrink-0 pt-1">
        <button
          type="button"
          onClick={goPrevGroup}
          disabled={ayahCursor === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium border transition-opacity disabled:opacity-35 cursor-pointer min-h-[42px]"
          style={{
            backgroundColor: 'var(--app-surface)',
            borderColor: 'var(--app-border)',
            color: 'var(--app-text)',
          }}
        >
          <ChevronRight size={16} />
          <span>الآيات السابقة</span>
        </button>

        <span className="text-xs tabular-nums" style={{ color: 'var(--app-text-muted)' }}>
          مجموعة {toArabicDigits(Math.floor(ayahCursor / PAGE_SIZE) + 1)} / {toArabicDigits(Math.ceil(surah.ayahs.length / PAGE_SIZE))}
        </span>

        <button
          type="button"
          onClick={goNextGroup}
          disabled={ayahCursor + PAGE_SIZE >= surah.ayahs.length}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium transition-opacity disabled:opacity-35 cursor-pointer min-h-[42px]"
          style={{
            backgroundColor: 'var(--app-button)',
            color: 'var(--app-button-text)',
          }}
        >
          <span>الآيات التالية</span>
          <ChevronLeft size={16} />
        </button>
      </div>
    </div>
  );
};

export default BlindModeView;
