import {Eye, EyeOff, RotateCw, Send, Trash2, Volume2} from 'lucide-react';
import {useMemo, useState} from 'react';
import {WatchdogConfig} from '../types/spammer';
import {playChime} from '../utils/chime';
import {formatSessionDuration, validateDiscordWebhookUrl} from '../utils/discordWebhook';

export type WatchdogLogLevel = 'info' | 'warn' | 'error' | 'ok';

export interface WatchdogLogEntry {
  id: number;
  time: string;
  level: WatchdogLogLevel;
  text: string;
}

export interface WatchdogRuntimeSnapshot {
  restartCount: number;
  cooldownLeftSec: number | null;
  maxRestartsReached: boolean;
  sessionSec: number;
  elapsedSec: number;
  simState: 'idle' | 'running' | 'paused';
  scriptTitle: string;
}

interface WatchdogTabProps {
  watchdog: WatchdogConfig;
  runtime: WatchdogRuntimeSnapshot;
  logs: WatchdogLogEntry[];
  onChange: (patch: Partial<WatchdogConfig>) => void;
  onTestPing: () => Promise<{ok: boolean; message: string}>;
  onClearLogs: () => void;
  onOpenAhk?: () => void;
}

const HEARTBEAT_OPTIONS: Array<{value: WatchdogConfig['heartbeatMins']; label: string}> = [
  {value: 0, label: 'Off'},
  {value: 30, label: '30m'},
  {value: 60, label: '60m'},
  {value: 120, label: '120m'},
];

const LEVEL_LABELS: Record<WatchdogLogLevel, string> = {
  info: 'INFO',
  warn: 'WARN',
  error: 'ERR ',
  ok: 'OK  ',
};

