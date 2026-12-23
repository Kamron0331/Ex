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
export type AntiAfkKey = 'space' | 'w-tap' | 'jump-combo';
export type MacroStepKind = 'click' | 'key' | 'text' | 'wait';

export interface MacroStep {
  id: string;
  kind: MacroStepKind;
  value: string;
  detail?: string;
  delayMs: number;
}
export type BoxStyle = 'soft' | 'pill' | 'crisp' | 'tactile' | 'cut' | 'squircle' | 'wire' | 'brutal';
export type SurfaceShading = 'matte' | 'top-lit' | 'recessed' | 'rim' | 'gloss' | 'duotone';
export type TextEffectMode = 'none' | 'rainbow' | 'glitch' | 'fade' | 'shimmer' | 'neon';
export type LookCategory =
  | 'dark'
  | 'light'
  | 'pride'
  | 'cyber'
  | 'nature'
  | 'retro'
  | 'fun'
  | 'minimal'
  | 'clear';
export type BorderStyle = 'solid' | 'dashed' | 'dotted' | 'double' | 'none';
export type ShadowStyle = 'none' | 'soft' | 'deep' | 'hard' | 'glow' | 'inset';
export type BgGradientMode = 'none' | 'linear' | 'radial' | 'aurora' | 'split';
export type BgPatternMode =
  | 'none'
  | 'dots'
  | 'grid'
  | 'graph'
  | 'stripes'
  | 'scanlines'
  | 'crosshatch'
  | 'hex'
  | 'radial-dots';
export type GlowStyle = 'top' | 'corners' | 'bottom' | 'halo';
export type SidebarPosition = 'left' | 'right' | 'top';
export type NavStyle = 'tint' | 'outline' | 'solid' | 'underline' | 'text';
export type BrandStyle = 'plain' | 'upper' | 'bracket' | 'accent';
export type MotionSpeed = 'instant' | 'snappy' | 'smooth' | 'relaxed';
export type PressDepth = 'flat' | 'subtle' | 'tactile' | 'spring';
export type ScrollbarStyle = 'thin' | 'hidden' | 'accent' | 'wide';
export type DisplayTransform = 'none' | 'uppercase' | 'lowercase' | 'capitalize';
export type ExtendedFontWeight = '400' | '500' | '600' | '700';
export type AnimatedEffectMode =
  | 'none'
  | 'aurora-drift'
  | 'gradient-shift'
  | 'scanline-drift'
  | 'snow'
  | 'embers'
  | 'dust'
  | 'rain'
  | 'starfield';
export type QualityMode = 'auto' | 'potato' | 'balanced' | 'smooth';
export type StickerPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';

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
  shellOpacity?: number;
  sidebarOpacity?: number;
  uiOpacity?: number;
  shadowStyle: ShadowStyle;
  glowStrength: number;
  monoFontId: string;
  titleScale: number;
  letterSpacingEm: number;
  recentColors: string[];
  // Background gradients, patterns & atmosphere
  bgGradientMode?: BgGradientMode;
  bgSecondaryColor?: string;
  bgGradientAngle?: number;
  bgPattern?: BgPatternMode;
  bgPatternOpacity?: number;
  bgPatternSize?: number;
  glowStyle?: GlowStyle;
  vignetteStrength?: number;
  shellSaturation?: number;
  shellContrast?: number;
  shellBrightness?: number;
  shellHueRotate?: number;
  shadowOpacity?: number;
  // Chrome, sidebar & navigation
  sidebarPosition?: SidebarPosition;
  sidebarWidthPx?: number;
  navStyle?: NavStyle;
  showNavIcons?: boolean;
  showHeaderSubtitles?: boolean;
  brandStyle?: BrandStyle;
  // Extended geometry, shading & motion
  surfaceShading?: SurfaceShading;
  textEffect?: TextEffectMode;
  buttonRadiusPx?: number | null;
  inputRadiusPx?: number | null;
  paddingPx?: number | null;
  gapScale?: number;
  motionSpeed?: MotionSpeed;
  pressDepth?: PressDepth;
  scrollbarStyle?: ScrollbarStyle;
  // Extended typography
  displayFontId?: string;
  headingWeight?: ExtendedFontWeight;
  buttonWeight?: ExtendedFontWeight;
  displayTransform?: DisplayTransform;
  lineHeight?: number;
  tabularNumbers?: boolean;
  // Lightweight animated effects & performance budget
  animatedEffect?: AnimatedEffectMode;
  effectIntensity?: number;
  effectSpeed?: number;
  glowPulse?: boolean;
  qualityMode?: QualityMode;
  pauseWhenUnfocused?: boolean;
  freezeGifs?: boolean;
  // Optional animated GIF sticker layer
  stickerUrl?: string;
  stickerAssetId?: string;
  stickerPosition?: StickerPosition;
  stickerSizePx?: number;
  stickerOpacity?: number;
  stickerFlipX?: boolean;
}

