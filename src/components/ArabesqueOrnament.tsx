import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AyahOrnamentStyle, ThemeId } from '../types/quran';

interface ArabesqueOrnamentProps {
  className?: string;
}

/**
 * Crisp theme-adaptive Islamic geometric eight-pointed Rub-el-Hizb rosette.
 * Uses currentColor so it harmonizes seamlessly across Olive, Ivory, Turquoise, Lapis, Burgundy, and Midnight themes.
 */
export const ArabesqueOrnament: React.FC<ArabesqueOrnamentProps> = ({ className = '' }) => {
  return (
    <svg
      viewBox="0 0 400 400"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <g stroke="currentColor" strokeWidth="1" opacity="0.55">
        <circle cx="200" cy="200" r="184" strokeDasharray="3 5" />
        <circle cx="200" cy="200" r="168" />
        <circle cx="200" cy="200" r="126" strokeDasharray="2 4" />
        <circle cx="200" cy="200" r="76" />
        <rect x="82" y="82" width="236" height="236" />
        <rect x="82" y="82" width="236" height="236" transform="rotate(45 200 200)" />
        <rect x="116" y="116" width="168" height="168" transform="rotate(22.5 200 200)" opacity="0.65" />
        <rect x="116" y="116" width="168" height="168" transform="rotate(67.5 200 200)" opacity="0.65" />
        {[0, 45, 90, 135].map((angle) => (
          <line
            key={angle}
            x1="200"
            y1="26"
            x2="200"
            y2="374"
            transform={`rotate(${angle} 200 200)`}
            opacity="0.35"
          />
        ))}
        {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
          <path
            key={`petal-${angle}`}
            d="M200 32 C214 68 214 96 200 124 C186 96 186 68 200 32 Z"
            transform={`rotate(${angle} 200 200)`}
            opacity="0.5"
          />
        ))}
      </g>
    </svg>
  );
};

export const CornerFiligree: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 28 28"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    <path
      d="M2 26V8C2 4.68629 4.68629 2 8 2H26"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
    />
    <path
      d="M6 22V10C6 7.79086 7.79086 6 10 6H22"
      stroke="currentColor"
      strokeWidth="0.75"
      opacity="0.55"
    />
    <circle cx="8" cy="8" r="1.5" fill="currentColor" opacity="0.7" />
  </svg>
);

export interface OrnamentPalette {
  primary: string;
  accent: string;
  jewel: string;
  tint: string;
  rosetteBg: string;
  text: string;
}

/**
 * Eight exclusive, museum-authentic historical pigment palettes — ZERO shared palettes
 * between styles — harmoniously calibrated for both Midnight dark cards and illuminated paper cards.
 */
export const getOrnamentPalette = (
  theme: ThemeId,
  styleId: AyahOrnamentStyle
): OrnamentPalette => {
  const isDark = theme === 'midnight';

  switch (styleId) {
    case 'ottoman':
      // Iznik Turquoise Ceramic + Imperial Ottoman Gold + Coral Ruby accent
      return isDark
        ? {
            primary: '#2dd4bf',
            accent: '#f5c451',
            jewel: '#fb7185',
            tint: 'rgba(45, 212, 191, 0.13)',
            rosetteBg: 'rgba(20, 184, 166, 0.22)',
            text: '#fef08a',
          }
        : {
            primary: '#0e7474',
            accent: '#c59219',
            jewel: '#be123c',
            tint: 'rgba(14, 116, 116, 0.1)',
            rosetteBg: 'rgba(14, 116, 116, 0.12)',
            text: '#0d5959',
          };

    case 'andalusi':
      // Alhambra Terracotta Ochre + Warm Gold + Nasrid Emerald jewel
      return isDark
        ? {
            primary: '#fb923c',
            accent: '#fcd34d',
            jewel: '#34d399',
            tint: 'rgba(251, 146, 60, 0.12)',
            rosetteBg: 'rgba(234, 88, 12, 0.2)',
            text: '#fde68a',
          }
        : {
            primary: '#9a3412',
            accent: '#c8921c',
            jewel: '#0f766e',
            tint: 'rgba(154, 52, 18, 0.09)',
            rosetteBg: 'rgba(154, 52, 18, 0.11)',
            text: '#7c2d12',
          };

    case 'persian_tazhib':
      // Royal Ultramarine Lapis Lazuli + 24k Saffron Gold + Sky Cobalt
      return isDark
        ? {
            primary: '#60a5fa',
            accent: '#fbbf24',
            jewel: '#93c5fd',
            tint: 'rgba(59, 130, 246, 0.15)',
            rosetteBg: 'rgba(37, 99, 235, 0.24)',
            text: '#fde68a',
          }
        : {
            primary: '#1d4691',
            accent: '#c79318',
            jewel: '#2563eb',
            tint: 'rgba(29, 70, 145, 0.1)',
            rosetteBg: 'rgba(29, 70, 145, 0.13)',
            text: '#173672',
          };

    case 'mamluk':
      // Royal Cairo Burnished Bronze + Antique Gold + Deep Teal Enamel
      return isDark
        ? {
            primary: '#e5a94c',
            accent: '#fde08d',
            jewel: '#38bdf8',
            tint: 'rgba(229, 169, 76, 0.13)',
            rosetteBg: 'rgba(180, 118, 30, 0.22)',
            text: '#fef3c7',
          }
        : {
            primary: '#7c4a12',
            accent: '#c28d22',
            jewel: '#0e6b7c',
            tint: 'rgba(124, 74, 18, 0.09)',
            rosetteBg: 'rgba(194, 141, 34, 0.15)',
            text: '#5c350a',
          };

    case 'damascene':
      // Damascene Botanical Emerald-Sage + Warm Brass Gold + Blossom Rose
      return isDark
        ? {
            primary: '#4ade80',
            accent: '#facc15',
            jewel: '#86efac',
            tint: 'rgba(74, 222, 128, 0.11)',
            rosetteBg: 'rgba(22, 163, 74, 0.2)',
            text: '#dcfce7',
          }
        : {
            primary: '#235d42',
            accent: '#b88b22',
            jewel: '#3b8b65',
            tint: 'rgba(35, 93, 66, 0.09)',
            rosetteBg: 'rgba(35, 93, 66, 0.12)',
            text: '#17422e',
          };

    case 'kufic':
      // Architectural Obsidian-Slate + Burnished Gold + Azure Ceramic Tile
      return isDark
        ? {
            primary: '#cbd5e1',
            accent: '#f5c451',
            jewel: '#38bdf8',
            tint: 'rgba(148, 163, 184, 0.11)',
            rosetteBg: 'rgba(56, 189, 248, 0.16)',
            text: '#f1f5f9',
          }
        : {
            primary: '#2c3a4f',
            accent: '#b88820',
            jewel: '#0284c7',
            tint: 'rgba(44, 58, 79, 0.08)',
            rosetteBg: 'rgba(44, 58, 79, 0.1)',
            text: '#1e293b',
          };

    case 'crescent_arch':
      // Imperial Plum-Amethyst + Warm Mosque-Lantern Gold + Rose Pearl
      return isDark
        ? {
            primary: '#c084fc',
            accent: '#fbbf24',
            jewel: '#f0abfc',
            tint: 'rgba(192, 132, 252, 0.12)',
            rosetteBg: 'rgba(147, 51, 234, 0.2)',
            text: '#f5d0fe',
          }
        : {
            primary: '#641e52',
            accent: '#c5901d',
            jewel: '#9333ea',
            tint: 'rgba(100, 30, 82, 0.09)',
            rosetteBg: 'rgba(100, 30, 82, 0.12)',
            text: '#4c143d',
          };

    case 'madinah':
    default:
      // Theme-harmonized Imperial Madinah Mushaf Gold & Deep Manuscript Ink
      if (isDark) {
        return {
          primary: '#e8c156',
          accent: '#f8e096',
          jewel: '#d49e2a',
          tint: 'rgba(232, 193, 86, 0.12)',
          rosetteBg: 'rgba(232, 193, 86, 0.18)',
          text: '#fef0b8',
        };
      }
      if (theme === 'turquoise') {
        return {
          primary: '#085b61',
          accent: '#c89b2c',
          jewel: '#0e7d82',
          tint: 'rgba(8, 91, 97, 0.09)',
          rosetteBg: 'rgba(200, 155, 44, 0.16)',
          text: '#06484d',
        };
      }
      if (theme === 'lapis') {
        return {
          primary: '#163570',
          accent: '#c89c2e',
          jewel: '#2352a6',
          tint: 'rgba(22, 53, 112, 0.09)',
          rosetteBg: 'rgba(200, 156, 46, 0.16)',
          text: '#102857',
        };
      }
      if (theme === 'burgundy') {
        return {
          primary: '#641d35',
          accent: '#c9982c',
          jewel: '#8a2748',
          tint: 'rgba(100, 29, 53, 0.09)',
          rosetteBg: 'rgba(201, 152, 44, 0.16)',
          text: '#4c1427',
        };
      }
      if (theme === 'ivory') {
        return {
          primary: '#7c5514',
          accent: '#be8c22',
          jewel: '#2a4a33',
          tint: 'rgba(124, 85, 20, 0.09)',
          rosetteBg: 'rgba(190, 140, 34, 0.16)',
          text: '#583b0c',
        };
      }
      return {
        primary: '#1f402e',
        accent: '#c89a24',
        jewel: '#9e7518',
        tint: 'rgba(31, 64, 46, 0.09)',
        rosetteBg: 'rgba(200, 154, 36, 0.17)',
        text: '#183425',
      };
  }
};

