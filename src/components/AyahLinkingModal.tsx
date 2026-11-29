import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Link2,
  Volume2,
  Pause,
  Eye,
  Check,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Ayah, Surah } from '../services/quranApi';
import { AyahOrnamentStyle, ThemeId } from '../types/quran';
import { AyahEndOrnament } from './ArabesqueOrnament';
import {
  createBoostedAudioElement,
  ensureAudioBoosterActive,
  resolveAudioProfileForUrl,
} from '../services/audioBooster';
import { toArabicDigits } from '../utils/arabicNormalize';

interface AyahLinkingModalProps {
  isOpen: boolean;
  onClose: () => void;
  surah: Surah | null;
  initialAyahNumber?: number;
  theme: ThemeId;
  ornamentStyle: AyahOrnamentStyle;
  playbackRate: number;
  onFlagWeakTransition?: (ayah: Ayah) => void;
}

function getTailWords(text: string, count = 4): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= count) return words.join(' ');
  return `... ${words.slice(-count).join(' ')}`;
}

function getHeadWords(text: string, count = 5): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= count) return words.join(' ');
  return `${words.slice(0, count).join(' ')} ...`;
}

/**
 * Dedicated Ayah-Transition Linking Drill (ربط رؤوس الآيات):
 * Trains memorizers on the exact seam between the end of Ayah N and the opening of Ayah N+1.
 */