export const DEFAULT_CUSTOM_STYLE: CustomStyleConfig = {
  colors: {},
  colorAlpha: {},
  borderWidthPx: 1,
  borderStyle: 'solid',
  innerRadiusPx: 8,
  blockOpacity: 0.96,
  blockBlurPx: 0,
  shellOpacity: 1,
  sidebarOpacity: 1,
  uiOpacity: 1,
  shadowStyle: 'soft',
  glowStrength: 0,
  monoFontId: 'jetbrains',
  titleScale: 1,
  letterSpacingEm: -0.01,
  recentColors: ['#5ea8ff', '#e58ea7', '#38bdf8', '#34d399', '#fbbf24', '#c4b5fd'],
  bgGradientMode: 'none',
  bgSecondaryColor: '#1f2937',
  bgGradientAngle: 135,
  bgPattern: 'none',
  bgPatternOpacity: 0.14,
  bgPatternSize: 22,
  glowStyle: 'top',
  vignetteStrength: 0,
  shellSaturation: 1,
  shellContrast: 1,
  shellBrightness: 1,
  shellHueRotate: 0,
  shadowOpacity: 0.72,
  sidebarPosition: 'left',
  sidebarWidthPx: 232,
  navStyle: 'tint',
  showNavIcons: true,
  showHeaderSubtitles: true,
  brandStyle: 'plain',
  surfaceShading: 'matte',
  textEffect: 'none',
  buttonRadiusPx: null,
  inputRadiusPx: null,
  paddingPx: null,
  gapScale: 1,
  motionSpeed: 'smooth',
  pressDepth: 'subtle',
  scrollbarStyle: 'thin',
  displayFontId: 'bricolage',
  headingWeight: '600',
  buttonWeight: '600',
  displayTransform: 'none',
  lineHeight: 1.45,
  tabularNumbers: true,
  animatedEffect: 'none',
  effectIntensity: 0.6,
  effectSpeed: 1,
  glowPulse: false,
  qualityMode: 'auto',
  pauseWhenUnfocused: true,
  freezeGifs: false,
  stickerUrl: '',
  stickerAssetId: '',
  stickerPosition: 'bottom-right',
  stickerSizePx: 112,
  stickerOpacity: 0.85,
  stickerFlipX: false,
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
  {
    id: 'hc-blue',
    label: 'Cobalt Signal',
    tagline: 'Maximum blue contrast',
    category: 'clear',
    bgColor: '#020612',
    surfaceColor: '#0a1228',
    borderColor: '#60a5fa',
    textColor: '#f8fafc',
    accentColor: '#38bdf8',
    radiusPx: 10,
    density: 'roomy',
    boxStyle: 'crisp',
    fontId: 'dm',
    scrimOpacity: 0.45,
  },
  {
    id: 'hc-amber',
    label: 'Signal Amber',
    tagline: 'High-vis gold on jet',
    category: 'clear',
    bgColor: '#080705',
    surfaceColor: '#15120c',
    borderColor: '#f59e0b',
    textColor: '#fffbeb',
    accentColor: '#fbbf24',
    radiusPx: 6,
    density: 'roomy',
    boxStyle: 'crisp',
    fontId: 'jetbrains',
    scrimOpacity: 0.42,
  },
  // Additional Dark looks
  {
    id: 'graphite-pro',
    label: 'Graphite Pro',
    tagline: 'Neutral workstation',
    category: 'dark',
    bgColor: '#121316',
    surfaceColor: '#1b1d22',
    borderColor: '#2e323b',
    textColor: '#eceef2',
    accentColor: '#9ca3af',
    radiusPx: 10,
    density: 'compact',
    boxStyle: 'crisp',
    fontId: 'dm',
    scrimOpacity: 0.22,
  },
  {
    id: 'blood-moon',
    label: 'Blood Moon',
    tagline: 'Deep ruby dark',
    category: 'dark',
    bgColor: '#13090c',
    surfaceColor: '#1e1015',
    borderColor: '#44202a',
    textColor: '#fff1f2',
    accentColor: '#ef4444',
    radiusPx: 12,
    density: 'normal',
    boxStyle: 'crisp',
    fontId: 'chakra',
    scrimOpacity: 0.34,
  },
  {
    id: 'plum-velvet',
    label: 'Plum Velvet',
    tagline: 'Moody wine',
    category: 'dark',
    bgColor: '#160d18',
    surfaceColor: '#221526',
    borderColor: '#43294d',
    textColor: '#faf5ff',
    accentColor: '#e879f9',
    radiusPx: 16,
    density: 'normal',
    boxStyle: 'soft',
    fontId: 'bricolage',
    scrimOpacity: 0.3,
  },
  {
    id: 'gunmetal',
    label: 'Gunmetal',
    tagline: 'Steel & copper',
    category: 'dark',
    bgColor: '#111417',
    surfaceColor: '#1a1f24',
    borderColor: '#303942',
    textColor: '#eef2f6',
    accentColor: '#f59e0b',
    radiusPx: 8,
    density: 'compact',
    boxStyle: 'crisp',
    fontId: 'chakra',
    scrimOpacity: 0.28,
  },
  {
    id: 'slate-indigo',
    label: 'Indigo Night',
    tagline: 'Calm dusk blue',
    category: 'dark',
    bgColor: '#0e101c',
    surfaceColor: '#171a2d',
    borderColor: '#2d3354',
    textColor: '#eef2ff',
    accentColor: '#818cf8',
    radiusPx: 14,
    density: 'normal',
    boxStyle: 'soft',
    fontId: 'dm',
    scrimOpacity: 0.24,
  },
  {
    id: 'charcoal-gold',
    label: 'Atelier Gold',
    tagline: 'Luxury dark brass',
    category: 'dark',
    bgColor: '#12110f',
    surfaceColor: '#1c1a16',
    borderColor: '#3f3829',
    textColor: '#fbf8f1',
    accentColor: '#d4af37',
    radiusPx: 12,
    density: 'roomy',
    boxStyle: 'soft',
    fontId: 'playfair',
    scrimOpacity: 0.3,
  },
  {
    id: 'void-emerald',
    label: 'Abyssal Jade',
    tagline: 'Deep sea dark',
    category: 'dark',
    bgColor: '#071110',
    surfaceColor: '#0e1e1c',
    borderColor: '#1d3a36',
    textColor: '#ecfdf5',
    accentColor: '#10b981',
    radiusPx: 10,
    density: 'normal',
    boxStyle: 'crisp',
    fontId: 'bricolage',
    scrimOpacity: 0.28,
  },
  {
    id: 'oled-black',
    label: 'Pure OLED',
    tagline: 'Zero-glare black',
    category: 'dark',
    bgColor: '#000000',
    surfaceColor: '#09090b',
    borderColor: '#222226',
    textColor: '#f4f4f5',
    accentColor: '#a1a1aa',
    radiusPx: 8,
    density: 'compact',
    boxStyle: 'crisp',
    fontId: 'jetbrains',
    scrimOpacity: 0.1,
  },
  // Cyber / Neon looks
  {
    id: 'synthwave',
    label: 'Synthwave',
    tagline: 'Magenta horizon',
    category: 'cyber',
    bgColor: '#130720',
    surfaceColor: '#1f0d33',
    borderColor: '#4c1d6e',
    textColor: '#fdf4ff',
    accentColor: '#f43f8e',
    radiusPx: 10,
    density: 'normal',
    boxStyle: 'crisp',
    fontId: 'syne',
    scrimOpacity: 0.24,
  },
  {
    id: 'cyber-teal',
    label: 'Cyber Deck',
    tagline: 'Electric cyan',
    category: 'cyber',
    bgColor: '#071217',
    surfaceColor: '#0c1f29',
    borderColor: '#155e75',
    textColor: '#ecfeff',
    accentColor: '#22d3ee',
    radiusPx: 6,
    density: 'compact',
    boxStyle: 'crisp',
    fontId: 'chakra',
    scrimOpacity: 0.26,
  },
  {
    id: 'vaporwave',
    label: 'Vaporwave',
    tagline: 'Pastel neon grid',
    category: 'cyber',
    bgColor: '#1a1026',
    surfaceColor: '#261738',
    borderColor: '#5c3d7a',
    textColor: '#fef6ff',
    accentColor: '#2dd4bf',
    radiusPx: 18,
    density: 'normal',
    boxStyle: 'pill',
    fontId: 'bricolage',
    scrimOpacity: 0.2,
  },
  {
    id: 'matrix-lime',
    label: 'Netrunner',
    tagline: 'Acid lime phosphor',
    category: 'cyber',
    bgColor: '#050b05',
    surfaceColor: '#0a160a',
    borderColor: '#1c441c',
    textColor: '#f0fdf4',
    accentColor: '#84cc16',
    radiusPx: 4,
    density: 'compact',
    boxStyle: 'crisp',
    fontId: 'jetbrains',
    scrimOpacity: 0.34,
  },
  {
    id: 'laser-pink',
    label: 'Neon Pulse',
    tagline: 'Hyper rose glow',
    category: 'cyber',
    bgColor: '#160812',
    surfaceColor: '#240f1e',
    borderColor: '#661e4b',
    textColor: '#fff1f8',
    accentColor: '#ff4da6',
    radiusPx: 12,
    density: 'normal',
    boxStyle: 'crisp',
    fontId: 'chakra',
    scrimOpacity: 0.25,
  },
  {
    id: 'ultraviolet',
    label: 'Ultraviolet',
    tagline: 'Violet voltage',
    category: 'cyber',
    bgColor: '#0d091f',
    surfaceColor: '#171133',
    borderColor: '#3f2e78',
    textColor: '#f5f3ff',
    accentColor: '#a78bfa',
    radiusPx: 10,
    density: 'normal',
    boxStyle: 'crisp',
    fontId: 'syne',
    scrimOpacity: 0.26,
  },
  {
    id: 'outrun-amber',
    label: 'Outrun',
    tagline: 'Sunset highway',
    category: 'cyber',
    bgColor: '#180d14',
    surfaceColor: '#26141f',
    borderColor: '#6b2c3e',
    textColor: '#fff7ed',
    accentColor: '#fb923c',
    radiusPx: 8,
    density: 'normal',
    boxStyle: 'tactile',
    fontId: 'chakra',
    scrimOpacity: 0.28,
  },
  // Nature looks
  {
    id: 'forest-moss',
    label: 'Forest Moss',
    tagline: 'Pine & fern',
    category: 'nature',
    bgColor: '#0f1611',
    surfaceColor: '#17221b',
    borderColor: '#2d4234',
    textColor: '#eff6f1',
    accentColor: '#65a30d',
    radiusPx: 14,
    density: 'normal',
    boxStyle: 'soft',
    fontId: 'dm',
    scrimOpacity: 0.22,
  },
  {
    id: 'deep-ocean',
    label: 'Deep Trench',
    tagline: 'Kelp & abyss blue',
    category: 'nature',
    bgColor: '#07131e',
    surfaceColor: '#0d2030',
    borderColor: '#1f415e',
    textColor: '#e0f2fe',
    accentColor: '#0ea5e9',
    radiusPx: 16,
    density: 'roomy',
    boxStyle: 'soft',
    fontId: 'bricolage',
    scrimOpacity: 0.24,
  },
  {
    id: 'cedar-wood',
    label: 'Cedar Cabin',
    tagline: 'Warm timber brown',
    category: 'nature',
    bgColor: '#1a120d',
    surfaceColor: '#261b14',
    borderColor: '#4c3628',
    textColor: '#faf0e6',
    accentColor: '#d97706',
    radiusPx: 12,
    density: 'normal',
    boxStyle: 'tactile',
    fontId: 'playfair',
    scrimOpacity: 0.26,
  },
  {
    id: 'desert-dusk',
    label: 'Desert Dusk',
    tagline: 'Clay & sandstone',
    category: 'nature',
    bgColor: '#1c1311',
    surfaceColor: '#291c18',
    borderColor: '#523830',
    textColor: '#fef2ef',
    accentColor: '#e07a5f',
    radiusPx: 16,
    density: 'roomy',
    boxStyle: 'soft',
    fontId: 'dm',
    scrimOpacity: 0.22,
  },
  {
    id: 'borealis',
    label: 'Aurora',
    tagline: 'Nordic teal sky',
    category: 'nature',
    bgColor: '#0a1419',
    surfaceColor: '#122129',
    borderColor: '#234252',
    textColor: '#e6fffb',
    accentColor: '#5eead4',
    radiusPx: 14,
    density: 'normal',
    boxStyle: 'soft',
    fontId: 'bricolage',
    scrimOpacity: 0.2,
  },
  {
    id: 'alpine-snow',
    label: 'Alpine',
    tagline: 'Crisp glacier light',
    category: 'nature',
    bgColor: '#eef3f5',
    surfaceColor: '#ffffff',
    borderColor: '#cbd5dc',
    textColor: '#18242b',
    accentColor: '#0284c7',
    radiusPx: 12,
    density: 'roomy',
    boxStyle: 'crisp',
    fontId: 'dm',
    scrimOpacity: 0.04,
  },
  // Retro looks
  {
    id: 'crt-amber',
    label: 'CRT Amber',
    tagline: 'Vintage phosphor',
    category: 'retro',
    bgColor: '#120d05',
    surfaceColor: '#1d1508',
    borderColor: '#4f3812',
    textColor: '#fde68a',
    accentColor: '#f59e0b',
    radiusPx: 4,
    density: 'compact',
    boxStyle: 'crisp',
    fontId: 'vt323',
    scrimOpacity: 0.22,
  },
  {
    id: 'gameboy',
    label: 'Pocket DMG',
    tagline: '4-shade olive LCD',
    category: 'retro',
    bgColor: '#8bac0f',
    surfaceColor: '#9bbc0f',
    borderColor: '#306230',
    textColor: '#0f380f',
    accentColor: '#0f380f',
    radiusPx: 6,
    density: 'compact',
    boxStyle: 'tactile',
    fontId: 'spacemono',
    scrimOpacity: 0.03,
  },
  {
    id: 'commodore',
    label: 'C64 Blue',
    tagline: 'Classic 8-bit screen',
    category: 'retro',
    bgColor: '#352879',
    surfaceColor: '#40318d',
    borderColor: '#706deb',
    textColor: '#e0e7ff',
    accentColor: '#86efac',
    radiusPx: 2,
    density: 'compact',
    boxStyle: 'crisp',
    fontId: 'spacemono',
    scrimOpacity: 0.14,
  },
  {
    id: 'dos-blue',
    label: 'DOS Norton',
    tagline: 'Cyan commander',
    category: 'retro',
    bgColor: '#000084',
    surfaceColor: '#0000a8',
    borderColor: '#55ffff',
    textColor: '#ffff55',
    accentColor: '#55ffff',
    radiusPx: 0,
    density: 'compact',
    boxStyle: 'crisp',
    fontId: 'jetbrains',
    scrimOpacity: 0.1,
  },
  {
    id: 'sepia-paper',
    label: 'Typewriter',
    tagline: 'Aged parchment ink',
    category: 'retro',
    bgColor: '#efe5d1',
    surfaceColor: '#faf4e6',
    borderColor: '#c9b796',
    textColor: '#322618',
    accentColor: '#8c4a27',
    radiusPx: 6,
    density: 'roomy',
    boxStyle: 'crisp',
    fontId: 'spacemono',
    scrimOpacity: 0.03,
  },
  {
    id: 'vhs-dusk',
    label: 'VHS Tape',
    tagline: 'Muted 80s indigo',
    category: 'retro',
    bgColor: '#17141f',
    surfaceColor: '#231e30',
    borderColor: '#463b61',
    textColor: '#f1eff7',
    accentColor: '#f472b6',
    radiusPx: 6,
    density: 'normal',
    boxStyle: 'tactile',
    fontId: 'chakra',
    scrimOpacity: 0.24,
  },
  // Extra Light looks
  {
    id: 'alabaster',
    label: 'Alabaster',
    tagline: 'Pure daylight',
    category: 'light',
    bgColor: '#f8fafc',
    surfaceColor: '#ffffff',
    borderColor: '#e2e8f0',
    textColor: '#0f172a',
    accentColor: '#2563eb',
    radiusPx: 10,
    density: 'normal',
    boxStyle: 'crisp',
    fontId: 'dm',
    scrimOpacity: 0.02,
  },
  {
    id: 'linen',
    label: 'Linen',
    tagline: 'Soft woven cream',
    category: 'light',
    bgColor: '#f5f2eb',
    surfaceColor: '#fffdf9',
    borderColor: '#ddd5c5',
    textColor: '#2a241c',
    accentColor: '#b45309',
    radiusPx: 16,
    density: 'roomy',
    boxStyle: 'soft',
    fontId: 'playfair',
    scrimOpacity: 0.03,
  },
  {
    id: 'ice-mint',
    label: 'Ice Mint',
    tagline: 'Cool crisp sage',
    category: 'light',
    bgColor: '#ecf7f4',
    surfaceColor: '#ffffff',
    borderColor: '#bdded5',
    textColor: '#133029',
    accentColor: '#0d9488',
    radiusPx: 14,
    density: 'normal',
    boxStyle: 'soft',
    fontId: 'bricolage',
    scrimOpacity: 0.03,
  },
  {
    id: 'lavender-mist',
    label: 'Iris Mist',
    tagline: 'Bright lilac',
    category: 'light',
    bgColor: '#f3f0fa',
    surfaceColor: '#ffffff',
    borderColor: '#d8cef0',
    textColor: '#231942',
    accentColor: '#7c3aed',
    radiusPx: 18,
    density: 'normal',
    boxStyle: 'pill',
    fontId: 'bricolage',
    scrimOpacity: 0.03,
  },
  {
    id: 'blueprint-light',
    label: 'Blueprint',
    tagline: 'Drafting table white',
    category: 'light',
    bgColor: '#edf3fc',
    surfaceColor: '#f9fbff',
    borderColor: '#a8c3e8',
    textColor: '#0f294a',
    accentColor: '#1d4ed8',
    radiusPx: 2,
    density: 'compact',
    boxStyle: 'crisp',
    fontId: 'jetbrains',
    scrimOpacity: 0.02,
  },
  // Fun looks
  {
    id: 'citrus-pop',
    label: 'Citrus Pop',
    tagline: 'Zesty lime & slate',
    category: 'fun',
    bgColor: '#121712',
    surfaceColor: '#1b241b',
    borderColor: '#354a35',
    textColor: '#f7fee7',
    accentColor: '#a3e635',
    radiusPx: 20,
    density: 'normal',
    boxStyle: 'pill',
    fontId: 'bricolage',
    scrimOpacity: 0.22,
  },
  {
    id: 'cotton-candy',
    label: 'Cotton Candy',
    tagline: 'Sky & blush',
    category: 'fun',
    bgColor: '#fdf2f8',
    surfaceColor: '#ffffff',
    borderColor: '#f5c2e7',
    textColor: '#3b1d36',
    accentColor: '#ec4899',
    radiusPx: 24,
    density: 'roomy',
    boxStyle: 'pill',
    fontId: 'bricolage',
    scrimOpacity: 0.02,
  },
  {
    id: 'electric-grape',
    label: 'Grape Soda',
    tagline: 'Punchy purple',
    category: 'fun',
    bgColor: '#180d2e',
    surfaceColor: '#251447',
    borderColor: '#4c2d8a',
    textColor: '#faf5ff',
    accentColor: '#facc15',
    radiusPx: 18,
    density: 'normal',
    boxStyle: 'tactile',
    fontId: 'syne',
    scrimOpacity: 0.22,
  },
  // Minimal looks
  {
    id: 'swiss-mono',
    label: 'Swiss Grid',
    tagline: 'Red dot modernism',
    category: 'minimal',
    bgColor: '#f7f7f5',
    surfaceColor: '#ffffff',
    borderColor: '#d4d4d0',
    textColor: '#111111',
    accentColor: '#dc2626',
    radiusPx: 0,
    density: 'normal',
    boxStyle: 'crisp',
    fontId: 'dm',
    scrimOpacity: 0.01,
  },
  {
    id: 'warm-bone',
    label: 'Warm Bone',
    tagline: 'Muted stone light',
    category: 'minimal',
    bgColor: '#ebe9e4',
    surfaceColor: '#f6f5f2',
    borderColor: '#cfccc4',
    textColor: '#1c1b18',
    accentColor: '#52524e',
    radiusPx: 6,
    density: 'roomy',
    boxStyle: 'crisp',
    fontId: 'dm',
    scrimOpacity: 0.02,
  },
  {
    id: 'zinc-quiet',
    label: 'Zinc Quiet',
    tagline: 'Whisper-thin dark',
    category: 'minimal',
    bgColor: '#141416',
    surfaceColor: '#1a1a1d',
    borderColor: '#27272b',
    textColor: '#e4e4e7',
    accentColor: '#e4e4e7',
    radiusPx: 6,
    density: 'normal',
    boxStyle: 'crisp',
    fontId: 'dm',
    scrimOpacity: 0.14,
  },
  {
    id: 'ink-chalk',
    label: 'Ink & Paper',
    tagline: 'Editorial stark',
    category: 'minimal',
    bgColor: '#0e0e0f',
    surfaceColor: '#151517',
    borderColor: '#2b2b2f',
    textColor: '#f8f8f8',
    accentColor: '#f8f8f8',
    radiusPx: 0,
    density: 'roomy',
    boxStyle: 'crisp',
    fontId: 'playfair',
    scrimOpacity: 0.16,
  },
  // Pride looks — Dark
  {
    id: 'pride-rainbow-dark',
    label: 'Spectrum Dark',
    tagline: 'Rainbow pride night',
    category: 'pride',
    bgColor: '#12101a',
    surfaceColor: '#1a1726',
    borderColor: '#3b3354',
    textColor: '#f7f5ff',
    accentColor: '#ff70a6',
    radiusPx: 14,
    density: 'normal',
    boxStyle: 'squircle',
    fontId: 'dm',
    scrimOpacity: 0.24,
  },
  {
    id: 'pride-trans-dark',
    label: 'Trans Night',
    tagline: 'Sky, blush & slate',
    category: 'pride',
    bgColor: '#10151f',
    surfaceColor: '#17202f',
    borderColor: '#334866',
    textColor: '#f2f7ff',
    accentColor: '#5bcefa',
    radiusPx: 16,
    density: 'normal',
    boxStyle: 'soft',
    fontId: 'dm',
    scrimOpacity: 0.24,
  },
  {
    id: 'pride-bi-dark',
    label: 'Bi Dusk',
    tagline: 'Magenta & indigo',
    category: 'pride',
    bgColor: '#140f1e',
    surfaceColor: '#1f1630',
    borderColor: '#483166',
    textColor: '#f7f1ff',
    accentColor: '#d6459b',
    radiusPx: 14,
    density: 'normal',
    boxStyle: 'squircle',
    fontId: 'bricolage',
    scrimOpacity: 0.26,
  },
  {
    id: 'pride-lesbian-dark',
    label: 'Sunset Dark',
    tagline: 'Coral, peach & rose',
    category: 'pride',
    bgColor: '#1b1116',
    surfaceColor: '#261720',
    borderColor: '#523041',
    textColor: '#fff4f7',
    accentColor: '#ff8a5b',
    radiusPx: 16,
    density: 'normal',
    boxStyle: 'soft',
    fontId: 'dm',
    scrimOpacity: 0.24,
  },
  {
    id: 'pride-nb-dark',
    label: 'NB Void',
    tagline: 'Gold, violet & ink',
    category: 'pride',
    bgColor: '#131118',
    surfaceColor: '#1d1924',
    borderColor: '#3d344a',
    textColor: '#f9f6ff',
    accentColor: '#fcf434',
    radiusPx: 10,
    density: 'normal',
    boxStyle: 'cut',
    fontId: 'space',
    scrimOpacity: 0.22,
  },
  {
    id: 'pride-pan-dark',
    label: 'Pan Midnight',
    tagline: 'Cyan, gold & pink',
    category: 'pride',
    bgColor: '#10141c',
    surfaceColor: '#171f2c',
    borderColor: '#30405a',
    textColor: '#f2f7ff',
    accentColor: '#ff4f9a',
    radiusPx: 14,
    density: 'normal',
    boxStyle: 'soft',
    fontId: 'dm',
    scrimOpacity: 0.24,
  },
  {
    id: 'pride-ace-dark',
    label: 'Ace Slate',
    tagline: 'Monochrome & plum',
    category: 'pride',
    bgColor: '#111013',
    surfaceColor: '#1b1820',
    borderColor: '#3d3448',
    textColor: '#f4f2f7',
    accentColor: '#a864b8',
    radiusPx: 12,
    density: 'normal',
    boxStyle: 'crisp',
    fontId: 'dm',
    scrimOpacity: 0.22,
  },
  {
    id: 'pride-aro-dark',
    label: 'Aro Forest',
    tagline: 'Sage, moss & dark',
    category: 'pride',
    bgColor: '#0f1411',
    surfaceColor: '#161f1a',
    borderColor: '#2d4536',
    textColor: '#f1f7f3',
    accentColor: '#6fbf73',
    radiusPx: 12,
    density: 'normal',
    boxStyle: 'crisp',
    fontId: 'dm',
    scrimOpacity: 0.22,
  },
  // Pride looks — Light
  {
    id: 'pride-rainbow-light',
    label: 'Spectrum Light',
    tagline: 'Bright pride pastel',
    category: 'pride',
    bgColor: '#f6f3fb',
    surfaceColor: '#ffffff',
    borderColor: '#d9d0ea',
    textColor: '#1d192b',
    accentColor: '#d9468f',
    radiusPx: 16,
    density: 'roomy',
    boxStyle: 'squircle',
    fontId: 'dm',
    scrimOpacity: 0.04,
  },
  {
    id: 'pride-trans-light',
    label: 'Trans Cloud',
    tagline: 'Soft sky & cotton',
    category: 'pride',
    bgColor: '#f0f7fc',
    surfaceColor: '#ffffff',
    borderColor: '#c4dfee',
    textColor: '#172533',
    accentColor: '#1fa2e6',
    radiusPx: 18,
    density: 'roomy',
    boxStyle: 'soft',
    fontId: 'dm',
    scrimOpacity: 0.03,
  },
  {
    id: 'pride-bi-light',
    label: 'Bi Pastel',
    tagline: 'Lavender & berry',
    category: 'pride',
    bgColor: '#f7f1f9',
    surfaceColor: '#ffffff',
    borderColor: '#dfc6e4',
    textColor: '#24142b',
    accentColor: '#b83280',
    radiusPx: 16,
    density: 'normal',
    boxStyle: 'squircle',
    fontId: 'bricolage',
    scrimOpacity: 0.04,
  },
  {
    id: 'pride-lesbian-light',
    label: 'Sunset Blush',
    tagline: 'Apricot & berry',
    category: 'pride',
    bgColor: '#fdf3f0',
    surfaceColor: '#ffffff',
    borderColor: '#eccbc0',
    textColor: '#2d1814',
    accentColor: '#d4583b',
    radiusPx: 16,
    density: 'roomy',
    boxStyle: 'soft',
    fontId: 'dm',
    scrimOpacity: 0.04,
  },
  {
    id: 'pride-nb-light',
    label: 'NB Cream',
    tagline: 'Butter, lilac & ink',
    category: 'pride',
    bgColor: '#f7f4eb',
    surfaceColor: '#ffffff',
    borderColor: '#dcd4bf',
    textColor: '#1f1b24',
    accentColor: '#7c4fd1',
    radiusPx: 10,
    density: 'normal',
    boxStyle: 'cut',
    fontId: 'dm',
    scrimOpacity: 0.03,
  },
  {
    id: 'pride-pan-light',
    label: 'Pan Daylight',
    tagline: 'Lemon, cyan & rose',
    category: 'pride',
    bgColor: '#f4f8fc',
    surfaceColor: '#ffffff',
    borderColor: '#cfe0ee',
    textColor: '#18212c',
    accentColor: '#d92f7b',
    radiusPx: 16,
    density: 'normal',
    boxStyle: 'soft',
    fontId: 'dm',
    scrimOpacity: 0.03,
  },
  {
    id: 'pride-ace-light',
    label: 'Ace Pearl',
    tagline: 'Dove gray & orchid',
    category: 'pride',
    bgColor: '#f4f2f6',
    surfaceColor: '#ffffff',
    borderColor: '#d5cedb',
    textColor: '#1e1924',
    accentColor: '#7a3b8c',
    radiusPx: 12,
    density: 'normal',
    boxStyle: 'crisp',
    fontId: 'dm',
    scrimOpacity: 0.03,
  },
  {
    id: 'pride-aro-light',
    label: 'Aro Mint',
    tagline: 'Fresh leaf & chalk',
    category: 'pride',
    bgColor: '#f1f7f2',
    surfaceColor: '#ffffff',
    borderColor: '#c7ddca',
    textColor: '#162419',
    accentColor: '#2f8547',
    radiusPx: 12,
    density: 'normal',
    boxStyle: 'crisp',
    fontId: 'dm',
    scrimOpacity: 0.03,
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
  soundAlert?: boolean;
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
  soundAlert: false,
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
  bgMediaUrl?: string;
  bgAssetId?: string;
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

  // Timing safety, Anti-AFK & overnight stop timer
  jitterPct?: number;
  antiAfkEnabled?: boolean;
  antiAfkIntervalMins?: number;
  antiAfkKey?: AntiAfkKey;
  stopAfterMins?: number;

  // Visual Macro Builder
  macroSteps?: MacroStep[];
  macroLoops?: number;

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
  bgMediaUrl: '',
  bgAssetId: '',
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
  jitterPct: 0,
  antiAfkEnabled: false,
  antiAfkIntervalMins: 12,
  antiAfkKey: 'space',
  stopAfterMins: 0,
  macroSteps: [],
  macroLoops: 0,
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
