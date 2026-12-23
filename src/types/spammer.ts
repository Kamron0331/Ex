export type EngineMode = 'clicker' | 'key';
export type KeyMode = 'single' | 'text';
export type TriggerMode = 'toggle' | 'hold';
export type InputMethod = 'sendinput' | 'legacy';
export type MouseButton = 'left' | 'right' | 'middle' | 'x1' | 'x2';
export type ClickType = 1 | 2 | 3; // single, double, triple
export type RepeatMode = 'infinite' | 'count';
export type CursorMode = 'current' | 'fixed';
export type BgMode = 'image' | 'color';
export type BgFit = 'cover' | 'contain' | 'fill';
export type BgPosition = 'center' | 'top' | 'bottom' | 'left' | 'right';
export type FontWeightOption = '400' | '500' | '700';
export type TabId = 'clicker' | 'keys';
export type ClickerSectionId = 'interval' | 'mouse' | 'repeat' | 'cursor' | 'api';
export type KeySectionId = 'mode' | 'input' | 'modifiers' | 'timing';
export type DensityMode = 'compact' | 'normal' | 'roomy';
export type BoxStyle = 'soft' | 'pill' | 'crisp' | 'tactile';
export type LookCategory = 'dark' | 'light' | 'fun' | 'clear';
export type BorderStyle = 'solid' | 'dashed' | 'dotted' | 'none';
export type ShadowStyle = 'none' | 'soft' | 'deep' | 'hard';

export type StyleColorKey =
  // Text & Fonts
  | 'titleText'
  | 'bodyText'
  | 'mutedText'
  | 'monoText'
  | 'activeTabText'
  | 'accentBtnText'
  | 'ghostBtnText'
  // Blocks & Surfaces
  | 'shellBg'
  | 'blockBg'
  | 'inputBg'
  | 'trackBg'
  | 'activeTabBg'
  | 'ghostBtnBg'
  | 'accentBtnBg'
  | 'glowColor'
  // Borders & Outlines
  | 'shellBorder'
  | 'blockBorder'
  | 'inputBorder'
  | 'btnBorder'
  | 'dividerColor'
  | 'focusRing';

export interface CustomStyleConfig {
  /** Per-part #RRGGBB overrides. Missing keys gracefully derive from active theme ("Auto"). */
  colors: Partial<Record<StyleColorKey, string>>;
  /** Optional opacity override (0..1) per part for translucent blocks, borders, glows, etc. */
  colorAlpha: Partial<Record<StyleColorKey, number>>;
  borderWidthPx: number;
  borderStyle: BorderStyle;
  innerRadiusPx: number;
  blockOpacity: number;
  blockBlurPx: number;
  shadowStyle: ShadowStyle;
  glowStrength: number;
  monoFontId: string;
  titleScale: number;
  letterSpacingEm: number;
  recentColors: string[];
}

export const DEFAULT_CUSTOM_STYLE: CustomStyleConfig = {
  colors: {},
  colorAlpha: {},
  borderWidthPx: 1,
  borderStyle: 'solid',
  innerRadiusPx: 8,
  blockOpacity: 0.96,
  blockBlurPx: 0,
  shadowStyle: 'soft',
  glowStrength: 0,
  monoFontId: 'jetbrains',
  titleScale: 1,
  letterSpacingEm: -0.01,
  recentColors: ['#5ea8ff', '#e58ea7', '#38bdf8', '#34d399', '#fbbf24', '#c4b5fd'],
};

export interface UiLayoutConfig {
  appTitle: string;
  tabOrder: TabId[];
  hiddenTabs: TabId[];
  tabLabels: Record<TabId, string>;
  clickerOrder: ClickerSectionId[];
  keyOrder: KeySectionId[];
  hiddenSections: string[];
  widthPx: number;
  radiusPx: number;
  density: DensityMode;
  boxStyle: BoxStyle;
  fontScale: number;
  accentColor: string;
  surfaceColor: string;
  borderColor: string;
  textColor: string;
  editHotkeyVk: number;
  editHotkeyLabel: string;
  customStyle: CustomStyleConfig;
}