/**
 * High-craftsmanship museum-grade Corner Artworks in an 80×80 coordinate space.
 * Strictly engineered to stay within the outer safe perimeter (apex <= 28px, arms <= 12px)
 * so Quranic text NEVER collides while delivering true illuminated-manuscript richness.
 * Shared 1:1 between live cards and high-resolution share image SVG rasterization.
 */
const CornerArtworkPaths: React.FC<{
  styleId: AyahOrnamentStyle;
  palette: OrnamentPalette;
}> = ({ styleId, palette }) => {
  const { primary, accent, jewel, rosetteBg } = palette;

  switch (styleId) {
    case 'ottoman':
      // Imperial Ottoman Iznik Rumi Cloud-Collar + Stylized Tulip (لاله) + Jeweled Pearls
      return (
        <>
          {/* Outer scalloped structural border */}
          <path d="M3 76 V20 C3 10.5 10.5 3 20 3 H76" stroke={primary} strokeWidth="1.9" strokeLinecap="round" />
          <path d="M7.5 70 V21 C7.5 13.5 13.5 7.5 21 7.5 H70" stroke={accent} strokeWidth="0.9" strokeLinecap="round" opacity="0.85" />
          {/* Illuminated Ottoman Cloud-Collar Spandrel */}
          <path
            d="M3 3 H29 C25 8 22 12 20 15 C18 16 16 18 15 20 C12 22 8 25 3 29 Z"
            fill={primary}
            fillOpacity="0.2"
            stroke={primary}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          {/* Stylized Ottoman Tulip (لاله) nestled diagonally at corner */}
          <path
            d="M6 6 C11 5.5 16.5 7.5 20 12 C16 13.5 13.5 16 12 20 C7.5 16.5 5.5 11 6 6 Z"
            fill={accent}
            fillOpacity="0.45"
            stroke={primary}
            strokeWidth="0.95"
          />
          <path
            d="M9 9 C13.5 9.5 16 11.5 17.5 14.5 C14.5 14.5 14.5 14.5 14.5 17.5 C11.5 16 9.5 13.5 9 9 Z"
            fill={jewel}
            fillOpacity="0.55"
          />
          <circle cx="11.5" cy="11.5" r="2.1" fill={accent} stroke={primary} strokeWidth="0.8" />
          {/* Rumi split-leaf scroll arms + alternating gold/ruby Iznik pearls */}
          <path d="M29 3 C34 9.5 41 9.5 46 3 C51 9.5 58 9.5 63 3" stroke={primary} strokeWidth="1.1" fill={rosetteBg} />
          <path d="M3 29 C9.5 34 9.5 41 3 46 C9.5 51 9.5 58 3 63" stroke={primary} strokeWidth="1.1" fill={rosetteBg} />
          {[37.5, 54.5, 70].map((p, i) => (
            <React.Fragment key={p}>
              <circle cx={p} cy="5.5" r={i === 2 ? 1.5 : 1.75} fill={i === 1 ? jewel : accent} stroke={primary} strokeWidth="0.55" />
              <circle cx="5.5" cy={p} r={i === 2 ? 1.5 : 1.75} fill={i === 1 ? jewel : accent} stroke={primary} strokeWidth="0.55" />
            </React.Fragment>
          ))}
        </>
      );

    case 'andalusi':
      // Alhambra Interlaced Multifoil Horseshoe Arches + 12-Point Nasrid Corner Star
      return (
        <>
          {/* Outer frame with lobed Alhambra arch frieze */}
          <path d="M3 76 V3 H76" stroke={primary} strokeWidth="1.6" />
          <path
            d="M3 74 C9.5 70 9.5 63 3 59 C9.5 55 9.5 48 3 44 C9.5 40 9.5 33 3 29 C11 26 26 11 29 3 C33 9.5 40 9.5 44 3 C48 9.5 55 9.5 59 3 C63 9.5 70 9.5 74 3"
            stroke={primary}
            strokeWidth="1.25"
            fill={rosetteBg}
            strokeLinejoin="round"
          />
          {/* Inner Alhambra lacework scallops */}
          <path
            d="M27 8 C33 13 40 13 46 8 C52 13 59 13 65 8"
            stroke={accent}
            strokeWidth="0.9"
            strokeLinecap="round"
          />
          <path
            d="M8 27 C13 33 13 40 8 46 C13 52 13 59 8 65"
            stroke={accent}
            strokeWidth="0.9"
            strokeLinecap="round"
          />
          {/* 8+4 Pointed Nasrid Star tucked inside corner spandrel */}
          <g transform="translate(13, 13)">
            {[0, 30, 60].map((deg) => (
              <rect
                key={deg}
                x="-6.2"
                y="-6.2"
                width="12.4"
                height="12.4"
                rx="0.8"
                transform={`rotate(${deg})`}
                fill={accent}
                fillOpacity="0.22"
                stroke={primary}
                strokeWidth="0.85"
              />
            ))}
            <circle cx="0" cy="0" r="3.4" fill={jewel} stroke={accent} strokeWidth="0.85" />
          </g>
          {/* Jewel dots inside arch cusps */}
          {[36.5, 51.5, 66.5].map((p) => (
            <React.Fragment key={p}>
              <circle cx={p} cy="5.6" r="1.35" fill={accent} />
              <circle cx="5.6" cy={p} r="1.35" fill={accent} />
            </React.Fragment>
          ))}
        </>
      );

    case 'persian_tazhib':
      // Royal Persian Lapis & Gold Quarter-Shamsa Sunburst + Lotus Lobes + Cloud-Band Vines
      return (
        <>
          <path d="M3 76 V18 C3 9.7 9.7 3 18 3 H76" stroke={primary} strokeWidth="1.9" strokeLinecap="round" />
          <path d="M8 70 V20 C8 13.4 13.4 8 20 8 H70" stroke={accent} strokeWidth="1.05" opacity="0.9" />
          {/* Lapis-filled scalloped Quarter-Shamsa Dome */}
          <path
            d="M3 3 H31 C28.5 8 29 12.5 24.5 15.5 C21.5 18 18 21.5 15.5 24.5 C12.5 29 8 28.5 3 31 Z"
            fill={primary}
            fillOpacity="0.26"
            stroke={primary}
            strokeWidth="1.2"
          />
          {/* Inner gilded sunburst rays */}
          <path
            d="M3 3 H21 C19.5 9.5 16.5 14 13 16.5 C10 18.5 7 20 3 21 Z"
            fill={accent}
            fillOpacity="0.48"
            stroke={accent}
            strokeWidth="0.8"
          />
          <path
            d="M4 4 L25 9 M4 4 L21 15 M4 4 L15 21 M4 4 L9 25"
            stroke={accent}
            strokeWidth="0.95"
            strokeLinecap="round"
          />
          <circle cx="9.5" cy="9.5" r="2.6" fill={primary} stroke={accent} strokeWidth="1.1" />
          {/* Flowing golden Tazhib cloud-band (Tchi) filigree along both arms */}
          <path
            d="M33 5.5 C38 1.5 43 9.5 48 5.5 C53 1.5 58 9.5 63 5.5 C67 2.5 71 7 74 5.5"
            stroke={accent}
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <path
            d="M5.5 33 C1.5 38 9.5 43 5.5 48 C1.5 53 9.5 58 5.5 63 C2.5 67 7 71 5.5 74"
            stroke={accent}
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          {[40.5, 55.5, 70].map((p) => (
            <React.Fragment key={p}>
              <circle cx={p} cy="5.5" r="1.4" fill={jewel} />
              <circle cx="5.5" cy={p} r="1.4" fill={jewel} />
            </React.Fragment>
          ))}
        </>
      );

    case 'mamluk':
      // Royal Cairo Mamluk Chamfered Double-Bevel + Braided Girih Strapwork + 8-Point Brass Star
      return (
        <>
          {/* Bold chamfered outer architectural frame */}
          <path d="M3 76 V20 L20 3 H76" stroke={primary} strokeWidth="2.1" strokeLinejoin="miter" />
          <path d="M9 71 V22.5 L22.5 9 H71" stroke={accent} strokeWidth="1.1" />
          {/* Corner triangle gold inlay */}
          <path d="M3 3 H17 L3 17 Z" fill={accent} fillOpacity="0.34" stroke={primary} strokeWidth="1.1" />
          <circle cx="7.5" cy="7.5" r="1.6" fill={jewel} />
          {/* Interlaced 8-pointed Mamluk star nested in chamfer */}
          <g transform="translate(17.5, 17.5)">
            <rect x="-6.2" y="-6.2" width="12.4" height="12.4" fill={rosetteBg} stroke={primary} strokeWidth="1.15" />
            <rect
              x="-6.2"
              y="-6.2"
              width="12.4"
              height="12.4"
              transform="rotate(45)"
              fill={rosetteBg}
              stroke={primary}
              strokeWidth="1.15"
            />
            <circle cx="0" cy="0" r="2.7" fill={accent} stroke={primary} strokeWidth="0.85" />
          </g>
          {/* Braided Mamluk geometric strapwork blocks along top & left arms */}
          {[28, 42, 56].map((p) => (
            <React.Fragment key={p}>
              <path
                d={`M${p} 3 L${p + 5} 6 L${p + 10} 3 L${p + 5} 9 Z`}
                fill={rosetteBg}
                stroke={primary}
                strokeWidth="0.95"
              />
              <circle cx={p + 5} cy="6" r="1.1" fill={jewel} />
              <path
                d={`M3 ${p} L6 ${p + 5} L3 ${p + 10} L9 ${p + 5} Z`}
                fill={rosetteBg}
                stroke={primary}
                strokeWidth="0.95"
              />
              <circle cx="6" cy={p + 5} r="1.1" fill={jewel} />
            </React.Fragment>
          ))}
        </>
      );

    case 'damascene':
      // Damascene Botanical Islimi Vine Scroll + Split-Palmette Leaves + Jasmine Buds
      return (
        <>
          {/* Undulating botanical stem vine */}
          <path
            d="M5 75 C2 61 10 50 5 38 C1.5 28 5 16 13.5 10 C22 4 33 8 44 5 C55 2 64 9 75 5"
            stroke={primary}
            strokeWidth="1.55"
            strokeLinecap="round"
          />
          <path
            d="M8.5 68 C7 58 11 49 8.5 40 C6.5 31 9.5 21 16 15.5 C23 10 34 11 44 8.5 C54 6.5 62 10 69 8.5"
            stroke={accent}
            strokeWidth="0.85"
            strokeLinecap="round"
            opacity="0.8"
          />
          {/* Corner Twin Split-Palmette Botanical Crown (أوراق إسليمي مشقوقة) */}
          <path
            d="M7 7 C15 4 22 8 22 16 C14 17 8 13 7 7 Z"
            fill={primary}
            fillOpacity="0.22"
            stroke={primary}
            strokeWidth="1.1"
          />
          <path
            d="M7 7 C4 15 8 22 16 22 C17 14 13 8 7 7 Z"
            fill={accent}
            fillOpacity="0.3"
            stroke={primary}
            strokeWidth="1.1"
          />
          <circle cx="11.5" cy="11.5" r="2.3" fill={jewel} stroke={accent} strokeWidth="0.9" />
          {/* Alternating botanical leaves & golden jasmine buds along arms */}
          {[28, 46, 62].map((p, idx) => (
            <React.Fragment key={p}>
              <path
                d={`M${p} 6 C${p + 4} 1.5 ${p + 10} 2 ${p + 13} 6 C${p + 9} 9.5 ${p + 3} 9 ${p} 6 Z`}
                fill={idx % 2 === 0 ? rosetteBg : accent}
                fillOpacity={idx % 2 === 0 ? 0.85 : 0.3}
                stroke={primary}
                strokeWidth="0.9"
              />
              <circle cx={p + 6.5} cy="5.5" r="1.1" fill={accent} />
              <path
                d={`M6 ${p} C1.5 ${p + 4} 2 ${p + 10} 6 ${p + 13} C9.5 ${p + 9} 9 ${p + 3} 6 ${p} Z`}
                fill={idx % 2 === 0 ? rosetteBg : accent}
                fillOpacity={idx % 2 === 0 ? 0.85 : 0.3}
                stroke={primary}
                strokeWidth="0.9"
              />
              <circle cx="5.5" cy={p + 6.5} r="1.1" fill={accent} />
            </React.Fragment>
          ))}
        </>
      );

    case 'kufic':
      // Architectural Square Kufic (كوفي مربّع) Interlocking Fretwork + Stepped Mosaic Key
      return (
        <>
          {/* Outer architectural Kufic L-terrace */}
          <path
            d="M3 76 V3 H76 M3 19 H19 V3 M9 70 V9 H70 M19 19 H26 V9 M19 19 V26 H9"
            stroke={primary}
            strokeWidth="1.75"
            strokeLinecap="square"
            strokeLinejoin="miter"
          />
          {/* Nested golden mosaic tesserae */}
          <rect x="6" y="6" width="9.5" height="9.5" fill={accent} fillOpacity="0.35" stroke={primary} strokeWidth="1" />
          <rect x="9" y="9" width="3.5" height="3.5" fill={jewel} />
          {/* Authentic Square Kufic spiral key repeats along top & left arms */}
          {[30, 44, 58].map((p) => (
            <React.Fragment key={p}>
              <path
                d={`M${p} 3 V9 H${p + 9} V5.5 H${p + 4} V7`}
                stroke={accent}
                strokeWidth="1.2"
                strokeLinecap="square"
              />
              <rect x={p + 11} y="4.5" width="2.5" height="2.5" fill={jewel} />
              <path
                d={`M3 ${p} H9 V${p + 9} H5.5 V${p + 4} H7`}
                stroke={accent}
                strokeWidth="1.2"
                strokeLinecap="square"
              />
              <rect x="4.5" y={p + 11} width="2.5" height="2.5" fill={jewel} />
            </React.Fragment>
          ))}
        </>
      );

    case 'crescent_arch':
      // Illuminated Pointed Mihrab Arch Spandrel + Crescent Moon & 8-Ray Morning Star
      return (
        <>
          {/* Pointed Islamic arch corner transition */}
          <path d="M3 76 V25 C3 14 10 8 18 3 H76" stroke={primary} strokeWidth="1.75" strokeLinecap="round" />
          <path d="M8 70 V26 C8 17.5 14 12 20.5 8 H70" stroke={accent} strokeWidth="0.95" />
          {/* Mihrab Corner Niche enclosing Crescent & Star */}
          <path
            d="M3 3 C14 3 21 8.5 23.5 23.5 C8.5 21 3 14 3 3 Z"
            fill={primary}
            fillOpacity="0.22"
            stroke={primary}
            strokeWidth="1.2"
          />
          {/* Crisp Crescent Moon */}
          <path
            d="M14 7.5 A4.6 4.6 0 1 0 14 16.5 A3.5 3.5 0 1 1 14 7.5 Z"
            fill={accent}
          />
          {/* 4-point radiant morning star inside crescent embrace */}
          <path d="M15.8 9.8 L16.5 11.3 L18 12 L16.5 12.7 L15.8 14.2 L15.1 12.7 L13.6 12 L15.1 11.3 Z" fill={jewel} />
          {/* Delicate miniature Mihrab arcade scallops along both arms */}
          {[28, 43, 58].map((p) => (
            <React.Fragment key={p}>
              <path d={`M${p} 3 Q${p + 5} 10 ${p + 10} 3`} stroke={primary} strokeWidth="1.05" fill={rosetteBg} />
              <circle cx={p + 5} cy="5.2" r="1.2" fill={accent} />
              <path d={`M3 ${p} Q10 ${p + 5} 3 ${p + 10}`} stroke={primary} strokeWidth="1.05" fill={rosetteBg} />
              <circle cx="5.2" cy={p + 5} r="1.2" fill={accent} />
            </React.Fragment>
          ))}
        </>
      );

    case 'madinah':
    default:
      // Imperial Madinah Mushaf Illumination: Layered Gold-Leaf Rumi Spandrel + Filigree Scrollwork
      return (
        <>
          <path d="M3 76 V18 C3 9.7 9.7 3 18 3 H76" stroke={primary} strokeWidth="1.75" strokeLinecap="round" />
          <path d="M8 69 V19.5 C8 13.2 13.2 8 19.5 8 H69" stroke={accent} strokeWidth="1" strokeLinecap="round" opacity="0.9" />
          {/* Multi-petal illuminated corner spandrel (لوزة ركنية مذهبة) */}
          <path
            d="M4 4 C13 4 19.5 7.5 23 13 C18 13.5 13.5 18 13 23 C7.5 19.5 4 13 4 4 Z"
            fill={accent}
            fillOpacity="0.34"
            stroke={primary}
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
          <path
            d="M7.5 7.5 C12.5 8 16 10.5 17.5 14 C14 14 14 14 14 17.5 C10.5 16 8 12.5 7.5 7.5 Z"
            fill={primary}
            fillOpacity="0.22"
            stroke={accent}
            strokeWidth="0.85"
          />
          <path d="M12.5 12.5 L18 14.5 L15.5 15.5 L14.5 18 Z" fill={primary} opacity="0.9" />
          <circle cx="10.5" cy="10.5" r="1.8" fill={accent} stroke={primary} strokeWidth="0.7" />
          {/* Classic Mushaf marginal wave scroll & triple gold pearls */}
          <path
            d="M28 3 C33 7.5 40 7.5 45 3 C50 7.5 57 7.5 62 3"
            stroke={primary}
            strokeWidth="1.1"
            strokeLinecap="round"
            opacity="0.8"
          />
          <path
            d="M3 28 C7.5 33 7.5 40 3 45 C7.5 50 7.5 57 3 62"
            stroke={primary}
            strokeWidth="1.1"
            strokeLinecap="round"
            opacity="0.8"
          />
          {[36.5, 53.5, 69].map((p) => (
            <React.Fragment key={p}>
              <circle cx={p} cy="4.5" r="1.35" fill={accent} />
              <circle cx="4.5" cy={p} r="1.35" fill={accent} />
            </React.Fragment>
          ))}
        </>
      );
  }
};

