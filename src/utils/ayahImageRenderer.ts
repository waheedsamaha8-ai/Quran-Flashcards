import { AyahOrnamentStyle, ThemeId } from '../types/quran';
import {
  buildShareOrnamentSvgDataUrl,
  getOrnamentPalette,
  getShareOrnamentMetrics,
  OrnamentPalette,
} from '../components/ArabesqueOrnament';

export type ShareImageRatio = 'auto' | 'square' | 'story';

export interface AyahImageRenderOptions {
  surahName: string;
  surahNumber: number;
  ayahNumber: number;
  juz: number;
  pageNumber: number;
  ayahText: string;
  tafsir?: string;
  includeTafsir: boolean;
  theme: ThemeId;
  ornamentStyle?: AyahOrnamentStyle;
  ratio: ShareImageRatio;
  segmentLabel?: string;
  segmentIndex?: number;
  readerName?: string;
}

export interface RenderedAyahImage {
  dataUrl: string;
  blob: Blob;
  width: number;
  height: number;
  fileName: string;
}

interface ThemeCanvasPalette {
  bgCenter: string;
  bgMid: string;
  bgOuter: string;
  watermarkColor: string;
  cardBgTop: string;
  cardBgBottom: string;
  cardText: string;
  cardMuted: string;
  frameGold: string;
  frameGoldSoft: string;
  frameJewel: string;
  rosetteFill: string;
  rosetteText: string;
  tafsirTitle: string;
  tafsirText: string;
  dividerColor: string;
  shadowColor: string;
  isDarkCard: boolean;
}

