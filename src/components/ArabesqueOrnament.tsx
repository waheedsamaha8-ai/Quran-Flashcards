import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AyahOrnamentStyle, ThemeId } from '../types/quran';

interface ArabesqueOrnamentProps {
  className?: string;
}

/**
 * Crisp theme-adaptive Islamic geometric eight-pointed Rub-el-Hizb rosette.
 * Uses currentColor so it harmonizes seamlessly across Olive, Ivory, Turquoise, and Midnight themes.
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
 * Generates theme-harmonized + style-distinctive jewel palettes across all 6 themes
 * so every ornament style feels visually unique while remaining 100% legible.
 */
export const getOrnamentPalette = (
  theme: ThemeId,
  styleId: AyahOrnamentStyle
): OrnamentPalette => {
  const isDark = theme === 'midnight';

  // Style-specific signature color accents for true visual diversity
  if (styleId === 'persian_tazhib') {
    return isDark
      ? {
          primary: '#60a5fa',
          accent: '#f5c451',
          jewel: '#93c5fd',
          tint: 'rgba(59, 130, 246, 0.14)',
          rosetteBg: 'rgba(37, 99, 235, 0.22)',
          text: '#fde68a',
        }
      : {
          primary: '#1d4d8f',
          accent: '#c9971c',
          jewel: '#2563eb',
          tint: 'rgba(29, 77, 143, 0.1)',
          rosetteBg: 'rgba(29, 77, 143, 0.12)',
          text: '#1e3a8a',
        };
  }

  if (styleId === 'ottoman') {
    return isDark
      ? {
          primary: '#2dd4bf',
          accent: '#f5c451',
          jewel: '#5eead4',
          tint: 'rgba(45, 212, 191, 0.11)',
          rosetteBg: 'rgba(20, 184, 166, 0.18)',
          text: '#fde68a',
        }
      : {
          primary: '#0f766e',
          accent: '#c9971c',
          jewel: '#14b8a6',
          tint: 'rgba(15, 118, 110, 0.09)',
          rosetteBg: 'rgba(201, 151, 28, 0.14)',
          text: '#115e59',
        };
  }

  if (styleId === 'andalusi' || styleId === 'moroccan') {
    return isDark
      ? {
          primary: '#fb923c',
          accent: '#fcd34d',
          jewel: '#34d399',
          tint: 'rgba(251, 146, 60, 0.1)',
          rosetteBg: 'rgba(251, 146, 60, 0.16)',
          text: '#fde68a',
        }
      : {
          primary: '#9a3412',
          accent: '#c9971c',
          jewel: '#0f766e',
          tint: 'rgba(154, 52, 18, 0.08)',
          rosetteBg: 'rgba(154, 52, 18, 0.1)',
          text: '#7c2d12',
        };
  }

  if (styleId === 'damascene' || styleId === 'fatimid') {
    return isDark
      ? {
          primary: '#4ade80',
          accent: '#eab308',
          jewel: '#86efac',
          tint: 'rgba(74, 222, 128, 0.1)',
          rosetteBg: 'rgba(34, 197, 94, 0.16)',
          text: '#dcfce7',
        }
      : {
          primary: '#2d6a4f',
          accent: '#b8962a',
          jewel: '#40916c',
          tint: 'rgba(45, 106, 79, 0.09)',
          rosetteBg: 'rgba(45, 106, 79, 0.12)',
          text: '#1b4332',
        };
  }

  if (styleId === 'kufic' || styleId === 'geometric_hex') {
    return isDark
      ? {
          primary: '#cbd5e1',
          accent: '#38bdf8',
          jewel: '#f5c451',
          tint: 'rgba(148, 163, 184, 0.1)',
          rosetteBg: 'rgba(56, 189, 248, 0.15)',
          text: '#e2e8f0',
        }
      : {
          primary: '#334155',
          accent: '#b48a28',
          jewel: '#0284c7',
          tint: 'rgba(51, 65, 85, 0.08)',
          rosetteBg: 'rgba(51, 65, 85, 0.09)',
          text: '#1e293b',
        };
  }

  if (styleId === 'seljuk' || styleId === 'crescent_arch') {
    return isDark
      ? {
          primary: '#c084fc',
          accent: '#f5c451',
          jewel: '#e9d5ff',
          tint: 'rgba(192, 132, 252, 0.1)',
          rosetteBg: 'rgba(168, 85, 247, 0.16)',
          text: '#f3e8ff',
        }
      : {
          primary: '#6b2158',
          accent: '#c49623',
          jewel: '#9333ea',
          tint: 'rgba(107, 33, 88, 0.08)',
          rosetteBg: 'rgba(107, 33, 88, 0.1)',
          text: '#581c4a',
        };
  }

  if (theme === 'turquoise') {
    return {
      primary: '#085b61',
      accent: '#c89b2c',
      jewel: '#0e7d82',
      tint: 'rgba(8, 91, 97, 0.08)',
      rosetteBg: 'rgba(200, 155, 44, 0.14)',
      text: '#06484d',
    };
  }
  if (theme === 'lapis') {
    return {
      primary: '#163570',
      accent: '#c89c2e',
      jewel: '#2352a6',
      tint: 'rgba(22, 53, 112, 0.08)',
      rosetteBg: 'rgba(200, 156, 46, 0.15)',
      text: '#102857',
    };
  }
  if (theme === 'burgundy') {
    return {
      primary: '#641d35',
      accent: '#c9982c',
      jewel: '#8a2748',
      tint: 'rgba(100, 29, 53, 0.08)',
      rosetteBg: 'rgba(201, 152, 44, 0.15)',
      text: '#4c1427',
    };
  }
  if (isDark) {
    return {
      primary: '#e8c156',
      accent: '#f6dc8a',
      jewel: '#d4a332',
      tint: 'rgba(232, 193, 86, 0.1)',
      rosetteBg: 'rgba(232, 193, 86, 0.16)',
      text: '#f8e39d',
    };
  }
  if (theme === 'ivory') {
    return {
      primary: '#7d5918',
      accent: '#b88928',
      jewel: '#2f4a32',
      tint: 'rgba(125, 89, 24, 0.08)',
      rosetteBg: 'rgba(184, 137, 40, 0.14)',
      text: '#5c4010',
    };
  }
  return {
    primary: '#224130',
    accent: '#c79b28',
    jewel: '#9e781d',
    tint: 'rgba(34, 65, 48, 0.08)',
    rosetteBg: 'rgba(199, 155, 40, 0.15)',
    text: '#1c3627',
  };
};

