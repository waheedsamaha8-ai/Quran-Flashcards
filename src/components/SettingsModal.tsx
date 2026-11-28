import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Download, Check, Volume2 } from 'lucide-react';
import { APP_THEMES, READERS, RepeatTarget, SegmentDensity, ThemeId } from '../types/quran';
import { toArabicDigits } from '../utils/arabicNormalize';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: ThemeId;
  onChangeTheme: (t: ThemeId) => void;
  readerId: number;
  onSelectReader: (id: number) => void;
  onPrefetchSurahAudio: () => Promise<void>;
  playbackRate: number;
  onChangePlaybackRate: (v: number) => void;
  blurLevel: number;
  onChangeBlurLevel: (v: number) => void;
  fontSizeScale: number;
  onChangeFontSizeScale: (v: number) => void;
  showContextText: boolean;
  onToggleContextText: () => void;
  isTajweedEnabled: boolean;
  onToggleTajweed: () => void;
  isContinuousPlay: boolean;
  onToggleContinuousPlay: () => void;
  repeatTarget: RepeatTarget;
  onChangeRepeatTarget: (r: RepeatTarget) => void;
  segmentDensity: SegmentDensity;
  onChangeSegmentDensity: (d: SegmentDensity) => void;
  dailyGoal: number;
  onChangeDailyGoal: (g: number) => void;
}