/**
 * 8 Distinct Corner Motifs (full museum-grade 80×80 version for End-of-Ayah cards,
 * and a bespoke calm 40×40 matching signature for regular non-end cards).
 */
const CornerStyleSvg: React.FC<{
  styleId: AyahOrnamentStyle;
  palette: OrnamentPalette;
  subtle?: boolean;
  className?: string;
}> = ({ styleId, palette, subtle = false, className = '' }) => {
  const { primary, accent, jewel, rosetteBg } = palette;

  if (subtle) {
    switch (styleId) {
      case 'ottoman':
        return (
          <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
            <path d="M2 36 V11 C2 6 6 2 11 2 H36" stroke={primary} strokeWidth="1.25" opacity="0.65" strokeLinecap="round" />
            <path d="M4.5 4.5 C9.5 4.5 13 7.5 13 13 C7.5 13 4.5 9.5 4.5 4.5 Z" fill={rosetteBg} stroke={accent} strokeWidth="0.9" />
            <circle cx="8" cy="8" r="1.3" fill={jewel} opacity="0.75" />
            <circle cx="22" cy="2.5" r="1.1" fill={accent} opacity="0.7" />
            <circle cx="2.5" cy="22" r="1.1" fill={accent} opacity="0.7" />
          </svg>
        );
      case 'andalusi':
        return (
          <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
            <path d="M2 36 V2 H36" stroke={primary} strokeWidth="1.15" opacity="0.6" />
            <path d="M2 24 C7 21 7 15 2 12 C9 10 10 9 12 2 C15 7 21 7 24 2" stroke={primary} strokeWidth="1" fill={rosetteBg} opacity="0.75" />
            <circle cx="7.5" cy="7.5" r="1.6" fill={accent} opacity="0.8" />
          </svg>
        );
      case 'persian_tazhib':
        return (
          <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
            <path d="M2 36 V11 C2 6 6 2 11 2 H36" stroke={primary} strokeWidth="1.2" opacity="0.65" />
            <path d="M2.5 2.5 H16 C14 9 9 14 2.5 16 Z" fill={rosetteBg} stroke={accent} strokeWidth="0.85" />
            <path d="M3 3 L12 7 M3 3 L7 12" stroke={accent} strokeWidth="0.8" opacity="0.75" />
          </svg>
        );
      case 'mamluk':
        return (
          <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
            <path d="M2 36 V10 L10 2 H36" stroke={primary} strokeWidth="1.35" opacity="0.65" />
            <path d="M5.5 32 V12 L12 5.5 H32" stroke={accent} strokeWidth="0.75" opacity="0.6" />
            <path d="M9.5 4.5 L13.5 9.5 L9.5 14.5 L4.5 9.5 Z" fill={rosetteBg} stroke={primary} strokeWidth="0.85" />
          </svg>
        );
      case 'damascene':
        return (
          <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
            <path d="M3 36 C2 26 4 15 9 9 C15 4 26 2 36 3" stroke={primary} strokeWidth="1.2" opacity="0.62" strokeLinecap="round" />
            <path d="M6 6 C12 4.5 15 8 14 14 C8 15 4.5 12 6 6 Z" fill={accent} fillOpacity="0.25" stroke={primary} strokeWidth="0.85" />
            <circle cx="9.5" cy="9.5" r="1.2" fill={jewel} opacity="0.8" />
          </svg>
        );
      case 'kufic':
        return (
          <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
            <path d="M2 36 V2 H36 M2 12 H12 V2" stroke={primary} strokeWidth="1.25" opacity="0.65" strokeLinecap="square" />
            <rect x="4.5" y="4.5" width="4.5" height="4.5" fill={accent} fillOpacity="0.45" stroke={primary} strokeWidth="0.75" />
          </svg>
        );
      case 'crescent_arch':
        return (
          <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
            <path d="M2 36 V13 C2 7 6.5 3.5 12 2 H36" stroke={primary} strokeWidth="1.2" opacity="0.64" strokeLinecap="round" />
            <path d="M9 5.5 A3.1 3.1 0 1 0 9 11.5 A2.3 2.3 0 1 1 9 5.5 Z" fill={accent} opacity="0.85" />
          </svg>
        );
      case 'madinah':
      default:
        return (
          <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
            <path d="M2 35 V10 C2 5.6 5.6 2 10 2 H35" stroke={primary} strokeWidth="1.2" opacity="0.62" strokeLinecap="round" />
            <path d="M5.5 28 V11 C5.5 7.9 7.9 5.5 11 5.5 H28" stroke={accent} strokeWidth="0.75" opacity="0.6" />
            <path d="M4 4 C9 4 12 7 12 12 C7 12 4 9 4 4 Z" fill={accent} fillOpacity="0.28" stroke={primary} strokeWidth="0.75" />
          </svg>
        );
    }
  }

  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <CornerArtworkPaths styleId={styleId} palette={palette} />
    </svg>
  );
};

