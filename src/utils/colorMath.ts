import {CSSProperties} from 'react';
import {
  FONT_OPTIONS,
  SpammerConfig,
  StyleColorKey,
  getContrastInk,
  isLightColor,
  resolveActiveFont,
} from '../types/spammer';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface HsvColor {
  h: number; // 0..360
  s: number; // 0..1
  v: number; // 0..1
}

export function normalizeHex(raw: string, fallback = '#f29bb2'): string {
  const clean = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return (
      '#' +
      clean
        .split('')
        .map((ch) => ch + ch)
        .join('')
        .toLowerCase()
    );
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `#${clean.toLowerCase()}`;
  }
  return fallback;
}

export function hexToRgb(hex: string): RgbColor {
  const norm = normalizeHex(hex, '#000000').slice(1);
  return {
    r: parseInt(norm.slice(0, 2), 16),
    g: parseInt(norm.slice(2, 4), 16),
    b: parseInt(norm.slice(4, 6), 16),
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const h = (n: number) => clamp(n).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

export function rgbToHsv(r: number, g: number, b: number): HsvColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return {h, s, v: max};
}

export function hsvToRgb(h: number, s: number, v: number): RgbColor {
  const hn = ((h % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hn < 60) [r, g, b] = [c, x, 0];
  else if (hn < 120) [r, g, b] = [x, c, 0];
  else if (hn < 180) [r, g, b] = [0, c, x];
  else if (hn < 240) [r, g, b] = [0, x, c];
  else if (hn < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255),
  };
}

export function hexToHsv(hex: string): HsvColor {
  const {r, g, b} = hexToRgb(hex);
  return rgbToHsv(r, g, b);
}

export function hsvToHex(h: number, s: number, v: number): string {
  const {r, g, b} = hsvToRgb(h, s, v);
  return rgbToHex(r, g, b);
}

export function hexToRgba(hex: string, alpha: number): string {
  const {r, g, b} = hexToRgb(hex);
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(3))})`;
}

export function mixHex(hexA: string, hexB: string, weightB: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const t = Math.max(0, Math.min(1, weightB));
  return rgbToHex(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t);
}

export function relativeLuminance(hex: string): number {
  const {r, g, b} = hexToRgb(hex);
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

export type ColorTargetGroup = 'text' | 'blocks' | 'borders';

export interface StyleColorTargetDef {
  key: StyleColorKey;
  group: ColorTargetGroup;
  label: string;
  hint: string;
  supportsAlpha?: boolean;
  defaultAlpha?: number;
  contrastAgainst?: StyleColorKey;
}

export const STYLE_COLOR_TARGETS: StyleColorTargetDef[] = [
  // Text & Fonts
  {key: 'titleText', group: 'text', label: 'Title text', hint: 'Top heading & app name', contrastAgainst: 'shellBg'},
  {key: 'bodyText', group: 'text', label: 'Body & input text', hint: 'Controls & dropdown values', contrastAgainst: 'inputBg'},
  {key: 'mutedText', group: 'text', label: 'Labels & hints', hint: 'Field labels & helper text', contrastAgainst: 'shellBg'},
  {key: 'monoText', group: 'text', label: 'Numbers & counters', hint: 'Timer, rate & hex values', contrastAgainst: 'shellBg'},
  {key: 'activeTabText', group: 'text', label: 'Active tab text', hint: 'Selected tab label', contrastAgainst: 'activeTabBg'},
  {key: 'accentBtnText', group: 'text', label: 'Main button text', hint: 'Start & Done button ink', contrastAgainst: 'accentBtnBg'},
  {key: 'ghostBtnText', group: 'text', label: 'Secondary button text', hint: 'Ghost & header icon buttons', contrastAgainst: 'ghostBtnBg'},
  // Blocks & Surfaces
  {key: 'shellBg', group: 'blocks', label: 'Window background', hint: 'Main widget base color'},
  {key: 'blockBg', group: 'blocks', label: 'Card & block fill', hint: 'Grouped panels & Studio cards', supportsAlpha: true, defaultAlpha: 0.78},
  {key: 'inputBg', group: 'blocks', label: 'Input field fill', hint: 'Number, text & select boxes', supportsAlpha: true, defaultAlpha: 0.08},
  {key: 'trackBg', group: 'blocks', label: 'Tab bar track', hint: 'Segmented switch background', supportsAlpha: true, defaultAlpha: 0.32},
  {key: 'activeTabBg', group: 'blocks', label: 'Active tab fill', hint: 'Highlighted tab pill', supportsAlpha: true, defaultAlpha: 0.16},
  {key: 'ghostBtnBg', group: 'blocks', label: 'Secondary button fill', hint: 'Outline & utility buttons', supportsAlpha: true, defaultAlpha: 0.07},
  {key: 'accentBtnBg', group: 'blocks', label: 'Main accent & button', hint: 'Primary CTA & slider thumb'},
  {key: 'glowColor', group: 'blocks', label: 'Top ambient glow', hint: 'Soft tint across the top edge'},
  // Borders & Outlines
  {key: 'shellBorder', group: 'borders', label: 'Outer window border', hint: 'Frame around the widget', supportsAlpha: true, defaultAlpha: 0.9},
  {key: 'blockBorder', group: 'borders', label: 'Card & block border', hint: 'Edges around grouped blocks', supportsAlpha: true, defaultAlpha: 0.25},
  {key: 'inputBorder', group: 'borders', label: 'Input field border', hint: 'Outline on inputs & selects', supportsAlpha: true, defaultAlpha: 0.18},
  {key: 'btnBorder', group: 'borders', label: 'Button border', hint: 'Outline on secondary buttons', supportsAlpha: true, defaultAlpha: 0.16},
  {key: 'dividerColor', group: 'borders', label: 'Divider lines', hint: 'Hairlines separating sections', supportsAlpha: true, defaultAlpha: 0.12},
  {key: 'focusRing', group: 'borders', label: 'Focus ring', hint: 'Active outline & keyboard focus', supportsAlpha: true, defaultAlpha: 0.65},
];

export interface ResolvedThemeTokens {
  cssVars: CSSProperties;
  effectiveColors: Record<StyleColorKey, string>;
  effectiveAlpha: Record<StyleColorKey, number>;
  isLight: boolean;
}

export function resolveThemeTokens(config: SpammerConfig): ResolvedThemeTokens {
  const layout = config.uiLayout;
  const cs = layout.customStyle;
  const ov = cs.colors || {};
  const oa = cs.colorAlpha || {};

  const shellBg = normalizeHex(ov.shellBg || config.bgColor, '#161213');
  const surfaceBase = normalizeHex(layout.surfaceColor, '#1e191b');
  const isLight = isLightColor(ov.shellBg ? shellBg : surfaceBase);
  const accentBase = normalizeHex(ov.accentBtnBg || layout.accentColor, '#f29bb2');
  const borderBase = normalizeHex(layout.borderColor, isLight ? '#d7d1c7' : '#3a3134');
  const textBase = normalizeHex(layout.textColor, isLight ? '#1a1816' : '#f7f4f2');

  const inkNeutral = isLight ? '#181614' : '#ffffff';
  const mutedAuto = isLight ? mixHex(textBase, '#646b75', 0.55) : mixHex(textBase, '#8d96a6', 0.58);
  const inputAuto = isLight ? '#181614' : '#ffffff';
  const trackAuto = isLight ? '#181614' : '#000000';
  const activeTabBgAuto = isLight ? '#ffffff' : '#ffffff';
  const ghostBgAuto = isLight ? '#ffffff' : '#ffffff';
  const btnBorderAuto = isLight ? '#181614' : '#ffffff';
  const dividerAuto = isLight ? '#181614' : '#ffffff';
  const blockBgAuto = isLight ? surfaceBase : mixHex(surfaceBase, '#0d1015', 0.18);
  const sidebarBg = isLight ? mixHex(shellBg, '#e6e8ec', 0.35) : mixHex(shellBg, '#0a0c10', 0.42);
  const shellOpacity = typeof cs.shellOpacity === 'number' ? Math.max(0, Math.min(1, cs.shellOpacity)) : 1;
  const sidebarOpacity = typeof cs.sidebarOpacity === 'number' ? Math.max(0, Math.min(1, cs.sidebarOpacity)) : 1;
  const uiOpacity = typeof cs.uiOpacity === 'number' ? Math.max(0.2, Math.min(1, cs.uiOpacity)) : 1;

  const effectiveColors: Record<StyleColorKey, string> = {
    titleText: normalizeHex(ov.titleText || textBase, textBase),
    bodyText: normalizeHex(ov.bodyText || textBase, textBase),
    mutedText: normalizeHex(ov.mutedText || mutedAuto, mutedAuto),
    monoText: normalizeHex(ov.monoText || textBase, textBase),
    activeTabText: normalizeHex(ov.activeTabText || (isLight ? '#181614' : '#ffffff'), '#ffffff'),
    accentBtnText: normalizeHex(ov.accentBtnText || getContrastInk(accentBase), '#120f10'),
    ghostBtnText: normalizeHex(ov.ghostBtnText || (isLight ? '#2b2723' : '#d8d4d8'), '#d8d4d8'),

    shellBg,
    blockBg: normalizeHex(ov.blockBg || blockBgAuto, blockBgAuto),
    inputBg: normalizeHex(ov.inputBg || inputAuto, inputAuto),
    trackBg: normalizeHex(ov.trackBg || trackAuto, trackAuto),
    activeTabBg: normalizeHex(ov.activeTabBg || activeTabBgAuto, activeTabBgAuto),
    ghostBtnBg: normalizeHex(ov.ghostBtnBg || ghostBgAuto, ghostBgAuto),
    accentBtnBg: accentBase,
    glowColor: normalizeHex(ov.glowColor || accentBase, accentBase),

    shellBorder: normalizeHex(
      ov.shellBorder || (config.alwaysOnTop ? accentBase : borderBase),
      borderBase
    ),
    blockBorder: normalizeHex(ov.blockBorder || borderBase, borderBase),
    inputBorder: normalizeHex(ov.inputBorder || btnBorderAuto, borderBase),
    btnBorder: normalizeHex(ov.btnBorder || btnBorderAuto, borderBase),
    dividerColor: normalizeHex(ov.dividerColor || dividerAuto, borderBase),
    focusRing: normalizeHex(ov.focusRing || accentBase, accentBase),
  };

  const defaultAlphaFor = (key: StyleColorKey): number => {
    switch (key) {
      case 'blockBg':
        return cs.blockOpacity;
      case 'inputBg':
        return ov.inputBg ? 0.85 : isLight ? 0.05 : 0.06;
      case 'trackBg':
        return ov.trackBg ? 0.85 : isLight ? 0.08 : 0.3;
      case 'activeTabBg':
        return ov.activeTabBg ? 0.92 : isLight ? 1 : 0.14;
      case 'ghostBtnBg':
        return ov.ghostBtnBg ? 0.85 : isLight ? 0.72 : 0.06;
      case 'shellBorder':
        return ov.shellBorder ? 1 : 0.9;
      case 'blockBorder':
        return ov.blockBorder ? 1 : isLight ? 0.85 : 0.75;
      case 'inputBorder':
        return ov.inputBorder ? 1 : isLight ? 0.15 : 0.12;
      case 'btnBorder':
        return ov.btnBorder ? 1 : isLight ? 0.15 : 0.12;
      case 'dividerColor':
        return ov.dividerColor ? 1 : isLight ? 0.1 : 0.09;
      case 'focusRing':
        return 0.6;
      default:
        return 1;
    }
  };

  const effectiveAlpha = {} as Record<StyleColorKey, number>;
  for (const t of STYLE_COLOR_TARGETS) {
    const customA = oa[t.key];
    effectiveAlpha[t.key] = typeof customA === 'number' ? customA : defaultAlphaFor(t.key);
  }

  const resolvedBorderColor = hexToRgba(effectiveColors.shellBorder, effectiveAlpha.shellBorder);
  const borderWidth = cs.borderStyle === 'none' ? 0 : cs.borderWidthPx;
  const shadowColor = effectiveColors.shellBorder;
  const shadowOp = typeof cs.shadowOpacity === 'number' ? cs.shadowOpacity : 0.72;

  let shellShadow = 'none';
  if (cs.shadowStyle === 'soft') {
    shellShadow = isLight
      ? `0 22px 54px -20px rgba(24, 20, 16, ${(0.34 * shadowOp).toFixed(2)}), inset 0 1px 0 rgba(255, 255, 255, 0.65)`
      : `0 28px 68px -18px rgba(0, 0, 0, ${shadowOp.toFixed(2)}), inset 0 1px 0 rgba(255, 255, 255, 0.1)`;
  } else if (cs.shadowStyle === 'deep') {
    shellShadow = `0 38px 98px -12px rgba(0, 0, 0, ${Math.min(0.95, shadowOp + 0.15).toFixed(2)}), 0 0 42px -14px ${hexToRgba(effectiveColors.glowColor, Math.min(0.55, cs.glowStrength + 0.14))}`;
  } else if (cs.shadowStyle === 'hard') {
    shellShadow = `8px 8px 0 ${hexToRgba(mixHex(shadowColor, '#000000', 0.18), Math.max(0.25, shadowOp))}`;
  } else if (cs.shadowStyle === 'glow') {
    shellShadow = `0 0 0 1px ${hexToRgba(effectiveColors.glowColor, 0.25)}, 0 0 ${Math.round(32 + shadowOp * 44)}px -4px ${hexToRgba(effectiveColors.glowColor, Math.min(0.75, shadowOp * 0.65))}`;
  } else if (cs.shadowStyle === 'inset') {
    shellShadow = `inset 0 2px 24px rgba(0, 0, 0, ${(0.55 * shadowOp).toFixed(2)}), 0 18px 40px -20px rgba(0, 0, 0, ${(0.5 * shadowOp).toFixed(2)})`;
  }

  const basePadPx = layout.density === 'compact' ? 12 : layout.density === 'roomy' ? 22 : 16;
  const padPx = typeof cs.paddingPx === 'number' ? cs.paddingPx : basePadPx;
  const monoFontEntry =
    FONT_OPTIONS.find((f) => f.id === cs.monoFontId) ||
    FONT_OPTIONS.find((f) => f.id === 'jetbrains') ||
    FONT_OPTIONS[0];
  const displayFontEntry =
    cs.displayFontId && cs.displayFontId !== 'same'
      ? FONT_OPTIONS.find((f) => f.id === cs.displayFontId) || null
      : null;
  const appFont = resolveActiveFont(config).cssFamily;
  const displayFont = displayFontEntry ? displayFontEntry.cssFamily : appFont;

  const hoverBoost = isLight ? 'rgba(24,22,20,0.08)' : 'rgba(255,255,255,0.11)';

  const motionMs =
    cs.motionSpeed === 'instant'
      ? '0ms'
      : cs.motionSpeed === 'snappy'
        ? '90ms'
        : cs.motionSpeed === 'relaxed'
          ? '320ms'
          : '160ms';

  const sat = typeof cs.shellSaturation === 'number' ? cs.shellSaturation : 1;
  const con = typeof cs.shellContrast === 'number' ? cs.shellContrast : 1;
  const bri = typeof cs.shellBrightness === 'number' ? cs.shellBrightness : 1;
  const hue = typeof cs.shellHueRotate === 'number' ? cs.shellHueRotate : 0;
  const hasFilter = sat !== 1 || con !== 1 || bri !== 1 || hue !== 0;
  const shellFilter = hasFilter
    ? `saturate(${sat}) contrast(${con}) brightness(${bri}) hue-rotate(${hue}deg)`
    : 'none';

  const btnRadius =
    typeof cs.buttonRadiusPx === 'number'
      ? `${cs.buttonRadiusPx}px`
      : layout.boxStyle === 'pill'
        ? '9999px'
        : layout.boxStyle === 'crisp'
          ? `${Math.min(6, cs.innerRadiusPx)}px`
          : `${cs.innerRadiusPx}px`;
  const inputRadius =
    typeof cs.inputRadiusPx === 'number'
      ? `${cs.inputRadiusPx}px`
      : layout.boxStyle === 'pill'
        ? '9999px'
        : layout.boxStyle === 'crisp'
          ? `${Math.min(6, cs.innerRadiusPx)}px`
          : `${cs.innerRadiusPx}px`;

  const secHex = normalizeHex(cs.bgSecondaryColor || mixHex(effectiveColors.shellBg, effectiveColors.accentBtnBg, 0.25), '#1f2937');
  const angle = typeof cs.bgGradientAngle === 'number' ? cs.bgGradientAngle : 135;
  let bgGradient = 'none';
  if (cs.bgGradientMode === 'linear') {
    bgGradient = `linear-gradient(${angle}deg, ${effectiveColors.shellBg} 0%, ${secHex} 100%)`;
  } else if (cs.bgGradientMode === 'radial') {
    bgGradient = `radial-gradient(ellipse 90% 80% at 50% 0%, ${secHex} 0%, ${effectiveColors.shellBg} 78%)`;
  } else if (cs.bgGradientMode === 'aurora') {
    bgGradient = `radial-gradient(circle at 15% 15%, ${hexToRgba(effectiveColors.accentBtnBg, 0.28)} 0%, transparent 45%), radial-gradient(circle at 85% 20%, ${hexToRgba(secHex, 0.55)} 0%, transparent 50%), radial-gradient(circle at 60% 90%, ${hexToRgba(effectiveColors.glowColor, 0.22)} 0%, transparent 48%), ${effectiveColors.shellBg}`;
  } else if (cs.bgGradientMode === 'split') {
    bgGradient = `linear-gradient(${angle}deg, ${effectiveColors.shellBg} 0%, ${effectiveColors.shellBg} 49.5%, ${secHex} 50.5%, ${secHex} 100%)`;
  }

  const pSize = typeof cs.bgPatternSize === 'number' ? cs.bgPatternSize : 22;
  const pOp = typeof cs.bgPatternOpacity === 'number' ? cs.bgPatternOpacity : 0.14;
  const pInk = isLight ? `rgba(15, 20, 28, ${pOp})` : `rgba(255, 255, 255, ${pOp})`;
  const pInkSoft = isLight ? `rgba(15, 20, 28, ${(pOp * 0.45).toFixed(3)})` : `rgba(255, 255, 255, ${(pOp * 0.45).toFixed(3)})`;
  let patternBg = 'none';
  let patternSizeCss = `${pSize}px ${pSize}px`;
  switch (cs.bgPattern) {
    case 'dots':
      patternBg = `radial-gradient(${pInk} 1.15px, transparent 1.15px)`;
      break;
    case 'radial-dots':
      patternBg = `radial-gradient(${pInk} 2px, transparent 2px), radial-gradient(${pInkSoft} 1px, transparent 1px)`;
      patternSizeCss = `${pSize}px ${pSize}px, ${Math.round(pSize / 2)}px ${Math.round(pSize / 2)}px`;
      break;
    case 'grid':
      patternBg = `linear-gradient(to right, ${pInk} 1px, transparent 1px), linear-gradient(to bottom, ${pInk} 1px, transparent 1px)`;
      break;
    case 'graph':
      patternBg = `linear-gradient(to right, ${pInk} 1px, transparent 1px), linear-gradient(to bottom, ${pInk} 1px, transparent 1px), linear-gradient(to right, ${pInkSoft} 1px, transparent 1px), linear-gradient(to bottom, ${pInkSoft} 1px, transparent 1px)`;
      patternSizeCss = `${pSize * 4}px ${pSize * 4}px, ${pSize * 4}px ${pSize * 4}px, ${pSize}px ${pSize}px, ${pSize}px ${pSize}px`;
      break;
    case 'stripes':
      patternBg = `repeating-linear-gradient(-45deg, ${pInk}, ${pInk} 1px, transparent 1px, transparent ${Math.max(6, Math.round(pSize / 2))}px)`;
      patternSizeCss = 'auto';
      break;
    case 'scanlines':
      patternBg = `repeating-linear-gradient(to bottom, ${pInk} 0px, ${pInk} 1px, transparent 1px, transparent ${Math.max(3, Math.round(pSize / 5))}px)`;
      patternSizeCss = 'auto';
      break;
    case 'crosshatch':
      patternBg = `repeating-linear-gradient(45deg, ${pInkSoft} 0px, ${pInkSoft} 1px, transparent 1px, transparent ${Math.max(8, Math.round(pSize / 2))}px), repeating-linear-gradient(-45deg, ${pInkSoft} 0px, ${pInkSoft} 1px, transparent 1px, transparent ${Math.max(8, Math.round(pSize / 2))}px)`;
      patternSizeCss = 'auto';
      break;
    case 'hex':
      patternBg = `radial-gradient(circle farthest-side at 0% 50%, transparent 23%, ${pInkSoft} 24%, ${pInkSoft} 27%, transparent 28%), radial-gradient(circle farthest-side at 100% 50%, transparent 23%, ${pInkSoft} 24%, ${pInkSoft} 27%, transparent 28%)`;
      patternSizeCss = `${pSize}px ${Math.round(pSize * 1.4)}px`;
      break;
    default:
      patternBg = 'none';
  }

  let glowBg = 'none';
  if (cs.glowStrength > 0) {
    if (cs.glowStyle === 'corners') {
      glowBg = `radial-gradient(circle at 0% 0%, var(--ex-glow-color) 0%, transparent 45%), radial-gradient(circle at 100% 100%, var(--ex-glow-color) 0%, transparent 45%)`;
    } else if (cs.glowStyle === 'bottom') {
      glowBg = `radial-gradient(ellipse 85% 60% at 50% 100%, var(--ex-glow-color) 0%, transparent 72%)`;
    } else if (cs.glowStyle === 'halo') {
      glowBg = `radial-gradient(circle at 50% 50%, var(--ex-glow-color) 0%, transparent 65%)`;
    } else {
      glowBg = `radial-gradient(ellipse 80% 55% at 50% 0%, var(--ex-glow-color) 0%, transparent 72%)`;
    }
  }

  const cssVars = {
    '--app-font': appFont,
    '--display-font': displayFont,
    '--mono-font': monoFontEntry.cssFamily,
    '--ex-bg': effectiveColors.shellBg,
    '--ex-shell-bg': hexToRgba(effectiveColors.shellBg, shellOpacity),
    '--ex-shell-opacity': String(shellOpacity),
    '--ex-ui-opacity': String(uiOpacity),
    '--ex-bg-gradient': bgGradient,
    '--ex-pattern': patternBg,
    '--ex-pattern-size': patternSizeCss,
    '--ex-glow-bg': glowBg,
    '--ex-vignette': String(cs.vignetteStrength ?? 0),
    '--ex-filter': shellFilter,
    '--ex-motion': motionMs,
    '--ex-btn-radius': btnRadius,
    '--ex-input-radius': inputRadius,
    '--ex-btn-weight': cs.buttonWeight || '600',
    '--ex-heading-weight': cs.headingWeight || '600',
    '--ex-display-transform': cs.displayTransform || 'none',
    '--ex-line-height': String(cs.lineHeight ?? 1.45),
    '--ex-gap-scale': String(cs.gapScale ?? 1),
    '--ex-sidebar-w': `${cs.sidebarWidthPx ?? 232}px`,
    '--ex-sidebar-bg': hexToRgba(sidebarBg, sidebarOpacity),
    '--ex-header-bg':
      sidebarOpacity < 0.99
        ? hexToRgba(sidebarBg, Math.max(0, sidebarOpacity * 0.72))
        : 'transparent',
    '--ex-surface': surfaceBase,
    '--ex-accent': effectiveColors.accentBtnBg,
    '--ex-accent-ink': effectiveColors.accentBtnText,
    '--ex-text': effectiveColors.bodyText,
    '--ex-title-text': effectiveColors.titleText,
    '--ex-muted': effectiveColors.mutedText,
    '--ex-mono-text': effectiveColors.monoText,
    '--ex-seg-active-ink': effectiveColors.activeTabText,
    '--ex-ghost-ink': effectiveColors.ghostBtnText,
    '--ex-block-bg': hexToRgba(effectiveColors.blockBg, effectiveAlpha.blockBg),
    '--ex-field-bg': hexToRgba(effectiveColors.inputBg, effectiveAlpha.inputBg),
    '--ex-field-hover': ov.inputBg
      ? hexToRgba(mixHex(effectiveColors.inputBg, inkNeutral, 0.08), Math.min(1, effectiveAlpha.inputBg + 0.06))
      : hoverBoost,
    '--ex-track-bg': hexToRgba(effectiveColors.trackBg, effectiveAlpha.trackBg),
    '--ex-track-border': hexToRgba(effectiveColors.dividerColor, effectiveAlpha.dividerColor),
    '--ex-seg-active-bg': ov.activeTabBg
      ? hexToRgba(effectiveColors.activeTabBg, effectiveAlpha.activeTabBg)
      : isLight
        ? '#ffffff'
        : 'linear-gradient(180deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0.1) 100%)',
    '--ex-ghost-bg': hexToRgba(effectiveColors.ghostBtnBg, effectiveAlpha.ghostBtnBg),
    '--ex-ghost-hover': ov.ghostBtnBg
      ? hexToRgba(mixHex(effectiveColors.ghostBtnBg, inkNeutral, 0.1), Math.min(1, effectiveAlpha.ghostBtnBg + 0.08))
      : hoverBoost,
    '--ex-glow-color': effectiveColors.glowColor,
    '--ex-glow-strength': String(cs.glowStrength),
    '--ex-border': resolvedBorderColor,
    '--ex-block-border': hexToRgba(effectiveColors.blockBorder, effectiveAlpha.blockBorder),
    '--ex-field-border': hexToRgba(effectiveColors.inputBorder, effectiveAlpha.inputBorder),
    '--ex-ghost-border': hexToRgba(effectiveColors.btnBorder, effectiveAlpha.btnBorder),
    '--ex-divider': hexToRgba(effectiveColors.dividerColor, effectiveAlpha.dividerColor),
    '--ex-focus-ring': hexToRgba(effectiveColors.focusRing, effectiveAlpha.focusRing),
    '--ex-radius': `${layout.radiusPx}px`,
    '--ex-inner-radius': `${cs.innerRadiusPx}px`,
    '--ex-border-width': `${borderWidth}px`,
    '--ex-border-style': cs.borderStyle === 'none' ? 'solid' : cs.borderStyle,
    '--ex-block-blur': cs.blockBlurPx > 0 ? `blur(${cs.blockBlurPx}px)` : 'none',
    '--ex-shell-shadow': shellShadow,
    '--ex-pad': `${padPx}px`,
    '--ex-title-scale': String(cs.titleScale),
    '--ex-letter-spacing': `${cs.letterSpacingEm}em`,
  } as CSSProperties;

  return {cssVars, effectiveColors, effectiveAlpha, isLight};
}