/**
 * Pure inner SVG elements (64x64 coordinate space) for all 14 full End-of-Ayah corner artworks.
 * Shared 1:1 between live card ornaments and high-res share canvas SVG rasterization.
 */
const CornerArtworkPaths: React.FC<{
  styleId: AyahOrnamentStyle;
  palette: OrnamentPalette;
}> = ({ styleId, palette }) => {
  const { primary, accent, jewel, rosetteBg } = palette;

  switch (styleId) {
    case 'ottoman':
      return (
        <>
          <path d="M2.5 61 V16 C2.5 8 8 2.5 16 2.5 H61" stroke={primary} strokeWidth="1.8" strokeLinecap="round" />
          <path
            d="M3 3 H22 C19 8 15 11 12 12 C11 15 8 19 3 22 Z"
            fill={primary}
            fillOpacity="0.16"
            stroke={primary}
            strokeWidth="1.2"
          />
          <path
            d="M5.5 5.5 C10 5.5 13.5 7.5 15 11 C11.5 11 11 11.5 11 15 C7.5 13.5 5.5 10 5.5 5.5 Z"
            fill={accent}
            fillOpacity="0.45"
          />
          <circle cx="8.5" cy="8.5" r="2" fill={jewel} stroke={accent} strokeWidth="0.9" />
          {[24, 32, 40, 48, 56].map((p) => (
            <React.Fragment key={p}>
              <circle cx={p} cy="5.5" r="1.45" fill={accent} stroke={primary} strokeWidth="0.5" />
              <circle cx="5.5" cy={p} r="1.45" fill={accent} stroke={primary} strokeWidth="0.5" />
            </React.Fragment>
          ))}
        </>
      );

    case 'andalusi':
      return (
        <>
          <path
            d="M2.5 60 C7 56 7 50 2.5 46 C7 42 7 36 2.5 32 C7 28 7 22 2.5 18 V12 L12 2.5 H18 C22 7 28 7 32 2.5 C36 7 42 7 46 2.5 C50 7 56 7 60 2.5"
            stroke={primary}
            strokeWidth="1.35"
            fill={rosetteBg}
            strokeLinecap="round"
          />
          <path d="M9 18 V9 H18" stroke={accent} strokeWidth="1" />
          <path
            d="M10 3 L12.5 7.5 L17 10 L12.5 12.5 L10 17 L7.5 12.5 L3 10 L7.5 7.5 Z"
            fill={accent}
            fillOpacity="0.35"
            stroke={primary}
            strokeWidth="1"
          />
          <circle cx="10" cy="10" r="2" fill={jewel} />
        </>
      );

    case 'kufic':
      return (
        <>
          <path
            d="M2.5 61 V2.5 H61 M2.5 15 H15 V2.5 M7.5 56 V7.5 H56 M15 15 H20 V7.5 M15 15 V20 H7.5"
            stroke={primary}
            strokeWidth="1.65"
            strokeLinecap="square"
          />
          <path
            d="M24 2.5 V7.5 H30 V4.5 H27 M35 2.5 V7.5 H41 V4.5 H38 M46 2.5 V7.5 H52 V4.5 H49"
            stroke={accent}
            strokeWidth="1.15"
            strokeLinecap="square"
          />
          <path
            d="M2.5 24 H7.5 V30 H4.5 V27 M2.5 35 H7.5 V41 H4.5 V38 M2.5 46 H7.5 V52 H4.5 V49"
            stroke={accent}
            strokeWidth="1.15"
            strokeLinecap="square"
          />
          <rect x="5" y="5" width="5" height="5" fill={accent} stroke={primary} strokeWidth="0.9" />
        </>
      );

    case 'moroccan':
      return (
        <>
          <path d="M2 60 V2 H60" stroke={primary} strokeWidth="1.6" />
          <path d="M9 54 V9 H54" stroke={primary} strokeWidth="1" />
          <rect x="2" y="2" width="14" height="14" fill={primary} fillOpacity="0.16" stroke={primary} strokeWidth="1.2" />
          <path d="M2 9 L9 2 L16 9 L9 16 Z" fill={accent} fillOpacity="0.45" stroke={primary} strokeWidth="0.9" />
          <circle cx="9" cy="9" r="2.2" fill={jewel} />
          {[19, 27, 35, 43, 51].map((p, idx) => (
            <React.Fragment key={p}>
              <path
                d={`M${p} 5.5 L${p + 3.5} 2 L${p + 7} 5.5 L${p + 3.5} 9 Z`}
                fill={idx % 2 === 0 ? accent : jewel}
                fillOpacity="0.32"
                stroke={primary}
                strokeWidth="0.8"
              />
              <path
                d={`M5.5 ${p} L2 ${p + 3.5} L5.5 ${p + 7} L9 ${p + 3.5} Z`}
                fill={idx % 2 === 0 ? accent : jewel}
                fillOpacity="0.32"
                stroke={primary}
                strokeWidth="0.8"
              />
            </React.Fragment>
          ))}
        </>
      );

    case 'mamluk':
      return (
        <>
          <path d="M2.5 61 V16 L16 2.5 H61" stroke={primary} strokeWidth="2" />
          <path d="M7.5 57 V18 L18 7.5 H57" stroke={accent} strokeWidth="1.05" />
          <path d="M2.5 2.5 H14 L2.5 14 Z" fill={accent} fillOpacity="0.3" stroke={primary} strokeWidth="1" />
          <rect x="8.5" y="8.5" width="9" height="9" fill={rosetteBg} stroke={primary} strokeWidth="1.05" />
          <rect x="8.5" y="8.5" width="9" height="9" transform="rotate(45 13 13)" fill={rosetteBg} stroke={primary} strokeWidth="1.05" />
          <circle cx="13" cy="13" r="1.8" fill={primary} />
          {[26, 38, 50].map((p) => (
            <React.Fragment key={p}>
              <line x1={p} y1="2.5" x2={p} y2="7.5" stroke={primary} strokeWidth="1.1" />
              <line x1="2.5" y1={p} x2="7.5" y2={p} stroke={primary} strokeWidth="1.1" />
            </React.Fragment>
          ))}
        </>
      );

    case 'fatimid':
      return (
        <>
          <path d="M2.5 60 V19 C2.5 12 7 7 12 5 C15 3.5 17 2.5 19 2.5 H60" stroke={primary} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M3 3 H19 C16 11 11 16 3 19 Z" fill={rosetteBg} stroke={primary} strokeWidth="1" />
          <path d="M3 3 L16 7 M3 3 L13.5 13.5 M3 3 L7 16" stroke={accent} strokeWidth="1" />
          <path d="M20 3 C25 9.5 31 9.5 36 3 C41 9.5 47 9.5 52 3" stroke={primary} strokeWidth="1.1" fill={rosetteBg} />
          <path d="M3 20 C9.5 25 9.5 31 3 36 C9.5 41 9.5 47 3 52" stroke={primary} strokeWidth="1.1" fill={rosetteBg} />
          <circle cx="28" cy="5.5" r="1.3" fill={accent} />
          <circle cx="44" cy="5.5" r="1.3" fill={accent} />
          <circle cx="5.5" cy="28" r="1.3" fill={accent} />
          <circle cx="5.5" cy="44" r="1.3" fill={accent} />
        </>
      );

    case 'damascene':
      return (
        <>
          <path
            d="M4 59 C2 48 8 40 4 30 C1 22 4 12 11 7 C18 2 28 6 36 4 C45 2 52 7 59 4"
            stroke={primary}
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path d="M7 7 C13 4 18 8 17 14 C11 15 6 11 7 7 Z" fill={accent} fillOpacity="0.32" stroke={primary} strokeWidth="1" />
          <path d="M7 7 C4 13 8 18 14 17" stroke={primary} strokeWidth="1" strokeLinecap="round" />
          <circle cx="9.5" cy="9.5" r="1.8" fill={jewel} />
          <path d="M21 5 C25 1 31 2 33 6 C29 9 23 8 21 5 Z" fill={rosetteBg} stroke={primary} strokeWidth="0.9" />
          <path d="M39 5 C43 1 49 2 51 6 C47 9 41 8 39 5 Z" fill={rosetteBg} stroke={accent} strokeWidth="0.9" />
          <path d="M5 21 C1 25 2 31 6 33 C9 29 8 23 5 21 Z" fill={rosetteBg} stroke={primary} strokeWidth="0.9" />
          <path d="M5 39 C1 43 2 49 6 51 C9 47 8 41 5 39 Z" fill={rosetteBg} stroke={accent} strokeWidth="0.9" />
        </>
      );

    case 'seljuk':
      return (
        <>
          <path
            d="M18 3 C23 8 29 8 34 3 C39 8 45 8 50 3 C55 8 58 6 61 4"
            stroke={primary}
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <path
            d="M18 8 C23 3 29 3 34 8 C39 3 45 3 50 8 C55 3 58 5 61 7"
            stroke={accent}
            strokeWidth="1.15"
            strokeLinecap="round"
          />
          <path
            d="M3 18 C8 23 8 29 3 34 C8 39 8 45 3 50 C8 55 6 58 4 61"
            stroke={primary}
            strokeWidth="1.25"
            strokeLinecap="round"
          />
          <path
            d="M8 18 C3 23 3 29 8 34 C3 39 3 45 8 50 C3 55 5 58 7 61"
            stroke={accent}
            strokeWidth="1.15"
            strokeLinecap="round"
          />
          <path d="M10 2 L13 7 L18 10 L13 13 L10 18 L7 13 L2 10 L7 7 Z" fill={rosetteBg} stroke={primary} strokeWidth="1.15" />
          <circle cx="10" cy="10" r="2" fill={accent} />
        </>
      );

    case 'persian_tazhib':
      return (
        <>
          <path d="M2.5 60 V14 C2.5 7.5 7.5 2.5 14 2.5 H60" stroke={primary} strokeWidth="1.8" />
          <path d="M6.5 55 V15 C6.5 10.5 10.5 6.5 15 6.5 H55" stroke={accent} strokeWidth="1.1" />
          <path
            d="M3 3 H23 C21 9 18 13 15 15 C13 18 9 21 3 23 Z"
            fill={primary}
            fillOpacity="0.22"
            stroke={primary}
            strokeWidth="1.15"
          />
          <path
            d="M3 3 H15 C14 7.5 11.5 11.5 7.5 14 C5.5 14.5 4 15 3 15 Z"
            fill={accent}
            fillOpacity="0.45"
          />
          <path d="M25 4.5 C29 1.5 34 7.5 38 4.5 C42 1.5 47 7.5 51 4.5" stroke={accent} strokeWidth="1.2" strokeLinecap="round" />
          <path d="M4.5 25 C1.5 29 7.5 34 4.5 38 C1.5 42 7.5 47 4.5 51" stroke={accent} strokeWidth="1.2" strokeLinecap="round" />
          <circle cx="56" cy="4.5" r="1.6" fill={primary} />
          <circle cx="4.5" cy="56" r="1.6" fill={primary} />
        </>
      );

    case 'abbasid':
      return (
        <>
          <path d="M2.5 60 V2.5 H60" stroke={primary} strokeWidth="1.4" />
          <path d="M6.5 56 V6.5 H56" stroke={primary} strokeWidth="0.9" opacity="0.7" />
          <path d="M10 10 L18 18" stroke={accent} strokeWidth="1" opacity="0.65" />
          <circle cx="9.5" cy="9.5" r="2.1" fill={accent} stroke={primary} strokeWidth="0.8" />
          <circle cx="15" cy="10" r="1.45" fill={primary} />
          <circle cx="10" cy="15" r="1.45" fill={primary} />
          {[26, 42, 55].map((p) => (
            <React.Fragment key={p}>
              <circle cx={p} cy="4.5" r="1.4" fill={accent} />
              <circle cx={p - 2.5} cy="4.5" r="0.9" fill={primary} />
              <circle cx={p + 2.5} cy="4.5" r="0.9" fill={primary} />
              <circle cx="4.5" cy={p} r="1.4" fill={accent} />
              <circle cx="4.5" cy={p - 2.5} r="0.9" fill={primary} />
              <circle cx="4.5" cy={p + 2.5} r="0.9" fill={primary} />
            </React.Fragment>
          ))}
        </>
      );

    case 'crescent_arch':
      return (
        <>
          <path d="M2.5 60 V20 C2.5 11 8 6 14 2.5 H60" stroke={primary} strokeWidth="1.65" strokeLinecap="round" />
          <path d="M6.5 55 V21 C6.5 14 11 9.5 16 6.5 H55" stroke={accent} strokeWidth="0.9" />
          <path d="M3 3 C11 3 16 7 18 18 C7 16 3 11 3 3 Z" fill={rosetteBg} stroke={primary} strokeWidth="1.15" />
          <path
            d="M11 6.5 A3.8 3.8 0 1 0 11 13.5 A2.8 2.8 0 1 1 11 6.5 Z"
            fill={accent}
          />
          <circle cx="26" cy="4.5" r="1.3" fill={primary} />
          <circle cx="40" cy="4.5" r="1.3" fill={accent} />
          <circle cx="54" cy="4.5" r="1.3" fill={primary} />
          <circle cx="4.5" cy="26" r="1.3" fill={primary} />
          <circle cx="4.5" cy="40" r="1.3" fill={accent} />
          <circle cx="4.5" cy="54" r="1.3" fill={primary} />
        </>
      );

    case 'geometric_hex':
      return (
        <>
          <path d="M3 60 V14 L14 3 H60" stroke={primary} strokeWidth="1.45" />
          <polygon points="10,2 16,5.5 16,12.5 10,16 4,12.5 4,5.5" fill={rosetteBg} stroke={primary} strokeWidth="1.15" />
          <polygon points="10,5 13.5,7 13.5,11 10,13 6.5,11 6.5,7" fill={accent} fillOpacity="0.38" />
          {[22, 34, 46].map((p) => (
            <React.Fragment key={p}>
              <polygon
                points={`${p},2 ${p + 4},2 ${p + 6},5.5 ${p + 4},9 ${p},9 ${p - 2},5.5`}
                fill={rosetteBg}
                stroke={accent}
                strokeWidth="0.95"
              />
              <polygon
                points={`2,${p} 2,${p + 4} 5.5,${p + 6} 9,${p + 4} 9,${p} 5.5,${p - 2}`}
                fill={rosetteBg}
                stroke={accent}
                strokeWidth="0.95"
              />
            </React.Fragment>
          ))}
        </>
      );

    case 'royal_minimal':
      return (
        <>
          <path
            d="M3 61 V16 C10 16 16 10 16 3 H61"
            stroke={primary}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M7 57 V19 C13 19 19 13 19 7 H57"
            stroke={accent}
            strokeWidth="0.85"
            opacity="0.85"
          />
          <path d="M7.5 3 L12 7.5 L7.5 12 L3 7.5 Z" fill={accent} stroke={primary} strokeWidth="0.85" />
        </>
      );

    case 'madinah':
    default:
      return (
        <>
          <path d="M3 61 V15 C3 8.4 8.4 3 15 3 H61" stroke={primary} strokeWidth="1.5" strokeLinecap="round" />
          <path d="M7 54 V16 C7 11 11 7 16 7 H54" stroke={accent} strokeWidth="0.9" strokeLinecap="round" opacity="0.85" />
          <path
            d="M4 4 C10 4 14.5 6.5 17 10.5 C13 10 10 13 10.5 17 C6.5 14.5 4 10 4 4 Z"
            fill={accent}
            fillOpacity="0.28"
            stroke={primary}
            strokeWidth="1"
            strokeLinejoin="round"
          />
          <path d="M10.5 10.5 L14.5 12 L13 13 L12 14.5 Z" fill={primary} opacity="0.85" />
          <path d="M23 3 C27 6.5 33 6.5 37 3 C41 5.5 46 5.5 50 3" stroke={primary} strokeWidth="1" strokeLinecap="round" opacity="0.72" />
          <path d="M3 23 C6.5 27 6.5 33 3 37 C5.5 41 5.5 46 3 50" stroke={primary} strokeWidth="1" strokeLinecap="round" opacity="0.72" />
          <circle cx="57" cy="3" r="1.4" fill={accent} opacity="0.9" />
          <circle cx="3" cy="57" r="1.4" fill={accent} opacity="0.9" />
        </>
      );
  }
};