const getSideFinialViewBox = (styleId: AyahOrnamentStyle): { w: number; h: number } => {
  if (styleId === 'crescent_arch') return { w: 22, h: 80 };
  if (styleId === 'damascene' || styleId === 'persian_tazhib') return { w: 20, h: 76 };
  return { w: 20, h: 72 };
};

/**
 * Eight completely bespoke Side Marginal Finials (حلية جانبية) — zero recycled silhouettes.
 */
const SideFinialPaths: React.FC<{
  styleId: AyahOrnamentStyle;
  palette: OrnamentPalette;
}> = ({ styleId, palette }) => {
  const { primary, accent, jewel, rosetteBg } = palette;

  switch (styleId) {
    case 'crescent_arch':
      // Authentic Suspended Mosque Lamp (قنديل معلق) on fine chain
      return (
        <>
          <line x1="9" y1="3" x2="9" y2="20" stroke={primary} strokeWidth="1.15" />
          <circle cx="9" cy="12" r="1.4" fill={accent} />
          <path d="M6 20 H12 L10.5 24 H7.5 Z" fill={accent} stroke={primary} strokeWidth="0.8" />
          <path
            d="M9 24 C14.5 28 17 34 16.5 41 C16 47.5 13 53 9 57 C5 53 2 47.5 1.5 41 C1 34 3.5 28 9 24 Z"
            fill={rosetteBg}
            stroke={primary}
            strokeWidth="1.25"
          />
          <circle cx="9" cy="40" r="3.4" fill={accent} fillOpacity="0.72" />
          <circle cx="9" cy="40" r="1.4" fill={jewel} />
          <line x1="9" y1="57" x2="9" y2="71" stroke={accent} strokeWidth="1.05" />
          <path d="M9 71 L11.5 74.5 L9 78 L6.5 74.5 Z" fill={primary} />
        </>
      );

    case 'ottoman':
      // Ottoman Stylized Tulip Bud & Rumi Palmette Marginal Finial
      return (
        <>
          <path
            d="M2 5 V21 C7 24 15 29 15 36 C15 43 7 48 2 51 V67"
            stroke={primary}
            strokeWidth="1.3"
            fill={rosetteBg}
          />
          <path
            d="M4 28 C9 29 12 32 13 36 C12 40 9 43 4 44 C6.5 40 6.5 32 4 28 Z"
            fill={accent}
            fillOpacity="0.5"
            stroke={primary}
            strokeWidth="0.85"
          />
          <circle cx="8.5" cy="36" r="2.2" fill={jewel} stroke={accent} strokeWidth="0.7" />
          <circle cx="17.5" cy="36" r="1.4" fill={accent} />
          <circle cx="2" cy="4" r="1.3" fill={accent} />
          <circle cx="2" cy="68" r="1.3" fill={accent} />
        </>
      );

    case 'andalusi':
      // Multifoil Alhambra Scalloped Arch Marginal Finial
      return (
        <>
          <path
            d="M2 6 V18 C8 20 8 26 4 29 C11 31 15 33 15 36 C15 39 11 41 4 43 C8 46 8 52 2 54 V66"
            stroke={primary}
            strokeWidth="1.25"
            fill={rosetteBg}
          />
          <path d="M4 31 L11 36 L4 41 Z" fill={accent} fillOpacity="0.48" stroke={primary} strokeWidth="0.8" />
          <circle cx="17.5" cy="36" r="1.5" fill={jewel} />
          <circle cx="5.5" cy="23.5" r="1.15" fill={accent} />
          <circle cx="5.5" cy="48.5" r="1.15" fill={accent} />
        </>
      );

    case 'persian_tazhib':
      // Radiant Half-Shamsa Sunburst Marginal Medallion
      return (
        <>
          <path
            d="M2 6 V20 C6 21 9 24 10 27 C14 29 16.5 33 16.5 38 C16.5 43 14 47 10 49 C9 52 6 55 2 56 V70"
            stroke={primary}
            strokeWidth="1.3"
            fill={primary}
            fillOpacity="0.2"
          />
          <path d="M2 38 L14 31 M2 38 L15.5 38 M2 38 L14 45" stroke={accent} strokeWidth="1" strokeLinecap="round" />
          <circle cx="6.5" cy="38" r="2.8" fill={accent} stroke={primary} strokeWidth="0.85" />
          <circle cx="18.2" cy="38" r="1.35" fill={jewel} />
        </>
      );

    case 'mamluk':
      // Pointed Hexagonal Mamluk Brass Strapwork Marginal Cartouche
      return (
        <>
          <path d="M2 6 V20 L15 29 V43 L2 52 V66" stroke={primary} strokeWidth="1.45" fill={rosetteBg} />
          <path d="M4.5 24 L11.5 30 V42 L4.5 48" stroke={accent} strokeWidth="1" />
          <path d="M7.5 32 L11 36 L7.5 40 L4 36 Z" fill={jewel} stroke={accent} strokeWidth="0.7" />
          <circle cx="17.5" cy="36" r="1.35" fill={primary} />
        </>
      );

    case 'damascene':
      // Flowing Damascene Botanical Leaf-Scroll Marginal Vine
      return (
        <>
          <path d="M4 5 C12 17 2 28 12 38 C2 48 12 59 4 71" stroke={primary} strokeWidth="1.3" strokeLinecap="round" />
          <path
            d="M11 38 C16 32 19 35 16 38 C19 41 16 44 11 38 Z"
            fill={accent}
            fillOpacity="0.45"
            stroke={primary}
            strokeWidth="0.85"
          />
          <path d="M7 22 C12 19 14 23 9 26 Z" fill={rosetteBg} stroke={primary} strokeWidth="0.8" />
          <path d="M7 54 C12 57 14 53 9 50 Z" fill={rosetteBg} stroke={primary} strokeWidth="0.8" />
          <circle cx="4" cy="4" r="1.35" fill={accent} />
          <circle cx="4" cy="72" r="1.35" fill={accent} />
        </>
      );

    case 'kufic':
      // Architectural Square Kufic Stepped Key Finial
      return (
        <>
          <path d="M2 6 V21 H12 V51 H2 V66" stroke={primary} strokeWidth="1.45" fill={rosetteBg} strokeLinecap="square" />
          <path d="M5 26 H9 V46 H5" stroke={accent} strokeWidth="1.1" strokeLinecap="square" />
          <rect x="14" y="33" width="4" height="6" fill={accent} stroke={primary} strokeWidth="0.7" />
          <rect x="4" y="34" width="3.5" height="4" fill={jewel} />
        </>
      );

    case 'madinah':
    default:
      // Classic Madinah Mushaf Illuminated Teardrop Hizb Finial
      return (
        <>
          <path
            d="M2 6 V22 C6 25 14 31 14 36 C14 41 6 47 2 50 V66"
            stroke={primary}
            strokeWidth="1.3"
            strokeLinecap="round"
            fill={rosetteBg}
          />
          <path d="M4.5 29 L10.5 36 L4.5 43" stroke={accent} strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="6.5" cy="36" r="1.8" fill={accent} />
          <circle cx="2" cy="3.5" r="1.3" fill={accent} />
          <circle cx="2" cy="68.5" r="1.3" fill={accent} />
          <circle cx="16.5" cy="36" r="1.35" fill={primary} />
        </>
      );
  }
};

