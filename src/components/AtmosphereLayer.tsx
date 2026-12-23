import {CSSProperties, memo, useEffect, useRef, useState} from 'react';
import {AnimatedEffectMode, BgFit, BgPosition, CustomStyleConfig, StickerPosition} from '../types/spammer';
import {useMediaAssetUrl} from '../utils/mediaStore';
import {PerfBudget} from '../utils/usePerfBudget';

const PARTICLE_EFFECTS = new Set<AnimatedEffectMode>(['snow', 'embers', 'dust', 'rain', 'starfield']);

export function isParticleEffect(mode?: AnimatedEffectMode): boolean {
  return Boolean(mode && PARTICLE_EFFECTS.has(mode));
}

function getStickerPosClass(pos: StickerPosition): string {
  switch (pos) {
    case 'top-left':
      return 'top-3 left-3';
    case 'top-right':
      return 'top-3 right-3';
    case 'bottom-left':
      return 'bottom-3 left-3';
    case 'center':
      return 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2';
    case 'bottom-right':
    default:
      return 'bottom-3 right-3';
  }
}

interface ParticleCanvasProps {
  mode: AnimatedEffectMode;
  intensity: number;
  speed: number;
  accentHex: string;
  isLight: boolean;
  budget: PerfBudget;
}

/**
 * Single ultra-lean particle canvas with:
 * - Zero per-frame object allocations (flat Float32Array pool)
 * - Zero shadowBlur / per-particle gradients
 * - Explicit FPS pacing (15 / 24 / 45 cap)
 * - Immediate stop when paused/hidden
 * - DPR capped to 1 (1.5 max on Smooth)
 */
function ParticleCanvas({mode, intensity, speed, accentHex, isLight, budget}: ParticleCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', {alpha: true});
    if (!ctx) return;

    const count = Math.max(6, Math.round(budget.maxParticles * (0.4 + intensity * 0.6)));
    // Flat pool: x, y, vx, vy, size, alpha, phase
    const STRIDE = 7;
    const pool = new Float32Array(count * STRIDE);

    let width = 1;
    let height = 1;
    let dpr = 1;

    const initParticle = (i: number, randomY: boolean) => {
      const o = i * STRIDE;
      const r1 = Math.random();
      const r2 = Math.random();
      const r3 = Math.random();
      pool[o] = r1 * width;
      pool[o + 1] = randomY
        ? r2 * height
        : mode === 'embers'
          ? height + 8
          : mode === 'snow' || mode === 'rain'
            ? -8
            : r2 * height;

      if (mode === 'snow') {
        pool[o + 2] = (r3 - 0.5) * 14;
        pool[o + 3] = 18 + r2 * 26;
        pool[o + 4] = 1.4 + r3 * 2.1;
        pool[o + 5] = 0.28 + r2 * 0.55;
      } else if (mode === 'embers') {
        pool[o + 2] = (r3 - 0.5) * 18;
        pool[o + 3] = -(22 + r2 * 38);
        pool[o + 4] = 1.5 + r3 * 2.2;
        pool[o + 5] = 0.35 + r2 * 0.55;
      } else if (mode === 'rain') {
        pool[o + 2] = -24;
        pool[o + 3] = 240 + r2 * 140;
        pool[o + 4] = 9 + r3 * 10;
        pool[o + 5] = 0.22 + r2 * 0.38;
      } else if (mode === 'starfield') {
        pool[o + 2] = 0;
        pool[o + 3] = 0;
        pool[o + 4] = 1 + r3 * 1.6;
        pool[o + 5] = 0.2 + r2 * 0.7;
      } else {
        // dust
        pool[o + 2] = (r3 - 0.5) * 10;
        pool[o + 3] = (r2 - 0.5) * 8;
        pool[o + 4] = 1.2 + r3 * 1.8;
        pool[o + 5] = 0.16 + r2 * 0.35;
      }
      pool[o + 6] = Math.random() * Math.PI * 2;
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(budget.dprCap, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (let i = 0; i < count; i++) initParticle(i, true);
    };

    resize();

    let resizeTimer = 0;
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            window.clearTimeout(resizeTimer);
            resizeTimer = window.setTimeout(resize, 120);
          })
        : null;
    ro?.observe(canvas);

    const baseFill =
      mode === 'embers'
        ? accentHex
        : mode === 'snow' || mode === 'starfield'
          ? isLight
            ? '#334155'
            : '#f8fafc'
          : mode === 'rain'
            ? isLight
              ? '#475569'
              : '#bae6fd'
            : isLight
              ? '#475569'
              : accentHex;

    const frameIntervalMs = 1000 / Math.max(10, budget.fpsCap);
    let lastDraw = performance.now();
    let timerId = 0;
    let rafId = 0;
    let disposed = false;

    const drawFrame = (dtSec: number) => {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = baseFill;
      if (mode === 'rain') {
        ctx.strokeStyle = baseFill;
        ctx.lineWidth = 1;
      }

      const scaledDt = dtSec * speed;

      for (let i = 0; i < count; i++) {
        const o = i * STRIDE;
        let x = pool[o];
        let y = pool[o + 1];
        const vx = pool[o + 2];
        const vy = pool[o + 3];
        const size = pool[o + 4];
        const alpha = pool[o + 5];
        const phase = pool[o + 6] + scaledDt * (mode === 'starfield' ? 1.8 : 1.1);
        pool[o + 6] = phase;

        if (mode === 'starfield') {
          ctx.globalAlpha = Math.max(0.08, Math.min(0.95, alpha * (0.45 + 0.55 * Math.sin(phase)) * intensity));
          ctx.fillRect(x, y, size, size);
          continue;
        }

        const drift = mode === 'snow' || mode === 'embers' ? Math.sin(phase) * 8 : 0;
        x += (vx + drift) * scaledDt;
        y += vy * scaledDt;

        if (y > height + 14 || y < -14 || x < -20 || x > width + 20) {
          initParticle(i, false);
          x = pool[o];
          y = pool[o + 1];
        } else {
          pool[o] = x;
          pool[o + 1] = y;
        }

        ctx.globalAlpha = Math.max(0.06, Math.min(0.95, alpha * intensity));
        if (mode === 'rain') {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + vx * 0.04, y + size);
          ctx.stroke();
        } else {
          ctx.fillRect(x, y, size, size);
        }
      }
      ctx.globalAlpha = 1;
    };

    // Always paint one crisp static frame even if paused so the effect remains visible
    drawFrame(0);

    if (budget.paused) {
      return () => {
        disposed = true;
        window.clearTimeout(resizeTimer);
        ro?.disconnect();
      };
    }

    const scheduleNext = () => {
      if (disposed) return;
      timerId = window.setTimeout(() => {
        if (disposed) return;
        rafId = window.requestAnimationFrame((now) => {
          if (disposed) return;
          const drawStart = performance.now();
          const dtSec = Math.min(0.12, Math.max(0.016, (now - lastDraw) / 1000));
          lastDraw = now;
          drawFrame(dtSec);
          const drawCost = performance.now() - drawStart;
          if (drawCost > frameIntervalMs * 0.65) {
            budget.onSlowFrame();
          }
          scheduleNext();
        });
      }, frameIntervalMs);
    };

    scheduleNext();

    return () => {
      disposed = true;
      window.clearTimeout(timerId);
      window.clearTimeout(resizeTimer);
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [mode, intensity, speed, accentHex, isLight, budget.paused, budget.fpsCap, budget.maxParticles, budget.dprCap, budget.onSlowFrame]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    />
  );
}