const AyahLinkingModal: React.FC<AyahLinkingModalProps> = ({
  isOpen,
  onClose,
  surah,
  initialAyahNumber,
  theme,
  ornamentStyle,
  playbackRate,
  onFlagWeakTransition,
}) => {
  const pairs = useMemo(() => {
    if (!surah || surah.ayahs.length < 2) return [];
    const list: { from: Ayah; to: Ayah }[] = [];
    for (let i = 0; i < surah.ayahs.length - 1; i++) {
      list.push({ from: surah.ayahs[i], to: surah.ayahs[i + 1] });
    }
    return list;
  }, [surah]);

  const [pairIdx, setPairIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [masteredSet, setMasteredSet] = useState<Set<number>>(new Set());
  const [retryQueue, setRetryQueue] = useState<number[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!isOpen || !surah) return;
    const startIdx = initialAyahNumber
      ? Math.max(0, Math.min(pairs.length - 1, initialAyahNumber - 1))
      : 0;
    setPairIdx(startIdx);
    setRevealed(false);
    setMasteredSet(new Set());
    setRetryQueue([]);
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        setIsPlaying(false);
      }
    };
  }, [isOpen, surah?.number, initialAyahNumber, pairs.length]);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlaying(false);
  };

  const currentPair = pairs[pairIdx] || null;

  const playNextAyahAudio = () => {
    if (!currentPair?.to.audioUrl) return;
    if (isPlaying) {
      stopAudio();
      return;
    }
    if (!audioRef.current) {
      audioRef.current = createBoostedAudioElement();
    }
    const audio = audioRef.current;
    ensureAudioBoosterActive(audio, resolveAudioProfileForUrl(currentPair.to.audioUrl));
    audio.src = currentPair.to.audioUrl;
    audio.playbackRate = playbackRate;
    audio.onended = () => setIsPlaying(false);
    audio.onerror = () => setIsPlaying(false);
    audio
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => setIsPlaying(false));
  };

  const goNext = (markHard: boolean) => {
    stopAudio();
    if (!currentPair) return;

    if (markHard) {
      onFlagWeakTransition?.(currentPair.to);
      setRetryQueue((prev) => (prev.includes(pairIdx) ? prev : [...prev, pairIdx]));
    } else {
      setMasteredSet((prev) => {
        const next = new Set(prev);
        next.add(pairIdx);
        return next;
      });
    }

    setRevealed(false);

    // If we reached the end and have weak transitions, cycle back into retryQueue
    if (pairIdx + 1 < pairs.length) {
      setPairIdx(pairIdx + 1);
    } else if (retryQueue.length > 0) {
      const [nextRetry, ...rest] = retryQueue;
      setRetryQueue(rest);
      setPairIdx(nextRetry);
    } else {
      setPairIdx(0);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && surah && (
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 14 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[55] w-full h-[100dvh] flex flex-col overflow-hidden"
          style={{
            backgroundColor: 'var(--app-bg)',
            backgroundImage: 'var(--app-bg-gradient)',
            color: 'var(--app-text)',
          }}
        >
          {/* Full-Screen Sticky Header */}
          <div
            className="px-3 sm:px-5 py-3 border-b flex items-center justify-between gap-2 shrink-0"
            style={{ borderColor: 'rgba(255,255,255,0.12)' }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Link2 size={18} style={{ color: 'var(--app-accent)' }} className="shrink-0" />
              <div className="min-w-0">
                <h3 className="font-amiri text-xl sm:text-2xl font-bold leading-tight truncate">
                  ربط رؤوس الآيات · سورة {surah.name}
                </h3>
                <div className="text-[11px] tabular-nums" style={{ color: 'var(--app-text-muted)' }}>
                  الرابط {toArabicDigits(pairIdx + 1)} من {toArabicDigits(pairs.length)} · أُتقِن{' '}
                  {toArabicDigits(masteredSet.size)}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                stopAudio();
                onClose();
              }}
              className="w-10 h-10 rounded-lg flex items-center justify-center hover:bg-white/10 cursor-pointer shrink-0 transition-colors"
              aria-label="إغلاق"
            >
              <X size={20} />
            </button>
          </div>

          {/* Full-Screen Body with Minimal Side Margins */}
          <div className="flex-1 overflow-y-auto px-2.5 sm:px-5 py-4 flex flex-col justify-center no-scrollbar">
            <div className="w-full max-w-3xl mx-auto space-y-3.5">
              {!currentPair ? (
                <div className="text-center py-10 text-sm opacity-80">
                  تحتاج السورة إلى آيتين على الأقل لتمرين ربط رؤوس الآيات.
                </div>
              ) : (
                <>
                  {/* Top Card: End of Ayah N */}
                  <div
                    className="relative overflow-hidden px-7 pt-10 pb-6 border text-center"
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
                      ayahNumberLabel={toArabicDigits(currentPair.from.number)}
                      showBottomRosette={false}
                      showTopCrest={true}
                    />
                    <div className="relative z-20 text-[11px] font-bold mb-2" style={{ color: 'var(--app-card-muted)' }}>
                      خاتمة الآية {toArabicDigits(currentPair.from.number)}
                    </div>
                    <div dir="rtl" className="relative z-20 font-quran text-2xl sm:text-3xl leading-[2.1]">
                      {getTailWords(currentPair.from.text, 5)}
                    </div>
                  </div>

                  {/* Connector indicator */}
                  <div className="flex items-center justify-center gap-2 text-xs font-bold" style={{ color: 'var(--app-context-text)' }}>
                    <span>ما رأس الآية {toArabicDigits(currentPair.to.number)} بعدها؟</span>
                  </div>

                  {/* Bottom Card: Opening of Ayah N+1 (blurred until tapped) */}
                  <div
                    onClick={() => setRevealed(true)}
                    className="relative overflow-hidden px-7 py-7 border text-center cursor-pointer transition-all"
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
                      variant="subtle"
                    />
                    <div className="relative z-20 text-[11px] font-bold mb-2" style={{ color: 'var(--app-card-muted)' }}>
                      بداية الآية {toArabicDigits(currentPair.to.number)}
                    </div>
                    <div
                      dir="rtl"
                      className="relative z-20 font-quran text-2xl sm:text-3xl leading-[2.1] transition-[filter] duration-200"
                      style={revealed ? undefined : { filter: 'blur(9px)', userSelect: 'none' }}
                    >
                      {getHeadWords(currentPair.to.text, 6)}
                    </div>
                    {!revealed && (
                      <div
                        className="relative z-20 mt-3 inline-flex items-center gap-1.5 text-xs font-bold"
                        style={{ color: 'var(--app-accent-strong)' }}
                      >
                        <Eye size={14} />
                        <span>اضغط لكشف بداية الآية التالية</span>
                      </div>
                    )}
                  </div>

                  {/* Controls */}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={pairIdx === 0}
                      onClick={() => {
                        stopAudio();
                        setRevealed(false);
                        setPairIdx((i) => Math.max(0, i - 1));
                      }}
                      className="w-11 h-11 rounded-xl border flex items-center justify-center disabled:opacity-30 cursor-pointer shrink-0"
                      style={{
                        borderColor: 'rgba(255,255,255,0.2)',
                        color: 'var(--app-text)',
                      }}
                      aria-label="الرابط السابق"
                    >
                      <ChevronRight size={18} />
                    </button>

                    <button
                      type="button"
                      onClick={playNextAyahAudio}
                      className="h-11 px-3 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer shrink-0"
                      style={{
                        borderColor: 'rgba(255,255,255,0.22)',
                        color: 'var(--app-text)',
                      }}
                    >
                      {isPlaying ? <Pause size={15} /> : <Volume2 size={15} />}
                      <span>سماع</span>
                    </button>

                    {!revealed ? (
                      <button
                        type="button"
                        onClick={() => setRevealed(true)}
                        className="flex-1 h-11 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--app-fab-bg)',
                          color: 'var(--app-fab-text)',
                        }}
                      >
                        <Eye size={16} />
                        <span>كشف بداية الآية</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => goNext(true)}
                          className="flex-1 h-11 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                          style={{
                            backgroundColor: '#b45309',
                            color: '#ffffff',
                          }}
                        >
                          <RotateCcw size={14} />
                          <span>يحتاج تثبيتاً</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => goNext(false)}
                          className="flex-1 h-11 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                          style={{
                            backgroundColor: '#1f7a3e',
                            color: '#ffffff',
                          }}
                        >
                          <Check size={15} />
                          <span>مُتقَن · التالي</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      disabled={pairIdx >= pairs.length - 1}
                      onClick={() => {
                        stopAudio();
                        setRevealed(false);
                        setPairIdx((i) => Math.min(pairs.length - 1, i + 1));
                      }}
                      className="w-11 h-11 rounded-xl border flex items-center justify-center disabled:opacity-30 cursor-pointer shrink-0"
                      style={{
                        borderColor: 'rgba(255,255,255,0.2)',
                        color: 'var(--app-text)',
                      }}
                      aria-label="الرابط التالي"
                    >
                      <ChevronLeft size={18} />
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default AyahLinkingModal;