const THEME_PALETTES: Record<ThemeId, ThemeCanvasPalette> = {
  midnight: {
    bgCenter: '#182640',
    bgMid: '#0c1322',
    bgOuter: '#060911',
    watermarkColor: 'rgba(232, 196, 94, 0.08)',
    cardBgTop: '#18243b',
    cardBgBottom: '#111a2d',
    cardText: '#f7f2e5',
    cardMuted: '#a4b2c9',
    frameGold: '#e5be57',
    frameGoldSoft: 'rgba(229, 190, 87, 0.42)',
    frameJewel: '#60a5fa',
    rosetteFill: 'rgba(22, 42, 78, 0.9)',
    rosetteText: '#fde68a',
    tafsirTitle: '#f0cd6e',
    tafsirText: '#dde4f0',
    dividerColor: 'rgba(229, 190, 87, 0.36)',
    shadowColor: 'rgba(0, 0, 0, 0.65)',
    isDarkCard: true,
  },
  olive: {
    bgCenter: '#274234',
    bgMid: '#1a2d23',
    bgOuter: '#101d16',
    watermarkColor: 'rgba(229, 193, 88, 0.11)',
    cardBgTop: '#fffdf5',
    cardBgBottom: '#f6efdc',
    cardText: '#191612',
    cardMuted: '#635a4b',
    frameGold: '#b88d28',
    frameGoldSoft: 'rgba(184, 141, 40, 0.42)',
    frameJewel: '#27593d',
    rosetteFill: 'rgba(31, 59, 44, 0.1)',
    rosetteText: '#1f3b2c',
    tafsirTitle: '#8f6916',
    tafsirText: '#2c271f',
    dividerColor: 'rgba(184, 141, 40, 0.38)',
    shadowColor: 'rgba(6, 15, 10, 0.52)',
    isDarkCard: false,
  },
  ivory: {
    bgCenter: '#efe6d1',
    bgMid: '#dfd2b5',
    bgOuter: '#cbb995',
    watermarkColor: 'rgba(139, 98, 28, 0.11)',
    cardBgTop: '#fffefb',
    cardBgBottom: '#f8f1e0',
    cardText: '#1e1913',
    cardMuted: '#665b4a',
    frameGold: '#9b7021',
    frameGoldSoft: 'rgba(155, 112, 33, 0.4)',
    frameJewel: '#2f4a32',
    rosetteFill: 'rgba(155, 112, 33, 0.11)',
    rosetteText: '#6f4c12',
    tafsirTitle: '#7b5514',
    tafsirText: '#2d251b',
    dividerColor: 'rgba(155, 112, 33, 0.36)',
    shadowColor: 'rgba(58, 43, 18, 0.25)',
    isDarkCard: false,
  },
  turquoise: {
    bgCenter: '#0f656b',
    bgMid: '#08474c',
    bgOuter: '#042a2e',
    watermarkColor: 'rgba(234, 198, 104, 0.11)',
    cardBgTop: '#fdfcf6',
    cardBgBottom: '#eef5f3',
    cardText: '#122123',
    cardMuted: '#4c6264',
    frameGold: '#c2982f',
    frameGoldSoft: 'rgba(194, 152, 47, 0.42)',
    frameJewel: '#0f766e',
    rosetteFill: 'rgba(15, 118, 110, 0.1)',
    rosetteText: '#0a585e',
    tafsirTitle: '#0a5e63',
    tafsirText: '#1f3335',
    dividerColor: 'rgba(194, 152, 47, 0.38)',
    shadowColor: 'rgba(2, 24, 28, 0.52)',
    isDarkCard: false,
  },
  lapis: {
    bgCenter: '#1d3c7a',
    bgMid: '#11254d',
    bgOuter: '#08142e',
    watermarkColor: 'rgba(236, 198, 102, 0.11)',
    cardBgTop: '#fffdf7',
    cardBgBottom: '#eef2fb',
    cardText: '#141a28',
    cardMuted: '#515d76',
    frameGold: '#c4982c',
    frameGoldSoft: 'rgba(196, 152, 44, 0.42)',
    frameJewel: '#1d4d8f',
    rosetteFill: 'rgba(29, 77, 143, 0.1)',
    rosetteText: '#163268',
    tafsirTitle: '#183772',
    tafsirText: '#222c42',
    dividerColor: 'rgba(196, 152, 44, 0.38)',
    shadowColor: 'rgba(4, 11, 30, 0.55)',
    isDarkCard: false,
  },
  burgundy: {
    bgCenter: '#632037',
    bgMid: '#441525',
    bgOuter: '#270a14',
    watermarkColor: 'rgba(237, 197, 108, 0.11)',
    cardBgTop: '#fffdf7',
    cardBgBottom: '#f7ecee',
    cardText: '#211317',
    cardMuted: '#6a5259',
    frameGold: '#bf922a',
    frameGoldSoft: 'rgba(191, 146, 42, 0.42)',
    frameJewel: '#6b1f38',
    rosetteFill: 'rgba(107, 31, 56, 0.1)',
    rosetteText: '#5d1b32',
    tafsirTitle: '#6b1f38',
    tafsirText: '#331d23',
    dividerColor: 'rgba(191, 146, 42, 0.38)',
    shadowColor: 'rgba(24, 5, 11, 0.54)',
    isDarkCard: false,
  },
};

const toArabicDigits = (value: number | string): string =>
  String(value).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

const sanitizePlainText = (raw: string): string =>
  raw
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const ensureFontsLoaded = async (): Promise<void> => {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await document.fonts.ready;
    await Promise.allSettled([
      document.fonts.load('normal 72px "Uthmanic"'),
      document.fonts.load('700 44px "Amiri"'),
      document.fonts.load('400 44px "Amiri"'),
      document.fonts.load('700 34px "Tajawal"'),
      document.fonts.load('500 32px "Tajawal"'),
    ]);
  } catch {
    // Graceful fallback if Font Loading API rejects any font
  }
};

const wrapGreedy = (
  ctx: CanvasRenderingContext2D,
  words: string[],
  maxWidth: number
): string[] => {
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
};

/**
 * Balanced Arabic line wrapping: preserves natural word order while avoiding
 * awkward single-word orphan lines at the end of a Quranic verse.
 */