const SideFinialSvg: React.FC<{
  styleId: AyahOrnamentStyle;
  palette: OrnamentPalette;
  className?: string;
}> = ({ styleId, palette, className = '' }) => {
  const { w, h } = getSideFinialViewBox(styleId);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} fill="none" className={className} aria-hidden="true">
      <SideFinialPaths styleId={styleId} palette={palette} />
    </svg>
  );
};

const getMedallionViewBox = (styleId: AyahOrnamentStyle): { w: number; h: number; centerY: number } => {
  if (styleId === 'mamluk') return { w: 52, h: 40, centerY: 20 };
  if (styleId === 'ottoman') return { w: 44, h: 42, centerY: 22 };
  if (styleId === 'persian_tazhib') return { w: 44, h: 44, centerY: 22 };
  if (styleId === 'crescent_arch') return { w: 42, h: 42, centerY: 22 };
  return { w: 42, h: 42, centerY: 21 };
};

/**
 * Eight completely distinct Top Ayah-End Crown Medallions — every style has its own iconic silhouette.
 */
const MedallionShapePaths: React.FC<{
  styleId: AyahOrnamentStyle;
  palette: OrnamentPalette;
  cardFill?: string;
}> = ({ styleId, palette, cardFill = 'var(--app-card)' }) => {
  const { primary, accent, jewel, rosetteBg } = palette;

  switch (styleId) {
    case 'ottoman':
      // Imperial Ottoman Onion Dome (قبة عثمانية) with Alem finial & pearl halo
      return (
        <>
          <path
            d="M22 2 C24.5 7 35.5 10.5 38 21.5 C39 31.5 31.5 39 22 39 C12.5 39 5 31.5 6 21.5 C8.5 10.5 19.5 7 22 2 Z"
            fill={rosetteBg}
            stroke={primary}
            strokeWidth="1.5"
          />
          <circle cx="22" cy="22.5" r="11.2" fill={cardFill} stroke={accent} strokeWidth="1.15" />
          <circle cx="22" cy="22.5" r="13.5" stroke={primary} strokeWidth="0.6" strokeDasharray="1.6 2.4" opacity="0.7" />
          <circle cx="22" cy="3.5" r="1.7" fill={jewel} stroke={accent} strokeWidth="0.6" />
        </>
      );

    case 'andalusi':
      // True 12-Pointed Alhambra Star Rosette (نجمة إشبيلية)
      return (
        <>
          {[0, 30, 60].map((deg) => (
            <rect
              key={deg}
              x="9.5"
              y="9.5"
              width="23"
              height="23"
              rx="1.5"
              transform={`rotate(${deg} 21 21)`}
              fill={rosetteBg}
              stroke={primary}
              strokeWidth="1.1"
            />
          ))}
          <circle cx="21" cy="21" r="10.2" fill={cardFill} stroke={accent} strokeWidth="1.15" />
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <circle
              key={deg}
              cx="21"
              cy="6.2"
              r="1.1"
              fill={jewel}
              transform={`rotate(${deg} 21 21)`}
            />
          ))}
        </>
      );

    case 'persian_tazhib':
      // 16-Lobe Illuminated Persian Shamsa Sunburst
      return (
        <>
          {[0, 22.5, 45, 67.5].map((deg) => (
            <rect
              key={deg}
              x="10"
              y="10"
              width="24"
              height="24"
              rx="3"
              transform={`rotate(${deg} 22 22)`}
              fill={primary}
              fillOpacity="0.16"
              stroke={primary}
              strokeWidth="0.95"
            />
          ))}
          <circle cx="22" cy="22" r="11.2" fill={cardFill} stroke={accent} strokeWidth="1.35" />
          <circle cx="22" cy="22" r="13.8" stroke={accent} strokeWidth="0.65" strokeDasharray="2 2" />
        </>
      );

    case 'mamluk':
      // Iconic Elongated Royal Mamluk Cartouche (خرطوشة مملوكية)
      return (
        <>
          <path
            d="M13 5 H39 L49 20 L39 35 H13 L3 20 Z"
            fill={rosetteBg}
            stroke={primary}
            strokeWidth="1.5"
          />
          <path d="M15.5 9 H36.5 L44 20 L36.5 31 H15.5 L8 20 Z" fill={cardFill} stroke={accent} strokeWidth="1" />
          <circle cx="5.5" cy="20" r="1.5" fill={jewel} />
          <circle cx="46.5" cy="20" r="1.5" fill={jewel} />
        </>
      );

    case 'damascene':
      // Organic 8-Petal Damascene Jasmine-Lotus Floral Rosette
      return (
        <>
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <path
              key={deg}
              d="M21 4 C24.5 9 25 13 21 16 C17 13 17.5 9 21 4 Z"
              transform={`rotate(${deg} 21 21)`}
              fill={rosetteBg}
              stroke={primary}
              strokeWidth="1"
            />
          ))}
          <circle cx="21" cy="21" r="10.4" fill={cardFill} stroke={accent} strokeWidth="1.15" />
        </>
      );

    case 'kufic':
      // Precision Stepped-Octagonal Square Kufic Seal Medallion
      return (
        <>
          <path
            d="M13 4 H29 V8 H34 V13 H38 V29 H34 V34 H29 V38 H13 V34 H8 V29 H4 V13 H8 V8 H13 Z"
            fill={rosetteBg}
            stroke={primary}
            strokeWidth="1.45"
          />
          <rect x="11" y="11" width="20" height="20" fill={cardFill} stroke={accent} strokeWidth="1.05" />
          <rect x="19.5" y="5.5" width="3" height="3" fill={jewel} />
          <rect x="19.5" y="33.5" width="3" height="3" fill={jewel} />
        </>
      );

    case 'crescent_arch':
      // Illuminated Pointed Mihrab Arch Medallion with Crescent Tip
      return (
        <>
          <path
            d="M21 3 C31 9.5 37 16.5 36 25.5 C35 33.5 29 38.5 21 38.5 C13 38.5 7 33.5 6 25.5 C5 16.5 11 9.5 21 3 Z"
            fill={rosetteBg}
            stroke={primary}
            strokeWidth="1.45"
          />
          <circle cx="21" cy="22.5" r="10.4" fill={cardFill} stroke={accent} strokeWidth="1.1" />
          <path d="M21 6.2 A2.3 2.3 0 1 0 21 10.6 A1.7 1.7 0 1 1 21 6.2 Z" fill={accent} />
        </>
      );

    case 'madinah':
    default:
      // Classic Madinah 8-Pointed Rub-el-Hizb Ayah Rosette
      return (
        <>
          <rect x="9" y="9" width="24" height="24" rx="2.2" fill={rosetteBg} stroke={primary} strokeWidth="1.35" />
          <rect
            x="9"
            y="9"
            width="24"
            height="24"
            rx="2.2"
            transform="rotate(45 21 21)"
            fill={rosetteBg}
            stroke={primary}
            strokeWidth="1.35"
          />
          <circle cx="21" cy="21" r="10.2" fill={cardFill} stroke={accent} strokeWidth="1.1" />
        </>
      );
  }
};