export interface ColorPalette {
  id: string;
  label: string;
  tagline: string;
  category: LookCategory;
  bgColor: string;
  surfaceColor: string;
  borderColor: string;
  textColor: string;
  accentColor: string;
  radiusPx: number;
  density: DensityMode;
  boxStyle: BoxStyle;
  fontId: string;
  scrimOpacity: number;
}

export const COLOR_PALETTES: ColorPalette[] = [
  // Dark looks
  {
    id: 'studio',
    label: 'Studio Dark',
    tagline: 'Precision console',
    category: 'dark',
    bgColor: '#11141a',
    surfaceColor: '#161a22',
    borderColor: '#272c36',
    textColor: '#f2f4f8',
    accentColor: '#5ea8ff',
    radiusPx: 14,
    density: 'normal',
    boxStyle: 'crisp',
    fontId: 'dm',
    scrimOpacity: 0.18,
  },
  {
    id: 'rose',
    label: 'Rose Dark',
    tagline: 'Soft & cozy',
    category: 'dark',
    bgColor: '#161213',
    surfaceColor: '#1e191b',
    borderColor: '#3a3134',
    textColor: '#f7f4f2',
    accentColor: '#f29bb2',
    radiusPx: 18,
    density: 'normal',
    boxStyle: 'soft',
    fontId: 'dm',
    scrimOpacity: 0.42,
  },
  {
    id: 'cobalt',
    label: 'Midnight',
    tagline: 'Cool blue',
    category: 'dark',
    bgColor: '#0b111b',
    surfaceColor: '#111a28',
    borderColor: '#24354d',
    textColor: '#eef5fc',
    accentColor: '#38bdf8',
    radiusPx: 14,
    density: 'normal',
    boxStyle: 'soft',
    fontId: 'bricolage',
    scrimOpacity: 0.38,
  },
  {
    id: 'terminal',
    label: 'Terminal',
    tagline: 'Sharp green',
    category: 'dark',
    bgColor: '#0c120e',
    surfaceColor: '#131d17',
    borderColor: '#25382c',
    textColor: '#ecfdf3',
    accentColor: '#34d399',
    radiusPx: 6,
    density: 'compact',
    boxStyle: 'crisp',
    fontId: 'jetbrains',
    scrimOpacity: 0.46,
  },
  {
    id: 'amber',
    label: 'Carbon',
    tagline: 'Warm gold',
    category: 'dark',
    bgColor: '#15120f',
    surfaceColor: '#1f1a15',
    borderColor: '#4c3e2c',
    textColor: '#faf3eb',
    accentColor: '#fbbf24',
    radiusPx: 12,
    density: 'normal',
    boxStyle: 'tactile',
    fontId: 'chakra',
    scrimOpacity: 0.4,
  },
  {
    id: 'crimson',
    label: 'Obsidian',
    tagline: 'Bold coral',
    category: 'dark',
    bgColor: '#111114',
    surfaceColor: '#1a1a20',
    borderColor: '#32323d',
    textColor: '#f5f5f7',
    accentColor: '#fb7185',
    radiusPx: 10,
    density: 'normal',
    boxStyle: 'crisp',
    fontId: 'syne',
    scrimOpacity: 0.44,
  },
  {
    id: 'espresso',
    label: 'Espresso',
    tagline: 'Coffee cream',
    category: 'dark',
    bgColor: '#17110e',
    surfaceColor: '#231a15',
    borderColor: '#44332a',
    textColor: '#f6ede6',
    accentColor: '#e6b17e',
    radiusPx: 18,
    density: 'roomy',
    boxStyle: 'soft',
    fontId: 'playfair',
    scrimOpacity: 0.36,
  },
  {
    id: 'arctic',
    label: 'Arctic',
    tagline: 'Frosty teal',
    category: 'dark',
    bgColor: '#0b1417',
    surfaceColor: '#112025',
    borderColor: '#233f47',
    textColor: '#eaf8fb',
    accentColor: '#2dd4bf',
    radiusPx: 8,
    density: 'normal',
    boxStyle: 'crisp',
    fontId: 'dm',
    scrimOpacity: 0.4,
  },
  // Fun / Creative looks
  {
    id: 'lavender',
    label: 'Lavender',
    tagline: 'Dreamy plum',
    category: 'fun',
    bgColor: '#171221',
    surfaceColor: '#221b30',
    borderColor: '#43355c',
    textColor: '#f6f2ff',
    accentColor: '#c4b5fd',
    radiusPx: 24,
    density: 'normal',
    boxStyle: 'pill',
    fontId: 'bricolage',
    scrimOpacity: 0.38,
  },
  {
    id: 'sunset',
    label: 'Sunset',
    tagline: 'Warm berry',
    category: 'fun',
    bgColor: '#1b1117',
    surfaceColor: '#291922',
    borderColor: '#523041',
    textColor: '#fff1f5',
    accentColor: '#fb923c',
    radiusPx: 24,
    density: 'roomy',
    boxStyle: 'pill',
    fontId: 'dm',
    scrimOpacity: 0.35,
  },
  {
    id: 'arcade',
    label: 'Arcade',
    tagline: 'Chunky retro',
    category: 'fun',
    bgColor: '#141521',
    surfaceColor: '#1e2033',
    borderColor: '#4e5480',
    textColor: '#f6f7ff',
    accentColor: '#facc15',
    radiusPx: 10,
    density: 'normal',
    boxStyle: 'tactile',
    fontId: 'chakra',
    scrimOpacity: 0.42,
  },
  {
    id: 'mint',
    label: 'Bubblegum',
    tagline: 'Bright mint',
    category: 'fun',
    bgColor: '#131d1c',
    surfaceColor: '#1b2928',
    borderColor: '#365451',
    textColor: '#f0fdfa',
    accentColor: '#f472b6',
    radiusPx: 24,
    density: 'normal',
    boxStyle: 'pill',
    fontId: 'bricolage',
    scrimOpacity: 0.38,
  },
  // Light looks
  {
    id: 'paper',
    label: 'Paper',
    tagline: 'Warm & bright',
    category: 'light',
    bgColor: '#f3f0ea',
    surfaceColor: '#ffffff',
    borderColor: '#d7d1c7',
    textColor: '#1a1816',
    accentColor: '#4f46e5',
    radiusPx: 14,
    density: 'normal',
    boxStyle: 'crisp',
    fontId: 'dm',
    scrimOpacity: 0.04,
  },
  {
    id: 'cloud',
    label: 'Cloud',
    tagline: 'Airy sky',
    category: 'light',
    bgColor: '#eaf2fa',
    surfaceColor: '#ffffff',
    borderColor: '#c5d7ea',
    textColor: '#152233',
    accentColor: '#0284c7',
    radiusPx: 22,
    density: 'roomy',
    boxStyle: 'pill',
    fontId: 'bricolage',
    scrimOpacity: 0.05,
  },
  {
    id: 'matcha',
    label: 'Matcha',
    tagline: 'Calm sage',
    category: 'light',
    bgColor: '#edf2eb',
    surfaceColor: '#fafcf9',
    borderColor: '#c5d1c0',
    textColor: '#1d261c',
    accentColor: '#2f855a',
    radiusPx: 18,
    density: 'normal',
    boxStyle: 'soft',
    fontId: 'dm',
    scrimOpacity: 0.04,
  },
  {
    id: 'peach',
    label: 'Apricot',
    tagline: 'Sunny warm',
    category: 'light',
    bgColor: '#faf0e8',
    surfaceColor: '#fffaf6',
    borderColor: '#e2ccba',
    textColor: '#291c15',
    accentColor: '#ea580c',
    radiusPx: 22,
    density: 'normal',
    boxStyle: 'pill',
    fontId: 'bricolage',
    scrimOpacity: 0.04,
  },
  // Extra Clear / High-contrast looks
  {
    id: 'highcontrast',
    label: 'Super Clear',
    tagline: 'Easy to read',
    category: 'clear',
    bgColor: '#050505',
    surfaceColor: '#121212',
    borderColor: '#facc15',
    textColor: '#ffffff',
    accentColor: '#facc15',
    radiusPx: 12,
    density: 'roomy',
    boxStyle: 'tactile',
    fontId: 'dm',
    scrimOpacity: 0.65,
  },
  {
    id: 'chalk',
    label: 'Chalk',
    tagline: 'Bold black & white',
    category: 'clear',
    bgColor: '#f4f4f2',
    surfaceColor: '#ffffff',
    borderColor: '#1a1a1a',
    textColor: '#0a0a0a',
    accentColor: '#111827',
    radiusPx: 8,
    density: 'roomy',
    boxStyle: 'tactile',
    fontId: 'dm',
    scrimOpacity: 0.02,
  },
];

