import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Box,
  Check,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  LayoutGrid,
  Palette,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Type,
  Upload,
} from 'lucide-react';
import {ChangeEvent, useRef, useState} from 'react';
import {
  BgFit,
  BgPosition,
  BorderStyle,
  BoxStyle,
  COLOR_PALETTES,
  ColorPalette,
  CustomStyleConfig,
  DEFAULT_CUSTOM_STYLE,
  DensityMode,
  FONT_OPTIONS,
  FontWeightOption,
  LookCategory,
  ShadowStyle,
  SpammerConfig,
  StyleColorKey,
  TabId,
  TriggerMode,
  UiLayoutConfig,
  getContrastInk,
  moveArrayItem,
} from '../types/spammer';
import {
  ColorTargetGroup,
  STYLE_COLOR_TARGETS,
  hexToRgba,
  resolveThemeTokens,
} from '../utils/colorMath';
import {KeyCaptureControl} from './KeyCaptureControl';
import {RgbColorWheel} from './RgbColorWheel';

export type StudioPageId = 'themes' | 'colors' | 'blocks' | 'text' | 'layout';

interface CustomizeStudioProps {
  config: SpammerConfig;
  profileName: string;
  initialPage?: StudioPageId;
  onPatch: (patch: Partial<SpammerConfig>) => void;
  onPatchLayout: (patch: Partial<UiLayoutConfig>) => void;
  onPatchCustomStyle: (patch: Partial<CustomStyleConfig>) => void;
  onResetLook: () => void;
  onResetAll: () => void;
  onClose: () => void;
}

const STUDIO_PAGES: {id: StudioPageId; label: string; icon: typeof Sparkles}[] = [
  {id: 'themes', label: 'Themes', icon: Sparkles},
  {id: 'colors', label: 'Colors', icon: Palette},
  {id: 'blocks', label: 'Blocks', icon: Box},
  {id: 'text', label: 'Text', icon: Type},
  {id: 'layout', label: 'Layout', icon: LayoutGrid},
];

const CATEGORY_TABS: {id: 'all' | LookCategory; label: string}[] = [
  {id: 'all', label: 'All'},
  {id: 'dark', label: 'Dark'},
  {id: 'light', label: 'Light'},
  {id: 'fun', label: 'Fun'},
  {id: 'clear', label: 'Clear'},
];

const BOX_STYLE_OPTIONS: {id: BoxStyle; label: string; sampleRadius: string; sampleBorder: string}[] = [
  {id: 'soft', label: 'Soft', sampleRadius: '6px', sampleBorder: '1px solid currentColor'},
  {id: 'pill', label: 'Round', sampleRadius: '9999px', sampleBorder: '1px solid currentColor'},
  {id: 'crisp', label: 'Sharp', sampleRadius: '2px', sampleBorder: '1px solid currentColor'},
  {id: 'tactile', label: 'Bold', sampleRadius: '5px', sampleBorder: '2px solid currentColor'},
];

const BORDER_STYLES: {id: BorderStyle; label: string}[] = [
  {id: 'solid', label: 'Solid'},
  {id: 'dashed', label: 'Dashed'},
  {id: 'dotted', label: 'Dotted'},
  {id: 'none', label: 'None'},
];

const SHADOW_STYLES: {id: ShadowStyle; label: string}[] = [
  {id: 'none', label: 'None'},
  {id: 'soft', label: 'Soft'},
  {id: 'deep', label: 'Deep'},
  {id: 'hard', label: 'Hard'},
];

const CLICKER_SECTION_LABELS: Record<string, string> = {
  interval: 'Interval',
  mouse: 'Button & Click',
  repeat: 'Repeat',
  cursor: 'Cursor',
  api: 'Input & Delay',
};

const KEY_SECTION_LABELS: Record<string, string> = {
  mode: 'Key / Text mode',
  input: 'Key or Text',
  modifiers: 'Modifiers',
  timing: 'Hold & Interval',
};

const TARGET_GROUPS: {id: ColorTargetGroup; label: string}[] = [
  {id: 'text', label: 'Text & Fonts'},
  {id: 'blocks', label: 'Blocks & Surfaces'},
  {id: 'borders', label: 'Borders & Outlines'},
];

const QUICK_FONT_TARGETS: {key: StyleColorKey; label: string}[] = [
  {key: 'titleText', label: 'Title'},
  {key: 'bodyText', label: 'Body'},
  {key: 'mutedText', label: 'Labels'},
  {key: 'monoText', label: 'Numbers'},
  {key: 'accentBtnText', label: 'Button Ink'},
];

