import {Check, Copy, ImagePlus, RotateCcw, Shuffle} from 'lucide-react';
import {ChangeEvent, useRef, useState} from 'react';
import {
  AnimatedEffectMode,
  BgGradientMode,
  BgPatternMode,
  BrandStyle,
  COLOR_PALETTES,
  CustomStyleConfig,
  DEFAULT_CUSTOM_STYLE,
  DisplayTransform,
  ExtendedFontWeight,
  FONT_OPTIONS,
  GlowStyle,
  MotionSpeed,
  NavStyle,
  PressDepth,
  QualityMode,
  ScrollbarStyle,
  SidebarPosition,
  SpammerConfig,
  StickerPosition,
  SurfaceShading,
  TextEffectMode,
  UiLayoutConfig,
} from '../types/spammer';
import {resolveThemeTokens} from '../utils/colorMath';
import {
  deleteMediaAsset,
  formatBytesCompact,
  sanitizeHttpUrl,
  saveUploadedMedia,
  useMediaAssetUrl,
} from '../utils/mediaStore';
import {PerfBudget} from '../utils/usePerfBudget';

const GRADIENT_MODES: {id: BgGradientMode; label: string}[] = [
  {id: 'none', label: 'Solid'},
  {id: 'linear', label: 'Linear'},
  {id: 'radial', label: 'Radial'},
  {id: 'aurora', label: 'Aurora'},
  {id: 'split', label: 'Split'},
];

const PATTERN_MODES: {id: BgPatternMode; label: string}[] = [
  {id: 'none', label: 'None'},
  {id: 'dots', label: 'Dots'},
  {id: 'radial-dots', label: 'Halftone'},
  {id: 'grid', label: 'Grid'},
  {id: 'graph', label: 'Graph'},
  {id: 'stripes', label: 'Stripes'},
  {id: 'scanlines', label: 'Scanlines'},
  {id: 'crosshatch', label: 'Hatch'},
  {id: 'hex', label: 'Hex'},
];

const GLOW_STYLES: {id: GlowStyle; label: string}[] = [
  {id: 'top', label: 'Top wash'},
  {id: 'corners', label: 'Corners'},
  {id: 'bottom', label: 'Bottom'},
  {id: 'halo', label: 'Center'},
];

const MOTION_SPEEDS: {id: MotionSpeed; label: string}[] = [
  {id: 'instant', label: 'Instant'},
  {id: 'snappy', label: 'Snappy'},
  {id: 'smooth', label: 'Smooth'},
  {id: 'relaxed', label: 'Relaxed'},
];

const PRESS_DEPTHS: {id: PressDepth; label: string}[] = [
  {id: 'flat', label: 'Flat'},
  {id: 'subtle', label: 'Subtle'},
  {id: 'tactile', label: 'Tactile'},
  {id: 'spring', label: 'Spring'},
];

const SCROLLBAR_STYLES: {id: ScrollbarStyle; label: string}[] = [
  {id: 'thin', label: 'Thin'},
  {id: 'hidden', label: 'Hidden'},
  {id: 'accent', label: 'Accent'},
  {id: 'wide', label: 'Wide'},
];

const SIDEBAR_POSITIONS: {id: SidebarPosition; label: string}[] = [
  {id: 'left', label: 'Left rail'},
  {id: 'right', label: 'Right rail'},
  {id: 'top', label: 'Top bar'},
];

const NAV_STYLES: {id: NavStyle; label: string}[] = [
  {id: 'tint', label: 'Soft fill'},
  {id: 'outline', label: 'Outline'},
  {id: 'solid', label: 'Solid'},
  {id: 'underline', label: 'Underline'},
  {id: 'text', label: 'Text only'},
];

const BRAND_STYLES: {id: BrandStyle; label: string}[] = [
  {id: 'plain', label: 'Plain'},
  {id: 'upper', label: 'Uppercase'},
  {id: 'bracket', label: '[Bracket]'},
  {id: 'accent', label: 'Split tint'},
];

const WEIGHTS: ExtendedFontWeight[] = ['400', '500', '600', '700'];
const TRANSFORMS: {id: DisplayTransform; label: string}[] = [
  {id: 'none', label: 'Normal'},
  {id: 'uppercase', label: 'UPPER'},
  {id: 'lowercase', label: 'lower'},
  {id: 'capitalize', label: 'Title'},
];

function SliderRow({
  label,
  valueLabel,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  valueLabel: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (n: number) => void;
}) {
  return (
    <label className="block space-y-1.5">
      <div className="flex items-center justify-between text-[11px]">
        <span style={{color: 'var(--ex-muted)'}}>{label}</span>
        <span className="font-mono tabular-nums" style={{color: 'var(--ex-mono-text)'}}>
          {valueLabel}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="studio-range w-full"
      />
    </label>
  );
}

const ANIMATED_EFFECTS: {id: AnimatedEffectMode; label: string; group: 'off' | 'css' | 'canvas'}[] = [
  {id: 'none', label: 'Off', group: 'off'},
  {id: 'aurora-drift', label: 'Aurora drift', group: 'css'},
  {id: 'gradient-shift', label: 'Color shift', group: 'css'},
  {id: 'scanline-drift', label: 'Scanlines', group: 'css'},
  {id: 'snow', label: 'Snow', group: 'canvas'},
  {id: 'embers', label: 'Embers', group: 'canvas'},
  {id: 'dust', label: 'Dust', group: 'canvas'},
  {id: 'rain', label: 'Rain', group: 'canvas'},
  {id: 'starfield', label: 'Starfield', group: 'canvas'},
];

