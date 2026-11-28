import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Search,
  CheckCircle2,
  Clock,
  Compass,
  Flame,
  Target,
  Award,
  StickyNote,
} from 'lucide-react';
import { ApiSurahInfo, ApiJuzInfo, ApiHizbQuarterInfo, Surah } from '../services/quranApi';
import { UserMemorizationProfile } from '../types/quran';
import { getAyahNoteKey, getSurahMasteryStatus } from '../services/progressService';
import { toArabicDigits } from '../utils/arabicNormalize';

interface MasteryHeatmapModalProps {
  isOpen: boolean;
  onClose: () => void;
  surahsList: ApiSurahInfo[];
  juzsList: ApiJuzInfo[];
  hizbQuartersList: ApiHizbQuarterInfo[];
  currentSurah: Surah | null;
  currentAyahNumber?: number;
  profile: UserMemorizationProfile;
  onChangeDailyGoal: (goal: number) => void;
  onSelectSurah: (surahId: number, targetAyah?: number) => void;
  onSelectPage: (pageNumber: number) => void;
  onSelectJuz: (juz: ApiJuzInfo) => void;
  onSelectRub: (rub: ApiHizbQuarterInfo) => void;
}

type TabKey = 'current_surah' | 'heatmap' | 'juz' | 'rub' | 'page';
type FilterStatus = 'all' | 'mastered' | 'learning' | 'review' | 'unstarted';

const DAILY_GOAL_PRESETS = [15, 30, 50, 100];