function resizeImageToDataUrl(file: File, maxDim = 1000, quality = 0.74): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas unavailable'));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function readFontDataUrl(file: File): Promise<{name: string; dataUrl: string}> {
  return new Promise((resolve, reject) => {
    if (file.size > 2_500_000) {
      reject(new Error('Font file is larger than 2.5 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read font file.'));
    reader.onload = () => {
      const cleanName = file.name.replace(/\.(ttf|otf|woff2?)$/i, '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 28) || 'CustomFont';
      resolve({name: cleanName, dataUrl: String(reader.result)});
    };
    reader.readAsDataURL(file);
  });
}

export function CustomizeStudio({
  config,
  profileName,
  initialPage = 'themes',
  onPatch,
  onPatchLayout,
  onPatchCustomStyle,
  onResetLook,
  onResetAll,
  onClose,
}: CustomizeStudioProps) {
  const [page, setPage] = useState<StudioPageId>(initialPage);
  const [category, setCategory] = useState<'all' | LookCategory>('all');
  const [colorGroup, setColorGroup] = useState<ColorTargetGroup>('text');
  const [selectedTarget, setSelectedTarget] = useState<StyleColorKey>('titleText');
  const [notice, setNotice] = useState('');
  const imgRef = useRef<HTMLInputElement>(null);
  const fontRef = useRef<HTMLInputElement>(null);

  const layout = config.uiLayout;
  const cs = layout.customStyle;
  const tokens = resolveThemeTokens(config);

  const visibleLooks =
    category === 'all' ? COLOR_PALETTES : COLOR_PALETTES.filter((p) => p.category === category);

  const matchIdx = COLOR_PALETTES.findIndex(
    (p) =>
      p.accentColor.toLowerCase() === layout.accentColor.toLowerCase() &&
      p.surfaceColor.toLowerCase() === layout.surfaceColor.toLowerCase()
  );
  const activeIdx = matchIdx >= 0 ? matchIdx : 0;
  const activeLook = COLOR_PALETTES[activeIdx];

  const applyLook = (pal: ColorPalette) => {
    onPatch({
      bgMode: 'color',
      bgColor: pal.bgColor,
      scrimOpacity: pal.scrimOpacity,
      fontId: pal.fontId,
    });
    onPatchLayout({
      accentColor: pal.accentColor,
      surfaceColor: pal.surfaceColor,
      borderColor: pal.borderColor,
      textColor: pal.textColor,
      radiusPx: pal.radiusPx,
      density: pal.density,
      boxStyle: pal.boxStyle,
      customStyle: {
        ...cs,
        colors: {},
        colorAlpha: {},
        innerRadiusPx:
          pal.boxStyle === 'pill' ? 18 : pal.boxStyle === 'crisp' ? 5 : pal.boxStyle === 'tactile' ? 8 : 12,
        borderWidthPx: pal.boxStyle === 'tactile' ? 2 : 1,
        borderStyle: 'solid',
        shadowStyle: pal.boxStyle === 'tactile' ? 'hard' : 'soft',
      },
    });
    setNotice(`Applied ${pal.label}.`);
  };

  const stepLook = (delta: number) => {
    const nextIdx = (activeIdx + delta + COLOR_PALETTES.length) % COLOR_PALETTES.length;
    applyLook(COLOR_PALETTES[nextIdx]);
  };

  const shuffleLook = () => {
    const pool = COLOR_PALETTES.filter((_, i) => i !== matchIdx);
    const pick = pool[Math.floor(Math.random() * pool.length)] || COLOR_PALETTES[0];
    applyLook(pick);
  };

  const setPartColor = (key: StyleColorKey, hex: string) => {
    const norm = hex.toLowerCase();
    const nextColors = {...cs.colors, [key]: norm};
    // Keep top-level legacy swatch keys in sync for shell/accent so preset matching stays intuitive
    if (key === 'shellBg') {
      onPatch({bgMode: 'color', bgColor: norm});
    } else if (key === 'accentBtnBg') {
      onPatchLayout({accentColor: norm, customStyle: {...cs, colors: nextColors}});
      return;
    } else if (key === 'bodyText') {
      onPatchLayout({textColor: norm, customStyle: {...cs, colors: nextColors}});
      return;
    } else if (key === 'shellBorder') {
      onPatchLayout({borderColor: norm, customStyle: {...cs, colors: nextColors}});
      return;
    }
    onPatchCustomStyle({colors: nextColors});
  };

  const setPartAlpha = (key: StyleColorKey, alpha: number) => {
    onPatchCustomStyle({colorAlpha: {...cs.colorAlpha, [key]: Number(alpha.toFixed(2))}});
  };

  const resetPart = (key: StyleColorKey) => {
    const nextColors = {...cs.colors};
    const nextAlpha = {...cs.colorAlpha};
    delete nextColors[key];
    delete nextAlpha[key];
    onPatchCustomStyle({colors: nextColors, colorAlpha: nextAlpha});
  };

  const commitRecentColor = (hex: string) => {
    const norm = hex.toLowerCase();
    const next = [norm, ...cs.recentColors.filter((c) => c.toLowerCase() !== norm)].slice(0, 8);
    onPatchCustomStyle({recentColors: next});
  };

  const jumpToColorTarget = (key: StyleColorKey) => {
    const def = STYLE_COLOR_TARGETS.find((t) => t.key === key);
    if (def) setColorGroup(def.group);
    setSelectedTarget(key);
    setPage('colors');
  };

  const handleResetCurrentPage = () => {
    if (page === 'themes') {
      onResetLook();
      setNotice('Theme & backdrop reset.');
    } else if (page === 'colors') {
      onPatchCustomStyle({colors: {}, colorAlpha: {}});
      setNotice('All per-part color overrides cleared back to Auto.');
    } else if (page === 'blocks') {
      onPatchLayout({
        boxStyle: 'soft',
        radiusPx: 18,
        density: 'normal',
        widthPx: 396,
        customStyle: {
          ...cs,
          borderWidthPx: DEFAULT_CUSTOM_STYLE.borderWidthPx,
          borderStyle: DEFAULT_CUSTOM_STYLE.borderStyle,
          innerRadiusPx: DEFAULT_CUSTOM_STYLE.innerRadiusPx,
          blockOpacity: DEFAULT_CUSTOM_STYLE.blockOpacity,
          blockBlurPx: DEFAULT_CUSTOM_STYLE.blockBlurPx,
          shadowStyle: DEFAULT_CUSTOM_STYLE.shadowStyle,
          glowStrength: DEFAULT_CUSTOM_STYLE.glowStrength,
        },
      });
      setNotice('Block shapes, borders, and shadows reset.');
    } else if (page === 'text') {
      onPatch({fontId: 'dm', fontWeight: '400', customFontName: '', customFontDataUrl: ''});
      onPatchLayout({
        fontScale: 1,
        customStyle: {
          ...cs,
          monoFontId: DEFAULT_CUSTOM_STYLE.monoFontId,
          titleScale: DEFAULT_CUSTOM_STYLE.titleScale,
          letterSpacingEm: DEFAULT_CUSTOM_STYLE.letterSpacingEm,
        },
      });
      setNotice('Typography reset to default.');
    } else {
      onPatchLayout({
        appTitle: 'ExpieTask',
        tabOrder: ['clicker', 'keys'],
        hiddenTabs: [],
        tabLabels: {clicker: 'Autoclicker', keys: 'Keyspammer'},
        clickerOrder: ['interval', 'mouse', 'repeat', 'cursor', 'api'],
        keyOrder: ['mode', 'input', 'modifiers', 'timing'],
        hiddenSections: [],
        editHotkeyVk: 0x78,
        editHotkeyLabel: 'F9',
      });
      setNotice('Layout & tab names reset.');
    }
  };

  const handleImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      onPatch({bgMode: 'image', bgImageDataUrl: dataUrl});
      setNotice('Wallpaper applied.');
    } catch {
      setNotice('Could not open that file. Try a PNG or JPG image.');
    }
  };

  const handleFontUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const {name, dataUrl} = await readFontDataUrl(file);
      onPatch({fontId: 'custom', customFontName: name, customFontDataUrl: dataUrl});
      setNotice(`Loaded font "${name}".`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not load font file.');
    }
  };

  const activeTargetDef =
    STYLE_COLOR_TARGETS.find((t) => t.key === selectedTarget) || STYLE_COLOR_TARGETS[0];
  const groupTargets = STYLE_COLOR_TARGETS.filter((t) => t.group === colorGroup);
  const overrideCount = Object.keys(cs.colors).length + Object.keys(cs.colorAlpha).length;

  const visibleTabCount = layout.tabOrder.filter((t) => !layout.hiddenTabs.includes(t)).length;
  const toggleTabHidden = (id: TabId) => {
    const hidden = layout.hiddenTabs.includes(id);
    if (!hidden && visibleTabCount <= 1) return;
    onPatchLayout({
      hiddenTabs: hidden ? layout.hiddenTabs.filter((t) => t !== id) : [...layout.hiddenTabs, id],
    });
  };
  const toggleSectionHidden = (key: string) => {
    const hidden = layout.hiddenSections.includes(key);
    onPatchLayout({
      hiddenSections: hidden
        ? layout.hiddenSections.filter((s) => s !== key)
        : [...layout.hiddenSections, key],
    });
  };

  return (
    <div className="space-y-4">
      {/* Studio Top Header */}
      <header className="ex-divider-b flex flex-wrap items-center justify-between gap-2 pb-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="ex-btn-ghost flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11.5px] font-medium whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back
          </button>
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <h1 className="ex-title truncate font-bold tracking-tight">Customize Studio</h1>
              <span className="hidden text-[11px] sm:inline" style={{color: 'var(--ex-muted)'}}>
                · {profileName}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleResetCurrentPage}
            className="ex-btn-ghost h-8 rounded-lg px-2.5 text-[11px] font-medium whitespace-nowrap"
          >
            Reset page
          </button>
          <button
            type="button"
            onClick={() => {
              onResetAll();
              setNotice('Reset all styling & layout.');
            }}
            className="ex-btn-ghost h-8 rounded-lg px-2.5 text-[11px] font-medium whitespace-nowrap"
          >
            Reset all
          </button>
          <button
            type="button"
            onClick={onClose}
            className="ex-accent-btn h-8 rounded-lg px-3.5 text-[11.5px] font-semibold whitespace-nowrap"
          >
            Done
          </button>
        </div>
      </header>

      {/* 5-Page Navigation Bar */}
      <nav
        aria-label="Customization pages"
        className="ex-seg-track grid grid-cols-5 gap-1 rounded-xl p-1 text-[11px] font-medium"
      >
        {STUDIO_PAGES.map((p) => {
          const Icon = p.icon;
          const active = page === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setPage(p.id);
                setNotice('');
              }}
              aria-current={active ? 'page' : undefined}
              className={`flex h-8 items-center justify-center gap-1.5 rounded-lg px-2 transition-all whitespace-nowrap ${
                active ? 'ex-seg-active' : 'ex-muted-btn'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{p.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Two-Column Studio Workspace: Active Page + Live Interactive Preview */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_272px] lg:items-start">
        {/* Left: Active Customization Page */}
        <section className="ex-block min-w-0 p-4">
          {page === 'themes' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-[13px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
                    Preset Themes
                  </h2>
                  <p className="text-[11px]" style={{color: 'var(--ex-muted)'}}>
                    {matchIdx >= 0 ? activeLook.label : 'Custom'} · {COLOR_PALETTES.length} looks ready to tweak
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={shuffleLook}
                    className="ex-btn-ghost flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-medium whitespace-nowrap"
                  >
                    <Shuffle className="h-3 w-3" style={{color: 'var(--ex-accent)'}} aria-hidden="true" />
                    Surprise
                  </button>
                  <button
                    type="button"
                    onClick={() => stepLook(-1)}
                    aria-label="Previous theme"
                    className="ex-btn-ghost flex h-8 w-8 items-center justify-center rounded-lg"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepLook(1)}
                    aria-label="Next theme"
                    className="ex-btn-ghost flex h-8 w-8 items-center justify-center rounded-lg"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="ex-seg-track grid grid-cols-5 gap-0.5 rounded-xl p-1 text-[10.5px] font-medium">
                {CATEGORY_TABS.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`h-7 rounded-lg transition-all whitespace-nowrap ${
                      category === cat.id ? 'ex-seg-active' : 'ex-muted-btn'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="ex-scroll grid max-h-[260px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                {visibleLooks.map((pal) => {
                  const selected =
                    pal.accentColor.toLowerCase() === layout.accentColor.toLowerCase() &&
                    pal.surfaceColor.toLowerCase() === layout.surfaceColor.toLowerCase() &&
                    overrideCount === 0;
                  const miniRadius =
                    pal.boxStyle === 'pill'
                      ? '10px'
                      : pal.boxStyle === 'crisp'
                        ? '3px'
                        : `${Math.max(4, Math.round(pal.radiusPx * 0.42))}px`;
                  const miniBtnRadius =
                    pal.boxStyle === 'pill' ? '9999px' : pal.boxStyle === 'crisp' ? '2px' : '4px';

                  return (
                    <button
                      key={pal.id}
                      type="button"
                      onClick={() => applyLook(pal)}
                      aria-pressed={selected}
                      className={`relative flex flex-col overflow-hidden rounded-xl border p-1.5 text-left transition-all ${
                        selected
                          ? 'border-[var(--ex-accent)] ring-2 ring-[var(--ex-focus-ring)]'
                          : 'border-white/[0.12] hover:border-white/[0.3]'
                      }`}
                      style={{backgroundColor: pal.bgColor}}
                    >
                      <div
                        className="mb-1.5 flex h-10 flex-col justify-between p-1.5"
                        style={{
                          backgroundColor: pal.surfaceColor,
                          border: `${pal.boxStyle === 'tactile' ? 2 : 1}px solid ${pal.borderColor}`,
                          borderRadius: miniRadius,
                          boxShadow: pal.boxStyle === 'tactile' ? `2px 2px 0 ${pal.borderColor}` : 'none',
                        }}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className="h-1.5 w-6 opacity-85"
                            style={{backgroundColor: pal.textColor, borderRadius: miniBtnRadius}}
                          />
                          <span
                            className="h-1.5 w-2.5"
                            style={{backgroundColor: pal.accentColor, borderRadius: miniBtnRadius}}
                          />
                        </div>
                        <div className="flex items-center gap-1">
                          <span
                            className="h-2.5 flex-1 opacity-20"
                            style={{backgroundColor: pal.textColor, borderRadius: miniBtnRadius}}
                          />
                          <span
                            className="h-2.5 w-5"
                            style={{backgroundColor: pal.accentColor, borderRadius: miniBtnRadius}}
                          />
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-1 px-0.5">
                        <div className="min-w-0">
                          <div
                            className="truncate text-[10.5px] font-semibold leading-tight"
                            style={{color: pal.textColor}}
                          >
                            {pal.label}
                          </div>
                          <div
                            className="truncate text-[9px] leading-tight opacity-65"
                            style={{color: pal.textColor}}
                          >
                            {pal.tagline}
                          </div>
                        </div>
                        {selected && (
                          <span
                            className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full"
                            style={{
                              backgroundColor: pal.accentColor,
                              color: getContrastInk(pal.accentColor),
                            }}
                          >
                            <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Wallpaper & Backdrop */}
              <div className="ex-divider-t space-y-2.5 pt-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
                    Wallpaper & Backdrop
                  </span>
                  {(config.bgMode === 'image' || config.bgImageDataUrl) && (
                    <button
                      type="button"
                      onClick={() => {
                        onPatch({bgMode: 'color', bgImageDataUrl: ''});
                        setNotice('Removed wallpaper.');
                      }}
                      className="flex items-center gap-1 text-[10.5px] transition-opacity hover:opacity-100"
                      style={{color: 'var(--ex-muted)'}}
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      Remove
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={imgRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImage}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => imgRef.current?.click()}
                    className="ex-btn-ghost flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-[11.5px] font-medium whitespace-nowrap"
                  >
                    <ImagePlus className="h-3.5 w-3.5" style={{color: 'var(--ex-accent)'}} aria-hidden="true" />
                    {config.bgImageDataUrl ? 'Change image' : 'Upload image'}
                  </button>
                  <button
                    type="button"
                    onClick={() => jumpToColorTarget('shellBg')}
                    className="ex-btn-ghost flex h-9 items-center gap-2 rounded-lg px-3 text-[11.5px] font-medium whitespace-nowrap"
                  >
                    <span
                      className="h-4 w-4 rounded-full border border-white/30"
                      style={{backgroundColor: tokens.effectiveColors.shellBg}}
                    />
                    Base color
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="block text-[10.5px]" style={{color: 'var(--ex-muted)'}}>
                      Image fit
                    </span>
                    <select
                      value={config.bgFit}
                      onChange={(e) => onPatch({bgFit: e.target.value as BgFit})}
                      className="ex-field ex-select h-8 w-full rounded-lg px-2.5 text-[11px] outline-none"
                    >
                      <option value="cover" className="ex-option-dark">Fill frame</option>
                      <option value="contain" className="ex-option-dark">Show whole</option>
                      <option value="fill" className="ex-option-dark">Stretch</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="block text-[10.5px]" style={{color: 'var(--ex-muted)'}}>
                      Position
                    </span>
                    <select
                      value={config.bgPosition}
                      onChange={(e) => onPatch({bgPosition: e.target.value as BgPosition})}
                      className="ex-field ex-select h-8 w-full rounded-lg px-2.5 text-[11px] outline-none"
                    >
                      <option value="center" className="ex-option-dark">Center</option>
                      <option value="top" className="ex-option-dark">Top</option>
                      <option value="bottom" className="ex-option-dark">Bottom</option>
                      <option value="left" className="ex-option-dark">Left</option>
                      <option value="right" className="ex-option-dark">Right</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-0.5">
                  <label className="space-y-1">
                    <div className="flex justify-between text-[10.5px]" style={{color: 'var(--ex-muted)'}}>
                      <span>Fade (scrim)</span>
                      <span className="font-mono tabular-nums" style={{color: 'var(--ex-mono-text)'}}>
                        {Math.round(config.scrimOpacity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.9}
                      step={0.01}
                      value={config.scrimOpacity}
                      onChange={(e) => onPatch({scrimOpacity: Number(e.target.value)})}
                      className="studio-range w-full"
                    />
                  </label>
                  <label className="space-y-1">
                    <div className="flex justify-between text-[10.5px]" style={{color: 'var(--ex-muted)'}}>
                      <span>Image blur</span>
                      <span className="font-mono tabular-nums" style={{color: 'var(--ex-mono-text)'}}>
                        {config.bgBlurPx}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={20}
                      step={1}
                      value={config.bgBlurPx}
                      onChange={(e) => onPatch({bgBlurPx: Number(e.target.value)})}
                      className="studio-range w-full"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {page === 'colors' && (
            <div className="space-y-4">
              {/* Interactive RGB Wheel for selected part */}
              <RgbColorWheel
                label={activeTargetDef.label}
                hint={activeTargetDef.hint}
                value={tokens.effectiveColors[activeTargetDef.key]}
                alpha={tokens.effectiveAlpha[activeTargetDef.key]}
                supportsAlpha={activeTargetDef.supportsAlpha}
                isOverridden={
                  activeTargetDef.key in cs.colors || activeTargetDef.key in cs.colorAlpha
                }
                contrastAgainst={
                  activeTargetDef.contrastAgainst
                    ? tokens.effectiveColors[activeTargetDef.contrastAgainst]
                    : undefined
                }
                recentColors={cs.recentColors}
                onChange={(hex) => setPartColor(activeTargetDef.key, hex)}
                onAlphaChange={
                  activeTargetDef.supportsAlpha
                    ? (a) => setPartAlpha(activeTargetDef.key, a)
                    : undefined
                }
                onCommitRecent={commitRecentColor}
                onReset={() => resetPart(activeTargetDef.key)}
              />

              {/* Grouped Target Picker */}
              <div className="ex-divider-t space-y-2.5 pt-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="ex-seg-track grid flex-1 grid-cols-3 gap-0.5 rounded-xl p-1 text-[10.5px] font-medium">
                    {TARGET_GROUPS.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => {
                          setColorGroup(g.id);
                          const first = STYLE_COLOR_TARGETS.find((t) => t.group === g.id);
                          if (first) setSelectedTarget(first.key);
                        }}
                        className={`h-7 rounded-lg px-2 transition-all whitespace-nowrap ${
                          colorGroup === g.id ? 'ex-seg-active' : 'ex-muted-btn'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                  {overrideCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onPatchCustomStyle({colors: {}, colorAlpha: {}});
                        setNotice('Cleared all custom color overrides.');
                      }}
                      className="ex-btn-ghost h-8 rounded-lg px-2.5 text-[10.5px] font-medium whitespace-nowrap"
                    >
                      Clear {overrideCount}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {groupTargets.map((t) => {
                    const isSelected = t.key === selectedTarget;
                    const hex = tokens.effectiveColors[t.key];
                    const alpha = tokens.effectiveAlpha[t.key];
                    const hasCustom = t.key in cs.colors || t.key in cs.colorAlpha;
                    return (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setSelectedTarget(t.key)}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-all ${
                          isSelected
                            ? 'border-[var(--ex-accent)] bg-white/[0.08]'
                            : 'border-[var(--ex-divider)] hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-5 w-5 shrink-0 rounded-full border border-white/25"
                            style={{backgroundColor: hexToRgba(hex, t.supportsAlpha ? alpha : 1)}}
                          />
                          <div className="min-w-0">
                            <div
                              className="truncate text-[11.5px] font-medium leading-tight"
                              style={{color: 'var(--ex-text)'}}
                            >
                              {t.label}
                            </div>
                            <div
                              className="truncate font-mono text-[9.5px] uppercase leading-tight tabular-nums"
                              style={{color: 'var(--ex-muted)'}}
                            >
                              {hex}
                              {t.supportsAlpha ? ` · ${Math.round(alpha * 100)}%` : ''}
                              {hasCustom ? ' · custom' : ''}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {page === 'blocks' && (
            <div className="space-y-4">
              {/* Box shape presets */}
              <div className="space-y-1.5">
                <span className="block text-[12px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
                  Block & button style
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {BOX_STYLE_OPTIONS.map((opt) => {
                    const selected = (layout.boxStyle || 'soft') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          onPatchLayout({
                            boxStyle: opt.id,
                            radiusPx: opt.id === 'pill' ? 24 : opt.id === 'crisp' ? 6 : opt.id === 'tactile' ? 12 : 18,
                            customStyle: {
                              ...cs,
                              innerRadiusPx: opt.id === 'pill' ? 18 : opt.id === 'crisp' ? 4 : opt.id === 'tactile' ? 8 : 12,
                              borderWidthPx: opt.id === 'tactile' ? 2 : 1,
                              shadowStyle: opt.id === 'tactile' ? 'hard' : 'soft',
                            },
                          })
                        }
                        className={`flex h-12 flex-col items-center justify-center gap-1 rounded-lg border text-[11px] font-medium transition-all ${
                          selected
                            ? 'border-[var(--ex-accent)] bg-white/[0.1]'
                            : 'ex-btn-ghost'
                        }`}
                      >
                        <span
                          className="block h-3 w-6 opacity-85"
                          style={{
                            borderRadius: opt.sampleRadius,
                            border: opt.sampleBorder,
                            boxShadow: opt.id === 'tactile' ? '2px 2px 0 currentColor' : 'none',
                          }}
                        />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Borders */}
              <div className="ex-divider-t grid grid-cols-1 gap-3 pt-3.5 sm:grid-cols-2">
                <label className="space-y-1">
                  <div className="flex justify-between text-[11px]" style={{color: 'var(--ex-muted)'}}>
                    <span>Outer corner radius</span>
                    <span className="font-mono tabular-nums" style={{color: 'var(--ex-mono-text)'}}>
                      {layout.radiusPx}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={28}
                    step={1}
                    value={layout.radiusPx}
                    onChange={(e) => onPatchLayout({radiusPx: Number(e.target.value)})}
                    className="studio-range w-full"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between text-[11px]" style={{color: 'var(--ex-muted)'}}>
                    <span>Inner block radius</span>
                    <span className="font-mono tabular-nums" style={{color: 'var(--ex-mono-text)'}}>
                      {cs.innerRadiusPx}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={24}
                    step={1}
                    value={cs.innerRadiusPx}
                    onChange={(e) => onPatchCustomStyle({innerRadiusPx: Number(e.target.value)})}
                    className="studio-range w-full"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between text-[11px]" style={{color: 'var(--ex-muted)'}}>
                    <span>Border thickness</span>
                    <span className="font-mono tabular-nums" style={{color: 'var(--ex-mono-text)'}}>
                      {cs.borderWidthPx}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={4}
                    step={0.5}
                    value={cs.borderWidthPx}
                    onChange={(e) => onPatchCustomStyle({borderWidthPx: Number(e.target.value)})}
                    className="studio-range w-full"
                  />
                </label>

                <div className="space-y-1">
                  <span className="block text-[11px]" style={{color: 'var(--ex-muted)'}}>
                    Border style
                  </span>
                  <div className="ex-seg-track grid grid-cols-4 gap-0.5 rounded-lg p-0.5 text-[10.5px]">
                    {BORDER_STYLES.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => onPatchCustomStyle({borderStyle: st.id})}
                        className={`h-7 rounded-md font-medium transition-all ${
                          cs.borderStyle === st.id ? 'ex-seg-active' : 'ex-muted-btn'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Glass, Opacity, Glow & Shadow */}
              <div className="ex-divider-t grid grid-cols-1 gap-3 pt-3.5 sm:grid-cols-2">
                <label className="space-y-1">
                  <div className="flex justify-between text-[11px]" style={{color: 'var(--ex-muted)'}}>
                    <span>Block opacity</span>
                    <span className="font-mono tabular-nums" style={{color: 'var(--ex-mono-text)'}}>
                      {Math.round(cs.blockOpacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.02}
                    value={cs.blockOpacity}
                    onChange={(e) => onPatchCustomStyle({blockOpacity: Number(e.target.value)})}
                    className="studio-range w-full"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between text-[11px]" style={{color: 'var(--ex-muted)'}}>
                    <span>Glass blur</span>
                    <span className="font-mono tabular-nums" style={{color: 'var(--ex-mono-text)'}}>
                      {cs.blockBlurPx}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    step={1}
                    value={cs.blockBlurPx}
                    onChange={(e) => onPatchCustomStyle({blockBlurPx: Number(e.target.value)})}
                    className="studio-range w-full"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between text-[11px]" style={{color: 'var(--ex-muted)'}}>
                    <span>Top glow strength</span>
                    <span className="font-mono tabular-nums" style={{color: 'var(--ex-mono-text)'}}>
                      {Math.round(cs.glowStrength * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={0.65}
                    step={0.02}
                    value={cs.glowStrength}
                    onChange={(e) => onPatchCustomStyle({glowStrength: Number(e.target.value)})}
                    className="studio-range w-full"
                  />
                </label>

                <div className="space-y-1">
                  <span className="block text-[11px]" style={{color: 'var(--ex-muted)'}}>
                    Window shadow
                  </span>
                  <div className="ex-seg-track grid grid-cols-4 gap-0.5 rounded-lg p-0.5 text-[10.5px]">
                    {SHADOW_STYLES.map((sh) => (
                      <button
                        key={sh.id}
                        type="button"
                        onClick={() => onPatchCustomStyle({shadowStyle: sh.id})}
                        className={`h-7 rounded-md font-medium transition-all ${
                          cs.shadowStyle === sh.id ? 'ex-seg-active' : 'ex-muted-btn'
                        }`}
                      >
                        {sh.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Spacing & Width + Quick Border Color Links */}
              <div className="ex-divider-t grid grid-cols-1 gap-3 pt-3.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <span className="block text-[11px]" style={{color: 'var(--ex-muted)'}}>
                    Spacing density
                  </span>
                  <div className="ex-seg-track grid grid-cols-3 gap-0.5 rounded-lg p-0.5 text-[10.5px]">
                    {(
                      [
                        {id: 'compact', label: 'Cozy'},
                        {id: 'normal', label: 'Normal'},
                        {id: 'roomy', label: 'Airy'},
                      ] as {id: DensityMode; label: string}[]
                    ).map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => onPatchLayout({density: d.id})}
                        className={`h-7 rounded-md font-medium transition-all ${
                          layout.density === d.id ? 'ex-seg-active' : 'ex-muted-btn'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="space-y-1">
                  <div className="flex justify-between text-[11px]" style={{color: 'var(--ex-muted)'}}>
                    <span>Main window width</span>
                    <span className="font-mono tabular-nums" style={{color: 'var(--ex-mono-text)'}}>
                      {layout.widthPx}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={320}
                    max={560}
                    step={4}
                    value={layout.widthPx}
                    onChange={(e) => onPatchLayout({widthPx: Number(e.target.value)})}
                    className="studio-range w-full"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="mr-1 text-[10.5px]" style={{color: 'var(--ex-muted)'}}>
                  Quick color:
                </span>
                {(
                  [
                    {key: 'shellBorder' as StyleColorKey, label: 'Outer border'},
                    {key: 'blockBorder' as StyleColorKey, label: 'Block border'},
                    {key: 'inputBorder' as StyleColorKey, label: 'Input border'},
                    {key: 'blockBg' as StyleColorKey, label: 'Block fill'},
                    {key: 'glowColor' as StyleColorKey, label: 'Glow tint'},
                  ]
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => jumpToColorTarget(item.key)}
                    className="ex-btn-ghost flex h-7 items-center gap-1.5 rounded-lg px-2 text-[10.5px] font-medium whitespace-nowrap"
                  >
                    <span
                      className="h-3 w-3 rounded-full border border-white/25"
                      style={{backgroundColor: tokens.effectiveColors[item.key]}}
                    />
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {page === 'text' && (
            <div className="space-y-4">
              {/* Font Families */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="block text-[11px] font-medium" style={{color: 'var(--ex-muted)'}}>
                    Main font
                  </span>
                  <select
                    value={config.fontId}
                    onChange={(e) => onPatch({fontId: e.target.value})}
                    className="ex-field ex-select h-9 w-full rounded-lg px-3 text-xs outline-none"
                  >
                    {FONT_OPTIONS.map((f) => (
                      <option key={f.id} value={f.id} className="ex-option-dark">
                        {f.label}
                      </option>
                    ))}
                    {config.customFontName && (
                      <option value="custom" className="ex-option-dark">
                        {config.customFontName} (uploaded)
                      </option>
                    )}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="block text-[11px] font-medium" style={{color: 'var(--ex-muted)'}}>
                    Numbers & counters font
                  </span>
                  <select
                    value={cs.monoFontId}
                    onChange={(e) => onPatchCustomStyle({monoFontId: e.target.value})}
                    className="ex-field ex-select h-9 w-full rounded-lg px-3 text-xs outline-none"
                  >
                    {FONT_OPTIONS.map((f) => (
                      <option key={f.id} value={f.id} className="ex-option-dark">
                        {f.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Upload Custom Font */}
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fontRef}
                  type="file"
                  accept=".ttf,.otf,.woff,.woff2"
                  onChange={handleFontUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fontRef.current?.click()}
                  className="ex-btn-ghost flex h-8 items-center gap-1.5 rounded-lg px-3 text-[11px] font-medium whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5" style={{color: 'var(--ex-accent)'}} aria-hidden="true" />
                  {config.customFontName ? 'Replace custom font' : 'Upload font (.ttf / .otf / .woff2)'}
                </button>
                {config.customFontName && (
                  <button
                    type="button"
                    onClick={() => {
                      onPatch({fontId: 'dm', customFontName: '', customFontDataUrl: ''});
                      setNotice('Removed custom font.');
                    }}
                    className="ex-btn-ghost h-8 rounded-lg px-2.5 text-[11px] font-medium"
                  >
                    Remove
                  </button>
                )}
              </div>

              {/* Sizing & Weight */}
              <div className="ex-divider-t grid grid-cols-1 gap-3 pt-3.5 sm:grid-cols-2">
                <label className="space-y-1">
                  <div className="flex justify-between text-[11px]" style={{color: 'var(--ex-muted)'}}>
                    <span>Global text size</span>
                    <span className="font-mono tabular-nums" style={{color: 'var(--ex-mono-text)'}}>
                      {Math.round(layout.fontScale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.85}
                    max={1.25}
                    step={0.01}
                    value={layout.fontScale}
                    onChange={(e) => onPatchLayout({fontScale: Number(e.target.value)})}
                    className="studio-range w-full"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between text-[11px]" style={{color: 'var(--ex-muted)'}}>
                    <span>Title size</span>
                    <span className="font-mono tabular-nums" style={{color: 'var(--ex-mono-text)'}}>
                      {Math.round(cs.titleScale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.85}
                    max={1.5}
                    step={0.02}
                    value={cs.titleScale}
                    onChange={(e) => onPatchCustomStyle({titleScale: Number(e.target.value)})}
                    className="studio-range w-full"
                  />
                </label>

                <div className="space-y-1">
                  <span className="block text-[11px]" style={{color: 'var(--ex-muted)'}}>
                    Weight
                  </span>
                  <div className="ex-seg-track grid grid-cols-3 gap-0.5 rounded-lg p-0.5 text-[10.5px]">
                    {(
                      [
                        {id: '400', label: 'Regular'},
                        {id: '500', label: 'Medium'},
                        {id: '700', label: 'Bold'},
                      ] as {id: FontWeightOption; label: string}[]
                    ).map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => onPatch({fontWeight: w.id})}
                        className={`h-7 rounded-md font-medium transition-all ${
                          config.fontWeight === w.id ? 'ex-seg-active' : 'ex-muted-btn'
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="space-y-1">
                  <div className="flex justify-between text-[11px]" style={{color: 'var(--ex-muted)'}}>
                    <span>Letter spacing</span>
                    <span className="font-mono tabular-nums" style={{color: 'var(--ex-mono-text)'}}>
                      {cs.letterSpacingEm.toFixed(2)}em
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-0.03}
                    max={0.12}
                    step={0.005}
                    value={cs.letterSpacingEm}
                    onChange={(e) => onPatchCustomStyle({letterSpacingEm: Number(e.target.value)})}
                    className="studio-range w-full"
                  />
                </label>
              </div>

              {/* Font Specimen */}
              <div className="ex-divider-t space-y-1.5 pt-3.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="ex-title font-bold">{layout.appTitle}</span>
                  <span className="font-mono text-xs tabular-nums" style={{color: 'var(--ex-mono-text)'}}>
                    00:10ms · 100.0/s
                  </span>
                </div>
                <p className="text-[11.5px]" style={{color: 'var(--ex-text)'}}>
                  Every label, input value, counter, and button uses your chosen fonts and RGB colors.
                </p>
              </div>

              {/* Quick jump to Font Colors */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[10.5px]" style={{color: 'var(--ex-muted)'}}>
                  Font colors:
                </span>
                {QUICK_FONT_TARGETS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => jumpToColorTarget(item.key)}
                    className="ex-btn-ghost flex h-7 items-center gap-1.5 rounded-lg px-2 text-[10.5px] font-medium whitespace-nowrap"
                  >
                    <span
                      className="h-3 w-3 rounded-full border border-white/25"
                      style={{backgroundColor: tokens.effectiveColors[item.key]}}
                    />
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {page === 'layout' && (
            <div className="space-y-4">
              {/* App Name & Tab Controls */}
              <div className="space-y-2">
                <label className="ex-field flex h-10 items-center gap-2 rounded-lg px-3">
                  <span className="shrink-0 text-[11px] font-medium" style={{color: 'var(--ex-muted)'}}>
                    App title
                  </span>
                  <input
                    type="text"
                    value={layout.appTitle}
                    maxLength={24}
                    onChange={(e) => onPatchLayout({appTitle: e.target.value})}
                    className="min-w-0 flex-1 bg-transparent text-right text-[12px] font-semibold outline-none"
                    style={{color: 'var(--ex-title-text)'}}
                  />
                </label>

                <div className="space-y-1.5">
                  {layout.tabOrder.map((id, idx) => {
                    const hidden = layout.hiddenTabs.includes(id);
                    const lockHide = !hidden && visibleTabCount <= 1;
                    return (
                      <div
                        key={id}
                        className={`ex-field flex h-10 items-center gap-1.5 rounded-lg px-2.5 ${
                          hidden ? 'opacity-55' : ''
                        }`}
                      >
                        <input
                          type="text"
                          value={layout.tabLabels[id]}
                          maxLength={16}
                          aria-label={`${id} tab label`}
                          onChange={(e) =>
                            onPatchLayout({tabLabels: {...layout.tabLabels, [id]: e.target.value}})
                          }
                          className="min-w-0 flex-1 bg-transparent text-[11.5px] font-medium outline-none"
                        />
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => onPatchLayout({tabOrder: moveArrayItem(layout.tabOrder, idx, idx - 1)})}
                          aria-label={`Move ${id} up`}
                          className="ex-btn-ghost flex h-7 w-7 items-center justify-center rounded-md disabled:opacity-25"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === layout.tabOrder.length - 1}
                          onClick={() => onPatchLayout({tabOrder: moveArrayItem(layout.tabOrder, idx, idx + 1)})}
                          aria-label={`Move ${id} down`}
                          className="ex-btn-ghost flex h-7 w-7 items-center justify-center rounded-md disabled:opacity-25"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={lockHide}
                          onClick={() => toggleTabHidden(id)}
                          className="ex-btn-ghost h-7 rounded-md px-2.5 text-[10.5px] font-medium disabled:opacity-25"
                        >
                          {hidden ? 'Show' : 'Hide'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Section Visibility & Order */}
              <div className="ex-divider-t grid grid-cols-1 gap-3 pt-3.5 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
                    Autoclicker sections
                  </span>
                  {layout.clickerOrder.map((secId, idx) => {
                    const key = `clicker:${secId}`;
                    const hidden = layout.hiddenSections.includes(key);
                    return (
                      <div key={secId} className={`ex-field flex h-8 items-center gap-1 rounded-lg px-2 ${hidden ? 'opacity-50' : ''}`}>
                        <span className="flex-1 truncate text-[11px]">{CLICKER_SECTION_LABELS[secId]}</span>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => onPatchLayout({clickerOrder: moveArrayItem(layout.clickerOrder, idx, idx - 1)})}
                          className="rounded p-1 hover:bg-white/10 disabled:opacity-25"
                          aria-label={`Move ${secId} up`}
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === layout.clickerOrder.length - 1}
                          onClick={() => onPatchLayout({clickerOrder: moveArrayItem(layout.clickerOrder, idx, idx + 1)})}
                          className="rounded p-1 hover:bg-white/10 disabled:opacity-25"
                          aria-label={`Move ${secId} down`}
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSectionHidden(key)}
                          className="rounded px-1.5 py-0.5 text-[10px] hover:bg-white/10"
                        >
                          {hidden ? 'Show' : 'Hide'}
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-1.5">
                  <span className="block text-[11px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
                    Keyspammer sections
                  </span>
                  {layout.keyOrder.map((secId, idx) => {
                    const key = `keys:${secId}`;
                    const hidden = layout.hiddenSections.includes(key);
                    return (
                      <div key={secId} className={`ex-field flex h-8 items-center gap-1 rounded-lg px-2 ${hidden ? 'opacity-50' : ''}`}>
                        <span className="flex-1 truncate text-[11px]">{KEY_SECTION_LABELS[secId]}</span>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => onPatchLayout({keyOrder: moveArrayItem(layout.keyOrder, idx, idx - 1)})}
                          className="rounded p-1 hover:bg-white/10 disabled:opacity-25"
                          aria-label={`Move ${secId} up`}
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === layout.keyOrder.length - 1}
                          onClick={() => onPatchLayout({keyOrder: moveArrayItem(layout.keyOrder, idx, idx + 1)})}
                          className="rounded p-1 hover:bg-white/10 disabled:opacity-25"
                          aria-label={`Move ${secId} down`}
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSectionHidden(key)}
                          className="rounded px-1.5 py-0.5 text-[10px] hover:bg-white/10"
                        >
                          {hidden ? 'Show' : 'Hide'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Hotkeys */}
              <div className="ex-divider-t grid grid-cols-2 gap-2 pt-3.5">
                <KeyCaptureControl
                  label="Start / Stop"
                  vkCode={config.hotkeyVk}
                  keyLabel={config.hotkeyLabel}
                  onChange={(vk, label) => onPatch({hotkeyVk: vk, hotkeyLabel: label})}
                />
                <KeyCaptureControl
                  label="Emergency stop"
                  vkCode={config.killVk}
                  keyLabel={config.killLabel}
                  onChange={(vk, label) => onPatch({killVk: vk, killLabel: label})}
                />
                <label className="space-y-1">
                  <span className="block text-[10.5px] font-medium" style={{color: 'var(--ex-muted)'}}>
                    Trigger mode
                  </span>
                  <select
                    value={config.triggerMode}
                    onChange={(e) => onPatch({triggerMode: e.target.value as TriggerMode})}
                    className="ex-field ex-select h-9 w-full rounded-lg px-2.5 text-[11px] outline-none"
                  >
                    <option value="toggle" className="ex-option-dark">Tap once on/off</option>
                    <option value="hold" className="ex-option-dark">Hold key down</option>
                  </select>
                </label>
                <KeyCaptureControl
                  label="Open Customize"
                  vkCode={layout.editHotkeyVk}
                  keyLabel={layout.editHotkeyLabel}
                  onChange={(vk, label) => onPatchLayout({editHotkeyVk: vk, editHotkeyLabel: label})}
                />
              </div>
            </div>
          )}

          {notice && (
            <p className="mt-3 text-[11px]" style={{color: 'var(--ex-accent)'}}>
              {notice}
            </p>
          )}
        </section>

        {/* Right: Click-to-Target Live Mini Preview */}
        <aside className="space-y-2 lg:sticky lg:top-3">
          <div className="flex items-center justify-between px-0.5 text-[10.5px]" style={{color: 'var(--ex-muted)'}}>
            <span>Live preview</span>
            <span>Click any part to color</span>
          </div>

          <div
            onClick={() => jumpToColorTarget('shellBorder')}
            role="presentation"
            className="ex-theme-shell relative cursor-pointer overflow-hidden p-3.5 transition-all"
            style={{
              backgroundColor: tokens.effectiveColors.shellBg,
              fontSize: `${Math.round(12 * layout.fontScale)}px`,
              fontWeight: Number(config.fontWeight || '400'),
              letterSpacing: `${cs.letterSpacingEm}em`,
            }}
          >
            {/* Preview top ambient glow */}
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-28"
              style={{
                opacity: cs.glowStrength,
                background: 'radial-gradient(ellipse 80% 100% at 50% 0%, var(--ex-glow-color) 0%, transparent 72%)',
              }}
              aria-hidden="true"
            />

            <div className="relative z-10 space-y-2.5">
              {/* Header preview */}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    jumpToColorTarget('titleText');
                  }}
                  title="Edit Title text color"
                  className="ex-title truncate text-left font-bold hover:underline"
                >
                  {layout.appTitle}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    jumpToColorTarget('ghostBtnBg');
                  }}
                  title="Edit Secondary button color"
                  className="ex-btn-ghost h-6 rounded-md px-2 text-[10px] font-medium whitespace-nowrap"
                >
                  Pin
                </button>
              </div>

              {/* Tabs preview */}
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  jumpToColorTarget('trackBg');
                }}
                className="ex-seg-track grid grid-cols-2 gap-0.5 rounded-lg p-0.5 text-[10px] font-medium"
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    jumpToColorTarget('activeTabBg');
                  }}
                  title="Edit Active tab fill & text"
                  className="ex-seg-active h-6 truncate rounded-md px-1"
                >
                  {layout.tabLabels.clicker}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    jumpToColorTarget('mutedText');
                  }}
                  title="Edit Labels & hints color"
                  className="ex-muted-btn h-6 truncate rounded-md px-1"
                >
                  {layout.tabLabels.keys}
                </button>
              </div>

              {/* Block & Input preview */}
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  jumpToColorTarget('blockBg');
                }}
                className="ex-block space-y-2 p-2.5"
              >
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        jumpToColorTarget('mutedText');
                      }}
                      className="mb-0.5 block text-[9.5px] font-medium hover:underline"
                      style={{color: 'var(--ex-muted)'}}
                    >
                      Interval
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        jumpToColorTarget('inputBg');
                      }}
                      className="ex-field flex h-7 w-full items-center justify-end rounded-md px-2 font-mono text-[10.5px] tabular-nums"
                      style={{color: 'var(--ex-mono-text)'}}
                    >
                      {config.ms}ms
                    </button>
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        jumpToColorTarget('mutedText');
                      }}
                      className="mb-0.5 block text-[9.5px] font-medium hover:underline"
                      style={{color: 'var(--ex-muted)'}}
                    >
                      Button
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        jumpToColorTarget('bodyText');
                      }}
                      className="ex-field flex h-7 w-full items-center rounded-md px-2 text-[10.5px] capitalize"
                      style={{color: 'var(--ex-text)'}}
                    >
                      {config.mouseButton}
                    </button>
                  </div>
                </div>
              </div>

              {/* Divider + Action Button preview */}
              <div className="ex-divider-t flex items-center gap-1.5 pt-2.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    jumpToColorTarget('accentBtnBg');
                  }}
                  className="ex-accent-btn flex h-8 flex-1 items-center justify-center gap-1 rounded-lg text-[11px] font-semibold"
                >
                  <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                  Start
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    jumpToColorTarget('ghostBtnText');
                  }}
                  className="ex-btn-ghost flex h-8 w-9 items-center justify-center rounded-lg font-mono text-[9.5px] font-semibold"
                >
                  AHK
                </button>
              </div>

              {/* Counter preview */}
              <div className="flex items-center justify-between text-[10px]">
                <span style={{color: 'var(--ex-muted)'}}>Ready</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    jumpToColorTarget('monoText');
                  }}
                  className="font-mono tabular-nums hover:underline"
                  style={{color: 'var(--ex-mono-text)'}}
                >
                  1,240 · 100.0/s
                </button>
              </div>
            </div>
          </div>

          <p className="px-0.5 text-[10px]" style={{color: 'var(--ex-muted)'}}>
            All changes save automatically to <span style={{color: 'var(--ex-text)'}}>{profileName}</span>.
          </p>
        </aside>
      </div>
    </div>
  );
}