const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  theme,
  onChangeTheme,
  readerId,
  onSelectReader,
  onPrefetchSurahAudio,
  playbackRate,
  onChangePlaybackRate,
  blurLevel,
  onChangeBlurLevel,
  fontSizeScale,
  onChangeFontSizeScale,
  showContextText,
  onToggleContextText,
  isTajweedEnabled,
  onToggleTajweed,
  isContinuousPlay,
  onToggleContinuousPlay,
  repeatTarget,
  onChangeRepeatTarget,
  segmentDensity,
  onChangeSegmentDensity,
  dailyGoal,
  onChangeDailyGoal,
}) => {
  const [isDownloading, setIsDownloading] = useState(false);

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      await onPrefetchSurahAudio();
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-6"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[88dvh] rounded-t-3xl sm:rounded-2xl shadow-2xl border flex flex-col overflow-hidden"
            style={{
              backgroundColor: 'var(--app-modal)',
              borderColor: 'var(--app-modal-border)',
              color: 'var(--app-modal-text)',
            }}
          >
            {/* Mobile drag handle */}
            <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-black/15" />
            </div>

            {/* Header */}
            <div className="px-5 py-3.5 border-b flex items-center justify-between shrink-0" style={{ borderColor: 'var(--app-modal-border)' }}>
              <h2 className="font-amiri text-2xl font-bold">الإعدادات والقراء</h2>
              <button
                type="button"
                onClick={onClose}
                className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-black/5 cursor-pointer"
                aria-label="إغلاق"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-6 pb-8">
              {/* Segment Density Picker */}
              <section className="space-y-2">
                <h3 className="text-xs font-bold" style={{ color: 'var(--app-modal-muted)' }}>
                  حجم تقسيم المقاطع الصوتية
                </h3>
                <div
                  className="grid grid-cols-3 gap-1.5 p-1 rounded-xl border"
                  style={{ backgroundColor: 'var(--app-modal-surface)', borderColor: 'var(--app-modal-border)' }}
                >
                  {([
                    { id: 'short', label: 'قصير (٢-٤ كلمات)' },
                    { id: 'balanced', label: 'متوازن (٤-٦ كلمات)' },
                    { id: 'ayah', label: 'آية كاملة' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeSegmentDensity(opt.id)}
                      className="py-2 px-2 rounded-lg text-xs font-bold cursor-pointer min-h-[42px]"
                      style={{
                        backgroundColor: segmentDensity === opt.id ? 'var(--app-button)' : 'transparent',
                        color: segmentDensity === opt.id ? 'var(--app-button-text)' : 'var(--app-modal-muted)',
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </section>

              {/* Reciters */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold" style={{ color: 'var(--app-modal-muted)' }}>اختيار القارئ</h3>
                  <button
                    type="button"
                    disabled={isDownloading}
                    onClick={handleDownload}
                    className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline cursor-pointer disabled:opacity-50"
                    style={{ color: 'var(--app-accent-strong)' }}
                  >
                    <Download size={14} />
                    <span>{isDownloading ? 'جاري التحميل...' : 'تحميل صوت السورة مؤقتاً'}</span>
                  </button>
                </div>

                <div className="space-y-1.5">
                  {READERS.map((reader) => {
                    const active = readerId === reader.id;
                    return (
                      <button
                        key={reader.id}
                        type="button"
                        onClick={() => onSelectReader(reader.id)}
                        className="w-full flex items-center justify-between px-4 py-3 rounded-xl border text-right transition-colors cursor-pointer min-h-[52px]"
                        style={{
                          backgroundColor: active ? 'var(--app-modal-surface)' : 'transparent',
                          borderColor: active ? 'var(--app-button)' : 'var(--app-modal-border)',
                        }}
                      >
                        <div>
                          <div className="font-amiri text-base font-bold">{reader.name}</div>
                          <div className="text-[11px]" style={{ color: 'var(--app-modal-muted)' }}>{reader.style}</div>
                        </div>
                        {active && <Check size={18} style={{ color: 'var(--app-success)' }} />}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Theme Picker */}
              <section className="space-y-2">
                <h3 className="text-xs font-bold" style={{ color: 'var(--app-modal-muted)' }}>مظهر التطبيق</h3>
                <div className="grid grid-cols-3 gap-2">
                  {APP_THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onChangeTheme(t.id)}
                      className="py-2.5 px-2 rounded-xl border-2 text-xs font-bold cursor-pointer min-h-[44px] flex items-center justify-center gap-1.5"
                      style={{
                        backgroundColor: t.swatch,
                        color: t.isLight ? '#231d15' : '#fdfaf0',
                        borderColor: theme === t.id ? t.accent : 'transparent',
                      }}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: t.accent }}
                      />
                      <span className="truncate">{t.name}</span>
                    </button>
                  ))}
                </div>
              </section>

              {/* Repeat & Goal */}
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold block" style={{ color: 'var(--app-modal-muted)' }}>
                    التكرار التلقائي للمقطع
                  </label>
                  <div className="grid grid-cols-5 gap-1 p-1 rounded-xl border" style={{ backgroundColor: 'var(--app-modal-surface)', borderColor: 'var(--app-modal-border)' }}>
                    {([1, 3, 5, 7, 0] as RepeatTarget[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => onChangeRepeatTarget(r)}
                        className="py-2 rounded-lg text-xs font-bold cursor-pointer"
                        style={{
                          backgroundColor: repeatTarget === r ? 'var(--app-button)' : 'transparent',
                          color: repeatTarget === r ? 'var(--app-button-text)' : 'var(--app-modal-muted)',
                        }}
                      >
                        {r === 0 ? '∞' : `${toArabicDigits(r)}×`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold block" style={{ color: 'var(--app-modal-muted)' }}>
                    الهدف اليومي (بطاقة / يوم)
                  </label>
                  <div className="grid grid-cols-4 gap-1 p-1 rounded-xl border" style={{ backgroundColor: 'var(--app-modal-surface)', borderColor: 'var(--app-modal-border)' }}>
                    {[20, 30, 50, 100].map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => onChangeDailyGoal(g)}
                        className="py-2 rounded-lg text-xs font-bold tabular-nums cursor-pointer"
                        style={{
                          backgroundColor: dailyGoal === g ? 'var(--app-button)' : 'transparent',
                          color: dailyGoal === g ? 'var(--app-button-text)' : 'var(--app-modal-muted)',
                        }}
                      >
                        {toArabicDigits(g)}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              {/* Sliders */}
              <section className="space-y-4 pt-2 border-t" style={{ borderColor: 'var(--app-modal-border)' }}>
                <div>
                  <div className="flex justify-between text-xs font-medium mb-1.5 tabular-nums">
                    <span className="inline-flex items-center gap-1"><Volume2 size={14} /> سرعة التلاوة</span>
                    <span>{playbackRate.toFixed(1)}×</span>
                  </div>
                  <input
                    type="range"
                    min="0.7"
                    max="1.8"
                    step="0.1"
                    value={playbackRate}
                    onChange={(e) => onChangePlaybackRate(parseFloat(e.target.value))}
                    className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-[var(--app-button)] bg-black/15"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-medium mb-1.5 tabular-nums">
                    <span>درجة التمويه قبل السحب</span>
                    <span>{blurLevel === 0 ? 'واضح تماماً' : blurLevel >= 10 ? 'إخفاء تام (١٠)' : toArabicDigits(blurLevel)}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="10"
                    step="1"
                    value={blurLevel}
                    onChange={(e) => onChangeBlurLevel(parseFloat(e.target.value))}
                    className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-[var(--app-button)] bg-black/15"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-medium mb-1.5 tabular-nums">
                    <span>حجم الخط للمقاطع</span>
                    <span>{Math.round(fontSizeScale * 100)}٪</span>
                  </div>
                  <input
                    type="range"
                    min="0.8"
                    max="1.4"
                    step="0.1"
                    value={fontSizeScale}
                    onChange={(e) => onChangeFontSizeScale(parseFloat(e.target.value))}
                    className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-[var(--app-button)] bg-black/15"
                  />
                </div>
              </section>

              {/* Toggles */}
              <section className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={onToggleTajweed}
                  className="px-3 py-2.5 rounded-xl border text-xs font-bold cursor-pointer min-h-[44px]"
                  style={{
                    backgroundColor: isTajweedEnabled ? 'var(--app-button)' : 'transparent',
                    color: isTajweedEnabled ? 'var(--app-button-text)' : 'var(--app-modal-text)',
                    borderColor: 'var(--app-modal-border)',
                  }}
                >
                  ألوان التجويد: {isTajweedEnabled ? 'مفعّلة' : 'مغلقة'}
                </button>
                <button
                  type="button"
                  onClick={onToggleContinuousPlay}
                  className="px-3 py-2.5 rounded-xl border text-xs font-bold cursor-pointer min-h-[44px]"
                  style={{
                    backgroundColor: isContinuousPlay ? 'var(--app-button)' : 'transparent',
                    color: isContinuousPlay ? 'var(--app-button-text)' : 'var(--app-modal-text)',
                    borderColor: 'var(--app-modal-border)',
                  }}
                >
                  التشغيل المستمر: {isContinuousPlay ? 'مفعّل' : 'مغلق'}
                </button>
                <button
                  type="button"
                  onClick={onToggleContextText}
                  className="px-3 py-2.5 rounded-xl border text-xs font-bold cursor-pointer min-h-[44px]"
                  style={{
                    backgroundColor: showContextText ? 'var(--app-button)' : 'transparent',
                    color: showContextText ? 'var(--app-button-text)' : 'var(--app-modal-text)',
                    borderColor: 'var(--app-modal-border)',
                  }}
                >
                  سياق الآيات: {showContextText ? 'ظاهر' : 'مخفي'}
                </button>
              </section>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default SettingsModal;
