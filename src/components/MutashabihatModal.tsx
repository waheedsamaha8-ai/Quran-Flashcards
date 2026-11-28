import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, GitCompareArrows, ArrowUpLeft } from 'lucide-react';
import { Ayah, Surah } from '../services/quranApi';
import { diffVerseWords, MutashabihMatch } from '../services/mutashabihatService';
import { toArabicDigits } from '../utils/arabicNormalize';

interface MutashabihatModalProps {
  isOpen: boolean;
  onClose: () => void;
  surah: Surah | null;
  ayah: Ayah | null;
  matches: MutashabihMatch[];
  onNavigateToAyah: (surahId: number, ayahNumber: number) => void;
}

const MutashabihatModal: React.FC<MutashabihatModalProps> = ({
  isOpen,
  onClose,
  surah,
  ayah,
  matches,
  onNavigateToAyah,
}) => {
  const comparisons = useMemo(() => {
    if (!ayah) return [];
    return matches.map((m) => ({
      match: m,
      diff: diffVerseWords(ayah.text, m.text),
    }));
  }, [ayah, matches]);

  return (
    <AnimatePresence>
      {isOpen && surah && ayah && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[55] w-full h-[100dvh] flex flex-col overflow-hidden"
          style={{
            backgroundColor: 'var(--app-modal)',
            color: 'var(--app-modal-text)',
          }}
        >
          {/* Compact Full-Width Sticky Header */}
          <div
            className="px-3 sm:px-5 py-3 border-b flex items-center justify-between gap-2.5 shrink-0"
            style={{ borderColor: 'var(--app-modal-border)' }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--app-modal-surface)',
                  color: 'var(--app-accent-strong)',
                }}
              >
                <GitCompareArrows size={18} />
              </div>
              <div className="min-w-0">
                <h3 className="font-amiri text-xl font-bold leading-tight truncate">
                  المتشابهات اللفظية · سورة {surah.name} ({toArabicDigits(ayah.number)})
                </h3>
                <p className="text-[11px] truncate" style={{ color: 'var(--app-modal-muted)' }}>
                  الكلمات المميزة تُظهر موضع الفارق الدقيق لمنع اللبس أثناء الحفظ
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-lg flex items-center justify-center hover:bg-black/10 cursor-pointer shrink-0 transition-colors"
              aria-label="إغلاق"
            >
              <X size={20} />
            </button>
          </div>

          {/* Full-Screen Scrollable Comparisons Body with Minimal Side Margins */}
          <div className="flex-1 overflow-y-auto px-2 sm:px-4 py-3 sm:py-4 no-scrollbar">
            <div className="w-full space-y-3.5">
              {comparisons.length === 0 ? (
                <div className="py-12 text-center text-sm" style={{ color: 'var(--app-modal-muted)' }}>
                  لا توجد متشابهات مسجلة لهذه الآية.
                </div>
              ) : (
                comparisons.map(({ match, diff }) => (
                  <div
                    key={match.id}
                    className="rounded-xl border overflow-hidden shadow-sm"
                    style={{
                      backgroundColor: 'var(--app-modal-surface)',
                      borderColor: 'var(--app-modal-border)',
                    }}
                  >
                    {/* Tip / Difference Rule */}
                    <div
                      className="px-3.5 py-2.5 border-b text-xs sm:text-sm font-medium leading-relaxed"
                      style={{
                        borderColor: 'var(--app-modal-border)',
                        color: 'var(--app-accent-strong)',
                      }}
                    >
                      {match.differenceHint}
                    </div>

                    <div className="p-3 sm:p-4 space-y-3">
                      {/* Current Ayah */}
                      <div
                        className="p-3 rounded-lg border"
                        style={{
                          backgroundColor: 'var(--app-card)',
                          color: 'var(--app-card-text)',
                          borderColor: 'var(--app-stack-border)',
                        }}
                      >
                        <div className="text-[11px] font-bold mb-1.5" style={{ color: 'var(--app-card-muted)' }}>
                          الآية الحالية · {surah.name} - آية {toArabicDigits(ayah.number)}
                        </div>
                        <p dir="rtl" className="font-quran text-xl sm:text-2xl leading-[2.15]">
                          {diff.baseTokens.map((tok, i) => (
                            <React.Fragment key={`b-${i}`}>
                              <span
                                className={tok.isDiff ? 'px-1 rounded font-normal' : undefined}
                                style={
                                  tok.isDiff
                                    ? {
                                        backgroundColor: 'rgba(184, 137, 40, 0.22)',
                                        borderBottom: '2px solid #b88928',
                                      }
                                    : undefined
                                }
                              >
                                {tok.word}
                              </span>{' '}
                            </React.Fragment>
                          ))}
                        </p>
                      </div>

                      {/* Matched Mutashabih Ayah */}
                      <div
                        className="p-3 rounded-lg border"
                        style={{
                          backgroundColor: 'var(--app-card)',
                          color: 'var(--app-card-text)',
                          borderColor: 'var(--app-stack-border)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-[11px] font-bold" style={{ color: 'var(--app-accent-strong)' }}>
                            الموضع المشابه · سورة {match.surahName} - آية {toArabicDigits(match.ayahNumber)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              onNavigateToAyah(match.surahId, match.ayahNumber);
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg cursor-pointer transition-opacity hover:opacity-85"
                            style={{
                              backgroundColor: 'var(--app-button)',
                              color: 'var(--app-button-text)',
                            }}
                          >
                            <span>انتقال</span>
                            <ArrowUpLeft size={12} />
                          </button>
                        </div>
                        <p dir="rtl" className="font-quran text-xl sm:text-2xl leading-[2.15]">
                          {diff.compareTokens.map((tok, i) => (
                            <React.Fragment key={`c-${i}`}>
                              <span
                                className={tok.isDiff ? 'px-1 rounded font-normal' : undefined}
                                style={
                                  tok.isDiff
                                    ? {
                                        backgroundColor: 'rgba(190, 39, 39, 0.16)',
                                        borderBottom: '2px solid #be2727',
                                      }
                                    : undefined
                                }
                              >
                                {tok.word}
                              </span>{' '}
                            </React.Fragment>
                          ))}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default MutashabihatModal;
