import {useCallback, useEffect, useRef, useState} from 'react';
import {mapKeyboardEventToVk, vkToCharOutput} from '../data/keys';
import {
  isDesktopApp,
  pollNativeEngine,
  startNativeEngine,
  stopNativeEngine,
} from '../desktop/bridge';
import {SpammerConfig, totalIntervalMs} from '../types/spammer';
import {playChime} from './chime';

export interface LiveRunnerState {
  active: boolean;
  count: number;
  rate: number;
  pulse: boolean;
  out: string;
  remainingSec: number | null;
  lastAfkNote: string;
  inDesktop: boolean;
  start: () => void;
  stop: () => void;
  toggle: () => void;
  reset: () => void;
}

export function formatCountdown(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function computeJitteredDelay(baseMs: number, jitterPct: number): number {
  const cleanBase = Math.max(0, baseMs);
  const pct = Math.max(0, Math.min(50, jitterPct));
  if (pct === 0 || cleanBase === 0) return cleanBase;
  const factor = 1 + (Math.random() * 2 - 1) * (pct / 100);
  return Math.max(1, Math.round(cleanBase * factor));
}

export function useLiveRunner(config: SpammerConfig): LiveRunnerState {
  const inDesktop = isDesktopApp();
  const [active, setActive] = useState(false);
  const [count, setCount] = useState(0);
  const [rate, setRate] = useState(0);
  const [pulse, setPulse] = useState(false);
  const [out, setOut] = useState('');
  const [remainingSec, setRemainingSec] = useState<number | null>(null);
  const [lastAfkNote, setLastAfkNote] = useState('');

  const runRef = useRef(false);
  const tRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<number | null>(null);
  const stopDeadlineRef = useRef<number | null>(null);
  const nextAfkAtRef = useRef<number | null>(null);
  const afkNoteTimerRef = useRef<number | null>(null);
  const cRef = useRef(0);
  const sRef = useRef(0);
  const lastNativeCountRef = useRef(0);
  const cfgRef = useRef(config);
  cfgRef.current = config;

  const triggerPulse = useCallback(() => {
    setPulse(true);
    if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = window.setTimeout(() => {
      pulseTimerRef.current = null;
      setPulse(false);
    }, 55);
  }, []);

  const flashAfk = useCallback((msg: string) => {
    setLastAfkNote(msg);
    if (afkNoteTimerRef.current !== null) window.clearTimeout(afkNoteTimerRef.current);
    afkNoteTimerRef.current = window.setTimeout(() => {
      afkNoteTimerRef.current = null;
      setLastAfkNote('');
    }, 3200);
  }, []);

  const stop = useCallback(
    (playSound = false) => {
      runRef.current = false;
      setActive(false);
      setPulse(false);
      stopDeadlineRef.current = null;
      nextAfkAtRef.current = null;
      setRemainingSec(null);
      if (tRef.current !== null) {
        window.clearTimeout(tRef.current);
        tRef.current = null;
      }
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
        pulseTimerRef.current = null;
      }
      if (inDesktop) {
        void stopNativeEngine();
      }
      if (playSound && cfgRef.current.watchdog?.soundAlert) {
        playChime('stop');
      }
    },
    [inDesktop]
  );

  const tick = useCallback(() => {
    if (!runRef.current) return;
    const cfg = cfgRef.current;

    if (stopDeadlineRef.current !== null && Date.now() >= stopDeadlineRef.current) {
      stop(true);
      flashAfk('Stopped by timer');
      return;
    }

    const stepCount = cfg.engineMode === 'clicker' ? cfg.clickType : 1;
    cRef.current += stepCount;
    const elapsed = Math.max(0.05, (performance.now() - sRef.current) / 1000);
    setCount(cRef.current);
    setRate(cRef.current / elapsed);
    triggerPulse();

    if (cfg.engineMode === 'key') {
      const ch =
        cfg.keyMode === 'text'
          ? cfg.textPayload + (cfg.pressEnterAfterText ? '↵' : '')
          : vkToCharOutput(cfg.vkCode, cfg.keyLabel);
      setOut((p) => (p + ch).slice(-120));
    }

    if (cfg.repeatMode === 'count' && cfg.repeatCount > 0 && cRef.current >= cfg.repeatCount) {
      stop(true);
      return;
    }

    const iv = computeJitteredDelay(totalIntervalMs(cfg), cfg.jitterPct ?? 0);
    tRef.current = window.setTimeout(tick, iv);
  }, [flashAfk, stop, triggerPulse]);

  const start = useCallback(() => {
    if (runRef.current) return;
    const cfg = cfgRef.current;
    runRef.current = true;
    cRef.current = 0;
    lastNativeCountRef.current = 0;
    sRef.current = performance.now();
    setCount(0);
    setRate(0);
    setLastAfkNote('');
    setActive(true);

    const stopMins = cfg.stopAfterMins ?? 0;
    if (stopMins > 0) {
      stopDeadlineRef.current = Date.now() + stopMins * 60_000;
      setRemainingSec(stopMins * 60);
    } else {
      stopDeadlineRef.current = null;
      setRemainingSec(null);
    }

    if (cfg.antiAfkEnabled) {
      const mins = Math.max(1, cfg.antiAfkIntervalMins ?? 12);
      nextAfkAtRef.current = Date.now() + mins * 60_000;
    } else {
      nextAfkAtRef.current = null;
    }

    if (inDesktop) {
      void startNativeEngine(cfg).then((ok) => {
        if (!ok) {
          runRef.current = false;
          stopDeadlineRef.current = null;
          nextAfkAtRef.current = null;
          setRemainingSec(null);
          setActive(false);
        }
      });
      return;
    }

    const delay = Math.max(0, cfg.startDelayMs);
    if (delay > 0) tRef.current = window.setTimeout(tick, delay);
    else tick();
  }, [inDesktop, tick]);

  const toggle = useCallback(() => (runRef.current ? stop(false) : start()), [start, stop]);

  const reset = useCallback(() => {
    stop(false);
    setCount(0);
    setRate(0);
    setOut('');
    setLastAfkNote('');
    cRef.current = 0;
    lastNativeCountRef.current = 0;
  }, [stop]);

  // Countdown + Anti-AFK nudge scheduler (runs once per second only while active)
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      if (!runRef.current) return;
      const now = Date.now();
      if (stopDeadlineRef.current !== null) {
        const left = Math.max(0, Math.ceil((stopDeadlineRef.current - now) / 1000));
        setRemainingSec(left);
        if (left <= 0) {
          stop(true);
          flashAfk('Stopped by timer');
          return;
        }
      }
      if (nextAfkAtRef.current !== null && now >= nextAfkAtRef.current) {
        const cfg = cfgRef.current;
        const mins = Math.max(1, cfg.antiAfkIntervalMins ?? 12);
        nextAfkAtRef.current = now + mins * 60_000;
        const label =
          cfg.antiAfkKey === 'w-tap'
            ? 'W micro-tap'
            : cfg.antiAfkKey === 'jump-combo'
              ? 'Jump + turn'
              : 'Space jump';
        flashAfk(`Anti-AFK nudge: ${label}`);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [active, flashAfk, stop]);

  useEffect(() => {
    if (!inDesktop) return;
    let inFlight = false;
    let cancelled = false;
    const pollMs = active ? 60 : 150;
    const id = window.setInterval(async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const st = await pollNativeEngine();
        if (cancelled || !st) return;

        if (st.actionReq === 1 && !runRef.current) {
          start();
          return;
        }
        if (st.actionReq === 2 && runRef.current) {
          stop(false);
          return;
        }

        if (st.count !== lastNativeCountRef.current) {
          lastNativeCountRef.current = st.count;
          cRef.current = st.count;
          setCount(st.count);
          const elapsed = Math.max(0.05, (performance.now() - sRef.current) / 1000);
          setRate(st.count / elapsed);
          triggerPulse();
        }

        if (runRef.current && !st.running && performance.now() - sRef.current > 250) {
          runRef.current = false;
          setActive(false);
          setPulse(false);
        }
      } finally {
        inFlight = false;
      }
    }, pollMs);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [inDesktop, active, start, stop, triggerPulse]);

  useEffect(() => {
    if (inDesktop) return;
    const down = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const m = mapKeyboardEventToVk(e);
      if (m.vk === cfgRef.current.killVk) stop(false);
      else if (m.vk === cfgRef.current.hotkeyVk && !e.repeat) {
        e.preventDefault();
        if (cfgRef.current.triggerMode === 'hold') start();
        else toggle();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (cfgRef.current.triggerMode === 'hold' && mapKeyboardEventToVk(e).vk === cfgRef.current.hotkeyVk) {
        stop(false);
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [inDesktop, start, stop, toggle]);

  useEffect(() => {
    return () => {
      if (afkNoteTimerRef.current !== null) window.clearTimeout(afkNoteTimerRef.current);
      stop(false);
    };
  }, [stop]);

  return {
    active,
    count,
    rate,
    pulse,
    out,
    remainingSec,
    lastAfkNote,
    inDesktop,
    start,
    stop: () => stop(false),
    toggle,
    reset,
  };
}
