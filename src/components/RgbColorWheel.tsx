import {AlertTriangle, Check, Copy, RotateCcw} from 'lucide-react';
import {PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef, useState} from 'react';
import {
  HsvColor,
  contrastRatio,
  hexToHsv,
  hexToRgb,
  hexToRgba,
  hsvToHex,
  normalizeHex,
  rgbToHex,
  rgbToHsv,
} from '../utils/colorMath';

interface RgbColorWheelProps {
  label: string;
  hint?: string;
  value: string;
  alpha?: number;
  supportsAlpha?: boolean;
  isOverridden?: boolean;
  contrastAgainst?: string;
  recentColors: string[];
  onChange: (hex: string) => void;
  onAlphaChange?: (alpha: number) => void;
  onCommitRecent?: (hex: string) => void;
  onReset?: () => void;
}

const WHEEL_SIZE = 196;
const RING_OUTER = 94;
const RING_INNER = 72;
const SQ_HALF = 46;

export function RgbColorWheel({
  label,
  hint,
  value,
  alpha = 1,
  supportsAlpha = false,
  isOverridden = false,
  contrastAgainst,
  recentColors,
  onChange,
  onAlphaChange,
  onCommitRecent,
  onReset,
}: RgbColorWheelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragModeRef = useRef<'ring' | 'square' | null>(null);

  const normHex = normalizeHex(value, '#f29bb2');
  const [hsv, setHsv] = useState<HsvColor>(() => hexToHsv(normHex));
  const [hexDraft, setHexDraft] = useState(normHex);
  const [copied, setCopied] = useState(false);

  // Sync external color target changes into local HSV while not dragging
  useEffect(() => {
    if (dragModeRef.current) return;
    setHexDraft(normHex);
    const currentFromHsv = hsvToHex(hsv.h, hsv.s, hsv.v);
    if (currentFromHsv.toLowerCase() !== normHex.toLowerCase()) {
      setHsv(hexToHsv(normHex));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [normHex]);

  const drawWheel = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== WHEEL_SIZE * dpr || canvas.height !== WHEEL_SIZE * dpr) {
      canvas.width = WHEEL_SIZE * dpr;
      canvas.height = WHEEL_SIZE * dpr;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, WHEEL_SIZE, WHEEL_SIZE);

    const cx = WHEEL_SIZE / 2;
    const cy = WHEEL_SIZE / 2;

    // 1. Hue ring (drawn smoothly around the circle)
    for (let deg = 0; deg < 360; deg += 1) {
      const a0 = ((deg - 0.8) * Math.PI) / 180;
      const a1 = ((deg + 1.2) * Math.PI) / 180;
      ctx.beginPath();
      ctx.arc(cx, cy, (RING_OUTER + RING_INNER) / 2, a0, a1);
      ctx.strokeStyle = `hsl(${deg}, 100%, 50%)`;
      ctx.lineWidth = RING_OUTER - RING_INNER;
      ctx.stroke();
    }

    // Subtle crisp ring outlines
    ctx.beginPath();
    ctx.arc(cx, cy, RING_OUTER, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, RING_INNER, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 2. Inner Saturation / Value square
    const sx = cx - SQ_HALF;
    const sy = cy - SQ_HALF;
    const sw = SQ_HALF * 2;
    const sh = SQ_HALF * 2;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(sx, sy, sw, sh, 8);
    ctx.clip();

    const pureHue = hsvToHex(hsv.h, 1, 1);
    const gWhite = ctx.createLinearGradient(sx, sy, sx + sw, sy);
    gWhite.addColorStop(0, '#ffffff');
    gWhite.addColorStop(1, pureHue);
    ctx.fillStyle = gWhite;
    ctx.fillRect(sx, sy, sw, sh);

    const gBlack = ctx.createLinearGradient(sx, sy, sx, sy + sh);
    gBlack.addColorStop(0, 'rgba(0,0,0,0)');
    gBlack.addColorStop(1, '#000000');
    ctx.fillStyle = gBlack;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.restore();

    ctx.beginPath();
    ctx.roundRect(sx, sy, sw, sh, 8);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 3. Hue ring thumb
    const hRad = (hsv.h * Math.PI) / 180;
    const hR = (RING_OUTER + RING_INNER) / 2;
    const hx = cx + Math.cos(hRad) * hR;
    const hy = cy + Math.sin(hRad) * hR;
    ctx.beginPath();
    ctx.arc(hx, hy, 8, 0, Math.PI * 2);
    ctx.fillStyle = pureHue;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // 4. SV square thumb
    const tx = sx + hsv.s * sw;
    const ty = sy + (1 - hsv.v) * sh;
    ctx.beginPath();
    ctx.arc(tx, ty, 7, 0, Math.PI * 2);
    ctx.fillStyle = hsvToHex(hsv.h, hsv.s, hsv.v);
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(tx, ty, 8.2, 0, Math.PI * 2);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.stroke();
  }, [hsv]);

  useEffect(() => {
    drawWheel();
  }, [drawWheel]);

  const applyHsv = (next: HsvColor) => {
    setHsv(next);
    const hex = hsvToHex(next.h, next.s, next.v);
    setHexDraft(hex);
    onChange(hex);
  };

  const getLocalPoint = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * WHEEL_SIZE,
      y: ((e.clientY - rect.top) / rect.height) * WHEEL_SIZE,
    };
  };

  const updateFromPoint = (x: number, y: number, mode: 'ring' | 'square') => {
    const cx = WHEEL_SIZE / 2;
    const cy = WHEEL_SIZE / 2;
    if (mode === 'ring') {
      const ang = (Math.atan2(y - cy, x - cx) * 180) / Math.PI;
      const h = (ang + 360) % 360;
      applyHsv({...hsv, h});
    } else {
      const sx = cx - SQ_HALF;
      const sy = cy - SQ_HALF;
      const s = Math.max(0, Math.min(1, (x - sx) / (SQ_HALF * 2)));
      const v = Math.max(0, Math.min(1, 1 - (y - sy) / (SQ_HALF * 2)));
      applyHsv({...hsv, s, v});
    }
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const {x, y} = getLocalPoint(e);
    const cx = WHEEL_SIZE / 2;
    const cy = WHEEL_SIZE / 2;
    const dist = Math.hypot(x - cx, y - cy);
    const inSq = Math.abs(x - cx) <= SQ_HALF + 6 && Math.abs(y - cy) <= SQ_HALF + 6;
    if (dist >= RING_INNER - 6 && dist <= RING_OUTER + 8) {
      dragModeRef.current = 'ring';
    } else if (inSq) {
      dragModeRef.current = 'square';
    } else {
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromPoint(x, y, dragModeRef.current);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!dragModeRef.current) return;
    const {x, y} = getLocalPoint(e);
    updateFromPoint(x, y, dragModeRef.current);
  };

  const handlePointerUp = () => {
    if (!dragModeRef.current) return;
    dragModeRef.current = null;
    onCommitRecent?.(hsvToHex(hsv.h, hsv.s, hsv.v));
  };

  const rgb = hexToRgb(normHex);

  const setChannel = (ch: 'r' | 'g' | 'b', val: number) => {
    const clamped = Math.max(0, Math.min(255, Math.round(val) || 0));
    const nextRgb = {...rgb, [ch]: clamped};
    const hex = rgbToHex(nextRgb.r, nextRgb.g, nextRgb.b);
    setHsv(rgbToHsv(nextRgb.r, nextRgb.g, nextRgb.b));
    setHexDraft(hex);
    onChange(hex);
  };

  const commitHexDraft = () => {
    const clean = hexDraft.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(clean)) {
      const hex = normalizeHex(clean, normHex);
      setHsv(hexToHsv(hex));
      setHexDraft(hex);
      onChange(hex);
      onCommitRecent?.(hex);
    } else {
      setHexDraft(normHex);
    }
  };

  const handleCopyHex = async () => {
    try {
      await navigator.clipboard.writeText(normHex);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = normHex;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  };

  const ratio = contrastAgainst ? contrastRatio(normHex, contrastAgainst) : null;
  const lowContrast = ratio !== null && ratio < 3.0;

  return (
    <div className="space-y-3">
      {/* Selected target heading + quick actions */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate text-[13px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
              {label}
            </span>
            <span className="text-[10.5px]" style={{color: 'var(--ex-muted)'}}>
              {isOverridden ? 'Custom' : 'Auto'}
            </span>
          </div>
          {hint && (
            <p className="truncate text-[11px]" style={{color: 'var(--ex-muted)'}}>
              {hint}
            </p>
          )}
        </div>
        {isOverridden && onReset && (
          <button
            type="button"
            onClick={onReset}
            className="ex-btn-ghost flex h-7 shrink-0 items-center gap-1 rounded-lg px-2.5 text-[10.5px] font-medium whitespace-nowrap"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Auto
          </button>
        )}
      </div>

      {/* Wheel + RGB sliders */}
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
        <div className="relative shrink-0 touch-none select-none">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{width: WHEEL_SIZE, height: WHEEL_SIZE}}
            aria-label={`RGB color wheel for ${label}`}
            className="cursor-crosshair"
          />
        </div>

        <div className="w-full min-w-0 flex-1 space-y-2.5">
          {/* Active swatch + Hex field */}
          <div className="flex items-center gap-2">
            <div
              className="h-9 w-11 shrink-0 rounded-lg border border-white/25"
              style={{
                background: supportsAlpha
                  ? `linear-gradient(${hexToRgba(normHex, alpha)}, ${hexToRgba(normHex, alpha)}), repeating-conic-gradient(#333 0% 25%, #555 0% 50%) 50% / 10px 10px`
                  : normHex,
              }}
              aria-hidden="true"
            />
            <div className="ex-field flex h-9 flex-1 items-center gap-1 rounded-lg px-2.5">
              <input
                type="text"
                value={hexDraft}
                maxLength={7}
                spellCheck={false}
                onChange={(e) => setHexDraft(e.target.value)}
                onBlur={commitHexDraft}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    commitHexDraft();
                    e.currentTarget.blur();
                  }
                }}
                aria-label={`${label} hex color`}
                className="w-full bg-transparent font-mono text-xs uppercase outline-none tabular-nums"
                style={{color: 'var(--ex-mono-text)'}}
              />
              <button
                type="button"
                onClick={handleCopyHex}
                title="Copy hex color"
                aria-label="Copy hex color"
                className="rounded p-1 opacity-70 transition-opacity hover:opacity-100"
                style={{color: 'var(--ex-muted)'}}
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {/* RGB Channel sliders */}
          <div className="space-y-1.5">
            {(
              [
                {key: 'r' as const, label: 'R', grad: `linear-gradient(90deg, rgb(0,${rgb.g},${rgb.b}), rgb(255,${rgb.g},${rgb.b}))`},
                {key: 'g' as const, label: 'G', grad: `linear-gradient(90deg, rgb(${rgb.r},0,${rgb.b}), rgb(${rgb.r},255,${rgb.b}))`},
                {key: 'b' as const, label: 'B', grad: `linear-gradient(90deg, rgb(${rgb.r},${rgb.g},0), rgb(${rgb.r},${rgb.g},255))`},
              ]
            ).map((ch) => (
              <div key={ch.key} className="flex items-center gap-2">
                <span className="w-3 font-mono text-[10.5px] font-semibold" style={{color: 'var(--ex-muted)'}}>
                  {ch.label}
                </span>
                <input
                  type="range"
                  min={0}
                  max={255}
                  value={rgb[ch.key]}
                  onChange={(e) => setChannel(ch.key, Number(e.target.value))}
                  onMouseUp={() => onCommitRecent?.(normHex)}
                  onTouchEnd={() => onCommitRecent?.(normHex)}
                  aria-label={`${label} ${ch.label} channel`}
                  className="rgb-slider h-2 flex-1 cursor-pointer appearance-none rounded-full"
                  style={{background: ch.grad}}
                />
                <input
                  type="number"
                  min={0}
                  max={255}
                  value={rgb[ch.key]}
                  onChange={(e) => setChannel(ch.key, Number(e.target.value))}
                  aria-label={`${label} ${ch.label} value`}
                  className="no-spin ex-field h-6 w-11 rounded-md px-1 text-center font-mono text-[10.5px] outline-none tabular-nums"
                  style={{color: 'var(--ex-mono-text)'}}
                />
              </div>
            ))}

            {supportsAlpha && onAlphaChange && (
              <div className="flex items-center gap-2 pt-0.5">
                <span className="w-3 font-mono text-[10.5px] font-semibold" style={{color: 'var(--ex-muted)'}}>
                  A
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={alpha}
                  onChange={(e) => onAlphaChange(Number(e.target.value))}
                  aria-label={`${label} opacity`}
                  className="rgb-slider h-2 flex-1 cursor-pointer appearance-none rounded-full"
                  style={{
                    background: `linear-gradient(90deg, ${hexToRgba(normHex, 0)}, ${normHex})`,
                  }}
                />
                <span
                  className="w-11 text-center font-mono text-[10.5px] tabular-nums"
                  style={{color: 'var(--ex-mono-text)'}}
                >
                  {Math.round(alpha * 100)}%
                </span>
              </div>
            )}
          </div>

          {/* Contrast readiness feedback */}
          {ratio !== null && (
            <div className="flex items-center gap-1.5 text-[10.5px]" style={{color: lowContrast ? '#fbbf24' : 'var(--ex-muted)'}}>
              {lowContrast ? (
                <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
              ) : (
                <Check className="h-3 w-3 shrink-0 text-emerald-400" aria-hidden="true" />
              )}
              <span className="tabular-nums">
                {lowContrast
                  ? `Low contrast (${ratio.toFixed(1)}:1) — may be hard to read`
                  : `Readable contrast (${ratio.toFixed(1)}:1)`}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Recent swatches */}
      {recentColors.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="mr-1 text-[10.5px]" style={{color: 'var(--ex-muted)'}}>
            Recent
          </span>
          {recentColors.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => {
                setHsv(hexToHsv(hex));
                setHexDraft(hex);
                onChange(hex);
              }}
              title={hex.toUpperCase()}
              aria-label={`Apply recent color ${hex}`}
              className={`h-5 w-5 rounded-full border transition-transform hover:scale-110 ${
                hex.toLowerCase() === normHex.toLowerCase()
                  ? 'scale-110 border-white ring-2 ring-[var(--ex-focus-ring)]'
                  : 'border-white/25'
              }`}
              style={{backgroundColor: hex}}
            />
          ))}
        </div>
      )}
    </div>
  );
}