/**
 * Eight completely bespoke Crown Wings flanking the top medallion.
 */
const CrownWingPaths: React.FC<{
  styleId: AyahOrnamentStyle;
  palette: OrnamentPalette;
}> = ({ styleId, palette }) => {
  const { primary, accent, jewel, rosetteBg } = palette;

  switch (styleId) {
    case 'ottoman':
      return (
        <>
          <path d="M3 6 C11 1.5 17 10.5 26 6 C33 2 39 7 46 6" stroke={primary} strokeWidth="1.2" strokeLinecap="round" />
          <path d="M18 6 C21 3 25 3 28 6 C25 9 21 9 18 6 Z" fill={accent} fillOpacity="0.45" stroke={primary} strokeWidth="0.8" />
          <circle cx="3.5" cy="6" r="1.4" fill={jewel} />
        </>
      );
    case 'andalusi':
      return (
        <>
          <path d="M4 6 Q11 1 18 6 Q25 1 32 6 Q39 1 46 6" stroke={primary} strokeWidth="1.15" fill={rosetteBg} />
          <circle cx="11" cy="5.5" r="1.15" fill={accent} />
          <circle cx="25" cy="5.5" r="1.15" fill={jewel} />
          <circle cx="39" cy="5.5" r="1.15" fill={accent} />
        </>
      );
    case 'persian_tazhib':
      return (
        <>
          <path d="M3 6 C9 1 15 11 23 6 C31 1 38 10 46 6" stroke={accent} strokeWidth="1.3" strokeLinecap="round" />
          <path d="M10 6 C14 9 19 9 23 6" stroke={primary} strokeWidth="0.9" opacity="0.85" />
          <circle cx="3" cy="6" r="1.4" fill={jewel} />
        </>
      );
    case 'mamluk':
      return (
        <>
          <path d="M3 6 L11 2.5 L19 6 L11 9.5 Z" fill={rosetteBg} stroke={primary} strokeWidth="1" />
          <path d="M19 6 H30 L36 3.5 L42 6 L36 8.5 L30 6 M42 6 H46" stroke={accent} strokeWidth="1.1" />
          <circle cx="11" cy="6" r="1.15" fill={jewel} />
        </>
      );
    case 'damascene':
      return (
        <>
          <path d="M3 6 C12 2 20 10 30 5 C36 2.5 41 6 46 6" stroke={primary} strokeWidth="1.15" strokeLinecap="round" />
          <path d="M14 4.5 C18 1.5 23 2 24 5.5 C20 7.5 16 7 14 4.5 Z" fill={accent} fillOpacity="0.4" stroke={primary} strokeWidth="0.75" />
          <circle cx="3.5" cy="6" r="1.35" fill={jewel} />
        </>
      );
    case 'kufic':
      return (
        <>
          <path d="M3 6 H15 V2.5 H26 V9.5 H37 V6 H46" stroke={primary} strokeWidth="1.25" strokeLinecap="square" />
          <rect x="2" y="4.5" width="3" height="3" fill={jewel} />
        </>
      );
    case 'crescent_arch':
      return (
        <>
          <path d="M4 6 H14 Q21 1 28 6 Q35 1 42 6 H46" stroke={primary} strokeWidth="1.15" fill={rosetteBg} />
          <circle cx="21" cy="5" r="1.2" fill={accent} />
          <circle cx="35" cy="5" r="1.2" fill={accent} />
          <circle cx="3.5" cy="6" r="1.3" fill={jewel} />
        </>
      );
    case 'madinah':
    default:
      return (
        <>
          <path d="M3 6 H15 C22 6 26 2 34 6 C38 8 42 6 46 6" stroke={primary} strokeWidth="1.15" strokeLinecap="round" />
          <path d="M22 6 C25 3.5 29 3.5 32 6 C29 8.5 25 8.5 22 6 Z" fill={accent} fillOpacity="0.35" />
          <circle cx="3.5" cy="6" r="1.35" fill={accent} />
        </>
      );
  }
};

/**
 * Eight completely bespoke Ultra-Slim Bottom Edge Accents.
 */
const BottomRosettePaths: React.FC<{
  styleId: AyahOrnamentStyle;
  palette: OrnamentPalette;
}> = ({ styleId, palette }) => {
  const { primary, accent, jewel, rosetteBg } = palette;

  switch (styleId) {
    case 'kufic':
      return (
        <>
          <path d="M6 5 H41 V2 H69 V8 H41 V5 M69 5 H104" stroke={primary} strokeWidth="1.15" strokeLinecap="square" />
          <rect x="53" y="3.2" width="4" height="3.6" fill={jewel} />
          <rect x="4" y="3.8" width="2.4" height="2.4" fill={accent} />
          <rect x="103.6" y="3.8" width="2.4" height="2.4" fill={accent} />
        </>
      );
    case 'mamluk':
      return (
        <>
          <path d="M6 5 H39 L46 2 H64 L71 5 L64 8 H46 L39 5 M71 5 H104" stroke={primary} strokeWidth="1.1" fill={rosetteBg} />
          <path d="M55 2.5 L58.5 5 L55 7.5 L51.5 5 Z" fill={jewel} />
          <circle cx="5" cy="5" r="1.2" fill={accent} />
          <circle cx="105" cy="5" r="1.2" fill={accent} />
        </>
      );
    case 'andalusi':
      return (
        <>
          <path d="M6 5 H34 Q41 1 48 5 Q55 1 62 5 Q69 1 76 5 H104" stroke={primary} strokeWidth="1.05" fill={rosetteBg} />
          <circle cx="55" cy="5.2" r="1.6" fill={jewel} />
          <circle cx="41" cy="5.2" r="1.1" fill={accent} />
          <circle cx="69" cy="5.2" r="1.1" fill={accent} />
        </>
      );
    case 'ottoman':
      return (
        <>
          <path d="M6 5 H41 C46 1.5 50 1.5 55 5 C60 1.5 64 1.5 69 5 H104" stroke={primary} strokeWidth="1.1" fill={rosetteBg} />
          <path d="M47 5 C51 8.5 59 8.5 63 5" stroke={accent} strokeWidth="0.95" />
          <circle cx="55" cy="5" r="1.75" fill={jewel} stroke={accent} strokeWidth="0.6" />
          <circle cx="22" cy="5" r="1.1" fill={accent} />
          <circle cx="88" cy="5" r="1.1" fill={accent} />
        </>
      );
    case 'persian_tazhib':
      return (
        <>
          <path d="M6 5 C18 2 28 8 40 5 C47 1.5 63 1.5 70 5 C82 8 92 2 104 5" stroke={accent} strokeWidth="1.15" strokeLinecap="round" />
          <path d="M43 5 C49 8.5 61 8.5 67 5" stroke={primary} strokeWidth="0.95" fill={rosetteBg} />
          <circle cx="55" cy="5" r="1.7" fill={jewel} />
        </>
      );
    case 'damascene':
      return (
        <>
          <path d="M6 5 C20 2.5 30 7.5 43 5 H67 C80 7.5 90 2.5 104 5" stroke={primary} strokeWidth="1.05" strokeLinecap="round" />
          <path d="M44 5 C49 1.5 61 1.5 66 5 C61 8.5 49 8.5 44 5 Z" fill={accent} fillOpacity="0.35" stroke={primary} strokeWidth="0.85" />
          <circle cx="55" cy="5" r="1.4" fill={jewel} />
        </>
      );
    case 'crescent_arch':
      return (
        <>
          <path d="M6 5 H42 Q55 0.5 68 5 H104" stroke={primary} strokeWidth="1.1" fill={rosetteBg} />
          <path d="M55 2.4 A2.2 2.2 0 1 0 55 7.4 A1.6 1.6 0 1 1 55 2.4 Z" fill={accent} />
          <circle cx="28" cy="5" r="1.1" fill={jewel} />
          <circle cx="82" cy="5" r="1.1" fill={jewel} />
        </>
      );
    case 'madinah':
    default:
      return (
        <>
          <path d="M5 5 H42 C47 5 51 1.8 55 1.8 C59 1.8 63 5 68 5 H105" stroke={primary} strokeWidth="1.05" strokeLinecap="round" />
          <path d="M42 5 C47 5 51 8.2 55 8.2 C59 8.2 63 5 68 5" stroke={accent} strokeWidth="0.9" fill={rosetteBg} />
          <path d="M55 2.8 L57.6 5 L55 7.2 L52.4 5 Z" fill={jewel} />
          <circle cx="5" cy="5" r="1.1" fill={accent} />
          <circle cx="105" cy="5" r="1.1" fill={accent} />
        </>
      );
  }
};