/**
 * 14 Truly Distinct Corner Motifs (full version for End-of-Ayah cards, simplified clean version for Normal cards).
 * All corners strictly respect the Safe Perimeter Zone so text never collides.
 */
const CornerStyleSvg: React.FC<{
  styleId: AyahOrnamentStyle;
  palette: OrnamentPalette;
  subtle?: boolean;
  className?: string;
}> = ({ styleId, palette, subtle = false, className = '' }) => {
  const { primary, accent, rosetteBg } = palette;

  if (subtle) {
    // Simplified, calm, lightweight matching corner signature for Normal Cards
    switch (styleId) {
      case 'kufic':
        return (
          <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
            <path d="M2 36 V2 H36 M2 11 H11 V2" stroke={primary} strokeWidth="1.2" opacity="0.65" />
            <rect x="4.5" y="4.5" width="3.5" height="3.5" fill={accent} opacity="0.7" />
          </svg>
        );
      case 'royal_minimal':
        return (
          <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
            <path d="M2 36 V11 C7 11 11 7 11 2 H36" stroke={primary} strokeWidth="1.15" opacity="0.6" />
            <circle cx="5.5" cy="5.5" r="1.4" fill={accent} opacity="0.75" />
          </svg>
        );
      case 'andalusi':
      case 'ottoman':
        return (
          <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
            <path d="M2 36 V10 C2 5.5 5.5 2 10 2 H36" stroke={primary} strokeWidth="1.2" opacity="0.62" />
            <path d="M4 4 C9 4 12 7 12 12 C7 12 4 9 4 4 Z" fill={rosetteBg} stroke={accent} strokeWidth="0.85" />
            <circle cx="20" cy="2" r="1.1" fill={accent} opacity="0.65" />
            <circle cx="2" cy="20" r="1.1" fill={accent} opacity="0.65" />
          </svg>
        );
      case 'mamluk':
      case 'moroccan':
      case 'seljuk':
        return (
          <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
            <path d="M2 36 V9 L9 2 H36" stroke={primary} strokeWidth="1.2" opacity="0.62" />
            <path d="M8 3 L12 8 L8 13 L3 8 Z" fill={rosetteBg} stroke={accent} strokeWidth="0.9" />
          </svg>
        );
      case 'geometric_hex':
        return (
          <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
            <path d="M2 36 V10 L7 5 L10 2 H36" stroke={primary} strokeWidth="1.2" opacity="0.6" />
            <polygon points="8,3 12,5.5 12,10.5 8,13 4,10.5 4,5.5" fill={rosetteBg} stroke={accent} strokeWidth="0.85" />
          </svg>
        );
      case 'damascene':
      case 'fatimid':
      case 'crescent_arch':
        return (
          <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
            <path d="M2 35 V12 C2 6.5 6.5 2 12 2 H35" stroke={primary} strokeWidth="1.15" opacity="0.6" strokeLinecap="round" />
            <path d="M6 6 C11 5 14 8 13 13 C8 14 5 11 6 6 Z" fill={accent} fillOpacity="0.22" stroke={primary} strokeWidth="0.8" />
          </svg>
        );
      case 'persian_tazhib':
      case 'abbasid':
      case 'madinah':
      default:
        return (
          <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
            <path d="M2 35 V10 C2 5.6 5.6 2 10 2 H35" stroke={primary} strokeWidth="1.15" opacity="0.6" strokeLinecap="round" />
            <path d="M5.5 28 V11 C5.5 7.9 7.9 5.5 11 5.5 H28" stroke={accent} strokeWidth="0.7" opacity="0.55" />
            <circle cx="8" cy="8" r="1.5" fill={primary} opacity="0.7" />
          </svg>
        );
    }
  }

  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <CornerArtworkPaths styleId={styleId} palette={palette} />
    </svg>
  );
};

