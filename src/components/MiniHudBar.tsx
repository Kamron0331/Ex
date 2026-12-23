import {Maximize2, Play, Square} from 'lucide-react';
import {SpammerConfig} from '../types/spammer';
import {LiveRunnerState, formatCountdown} from '../utils/useLiveRunner';

interface MiniHudBarProps {
  title: string;
  profileName: string;
  config: SpammerConfig;
  runner: LiveRunnerState;
  watchdogEnabled: boolean;
  onExpand: () => void;
}

export function MiniHudBar({
  title,
  profileName,
  config,
  runner,
  watchdogEnabled,
  onExpand,
}: MiniHudBarProps) {
  const modeLabel =
    config.engineMode === 'clicker'
      ? `Click ${config.mouseButton} ×${config.clickType}`
      : config.keyMode === 'text'
        ? 'Text spam'
        : `Key ${config.keyLabel}`;

  return (
    <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-4 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="ex-display truncate text-[13.5px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
              {title}
            </span>
            <span className="truncate text-[10.5px]" style={{color: 'var(--ex-muted)'}}>
              {profileName} · {modeLabel}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
            <span className={runner.active ? 'text-emerald-400' : ''} style={!runner.active ? {color: 'var(--ex-muted)'} : undefined}>
              {runner.active ? 'Running' : 'Ready'}
            </span>
            <span style={{color: 'var(--ex-muted)'}}>·</span>
            <span style={{color: 'var(--ex-mono-text)'}}>
              {runner.count.toLocaleString()} ({runner.rate.toFixed(1)}/s)
            </span>
            {runner.remainingSec !== null && (
              <>
                <span style={{color: 'var(--ex-muted)'}}>·</span>
                <span style={{color: 'var(--ex-accent)'}}>
                  {formatCountdown(runner.remainingSec)} left
                </span>
              </>
            )}
            {watchdogEnabled && (
              <>
                <span style={{color: 'var(--ex-muted)'}}>·</span>
                <span className="text-emerald-400">Watchdog On</span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={runner.toggle}
          className={`flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-[12px] font-semibold whitespace-nowrap ${
            runner.active
              ? 'bg-zinc-100 text-zinc-950 transition-colors hover:bg-white'
              : 'ex-accent-btn'
          }`}
        >
          {runner.active ? (
            <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          ) : (
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          )}
          <span>{runner.active ? 'Stop' : 'Start'}</span>
          <span className="font-mono text-[10.5px] opacity-70">{config.hotkeyLabel}</span>
        </button>

        <button
          type="button"
          onClick={onExpand}
          aria-label="Expand full workspace"
          title="Expand full workspace"
          className="ex-btn-ghost flex h-9 items-center gap-1.5 rounded-lg px-3 text-[11.5px] font-medium whitespace-nowrap"
        >
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Expand</span>
        </button>
      </div>
    </div>
  );
}
