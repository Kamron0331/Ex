import {Play, RotateCcw, Square} from 'lucide-react';
import {SpammerConfig} from '../types/spammer';
import {LiveRunnerState, formatCountdown} from '../utils/useLiveRunner';

interface LiveTesterPanelProps {
  config: SpammerConfig;
  runner: LiveRunnerState;
}

export function LiveTesterPanel({config, runner}: LiveTesterPanelProps) {
  const {active, count, rate, pulse, out, remainingSec, lastAfkNote, inDesktop, toggle, reset} = runner;

  const statusText = active
    ? inDesktop
      ? config.engineMode === 'clicker'
        ? `Clicking ${config.mouseButton} ×${config.clickType} (OS)`
        : 'Spamming keys (OS)'
      : config.engineMode === 'clicker'
        ? `Clicking ${config.mouseButton} ×${config.clickType}`
        : 'Spamming keys'
    : 'Ready';

  const jitterPct = config.jitterPct ?? 0;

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
              {jitterPct > 0 && (
                <span className="ml-1.5 text-[10.5px] font-normal" style={{color: 'var(--ex-muted)'}}>
                  ±{jitterPct}%
                </span>
              )}
            </div>
          </div>

          {remainingSec !== null && (
            <div className="space-y-0.5">
              <div className="text-[11px]" style={{color: 'var(--ex-muted)'}}>Time left</div>
              <div className="font-mono text-[15px] font-semibold tabular-nums" style={{color: 'var(--ex-accent)'}}>
                {formatCountdown(remainingSec)}
              </div>
            </div>
          )}
        </div>

        {/* Transport buttons */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={reset}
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

      {lastAfkNote && (
        <div className="ex-divider-t mt-3 pt-2 text-[11px]" style={{color: 'var(--ex-accent)'}}>
          {lastAfkNote}
        </div>
      )}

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
