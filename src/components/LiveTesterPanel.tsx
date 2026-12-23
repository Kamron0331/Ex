import {Play, RotateCcw, Square} from 'lucide-react';
import {useCallback, useEffect, useRef, useState} from 'react';
import {mapKeyboardEventToVk, vkToCharOutput} from '../data/keys';
import {
  isDesktopApp,
  pollNativeEngine,
  startNativeEngine,
  stopNativeEngine,
} from '../desktop/bridge';
import {SpammerConfig, totalIntervalMs} from '../types/spammer';

interface LiveTesterPanelProps {
  config: SpammerConfig;
}

export function LiveTesterPanel({config}: LiveTesterPanelProps) {
  const inDesktop = isDesktopApp();
  const [active, setActive] = useState(false);
  const [count, setCount] = useState(0);
  const [rate, setRate] = useState(0);
  const [pulse, setPulse] = useState(false);
  const [out, setOut] = useState('');

  const runRef = useRef(false);
  const tRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<number | null>(null);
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

  const stop = useCallback(() => {
    runRef.current = false;
    setActive(false);
    setPulse(false);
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
  }, [inDesktop]);

  const tick = useCallback(() => {
    if (!runRef.current) return;
    const cfg = cfgRef.current;
    const stepCount = cfg.engineMode === 'clicker' ? cfg.clickType : 1;
    cRef.current += stepCount;
    const elapsed = Math.max(0.05, (performance.now() - sRef.current) / 1000);
    setCount(cRef.current);
    setRate(cRef.current / elapsed);
    triggerPulse();

    if (cfg.engineMode === 'key') {
      const ch = cfg.keyMode === 'text' ? cfg.textPayload + (cfg.pressEnterAfterText ? '↵' : '') : vkToCharOutput(cfg.vkCode, cfg.keyLabel);
      setOut((p) => (p + ch).slice(-120));
    }

    if (cfg.repeatMode === 'count' && cfg.repeatCount > 0 && cRef.current >= cfg.repeatCount) {
      stop();
      return;
    }
    const iv = totalIntervalMs(cfg);
    tRef.current = window.setTimeout(tick, iv);
  }, [stop, triggerPulse]);

  const start = useCallback(() => {
    if (runRef.current) return;
    runRef.current = true;
    cRef.current = 0;
    lastNativeCountRef.current = 0;
    sRef.current = performance.now();
    setCount(0);
    setRate(0);
    setActive(true);
    if (inDesktop) {
      void startNativeEngine(cfgRef.current).then((ok) => {
        if (!ok) {
          runRef.current = false;
          setActive(false);
        }
      });
      return;
    }
    const delay = Math.max(0, cfgRef.current.startDelayMs);
    if (delay > 0) tRef.current = window.setTimeout(tick, delay);
    else tick();
  }, [inDesktop, tick]);

  const toggle = useCallback(() => (runRef.current ? stop() : start()), [start, stop]);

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
          stop();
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
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA') return;
      const m = mapKeyboardEventToVk(e);
      if (m.vk === cfgRef.current.killVk) stop();
      else if (m.vk === cfgRef.current.hotkeyVk && !e.repeat) {
        e.preventDefault();
        if (cfgRef.current.triggerMode === 'hold') start();
        else toggle();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (cfgRef.current.triggerMode === 'hold' && mapKeyboardEventToVk(e).vk === cfgRef.current.hotkeyVk) stop();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [inDesktop, start, stop, toggle]);

  useEffect(() => stop, [stop]);

  const statusText = active
    ? inDesktop
      ? config.engineMode === 'clicker'
        ? `Clicking ${config.mouseButton} ×${config.clickType} (OS)`
        : 'Spamming keys (OS)'
      : config.engineMode === 'clicker'
        ? `Clicking ${config.mouseButton} ×${config.clickType}`
        : 'Spamming keys'
    : 'Ready';

  return (
    <section className="ex-panel-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Readout */}
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-6 gap-y-1">
          <div className="space-y-0.5">
            <div className="text-[11px]" style={{color: 'var(--ex-muted)'}}>Engine state</div>
            <div
              className={`text-[13px] font-semibold transition-transform duration-75 ${
                pulse ? 'scale-[1.03]' : active ? 'text-emerald-400' : ''
              }`}
              style={!active && !pulse ? {color: 'var(--ex-title-text)'} : pulse ? {color: 'var(--ex-title-text)'} : undefined}
            >
              {statusText}
            </div>
          </div>

          <div className="space-y-0.5">
            <div className="text-[11px]" style={{color: 'var(--ex-muted)'}}>Events sent</div>
            <div className="font-mono text-[15px] font-semibold tabular-nums" style={{color: 'var(--ex-mono-text)'}}>
              {count.toLocaleString()}
            </div>
          </div>

          <div className="space-y-0.5">
            <div className="text-[11px]" style={{color: 'var(--ex-muted)'}}>Rate</div>
            <div className="font-mono text-[15px] font-semibold tabular-nums" style={{color: 'var(--ex-mono-text)'}}>
              {rate.toFixed(1)}<span className="text-[11px] font-normal" style={{color: 'var(--ex-muted)'}}>/s</span>
            </div>
          </div>
        </div>

        {/* Transport buttons */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              stop();
              setCount(0);
              setRate(0);
              setOut('');
              cRef.current = 0;
              lastNativeCountRef.current = 0;
            }}
            aria-label="Reset counter"
            title="Reset counter"
            className="ex-btn-ghost flex h-10 items-center gap-1.5 rounded-lg px-3.5 text-[12px] font-medium whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>

          <button
            type="button"
            onClick={toggle}
            className={`flex h-10 min-w-[148px] items-center justify-center gap-2 rounded-lg px-5 text-[13px] font-semibold whitespace-nowrap ${
              active
                ? 'bg-zinc-100 text-zinc-950 transition-colors hover:bg-white active:scale-[0.985]'
                : 'ex-accent-btn'
            }`}
          >
            {active ? (
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            )}
            <span>{active ? 'Stop' : inDesktop ? 'Start' : 'Start Test'}</span>
            <span className="font-mono text-[11px] font-medium opacity-70">
              {config.hotkeyLabel}
            </span>
          </button>
        </div>
      </div>

      {!inDesktop && config.engineMode === 'key' && out && (
        <div className="ex-divider-t mt-3 pt-2.5">
          <div className="mb-1 text-[10.5px]" style={{color: 'var(--ex-muted)'}}>Live output preview</div>
          <div className="ex-field truncate rounded-lg px-3 py-1.5 font-mono text-[11.5px]" style={{color: 'var(--ex-mono-text)'}}>
            {out}
          </div>
        </div>
      )}
    </section>
  );
}
