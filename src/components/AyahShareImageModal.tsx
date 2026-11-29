import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Share2,
  Download,
  Copy,
  Check,
  Sparkles,
  BookOpen,
  Loader2,
  Scissors,
  Video,
  Play,
  Square,
  ChevronDown,
  Frame,
} from 'lucide-react';
import {
  APP_THEMES,
  AYAH_ORNAMENT_STYLES,
  AyahOrnamentStyle,
  ThemeId,
} from '../types/quran';
import { getOrnamentPalette } from './ArabesqueOrnament';
import type { Segment } from '../services/quranApi';
import {
  createBoostedAudioElement,
  ensureAudioBoosterActive,
  fadeOutAndPauseAudio,
  resolveAudioProfileForUrl,
} from '../services/audioBooster';
import {
  renderAyahShareImage,
  RenderedAyahImage,
  ShareImageRatio,
} from '../utils/ayahImageRenderer';
import { exportAyahShareVideo, ExportedAyahVideo } from '../utils/ayahVideoExporter';

interface AyahShareImageModalProps {
  isOpen: boolean;
  onClose: () => void;
  surahName: string;
  surahNumber: number;
  ayahNumber: number;
  juz: number;
  pageNumber: number;
  ayahText: string;
  tafsir?: string;
  segments?: Segment[];
  audioUrl?: string;
  readerName?: string;
  initialTheme: ThemeId;
  initialOrnamentStyle?: AyahOrnamentStyle;
  onNotify?: (message: string, tone?: 'info' | 'success' | 'warning') => void;
}

const RATIO_OPTIONS: ReadonlyArray<{
  id: ShareImageRatio;
  label: string;
  hint: string;
}> = [
  { id: 'auto', label: 'تلقائي', hint: 'متناسق' },
  { id: 'square', label: 'مربع ١:١', hint: 'منشور' },
  { id: 'story', label: 'ستوري ٩:١٦', hint: 'حالة' },
];

const toArabicDigits = (value: number | string): string =>
  String(value).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

