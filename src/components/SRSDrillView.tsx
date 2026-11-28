import React, { useMemo, useState } from 'react';
import { SRSGroup, SRSItem } from '../types/quran';
import {
  Clock,
  ArrowRight,
  Trash2,
  BookOpen,
  Play,
} from 'lucide-react';
import { formatRelativeInterval, toArabicDigits } from '../utils/arabicNormalize';
import { getGroupMasteryStageInfo } from '../services/progressService';

interface SRSDrillViewProps {
  mode: 'word' | 'segment';
  dueNowItems: SRSItem[];
  allItems: SRSItem[];
  dueGroups: SRSGroup[];
  allGroups: SRSGroup[];
  otherModeDueGroups?: SRSGroup[];
  otherModeAllGroups?: SRSGroup[];
  playbackRate: number;
  onRateItem: (item: SRSItem, rating: 'incorrect' | 'hard' | 'correct') => void;
  onRemoveItem?: (itemId: string) => void;
  onStartGroupReview?: (group: SRSGroup) => void;
  onRemoveGroup?: (groupId: string) => void;
  onClose: () => void;
}

const SRSDrillView: React.FC<SRSDrillViewProps> = ({
  mode,
  dueGroups,
  allGroups,
  otherModeDueGroups = [],
  otherModeAllGroups = [],
  onStartGroupReview,
  onRemoveGroup,
  onClose,
}) => {
  const [viewMode, setViewMode] = useState<'word' | 'segment'>(mode);

  const segmentAll = mode === 'segment' ? allGroups : otherModeAllGroups;
  const segmentDue = mode === 'segment' ? dueGroups : otherModeDueGroups;
  const wordAll = mode === 'word' ? allGroups : otherModeAllGroups;
  const wordDue = mode === 'word' ? dueGroups : otherModeDueGroups;

  const displayedGroups = viewMode === 'segment' ? segmentAll : wordAll;
  const displayedDue = viewMode === 'segment' ? segmentDue : wordDue;

  const dueGroupIds = useMemo(
    () => new Set(displayedDue.map((g) => g.id)),
    [displayedDue]
  );
  const nowTs = Date.now();
  const viewModeLabel =
    viewMode === 'word' ? 'وضع كلمة بكلمة' : 'وضع المقاطع الصوتية';

  return (
    <div className="w-full h-full flex flex-col justify-between gap-3 py-1 overflow-hidden" dir="rtl">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer hover:underline min-h-[34px]"
            style={{ color: 'var(--app-accent)' }}
          >
            <ArrowRight size={15} />
            <span>العودة</span>
          </button>
          <span className="text-xs font-bold" style={{ color: 'var(--app-text)' }}>
            · جدول الصفحات
          </span>
        </div>

        {/* Dedicated separate Pages Schedule switcher: Audio Segments vs Word-by-Word */}
        <div
          className="inline-flex items-center rounded-lg border p-0.5 text-[11px] font-bold"
          style={{
            backgroundColor: 'var(--app-modal-surface)',
            borderColor: 'var(--app-modal-border)',
          }}
        >
          <button
            type="button"
            onClick={() => setViewMode('segment')}
            className="px-2.5 py-1 rounded-md cursor-pointer transition-colors"
            style={{
              backgroundColor:
                viewMode === 'segment' ? 'var(--app-button)' : 'transparent',
              color:
                viewMode === 'segment'
                  ? 'var(--app-button-text)'
                  : 'var(--app-modal-muted)',
            }}
          >
            صفحات المقاطع ({toArabicDigits(segmentAll.length)})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('word')}
            className="px-2.5 py-1 rounded-md cursor-pointer transition-colors"
            style={{
              backgroundColor:
                viewMode === 'word' ? 'var(--app-button)' : 'transparent',
              color:
                viewMode === 'word'
                  ? 'var(--app-button-text)'
                  : 'var(--app-modal-muted)',
            }}
          >
            صفحات كلمة بكلمة ({toArabicDigits(wordAll.length)})
          </button>
        </div>
      </div>

      {/* Pages Schedule Content Area */}
      <div
        className="flex-1 rounded-xl p-4 sm:p-5 border shadow-md flex flex-col gap-3 overflow-y-auto"
        style={{
          backgroundColor: 'var(--app-card)',
          borderColor: 'var(--app-accent-strong)',
          color: 'var(--app-card-text)',
        }}
      >
        {displayedGroups.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 py-6">
            <div
              className="w-14 h-14 rounded-full flex items-center justify-center"
              style={{ backgroundColor: 'rgba(180, 83, 9, 0.12)', color: 'var(--app-warning)' }}
            >
              <BookOpen size={26} />
            </div>
            <h3 className="font-amiri text-xl font-bold">
              لا توجد صفحات محفوظة بعد في {viewModeLabel}
            </h3>
            <p
              className="text-xs sm:text-sm max-w-sm leading-relaxed"
              style={{ color: 'var(--app-card-muted)' }}
            >
              بمجرد البدء في أي صفحة ضمن نظام الإتقان التلقائي تُحفظ هنا تلقائياً مع نسبة حفظها المحسوبة من المربعات الخضراء على كل الكروت (من ٠٪ حتى ١٠٠٪)، وعند اكتمال ١٠٠٪ تنتقل للتكرار المتباعد.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-1 px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
              style={{ backgroundColor: 'var(--app-button)', color: 'var(--app-button-text)' }}
            >
              متابعة الحفظ
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div
              className="text-xs pb-1.5 border-b flex items-center justify-between gap-2"
              style={{ borderColor: 'var(--app-modal-border)', color: 'var(--app-card-muted)' }}
            >
              <span>
                الصفحات في {viewModeLabel} ({toArabicDigits(displayedGroups.length)})
              </span>
              <span className="font-bold" style={{ color: 'var(--app-warning)' }}>
                مستحقة للمراجعة: {toArabicDigits(displayedDue.length)}
              </span>
            </div>

            {displayedGroups.map((pageItem) => {
              const isDue = dueGroupIds.has(pageItem.id);
              const gStage = getGroupMasteryStageInfo(pageItem);
              const ayahCount =
                pageItem.ayahCount ??
                Math.max(1, pageItem.endAyah - pageItem.startAyah + 1);
              const masteryPercent =
                typeof pageItem.masteryPercent === 'number'
                  ? pageItem.masteryPercent
                  : pageItem.repetitions > 0
                    ? 100
                    : 0;
              const isComplete100 = masteryPercent >= 100;
              const hasCompletedSRS = pageItem.repetitions > 0;
              const totalSq = pageItem.totalSquaresCount ?? Math.max(1, pageItem.cardCount) * 5;
              const greenSq =
                typeof pageItem.greenSquaresCount === 'number'
                  ? pageItem.greenSquaresCount
                  : Math.round((masteryPercent / 100) * totalSq);
              const nextTimeStr = !hasCompletedSRS
                ? 'قيد الحفظ'
                : isDue
                  ? 'مستحقة الآن'
                  : `بعد ${formatRelativeInterval(
                      Math.max(1, Math.round((pageItem.nextReviewAt - nowTs) / 60000))
                    )}`;
              const pageTitle = pageItem.pageNumber
                ? `صفحة ${toArabicDigits(pageItem.pageNumber)} · سورة ${pageItem.surahName}`
                : `صفحة ${toArabicDigits(pageItem.groupNumber)} · سورة ${pageItem.surahName}`;
              const unitLabel =
                viewMode === 'segment' ? 'مقطع صوتي' : 'مقطع كلمة بكلمة';

              return (
                <div
                  key={pageItem.id}
                  className="p-3.5 rounded-xl border flex flex-col gap-2"
                  style={{
                    borderColor: isDue
                      ? 'var(--app-warning)'
                      : isComplete100
                        ? 'var(--app-success)'
                        : 'var(--app-modal-border)',
                    backgroundColor: 'var(--app-modal-surface)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-amiri font-bold text-base">
                          {pageTitle}
                        </span>
                        <span
                          className="text-[11px] font-medium"
                          style={{ color: 'var(--app-card-muted)' }}
                        >
                          {pageItem.startAyah === pageItem.endAyah
                            ? `آية ${toArabicDigits(pageItem.startAyah)}`
                            : `الآيات ${toArabicDigits(pageItem.startAyah)} - ${toArabicDigits(pageItem.endAyah)}`}
                        </span>
                      </div>

                      {/* Explicit Ayah Count & Audio Segments Count */}
                      <div
                        className="flex flex-wrap items-center gap-3 mt-1 text-[11px] font-bold"
                        style={{ color: 'var(--app-accent-strong)' }}
                      >
                        <span>عدد الآيات: {toArabicDigits(ayahCount)}</span>
                        <span className="opacity-40">·</span>
                        <span>
                          عدد المقاطع الصوتية: {toArabicDigits(pageItem.cardCount)} ({unitLabel})
                        </span>
                      </div>

                      <div className="font-quran text-base mt-1 truncate opacity-90">
                        {pageItem.previewText}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {onStartGroupReview && (
                        <button
                          type="button"
                          onClick={() => onStartGroupReview(pageItem)}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          style={{
                            backgroundColor: isDue ? 'var(--app-warning)' : 'var(--app-button)',
                            color: isDue ? '#ffffff' : 'var(--app-button-text)',
                          }}
                        >
                          <Play size={12} />
                          <span>{isComplete100 && hasCompletedSRS ? 'مراجعة' : 'متابعة الحفظ'}</span>
                        </button>
                      )}
                      {onRemoveGroup && (
                        <button
                          type="button"
                          onClick={() => onRemoveGroup(pageItem.id)}
                          className="p-1.5 opacity-45 hover:opacity-100 cursor-pointer"
                          style={{ color: 'var(--app-danger)' }}
                          title="حذف الصفحة من جدول الصفحات"
                          aria-label="حذف الصفحة من جدول الصفحات"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Live Memorization Percentage Bar (calculated strictly from Green Squares across all cards) */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span
                        className="font-bold"
                        style={{
                          color: isComplete100
                            ? 'var(--app-success)'
                            : masteryPercent > 0
                              ? '#16a34a'
                              : 'var(--app-card-muted)',
                        }}
                      >
                        نسبة الحفظ: {toArabicDigits(masteryPercent)}٪
                      </span>
                      <span
                        className="text-[10px] tabular-nums"
                        style={{ color: 'var(--app-card-muted)' }}
                      >
                        المربعات الخضراء: {toArabicDigits(greenSq)} / {toArabicDigits(totalSq)}
                      </span>
                    </div>
                    <div
                      className="w-full h-2 rounded-full overflow-hidden"
                      style={{ backgroundColor: 'rgba(148, 163, 184, 0.24)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${masteryPercent}%`,
                          backgroundColor: isComplete100 ? '#16a34a' : '#22c55e',
                        }}
                      />
                    </div>
                  </div>

                  <div
                    className="flex items-center justify-between gap-2 text-[11px] pt-1 border-t"
                    style={{ borderColor: 'var(--app-modal-border)' }}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="font-bold"
                        style={{
                          color: isComplete100 ? 'var(--app-success)' : 'var(--app-warning)',
                        }}
                      >
                        {hasCompletedSRS && isComplete100
                          ? `${gStage.label} (${toArabicDigits(gStage.stage)}/${toArabicDigits(gStage.maxStage)})`
                          : 'قيد الحفظ'}
                      </span>
                    </div>
                    <span
                      className="inline-flex items-center gap-1 tabular-nums"
                      style={{ color: isDue ? 'var(--app-warning)' : 'var(--app-card-muted)' }}
                    >
                      <Clock size={11} />
                      <span>{nextTimeStr}</span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default SRSDrillView;