export const DEFAULT_UI_LAYOUT: UiLayoutConfig = {
  appTitle: 'ExpieTask',
  tabOrder: ['clicker', 'keys'],
  hiddenTabs: [],
  tabLabels: {
    clicker: 'Autoclicker',
    keys: 'Keyspammer',
  },
  clickerOrder: ['interval', 'mouse', 'repeat', 'cursor', 'api'],
  keyOrder: ['mode', 'input', 'modifiers', 'timing'],
  hiddenSections: [],
  widthPx: 388,
  radiusPx: 14,
  density: 'normal',
  boxStyle: 'crisp',
  fontScale: 1,
  accentColor: '#5ea8ff',
  surfaceColor: '#161a22',
  borderColor: '#272c36',
  textColor: '#f2f4f8',
  editHotkeyVk: 0x78, // F9
  editHotkeyLabel: 'F9',
  customStyle: DEFAULT_CUSTOM_STYLE,
};

export function moveArrayItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function isLightColor(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.58;
}

export function getContrastInk(hex: string): string {
  return isLightColor(hex) ? '#120f10' : '#ffffff';
}

export interface ModifierFlags {
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
  win: boolean;
}

export interface KeyPreset {
  vk: number;
  label: string;
  category: string;
  ahk?: string;
}

export interface FontOption {
  id: string;
  label: string;
  cssFamily: string;
  winFont: string;
}