const AyahShareImageModal: React.FC<AyahShareImageModalProps> = ({
  isOpen,
  onClose,
  surahName,
  surahNumber,
  ayahNumber,
  juz,
  pageNumber,
  ayahText,
  tafsir,
  segments = [],
  audioUrl,
  readerName,
  initialTheme,
  initialOrnamentStyle = 'madinah',
  onNotify,
}) => {
  const [selectedTheme, setSelectedTheme] = useState<ThemeId>(initialTheme);
  const [selectedOrnamentStyle, setSelectedOrnamentStyle] =
    useState<AyahOrnamentStyle>(initialOrnamentStyle);
  const [ratio, setRatio] = useState<ShareImageRatio>('auto');
  const [includeTafsir, setIncludeTafsir] = useState<boolean>(false);
  const [selectedSegmentIdx, setSelectedSegmentIdx] = useState<number | null>(null);
  const [isSegmentPickerOpen, setIsSegmentPickerOpen] = useState<boolean>(false);
  const [isOrnamentPickerOpen, setIsOrnamentPickerOpen] = useState<boolean>(false);
  const [rendered, setRendered] = useState<RenderedAyahImage | null>(null);
  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [isSharing, setIsSharing] = useState<boolean>(false);
  const [isExportingVideo, setIsExportingVideo] = useState<boolean>(false);
  const [videoProgressLabel, setVideoProgressLabel] = useState<string>('');
  const [copiedImage, setCopiedImage] = useState<boolean>(false);
  const [previewPlayingKey, setPreviewPlayingKey] = useState<string | null>(null);

  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewEndTimerRef = useRef<number | null>(null);

  const stopPreviewAudio = useCallback(() => {
    if (previewEndTimerRef.current !== null) {
      window.clearInterval(previewEndTimerRef.current);
      previewEndTimerRef.current = null;
    }
    if (previewAudioRef.current) {
      fadeOutAndPauseAudio(previewAudioRef.current);
    }
    setPreviewPlayingKey(null);
  }, []);

  // Reset modal state whenever opened or switched to another Ayah
  useEffect(() => {
    if (isOpen) {
      setSelectedTheme(initialTheme);
      setSelectedOrnamentStyle(initialOrnamentStyle);
      setSelectedSegmentIdx(null);
      setIsSegmentPickerOpen(false);
      setIsOrnamentPickerOpen(false);
      setCopiedImage(false);
      setIsExportingVideo(false);
      setVideoProgressLabel('');
    } else {
      stopPreviewAudio();
    }
  }, [
    isOpen,
    initialTheme,
    initialOrnamentStyle,
    surahNumber,
    ayahNumber,
    stopPreviewAudio,
  ]);

  // Keep selectedSegmentIdx valid if segments update asynchronously after acoustic analysis
  useEffect(() => {
    if (selectedSegmentIdx !== null && selectedSegmentIdx >= segments.length) {
      setSelectedSegmentIdx(null);
    }
  }, [segments.length, selectedSegmentIdx]);

  // Cleanup preview audio on unmount
  useEffect(() => {
    return () => {
      stopPreviewAudio();
    };
  }, [stopPreviewAudio]);

  const activeSegment = useMemo(() => {
    if (selectedSegmentIdx === null) return null;
    return segments[selectedSegmentIdx] ?? null;
  }, [segments, selectedSegmentIdx]);

  const effectiveText = activeSegment ? activeSegment.text : ayahText;
  const effectiveAudioUrl = activeSegment?.audioUrl || audioUrl || '';
  const effectiveStartTime = activeSegment ? activeSegment.startTime : 0;
  const effectiveEndTime = activeSegment ? activeSegment.endTime : 9999;
  const activeSegmentLabel = activeSegment
    ? `مقطع ${toArabicDigits(activeSegment.segmentIndexInAyah)}/${toArabicDigits(activeSegment.totalSegmentsInAyah)}`
    : undefined;

  // Render high-resolution PNG live whenever options or chosen segment change
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setIsRendering(true);

    renderAyahShareImage({
      surahName,
      surahNumber,
      ayahNumber,
      juz,
      pageNumber,
      ayahText: effectiveText,
      tafsir,
      includeTafsir,
      theme: selectedTheme,
      ornamentStyle: selectedOrnamentStyle,
      ratio,
      segmentLabel: activeSegmentLabel,
      segmentIndex: activeSegment ? activeSegment.segmentIndexInAyah : undefined,
      readerName,
    })
      .then((result) => {
        if (!cancelled) {
          setRendered(result);
          setIsRendering(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsRendering(false);
          onNotify?.('تعذر تجهيز الصورة، حاول مرة أخرى', 'warning');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    isOpen,
    surahName,
    surahNumber,
    ayahNumber,
    juz,
    pageNumber,
    effectiveText,
    tafsir,
    includeTafsir,
    selectedTheme,
    selectedOrnamentStyle,
    ratio,
    activeSegmentLabel,
    activeSegment,
    readerName,
    onNotify,
  ]);

  const handleTogglePreviewAudio = useCallback(
    (key: string, url: string, startTime: number, endTime: number) => {
      if (!url) return;
      if (previewPlayingKey === key) {
        stopPreviewAudio();
        return;
      }

      stopPreviewAudio();

      if (!previewAudioRef.current) {
        previewAudioRef.current = createBoostedAudioElement();
      }
      const audio = previewAudioRef.current;
      ensureAudioBoosterActive(audio, resolveAudioProfileForUrl(url));

      const safeStart = Math.max(0, startTime || 0);
      const safeEnd = endTime > safeStart ? endTime : 9999;

      const beginPlayback = () => {
        try {
          audio.currentTime = safeStart;
        } catch {
          // Ignore seek errors on initial load
        }
        audio.play().catch(() => {
          setPreviewPlayingKey(null);
        });
      };

      audio.onended = () => {
        stopPreviewAudio();
      };

      setPreviewPlayingKey(key);
      if (audio.src !== url) {
        audio.src = url;
        audio.onloadedmetadata = () => {
          audio.onloadedmetadata = null;
          beginPlayback();
        };
        audio.load();
      } else {
        beginPlayback();
      }

      if (safeEnd < 9000) {
        previewEndTimerRef.current = window.setInterval(() => {
          if (!previewAudioRef.current || previewAudioRef.current.paused) return;
          if (previewAudioRef.current.currentTime >= safeEnd) {
            stopPreviewAudio();
          }
        }, 40);
      }
    },
    [previewPlayingKey, stopPreviewAudio]
  );

  const triggerDownload = useCallback(
    (img: RenderedAyahImage) => {
      const url = URL.createObjectURL(img.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = img.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      onNotify?.(
        activeSegment ? 'تم حفظ صورة المقطع بجودة عالية' : 'تم حفظ صورة الآية بجودة عالية',
        'success'
      );
    },
    [onNotify, activeSegment]
  );

  const triggerVideoDownload = useCallback(
    (video: ExportedAyahVideo) => {
      const url = URL.createObjectURL(video.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = video.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 2500);
      onNotify?.(
        `تم حفظ فيديو التلاوة بصيغة ${video.extension.toUpperCase()}`,
        'success'
      );
    },
    [onNotify]
  );

  const handleDownload = useCallback(() => {
    if (!rendered) return;
    triggerDownload(rendered);
  }, [rendered, triggerDownload]);

  const handleNativeShare = useCallback(async () => {
    if (!rendered) return;
    setIsSharing(true);

    try {
      const file = new File([rendered.blob], rendered.fileName, {
        type: 'image/png',
      });

      const titleSuffix = activeSegmentLabel ? ` · ${activeSegmentLabel}` : '';
      const shareData: ShareData = {
        title: `سورة ${surahName} · آية ${toArabicDigits(ayahNumber)}${titleSuffix}`,
        text: `﴿${effectiveText.replace(/<[^>]*>/g, '').trim()}﴾ — سورة ${surahName} (${toArabicDigits(ayahNumber)})`,
        files: [file],
      };

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share(shareData);
        onNotify?.('تمت مشاركة الصورة بنجاح', 'success');
      } else {
        triggerDownload(rendered);
      }
    } catch (err) {
      const isAbort =
        err instanceof DOMException && err.name === 'AbortError';
      if (!isAbort) {
        triggerDownload(rendered);
      }
    } finally {
      setIsSharing(false);
    }
  }, [
    rendered,
    surahName,
    ayahNumber,
    effectiveText,
    activeSegmentLabel,
    triggerDownload,
    onNotify,
  ]);

  const handleShareVideo = useCallback(async () => {
    if (!rendered || !effectiveAudioUrl || isExportingVideo) return;
    stopPreviewAudio();
    setIsExportingVideo(true);
    setVideoProgressLabel('جاري تجهيز الفيديو...');

    try {
      const exported = await exportAyahShareVideo({
        imageDataUrl: rendered.dataUrl,
        audioUrl: effectiveAudioUrl,
        startTime: effectiveStartTime,
        endTime: effectiveEndTime,
        baseFileName: rendered.fileName,
        onProgress: (label) => setVideoProgressLabel(label),
      });

      const videoFile = new File([exported.blob], exported.fileName, {
        type: exported.mimeType,
      });

      const titleSuffix = activeSegmentLabel ? ` · ${activeSegmentLabel}` : '';
      const shareData: ShareData = {
        title: `سورة ${surahName} · آية ${toArabicDigits(ayahNumber)}${titleSuffix}`,
        text: `﴿${effectiveText.replace(/<[^>]*>/g, '').trim()}﴾ — سورة ${surahName} (${toArabicDigits(ayahNumber)})`,
        files: [videoFile],
      };

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [videoFile] })
      ) {
        try {
          await navigator.share(shareData);
          onNotify?.('تمت مشاركة فيديو التلاوة بنجاح', 'success');
        } catch (shareErr) {
          const isAbort =
            shareErr instanceof DOMException && shareErr.name === 'AbortError';
          if (!isAbort) {
            triggerVideoDownload(exported);
          }
        }
      } else {
        triggerVideoDownload(exported);
      }
    } catch {
      onNotify?.('تعذر تجهيز ملف الفيديو حالياً، حاول مرة أخرى', 'warning');
    } finally {
      setIsExportingVideo(false);
      setVideoProgressLabel('');
    }
  }, [
    rendered,
    effectiveAudioUrl,
    isExportingVideo,
    stopPreviewAudio,
    effectiveStartTime,
    effectiveEndTime,
    activeSegmentLabel,
    surahName,
    ayahNumber,
    effectiveText,
    onNotify,
    triggerVideoDownload,
  ]);

  const handleCopyImage = useCallback(async () => {
    if (!rendered) return;
    try {
      if (
        typeof navigator !== 'undefined' &&
        navigator.clipboard &&
        typeof ClipboardItem !== 'undefined'
      ) {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': rendered.blob }),
        ]);
        setCopiedImage(true);
        onNotify?.('تم نسخ الصورة للحافظة', 'success');
        setTimeout(() => setCopiedImage(false), 2200);
        return;
      }
    } catch {
      // Fallback to download
    }
    triggerDownload(rendered);
  }, [rendered, onNotify, triggerDownload]);

  const canCopyClipboard =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.clipboard) &&
    typeof ClipboardItem !== 'undefined';

  const hasMultipleSegments = segments.length > 1;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-4 bg-black/75"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            dir="rtl"
            className="w-full max-w-xl max-h-[94dvh] rounded-2xl border overflow-hidden flex flex-col shadow-2xl"
            style={{
              backgroundColor: 'var(--app-modal)',
              borderColor: 'var(--app-modal-border)',
              color: 'var(--app-modal-text)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between gap-2 px-4 py-3 border-b shrink-0"
              style={{ borderColor: 'var(--app-modal-border)' }}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Sparkles size={16} style={{ color: 'var(--app-accent-strong)' }} />
                  <h3 className="font-amiri text-lg sm:text-xl font-bold truncate">
                    مشاركة الآية كصورة أو فيديو
                  </h3>
                </div>
                <p className="text-[11px]" style={{ color: 'var(--app-modal-muted)' }}>
                  سورة {surahName} · آية {toArabicDigits(ayahNumber)}
                  {activeSegmentLabel ? ` · ${activeSegmentLabel}` : ''}
                  {rendered
                    ? ` · دقة ${toArabicDigits(rendered.width)}×${toArabicDigits(rendered.height)} PNG`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-black/10 cursor-pointer transition-colors shrink-0"
                aria-label="إغلاق"
              >
                <X size={19} />
              </button>
            </div>

            {/* Scrollable Preview & Controls */}
            <div className="flex-1 overflow-y-auto px-3 sm:px-4 py-3 space-y-3">
              {/* Live High-Res Image Preview */}
              <div
                className="relative rounded-xl border p-2.5 flex items-center justify-center min-h-[220px] max-h-[44dvh] overflow-hidden"
                style={{
                  backgroundColor: 'var(--app-modal-surface)',
                  borderColor: 'var(--app-modal-border)',
                }}
              >
                {rendered ? (
                  <img
                    src={rendered.dataUrl}
                    alt={`سورة ${surahName} آية ${ayahNumber}`}
                    className="max-h-[40dvh] max-w-full w-auto h-auto object-contain rounded-lg shadow-lg transition-opacity duration-200"
                    style={{ opacity: isRendering ? 0.55 : 1 }}
                  />
                ) : (
                  <div
                    className="flex flex-col items-center gap-2 py-10 text-xs"
                    style={{ color: 'var(--app-modal-muted)' }}
                  >
                    <Loader2 size={24} className="animate-spin" />
                    <span>جاري تصميم صورة الآية بدقة عالية...</span>
                  </div>
                )}

                {(isRendering || isExportingVideo) && rendered && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div
                      className="px-3.5 py-2 rounded-full text-xs font-bold flex items-center gap-2 shadow-lg border"
                      style={{
                        backgroundColor: 'var(--app-modal)',
                        borderColor: 'var(--app-modal-border)',
                        color: 'var(--app-modal-text)',
                      }}
                    >
                      <Loader2 size={14} className="animate-spin" />
                      <span>
                        {isExportingVideo
                          ? videoProgressLabel || 'جاري تجهيز الفيديو...'
                          : 'جاري التحديث...'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Compact Customization Bar */}
              <div
                className="p-3 rounded-xl border space-y-3"
                style={{
                  backgroundColor: 'var(--app-modal-surface)',
                  borderColor: 'var(--app-modal-border)',
                }}
              >
                {/* Theme Swatches */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span
                    className="text-xs font-bold"
                    style={{ color: 'var(--app-modal-muted)' }}
                  >
                    لون التصميم
                  </span>
                  <div className="flex items-center gap-2">
                    {APP_THEMES.map((t) => {
                      const active = selectedTheme === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setSelectedTheme(t.id)}
                          title={t.name}
                          aria-label={t.name}
                          className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer transition-transform hover:scale-110"
                          style={{
                            backgroundColor: t.swatch,
                            boxShadow: active
                              ? `0 0 0 2px var(--app-modal), 0 0 0 4px ${t.accent}`
                              : 'inset 0 0 0 1.5px rgba(255,255,255,0.22)',
                          }}
                        >
                          {active && (
                            <Check
                              size={13}
                              style={{ color: t.isLight ? '#1e1913' : '#fdfaf0' }}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Aspect Ratio + Audio Segment Picker Toggle + Include Tafsir */}
                <div
                  className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t"
                  style={{ borderColor: 'var(--app-modal-border)' }}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    {RATIO_OPTIONS.map((opt) => {
                      const active = ratio === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setRatio(opt.id)}
                          className="px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold cursor-pointer border transition-colors"
                          style={{
                            backgroundColor: active
                              ? 'var(--app-button)'
                              : 'var(--app-modal)',
                            color: active
                              ? 'var(--app-button-text)'
                              : 'var(--app-modal-text)',
                            borderColor: active
                              ? 'transparent'
                              : 'var(--app-modal-border)',
                          }}
                        >
                          {opt.label}
                        </button>
                      );
                    })}

                    {/* Audio Segment Selector Toggle Button (matches Ayah's vocal segments) */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsSegmentPickerOpen((prev) => {
                          const next = !prev;
                          if (next) setIsOrnamentPickerOpen(false);
                          return next;
                        });
                      }}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold cursor-pointer border flex items-center gap-1.5 transition-colors"
                      style={{
                        backgroundColor:
                          selectedSegmentIdx !== null || isSegmentPickerOpen
                            ? 'var(--app-button)'
                            : 'var(--app-modal)',
                        color:
                          selectedSegmentIdx !== null || isSegmentPickerOpen
                            ? 'var(--app-button-text)'
                            : 'var(--app-modal-text)',
                        borderColor:
                          selectedSegmentIdx !== null || isSegmentPickerOpen
                            ? 'transparent'
                            : 'var(--app-modal-border)',
                      }}
                      title="اختيار مقطع من مقاطع الآية الصوتية"
                    >
                      <Scissors size={13} />
                      <span>
                        {activeSegmentLabel ? activeSegmentLabel : 'اختيار مقطع'}
                      </span>
                      <ChevronDown
                        size={12}
                        className={`transition-transform duration-150 ${
                          isSegmentPickerOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {/* Card Ornament Style Selector Toggle Button */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsOrnamentPickerOpen((prev) => {
                          const next = !prev;
                          if (next) setIsSegmentPickerOpen(false);
                          return next;
                        });
                      }}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold cursor-pointer border flex items-center gap-1.5 transition-colors"
                      style={{
                        backgroundColor: isOrnamentPickerOpen
                          ? 'var(--app-button)'
                          : 'var(--app-modal)',
                        color: isOrnamentPickerOpen
                          ? 'var(--app-button-text)'
                          : 'var(--app-modal-text)',
                        borderColor: isOrnamentPickerOpen
                          ? 'transparent'
                          : 'var(--app-modal-border)',
                      }}
                      title="اختيار زخرفة الكارت"
                    >
                      <Frame size={13} />
                      <span>
                        {AYAH_ORNAMENT_STYLES.find((s) => s.id === selectedOrnamentStyle)
                          ?.name || 'الزخرفة'}
                      </span>
                      <ChevronDown
                        size={12}
                        className={`transition-transform duration-150 ${
                          isOrnamentPickerOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </div>

                  {tafsir && (
                    <button
                      type="button"
                      onClick={() => setIncludeTafsir((prev) => !prev)}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold cursor-pointer border flex items-center gap-1.5 transition-colors"
                      style={{
                        backgroundColor: includeTafsir
                          ? 'var(--app-button)'
                          : 'var(--app-modal)',
                        color: includeTafsir
                          ? 'var(--app-button-text)'
                          : 'var(--app-modal-text)',
                        borderColor: includeTafsir
                          ? 'transparent'
                          : 'var(--app-modal-border)',
                      }}
                    >
                      <BookOpen size={13} />
                      <span>تضمين التفسير</span>
                    </button>
                  )}
                </div>

                {/* Collapsible 14-Style Card Ornament Picker */}
                <AnimatePresence initial={false}>
                  {isOrnamentPickerOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.18 }}
                      className="overflow-hidden"
                    >
                      <div
                        className="pt-2.5 border-t space-y-2"
                        style={{ borderColor: 'var(--app-modal-border)' }}
                      >
                        <div className="flex items-center justify-between text-[11px] px-0.5">
                          <span
                            className="font-bold"
                            style={{ color: 'var(--app-modal-muted)' }}
                          >
                            زخرفة الإطار (نفس زخارف الكروت)
                          </span>
                          <span style={{ color: 'var(--app-modal-muted)' }}>
                            {toArabicDigits(AYAH_ORNAMENT_STYLES.length)} زخرفة
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-0.5">
                          {AYAH_ORNAMENT_STYLES.map((style) => {
                            const active = selectedOrnamentStyle === style.id;
                            const p = getOrnamentPalette(selectedTheme, style.id);
                            return (
                              <button
                                key={style.id}
                                type="button"
                                onClick={() => setSelectedOrnamentStyle(style.id)}
                                className="flex items-center gap-2 px-2.5 py-2 rounded-lg border text-right cursor-pointer transition-colors"
                                style={{
                                  backgroundColor: active
                                    ? 'var(--app-button)'
                                    : 'var(--app-modal)',
                                  color: active
                                    ? 'var(--app-button-text)'
                                    : 'var(--app-modal-text)',
                                  borderColor: active
                                    ? 'transparent'
                                    : 'var(--app-modal-border)',
                                }}
                              >
                                <span className="flex items-center shrink-0 -space-x-1 space-x-reverse">
                                  <span
                                    className="w-3 h-3 rounded-full border border-white/50"
                                    style={{ backgroundColor: p.primary }}
                                  />
                                  <span
                                    className="w-3 h-3 rounded-full border border-white/50"
                                    style={{ backgroundColor: p.accent }}
                                  />
                                </span>
                                <span className="text-[11px] font-bold truncate flex-1">
                                  {style.name}
                                </span>
                                {active && <Check size={12} className="shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Collapsible Audio Segments Picker List */}
                <AnimatePresence initial={false}>
                  {isSegmentPickerOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.18 }}
                      className="overflow-hidden"
                    >
                      <div
                        className="pt-2.5 border-t space-y-1.5"
                        style={{ borderColor: 'var(--app-modal-border)' }}
                      >
                        <div className="flex items-center justify-between text-[11px] px-0.5">
                          <span
                            className="font-bold"
                            style={{ color: 'var(--app-modal-muted)' }}
                          >
                            المقاطع الصوتية للآية
                            {readerName ? ` (${readerName})` : ''}
                          </span>
                          <span style={{ color: 'var(--app-modal-muted)' }}>
                            {hasMultipleSegments
                              ? `${toArabicDigits(segments.length)} مقاطع`
                              : 'مقطع صوتي واحد'}
                          </span>
                        </div>

                        <div className="max-h-44 overflow-y-auto space-y-1.5 pr-0.5">
                          {/* Full Ayah Option */}
                          <div
                            className="flex items-center gap-2 p-2 rounded-lg border transition-colors"
                            style={{
                              backgroundColor:
                                selectedSegmentIdx === null
                                  ? 'var(--app-button)'
                                  : 'var(--app-modal)',
                              color:
                                selectedSegmentIdx === null
                                  ? 'var(--app-button-text)'
                                  : 'var(--app-modal-text)',
                              borderColor:
                                selectedSegmentIdx === null
                                  ? 'transparent'
                                  : 'var(--app-modal-border)',
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedSegmentIdx(null);
                                stopPreviewAudio();
                              }}
                              className="flex-1 text-right cursor-pointer min-w-0"
                            >
                              <div className="text-xs font-bold flex items-center gap-1.5">
                                {selectedSegmentIdx === null && <Check size={13} />}
                                <span>الآية كاملة</span>
                              </div>
                            </button>
                            {audioUrl && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleTogglePreviewAudio('full', audioUrl, 0, 9999);
                                }}
                                className="w-7 h-7 rounded-md flex items-center justify-center shrink-0 cursor-pointer border"
                                style={{
                                  borderColor:
                                    selectedSegmentIdx === null
                                      ? 'rgba(255,255,255,0.28)'
                                      : 'var(--app-modal-border)',
                                }}
                                title="استماع للآية كاملة"
                                aria-label="استماع للآية كاملة"
                              >
                                {previewPlayingKey === 'full' ? (
                                  <Square size={11} />
                                ) : (
                                  <Play size={12} />
                                )}
                              </button>
                            )}
                          </div>

                          {/* Individual Audio Segments */}
                          {hasMultipleSegments &&
                            segments.map((seg, idx) => {
                              const isSelected = selectedSegmentIdx === idx;
                              const segKey = `seg-${idx}`;
                              const isPlayingThis = previewPlayingKey === segKey;
                              const segUrl = seg.audioUrl || audioUrl || '';
                              const segDur =
                                seg.endTime < 9000 && seg.endTime > seg.startTime
                                  ? Math.max(1, Math.round(seg.endTime - seg.startTime))
                                  : null;

                              return (
                                <div
                                  key={seg.id || segKey}
                                  className="flex items-center gap-2 p-2 rounded-lg border transition-colors"
                                  style={{
                                    backgroundColor: isSelected
                                      ? 'var(--app-button)'
                                      : 'var(--app-modal)',
                                    color: isSelected
                                      ? 'var(--app-button-text)'
                                      : 'var(--app-modal-text)',
                                    borderColor: isSelected
                                      ? 'transparent'
                                      : 'var(--app-modal-border)',
                                  }}
                                >
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedSegmentIdx(idx);
                                      stopPreviewAudio();
                                    }}
                                    className="flex-1 text-right cursor-pointer min-w-0 space-y-0.5"
                                  >
                                    <div className="flex items-center gap-1.5 text-[11px] font-bold opacity-85">
                                      {isSelected && <Check size={12} />}
                                      <span>
                                        مقطع {toArabicDigits(seg.segmentIndexInAyah)}/
                                        {toArabicDigits(seg.totalSegmentsInAyah)}
                                      </span>
                                      {segDur !== null && (
                                        <span className="opacity-75">
                                          · {toArabicDigits(segDur)} ث
                                        </span>
                                      )}
                                    </div>
                                    <div
                                      dir="rtl"
                                      className="font-quran text-base leading-relaxed truncate"
                                    >
                                      {seg.text}
                                    </div>
                                  </button>

                                  {segUrl && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleTogglePreviewAudio(
                                          segKey,
                                          segUrl,
                                          seg.startTime,
                                          seg.endTime
                                        );
                                      }}
                                      className="w-7 h-7 rounded-md flex items-center justify-center shrink-0 cursor-pointer border"
                                      style={{
                                        borderColor: isSelected
                                          ? 'rgba(255,255,255,0.28)'
                                          : 'var(--app-modal-border)',
                                      }}
                                      title="استماع لهذا المقطع"
                                      aria-label="استماع لهذا المقطع"
                                    >
                                      {isPlayingThis ? (
                                        <Square size={11} />
                                      ) : (
                                        <Play size={12} />
                                      )}
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Footer Action Buttons */}
            <div
              className="px-3 sm:px-4 py-3 border-t flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0"
              style={{ borderColor: 'var(--app-modal-border)' }}
            >
              {/* Share Image */}
              <button
                type="button"
                disabled={!rendered || isRendering || isSharing || isExportingVideo}
                onClick={handleNativeShare}
                className="flex-1 min-h-[44px] py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--app-button)',
                  color: 'var(--app-button-text)',
                }}
              >
                {isSharing ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Share2 size={15} />
                )}
                <span>مشاركة الصورة</span>
              </button>

              {/* Share Video (Image + Exact Recitation Audio as MP4) */}
              {effectiveAudioUrl && (
                <button
                  type="button"
                  disabled={!rendered || isRendering || isSharing || isExportingVideo}
                  onClick={handleShareVideo}
                  className="flex-1 min-h-[44px] py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--app-modal-surface)',
                    borderColor: 'var(--app-accent-strong)',
                    color: 'var(--app-accent-strong)',
                  }}
                  title="مشاركة الصورة مع التلاوة كملف فيديو MP4"
                >
                  {isExportingVideo ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Video size={16} />
                  )}
                  <span>{isExportingVideo ? 'جاري التجهيز...' : 'مشاركة فيديو'}</span>
                </button>
              )}

              {/* Save PNG */}
              <button
                type="button"
                disabled={!rendered || isRendering || isExportingVideo}
                onClick={handleDownload}
                className="min-h-[44px] py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                style={{
                  borderColor: 'var(--app-modal-border)',
                  color: 'var(--app-modal-text)',
                }}
              >
                <Download size={15} />
                <span>حفظ PNG</span>
              </button>

              {canCopyClipboard && (
                <button
                  type="button"
                  disabled={!rendered || isRendering || isExportingVideo}
                  onClick={handleCopyImage}
                  className="min-h-[44px] w-[44px] rounded-xl border flex items-center justify-center cursor-pointer disabled:opacity-50 shrink-0"
                  style={{
                    borderColor: 'var(--app-modal-border)',
                    color: copiedImage
                      ? 'var(--app-success)'
                      : 'var(--app-modal-text)',
                  }}
                  title="نسخ الصورة"
                  aria-label="نسخ الصورة"
                >
                  {copiedImage ? <Check size={17} /> : <Copy size={16} />}
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default AyahShareImageModal;
