export type Mode = 'segment' | 'word' | 'blind' | 'quiz' | 'voice' | 'verse' | 'tahfeez' | 'page';
export type ThemeId = 'olive' | 'ivory' | 'turquoise' | 'lapis' | 'burgundy' | 'midnight';

export const APP_THEMES: ReadonlyArray<{
  id: ThemeId;
  name: string;
  swatch: string;
  accent: string;
  isLight: boolean;
}> = [
  { id: 'olive', name: 'زيتوني ملكي', swatch: '#1f3629', accent: '#e5c158', isLight: false },
  { id: 'ivory', name: 'عاجي مخطوط', swatch: '#e5dac1', accent: '#8b621c', isLight: true },
  { id: 'turquoise', name: 'فيروزي زمردي', swatch: '#0a5257', accent: '#eac668', isLight: false },
  { id: 'lapis', name: 'لازوردي ملكي', swatch: '#142c5c', accent: '#ecc666', isLight: false },
  { id: 'burgundy', name: 'عنابي تراثي', swatch: '#4f192b', accent: '#edc56c', isLight: false },
  { id: 'midnight', name: 'ليلي مذهّب', swatch: '#10182b', accent: '#e8c45e', isLight: false },
] as const;

export type SidebarTab = 'session' | 'modes' | 'heatmap';
export type RepeatTarget = 1 | 3 | 5 | 7 | 0; // 0 = infinite loop
export type SegmentDensity = 'short' | 'balanced' | 'ayah';
export type WordMushafId = 'mir_mohammadi' | 'hisham_al_gamal' | 'qurancdn_wbw';
export type AyahOrnamentStyle =
  | 'madinah'
  | 'ottoman'
  | 'andalusi'
  | 'mamluk'
  | 'fatimid'
  | 'moroccan'
  | 'damascene'
  | 'kufic'
  | 'seljuk'
  | 'abbasid'
  | 'crescent_arch'
  | 'persian_tazhib'
  | 'geometric_hex'
  | 'royal_minimal';

export const AYAH_ORNAMENT_STYLES: ReadonlyArray<{
  id: AyahOrnamentStyle;
  name: string;
  subtitle: string;
}> = [
  { id: 'madinah', name: 'المصحف الشريف', subtitle: 'إطار مزدوج وفاصلة المدينة المثمّنة' },
  { id: 'ottoman', name: 'القبة العثمانية', subtitle: 'قبة مذهّبة وإطار لؤلؤي فيروزي' },
  { id: 'andalusi', name: 'تخريم الحمراء', subtitle: 'عقود أندلسية مفصّصة ونجمة ١٢ شعاعاً' },
  { id: 'kufic', name: 'المتاهة الكوفية', subtitle: 'زوايا كوفية متدرجة وخطوط معمارية' },
  { id: 'moroccan', name: 'الزليج المغربي', subtitle: 'شريط فسيفساء معيني وشمس فاسية' },
  { id: 'mamluk', name: 'الخرطوشة المملوكية', subtitle: 'زوايا مشطوفة ونجوم نحاسية مزدوجة' },
  { id: 'fatimid', name: 'عقود الأزهر', subtitle: 'أقواس فاطمية وشعاع زاوية وهلال' },
  { id: 'damascene', name: 'التوريق الدمشقي', subtitle: 'أغصان وأوراق نباتية منحنية ناعمة' },
  { id: 'seljuk', name: 'الضفيرة السلجوقية', subtitle: 'حواف مضفورة ومعينات سلجوقية' },
  { id: 'persian_tazhib', name: 'التذهيب اللازوردي', subtitle: 'شمسات زاوية بالذهب والأزرق اللازوردي' },
  { id: 'abbasid', name: 'المخطوط العباسي', subtitle: 'شرائط مخطوطة ونقاط تذهيب ثلاثية' },
  { id: 'crescent_arch', name: 'المحراب والقنديل', subtitle: 'عقود محرابية وقناديل جانبية معلّقة' },
  { id: 'geometric_hex', name: 'الشبك السداسي', subtitle: 'هندسة خلية سداسية وجوهرة معاصرة' },
  { id: 'royal_minimal', name: 'المقصوص الملكي', subtitle: 'زوايا مقصوصة معكوسة وبساطة فاخرة' },
] as const;

export interface ModeSettings {
  playbackRate: number;
  blurLevel: number;
  readerId: number;
  wordMushaf?: WordMushafId;
  isTajweedEnabled: boolean;
  isLooping: boolean;
  isContinuousPlay: boolean;
  showContextText: boolean;
  fontSizeScale: number;
  repeatTarget: RepeatTarget;
  segmentDensity?: SegmentDensity;
  autoSmartReview?: boolean;
}

export interface HistoryEntry {
  index: number;
  status: 'correct' | 'incorrect';
  itemId?: string;
  prevScore?: number;
}

export interface SRSItem {
  id: string;
  surahId: number;
  surahName: string;
  ayahNumber: number;
  pageNumber?: number;
  mode?: 'word' | 'segment';
  wordMushaf?: WordMushafId;
  text: string;
  textTajweed?: string;
  audioUrl?: string;
  startTime?: number;
  endTime?: number;
  mirStartTime?: number;
  mirEndTime?: number;
  mirSourceAyahNumber?: number;
  intervalMinutes: number;
  easeFactor: number;
  repetitions: number;
  lapses: number;
  nextReviewAt: number;
  lastReviewedAt: number;
  isMastered?: boolean;
}