const wrapArabicBalanced = (
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] => {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 2) return [words.join(' ')];

  const baseLines = wrapGreedy(ctx, words, maxWidth);
  if (baseLines.length <= 1) return baseLines;

  const targetLineCount = baseLines.length;
  let bestLines = baseLines;
  let bestScore = Infinity;

  const scoreLines = (lines: string[]): number => {
    const widths = lines.map((l) => ctx.measureText(l).width);
    const maxW = Math.max(...widths);
    const minW = Math.min(...widths);
    const lastWordCount = lines[lines.length - 1].split(' ').length;
    const orphanPenalty = lastWordCount === 1 ? maxWidth * 0.45 : 0;
    return maxW - minW + orphanPenalty;
  };

  bestScore = scoreLines(baseLines);

  // Try gently narrower target widths while keeping the exact same line count
  for (let factor = 0.96; factor >= 0.72; factor -= 0.03) {
    const candidate = wrapGreedy(ctx, words, maxWidth * factor);
    if (candidate.length === targetLineCount) {
      const s = scoreLines(candidate);
      if (s < bestScore) {
        bestScore = s;
        bestLines = candidate;
      }
    }
  }

  return bestLines;
};

/**
 * Draws a subtle 8-pointed Rub-el-Hizb geometric filigree watermark on the canvas.
 */
const drawGeometricWatermark = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string
): void => {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;

  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.setLineDash([10, 14]);
  ctx.arc(0, 0, radius * 0.9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.62, 0, Math.PI * 2);
  ctx.stroke();

  const sq = radius * 1.24;
  for (const deg of [0, 45, 22.5, 67.5]) {
    ctx.save();
    ctx.rotate((deg * Math.PI) / 180);
    ctx.globalAlpha = deg === 0 || deg === 45 ? 0.85 : 0.42;
    ctx.strokeRect(-sq / 2, -sq / 2, sq, sq);
    ctx.restore();
  }

  // Radiating petals
  ctx.globalAlpha = 0.55;
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.88);
    ctx.quadraticCurveTo(radius * 0.11, -radius * 0.6, 0, -radius * 0.34);
    ctx.quadraticCurveTo(-radius * 0.11, -radius * 0.6, 0, -radius * 0.88);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
};

const loadSvgImage = (dataUrl: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load ornament SVG image'));
    img.src = dataUrl;
  });

let cachedBackdropPatternPromise: Promise<HTMLImageElement | null> | null = null;

const loadBackdropPatternImage = (): Promise<HTMLImageElement | null> => {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (!cachedBackdropPatternPromise) {
    cachedBackdropPatternPromise = new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => {
        cachedBackdropPatternPromise = null;
        resolve(null);
      };
      try {
        img.src = new URL('./assets/art-8-pattern.png', window.location.href).href;
      } catch {
        img.src = './assets/art-8-pattern.png';
      }
    });
  }
  return cachedBackdropPatternPromise;
};

/**
 * Draws the app's signature lotus mandala background pattern (art-8-pattern.png)
 * in `object-cover` framing with theme-harmonized metallic tinting (Safari/iOS-safe).
 */
const drawCoverPatternImage = (
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  options: {
    tintColor?: string;
    alpha: number;
    composite?: GlobalCompositeOperation;
    scaleBoost?: number;
  }
): void => {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  const scale = Math.max(w / iw, h / ih) * (options.scaleBoost ?? 1);
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) / 2;

  let source: CanvasImageSource = img;
  if (options.tintColor) {
    const tintCanvas = document.createElement('canvas');
    tintCanvas.width = iw;
    tintCanvas.height = ih;
    const tctx = tintCanvas.getContext('2d');
    if (tctx) {
      tctx.drawImage(img, 0, 0, iw, ih);
      tctx.globalCompositeOperation = 'source-in';
      tctx.fillStyle = options.tintColor;
      tctx.fillRect(0, 0, iw, ih);
      source = tintCanvas;
    }
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.globalAlpha = options.alpha;
  if (options.composite) {
    ctx.globalCompositeOperation = options.composite;
  }
  ctx.drawImage(source, dx, dy, dw, dh);
  ctx.restore();
};

