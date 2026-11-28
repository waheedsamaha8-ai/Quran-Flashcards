import React from 'react';
import {
  Flame,
  Play,
  Pause,
  Layers,
  Eye,
  EyeOff,
  Mic,
  Sparkles,
  Grid,
  Settings,
  Clock,
  Volume2,
  BookOpen,
  AudioLines,
} from 'lucide-react';
import { APP_THEMES, Mode, RepeatTarget, SRSItem, SegmentDensity, ThemeId, UserMemorizationProfile, READERS } from '../types/quran';
import { toArabicDigits } from '../utils/arabicNormalize';

interface CompanionSidebarProps {
  mode: Mode;
  onChangeMode: (m: Mode) => void;
  profile: UserMemorizationProfile;
  dueItems: SRSItem[];
  isSrsDrillActive: boolean;
  onStartSrsDrill: () => void;
  onUpdateDailyGoal: (goal: number) => void;
  // Audio & Settings
  isPlaying: boolean;
  onTogglePlay: () => void;
  repeatTarget: RepeatTarget;
  onChangeRepeatTarget: (r: RepeatTarget) => void;
  segmentDensity: SegmentDensity;
  onChangeSegmentDensity: (d: SegmentDensity) => void;
  isContinuousPlay: boolean;
  onToggleContinuousPlay: () => void;
  isTajweedEnabled: boolean;
  onToggleTajweed: () => void;
  playbackRate: number;
  onChangePlaybackRate: (v: number) => void;
  blurLevel: number;
  onChangeBlurLevel: (v: number) => void;
  fontSizeScale: number;
  onChangeFontSizeScale: (v: number) => void;
  readerId: number;
  onOpenSettings: () => void;
  onOpenHeatmap: () => void;
  theme: ThemeId;
  onChangeTheme: (t: ThemeId) => void;
}