export interface SRSGroup {
  id: string;
  surahId: number;
  surahName: string;
  mode: 'word' | 'segment';
  wordMushaf?: WordMushafId;
  groupKind?: 'page' | 'subgroup';
  pageNumber?: number;
  needsMoreRepetition?: boolean;
  startIndex: number;
  endIndex: number;
  startAyah: number;
  endAyah: number;
  ayahCount?: number;
  cardCount: number;
  previewText: string;
  groupNumber: number;
  intervalMinutes: number;
  easeFactor: number;
  repetitions: number;
  lapses: number;
  nextReviewAt: number;
  lastReviewedAt: number;
  dueAfterCompletedGroups?: number;
  isMastered?: boolean;
  /** Live page memorization percentage (0..100) calculated strictly from green squares across all cards on the page */
  masteryPercent?: number;
  greenSquaresCount?: number;
  totalSquaresCount?: number;
}

export interface SurahProgressRecord {
  surahId: number;
  totalAyahs: number;
  correctCount: number;
  incorrectCount: number;
  masteredAyahs: number[];
  weakAyahs: number[];
  lastPracticedAt: number;
}

export interface DailyProgress {
  dateKey: string;
  reviewedCount: number;
  correctCount: number;
  incorrectCount: number;
}

export interface UserMemorizationProfile {
  dailyGoal: number;
  streakDays: number;
  lastActiveDate: string | null;
  today: DailyProgress;
  srsQueue: Record<string, SRSItem>;
  srsGroups: Record<string, SRSGroup>;
  completedGroupsCount: Record<string, number>;
  surahProgress: Record<number, SurahProgressRecord>;
  totalMasteredCards: number;
  ayahNotes?: Record<string, string>;
  /** Signed per-card mastery score from -5 (5 red squares) to +5 (5 green squares = 100% mastered) */
  cardMasteryScores?: Record<string, number>;
  /** Manual per-ayah TEXT segment split boundaries keyed by `${surahId}_${ayahNumber}` (0-based word indices after which a cut occurs) */
  customAyahSplits?: Record<string, number[]>;
  /** Manual per-reciter per-ayah AUDIO segment boundaries keyed by `${readerId}_${surahId}_${ayahNumber}` */
  customAyahAudioSplits?: Record<string, CustomSegmentAudioRange[]>;
  /** Manual per-reciter per-ayah WORD highlight timings keyed by `${readerId}_${surahId}_${ayahNumber}` */
  customAyahWordTimings?: Record<string, CustomSegmentAudioRange[]>;
}

export interface CustomSegmentAudioRange {
  startTime: number;
  endTime: number;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'warning';
}

export const READERS = [
  { id: 6, name: 'محمود خليل الحصري', style: 'مرتل متقن واضح المخارج · جودة ١٢٨' },
  { id: 12, name: 'محمود خليل الحصري (المعلم)', style: 'مثالي للتحفيظ والترديد · جودة ١٢٨' },
  { id: 9, name: 'محمد صديق المنشاوي', style: 'مرتل خاشع متزن · جودة ١٢٨' },
  { id: 2, name: 'عبد الباسط عبد الصمد', style: 'مرتل واضح النبرات · جودة ١٩٢' },
  { id: 7, name: 'مشاري راشد العفاسي', style: 'مرتل عذب واضح النطق · جودة ١٢٨' },
  { id: 97, name: 'ياسر الدوسري', style: 'إمام المسجد الحرام · جودة ١٢٨' },
  { id: 3, name: 'عبد الرحمن السديس', style: 'إمام المسجد الحرام · جودة ١٩٢' },
  { id: 10, name: 'سعود الشريم', style: 'إمام المسجد الحرام · جودة ١٢٨' },
  { id: 4, name: 'أبو بكر الشاطري', style: 'مرتل هادئ صافي الصوت · جودة ١٢٨' },
  { id: 161, name: 'خليفة الطنيجي', style: 'مرتل متزن واضح الوقفات · متزامن الكلمات' },
  { id: 109, name: 'فارس عبّاد', style: 'مرتل خاشع عذب الصوت' },
  { id: 112, name: 'أيمن رشدي سويد', style: 'تلاوة تعليمية متقنة للمخارج والتجويد' },
  { id: 5, name: 'هاني الرفاعي', style: 'مرتل خاشع متزن · جودة ١٩٢' },
  { id: 11, name: 'محمد محمود الطبلاوي', style: 'مرتل متأني واضح الوقفات · جودة ١٢٨' },
  { id: 8, name: 'محمد صديق المنشاوي (مجود)', style: 'تلاوة مجودة خاشعة · جودة ١٩٢' },
  { id: 1, name: 'عبد الباسط عبد الصمد (مجود)', style: 'تلاوة مجودة متقنة · جودة ١٢٨' },
] as const;

export const WORD_MUSHAFS = [
  {
    id: 'mir_mohammadi' as const,
    name: 'الشيخ إبراهيم مير محمدي',
    style: 'القرآن كاملاً كلمة بكلمة (حسب الوقفات الصوتية الطويلة)',
  },
  {
    id: 'hisham_al_gamal' as const,
    name: 'الشيخ هشام الجمل',
    style: 'تلاوة معلمة كلمة بكلمة (الفاتحة، آية الكرسي، يس، جزء تبارك وعمّ)',
  },
  {
    id: 'qurancdn_wbw' as const,
    name: 'مصحف الكلمات المنفردة',
    style: 'نطق منفرد سريع لكل كلمة في القرآن كاملاً',
  },
] as const;