export const FONT_OPTIONS: FontOption[] = [
  {id: 'dm', label: 'DM Sans', cssFamily: "'DM Sans', system-ui, sans-serif", winFont: 'Segoe UI'},
  {id: 'bricolage', label: 'Bricolage Grotesque', cssFamily: "'Bricolage Grotesque', system-ui, sans-serif", winFont: 'Segoe UI Semibold'},
  {id: 'jetbrains', label: 'JetBrains Mono', cssFamily: "'JetBrains Mono', monospace", winFont: 'Consolas'},
  {id: 'chakra', label: 'Chakra Petch', cssFamily: "'Chakra Petch', sans-serif", winFont: 'Bahnschrift'},
  {id: 'spacemono', label: 'Space Mono', cssFamily: "'Space Mono', monospace", winFont: 'Courier New'},
  {id: 'syne', label: 'Syne', cssFamily: "'Syne', sans-serif", winFont: 'Trebuchet MS'},
  {id: 'playfair', label: 'Playfair Display', cssFamily: "'Playfair Display', serif", winFont: 'Georgia'},
  {id: 'vt323', label: 'VT323', cssFamily: "'VT323', monospace", winFont: 'Lucida Console'},
  {id: 'pressstart', label: 'Press Start 2P', cssFamily: "'Press Start 2P', monospace", winFont: 'Lucida Console'},
];

export interface WatchdogConfig {
  enabled: boolean;
  autoRestartOnCrash: boolean;
  autoRestartOnFreeze: boolean;
  freezeTimeoutSec: number;
  cooldownSec: number;
  maxRestarts: number; // 0 = unlimited
  webhookUrl: string;
  alertOnCrash: boolean;
  alertOnRestart: boolean;
  alertOnMaxRestarts: boolean;
  alertOnManual: boolean;
  heartbeatMins: 0 | 30 | 60 | 120;
}

export const DEFAULT_WATCHDOG_CONFIG: WatchdogConfig = {
  enabled: false,
  autoRestartOnCrash: true,
  autoRestartOnFreeze: true,
  freezeTimeoutSec: 15,
  cooldownSec: 5,
  maxRestarts: 10,
  webhookUrl: '',
  alertOnCrash: true,
  alertOnRestart: true,
  alertOnMaxRestarts: true,
  alertOnManual: false,
  heartbeatMins: 0,
};

