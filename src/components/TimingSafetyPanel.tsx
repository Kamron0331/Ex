import {AntiAfkKey, SpammerConfig, totalIntervalMs} from '../types/spammer';

interface TimingSafetyPanelProps {
  config: SpammerConfig;
  onPatch: (patch: Partial<SpammerConfig>) => void;
}

const TIMER_PRESETS = [
  {mins: 0, label: 'Off'},
  {mins: 15, label: '15m'},
  {mins: 30, label: '30m'},
  {mins: 60, label: '1h'},
  {mins: 120, label: '2h'},
];

export function TimingSafetyPanel({config, onPatch}: TimingSafetyPanelProps) {
  const jitter = Math.max(0, Math.min(50, config.jitterPct ?? 0));
  const stopMins = Math.max(0, Math.min(1440, config.stopAfterMins ?? 0));
  const afkOn = Boolean(config.antiAfkEnabled);
  const afkMins = Math.max(1, Math.min(180, config.antiAfkIntervalMins ?? 12));
  const afkKey: AntiAfkKey = config.antiAfkKey || 'space';

  const baseMs = totalIntervalMs(config);
  const spread = baseMs * (jitter / 100);
  const minMs = Math.max(1, Math.round(baseMs - spread));
  const maxMs = Math.max(minMs, Math.round(baseMs + spread));

  return (
    <div className="space-y-4">
      {/* Randomized Jitter */}
      <label className="block space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-[11.5px]">
          <span className="font-medium" style={{color: 'var(--ex-muted)'}}>
            Timing jitter (random ±%)
          </span>
          <span className="font-mono tabular-nums" style={{color: 'var(--ex-mono-text)'}}>
            {jitter === 0 ? 'Off (fixed)' : `±${jitter}% · ${minMs}–${maxMs} ms`}
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={50}
          step={1}
          value={jitter}
          onChange={(e) => onPatch({jitterPct: Number(e.target.value)})}
          aria-label="Timing jitter percentage"
          className="studio-range w-full"
        />
      </label>

      {/* Overnight Stop Timer */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11.5px] font-medium" style={{color: 'var(--ex-muted)'}}>
            Stop after timer
          </span>
          <div className="ex-seg-track flex items-center gap-0.5 rounded-lg p-0.5 text-[10.5px]">
            {TIMER_PRESETS.map((p) => (
              <button
                key={p.mins}
                type="button"
                onClick={() => onPatch({stopAfterMins: p.mins})}
                className={`h-6 rounded-md px-2 font-medium tabular-nums whitespace-nowrap ${
                  stopMins === p.mins ? 'ex-seg-active' : 'ex-muted-btn'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="ex-field flex h-9 w-28 items-center gap-1.5 rounded-lg px-3">
            <input
              type="number"
              min={0}
              max={1440}
              value={stopMins}
              onChange={(e) =>
                onPatch({stopAfterMins: Math.max(0, Math.min(1440, Math.round(Number(e.target.value) || 0)))})
              }
              aria-label="Stop after minutes"
              className="no-spin w-full bg-transparent font-mono text-xs tabular-nums outline-none"
              style={{color: 'var(--ex-mono-text)'}}
            />
            <span className="text-[10.5px]" style={{color: 'var(--ex-muted)'}}>min</span>
          </div>
          <span className="text-[11px]" style={{color: 'var(--ex-muted)'}}>
            {stopMins === 0 ? 'Runs until you press Stop' : `Auto-stops after ${stopMins} min`}
          </span>
        </div>
      </div>

      {/* Anti-AFK Nudge */}
      <div className="ex-divider-t space-y-2.5 pt-3.5">
        <label className="flex cursor-pointer items-center justify-between gap-3">
          <div>
            <span className="block text-[12px] font-medium" style={{color: 'var(--ex-title-text)'}}>
              Anti-AFK nudge
            </span>
            <span className="block text-[10.5px]" style={{color: 'var(--ex-muted)'}}>
              Prevents Roblox&apos;s 20-minute idle kick while running.
            </span>
          </div>
          <input
            type="checkbox"
            checked={afkOn}
            onChange={(e) => onPatch({antiAfkEnabled: e.target.checked})}
            className="ex-check"
          />
        </label>

        {afkOn && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="block text-[11px]" style={{color: 'var(--ex-muted)'}}>
                Every
              </span>
              <div className="ex-field flex h-9 items-center gap-1.5 rounded-lg px-3">
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={afkMins}
                  onChange={(e) =>
                    onPatch({antiAfkIntervalMins: Math.max(1, Math.min(180, Math.round(Number(e.target.value) || 12)))})
                  }
                  aria-label="Anti-AFK interval minutes"
                  className="no-spin w-full bg-transparent font-mono text-xs tabular-nums outline-none"
                  style={{color: 'var(--ex-mono-text)'}}
                />
                <span className="text-[10.5px]" style={{color: 'var(--ex-muted)'}}>min</span>
              </div>
            </label>

            <label className="space-y-1">
              <span className="block text-[11px]" style={{color: 'var(--ex-muted)'}}>
                Nudge action
              </span>
              <select
                value={afkKey}
                onChange={(e) => onPatch({antiAfkKey: e.target.value as AntiAfkKey})}
                aria-label="Anti-AFK nudge action"
                className="ex-field ex-select h-9 w-full rounded-lg px-3 text-xs outline-none"
              >
                <option value="space" className="ex-option-dark">Jump (Space tap)</option>
                <option value="w-tap" className="ex-option-dark">Micro step (W tap)</option>
                <option value="jump-combo" className="ex-option-dark">Jump + camera turn</option>
              </select>
            </label>
          </div>
        )}
      </div>
    </div>
  );
}