const CompanionSidebar: React.FC<CompanionSidebarProps> = ({
  mode,
  onChangeMode,
  profile,
  dueItems,
  isSrsDrillActive,
  onStartSrsDrill,
  onUpdateDailyGoal,
  isPlaying,
  onTogglePlay,
  repeatTarget,
  onChangeRepeatTarget,
  segmentDensity,
  onChangeSegmentDensity,
  isContinuousPlay,
  onToggleContinuousPlay,
  isTajweedEnabled,
  onToggleTajweed,
  playbackRate,
  onChangePlaybackRate,
  blurLevel,
  onChangeBlurLevel,
  fontSizeScale,
  onChangeFontSizeScale,
  readerId,
  onOpenSettings,
  onOpenHeatmap,
  theme,
  onChangeTheme,
}) => {
  const goalPct = Math.min(100, Math.round((profile.today.reviewedCount / Math.max(1, profile.dailyGoal)) * 100));
  const accuracyPct =
    profile.today.reviewedCount > 0
      ? Math.round((profile.today.correctCount / profile.today.reviewedCount) * 100)
      : 100;

  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (goalPct / 100) * circumference;

  const currentReaderName = READERS.find((r) => r.id === readerId)?.name || 'الحصري';

  const modeItems: { id: Mode; label: string; desc: string }[] = [
    { id: 'segment', label: 'المقاطع الصوتية', desc: 'تقسيم ذكي متزامن مع تلاوة القارئ' },
    { id: 'word', label: 'بطاقات الكلمات', desc: 'تحفيظ كلمة بكلمة مع السحب' },
    { id: 'blind', label: 'الاختفاء التدريجي', desc: 'اختبار الذاكرة التصويرية للآيات' },
    { id: 'quiz', label: 'اختبار الربط والإكمال', desc: 'أكمل الكلمة وربط الآيات' },
    { id: 'voice', label: 'التسميع الصوتي', desc: 'تلاوة غيبية بالميكروفون' },
  ];

  const densityOptions: { value: SegmentDensity; label: string }[] = [
    { value: 'short', label: 'قصير (٢-٤)' },
    { value: 'balanced', label: 'متوازن (٤-٦)' },
    { value: 'ayah', label: 'آية كاملة' },
  ];

  const repeatOptions: { value: RepeatTarget; label: string }[] = [
    { value: 1, label: '١×' },
    { value: 3, label: '٣×' },
    { value: 5, label: '٥×' },
    { value: 7, label: '٧×' },
    { value: 0, label: '∞' },
  ];

  const themes = APP_THEMES;

  return (
    <aside
      className="h-full flex flex-col overflow-y-auto no-scrollbar p-5 space-y-5"
      style={{
        backgroundColor: 'var(--app-sidebar)',
        color: 'var(--app-text)',
      }}
    >
      {/* 1. Daily Goal Ring & Streak */}
      <section className="space-y-3 pb-4 border-b" style={{ borderColor: 'var(--app-border)' }}>
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold tracking-wide" style={{ color: 'var(--app-accent)' }}>
            وِرد اليوم وسلسلة الإنجاز
          </h3>
          <button
            type="button"
            onClick={() => {
              const presets = [20, 30, 50, 100];
              const next = presets[(presets.indexOf(profile.dailyGoal) + 1) % presets.length];
              onUpdateDailyGoal(next);
            }}
            className="text-[11px] hover:underline cursor-pointer tabular-nums"
            style={{ color: 'var(--app-text-muted)' }}
          >
            الهدف: {toArabicDigits(profile.dailyGoal)} بطاقة
          </button>
        </div>

        <div className="flex items-center gap-4">
          <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
            <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
              <circle cx="32" cy="32" r={radius} fill="none" stroke="var(--app-border)" strokeWidth="5" />
              <circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                stroke="var(--app-accent)"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-500"
              />
            </svg>
            <span className="absolute text-xs font-bold tabular-nums">{toArabicDigits(goalPct)}٪</span>
          </div>

          <div className="flex-1 grid grid-cols-2 gap-2.5 text-right">
            <div>
              <div className="text-[11px]" style={{ color: 'var(--app-text-muted)' }}>اليوم</div>
              <div className="text-base font-bold tabular-nums">
                {toArabicDigits(profile.today.reviewedCount)}
                <span className="text-xs font-normal opacity-60"> / {toArabicDigits(profile.dailyGoal)}</span>
              </div>
            </div>
            <div>
              <div className="text-[11px]" style={{ color: 'var(--app-text-muted)' }}>السلسلة</div>
              <div className="text-base font-bold tabular-nums inline-flex items-center gap-1">
                <Flame size={15} style={{ color: 'var(--app-accent)' }} />
                <span>{toArabicDigits(profile.streakDays)} يوم</span>
              </div>
            </div>
            <div className="col-span-2 flex items-center gap-2 text-xs tabular-nums" style={{ color: 'var(--app-text-muted)' }}>
              <span>دقة اليوم: <strong style={{ color: 'var(--app-text)' }}>{toArabicDigits(accuracyPct)}٪</strong></span>
              <span aria-hidden="true">·</span>
              <span>المُتقن: <strong style={{ color: 'var(--app-text)' }}>{toArabicDigits(profile.totalMasteredCards)}</strong></span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Audio Segment Slicing & Repeat Controls */}
      <section className="space-y-3 pb-4 border-b" style={{ borderColor: 'var(--app-border)' }}>
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold tracking-wide" style={{ color: 'var(--app-accent)' }}>
            تقسيم المقاطع الصوتية والتكرار
          </h3>
          <button
            type="button"
            onClick={onOpenSettings}
            className="text-[11px] hover:underline cursor-pointer truncate max-w-[135px]"
            style={{ color: 'var(--app-text-muted)' }}
          >
            {currentReaderName}
          </button>
        </div>

        {/* Segment Length Selector */}
        <div className="space-y-1.5">
          <span className="text-[11px] block" style={{ color: 'var(--app-text-muted)' }}>
            طول المقطع الصوتي في البطاقة
          </span>
          <div
            className="grid grid-cols-3 gap-1 p-1 rounded-xl border"
            style={{ backgroundColor: 'var(--app-surface)', borderColor: 'var(--app-border)' }}
          >
            {densityOptions.map((opt) => {
              const active = segmentDensity === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChangeSegmentDensity(opt.value)}
                  className="py-1.5 px-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer min-h-[36px] whitespace-nowrap"
                  style={{
                    backgroundColor: active ? 'var(--app-button)' : 'transparent',
                    color: active ? 'var(--app-button-text)' : 'var(--app-text-muted)',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Repeat Count Selector */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--app-text-muted)' }}>
            <span>تكرار كل مقطع قبل الانتقال</span>
            <span className="tabular-nums font-medium" style={{ color: 'var(--app-text)' }}>
              {repeatTarget === 0 ? 'مستمر' : `${toArabicDigits(repeatTarget)} مرات`}
            </span>
          </div>
          <div
            className="grid grid-cols-5 gap-1 p-1 rounded-xl border"
            style={{ backgroundColor: 'var(--app-surface)', borderColor: 'var(--app-border)' }}
          >
            {repeatOptions.map((opt) => {
              const active = repeatTarget === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChangeRepeatTarget(opt.value)}
                  className="py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer min-h-[36px]"
                  style={{
                    backgroundColor: active ? 'var(--app-button)' : 'transparent',
                    color: active ? 'var(--app-button-text)' : 'var(--app-text-muted)',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Toggles */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={onTogglePlay}
            className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border text-xs font-medium cursor-pointer min-h-[42px]"
            style={{
              backgroundColor: isPlaying ? 'var(--app-button)' : 'var(--app-surface)',
              borderColor: 'var(--app-border)',
              color: isPlaying ? 'var(--app-button-text)' : 'var(--app-text)',
            }}
          >
            {isPlaying ? <Pause size={14} /> : <Play size={14} />}
            <span>{isPlaying ? 'إيقاف' : 'تلاوة'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleContinuousPlay}
            className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border text-xs font-medium cursor-pointer min-h-[42px]"
            style={{
              backgroundColor: isContinuousPlay ? 'var(--app-surface-elevated)' : 'transparent',
              borderColor: isContinuousPlay ? 'var(--app-accent)' : 'var(--app-border)',
              color: isContinuousPlay ? 'var(--app-accent)' : 'var(--app-text-muted)',
            }}
          >
            <Layers size={14} />
            <span>متواصل</span>
          </button>

          <button
            type="button"
            onClick={onToggleTajweed}
            className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border text-xs font-medium cursor-pointer min-h-[42px]"
            style={{
              backgroundColor: isTajweedEnabled ? 'var(--app-surface-elevated)' : 'transparent',
              borderColor: isTajweedEnabled ? 'var(--app-accent)' : 'var(--app-border)',
              color: isTajweedEnabled ? 'var(--app-accent)' : 'var(--app-text-muted)',
            }}
          >
            {isTajweedEnabled ? <Eye size={14} /> : <EyeOff size={14} />}
            <span>تجويد</span>
          </button>
        </div>

        {/* Clarity & Audio Sliders */}
        <div className="space-y-3 pt-1">
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1 tabular-nums" style={{ color: 'var(--app-text-muted)' }}>
              <span>وضوح وحجم خط المقطع</span>
              <span style={{ color: 'var(--app-text)' }}>{Math.round(fontSizeScale * 100)}٪</span>
            </div>
            <input
              type="range"
              min="0.8"
              max="1.4"
              step="0.1"
              value={fontSizeScale}
              onChange={(e) => onChangeFontSizeScale(parseFloat(e.target.value))}
              className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-[var(--app-accent)] bg-black/25"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] mb-1 tabular-nums" style={{ color: 'var(--app-text-muted)' }}>
              <span className="inline-flex items-center gap-1"><Volume2 size={12} /> سرعة التلاوة</span>
              <span style={{ color: 'var(--app-text)' }}>{playbackRate.toFixed(1)}×</span>
            </div>
            <input
              type="range"
              min="0.7"
              max="1.8"
              step="0.1"
              value={playbackRate}
              onChange={(e) => onChangePlaybackRate(parseFloat(e.target.value))}
              className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-[var(--app-accent)] bg-black/25"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] mb-1 tabular-nums" style={{ color: 'var(--app-text-muted)' }}>
              <span>درجة تمويه البطاقة القادمة</span>
              <span style={{ color: 'var(--app-text)' }}>{blurLevel === 0 ? 'واضح تماماً' : blurLevel >= 10 ? 'إخفاء تام' : toArabicDigits(blurLevel)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="10"
              step="1"
              value={blurLevel}
              onChange={(e) => onChangeBlurLevel(parseFloat(e.target.value))}
              className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-[var(--app-accent)] bg-black/25"
            />
          </div>
        </div>
      </section>

      {/* 3. Spaced Repetition Review Queue */}
      <section className="space-y-2.5 pb-4 border-b" style={{ borderColor: 'var(--app-border)' }}>
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold tracking-wide" style={{ color: 'var(--app-accent)' }}>
            المراجعة الذكية (SRS)
          </h3>
          <span className="text-xs font-bold tabular-nums" style={{ color: dueItems.length > 0 ? 'var(--app-accent)' : 'var(--app-text-muted)' }}>
            {toArabicDigits(dueItems.length)} مستحقة
          </span>
        </div>

        {dueItems.length > 0 ? (
          <button
            type="button"
            onClick={onStartSrsDrill}
            className="w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-opacity hover:opacity-95 cursor-pointer min-h-[44px]"
            style={{
              backgroundColor: isSrsDrillActive ? 'var(--app-accent)' : 'var(--app-button)',
              color: isSrsDrillActive ? '#1a2019' : 'var(--app-button-text)',
            }}
          >
            <Clock size={15} />
            <span>{isSrsDrillActive ? 'جاري المراجعة الذكية' : 'ابدأ مراجعة نقاط الضعف'}</span>
          </button>
        ) : (
          <p className="text-xs leading-relaxed" style={{ color: 'var(--app-text-muted)' }}>
            اسحب أي مقطع لليسار عند التردد ليُضاف تلقائياً لجدول التكرار المتباعد.
          </p>
        )}
      </section>

      {/* 4. Memorization Modes (Visible on desktop panel) */}
      <section className="hidden lg:block space-y-2 pb-4 border-b" style={{ borderColor: 'var(--app-border)' }}>
        <h3 className="text-xs font-bold tracking-wide" style={{ color: 'var(--app-accent)' }}>
          أساليب التحفيظ
        </h3>
        <div className="space-y-1.5">
          {modeItems.map((item) => {
            const active = !isSrsDrillActive && mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeMode(item.id)}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl border text-right transition-colors cursor-pointer min-h-[44px]"
                style={{
                  backgroundColor: active ? 'var(--app-surface-elevated)' : 'transparent',
                  borderColor: active ? 'var(--app-accent)' : 'var(--app-border)',
                }}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate" style={{ color: active ? 'var(--app-accent)' : 'var(--app-text)' }}>
                    {item.label}
                  </div>
                  <div className="text-[11px] truncate" style={{ color: 'var(--app-text-muted)' }}>
                    {item.desc}
                  </div>
                </div>
                {item.id === 'segment' && <AudioLines size={15} style={{ color: active ? 'var(--app-accent)' : 'var(--app-text-muted)' }} className="shrink-0" />}
                {item.id === 'voice' && <Mic size={15} style={{ color: active ? 'var(--app-accent)' : 'var(--app-text-muted)' }} className="shrink-0" />}
                {item.id === 'quiz' && <Sparkles size={15} style={{ color: active ? 'var(--app-accent)' : 'var(--app-text-muted)' }} className="shrink-0" />}
                {item.id === 'blind' && <EyeOff size={15} style={{ color: active ? 'var(--app-accent)' : 'var(--app-text-muted)' }} className="shrink-0" />}
                {item.id === 'word' && <BookOpen size={15} style={{ color: active ? 'var(--app-accent)' : 'var(--app-text-muted)' }} className="shrink-0" />}
              </button>
            );
          })}
        </div>
      </section>

      {/* 5. Theme & Quick Shortcuts */}
      <section className="space-y-3 pb-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold" style={{ color: 'var(--app-accent)' }}>المظهر</span>
          <div className="flex items-center gap-2">
            {themes.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeTheme(t.id)}
                className="w-8 h-8 rounded-full border-2 transition-transform hover:scale-105 cursor-pointer"
                style={{
                  backgroundColor: t.swatch,
                  borderColor: theme === t.id ? 'var(--app-accent)' : 'rgba(255,255,255,0.2)',
                }}
                title={t.name}
                aria-label={`مظهر ${t.name}`}
              />
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onOpenHeatmap}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs font-medium cursor-pointer min-h-[44px]"
            style={{ backgroundColor: 'var(--app-surface)', borderColor: 'var(--app-border)' }}
          >
            <Grid size={14} />
            <span>خريطة المصحف</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs font-medium cursor-pointer min-h-[44px]"
            style={{ backgroundColor: 'var(--app-surface)', borderColor: 'var(--app-border)' }}
          >
            <Settings size={14} />
            <span>القراء والإعدادات</span>
          </button>
        </div>
      </section>
    </aside>
  );
};

export default CompanionSidebar;