export function WatchdogTab({
  watchdog,
  runtime,
  logs,
  onChange,
  onTestPing,
  onClearLogs,
  onOpenAhk,
}: WatchdogTabProps) {
  const [showWebhook, setShowWebhook] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ok: boolean; message: string} | null>(null);

  const webhookValidation = useMemo(
    () => validateDiscordWebhookUrl(watchdog.webhookUrl),
    [watchdog.webhookUrl]
  );

  const hasUrlInput = watchdog.webhookUrl.trim().length > 0;

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await onTestPing();
      setTestResult(res);
    } finally {
      setTesting(false);
    }
  };

  const clampInt = (raw: string, fallback: number, min: number, max: number) => {
    const n = Number.parseInt(raw, 10);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  };

  const stateLabel = !watchdog.enabled
    ? 'Disabled'
    : runtime.cooldownLeftSec !== null
      ? `Restarting in ${runtime.cooldownLeftSec}s`
      : runtime.maxRestartsReached
        ? 'Stopped (max restarts)'
        : runtime.simState === 'running'
          ? 'Monitoring active script'
          : 'Armed · waiting for script';

  const uptimeSec = runtime.sessionSec || runtime.elapsedSec;

  return (
    <div className="space-y-6 text-xs">
      {/* Master Watchdog Header & Live Metrics Row */}
      <section className="ex-panel-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 max-w-xl space-y-1">
            <h2 className="ex-display text-base font-semibold tracking-tight" style={{color: 'var(--ex-title-text)'}}>
              AFK crash watchdog
            </h2>
            <p className="text-[12.5px] leading-relaxed" style={{color: 'var(--ex-muted)'}}>
              Detects unexpected exits, error dialogs, and frozen AutoHotkey windows while you are away,
              restarts automatically, and posts updates to Discord.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <span className="text-[11.5px] font-medium whitespace-nowrap" style={{color: watchdog.enabled ? 'var(--ex-title-text)' : 'var(--ex-muted)'}}>
              {watchdog.enabled ? 'Enabled' : 'Disabled'}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={watchdog.enabled}
              aria-label="Toggle AFK crash watchdog"
              onClick={() => onChange({enabled: !watchdog.enabled})}
              className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors ${
                watchdog.enabled
                  ? 'border-[var(--ex-accent)] bg-[var(--ex-accent)]'
                  : 'border-white/[0.16] bg-white/[0.08]'
              }`}
            >
              <span
                className={`absolute top-0.5 h-4.5 w-4.5 rounded-full transition-transform ${
                  watchdog.enabled ? 'translate-x-5 bg-[#0a1019]' : 'translate-x-0.5 bg-zinc-300'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="ex-divider-t mt-4 grid grid-cols-2 gap-4 pt-4 sm:grid-cols-4">
          <div className="space-y-0.5">
            <div className="text-[11px]" style={{color: 'var(--ex-muted)'}}>Status</div>
            <div
              className={`truncate text-[12.5px] font-medium ${
                runtime.cooldownLeftSec !== null
                  ? 'text-amber-300'
                  : runtime.maxRestartsReached
                    ? 'text-rose-400'
                    : watchdog.enabled && runtime.simState === 'running'
                      ? 'text-emerald-400'
                      : ''
              }`}
              style={
                runtime.cooldownLeftSec === null && !runtime.maxRestartsReached && !(watchdog.enabled && runtime.simState === 'running')
                  ? {color: 'var(--ex-text)'}
                  : undefined
              }
            >
              {stateLabel}
            </div>
          </div>

          <div className="space-y-0.5">
            <div className="text-[11px]" style={{color: 'var(--ex-muted)'}}>Target script</div>
            <div className="flex items-center gap-2">
              <span className="truncate text-[12.5px] font-medium" style={{color: 'var(--ex-text)'}}>
                {runtime.scriptTitle || 'Macro Window'}
              </span>
              {onOpenAhk && (
                <button
                  type="button"
                  onClick={onOpenAhk}
                  className="shrink-0 text-[11px] font-medium underline decoration-white/25 underline-offset-2 transition-colors hover:decoration-current whitespace-nowrap"
                  style={{color: 'var(--ex-accent)'}}
                >
                  Open
                </button>
              )}
            </div>
          </div>

          <div className="space-y-0.5">
            <div className="text-[11px]" style={{color: 'var(--ex-muted)'}}>Restarts</div>
            <div className="font-mono text-[13px] font-semibold tabular-nums" style={{color: 'var(--ex-mono-text)'}}>
              {runtime.restartCount}
              <span className="font-normal" style={{color: 'var(--ex-muted)'}}>
                {' '}/ {watchdog.maxRestarts === 0 ? '∞' : watchdog.maxRestarts}
              </span>
            </div>
          </div>

          <div className="space-y-0.5">
            <div className="text-[11px]" style={{color: 'var(--ex-muted)'}}>Session uptime</div>
            <div className="font-mono text-[13px] font-semibold tabular-nums" style={{color: 'var(--ex-mono-text)'}}>
              {formatSessionDuration(uptimeSec)}
            </div>
          </div>
        </div>
      </section>

      {/* Recovery Rules + Discord Webhook Two-Column Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recovery Policy */}
        <section className="space-y-4">
          <div className="ex-divider-b pb-2">
            <h3 className="ex-display text-[13.5px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
              Recovery rules
            </h3>
            <p className="text-[11.5px]" style={{color: 'var(--ex-muted)'}}>
              Control when ExpieTask attempts an automatic restart and how long it waits.
            </p>
          </div>

          <div className="space-y-2.5">
            <label className="flex cursor-pointer items-center gap-2.5 text-[12.5px]" style={{color: 'var(--ex-text)'}}>
              <input
                type="checkbox"
                checked={watchdog.autoRestartOnCrash}
                onChange={(e) => onChange({autoRestartOnCrash: e.target.checked})}
                className="ex-check"
              />
              Auto-restart on crash or unexpected exit
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 text-[12.5px]" style={{color: 'var(--ex-text)'}}>
              <input
                type="checkbox"
                checked={watchdog.autoRestartOnFreeze}
                onChange={(e) => onChange({autoRestartOnFreeze: e.target.checked})}
                className="ex-check"
              />
              Auto-restart when script window freezes
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3 pt-1">
            <label className="space-y-1.5">
              <span className="block text-[11px] font-medium" style={{color: 'var(--ex-muted)'}}>
                Freeze timeout
              </span>
              <div className="ex-field flex h-9 items-center rounded-lg px-2.5">
                <input
                  type="number"
                  min={5}
                  max={300}
                  value={watchdog.freezeTimeoutSec}
                  onChange={(e) =>
                    onChange({freezeTimeoutSec: clampInt(e.target.value, watchdog.freezeTimeoutSec, 5, 300)})
                  }
                  className="no-spin w-full bg-transparent font-mono text-xs tabular-nums outline-none"
                  style={{color: 'var(--ex-mono-text)'}}
                />
                <span className="text-[10.5px]" style={{color: 'var(--ex-muted)'}}>s</span>
              </div>
            </label>

            <label className="space-y-1.5">
              <span className="block text-[11px] font-medium" style={{color: 'var(--ex-muted)'}}>
                Cooldown
              </span>
              <div className="ex-field flex h-9 items-center rounded-lg px-2.5">
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={watchdog.cooldownSec}
                  onChange={(e) =>
                    onChange({cooldownSec: clampInt(e.target.value, watchdog.cooldownSec, 1, 120)})
                  }
                  className="no-spin w-full bg-transparent font-mono text-xs tabular-nums outline-none"
                  style={{color: 'var(--ex-mono-text)'}}
                />
                <span className="text-[10.5px]" style={{color: 'var(--ex-muted)'}}>s</span>
              </div>
            </label>

            <label className="space-y-1.5">
              <span className="block text-[11px] font-medium" style={{color: 'var(--ex-muted)'}}>
                Max restarts
              </span>
              <div className="ex-field flex h-9 items-center rounded-lg px-2.5">
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={watchdog.maxRestarts}
                  onChange={(e) =>
                    onChange({maxRestarts: clampInt(e.target.value, watchdog.maxRestarts, 0, 100)})
                  }
                  className="no-spin w-full bg-transparent font-mono text-xs tabular-nums outline-none"
                  style={{color: 'var(--ex-mono-text)'}}
                />
                <span className="text-[10.5px]" style={{color: 'var(--ex-muted)'}}>0=∞</span>
              </div>
            </label>
          </div>
        </section>

        {/* Discord Webhook Alerts */}
        <section className="space-y-4">
          <div className="ex-divider-b flex items-end justify-between gap-2 pb-2">
            <div>
              <h3 className="ex-display text-[13.5px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
                Discord webhook alerts
              </h3>
              <p className="text-[11.5px]" style={{color: 'var(--ex-muted)'}}>
                Stored locally on this device only. Supports official HTTPS Discord webhooks.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <input
                  type={showWebhook ? 'text' : 'password'}
                  value={watchdog.webhookUrl}
                  onChange={(e) => {
                    setTestResult(null);
                    onChange({webhookUrl: e.target.value});
                  }}
                  placeholder="https://discord.com/api/webhooks/..."
                  spellCheck={false}
                  autoComplete="off"
                  className="ex-field h-9 w-full rounded-lg pl-3 pr-9 font-mono text-[11.5px] outline-none placeholder:text-zinc-500"
                  style={{color: 'var(--ex-mono-text)'}}
                />
                <button
                  type="button"
                  onClick={() => setShowWebhook((v) => !v)}
                  aria-label={showWebhook ? 'Hide webhook URL' : 'Show webhook URL'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 transition-colors hover:bg-white/10"
                  style={{color: 'var(--ex-muted)'}}
                >
                  {showWebhook ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
              <button
                type="button"
                disabled={testing || !webhookValidation.ok}
                onClick={() => void handleTest()}
                className="ex-accent-btn flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-[11.5px] font-semibold whitespace-nowrap disabled:opacity-40"
              >
                {testing ? (
                  <RotateCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {testing ? 'Sending…' : 'Test ping'}
              </button>
            </div>

            {(hasUrlInput || testResult) && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                {hasUrlInput && (
                  <span className={webhookValidation.ok ? 'text-emerald-400' : 'text-amber-300'}>
                    {webhookValidation.ok ? 'Valid Discord webhook URL' : webhookValidation.reason}
                  </span>
                )}
                {testResult && (
                  <span className={testResult.ok ? 'text-emerald-400' : 'text-rose-400'}>
                    {testResult.message}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="space-y-3 pt-1">
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[12px]" style={{color: 'var(--ex-text)'}}>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={watchdog.alertOnCrash}
                  onChange={(e) => onChange({alertOnCrash: e.target.checked})}
                  className="ex-check"
                />
                Crash / error dialog
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={watchdog.alertOnRestart}
                  onChange={(e) => onChange({alertOnRestart: e.target.checked})}
                  className="ex-check"
                />
                Auto-restart event
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={watchdog.alertOnMaxRestarts}
                  onChange={(e) => onChange({alertOnMaxRestarts: e.target.checked})}
                  className="ex-check"
                />
                Max restarts reached
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={watchdog.alertOnManual}
                  onChange={(e) => onChange({alertOnManual: e.target.checked})}
                  className="ex-check"
                />
                Manual start / stop
              </label>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-[11.5px]" style={{color: 'var(--ex-muted)'}}>
                Periodic heartbeat ping
              </span>
              <div className="ex-seg-track flex items-center gap-0.5 rounded-lg p-0.5">
                {HEARTBEAT_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChange({heartbeatMins: opt.value})}
                    className={`h-7 rounded-md px-2.5 text-[11px] font-medium tabular-nums transition-colors whitespace-nowrap ${
                      watchdog.heartbeatMins === opt.value
                        ? 'ex-seg-active'
                        : 'ex-muted-btn'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="ex-divider-t flex flex-wrap items-center justify-between gap-2 pt-3">
              <label className="flex cursor-pointer items-center gap-2 text-[12px]" style={{color: 'var(--ex-text)'}}>
                <input
                  type="checkbox"
                  checked={Boolean(watchdog.soundAlert)}
                  onChange={(e) => onChange({soundAlert: e.target.checked})}
                  className="ex-check"
                />
                <span>Play chime on crash, cap, or timer stop</span>
              </label>
              <button
                type="button"
                onClick={() => playChime('warn')}
                className="ex-btn-ghost flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-medium whitespace-nowrap"
              >
                <Volume2 className="h-3 w-3" aria-hidden="true" />
                Test chime
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Session Activity Log */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <h3 className="ex-display text-[13.5px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
              Session activity log
            </h3>
            <span className="font-mono text-[11px] tabular-nums" style={{color: 'var(--ex-muted)'}}>
              {logs.length} / 20 events
            </span>
          </div>
          <button
            type="button"
            onClick={onClearLogs}
            disabled={logs.length === 0}
            className="ex-btn-ghost flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-medium disabled:opacity-40 whitespace-nowrap"
          >
            <Trash2 className="h-3 w-3" aria-hidden="true" />
            Clear log
          </button>
        </div>

        <div className="ex-scroll ex-panel-surface h-44 overflow-y-auto px-4 py-3 font-mono text-[11.5px] leading-relaxed">
          {logs.length === 0 ? (
            <div className="flex h-full items-center justify-center text-center text-[12px] font-sans" style={{color: 'var(--ex-muted)'}}>
              No watchdog events in this session yet. Send a test ping above or launch an AutoHotkey script.
            </div>
          ) : (
            <div className="space-y-1">
              {logs.map((entry) => (
                <div
                  key={entry.id}
                  className={`flex items-baseline gap-3 ${
                    entry.level === 'error'
                      ? 'text-rose-400'
                      : entry.level === 'warn'
                        ? 'text-amber-300'
                        : entry.level === 'ok'
                          ? 'text-emerald-400'
                          : ''
                  }`}
                  style={entry.level === 'info' ? {color: 'var(--ex-text)'} : undefined}
                >
                  <span className="shrink-0 tabular-nums" style={{color: 'var(--ex-muted)'}}>
                    {entry.time}
                  </span>
                  <span className="shrink-0 text-[10.5px] font-semibold tracking-wider opacity-85">
                    {LEVEL_LABELS[entry.level]}
                  </span>
                  <span className="min-w-0 break-words">{entry.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