const getSideFinialViewBox = (styleId: AyahOrnamentStyle): { w: number; h: number } => {
  if (styleId === 'crescent_arch') return { w: 20, h: 74 };
  if (styleId === 'geometric_hex' || styleId === 'damascene') return { w: 20, h: 72 };
  return { w: 18, h: 68 };
};

const SideFinialPaths: React.FC<{
  styleId: AyahOrnamentStyle;
  palette: OrnamentPalette;
}> = ({ styleId, palette }) => {
  const { primary, accent, jewel, rosetteBg } = palette;

  if (styleId === 'crescent_arch') {
    return (
      <>
        <line x1="8" y1="3" x2="8" y2="21" stroke={primary} strokeWidth="1.1" />
        <path
          d="M8 21 C13 25 15 31 15 37 C15 43 12 49 8 53 C4 49 1 43 1 37 C1 31 3 25 8 21 Z"
          fill={rosetteBg}
          stroke={primary}
          strokeWidth="1.2"
        />
        <circle cx="8" cy="37" r="3" fill={accent} fillOpacity="0.65" />
        <line x1="8" y1="53" x2="8" y2="66" stroke={accent} strokeWidth="1" />
        <circle cx="8" cy="69" r="1.6" fill={primary} />
      </>
    );
  }

  if (styleId === 'kufic' || styleId === 'mamluk') {
    return (
      <>
        <path d="M2 6 V22 H11 V46 H2 V62" stroke={primary} strokeWidth="1.35" fill={rosetteBg} />
        <rect x="4" y="28" width="6" height="12" stroke={accent} strokeWidth="1" />
        <rect x="13" y="32" width="3" height="4" fill={accent} />
      </>
    );
  }

  if (styleId === 'geometric_hex') {
    return (
      <>
        <polygon points="8,18 14,22 14,30 8,34 2,30 2,22" fill={rosetteBg} stroke={primary} strokeWidth="1.1" />
        <polygon points="8,38 14,42 14,50 8,54 2,50 2,42" fill={rosetteBg} stroke={primary} strokeWidth="1.1" />
        <circle cx="8" cy="36" r="2.2" fill={accent} />
      </>
    );
  }

  if (styleId === 'moroccan' || styleId === 'seljuk') {
    return (
      <>
        <path d="M2 8 V20 L14 34 L2 48 V60" stroke={primary} strokeWidth="1.3" fill={rosetteBg} />
        <path d="M3 26 L10 34 L3 42" stroke={accent} strokeWidth="1.05" />
        <circle cx="15.5" cy="34" r="1.5" fill={jewel} />
      </>
    );
  }

  if (styleId === 'damascene') {
    return (
      <>
        <path d="M4 6 C12 18 2 28 11 36 C2 44 12 54 4 66" stroke={primary} strokeWidth="1.2" strokeLinecap="round" />
        <path d="M11 36 C16 32 18 36 11 40 Z" fill={accent} fillOpacity="0.45" stroke={primary} strokeWidth="0.8" />
        <circle cx="4" cy="4" r="1.3" fill={accent} />
        <circle cx="4" cy="68" r="1.3" fill={accent} />
      </>
    );
  }

  return (
    <>
      <path
        d="M2 6 V22 C5.5 25 13 30 13 34 C13 38 5.5 43 2 46 V62"
        stroke={primary}
        strokeWidth="1.2"
        strokeLinecap="round"
        fill={rosetteBg}
      />
      <path d="M4.5 29 L9.5 34 L4.5 39" stroke={accent} strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="2" cy="3" r="1.2" fill={accent} />
      <circle cx="2" cy="65" r="1.2" fill={accent} />
      <circle cx="15" cy="34" r="1.2" fill={primary} />
    </>
  );
};