/**
 * Draws the subtle antique parchment warmth & inset edge sheen matching the app's cards.
 */
const drawCardParchmentSurface = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  palette: ThemeCanvasPalette
): void => {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  if (!palette.isDarkCard) {
    // Gentle warm radial glow in center fading to soft aged parchment perimeter
    const cx = x + w * 0.5;
    const cy = y + h * 0.48;
    const maxR = Math.max(w, h) * 0.68;
    const parchmentGlow = ctx.createRadialGradient(cx, cy, maxR * 0.08, cx, cy, maxR);
    parchmentGlow.addColorStop(0, 'rgba(255, 253, 246, 0.55)');
    parchmentGlow.addColorStop(0.64, 'rgba(246, 236, 214, 0.14)');
    parchmentGlow.addColorStop(1, 'rgba(164, 124, 62, 0.13)');
    ctx.fillStyle = parchmentGlow;
    ctx.fillRect(x, y, w, h);

    // Subtle inset paper edge shading
    const edgeThickness = Math.round(Math.min(w, h) * 0.045);
    const topEdge = ctx.createLinearGradient(x, y, x, y + edgeThickness);
    topEdge.addColorStop(0, 'rgba(138, 98, 42, 0.11)');
    topEdge.addColorStop(1, 'rgba(138, 98, 42, 0)');
    ctx.fillStyle = topEdge;
    ctx.fillRect(x, y, w, edgeThickness);

    const bottomEdge = ctx.createLinearGradient(x, y + h, x, y + h - edgeThickness);
    bottomEdge.addColorStop(0, 'rgba(138, 98, 42, 0.13)');
    bottomEdge.addColorStop(1, 'rgba(138, 98, 42, 0)');
    ctx.fillStyle = bottomEdge;
    ctx.fillRect(x, y + h - edgeThickness, w, edgeThickness);

    const leftEdge = ctx.createLinearGradient(x, y, x + edgeThickness, y);
    leftEdge.addColorStop(0, 'rgba(138, 98, 42, 0.09)');
    leftEdge.addColorStop(1, 'rgba(138, 98, 42, 0)');
    ctx.fillStyle = leftEdge;
    ctx.fillRect(x, y, edgeThickness, h);

    const rightEdge = ctx.createLinearGradient(x + w, y, x + w - edgeThickness, y);
    rightEdge.addColorStop(0, 'rgba(138, 98, 42, 0.09)');
    rightEdge.addColorStop(1, 'rgba(138, 98, 42, 0)');
    ctx.fillStyle = rightEdge;
    ctx.fillRect(x + w - edgeThickness, y, edgeThickness, h);
  } else {
    // Subtle deep midnight manuscript sheen
    const cx = x + w * 0.5;
    const cy = y + h * 0.42;
    const maxR = Math.max(w, h) * 0.65;
    const darkSheen = ctx.createRadialGradient(cx, cy, maxR * 0.05, cx, cy, maxR);
    darkSheen.addColorStop(0, 'rgba(96, 145, 224, 0.08)');
    darkSheen.addColorStop(0.65, 'rgba(18, 30, 54, 0)');
    darkSheen.addColorStop(1, 'rgba(4, 8, 18, 0.24)');
    ctx.fillStyle = darkSheen;
    ctx.fillRect(x, y, w, h);
  }

  ctx.restore();
};

/**
 * Draws the exact distinctive card ornament frame (all 14 ArabesqueOrnament styles)
 * including corner radial glows, crisp vector corners, side finials, top crown medallion
 * with Arabic Ayah numeral, and bottom edge rosette.
 */
