import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {QualityMode} from '../types/spammer';

export interface PerfBudget {
  paused: boolean;
  fpsCap: number;
  maxParticles: number;
  dprCap: number;
  allowBlur: boolean;
  freezeGifs: boolean;
  reducedMotion: boolean;
  autoSteppedDown: boolean;
  tierLabel: string;
  onSlowFrame: () => void;
}

function detectLowEndHardware(): boolean {
  if (typeof navigator === 'undefined') return false;
  const cores = navigator.hardwareConcurrency || 8;
  const mem = (navigator as Navigator & {deviceMemory?: number}).deviceMemory;
  if (cores <= 4) return true;
  if (typeof mem === 'number' && mem <= 4) return true;
  return false;
}

export function usePerfBudget(
  qualityMode: QualityMode = 'auto',
  pauseWhenUnfocused = true,
  manualFreezeGifs = false,
  forceMini = false
): PerfBudget {
  const [hidden, setHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );
  const [focused, setFocused] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.hasFocus() : true
  );
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [autoSteppedDown, setAutoSteppedDown] = useState(false);
  const slowCountRef = useRef(0);
  const lastStepCheckRef = useRef(0);

  const isLowEndHardware = useMemo(() => detectLowEndHardware(), []);

  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden);
    const onFocus = () => setFocused(true);
    const onBlur = () => setFocused(false);

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    window.addEventListener('blur', onBlur);

    let mq: MediaQueryList | null = null;
    const onMotionChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    if (typeof window !== 'undefined' && window.matchMedia) {
      mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      setReducedMotion(mq.matches);
      if (mq.addEventListener) mq.addEventListener('change', onMotionChange);
    }

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('blur', onBlur);
      if (mq && mq.removeEventListener) mq.removeEventListener('change', onMotionChange);
    };
  }, []);

  // Reset auto step-down when user manually switches quality mode
  useEffect(() => {
    slowCountRef.current = 0;
    setAutoSteppedDown(false);
  }, [qualityMode]);

  const onSlowFrame = useCallback(() => {
    if (qualityMode !== 'auto' || autoSteppedDown) return;
    const now = performance.now();
    if (now - lastStepCheckRef.current > 2500) {
      slowCountRef.current = 0;
    }
    lastStepCheckRef.current = now;
    slowCountRef.current += 1;
    if (slowCountRef.current >= 5) {
      setAutoSteppedDown(true);
    }
  }, [qualityMode, autoSteppedDown]);

  const paused = hidden || (pauseWhenUnfocused && !focused) || reducedMotion;

  if (forceMini) {
    return {
      paused,
      fpsCap: 15,
      maxParticles: 14,
      dprCap: 1,
      allowBlur: false,
      freezeGifs: manualFreezeGifs || reducedMotion,
      reducedMotion,
      autoSteppedDown: false,
      tierLabel: 'Preview cap',
      onSlowFrame,
    };
  }

  if (qualityMode === 'potato' || (qualityMode === 'auto' && (isLowEndHardware || autoSteppedDown))) {
    return {
      paused,
      fpsCap: 15,
      maxParticles: 16,
      dprCap: 1,
      allowBlur: false,
      freezeGifs: manualFreezeGifs || qualityMode === 'potato' || reducedMotion,
      reducedMotion,
      autoSteppedDown,
      tierLabel:
        qualityMode === 'potato'
          ? 'Potato'
          : autoSteppedDown
            ? 'Auto (throttled)'
            : 'Auto (low-power)',
      onSlowFrame,
    };
  }

  if (qualityMode === 'balanced' || qualityMode === 'auto') {
    return {
      paused,
      fpsCap: 24,
      maxParticles: 34,
      dprCap: 1,
      allowBlur: true,
      freezeGifs: manualFreezeGifs || reducedMotion,
      reducedMotion,
      autoSteppedDown: false,
      tierLabel: qualityMode === 'auto' ? 'Auto (balanced)' : 'Balanced',
      onSlowFrame,
    };
  }

  return {
    paused,
    fpsCap: 45,
    maxParticles: 60,
    dprCap: 1.5,
    allowBlur: true,
    freezeGifs: manualFreezeGifs || reducedMotion,
    reducedMotion,
    autoSteppedDown: false,
    tierLabel: 'Smooth',
    onSlowFrame,
  };
}