/**
 * Top Ayah-End Medallion Crown Renderer tailored uniquely to each of the 8 curated styles.
 */
const CrownMedallionSvg: React.FC<{
  styleId: AyahOrnamentStyle;
  palette: OrnamentPalette;
  ayahNumberLabel?: string;
  compact?: boolean;
}> = ({ styleId, palette, ayahNumberLabel, compact = false }) => {
  const { text } = palette;
  const sizeClass = compact ? 'w-5.5 h-5.5' : 'w-7.5 h-7.5 sm:w-8.5 sm:h-8.5';
  const wingClass = compact ? 'w-6.5 h-2.5' : 'w-10 sm:w-13 h-3';
  const medVb = getMedallionViewBox(styleId);

  return (
    <div className={`absolute ${compact ? 'top-1' : 'top-1.5'} left-1/2 -translate-x-1/2 flex items-center justify-center gap-1`}>
      <svg viewBox="0 0 48 12" fill="none" className={wingClass}>
        <CrownWingPaths styleId={styleId} palette={palette} />
      </svg>

      <div className={`relative ${sizeClass} flex items-center justify-center shrink-0`}>
        <svg viewBox={`0 0 ${medVb.w} ${medVb.h}`} fill="none" className="absolute inset-0 w-full h-full">
          <MedallionShapePaths styleId={styleId} palette={palette} />
        </svg>
        {ayahNumberLabel && (
          <span
            className={`relative z-10 font-amiri font-bold leading-none pt-0.5 ${
              compact ? 'text-[8px]' : 'text-[10px] sm:text-[11px]'
            }`}
            style={{ color: text }}
          >
            {ayahNumberLabel}
          </span>
        )}
      </div>

      <svg viewBox="0 0 48 12" fill="none" className={`${wingClass} -scale-x-100`}>
        <CrownWingPaths styleId={styleId} palette={palette} />
      </svg>
    </div>
  );
};

interface AyahEndOrnamentProps {
  styleId?: AyahOrnamentStyle;
  theme?: ThemeId;
  variant?: 'ayah_end' | 'subtle';
  ayahNumberLabel?: string;
  showBottomRosette?: boolean;
  showTopCrest?: boolean;
  compact?: boolean;
}

/**
 * Dual-tier Illuminated Mushaf Ornament System (8 curated Islamic illumination masterpieces):
 * - variant="ayah_end": Rich illuminated corners, bespoke marginal side finials, Ayah-End crown, and edge accent.
 * - variant="subtle":   Calm, simplified matching corner accents + whisper-thin hairline for regular cards.
 */