const drawCardMatchingOrnamentFrame = async (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  ayahNumberArabic: string,
  theme: ThemeId,
  ornamentStyle: AyahOrnamentStyle,
  palette: ThemeCanvasPalette,
  ornamentPalette: OrnamentPalette
): Promise<void> => {
  const metrics = getShareOrnamentMetrics(w, h, ornamentStyle);

  // 1. Soft illuminated corner glow wash (exact match to AyahEndOrnament radial glows)
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const glowR = Math.max(w, h) * 0.28;
  const cornerPts: Array<[number, number]> = [
    [x, y],
    [x + w, y],
    [x, y + h],
    [x + w, y + h],
  ];
  for (const [cx, cy] of cornerPts) {
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowR);
    grad.addColorStop(0, ornamentPalette.tint);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();

  // 2. Rasterize the exact card vector SVG ornament frame at full native card resolution
  const svgDataUrl = buildShareOrnamentSvgDataUrl({
    width: w,
    height: h,
    styleId: ornamentStyle,
    theme,
    cardFill: palette.cardBgTop,
  });

  try {
    const ornamentImg = await loadSvgImage(svgDataUrl);
    ctx.save();
    ctx.drawImage(ornamentImg, x, y, w, h);
    ctx.restore();
  } catch {
    // Graceful minimal border fallback if browser blocks SVG image decode
    ctx.save();
    ctx.strokeStyle = ornamentPalette.primary;
    ctx.lineWidth = 3.2;
    ctx.strokeRect(
      x + metrics.borderInset,
      y + metrics.borderInset,
      w - metrics.borderInset * 2,
      h - metrics.borderInset * 2
    );
    ctx.restore();
  }

  // 3. Draw Arabic Ayah numeral directly on Canvas inside the top medallion center
  // (using Canvas fillText guarantees the loaded "Amiri" webfont renders crisply)
  ctx.save();
  ctx.fillStyle = ornamentPalette.text;
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const baseNumSize = Math.round(metrics.medallionInnerRadius * 0.96);
  const numFontSize =
    ayahNumberArabic.length >= 3
      ? Math.round(baseNumSize * 0.78)
      : ayahNumberArabic.length === 2
        ? Math.round(baseNumSize * 0.92)
        : baseNumSize;
  ctx.font = `700 ${Math.max(22, numFontSize)}px "Amiri", serif`;
  ctx.fillText(
    ayahNumberArabic,
    x + metrics.crestCenterX,
    y + metrics.crestCenterY + Math.round(metrics.scale * 0.8)
  );
  ctx.restore();
};