/**
 * Side Marginal Finials (حلية جانبية) tailored uniquely to each architectural family.
 */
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
  if (styleId === 'mamluk') return { w: 48, h: 40, centerY: 20 };
  if (styleId === 'ottoman') return { w: 44, h: 40, centerY: 21 };
  if (styleId === 'persian_tazhib') return { w: 44, h: 40, centerY: 20 };
  if (styleId === 'fatimid' || styleId === 'crescent_arch') return { w: 40, h: 40, centerY: 21 };
  return { w: 40, h: 40, centerY: 20 };
};

const MedallionShapePaths: React.FC<{
  styleId: AyahOrnamentStyle;
  palette: OrnamentPalette;
  cardFill?: string;
}> = ({ styleId, palette, cardFill = 'var(--app-card)' }) => {
  const { primary, accent, rosetteBg } = palette;

  switch (styleId) {
    case 'ottoman':
      return (
        <>
          <path
            d="M22 2 C25 7 35 10 37 20 C38 29 31 37 22 37 C13 37 6 29 7 20 C9 10 19 7 22 2 Z"
            fill={rosetteBg}
            stroke={primary}
            strokeWidth="1.4"
          />
          <circle cx="22" cy="21" r="10" stroke={accent} strokeWidth="1" />
          <circle cx="22" cy="3.5" r="1.5" fill={accent} />
        </>
      );
    case 'andalusi':
    case 'seljuk':
      return (
        <>
          {[0, 30, 60].map((deg) => (
            <rect
              key={deg}
              x="9"
              y="9"
              width="22"
              height="22"
              rx="1.5"
              transform={`rotate(${deg} 20 20)`}
              fill={rosetteBg}
              stroke={primary}
              strokeWidth="1.05"
            />
          ))}
          <circle cx="20" cy="20" r="9.5" fill={cardFill} stroke={accent} strokeWidth="1" />
        </>
      );
    case 'kufic':
      return (
        <>
          <path
            d="M12 4 H28 V8 H32 V12 H36 V28 H32 V32 H28 V36 H12 V32 H8 V28 H4 V12 H8 V8 H12 Z"
            fill={rosetteBg}
            stroke={primary}
            strokeWidth="1.35"
          />
          <rect x="11" y="11" width="18" height="18" stroke={accent} strokeWidth="0.95" />
        </>
      );
    case 'mamluk':
      return (
        <>
          <path
            d="M12 6 H36 L44 20 L36 34 H12 L4 20 Z"
            fill={rosetteBg}
            stroke={primary}
            strokeWidth="1.4"
          />
          <path d="M14 10 H34 L40 20 L34 30 H14 L8 20 Z" stroke={accent} strokeWidth="0.9" />
        </>
      );
    case 'geometric_hex':
      return (
        <>
          <polygon points="20,3 35,11.5 35,28.5 20,37 5,28.5 5,11.5" fill={rosetteBg} stroke={primary} strokeWidth="1.35" />
          <polygon points="20,7.5 31,13.8 31,26.2 20,32.5 9,26.2 9,13.8" stroke={accent} strokeWidth="0.9" />
        </>
      );
    case 'persian_tazhib':
      return (
        <>
          <path
            d="M22 3 C26 7 31 6 34 11 C38 15 38 25 34 29 C31 34 26 33 22 37 C18 33 13 34 10 29 C6 25 6 15 10 11 C13 6 18 7 22 3 Z"
            fill={primary}
            fillOpacity="0.2"
            stroke={primary}
            strokeWidth="1.35"
          />
          <circle cx="22" cy="20" r="10" fill={cardFill} stroke={accent} strokeWidth="1.1" />
        </>
      );
    case 'fatimid':
    case 'crescent_arch':
      return (
        <>
          <path
            d="M20 3 C29 9 35 16 34 24 C33 32 27 36 20 36 C13 36 7 32 6 24 C5 16 11 9 20 3 Z"
            fill={rosetteBg}
            stroke={primary}
            strokeWidth="1.3"
          />
          <circle cx="20" cy="21" r="9.5" stroke={accent} strokeWidth="0.95" />
        </>
      );
    case 'royal_minimal':
    case 'abbasid':
      return (
        <>
          <circle cx="20" cy="20" r="14.5" fill={rosetteBg} stroke={primary} strokeWidth="1.25" />
          <circle cx="20" cy="20" r="11" stroke={accent} strokeWidth="0.9" strokeDasharray={styleId === 'abbasid' ? '2 2' : undefined} />
          <circle cx="20" cy="4" r="1.3" fill={accent} />
          <circle cx="20" cy="36" r="1.3" fill={accent} />
        </>
      );
    case 'moroccan':
    case 'damascene':
    case 'madinah':
    default:
      return (
        <>
          <rect x="8.5" y="8.5" width="23" height="23" rx="2" fill={rosetteBg} stroke={primary} strokeWidth="1.25" />
          <rect
            x="8.5"
            y="8.5"
            width="23"
            height="23"
            rx="2"
            transform="rotate(45 20 20)"
            fill={rosetteBg}
            stroke={primary}
            strokeWidth="1.25"
          />
          <circle cx="20" cy="20" r="10" stroke={accent} strokeWidth="0.95" />
        </>
      );
  }
};