const MasteryHeatmapModal: React.FC<MasteryHeatmapModalProps> = ({
  isOpen,
  onClose,
  surahsList,
  juzsList,
  hizbQuartersList,
  currentSurah,
  currentAyahNumber,
  profile,
  onChangeDailyGoal,
  onSelectSurah,
  onSelectPage,
  onSelectJuz,
  onSelectRub,
}) => {
  const [activeTab, setActiveTab] = useState<TabKey>('current_surah');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('all');
  const [pageInput, setPageInput] = useState('');

  const currentSurahId = currentSurah?.number;

  const summary = useMemo(() => {
    let mastered = 0;
    let learning = 0;
    let review = 0;
    surahsList.forEach((s) => {
      const st = getSurahMasteryStatus(profile.surahProgress[s.id]);
      if (st === 'mastered') mastered++;
      else if (st === 'review') review++;
      else if (st === 'learning') learning++;
    });
    return {
      mastered,
      learning,
      review,
      unstarted: Math.max(0, surahsList.length - mastered - learning - review),
    };
  }, [surahsList, profile.surahProgress]);

  const dailyPct = Math.min(
    100,
    Math.round(((profile.today?.reviewedCount || 0) / Math.max(1, profile.dailyGoal || 30)) * 100)
  );
  const todayAccuracy =
    profile.today && profile.today.reviewedCount > 0
      ? Math.round((profile.today.correctCount / profile.today.reviewedCount) * 100)
      : 100;

  const currentSurahRecord = currentSurahId ? profile.surahProgress[currentSurahId] : undefined;
  const masteredAyahSet = useMemo(
    () => new Set<number>(currentSurahRecord?.masteredAyahs || []),
    [currentSurahRecord]
  );
  const weakAyahSet = useMemo(() => {
    const s = new Set<number>(currentSurahRecord?.weakAyahs || []);
    if (currentSurahId) {
      Object.values(profile.srsQueue || {}).forEach((item) => {
        if (item.surahId === currentSurahId && !item.isMastered) {
          s.add(item.ayahNumber);
        }
      });
    }
    return s;
  }, [currentSurahRecord, currentSurahId, profile.srsQueue]);

  const filteredSurahs = useMemo(() => {
    const q = searchQuery.trim();
    return surahsList.filter((s) => {
      const st = getSurahMasteryStatus(profile.surahProgress[s.id]);
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      return s.name.includes(q) || String(s.id) === q || toArabicDigits(s.id).includes(q);
    });
  }, [surahsList, searchQuery, statusFilter, profile.surahProgress]);

  const getStatusMeta = (status: 'unstarted' | 'learning' | 'review' | 'mastered') => {
    switch (status) {
      case 'mastered':
        return { label: 'مُتقنة', color: 'var(--app-success)', bg: 'rgba(31, 122, 62, 0.14)' };
      case 'review':
        return { label: 'تحتاج مراجعة', color: 'var(--app-warning)', bg: 'rgba(200, 113, 20, 0.16)' };
      case 'learning':
        return { label: 'قيد الحفظ', color: 'var(--app-accent-strong)', bg: 'rgba(184, 140, 50, 0.14)' };
      default:
        return { label: 'لم تبدأ', color: 'var(--app-modal-muted)', bg: 'transparent' };
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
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
          {/* Full-Screen Sticky Header */}
          <div
            className="px-3 sm:px-4 py-3 border-b flex items-center justify-between gap-3 shrink-0"
            style={{ borderColor: 'var(--app-modal-border)' }}
          >
              <div>
                <h2 className="font-amiri text-2xl font-bold leading-tight">
                  خريطة الإتقان والوِرد اليومي
                </h2>
                <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--app-modal-muted)' }}>
                  مُتقنة: {toArabicDigits(summary.mastered)} · قيد الحفظ: {toArabicDigits(summary.learning)} · تحتاج مراجعة:{' '}
                  {toArabicDigits(summary.review)}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-xl flex items-center justify-center transition-colors hover:bg-black/10 cursor-pointer"
                aria-label="إغلاق"
              >
                <X size={20} />
              </button>
            </div>

            {/* Daily Wird & Streak Dashboard Strip */}
            <div
              className="px-3 sm:px-4 py-3 border-b shrink-0 space-y-2.5"
              style={{
                backgroundColor: 'var(--app-modal-surface)',
                borderColor: 'var(--app-modal-border)',
              }}
            >
              <div className="grid grid-cols-3 gap-2">
                <div
                  className="p-2.5 rounded-xl border flex items-center gap-2.5"
                  style={{ backgroundColor: 'var(--app-modal)', borderColor: 'var(--app-modal-border)' }}
                >
                  <Target size={18} style={{ color: 'var(--app-accent-strong)' }} className="shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[10px]" style={{ color: 'var(--app-modal-muted)' }}>
                      وِرد اليوم
                    </div>
                    <div className="text-sm font-bold tabular-nums">
                      {toArabicDigits(profile.today?.reviewedCount || 0)} / {toArabicDigits(profile.dailyGoal || 30)}
                    </div>
                  </div>
                </div>

                <div
                  className="p-2.5 rounded-xl border flex items-center gap-2.5"
                  style={{ backgroundColor: 'var(--app-modal)', borderColor: 'var(--app-modal-border)' }}
                >
                  <Flame size={18} style={{ color: '#c87114' }} className="shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[10px]" style={{ color: 'var(--app-modal-muted)' }}>
                      سلسلة الالتزام
                    </div>
                    <div className="text-sm font-bold tabular-nums">
                      {toArabicDigits(profile.streakDays || 0)} يوم
                    </div>
                  </div>
                </div>

                <div
                  className="p-2.5 rounded-xl border flex items-center gap-2.5"
                  style={{ backgroundColor: 'var(--app-modal)', borderColor: 'var(--app-modal-border)' }}
                >
                  <Award size={18} style={{ color: '#1f7a3e' }} className="shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[10px]" style={{ color: 'var(--app-modal-muted)' }}>
                      دقة اليوم / المُتقن
                    </div>
                    <div className="text-sm font-bold tabular-nums">
                      {toArabicDigits(todayAccuracy)}٪ · {toArabicDigits(profile.totalMasteredCards || 0)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Daily Wird Progress Bar + Goal Presets */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex-1 min-w-[160px] space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span>إنجاز الوِرد اليومي</span>
                    <span style={{ color: dailyPct >= 100 ? '#1f7a3e' : 'var(--app-accent-strong)' }}>
                      {toArabicDigits(dailyPct)}٪
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full overflow-hidden bg-black/10">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${dailyPct}%`,
                        backgroundColor: dailyPct >= 100 ? '#1f7a3e' : 'var(--app-accent-strong)',
                      }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <span className="text-[11px] ml-1" style={{ color: 'var(--app-modal-muted)' }}>
                    الهدف:
                  </span>
                  {DAILY_GOAL_PRESETS.map((g) => {
                    const active = profile.dailyGoal === g;
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => onChangeDailyGoal(g)}
                        className="px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer tabular-nums"
                        style={{
                          backgroundColor: active ? 'var(--app-button)' : 'var(--app-modal)',
                          color: active ? 'var(--app-button-text)' : 'var(--app-modal-muted)',
                          borderColor: active ? 'var(--app-button)' : 'var(--app-modal-border)',
                        }}
                      >
                        {toArabicDigits(g)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div
              className="px-3 sm:px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 shrink-0"
              style={{ borderColor: 'var(--app-modal-border)' }}
            >
              <div
                className="inline-flex items-center p-1 rounded-xl border overflow-x-auto no-scrollbar max-w-full"
                style={{
                  backgroundColor: 'var(--app-modal-surface)',
                  borderColor: 'var(--app-modal-border)',
                }}
              >
                {[
                  { id: 'current_surah', label: currentSurah ? `آيات ${currentSurah.name}` : 'آيات السورة' },
                  { id: 'heatmap', label: 'السور (١١٤)' },
                  { id: 'juz', label: 'الأجزاء (٣٠)' },
                  { id: 'rub', label: 'الأحزاب' },
                  { id: 'page', label: 'الصفحات' },
                ].map((t) => {
                  const active = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id as TabKey)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap min-h-[34px]"
                      style={{
                        backgroundColor: active ? 'var(--app-button)' : 'transparent',
                        color: active ? 'var(--app-button-text)' : 'var(--app-modal-muted)',
                      }}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {activeTab === 'heatmap' && (
                <div className="relative flex-1 max-w-xs min-w-[160px]">
                  <Search size={14} className="absolute right-3 top-1/2 -translate-y-1/2 opacity-50 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ابحث باسم السورة..."
                    className="w-full pr-8 pl-3 py-1.5 rounded-xl text-xs border outline-none"
                    style={{
                      backgroundColor: 'var(--app-modal-surface)',
                      borderColor: 'var(--app-modal-border)',
                      color: 'var(--app-modal-text)',
                    }}
                  />
                </div>
              )}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-3 sm:px-4 py-3.5 no-scrollbar">
              {/* TAB 1: Per-Ayah Visual Mastery Map for Active Surah */}
              {activeTab === 'current_surah' && currentSurah && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="font-bold">
                      سورة {currentSurah.name} · {toArabicDigits(currentSurah.ayahs.length)} آية
                    </div>
                    <div className="flex items-center gap-3 text-[11px]">
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[#1f7a3e]" />
                        مُتقَنة ({toArabicDigits(masteredAyahSet.size)})
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[#c87114]" />
                        تحتاج مراجعة ({toArabicDigits(weakAyahSet.size)})
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-sm border border-current opacity-40" />
                        لم تُراجع
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-6 sm:grid-cols-9 md:grid-cols-11 gap-2">
                    {currentSurah.ayahs.map((a) => {
                      const isWeak = weakAyahSet.has(a.number);
                      const isMastered = !isWeak && masteredAyahSet.has(a.number);
                      const isCurrent = currentAyahNumber === a.number;
                      const hasNote = Boolean(
                        profile.ayahNotes?.[getAyahNoteKey(currentSurah.number, a.number)]
                      );

                      const bgColor = isWeak
                        ? 'rgba(200, 113, 20, 0.2)'
                        : isMastered
                          ? 'rgba(31, 122, 62, 0.18)'
                          : 'var(--app-modal-surface)';
                      const textColor = isWeak
                        ? '#c87114'
                        : isMastered
                          ? '#1f7a3e'
                          : 'var(--app-modal-text)';

                      return (
                        <button
                          key={a.number}
                          type="button"
                          onClick={() => {
                            onSelectSurah(currentSurah.number, a.number);
                            onClose();
                          }}
                          className="relative py-2.5 rounded-xl border text-xs font-bold tabular-nums transition-transform hover:scale-105 cursor-pointer flex items-center justify-center"
                          style={{
                            backgroundColor: bgColor,
                            color: textColor,
                            borderColor: isCurrent
                              ? 'var(--app-accent-strong)'
                              : isWeak
                                ? 'rgba(200, 113, 20, 0.45)'
                                : isMastered
                                  ? 'rgba(31, 122, 62, 0.4)'
                                  : 'var(--app-modal-border)',
                            boxShadow: isCurrent ? '0 0 0 2px var(--app-accent-strong)' : undefined,
                          }}
                          title={`آية ${toArabicDigits(a.number)}`}
                        >
                          {toArabicDigits(a.number)}
                          {hasNote && (
                            <StickyNote
                              size={9}
                              className="absolute top-1 left-1 opacity-75"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 2: 114 Surah Mastery Heatmap */}
              {activeTab === 'heatmap' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {[
                      { id: 'all', label: `الكل (${toArabicDigits(surahsList.length)})` },
                      { id: 'mastered', label: `مُتقنة (${toArabicDigits(summary.mastered)})` },
                      { id: 'learning', label: `قيد الحفظ (${toArabicDigits(summary.learning)})` },
                      { id: 'review', label: `تحتاج مراجعة (${toArabicDigits(summary.review)})` },
                      { id: 'unstarted', label: `لم تبدأ (${toArabicDigits(summary.unstarted)})` },
                    ].map((f) => {
                      const active = statusFilter === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setStatusFilter(f.id as FilterStatus)}
                          className="px-3 py-1.5 rounded-lg border transition-colors cursor-pointer whitespace-nowrap"
                          style={{
                            borderColor: active ? 'var(--app-button)' : 'var(--app-modal-border)',
                            backgroundColor: active ? 'var(--app-button)' : 'transparent',
                            color: active ? 'var(--app-button-text)' : 'var(--app-modal-muted)',
                          }}
                        >
                          {f.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                    {filteredSurahs.map((surah) => {
                      const record = profile.surahProgress[surah.id];
                      const status = getSurahMasteryStatus(record);
                      const meta = getStatusMeta(status);
                      const isCurrent = currentSurahId === surah.id;
                      const pct =
                        record && record.totalAyahs > 0
                          ? Math.min(100, Math.round((record.masteredAyahs.length / record.totalAyahs) * 100))
                          : 0;

                      return (
                        <button
                          key={surah.id}
                          type="button"
                          onClick={() => {
                            onSelectSurah(surah.id);
                            onClose();
                          }}
                          className="flex flex-col justify-between p-3 rounded-xl border text-right transition-all hover:shadow-sm cursor-pointer"
                          style={{
                            backgroundColor: meta.bg || 'var(--app-modal-surface)',
                            borderColor: isCurrent ? 'var(--app-accent-strong)' : 'var(--app-modal-border)',
                            borderWidth: isCurrent ? '2px' : '1px',
                          }}
                        >
                          <div className="flex items-start justify-between gap-2 w-full">
                            <span className="font-amiri font-bold text-base leading-tight">
                              {toArabicDigits(surah.id)}. {surah.name}
                            </span>
                            {status === 'mastered' && (
                              <CheckCircle2 size={15} style={{ color: meta.color }} className="shrink-0 mt-0.5" />
                            )}
                            {status === 'review' && (
                              <Clock size={15} style={{ color: meta.color }} className="shrink-0 mt-0.5" />
                            )}
                          </div>

                          <div className="mt-2.5 space-y-1.5 w-full">
                            <div
                              className="flex items-center justify-between text-[11px] tabular-nums"
                              style={{ color: 'var(--app-modal-muted)' }}
                            >
                              <span
                                style={{ color: status === 'unstarted' ? 'var(--app-modal-muted)' : meta.color }}
                                className="font-medium"
                              >
                                {meta.label}
                              </span>
                              <span>ص {toArabicDigits(surah.startPage)}</span>
                            </div>
                            <div className="w-full h-1.5 rounded-full overflow-hidden bg-black/10">
                              <div
                                className="h-full rounded-full transition-all"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: status === 'review' ? 'var(--app-warning)' : 'var(--app-success)',
                                }}
                              />
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 3: Juz */}
              {activeTab === 'juz' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
                  {juzsList.map((juz) => {
                    const surahKeys = Object.keys(juz.verse_mapping || {}).map(Number).sort((a, b) => a - b);
                    const firstSurah = surahsList.find((s) => s.id === surahKeys[0]);
                    return (
                      <button
                        key={juz.id}
                        type="button"
                        onClick={() => {
                          onSelectJuz(juz);
                          onClose();
                        }}
                        className="p-3 rounded-xl border text-right transition-colors hover:shadow-sm cursor-pointer"
                        style={{ backgroundColor: 'var(--app-modal-surface)', borderColor: 'var(--app-modal-border)' }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-amiri font-bold text-base">
                            الجزء {toArabicDigits(juz.juz_number)}
                          </span>
                          <Compass size={14} className="opacity-45" />
                        </div>
                        {firstSurah && (
                          <p className="text-[11px] mt-1 truncate" style={{ color: 'var(--app-modal-muted)' }}>
                            يبدأ من سورة {firstSurah.name}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* TAB 4: Hizb Quarters */}
              {activeTab === 'rub' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {hizbQuartersList.map((rub) => {
                    const surahKeys = Object.keys(rub.verse_mapping || {}).map(Number).sort((a, b) => a - b);
                    const firstSurah = surahsList.find((s) => s.id === surahKeys[0]);
                    return (
                      <button
                        key={rub.id}
                        type="button"
                        onClick={() => {
                          onSelectRub(rub);
                          onClose();
                        }}
                        className="p-2.5 rounded-xl border text-right transition-colors hover:shadow-sm cursor-pointer"
                        style={{ backgroundColor: 'var(--app-modal-surface)', borderColor: 'var(--app-modal-border)' }}
                      >
                        <div className="text-xs font-bold tabular-nums">
                          حزب {toArabicDigits(rub.hizb_number)} · ربع {toArabicDigits(rub.rub_el_hizb_number)}
                        </div>
                        {firstSurah && (
                          <div className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--app-modal-muted)' }}>
                            سورة {firstSurah.name}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* TAB 5: Pages */}
              {activeTab === 'page' && (
                <div className="space-y-4">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const n = parseInt(pageInput, 10);
                      if (n >= 1 && n <= 604) {
                        onSelectPage(n);
                        onClose();
                      }
                    }}
                    className="flex items-center gap-2 max-w-sm"
                  >
                    <input
                      type="number"
                      min={1}
                      max={604}
                      value={pageInput}
                      onChange={(e) => setPageInput(e.target.value)}
                      placeholder="أدخل رقم الصفحة (١ - ٦٠٤)"
                      className="flex-1 px-3 py-2.5 rounded-xl text-sm border outline-none"
                      style={{
                        backgroundColor: 'var(--app-modal-surface)',
                        borderColor: 'var(--app-modal-border)',
                        color: 'var(--app-modal-text)',
                      }}
                    />
                    <button
                      type="submit"
                      className="px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer min-h-[42px]"
                      style={{ backgroundColor: 'var(--app-button)', color: 'var(--app-button-text)' }}
                    >
                      انتقال
                    </button>
                  </form>

                  <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2">
                    {Array.from({ length: 604 }, (_, i) => i + 1).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          onSelectPage(p);
                          onClose();
                        }}
                        className="py-2 rounded-lg border text-xs font-medium tabular-nums transition-colors hover:opacity-80 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--app-modal-surface)',
                          borderColor: 'var(--app-modal-border)',
                        }}
                      >
                        {toArabicDigits(p)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default MasteryHeatmapModal;