const drawOrnamentalDivider = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  halfWidth: number,
  ornamentPalette: OrnamentPalette
): void => {
  ctx.save();
  const grad = ctx.createLinearGradient(cx - halfWidth, y, cx + halfWidth, y);
  grad.addColorStop(0, 'rgba(212, 175, 55, 0)');
  grad.addColorStop(0.24, ornamentPalette.primary);
  grad.addColorStop(0.5, ornamentPalette.accent);
  grad.addColorStop(0.76, ornamentPalette.primary);
  grad.addColorStop(1, 'rgba(212, 175, 55, 0)');

  ctx.strokeStyle = grad;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - halfWidth, y);
  ctx.lineTo(cx - 24, y);
  ctx.moveTo(cx + 24, y);
  ctx.lineTo(cx + halfWidth, y);
  ctx.stroke();

  // Center diamond jewel
  ctx.globalAlpha = 1;
  ctx.fillStyle = ornamentPalette.accent;
  ctx.strokeStyle = ornamentPalette.primary;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx, y - 10);
  ctx.lineTo(cx + 12, y);
  ctx.lineTo(cx, y + 10);
  ctx.lineTo(cx - 12, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = ornamentPalette.jewel;
  ctx.beginPath();
  ctx.arc(cx, y, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

export async function renderAyahShareImage(
  options: AyahImageRenderOptions
): Promise<RenderedAyahImage> {
  await ensureFontsLoaded();

  const ornamentStyle: AyahOrnamentStyle = options.ornamentStyle ?? 'madinah';
  const palette = THEME_PALETTES[options.theme] ?? THEME_PALETTES.midnight;
  const ornamentPalette = getOrnamentPalette(options.theme, ornamentStyle);
  const cleanAyah = sanitizePlainText(options.ayahText);
  const cleanTafsir =
    options.includeTafsir && options.tafsir ? sanitizePlainText(options.tafsir) : '';

  const ayahArabicNum = toArabicDigits(options.ayahNumber);
  const juzArabic = toArabicDigits(options.juz);
  const pageArabic = toArabicDigits(options.pageNumber);

  // Ultra-high-resolution dimensions (2160px crisp retina export)
  const canvasWidth = options.ratio === 'story' ? 1620 : 2160;
  const outerMarginX = options.ratio === 'story' ? 110 : 144;
  const outerMarginY = options.ratio === 'story' ? 168 : 140;
  const cardWidth = canvasWidth - outerMarginX * 2;
  const textMaxWidth = cardWidth - (options.ratio === 'story' ? 236 : 290);

  // Offscreen scratch canvas for accurate font measurement
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) {
    throw new Error('Canvas 2D context is not available');
  }
  mctx.direction = 'rtl';

  const fixedCanvasHeight =
    options.ratio === 'square'
      ? 2160
      : options.ratio === 'story'
        ? 2880
        : null;

  // Dynamic font sizing so short ayahs look grand & long ayahs never clip
  const initialAyahFont =
    options.ratio === 'story'
      ? cleanAyah.length < 90
        ? 86
        : cleanAyah.length < 220
          ? 74
          : 62
      : cleanAyah.length < 85
        ? 106
        : cleanAyah.length < 180
          ? 92
          : cleanAyah.length < 340
            ? 80
            : 68;

  const initialTafsirFont = options.ratio === 'story' ? 38 : 42;

  const topCrestBlockH = options.ratio === 'story' ? 205 : 235;
  const bottomFooterBlockH = options.ratio === 'story' ? 220 : 238;
  const tafsirHeaderGap = cleanTafsir ? 135 : 0;

  let ayahFontSize = initialAyahFont;
  let tafsirFontSize = initialTafsirFont;
  let ayahLines: string[] = [];
  let tafsirLines: string[] = [];
  let ayahLineHeight = 0;
  let tafsirLineHeight = 0;
  let contentHeight = 0;

  const layoutAtSizes = (aSize: number, tSize: number) => {
    mctx.font = `normal ${aSize}px "Uthmanic", "Amiri", serif`;
    const aLines = wrapArabicBalanced(mctx, cleanAyah, textMaxWidth);
    const aLH = Math.round(aSize * 2.12);

    let tLines: string[] = [];
    const tLH = Math.round(tSize * 1.85);
    if (cleanTafsir) {
      mctx.font = `500 ${tSize}px "Tajawal", "Amiri", sans-serif`;
      tLines = wrapArabicBalanced(mctx, cleanTafsir, textMaxWidth - 40);
    }

    const totalContent =
      aLines.length * aLH +
      (tLines.length > 0 ? tafsirHeaderGap + tLines.length * tLH : 0);

    return { aLines, aLH, tLines, tLH, totalContent };
  };

  if (fixedCanvasHeight !== null) {
    const maxCardH = fixedCanvasHeight - outerMarginY * 2;
    const maxContentH = maxCardH - topCrestBlockH - bottomFooterBlockH - 50;

    // Iteratively scale down if needed so even very long ayahs fit cleanly inside 1:1 or 9:16
    for (let attempt = 0; attempt < 22; attempt++) {
      const res = layoutAtSizes(ayahFontSize, tafsirFontSize);
      ayahLines = res.aLines;
      ayahLineHeight = res.aLH;
      tafsirLines = res.tLines;
      tafsirLineHeight = res.tLH;
      contentHeight = res.totalContent;

      if (contentHeight <= maxContentH) break;
      ayahFontSize = Math.max(36, Math.round(ayahFontSize * 0.92));
      tafsirFontSize = Math.max(24, Math.round(tafsirFontSize * 0.92));
    }
  } else {
    const res = layoutAtSizes(ayahFontSize, tafsirFontSize);
    ayahLines = res.aLines;
    ayahLineHeight = res.aLH;
    tafsirLines = res.tLines;
    tafsirLineHeight = res.tLH;
    contentHeight = res.totalContent;
  }

  const cardHeight =
    fixedCanvasHeight !== null
      ? fixedCanvasHeight - outerMarginY * 2
      : Math.max(1380, topCrestBlockH + contentHeight + bottomFooterBlockH + 80);

  const canvasHeight =
    fixedCanvasHeight !== null ? fixedCanvasHeight : cardHeight + outerMarginY * 2;

  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is not available');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1. Rich Radial Luxury Backdrop
  const bgGrad = ctx.createRadialGradient(
    canvasWidth * 0.5,
    canvasHeight * 0.42,
    canvasWidth * 0.08,
    canvasWidth * 0.5,
    canvasHeight * 0.5,
    Math.max(canvasWidth, canvasHeight) * 0.78
  );
  bgGrad.addColorStop(0, palette.bgCenter);
  bgGrad.addColorStop(0.58, palette.bgMid);
  bgGrad.addColorStop(1, palette.bgOuter);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Signature app lotus mandala background image — unified balanced 0.19 opacity across all themes
  const backdropPatternImg = await loadBackdropPatternImage();
  if (backdropPatternImg) {
    const outerPatternStyle =
      options.theme === 'ivory'
        ? { tintColor: undefined, alpha: 0.19, composite: 'multiply' as GlobalCompositeOperation }
        : { tintColor: palette.frameGold, alpha: 0.19, composite: 'screen' as GlobalCompositeOperation };

    drawCoverPatternImage(ctx, backdropPatternImg, 0, 0, canvasWidth, canvasHeight, outerPatternStyle);
  } else {
    drawGeometricWatermark(
      ctx,
      canvasWidth * 0.5,
      canvasHeight * 0.5,
      Math.min(canvasWidth, canvasHeight) * 0.46,
      palette.watermarkColor
    );
  }

  // 2. Elevated Manuscript Card Plate with subtle antique parchment finish
  const cardX = outerMarginX;
  const cardY = outerMarginY;

  ctx.save();
  ctx.shadowColor = palette.shadowColor;
  ctx.shadowBlur = 64;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 22;

  const cardGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardHeight);
  cardGrad.addColorStop(0, palette.cardBgTop);
  cardGrad.addColorStop(1, palette.cardBgBottom);
  ctx.fillStyle = cardGrad;
  ctx.fillRect(cardX, cardY, cardWidth, cardHeight);
  ctx.restore();

  drawCardParchmentSurface(ctx, cardX, cardY, cardWidth, cardHeight, palette);

  // Subtle echo of the lotus mandala on the card plate (ultra-clean behind Ayah calligraphy)
  if (backdropPatternImg) {
    drawCoverPatternImage(ctx, backdropPatternImg, cardX, cardY, cardWidth, cardHeight, {
      tintColor: palette.isDarkCard ? palette.frameGold : undefined,
      alpha: 0.065,
      composite: palette.isDarkCard ? 'screen' : 'multiply',
      scaleBoost: 1.04,
    });
  }

  // 3. Distinctive Card-Matching Illuminated Ornament Frame (all 14 styles)
  await drawCardMatchingOrnamentFrame(
    ctx,
    cardX,
    cardY,
    cardWidth,
    cardHeight,
    ayahArabicNum,
    options.theme,
    ornamentStyle,
    palette,
    ornamentPalette
  );

  // 4. Center Vertical Layout of Ayah (+ Optional Tafsir)
  const availableTop = cardY + topCrestBlockH;
  const availableBottom = cardY + cardHeight - bottomFooterBlockH;
  const availableH = availableBottom - availableTop;
  const startY = availableTop + Math.max(0, (availableH - contentHeight) / 2);

  const centerX = cardX + cardWidth / 2;

  // Draw Quranic Ayah lines in authentic Uthmanic script
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = palette.cardText;
  ctx.font = `normal ${ayahFontSize}px "Uthmanic", "Amiri", serif`;

  let cursorY = startY + ayahLineHeight / 2;
  for (const line of ayahLines) {
    ctx.fillText(line, centerX, cursorY);
    cursorY += ayahLineHeight;
  }
  ctx.restore();

  // Optional Tafsir Section
  if (tafsirLines.length > 0) {
    const dividerY = startY + ayahLines.length * ayahLineHeight + 34;
    drawOrnamentalDivider(
      ctx,
      centerX,
      dividerY,
      Math.min(360, textMaxWidth * 0.32),
      ornamentPalette
    );

    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Tafsir label
    ctx.fillStyle = palette.isDarkCard ? ornamentPalette.accent : ornamentPalette.primary;
    ctx.font = `700 ${Math.round(tafsirFontSize * 0.88)}px "Tajawal", sans-serif`;
    ctx.fillText('التفسير الميسر', centerX, dividerY + 52);

    // Tafsir body lines
    ctx.fillStyle = palette.tafsirText;
    ctx.font = `500 ${tafsirFontSize}px "Tajawal", "Amiri", sans-serif`;
    let tCursorY = dividerY + 104 + tafsirLineHeight / 2;
    for (const tLine of tafsirLines) {
      ctx.fillText(tLine, centerX, tCursorY);
      tCursorY += tafsirLineHeight;
    }
    ctx.restore();
  }

  // 5. Elegant Surah & Page Attribution Footer (comfortably above bottom rosette)
  const footerDividerY = cardY + cardHeight - (options.ratio === 'story' ? 196 : 210);
  drawOrnamentalDivider(
    ctx,
    centerX,
    footerDividerY,
    Math.min(440, cardWidth * 0.28),
    ornamentPalette
  );

  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = palette.isDarkCard ? ornamentPalette.accent : ornamentPalette.text;
  ctx.font = `700 ${options.ratio === 'story' ? 40 : 45}px "Amiri", serif`;
  const primaryAttribution = options.segmentLabel
    ? `سورة ${options.surahName}  ·  آية ${ayahArabicNum}  ·  ${options.segmentLabel}`
    : `سورة ${options.surahName}  ·  آية ${ayahArabicNum}`;
  ctx.fillText(primaryAttribution, centerX, footerDividerY + 54);

  ctx.fillStyle = palette.cardMuted;
  ctx.font = `500 ${options.ratio === 'story' ? 25 : 27}px "Tajawal", sans-serif`;
  const secondaryAttribution = options.readerName
    ? `الجزء ${juzArabic}  ·  صفحة ${pageArabic}  ·  بصوت ${options.readerName}`
    : `الجزء ${juzArabic}  ·  صفحة ${pageArabic}`;
  ctx.fillText(secondaryAttribution, centerX, footerDividerY + 102);
  ctx.restore();

  // Export crisp lossless PNG
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Failed to export PNG blob'));
      },
      'image/png',
      1
    );
  });

  const dataUrl = canvas.toDataURL('image/png', 1);
  const safeSurah = options.surahName.replace(/\s+/g, '-');
  const segSuffix =
    options.segmentIndex !== undefined ? `-مقطع-${options.segmentIndex}` : '';
  const fileName = `سورة-${safeSurah}-آية-${options.ayahNumber}${segSuffix}.png`;

  return {
    dataUrl,
    blob,
    width: canvasWidth,
    height: canvasHeight,
    fileName,
  };
}