const CrownWingPaths: React.FC<{
  styleId: AyahOrnamentStyle;
  palette: OrnamentPalette;
}> = ({ styleId, palette }) => {
  const { primary, accent, jewel, rosetteBg } = palette;
  return (
    <>
      {styleId === 'kufic' || styleId === 'mamluk' ? (
        <path d="M3 6 H17 V2.5 H28 V9.5 H38 V6 H45" stroke={primary} strokeWidth="1.15" />
      ) : styleId === 'moroccan' || styleId === 'geometric_hex' ? (
        <>
          <path d="M4 6 L12 2.5 L20 6 L12 9.5 Z" fill={rosetteBg} stroke={primary} strokeWidth="0.95" />
          <path d="M22 6 L30 2.5 L38 6 L30 9.5 Z" fill={rosetteBg} stroke={accent} strokeWidth="0.95" />
          <line x1="38" y1="6" x2="46" y2="6" stroke={primary} strokeWidth="1" />
        </>
      ) : styleId === 'persian_tazhib' ? (
        <path d="M3 6 C10 1 16 11 24 6 C32 1 38 10 46 6" stroke={accent} strokeWidth="1.25" strokeLinecap="round" />
      ) : (
        <path d="M3 6 H15 C22 6 26 2 34 6 C38 8 42 6 46 6" stroke={primary} strokeWidth="1.05" strokeLinecap="round" opacity="0.82" />
      )}
      <circle cx="3" cy="6" r="1.25" fill={jewel} />
    </>
  );
};