interface AtmosphereLayerProps {
  cs: CustomStyleConfig;
  bgMode: 'image' | 'color';
  bgImageDataUrl: string;
  bgMediaUrl?: string;
  bgAssetId?: string;
  bgFit: BgFit;
  bgPosition: BgPosition;
  bgBlurPx: number;
  scrimOpacity: number;
  accentColor: string;
  isLightTheme: boolean;
  budget: PerfBudget;
  mini?: boolean;
  onBgError?: () => void;
}

export const AtmosphereLayer = memo(function AtmosphereLayer({
  cs,
  bgMode,
  bgImageDataUrl,
  bgMediaUrl,
  bgAssetId,
  bgFit,
  bgPosition,
  bgBlurPx,
  scrimOpacity,
  accentColor,
  isLightTheme,
  budget,
  mini = false,
  onBgError,
}: AtmosphereLayerProps) {
  const [bgFailed, setBgFailed] = useState(false);
  const [stickerFailed, setStickerFailed] = useState(false);

  const bgMedia = useMediaAssetUrl(
    bgMode === 'image' ? bgAssetId : '',
    bgMode === 'image' ? bgMediaUrl : '',
    bgMode === 'image' ? bgImageDataUrl : '',
    budget.freezeGifs
  );

  const stickerMedia = useMediaAssetUrl(
    cs.stickerAssetId,
    cs.stickerUrl,
    '',
    budget.freezeGifs
  );

  useEffect(() => {
    setBgFailed(false);
  }, [bgMedia.src]);

  useEffect(() => {
    setStickerFailed(false);
  }, [stickerMedia.src]);

  const bgObjectPos =
    bgPosition === 'top'
      ? 'object-top'
      : bgPosition === 'bottom'
        ? 'object-bottom'
        : bgPosition === 'left'
          ? 'object-left'
          : bgPosition === 'right'
            ? 'object-right'
            : 'object-center';
  const bgObjectFit =
    bgFit === 'contain' ? 'object-contain' : bgFit === 'fill' ? 'object-fill' : 'object-cover';

  const fx = cs.animatedEffect || 'none';
  const fxIntensity = cs.effectIntensity ?? 0.6;
  const fxSpeed = Math.max(0.25, cs.effectSpeed ?? 1);
  const fxDurSec = (base: number) => `${(base / fxSpeed).toFixed(1)}s`;

  const effectiveBlur = budget.allowBlur ? bgBlurPx : 0;
  const stickerScale = mini ? 0.36 : 1;
  const stickerSize = Math.round((cs.stickerSizePx ?? 112) * stickerScale);

  const shellAlpha = typeof cs.shellOpacity === 'number' ? Math.max(0, Math.min(1, cs.shellOpacity)) : 1;

  return (
    <div
      className="ex-stage pointer-events-none absolute inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* 1. Static Gradient Backdrop */}
      {cs.bgGradientMode && cs.bgGradientMode !== 'none' && shellAlpha > 0 && (
        <div
          className="absolute inset-0"
          style={{backgroundImage: 'var(--ex-bg-gradient)', opacity: shellAlpha}}
        />
      )}

      {/* 2. Compositor-only Animated CSS Drift Layers */}
      {fx === 'aurora-drift' && (
        <div
          className="ex-anim-aurora absolute -inset-6"
          style={{
            opacity: Math.min(1, fxIntensity * 1.1),
            ['--ex-fx-dur' as string]: fxDurSec(18),
          } as CSSProperties}
        />
      )}
      {fx === 'gradient-shift' && (
        <div
          className="ex-anim-gradient-shift absolute -inset-6"
          style={{
            opacity: Math.min(1, fxIntensity),
            ['--ex-fx-dur' as string]: fxDurSec(14),
          } as CSSProperties}
        />
      )}

      {/* 3. Static Image or Animated GIF Backdrop (or static poster snapshot in Potato/freeze mode) */}
      {bgMode === 'image' && bgMedia.src && !bgFailed && (
        <img
          src={bgMedia.src}
          alt=""
          decoding="async"
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => {
            setBgFailed(true);
            onBgError?.();
          }}
          style={effectiveBlur > 0 ? {filter: `blur(${effectiveBlur}px)`} : undefined}
          className={`h-full w-full ${bgObjectFit} ${bgObjectPos} ${effectiveBlur > 0 ? 'scale-105' : ''}`}
        />
      )}

      {/* 4. Scrim Overlay */}
      <div
        className="absolute inset-0"
        style={{
          backgroundColor: isLightTheme
            ? `rgba(255, 255, 255, ${(scrimOpacity * shellAlpha).toFixed(3)})`
            : `rgba(10, 12, 16, ${(scrimOpacity * shellAlpha).toFixed(3)})`,
        }}
      />

      {/* 5. Geometric Pattern Overlay */}
      {cs.bgPattern && cs.bgPattern !== 'none' && (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: 'var(--ex-pattern)',
            backgroundSize: 'var(--ex-pattern-size)',
          }}
        />
      )}

      {/* 6. Drifting Scanlines (CSS transform-only) */}
      {fx === 'scanline-drift' && (
        <div
          className="ex-anim-scanlines absolute -top-4 inset-x-0 bottom-0"
          style={{
            opacity: Math.min(0.65, fxIntensity * 0.55),
            ['--ex-fx-dur' as string]: fxDurSec(6),
          } as CSSProperties}
        />
      )}

      {/* 7. Ultra-lean Particle Canvas (ONLY mounted when a particle effect is selected) */}
      {isParticleEffect(fx) && (
        <ParticleCanvas
          mode={fx}
          intensity={fxIntensity}
          speed={fxSpeed}
          accentHex={accentColor}
          isLight={isLightTheme}
          budget={budget}
        />
      )}

      {/* 8. Ambient Glow Layer (optional GPU-only opacity pulse) */}
      {cs.glowStrength > 0 && (
        <div
          className="absolute inset-0"
          style={{opacity: cs.glowStrength}}
        >
          <div
            className={`absolute inset-0 ${cs.glowPulse ? 'ex-anim-glow-pulse' : ''}`}
            style={{
              backgroundImage: 'var(--ex-glow-bg)',
              ['--ex-pulse-dur' as string]: fxDurSec(5.5),
            } as CSSProperties}
          />
        </div>
      )}

      {/* 9. Vignette */}
      {(cs.vignetteStrength ?? 0) > 0 && (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at center, transparent 42%, rgba(0, 0, 0, var(--ex-vignette)) 100%)',
          }}
        />
      )}

      {/* 10. Optional GIF / Image Sticker Overlay */}
      {stickerMedia.src && !stickerFailed && (
        <img
          src={stickerMedia.src}
          alt=""
          decoding="async"
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setStickerFailed(true)}
          className={`absolute select-none object-contain ${getStickerPosClass(
            cs.stickerPosition || 'bottom-right'
          )}`}
          style={{
            width: `${stickerSize}px`,
            height: `${stickerSize}px`,
            opacity: cs.stickerOpacity ?? 0.85,
            transform: cs.stickerFlipX
              ? cs.stickerPosition === 'center'
                ? 'translate(-50%, -50%) scaleX(-1)'
                : 'scaleX(-1)'
              : undefined,
          }}
        />
      )}
    </div>
  );
});