export interface SpammerConfig {
  engineMode: EngineMode;

  // OP Auto Clicker settings
  hours: number;
  mins: number;
  secs: number;
  ms: number;
  mouseButton: MouseButton;
  clickType: ClickType;
  repeatMode: RepeatMode;
  repeatCount: number;
  cursorMode: CursorMode;
  fixedX: number;
  fixedY: number;

  // Key Spammer settings
  keyMode: KeyMode;
  vkCode: number;
  keyLabel: string;
  keyCode: string;
  textPayload: string;
  pressEnterAfterText: boolean;
  modifiers: ModifierFlags;
  holdMs: number;
  startDelayMs: number;

  // Trigger & engine
  triggerMode: TriggerMode;
  hotkeyVk: number;
  hotkeyLabel: string;
  killVk: number;
  killLabel: string;
  inputMethod: InputMethod;
  alwaysOnTop: boolean;

  // Appearance
  bgMode: BgMode;
  bgImageDataUrl: string;
  bgColor: string;
  bgFit: BgFit;
  bgPosition: BgPosition;
  bgBlurPx: number;
  scrimOpacity: number;
  fontId: string;
  fontWeight: FontWeightOption;
  customFontName: string;
  customFontDataUrl: string;

  // AHK Runner
  ahkScript: string;
  ahkExePath: string;
  ahkScriptPath?: string;

  // AFK Crash Watchdog
  watchdog?: WatchdogConfig;

  // Full UI customization
  uiLayout: UiLayoutConfig;
}

export const DEFAULT_CONFIG: SpammerConfig = {
  engineMode: 'clicker',
  hours: 0,
  mins: 0,
  secs: 0,
  ms: 10,
  mouseButton: 'left',
  clickType: 1,
  repeatMode: 'infinite',
  repeatCount: 100,
  cursorMode: 'current',
  fixedX: 0,
  fixedY: 0,
  keyMode: 'single',
  vkCode: 0x20,
  keyLabel: 'Space',
  keyCode: 'Space',
  textPayload: 'hi',
  pressEnterAfterText: false,
  modifiers: {ctrl: false, shift: false, alt: false, win: false},
  holdMs: 0,
  startDelayMs: 0,
  triggerMode: 'toggle',
  hotkeyVk: 0x75,
  hotkeyLabel: 'F6',
  killVk: 0x7b,
  killLabel: 'F12',
  inputMethod: 'sendinput',
  alwaysOnTop: true,
  bgMode: 'color',
  bgImageDataUrl: '',
  bgColor: '#11141a',
  bgFit: 'cover',
  bgPosition: 'center',
  bgBlurPx: 0,
  scrimOpacity: 0.18,
  fontId: 'dm',
  fontWeight: '400',
  customFontName: '',
  customFontDataUrl: '',
  ahkScript: `; Press F7 to send text, Esc to stop\n#Requires AutoHotkey v2.0\nF7::SendText("hello")\n`,
  ahkExePath: '',
  ahkScriptPath: '',
  watchdog: DEFAULT_WATCHDOG_CONFIG,
  uiLayout: DEFAULT_UI_LAYOUT,
};

export function totalIntervalMs(c: SpammerConfig): number {
  return Math.max(0, c.hours * 3600000 + c.mins * 60000 + c.secs * 1000 + c.ms);
}

export function resolveActiveFont(c: SpammerConfig): {cssFamily: string; winFont: string} {
  if (c.fontId === 'custom' && c.customFontName) {
    return {
      cssFamily: `'${c.customFontName}', system-ui, sans-serif`,
      winFont: 'Segoe UI',
    };
  }
  const hit = FONT_OPTIONS.find((f) => f.id === c.fontId) || FONT_OPTIONS[0];
  return {cssFamily: hit.cssFamily, winFont: hit.winFont};
}

export interface Profile {
  id: string;
  name: string;
  updatedAt: number;
  config: SpammerConfig;
}

export interface ProfileStore {
  activeId: string;
  profiles: Profile[];
}