const BottomRosettePaths: React.FC<{
  styleId: AyahOrnamentStyle;
  palette: OrnamentPalette;
}> = ({ styleId, palette }) => (
  <>
    {styleId === 'kufic' || styleId === 'mamluk' ? (
      <path d="M6 5 H42 V2 H68 V8 H42 V5 M68 5 H104" stroke={palette.primary} strokeWidth="1.05" opacity="0.78" />
    ) : (
      <>
        <path
          d="M4 5 H42 C47 5 51 1.8 55 1.8 C59 1.8 63 5 68 5 H106"
          stroke={palette.primary}
          strokeWidth="1"
          strokeLinecap="round"
          opacity="0.76"
        />
        <path
          d="M42 5 C47 5 51 8.2 55 8.2 C59 8.2 63 5 68 5"
          stroke={palette.accent}
          strokeWidth="0.85"
          fill={palette.rosetteBg}
        />
      </>
    )}
    <path d="M55 3 L57.5 5 L55 7 L52.5 5 Z" fill={palette.jewel} opacity="0.9" />
    <circle cx="4" cy="5" r="1" fill={palette.accent} />
    <circle cx="106" cy="5" r="1" fill={palette.accent} />
  </>
);

/**
 * Top Ayah-End Medallion Crown Renderer tailored uniquely to each of the 14 styles.
 */