export const AyahEndOrnament: React.FC<AyahEndOrnamentProps> = React.memo(({
  styleId = 'madinah',
  theme = 'olive',
  variant = 'ayah_end',
  ayahNumberLabel,
  showBottomRosette = true,
  showTopCrest = true,
  compact = false,
}) => {
  const palette = getOrnamentPalette(theme, styleId);

  // SUBTLE VARIANT FOR REGULAR (NON-END-OF-AYAH) CARDS
  if (variant === 'subtle') {
    const subtleCornerClass = compact ? 'w-4.5 h-4.5' : 'w-6.5 h-6.5 sm:w-7.5 sm:h-7.5';
    return (
      <div className="absolute inset-0 pointer-events-none select-none z-10 overflow-hidden" aria-hidden="true">
        <div
          className={compact ? 'absolute inset-[3px]' : 'absolute inset-[4px]'}
          style={{
            border: `1px solid ${palette.primary}`,
            opacity: 0.16,
          }}
        />
        <CornerStyleSvg
          styleId={styleId}
          palette={palette}
          subtle={true}
          className={`absolute top-[3px] left-[3px] ${subtleCornerClass}`}
        />
        <CornerStyleSvg
          styleId={styleId}
          palette={palette}
          subtle={true}
          className={`absolute top-[3px] right-[3px] ${subtleCornerClass} -scale-x-100`}
        />
        <CornerStyleSvg
          styleId={styleId}
          palette={palette}
          subtle={true}
          className={`absolute bottom-[3px] left-[3px] ${subtleCornerClass} -scale-y-100`}
        />
        <CornerStyleSvg
          styleId={styleId}
          palette={palette}
          subtle={true}
          className={`absolute bottom-[3px] right-[3px] ${subtleCornerClass} -scale-x-100 -scale-y-100`}
        />
      </div>
    );
  }

  // FULL RICH ILLUMINATED VARIANT FOR END-OF-AYAH CARDS
  const cornerSizeClass = compact ? 'w-7 h-7' : 'w-10 h-10 sm:w-11.5 sm:h-11.5';
  const sideSizeClass = compact ? 'w-2.5 h-9' : 'w-4 h-14 sm:w-4.5 sm:h-16';

  const frameBorderStyle =
    styleId === 'ottoman'
      ? `1px dashed ${palette.primary}`
      : styleId === 'mamluk' || styleId === 'kufic'
        ? `1.5px solid ${palette.primary}`
        : `1px solid ${palette.primary}`;

  const showDoubleInnerRule =
    styleId === 'mamluk' || styleId === 'persian_tazhib' || styleId === 'madinah' || styleId === 'ottoman';

  return (
    <div className="absolute inset-0 pointer-events-none select-none z-10 overflow-hidden" aria-hidden="true">
      {/* Outer manuscript perimeter rule */}
      <div
        className={compact ? 'absolute inset-[3px]' : 'absolute inset-[4px]'}
        style={{
          border: frameBorderStyle,
          opacity: 0.32,
        }}
      />

      {/* Second fine inner gold rule for illuminated manuscript frames */}
      {showDoubleInnerRule && !compact && (
        <div
          className="absolute inset-[7.5px]"
          style={{
            border: `0.75px solid ${palette.accent}`,
            opacity: 0.34,
          }}
        />
      )}

      {/* Soft illuminated corner glow wash */}
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at 0% 0%, ${palette.tint} 0%, transparent 28%), radial-gradient(circle at 100% 0%, ${palette.tint} 0%, transparent 28%), radial-gradient(circle at 0% 100%, ${palette.tint} 0%, transparent 28%), radial-gradient(circle at 100% 100%, ${palette.tint} 0%, transparent 28%)`,
        }}
      />

      {/* Four Symmetrical Perimeter Corner Artworks */}
      <CornerStyleSvg
        styleId={styleId}
        palette={palette}
        className={`absolute top-[3px] left-[3px] ${cornerSizeClass}`}
      />
      <CornerStyleSvg
        styleId={styleId}
        palette={palette}
        className={`absolute top-[3px] right-[3px] ${cornerSizeClass} -scale-x-100`}
      />
      <CornerStyleSvg
        styleId={styleId}
        palette={palette}
        className={`absolute bottom-[3px] left-[3px] ${cornerSizeClass} -scale-y-100`}
      />
      <CornerStyleSvg
        styleId={styleId}
        palette={palette}
        className={`absolute bottom-[3px] right-[3px] ${cornerSizeClass} -scale-x-100 -scale-y-100`}
      />

      {/* Left & Right Bespoke Marginal Finials (حلية جانبية) */}
      <SideFinialSvg
        styleId={styleId}
        palette={palette}
        className={`absolute left-[3px] top-1/2 -translate-y-1/2 ${sideSizeClass}`}
      />
      <SideFinialSvg
        styleId={styleId}
        palette={palette}
        className={`absolute right-[3px] top-1/2 -translate-y-1/2 ${sideSizeClass} -scale-x-100`}
      />

      {/* Top Center Illuminated Ayah-End Crown */}
      {showTopCrest && (
        <CrownMedallionSvg
          styleId={styleId}
          palette={palette}
          ayahNumberLabel={ayahNumberLabel}
          compact={compact}
        />
      )}

      {/* Ultra-slim Bottom Edge Accent */}
      {showBottomRosette && (
        <svg
          viewBox="0 0 110 10"
          fill="none"
          className={`absolute bottom-[1px] left-1/2 -translate-x-1/2 ${
            compact ? 'w-16 h-2' : 'w-24 sm:w-30 h-2.5'
          }`}
        >
          <BottomRosettePaths styleId={styleId} palette={palette} />
        </svg>
      )}
    </div>
  );
});

export interface ShareOrnamentMetrics {
  scale: number;
  cornerInset: number;
  borderInset: number;
  innerInset: number;
  cornerSize: number;
  sideWidth: number;
  sideHeight: number;
  crestCenterX: number;
  crestCenterY: number;
  medallionInnerRadius: number;
  topCrestBottomY: number;
  bottomRosetteTopY: number;
}

/**
 * Computes exact proportional metrics for rendering the card ornament frame on
 * high-resolution export canvases (auto, 1:1 square, 9:16 story).
 */
export const getShareOrnamentMetrics = (
  width: number,
  height: number,
  styleId: AyahOrnamentStyle
): ShareOrnamentMetrics => {
  const s = width / 430;
  const cornerInset = Math.round(4 * s);
  const borderInset = Math.round(5.5 * s);
  const innerInset = Math.round(9.5 * s);
  const cornerSize = Math.round(58 * s);

  const sideVb = getSideFinialViewBox(styleId);
  const sideHeight = Math.round(78 * s);
  const sideWidth = Math.round((sideVb.w / sideVb.h) * sideHeight);

  const medVb = getMedallionViewBox(styleId);
  const medallionH = Math.round(36 * s);
  const mScale = medallionH / medVb.h;
  const crestTopY = Math.round(8.5 * s);
  const crestCenterY = crestTopY + medVb.centerY * mScale;
  const medallionInnerRadius = 10 * mScale;

  const bottomW = Math.round(132 * s);
  const bottomH = Math.round((10 / 110) * bottomW);
  const bottomY = height - bottomH - Math.round(3.5 * s);

  return {
    scale: s,
    cornerInset,
    borderInset,
    innerInset,
    cornerSize,
    sideWidth,
    sideHeight,
    crestCenterX: width / 2,
    crestCenterY,
    medallionInnerRadius,
    topCrestBottomY: crestTopY + medallionH,
    bottomRosetteTopY: bottomY,
  };
};

/**
 * Self-contained pure-vector composite SVG of the exact card ornament frame (all 8 curated styles)
 * using pure `<g transform>` groups so Canvas rasterization renders razor-sharp across every browser.
 */
const ShareOrnamentFrameSvg: React.FC<{
  width: number;
  height: number;
  styleId: AyahOrnamentStyle;
  theme: ThemeId;
  cardFill: string;
}> = ({ width, height, styleId, theme, cardFill }) => {
  const palette = getOrnamentPalette(theme, styleId);
  const m = getShareOrnamentMetrics(width, height, styleId);
  const s = m.scale;

  const cScale = m.cornerSize / 80;

  const sideVb = getSideFinialViewBox(styleId);
  const sideScale = m.sideHeight / sideVb.h;
  const sideY = (height - m.sideHeight) / 2;

  const medVb = getMedallionViewBox(styleId);
  const medallionH = Math.round(36 * s);
  const mScale = medallionH / medVb.h;
  const medallionW = medVb.w * mScale;
  const medallionX = (width - medallionW) / 2;
  const crestTopY = Math.round(8.5 * s);

  const wingW = Math.round(58 * s);
  const wScale = wingW / 48;
  const wingH = 12 * wScale;
  const wingGap = Math.round(4 * s);
  const wingY = crestTopY + medallionH / 2 - wingH / 2;

  const bottomW = Math.round(132 * s);
  const bScale = bottomW / 110;
  const bottomH = 10 * bScale;
  const bottomX = (width - bottomW) / 2;
  const bottomY = height - bottomH - Math.round(3.5 * s);

  const isDashedOuter = styleId === 'ottoman';
  const isBoldOuter = styleId === 'mamluk' || styleId === 'kufic';
  const isDoubleRuled =
    styleId === 'mamluk' || styleId === 'persian_tazhib' || styleId === 'madinah' || styleId === 'ottoman';

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      fill="none"
    >
      {/* Outer Manuscript Perimeter Rule */}
      <rect
        x={m.borderInset}
        y={m.borderInset}
        width={width - m.borderInset * 2}
        height={height - m.borderInset * 2}
        stroke={palette.primary}
        strokeWidth={isBoldOuter ? 1.55 * s : 1.05 * s}
        strokeDasharray={isDashedOuter ? `${3.8 * s} ${2.8 * s}` : undefined}
        opacity={0.36}
      />

      {/* Second Fine Inner Illuminated Rule */}
      <rect
        x={m.innerInset}
        y={m.innerInset}
        width={width - m.innerInset * 2}
        height={height - m.innerInset * 2}
        stroke={palette.accent}
        strokeWidth={0.8 * s}
        opacity={isDoubleRuled ? 0.44 : 0.24}
      />

      {/* Four Symmetrical Perimeter Corner Artworks (80×80 precision vector space) */}
      <g transform={`translate(${m.cornerInset}, ${m.cornerInset}) scale(${cScale}, ${cScale})`}>
        <CornerArtworkPaths styleId={styleId} palette={palette} />
      </g>
      <g transform={`translate(${width - m.cornerInset}, ${m.cornerInset}) scale(${-cScale}, ${cScale})`}>
        <CornerArtworkPaths styleId={styleId} palette={palette} />
      </g>
      <g transform={`translate(${m.cornerInset}, ${height - m.cornerInset}) scale(${cScale}, ${-cScale})`}>
        <CornerArtworkPaths styleId={styleId} palette={palette} />
      </g>
      <g transform={`translate(${width - m.cornerInset}, ${height - m.cornerInset}) scale(${-cScale}, ${-cScale})`}>
        <CornerArtworkPaths styleId={styleId} palette={palette} />
      </g>

      {/* Left & Right Bespoke Marginal Finials (حلية جانبية) */}
      <g transform={`translate(${m.cornerInset}, ${sideY}) scale(${sideScale}, ${sideScale})`}>
        <SideFinialPaths styleId={styleId} palette={palette} />
      </g>
      <g transform={`translate(${width - m.cornerInset}, ${sideY}) scale(${-sideScale}, ${sideScale})`}>
        <SideFinialPaths styleId={styleId} palette={palette} />
      </g>

      {/* Top Center Illuminated Ayah-End Crown (Medallion + Symmetrical Wings) */}
      <g transform={`translate(${medallionX - wingGap - wingW}, ${wingY}) scale(${wScale}, ${wScale})`}>
        <CrownWingPaths styleId={styleId} palette={palette} />
      </g>
      <g transform={`translate(${medallionX}, ${crestTopY}) scale(${mScale}, ${mScale})`}>
        <MedallionShapePaths styleId={styleId} palette={palette} cardFill={cardFill} />
      </g>
      <g transform={`translate(${medallionX + medallionW + wingGap + wingW}, ${wingY}) scale(${-wScale}, ${wScale})`}>
        <CrownWingPaths styleId={styleId} palette={palette} />
      </g>

      {/* Ultra-slim Bottom Edge Accent Rosette */}
      <g transform={`translate(${bottomX}, ${bottomY}) scale(${bScale}, ${bScale})`}>
        <BottomRosettePaths styleId={styleId} palette={palette} />
      </g>
    </svg>
  );
};

/**
 * Serializes the exact card ornament frame into a crisp UTF-8 SVG Data URL
 * for high-resolution Canvas drawing.
 */
export const buildShareOrnamentSvgDataUrl = (params: {
  width: number;
  height: number;
  styleId: AyahOrnamentStyle;
  theme: ThemeId;
  cardFill: string;
}): string => {
  const markup = renderToStaticMarkup(
    <ShareOrnamentFrameSvg
      width={params.width}
      height={params.height}
      styleId={params.styleId}
      theme={params.theme}
      cardFill={params.cardFill}
    />
  );
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
};