const QUALITY_MODES: {id: QualityMode; label: string; hint: string}[] = [
  {id: 'auto', label: 'Auto', hint: 'Adapts to device & slows down if frames lag.'},
  {id: 'potato', label: 'Potato', hint: '15 FPS cap, freezes GIFs, disables live blur.'},
  {id: 'balanced', label: 'Balanced', hint: '24 FPS cap, lean particle pool.'},
  {id: 'smooth', label: 'Smooth', hint: 'Up to 45 FPS cap, fullest density.'},
];

const STICKER_POSITIONS: {id: StickerPosition; label: string}[] = [
  {id: 'top-left', label: 'Top left'},
  {id: 'top-right', label: 'Top right'},
  {id: 'center', label: 'Center'},
  {id: 'bottom-left', label: 'Bottom left'},
  {id: 'bottom-right', label: 'Bottom right'},
];

interface EffectsPageProps {
  cs: CustomStyleConfig;
  budget: PerfBudget;
  onPatchCustomStyle: (patch: Partial<CustomStyleConfig>) => void;
  onNotice: (msg: string) => void;
}

export function EffectsStudioPage({cs, budget, onPatchCustomStyle, onNotice}: EffectsPageProps) {
  const stickerFileRef = useRef<HTMLInputElement>(null);
  const [stickerUrlDraft, setStickerUrlDraft] = useState(cs.stickerUrl || '');
  const [stickerErr, setStickerErr] = useState('');
  const stickerInfo = useMediaAssetUrl(cs.stickerAssetId, cs.stickerUrl, '', budget.freezeGifs);

  const handleStickerUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setStickerErr('');
    try {
      const saved = await saveUploadedMedia('sticker', file, (msg) => onNotice(msg));
      if (cs.stickerAssetId) {
        void deleteMediaAsset(cs.stickerAssetId);
      }
      onPatchCustomStyle({stickerAssetId: saved.id, stickerUrl: ''});
      setStickerUrlDraft('');
      onNotice(
        saved.compressed
          ? `Compressed GIF sticker ${formatBytesCompact(saved.originalSize)} → ${formatBytesCompact(saved.size)}.`
          : saved.isGif
            ? `Added animated GIF sticker (${formatBytesCompact(saved.size)}).`
            : `Added sticker (${formatBytesCompact(saved.size)}).`
      );
    } catch (err) {
      setStickerErr(err instanceof Error ? err.message : 'Could not open that image or GIF.');
    }
  };

  const applyStickerUrl = () => {
    const clean = sanitizeHttpUrl(stickerUrlDraft);
    if (!clean) {
      setStickerErr('Enter a direct http:// or https:// GIF/image link.');
      return;
    }
    setStickerErr('');
    if (cs.stickerAssetId) {
      void deleteMediaAsset(cs.stickerAssetId);
    }
    onPatchCustomStyle({stickerUrl: clean, stickerAssetId: ''});
    onNotice('Sticker link applied.');
  };

  const removeSticker = () => {
    if (cs.stickerAssetId) void deleteMediaAsset(cs.stickerAssetId);
    onPatchCustomStyle({stickerAssetId: '', stickerUrl: ''});
    setStickerUrlDraft('');
    setStickerErr('');
    onNotice('Removed sticker.');
  };

  const randomizeEffects = () => {
    const grads: BgGradientMode[] = ['none', 'linear', 'radial', 'aurora', 'split'];
    const pats: BgPatternMode[] = ['none', 'dots', 'radial-dots', 'grid', 'graph', 'stripes', 'scanlines', 'crosshatch', 'hex'];
    const glows: GlowStyle[] = ['top', 'corners', 'bottom', 'halo'];
    const fxList: AnimatedEffectMode[] = ['none', 'aurora-drift', 'gradient-shift', 'scanline-drift', 'snow', 'embers', 'dust', 'rain', 'starfield'];
    const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
    const randHex = () =>
      '#' +
      Math.floor(Math.random() * 0x555555 + 0x111111)
        .toString(16)
        .padStart(6, '0');
    onPatchCustomStyle({
      bgGradientMode: pick(grads),
      bgSecondaryColor: randHex(),
      bgGradientAngle: Math.floor(Math.random() * 36) * 10,
      bgPattern: pick(pats),
      bgPatternOpacity: Number((0.06 + Math.random() * 0.24).toFixed(2)),
      bgPatternSize: 12 + Math.floor(Math.random() * 36),
      glowStyle: pick(glows),
      glowStrength: Number((Math.random() * 0.55).toFixed(2)),
      glowPulse: Math.random() > 0.5,
      vignetteStrength: Number((Math.random() * 0.45).toFixed(2)),
      animatedEffect: pick(fxList),
      effectIntensity: Number((0.35 + Math.random() * 0.5).toFixed(2)),
      effectSpeed: Number((0.6 + Math.random() * 0.9).toFixed(2)),
    });
    onNotice('Randomized surface & animated effects.');
  };

  const activeQuality = QUALITY_MODES.find((q) => q.id === (cs.qualityMode || 'auto')) || QUALITY_MODES[0];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[13px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
            Atmosphere, Patterns &amp; Motion
          </h2>
          <p className="text-[11px]" style={{color: 'var(--ex-muted)'}}>
            Layer gradients, geometric grids, glow, vignette, color grading, and interaction physics.
          </p>
        </div>
        <button
          type="button"
          onClick={randomizeEffects}
          className="ex-btn-ghost flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-medium whitespace-nowrap"
        >
          <Shuffle className="h-3 w-3" style={{color: 'var(--ex-accent)'}} aria-hidden="true" />
          Shuffle effects
        </button>
      </div>

      {/* Live Animated Effects (Zero-JS CSS drifts + ultra-lean flat canvas particles) */}
      <div data-studio-section="animated-fx" className="ex-divider-t space-y-3 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11.5px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
            Live animated effect
          </div>
          <label className="flex cursor-pointer items-center gap-1.5 text-[11px]" style={{color: 'var(--ex-muted)'}}>
            <input
              type="checkbox"
              checked={Boolean(cs.glowPulse)}
              onChange={(e) => onPatchCustomStyle({glowPulse: e.target.checked})}
              className="ex-check"
            />
            <span>Pulse glow</span>
          </label>
        </div>

        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
          {ANIMATED_EFFECTS.map((fx) => {
            const active = (cs.animatedEffect || 'none') === fx.id;
            return (
              <button
                key={fx.id}
                type="button"
                onClick={() => onPatchCustomStyle({animatedEffect: fx.id})}
                className={`h-8 rounded-lg px-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border border-[var(--ex-accent)] bg-[color-mix(in_srgb,var(--ex-accent)_16%,transparent)]'
                    : 'ex-btn-ghost'
                }`}
                style={active ? {color: 'var(--ex-title-text)'} : undefined}
              >
                {fx.label}
              </button>
            );
          })}
        </div>

        {(cs.animatedEffect || 'none') !== 'none' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SliderRow
              label="Effect intensity"
              valueLabel={`${Math.round((cs.effectIntensity ?? 0.6) * 100)}%`}
              value={cs.effectIntensity ?? 0.6}
              min={0.1}
              max={1}
              step={0.05}
              onChange={(v) => onPatchCustomStyle({effectIntensity: v})}
            />
            <SliderRow
              label="Effect speed"
              valueLabel={`${(cs.effectSpeed ?? 1).toFixed(2)}×`}
              value={cs.effectSpeed ?? 1}
              min={0.25}
              max={2}
              step={0.05}
              onChange={(v) => onPatchCustomStyle({effectSpeed: v})}
            />
          </div>
        )}
      </div>

      {/* GIF / Image Sticker Overlay */}
      <div data-studio-section="sticker" className="ex-divider-t space-y-3 pt-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11.5px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
              GIF sticker overlay
            </div>
            <p className="text-[10.5px]" style={{color: 'var(--ex-muted)'}}>
              Add a lightweight animated GIF or image in any corner or centered behind controls.
            </p>
          </div>
          {(cs.stickerAssetId || cs.stickerUrl) && (
            <button
              type="button"
              onClick={removeSticker}
              className="flex shrink-0 items-center gap-1 text-[10.5px] hover:underline whitespace-nowrap"
              style={{color: 'var(--ex-muted)'}}
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Remove
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={stickerFileRef}
            type="file"
            accept="image/gif,image/png,image/jpeg,image/webp"
            onChange={handleStickerUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => stickerFileRef.current?.click()}
            className="ex-btn-ghost flex h-8 items-center gap-1.5 rounded-lg px-3 text-[11px] font-medium whitespace-nowrap"
          >
            <ImagePlus className="h-3.5 w-3.5" style={{color: 'var(--ex-accent)'}} aria-hidden="true" />
            {cs.stickerAssetId ? 'Replace GIF / image' : 'Upload GIF / image'}
          </button>
          <div className="ex-field flex h-8 min-w-[180px] flex-1 items-center gap-1.5 rounded-lg px-2">
            <input
              type="url"
              value={stickerUrlDraft}
              onChange={(e) => {
                setStickerUrlDraft(e.target.value);
                setStickerErr('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') applyStickerUrl();
              }}
              placeholder="Paste direct GIF URL..."
              aria-label="GIF sticker URL"
              className="min-w-0 flex-1 bg-transparent text-[11px] outline-none placeholder:opacity-55"
            />
            <button
              type="button"
              onClick={applyStickerUrl}
              className="ex-btn-ghost h-6 rounded px-2 text-[10.5px] font-medium whitespace-nowrap"
            >
              Apply
            </button>
          </div>
        </div>

        {stickerErr && <p className="text-[10.5px] text-rose-400">{stickerErr}</p>}

        {stickerInfo.src && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]" style={{color: 'var(--ex-muted)'}}>
              <span>
                {stickerInfo.sourceKind === 'upload'
                  ? `Saved locally${stickerInfo.sizeBytes ? ` · ${formatBytesCompact(stickerInfo.sizeBytes)}` : ''}${stickerInfo.isGif ? ' · animated GIF' : ''}`
                  : 'Loaded from direct link'}
              </span>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={Boolean(cs.stickerFlipX)}
                  onChange={(e) => onPatchCustomStyle({stickerFlipX: e.target.checked})}
                  className="ex-check"
                />
                <span>Flip horizontally</span>
              </label>
            </div>

            <div className="ex-seg-track grid grid-cols-5 gap-0.5 rounded-lg p-0.5 text-[10.5px]">
              {STICKER_POSITIONS.map((pos) => (
                <button
                  key={pos.id}
                  type="button"
                  onClick={() => onPatchCustomStyle({stickerPosition: pos.id})}
                  className={`h-7 rounded-md font-medium whitespace-nowrap ${
                    (cs.stickerPosition || 'bottom-right') === pos.id ? 'ex-seg-active' : 'ex-muted-btn'
                  }`}
                >
                  {pos.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <SliderRow
                label="Sticker size"
                valueLabel={`${cs.stickerSizePx ?? 112}px`}
                value={cs.stickerSizePx ?? 112}
                min={48}
                max={240}
                step={4}
                onChange={(v) => onPatchCustomStyle({stickerSizePx: v})}
              />
              <SliderRow
                label="Sticker opacity"
                valueLabel={`${Math.round((cs.stickerOpacity ?? 0.85) * 100)}%`}
                value={cs.stickerOpacity ?? 0.85}
                min={0.1}
                max={1}
                step={0.05}
                onChange={(v) => onPatchCustomStyle({stickerOpacity: v})}
              />
            </div>
          </div>
        )}
      </div>

      {/* Performance & Battery Optimization */}
      <div data-studio-section="perf" className="ex-divider-t space-y-3 pt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="text-[11.5px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
            Performance &amp; battery
          </div>
          <span className="font-mono text-[10.5px] tabular-nums" style={{color: 'var(--ex-mono-text)'}}>
            {budget.tierLabel} · {budget.fpsCap} FPS cap · {budget.maxParticles} max
          </span>
        </div>

        <div className="ex-seg-track grid grid-cols-4 gap-0.5 rounded-lg p-0.5 text-[11px]">
          {QUALITY_MODES.map((q) => (
            <button
              key={q.id}
              type="button"
              onClick={() => onPatchCustomStyle({qualityMode: q.id})}
              className={`h-7 rounded-md font-medium transition-colors whitespace-nowrap ${
                (cs.qualityMode || 'auto') === q.id ? 'ex-seg-active' : 'ex-muted-btn'
              }`}
            >
              {q.label}
            </button>
          ))}
        </div>

        <p className="text-[10.5px]" style={{color: 'var(--ex-muted)'}}>
          {activeQuality.hint}
          {budget.reducedMotion ? ' System reduced-motion is on, so animations stay paused.' : ''}
        </p>

        <div className="flex flex-wrap gap-x-5 gap-y-2 text-[11px]" style={{color: 'var(--ex-text)'}}>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={cs.pauseWhenUnfocused !== false}
              onChange={(e) => onPatchCustomStyle({pauseWhenUnfocused: e.target.checked})}
              className="ex-check"
            />
            <span>Pause when hidden or unfocused</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={Boolean(cs.freezeGifs)}
              onChange={(e) => onPatchCustomStyle({freezeGifs: e.target.checked})}
              className="ex-check"
            />
            <span>Still-frame saver (freeze uploaded GIFs)</span>
          </label>
        </div>
      </div>

      {/* Gradient Backdrop */}
      <div data-studio-section="gradient" className="ex-divider-t space-y-3 pt-4">
        <div className="text-[11.5px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
          Background gradient
        </div>
        <div className="ex-seg-track grid grid-cols-5 gap-0.5 rounded-lg p-0.5 text-[11px]">
          {GRADIENT_MODES.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => onPatchCustomStyle({bgGradientMode: g.id})}
              className={`h-7 rounded-md font-medium transition-colors whitespace-nowrap ${
                (cs.bgGradientMode || 'none') === g.id ? 'ex-seg-active' : 'ex-muted-btn'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>

        {(cs.bgGradientMode || 'none') !== 'none' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1.5">
              <span className="block text-[11px]" style={{color: 'var(--ex-muted)'}}>
                Secondary stop color
              </span>
              <div className="ex-field flex h-9 items-center gap-2 rounded-lg px-2.5">
                <input
                  type="color"
                  value={cs.bgSecondaryColor || '#1f2937'}
                  onChange={(e) => onPatchCustomStyle({bgSecondaryColor: e.target.value})}
                  className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span className="font-mono text-[11.5px]" style={{color: 'var(--ex-mono-text)'}}>
                  {cs.bgSecondaryColor || '#1f2937'}
                </span>
              </div>
            </label>
            <SliderRow
              label="Gradient angle"
              valueLabel={`${cs.bgGradientAngle ?? 135}°`}
              value={cs.bgGradientAngle ?? 135}
              min={0}
              max={360}
              onChange={(v) => onPatchCustomStyle({bgGradientAngle: v})}
            />
          </div>
        )}
      </div>

      {/* Surface Pattern */}
      <div data-studio-section="pattern" className="ex-divider-t space-y-3 pt-4">
        <div className="text-[11.5px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
          Surface pattern overlay
        </div>
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
          {PATTERN_MODES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onPatchCustomStyle({bgPattern: p.id})}
              className={`h-8 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                (cs.bgPattern || 'none') === p.id
                  ? 'border border-[var(--ex-accent)] bg-[color-mix(in_srgb,var(--ex-accent)_16%,transparent)]'
                  : 'ex-btn-ghost'
              }`}
              style={(cs.bgPattern || 'none') === p.id ? {color: 'var(--ex-title-text)'} : undefined}
            >
              {p.label}
            </button>
          ))}
        </div>
        {(cs.bgPattern || 'none') !== 'none' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SliderRow
              label="Pattern opacity"
              valueLabel={`${Math.round((cs.bgPatternOpacity ?? 0.14) * 100)}%`}
              value={cs.bgPatternOpacity ?? 0.14}
              min={0.02}
              max={0.65}
              step={0.01}
              onChange={(v) => onPatchCustomStyle({bgPatternOpacity: v})}
            />
            <SliderRow
              label="Pattern scale"
              valueLabel={`${cs.bgPatternSize ?? 22}px`}
              value={cs.bgPatternSize ?? 22}
              min={8}
              max={64}
              onChange={(v) => onPatchCustomStyle({bgPatternSize: v})}
            />
          </div>
        )}
      </div>

      {/* Glow & Vignette */}
      <div data-studio-section="glow" className="ex-divider-t space-y-3 pt-4">
        <div className="text-[11.5px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
          Ambient glow &amp; vignette
        </div>
        <div className="ex-seg-track grid grid-cols-4 gap-0.5 rounded-lg p-0.5 text-[11px]">
          {GLOW_STYLES.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => onPatchCustomStyle({glowStyle: g.id})}
              className={`h-7 rounded-md font-medium transition-colors whitespace-nowrap ${
                (cs.glowStyle || 'top') === g.id ? 'ex-seg-active' : 'ex-muted-btn'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SliderRow
            label="Glow strength"
            valueLabel={`${Math.round(cs.glowStrength * 100)}%`}
            value={cs.glowStrength}
            min={0}
            max={1}
            step={0.02}
            onChange={(v) => onPatchCustomStyle({glowStrength: v})}
          />
          <SliderRow
            label="Edge vignette"
            valueLabel={`${Math.round((cs.vignetteStrength ?? 0) * 100)}%`}
            value={cs.vignetteStrength ?? 0}
            min={0}
            max={0.85}
            step={0.02}
            onChange={(v) => onPatchCustomStyle({vignetteStrength: v})}
          />
        </div>
      </div>

      {/* Color Grading */}
      <div data-studio-section="grading" className="ex-divider-t space-y-3 pt-4">
        <div className="flex items-center justify-between">
          <div className="text-[11.5px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
            Whole-app color grading
          </div>
          <button
            type="button"
            onClick={() =>
              onPatchCustomStyle({
                shellSaturation: 1,
                shellContrast: 1,
                shellBrightness: 1,
                shellHueRotate: 0,
              })
            }
            className="flex items-center gap-1 text-[10.5px] hover:underline"
            style={{color: 'var(--ex-muted)'}}
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Reset grading
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SliderRow
            label="Saturation"
            valueLabel={`${Math.round((cs.shellSaturation ?? 1) * 100)}%`}
            value={cs.shellSaturation ?? 1}
            min={0.3}
            max={2}
            step={0.05}
            onChange={(v) => onPatchCustomStyle({shellSaturation: v})}
          />
          <SliderRow
            label="Contrast"
            valueLabel={`${Math.round((cs.shellContrast ?? 1) * 100)}%`}
            value={cs.shellContrast ?? 1}
            min={0.7}
            max={1.4}
            step={0.02}
            onChange={(v) => onPatchCustomStyle({shellContrast: v})}
          />
          <SliderRow
            label="Brightness"
            valueLabel={`${Math.round((cs.shellBrightness ?? 1) * 100)}%`}
            value={cs.shellBrightness ?? 1}
            min={0.7}
            max={1.3}
            step={0.02}
            onChange={(v) => onPatchCustomStyle({shellBrightness: v})}
          />
          <SliderRow
            label="Hue shift"
            valueLabel={`${cs.shellHueRotate ?? 0}°`}
            value={cs.shellHueRotate ?? 0}
            min={0}
            max={360}
            step={2}
            onChange={(v) => onPatchCustomStyle({shellHueRotate: v})}
          />
        </div>
      </div>

      {/* Motion, Press Depth & Scrollbars */}
      <div data-studio-section="motion" className="ex-divider-t grid grid-cols-1 gap-4 pt-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <span className="block text-[11px] font-medium" style={{color: 'var(--ex-muted)'}}>
            Motion speed
          </span>
          <div className="grid grid-cols-2 gap-1">
            {MOTION_SPEEDS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onPatchCustomStyle({motionSpeed: m.id})}
                className={`h-7 rounded-lg text-[10.5px] font-medium whitespace-nowrap ${
                  (cs.motionSpeed || 'smooth') === m.id ? 'ex-seg-active' : 'ex-btn-ghost'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-[11px] font-medium" style={{color: 'var(--ex-muted)'}}>
            Button press feel
          </span>
          <div className="grid grid-cols-2 gap-1">
            {PRESS_DEPTHS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onPatchCustomStyle({pressDepth: p.id})}
                className={`h-7 rounded-lg text-[10.5px] font-medium whitespace-nowrap ${
                  (cs.pressDepth || 'subtle') === p.id ? 'ex-seg-active' : 'ex-btn-ghost'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-[11px] font-medium" style={{color: 'var(--ex-muted)'}}>
            Scrollbar style
          </span>
          <div className="grid grid-cols-2 gap-1">
            {SCROLLBAR_STYLES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onPatchCustomStyle({scrollbarStyle: s.id})}
                className={`h-7 rounded-lg text-[10.5px] font-medium whitespace-nowrap ${
                  (cs.scrollbarStyle || 'thin') === s.id ? 'ex-seg-active' : 'ex-btn-ghost'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

interface ExtraBlockControlsProps {
  cs: CustomStyleConfig;
  onPatchCustomStyle: (patch: Partial<CustomStyleConfig>) => void;
}

const SHADING_MODES: {id: SurfaceShading; label: string}[] = [
  {id: 'matte', label: 'Matte'},
  {id: 'top-lit', label: 'Top-lit'},
  {id: 'recessed', label: 'Recessed'},
  {id: 'rim', label: 'Rim glow'},
  {id: 'gloss', label: 'Gloss'},
  {id: 'duotone', label: 'Duotone'},
];

const TEXT_EFFECTS: {id: TextEffectMode; label: string}[] = [
  {id: 'none', label: 'Static'},
  {id: 'rainbow', label: 'Rainbow'},
  {id: 'glitch', label: 'Glitch'},
  {id: 'fade', label: 'Fade'},
  {id: 'shimmer', label: 'Shimmer'},
  {id: 'neon', label: 'Neon'},
];

export function ExtraBlockGeometryControls({cs, onPatchCustomStyle}: ExtraBlockControlsProps) {
  return (
    <div data-studio-section="shading" className="ex-divider-t space-y-4 pt-4">
      <div className="space-y-2">
        <div className="text-[11.5px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
          Surface shading
        </div>
        <div className="ex-seg-track grid grid-cols-3 gap-0.5 rounded-lg p-0.5 text-[10.5px] sm:grid-cols-6">
          {SHADING_MODES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onPatchCustomStyle({surfaceShading: s.id})}
              className={`h-7 rounded-md font-medium whitespace-nowrap ${
                (cs.surfaceShading || 'matte') === s.id ? 'ex-seg-active' : 'ex-muted-btn'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="text-[11.5px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
        Fine geometry overrides
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SliderRow
          label="Shadow opacity"
          valueLabel={`${Math.round((cs.shadowOpacity ?? 0.72) * 100)}%`}
          value={cs.shadowOpacity ?? 0.72}
          min={0}
          max={1}
          step={0.02}
          onChange={(v) => onPatchCustomStyle({shadowOpacity: v})}
        />
        <SliderRow
          label="Button radius"
          valueLabel={cs.buttonRadiusPx === null || cs.buttonRadiusPx === undefined ? 'Auto' : cs.buttonRadiusPx >= 999 ? 'Pill' : `${cs.buttonRadiusPx}px`}
          value={cs.buttonRadiusPx === null || cs.buttonRadiusPx === undefined ? cs.innerRadiusPx : Math.min(32, cs.buttonRadiusPx)}
          min={0}
          max={32}
          onChange={(v) => onPatchCustomStyle({buttonRadiusPx: v >= 32 ? 9999 : v})}
        />
        <SliderRow
          label="Input radius"
          valueLabel={cs.inputRadiusPx === null || cs.inputRadiusPx === undefined ? 'Auto' : `${cs.inputRadiusPx}px`}
          value={cs.inputRadiusPx === null || cs.inputRadiusPx === undefined ? cs.innerRadiusPx : cs.inputRadiusPx}
          min={0}
          max={24}
          onChange={(v) => onPatchCustomStyle({inputRadiusPx: v})}
        />
        <SliderRow
          label="Outer shell padding"
          valueLabel={cs.paddingPx === null || cs.paddingPx === undefined ? 'Auto' : `${cs.paddingPx}px`}
          value={cs.paddingPx === null || cs.paddingPx === undefined ? 16 : cs.paddingPx}
          min={8}
          max={36}
          onChange={(v) => onPatchCustomStyle({paddingPx: v})}
        />
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => onPatchCustomStyle({buttonRadiusPx: null, inputRadiusPx: null, paddingPx: null})}
          className="ex-btn-ghost h-7 rounded-lg px-2.5 text-[10.5px]"
        >
          Reset overrides to Auto
        </button>
      </div>
    </div>
  );
}

export function ExtraTextControls({cs, onPatchCustomStyle}: ExtraBlockControlsProps) {
  return (
    <div data-studio-section="text-fx" className="ex-divider-t space-y-4 pt-4">
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <div className="text-[11.5px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
            Animated title effect
          </div>
          <span className="text-[10px]" style={{color: 'var(--ex-muted)'}}>
            Pauses automatically in Potato / unfocused mode
          </span>
        </div>
        <div className="ex-seg-track grid grid-cols-3 gap-0.5 rounded-lg p-0.5 text-[10.5px] sm:grid-cols-6">
          {TEXT_EFFECTS.map((fx) => (
            <button
              key={fx.id}
              type="button"
              onClick={() => onPatchCustomStyle({textEffect: fx.id})}
              className={`h-7 rounded-md font-medium whitespace-nowrap ${
                (cs.textEffect || 'none') === fx.id ? 'ex-seg-active' : 'ex-muted-btn'
              }`}
            >
              {fx.label}
            </button>
          ))}
        </div>
      </div>

      <div className="text-[11.5px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
        Display &amp; fine typography
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="block text-[11px]" style={{color: 'var(--ex-muted)'}}>
            Heading display font
          </span>
          <select
            value={cs.displayFontId || 'bricolage'}
            onChange={(e) => onPatchCustomStyle({displayFontId: e.target.value})}
            className="ex-field ex-select h-9 w-full rounded-lg px-3 text-xs outline-none"
          >
            <option value="same" className="ex-option-dark">Same as body font</option>
            {FONT_OPTIONS.map((f) => (
              <option key={f.id} value={f.id} className="ex-option-dark">
                {f.label}
              </option>
            ))}
          </select>
        </label>

        <div className="space-y-1">
          <span className="block text-[11px]" style={{color: 'var(--ex-muted)'}}>
            Heading case
          </span>
          <div className="ex-seg-track grid grid-cols-4 gap-0.5 rounded-lg p-0.5 text-[10.5px]">
            {TRANSFORMS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onPatchCustomStyle({displayTransform: t.id})}
                className={`h-8 rounded-md font-medium whitespace-nowrap ${
                  (cs.displayTransform || 'none') === t.id ? 'ex-seg-active' : 'ex-muted-btn'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <span className="block text-[11px]" style={{color: 'var(--ex-muted)'}}>
            Heading weight
          </span>
          <div className="ex-seg-track grid grid-cols-4 gap-0.5 rounded-lg p-0.5 text-[11px]">
            {WEIGHTS.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => onPatchCustomStyle({headingWeight: w})}
                className={`h-7 rounded-md font-mono tabular-nums ${
                  (cs.headingWeight || '600') === w ? 'ex-seg-active' : 'ex-muted-btn'
                }`}
              >
                {w}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <span className="block text-[11px]" style={{color: 'var(--ex-muted)'}}>
            Button weight
          </span>
          <div className="ex-seg-track grid grid-cols-4 gap-0.5 rounded-lg p-0.5 text-[11px]">
            {WEIGHTS.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => onPatchCustomStyle({buttonWeight: w})}
                className={`h-7 rounded-md font-mono tabular-nums ${
                  (cs.buttonWeight || '600') === w ? 'ex-seg-active' : 'ex-muted-btn'
                }`}
              >
                {w}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SliderRow
          label="Line height"
          valueLabel={(cs.lineHeight ?? 1.45).toFixed(2)}
          value={cs.lineHeight ?? 1.45}
          min={1.15}
          max={1.95}
          step={0.05}
          onChange={(v) => onPatchCustomStyle({lineHeight: v})}
        />
        <label className="flex cursor-pointer items-center gap-2.5 pt-4 text-[12px]" style={{color: 'var(--ex-text)'}}>
          <input
            type="checkbox"
            checked={cs.tabularNumbers !== false}
            onChange={(e) => onPatchCustomStyle({tabularNumbers: e.target.checked})}
            className="ex-check"
          />
          Use aligned tabular numbers
        </label>
      </div>
    </div>
  );
}

export function ExtraLayoutChromeControls({cs, onPatchCustomStyle}: ExtraBlockControlsProps) {
  return (
    <div data-studio-section="layout-chrome" className="ex-divider-t space-y-3 pt-4">
      <div className="text-[11.5px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
        Sidebar &amp; navigation chrome
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <span className="block text-[11px]" style={{color: 'var(--ex-muted)'}}>
            Navigation position
          </span>
          <div className="ex-seg-track grid grid-cols-3 gap-0.5 rounded-lg p-0.5 text-[11px]">
            {SIDEBAR_POSITIONS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onPatchCustomStyle({sidebarPosition: p.id})}
                className={`h-7 rounded-md font-medium whitespace-nowrap ${
                  (cs.sidebarPosition || 'left') === p.id ? 'ex-seg-active' : 'ex-muted-btn'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {(cs.sidebarPosition || 'left') !== 'top' && (
          <SliderRow
            label="Sidebar width"
            valueLabel={`${cs.sidebarWidthPx ?? 232}px`}
            value={cs.sidebarWidthPx ?? 232}
            min={180}
            max={300}
            onChange={(v) => onPatchCustomStyle({sidebarWidthPx: v})}
          />
        )}
      </div>

      <div className="space-y-1.5">
        <span className="block text-[11px]" style={{color: 'var(--ex-muted)'}}>
          Active nav indicator
        </span>
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
          {NAV_STYLES.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => onPatchCustomStyle({navStyle: n.id})}
              className={`h-8 rounded-lg text-[11px] font-medium whitespace-nowrap ${
                (cs.navStyle || 'tint') === n.id
                  ? 'border border-[var(--ex-accent)] bg-[color-mix(in_srgb,var(--ex-accent)_16%,transparent)]'
                  : 'ex-btn-ghost'
              }`}
              style={(cs.navStyle || 'tint') === n.id ? {color: 'var(--ex-title-text)'} : undefined}
            >
              {n.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="block text-[11px]" style={{color: 'var(--ex-muted)'}}>
          Brand wordmark style
        </span>
        <div className="ex-seg-track grid grid-cols-4 gap-0.5 rounded-lg p-0.5 text-[11px]">
          {BRAND_STYLES.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => onPatchCustomStyle({brandStyle: b.id})}
              className={`h-7 rounded-md font-medium whitespace-nowrap ${
                (cs.brandStyle || 'plain') === b.id ? 'ex-seg-active' : 'ex-muted-btn'
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-2 pt-1 text-[12px]" style={{color: 'var(--ex-text)'}}>
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={cs.showNavIcons !== false}
            onChange={(e) => onPatchCustomStyle({showNavIcons: e.target.checked})}
            className="ex-check"
          />
          Show navigation icons
        </label>
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={cs.showHeaderSubtitles !== false}
            onChange={(e) => onPatchCustomStyle({showHeaderSubtitles: e.target.checked})}
            className="ex-check"
          />
          Show header subtitles
        </label>
      </div>
    </div>
  );
}

interface ExportPageProps {
  config: SpammerConfig;
  onPatch: (patch: Partial<SpammerConfig>) => void;
  onPatchLayout: (patch: Partial<UiLayoutConfig>) => void;
  onPatchCustomStyle: (patch: Partial<CustomStyleConfig>) => void;
  onNotice: (msg: string) => void;
}

export function ExportStudioPage({
  config,
  onPatch,
  onPatchLayout,
  onPatchCustomStyle,
  onNotice,
}: ExportPageProps) {
  const [importDraft, setImportDraft] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [importErr, setImportErr] = useState('');

  const buildThemePayload = () => ({
    bgMode: config.bgMode,
    bgColor: config.bgColor,
    bgFit: config.bgFit,
    bgPosition: config.bgPosition,
    bgBlurPx: config.bgBlurPx,
    scrimOpacity: config.scrimOpacity,
    fontId: config.fontId,
    fontWeight: config.fontWeight,
    uiLayout: config.uiLayout,
  });

  const buildCssVarsString = () => {
    const tokens = resolveThemeTokens(config);
    const lines = Object.entries(tokens.cssVars).map(([k, v]) => `  ${k}: ${v};`);
    return `:root {\n${lines.join('\n')}\n}`;
  };

  const copyText = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    onNotice(`Copied ${label}.`);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleApplyJson = () => {
    setImportErr('');
    try {
      const parsed = JSON.parse(importDraft);
      if (!parsed || typeof parsed !== 'object') {
        setImportErr('Expected a JSON theme object.');
        return;
      }
      const nextPatch: Partial<SpammerConfig> = {};
      if (typeof parsed.bgColor === 'string') nextPatch.bgColor = parsed.bgColor;
      if (typeof parsed.scrimOpacity === 'number') nextPatch.scrimOpacity = parsed.scrimOpacity;
      if (typeof parsed.fontId === 'string') nextPatch.fontId = parsed.fontId;
      if (parsed.fontWeight === '400' || parsed.fontWeight === '500' || parsed.fontWeight === '700') {
        nextPatch.fontWeight = parsed.fontWeight;
      }
      if (Object.keys(nextPatch).length > 0) onPatch(nextPatch);
      if (parsed.uiLayout && typeof parsed.uiLayout === 'object') {
        onPatchLayout({
          ...parsed.uiLayout,
          customStyle: {
            ...DEFAULT_CUSTOM_STYLE,
            ...config.uiLayout.customStyle,
            ...(parsed.uiLayout.customStyle || {}),
          },
        });
      }
      onNotice('Applied imported theme JSON.');
      setImportDraft('');
    } catch {
      setImportErr('Invalid JSON syntax. Paste the exact theme JSON exported earlier.');
    }
  };

  const randomizeFullVibe = () => {
    const pal = COLOR_PALETTES[Math.floor(Math.random() * COLOR_PALETTES.length)];
    const grads: BgGradientMode[] = ['none', 'linear', 'radial', 'aurora', 'split'];
    const pats: BgPatternMode[] = ['none', 'dots', 'radial-dots', 'grid', 'graph', 'stripes', 'scanlines', 'crosshatch', 'hex'];
    const navs: NavStyle[] = ['tint', 'outline', 'solid', 'underline', 'text'];
    const sides: SidebarPosition[] = ['left', 'right', 'top'];
    const shadows: CustomStyleConfig['shadowStyle'][] = ['none', 'soft', 'deep', 'hard', 'glow', 'inset'];
    const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
    onPatch({
      bgMode: 'color',
      bgColor: pal.bgColor,
      fontId: pal.fontId,
      scrimOpacity: pal.scrimOpacity,
    });
    onPatchLayout({
      surfaceColor: pal.surfaceColor,
      borderColor: pal.borderColor,
      textColor: pal.textColor,
      accentColor: pal.accentColor,
      radiusPx: pal.radiusPx,
      density: pal.density,
      boxStyle: pal.boxStyle,
    });
    onPatchCustomStyle({
      colors: {},
      colorAlpha: {},
      bgGradientMode: pick(grads),
      bgSecondaryColor: pal.surfaceColor,
      bgGradientAngle: Math.floor(Math.random() * 36) * 10,
      bgPattern: pick(pats),
      bgPatternOpacity: Number((0.06 + Math.random() * 0.2).toFixed(2)),
      glowStrength: Number((Math.random() * 0.5).toFixed(2)),
      shadowStyle: pick(shadows),
      navStyle: pick(navs),
      sidebarPosition: pick(sides),
      displayFontId: pick(FONT_OPTIONS).id,
    });
    onNotice(`Rolled full vibe from ${pal.label}.`);
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-[13px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
          Theme JSON, CSS Export &amp; Randomizer
        </h2>
        <p className="text-[11px]" style={{color: 'var(--ex-muted)'}}>
          Back up your exact look, share theme configs, inspect live CSS variables, or roll a wild new vibe.
        </p>
      </div>

      {/* Quick generators */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={randomizeFullVibe}
          className="ex-accent-btn flex h-9 items-center gap-1.5 rounded-lg px-4 text-[12px] font-semibold whitespace-nowrap"
        >
          <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />
          Full random vibe
        </button>

        <button
          type="button"
          onClick={() => void copyText('json', JSON.stringify(buildThemePayload(), null, 2), 'theme JSON')}
          className="ex-btn-ghost flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-[11.5px] font-medium whitespace-nowrap"
        >
          {copiedKey === 'json' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          {copiedKey === 'json' ? 'Copied JSON' : 'Copy theme JSON'}
        </button>

        <button
          type="button"
          onClick={() => void copyText('css', buildCssVarsString(), 'CSS variables')}
          className="ex-btn-ghost flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-[11.5px] font-medium whitespace-nowrap"
        >
          {copiedKey === 'css' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          {copiedKey === 'css' ? 'Copied CSS' : 'Copy CSS variables'}
        </button>
      </div>

      {/* Import JSON */}
      <div className="ex-divider-t space-y-2 pt-4">
        <div className="text-[11.5px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
          Import theme JSON
        </div>
        <textarea
          value={importDraft}
          onChange={(e) => {
            setImportDraft(e.target.value);
            if (importErr) setImportErr('');
          }}
          placeholder='{"bgColor":"#11141a","uiLayout":{...}}'
          spellCheck={false}
          className="ex-scroll ex-field h-28 w-full resize-none rounded-lg p-3 font-mono text-[11px] outline-none placeholder:text-zinc-500"
          style={{color: 'var(--ex-mono-text)'}}
        />
        {importErr && <p className="text-[11px] text-rose-400">{importErr}</p>}
        <button
          type="button"
          disabled={!importDraft.trim()}
          onClick={handleApplyJson}
          className="ex-btn-ghost h-8 rounded-lg px-3.5 text-[11.5px] font-medium disabled:opacity-40"
        >
          Apply JSON theme
        </button>
      </div>

      {/* Live CSS variables preview */}
      <div className="ex-divider-t space-y-2 pt-4">
        <div className="text-[11.5px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
          Live CSS custom properties
        </div>
        <pre className="ex-scroll ex-panel-surface max-h-48 overflow-auto p-3 font-mono text-[10.5px] leading-relaxed" style={{color: 'var(--ex-muted)'}}>
          {buildCssVarsString()}
        </pre>
      </div>
    </div>
  );
}