const CrownMedallionSvg: React.FC<{
  styleId: AyahOrnamentStyle;
  palette: OrnamentPalette;
  ayahNumberLabel?: string;
  compact?: boolean;
}> = ({ styleId, palette, ayahNumberLabel, compact = false }) => {
  const { text } = palette;
  const sizeClass = compact ? 'w-5 h-5' : 'w-7 h-7 sm:w-8 sm:h-8';
  const wingClass = compact ? 'w-6 h-2.5' : 'w-9 sm:w-12 h-3';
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
 * Dual-tier Illuminated Mushaf Ornament System (14 distinct Islamic styles):
 * - variant="ayah_end": Rich illuminated corners, marginal side finials, Ayah-End crown, and edge accent.
 * - variant="subtle":   Calm, simplified matching corner accents + whisper-thin hairline for normal cards.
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
    const subtleCornerClass = compact ? 'w-4 h-4' : 'w-6 h-6 sm:w-7 sm:h-7';
    return (
      <div className="absolute inset-0 pointer-events-none select-none z-10 overflow-hidden" aria-hidden="true">
        {/* Whisper-thin inner perimeter hairline */}
        <div
          className={compact ? 'absolute inset-[3px]' : 'absolute inset-[4px]'}
          style={{
            border: `1px solid ${palette.primary}`,
            opacity: 0.14,
          }}
        />
        {/* Simplified matching 4 corner accents */}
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
  const cornerSizeClass = compact ? 'w-6 h-6' : 'w-9 h-9 sm:w-10 sm:h-10';
  const sideSizeClass = compact ? 'w-2 h-8' : 'w-3.5 h-13 sm:w-4 sm:h-15';

  const frameBorderStyle =
    styleId === 'ottoman' || styleId === 'abbasid'
      ? `1px dashed ${palette.primary}`
      : styleId === 'mamluk' || styleId === 'kufic'
        ? `1.5px solid ${palette.primary}`
        : `1px solid ${palette.primary}`;

  return (
    <div className="absolute inset-0 pointer-events-none select-none z-10 overflow-hidden" aria-hidden="true">
      {/* Inner manuscript border */}
      <div
        className={compact ? 'absolute inset-[3px]' : 'absolute inset-[4px]'}
        style={{
          border: frameBorderStyle,
          opacity: styleId === 'royal_minimal' ? 0.36 : 0.28,
        }}
      />

      {/* Second fine inner rule for Abbasid & Mamluk & Tazhib */}
      {(styleId === 'abbasid' || styleId === 'mamluk' || styleId === 'persian_tazhib') && !compact && (
        <div
          className="absolute inset-[7px]"
          style={{
            border: `0.75px solid ${palette.accent}`,
            opacity: 0.3,
          }}
        />
      )}

      {/* Soft illuminated corner glow wash */}
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at 0% 0%, ${palette.tint} 0%, transparent 26%), radial-gradient(circle at 100% 0%, ${palette.tint} 0%, transparent 26%), radial-gradient(circle at 0% 100%, ${palette.tint} 0%, transparent 26%), radial-gradient(circle at 100% 100%, ${palette.tint} 0%, transparent 26%)`,
        }}
      />

      {/* Four Symmetrical Perimeter Corner Ornaments */}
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

      {/* Left & Right Marginal Finials (حلية جانبية) */}
      {styleId !== 'royal_minimal' && (
        <>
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
        </>
      )}

      {/* Top Center Illuminated Ayah-End Crown */}
      {showTopCrest && (
        <CrownMedallionSvg
          styleId={styleId}
          palette={palette}
          ayahNumberLabel={ayahNumberLabel}
          compact={compact}
        />
      )}

      {/* Ultra-slim Bottom Edge Accent (sits strictly at y=2..9px, well below footer text) */}
      {showBottomRosette && (
        <svg
          viewBox="0 0 110 10"
          fill="none"
          className={`absolute bottom-[1px] left-1/2 -translate-x-1/2 ${
            compact ? 'w-14 h-2' : 'w-20 sm:w-28 h-2'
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
  const cornerSize = Math.round(52 * s);

  const sideVb = getSideFinialViewBox(styleId);
  const sideHeight = Math.round(74 * s);
  const sideWidth = Math.round((sideVb.w / sideVb.h) * sideHeight);

  const medVb = getMedallionViewBox(styleId);
  const medallionH = Math.round(34 * s);
  const mScale = medallionH / medVb.h;
  const crestTopY = Math.round(8.5 * s);
  const crestCenterY = crestTopY + medVb.centerY * mScale;
  const medallionInnerRadius = 9.5 * mScale;

  const bottomW = Math.round(126 * s);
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
 * Self-contained pure-vector composite SVG of the exact card ornament frame (all 14 styles)
 * using pure `<g transform>` groups (zero nested `<svg>` or CSS variables) so Canvas
 * rasterization renders razor-sharp across every desktop & mobile browser.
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

  const cScale = m.cornerSize / 64;

  const sideVb = getSideFinialViewBox(styleId);
  const sideScale = m.sideHeight / sideVb.h;
  const sideY = (height - m.sideHeight) / 2;

  const medVb = getMedallionViewBox(styleId);
  const medallionH = Math.round(34 * s);
  const mScale = medallionH / medVb.h;
  const medallionW = medVb.w * mScale;
  const medallionX = (width - medallionW) / 2;
  const crestTopY = Math.round(8.5 * s);

  const wingW = Math.round(56 * s);
  const wScale = wingW / 48;
  const wingH = 12 * wScale;
  const wingGap = Math.round(4 * s);
  const wingY = crestTopY + medallionH / 2 - wingH / 2;

  const bottomW = Math.round(126 * s);
  const bScale = bottomW / 110;
  const bottomH = 10 * bScale;
  const bottomX = (width - bottomW) / 2;
  const bottomY = height - bottomH - Math.round(3.5 * s);

  const isDashedOuter = styleId === 'ottoman' || styleId === 'abbasid';
  const isBoldOuter = styleId === 'mamluk' || styleId === 'kufic';
  const isDoubleRuled =
    styleId === 'abbasid' || styleId === 'mamluk' || styleId === 'persian_tazhib';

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
        opacity={styleId === 'royal_minimal' ? 0.42 : 0.34}
      />

      {/* Second Fine Inner Illuminated Rule */}
      <rect
        x={m.innerInset}
        y={m.innerInset}
        width={width - m.innerInset * 2}
        height={height - m.innerInset * 2}
        stroke={palette.accent}
        strokeWidth={0.78 * s}
        opacity={isDoubleRuled ? 0.42 : 0.24}
      />

      {/* Four Symmetrical Perimeter Corner Artworks (exact match to card corners) */}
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

      {/* Left & Right Marginal Finials (حلية جانبية) */}
      {styleId !== 'royal_minimal' && (
        <>
          <g transform={`translate(${m.cornerInset}, ${sideY}) scale(${sideScale}, ${sideScale})`}>
            <SideFinialPaths styleId={styleId} palette={palette} />
          </g>
          <g transform={`translate(${width - m.cornerInset}, ${sideY}) scale(${-sideScale}, ${sideScale})`}>
            <SideFinialPaths styleId={styleId} palette={palette} />
          </g>
        </>
      )}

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
