import {
  Check,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FolderOpen,
  Monitor,
  MonitorUp,
  Pause,
  Play,
  RotateCw,
  Square,
} from 'lucide-react';
import {
  ChangeEvent,
  MutableRefObject,
  RefObject,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AHK_SAMPLES,
  AhkActionKind,
  buildAhkInspectorReport,
  parseAhkScript,
} from '../data/ahkParser';
import {
  AhkClipRect,
  isDesktopApp,
  launchNativeAhk,
  pollNativeAhk,
  setNativeAhkDockVisible,
  setNativeAhkDocked,
  stopNativeAhk,
  updateNativeAhkDockRect,
} from '../desktop/bridge';
import {generateAhkScript, triggerFileDownload} from '../generators/windowsGenerators';
import {DEFAULT_WATCHDOG_CONFIG, SpammerConfig, WatchdogConfig} from '../types/spammer';
import {playChime} from '../utils/chime';
import {
  DiscordEmbedField,
  formatSessionDuration,
  sendDiscordWebhook,
} from '../utils/discordWebhook';
import {MacroBuilder, SnippetShelf} from './MacroBuilder';
import {WatchdogLogEntry, WatchdogLogLevel, WatchdogRuntimeSnapshot} from './WatchdogTab';

export interface AhkWatchdogActions {
  testPing: () => Promise<{ok: boolean; message: string}>;
  clearLogs: () => void;
}

export interface NativeMonitorFrame {
  width: number;
  height: number;
  detailsOpen: boolean;
}

interface AhkPanelProps {
  config: SpammerConfig;
  profileName?: string;
  scriptName?: string;
  isActive?: boolean;
  scrollContainerRef?: RefObject<HTMLDivElement | null>;
  onScriptNameChange?: (name: string) => void;
  onPatch: (patch: Partial<SpammerConfig>) => void;
  onExpandedChange?: (expanded: boolean) => void;
  onNativeFrameChange?: (frame: NativeMonitorFrame | null) => void;
  onOpenWatchdog?: () => void;
  onWatchdogSync?: (snapshot: WatchdogRuntimeSnapshot, logs: WatchdogLogEntry[]) => void;
  watchdogActionsRef?: MutableRefObject<AhkWatchdogActions | null>;
}

type DetailsTab = 'code' | 'hotkeys' | 'inspect' | 'ahkPath';

const DISCORD_COLORS = {
  crash: 0xe11d48,
  restart: 0x10b981,
  cap: 0xd97706,
  info: 0x5ea8ff,
};

const WEBHOOK_THROTTLE_MS = 3000;
const MAX_WATCHDOG_LOGS = 20;

function formatElapsed(sec: number): string {
  return formatSessionDuration(sec);
}

function nowLogTime(): string {
  const d = new Date();
  return d.toTimeString().slice(0, 8);
}

function fitNativeCssSize(physW: number, physH: number): {width: number; height: number} | null {
  if (physW < 80 || physH < 60) return null;
  const dpr = window.devicePixelRatio || 1;
  const cssW = Math.round(physW / dpr);
  const cssH = Math.round(physH / dpr);
  const maxW = Math.max(360, (window.screen?.availWidth || 1280) - 96);
  const maxH = Math.max(260, (window.screen?.availHeight || 720) - 260);
  return {
    width: Math.min(maxW, Math.max(240, cssW)),
    height: Math.min(maxH, Math.max(160, cssH)),
  };
}

export function AhkPanel({
  config,
  profileName,
  scriptName,
  isActive = true,
  scrollContainerRef,
  onScriptNameChange,
  onPatch,
  onExpandedChange,
  onNativeFrameChange,
  onOpenWatchdog,
  onWatchdogSync,
  watchdogActionsRef,
}: AhkPanelProps) {
  const inDesktop = isDesktopApp();
  const fileRef = useRef<HTMLInputElement>(null);
  const monitorGlassRef = useRef<HTMLDivElement>(null);
  const bezelScrollRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);
  const noteTimerRef = useRef<number | null>(null);
  const cooldownTimerRef = useRef<number | null>(null);
  const logIdRef = useRef(1);

  const [ahkView, setAhkView] = useState<'script' | 'macro'>('script');
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [detailsTab, setDetailsTab] = useState<DetailsTab>('code');
  const [docked, setDocked] = useState(true);
  const [simState, setSimState] = useState<'idle' | 'running' | 'paused'>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [sessionSec, setSessionSec] = useState(0);
  const [copied, setCopied] = useState(false);
  const [statusNote, setStatusNote] = useState('');
  const [nativeHasWindow, setNativeHasWindow] = useState(false);
  const [nativePid, setNativePid] = useState(0);
  const [nativeSize, setNativeSize] = useState<{width: number; height: number} | null>(null);

  // Watchdog runtime state
  const [restartCount, setRestartCount] = useState(0);
  const [cooldownLeftSec, setCooldownLeftSec] = useState<number | null>(null);
  const [maxRestartsReached, setMaxRestartsReached] = useState(false);
  const [watchdogLogs, setWatchdogLogs] = useState<WatchdogLogEntry[]>([]);

  const watchdog = useMemo<WatchdogConfig>(
    () => ({...DEFAULT_WATCHDOG_CONFIG, ...(config.watchdog || {})}),
    [config.watchdog]
  );

  const deferredScript = useDeferredValue(config.ahkScript);
  const parsed = useMemo(() => parseAhkScript(deferredScript), [deferredScript]);
  const displayTitle =
    parsed.guiTitle || (scriptName ? scriptName.replace(/\.(ahk|txt)$/i, '') : 'Macro Window');

  // Mutable refs so polling/timer callbacks always read fresh state without restarting intervals
  const watchdogRef = useRef(watchdog);
  const configRef = useRef(config);
  const displayTitleRef = useRef(displayTitle);
  const profileNameRef = useRef(profileName || 'Default');
  profileNameRef.current = profileName || 'Default';
  const intentionalStopRef = useRef(true);
  const sessionStartMsRef = useRef<number | null>(null);
  const restartCountRef = useRef(0);
  const freezeStartMsRef = useRef<number | null>(null);
  const lastWebhookAtRef = useRef(0);
  const lastHeartbeatAtRef = useRef(0);
  const lastErrorDialogRef = useRef('');
  const handlingFailureRef = useRef(false);

  useEffect(() => {
    watchdogRef.current = watchdog;
  }, [watchdog]);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  useEffect(() => {
    displayTitleRef.current = displayTitle;
  }, [displayTitle]);

  const appendLog = useCallback((level: WatchdogLogLevel, text: string) => {
    const entry: WatchdogLogEntry = {
      id: logIdRef.current++,
      time: nowLogTime(),
      level,
      text,
    };
    setWatchdogLogs((prev) => [entry, ...prev].slice(0, MAX_WATCHDOG_LOGS));
  }, []);

  const flashNote = useCallback((msg: string, ms = 2400) => {
    setStatusNote(msg);
    if (noteTimerRef.current !== null) window.clearTimeout(noteTimerRef.current);
    if (ms > 0) {
      noteTimerRef.current = window.setTimeout(() => {
        setStatusNote((prev) => (prev === msg ? '' : prev));
      }, ms);
    }
  }, []);

  const clearCooldown = useCallback(() => {
    if (cooldownTimerRef.current !== null) {
      window.clearInterval(cooldownTimerRef.current);
      cooldownTimerRef.current = null;
    }
    setCooldownLeftSec(null);
  }, []);

  useEffect(() => {
    return () => {
      if (noteTimerRef.current !== null) window.clearTimeout(noteTimerRef.current);
      clearCooldown();
    };
  }, [clearCooldown]);

  useEffect(() => {
    onExpandedChange?.(true);
  }, [onExpandedChange]);

  // Tell App.tsx to auto-size the outer shell and OS window tightly around the real AHK window
  useEffect(() => {
    if (
      isActive &&
      ahkView === 'script' &&
      inDesktop &&
      docked &&
      simState !== 'idle' &&
      nativeHasWindow &&
      nativeSize
    ) {
      onNativeFrameChange?.({
        width: nativeSize.width,
        height: nativeSize.height,
        detailsOpen,
      });
    } else {
      onNativeFrameChange?.(null);
    }
  }, [
    isActive,
    ahkView,
    inDesktop,
    docked,
    simState,
    nativeHasWindow,
    nativeSize,
    detailsOpen,
    onNativeFrameChange,
  ]);

  useEffect(() => {
    return () => {
      onNativeFrameChange?.(null);
    };
  }, [onNativeFrameChange]);

  const getDockRect = useCallback(() => {
    const el = monitorGlassRef.current;
    if (!el) return {x: 40, y: 120, width: 640, height: 360};
    const r = el.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const x = Math.round(r.left * dpr);
    const y = Math.round(r.top * dpr);
    const width = Math.max(120, Math.round(r.width * dpr));
    const height = Math.max(90, Math.round(r.height * dpr));
    return {x, y, width, height};
  }, []);

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startTimer = useCallback(() => {
    stopTimer();
    timerRef.current = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
      if (sessionStartMsRef.current !== null) {
        setSessionSec(Math.floor((Date.now() - sessionStartMsRef.current) / 1000));
      }
    }, 1000);
  }, [stopTimer]);

  useEffect(() => stopTimer, [stopTimer]);

  const resetNativeState = useCallback(
    (preserveSession = false) => {
      stopTimer();
      setSimState('idle');
      setNativeHasWindow(false);
      setNativePid(0);
      setNativeSize(null);
      setElapsedSec(0);
      freezeStartMsRef.current = null;
      if (!preserveSession) {
        sessionStartMsRef.current = null;
        setSessionSec(0);
      }
    },
    [stopTimer]
  );

  const markIntentionalStop = useCallback(() => {
    intentionalStopRef.current = true;
    handlingFailureRef.current = false;
    freezeStartMsRef.current = null;
    clearCooldown();
    setMaxRestartsReached(false);
  }, [clearCooldown]);

  const sendAlert = useCallback(
    async (
      title: string,
      description: string,
      color: number,
      fields: DiscordEmbedField[] = [],
      bypassThrottle = false
    ): Promise<{ok: boolean; message: string}> => {
      const wd = watchdogRef.current;
      if (!wd.webhookUrl.trim()) {
        return {ok: false, message: 'No Discord webhook URL set'};
      }
      const now = Date.now();
      if (!bypassThrottle && now - lastWebhookAtRef.current < WEBHOOK_THROTTLE_MS) {
        appendLog('warn', `Skipped Discord alert (throttled): ${title}`);
        return {ok: false, message: 'Throttled'};
      }
      lastWebhookAtRef.current = now;
      const res = await sendDiscordWebhook(wd.webhookUrl, {
        title,
        description,
        color,
        fields,
        footer: `ExpieTask · ${displayTitleRef.current}`,
      });
      if (res.ok) {
        appendLog('ok', `Discord: ${title}`);
      } else {
        appendLog('error', `Discord failed: ${res.message}`);
      }
      return res;
    },
    [appendLog]
  );

  const getCurrentUptimeText = useCallback(() => {
    if (sessionStartMsRef.current === null) return '00:00';
    return formatSessionDuration((Date.now() - sessionStartMsRef.current) / 1000);
  }, []);

  const handleUnexpectedFailureRef = useRef<
    (kind: 'exit' | 'freeze', reason: string, detail?: string) => void
  >(() => {});

  const performAutoRelaunch = useCallback(async () => {
    if (intentionalStopRef.current) {
      handlingFailureRef.current = false;
      return;
    }
    const wd = watchdogRef.current;
    const cfg = configRef.current;
    const nextCount = restartCountRef.current + 1;
    restartCountRef.current = nextCount;
    setRestartCount(nextCount);
    setDocked(true);
    setNativeHasWindow(false);
    setNativeSize(null);
    setElapsedSec(0);
    lastErrorDialogRef.current = '';
    freezeStartMsRef.current = null;
    setStatusNote(`Watchdog restarting (#${nextCount})…`);

    const st = await launchNativeAhk(
      cfg.ahkScript,
      cfg.ahkExePath,
      getDockRect(),
      cfg.ahkScriptPath || ''
    );

    if (intentionalStopRef.current) {
      await stopNativeAhk();
      resetNativeState(false);
      handlingFailureRef.current = false;
      return;
    }

    if (st && st.alive) {
      setSimState('running');
      setNativeHasWindow(st.hasWindow);
      setNativePid(st.pid);
      if (st.hasWindow && st.winWidth >= 80 && st.winHeight >= 60) {
        setNativeSize(fitNativeCssSize(st.winWidth, st.winHeight));
      }
      startTimer();
      lastHeartbeatAtRef.current = Date.now();
      handlingFailureRef.current = false;
      setStatusNote(`Restarted by watchdog (#${nextCount})`);
      appendLog('ok', `Restart #${nextCount} launched (PID ${st.pid})`);
      if (wd.alertOnRestart) {
        void sendAlert(
          'Macro auto-restarted',
          `${displayTitleRef.current} is back up after an unexpected stop.`,
          DISCORD_COLORS.restart,
          [
            {
              name: 'Restart',
              value: wd.maxRestarts > 0 ? `${nextCount} / ${wd.maxRestarts}` : `${nextCount}`,
              inline: true,
            },
            {name: 'Session uptime', value: getCurrentUptimeText(), inline: true},
          ]
        );
      }
    } else {
      resetNativeState(true);
      handlingFailureRef.current = false;
      const errMsg = st?.message || 'AutoHotkey failed to relaunch';
      appendLog('error', `Restart #${nextCount} failed: ${errMsg}`);
      handleUnexpectedFailureRef.current('exit', 'Relaunch failed', errMsg);
    }
  }, [appendLog, getCurrentUptimeText, getDockRect, resetNativeState, sendAlert, startTimer]);

  const handleUnexpectedFailure = useCallback(
    (kind: 'exit' | 'freeze', reason: string, detail = '') => {
      if (intentionalStopRef.current || handlingFailureRef.current) return;
      const wd = watchdogRef.current;
      if (!wd.enabled) return;

      handlingFailureRef.current = true;
      clearCooldown();

      const capHit = wd.maxRestarts > 0 && restartCountRef.current >= wd.maxRestarts;
      const shouldRestart =
        !capHit && (kind === 'freeze' ? wd.autoRestartOnFreeze : wd.autoRestartOnCrash);

      const fields: DiscordEmbedField[] = [
        {name: 'Reason', value: reason, inline: true},
        {name: 'Session uptime', value: getCurrentUptimeText(), inline: true},
        {
          name: 'Restarts',
          value:
            wd.maxRestarts > 0
              ? `${restartCountRef.current} / ${wd.maxRestarts}`
              : `${restartCountRef.current}`,
          inline: true,
        },
      ];
      if (detail) {
        fields.push({name: 'Details', value: detail.slice(0, 450), inline: false});
      }

      if (capHit) {
        setMaxRestartsReached(true);
        handlingFailureRef.current = false;
        const msg = `Stopped — max restarts reached (${restartCountRef.current}/${wd.maxRestarts})`;
        setStatusNote(msg);
        appendLog('error', msg);
        if (wd.soundAlert) playChime('stop');
        if (wd.alertOnMaxRestarts) {
          void sendAlert(
            'Watchdog stopped (max restarts)',
            `${displayTitleRef.current} hit the configured restart limit and will stay stopped.`,
            DISCORD_COLORS.cap,
            fields
          );
        }
        return;
      }

      if (wd.soundAlert) playChime('warn');

      if (wd.alertOnCrash) {
        void sendAlert(
          kind === 'freeze' ? 'Macro window froze' : 'Macro exited unexpectedly',
          shouldRestart
            ? `${displayTitleRef.current} stopped. Auto-restart in ${wd.cooldownSec}s.`
            : `${displayTitleRef.current} stopped. Auto-restart is disabled.`,
          DISCORD_COLORS.crash,
          fields
        );
      }

      if (!shouldRestart) {
        handlingFailureRef.current = false;
        setStatusNote(`Watchdog: ${reason}`);
        return;
      }

      let left = Math.max(1, wd.cooldownSec);
      setCooldownLeftSec(left);
      setStatusNote(`Restarting in ${left}s… (Stop to cancel)`);
      appendLog('warn', `Auto-restart queued in ${left}s (${reason})`);

      cooldownTimerRef.current = window.setInterval(() => {
        if (intentionalStopRef.current) {
          clearCooldown();
          handlingFailureRef.current = false;
          return;
        }
        left -= 1;
        if (left <= 0) {
          clearCooldown();
          void performAutoRelaunch();
        } else {
          setCooldownLeftSec(left);
          setStatusNote(`Restarting in ${left}s… (Stop to cancel)`);
        }
      }, 1000);
    },
    [appendLog, clearCooldown, getCurrentUptimeText, performAutoRelaunch, sendAlert]
  );

  useEffect(() => {
    handleUnexpectedFailureRef.current = handleUnexpectedFailure;
  }, [handleUnexpectedFailure]);

  // Poll the running AutoHotkey process and capture its real window dimensions + watchdog signals
  useEffect(() => {
    if (!inDesktop || simState === 'idle') return;
    let inFlight = false;
    let cancelled = false;
    const id = window.setInterval(async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const st = await pollNativeAhk();
        if (cancelled || !st) return;
        setNativeHasWindow(st.hasWindow);
        setNativePid(st.pid);
        if (st.hasWindow && st.winWidth >= 80 && st.winHeight >= 60) {
          const fitted = fitNativeCssSize(st.winWidth, st.winHeight);
          if (fitted) {
            setNativeSize((prev) =>
              prev && prev.width === fitted.width && prev.height === fitted.height ? prev : fitted
            );
          }
        }
        if (st.message) setStatusNote(st.message);

        const wd = watchdogRef.current;
        const errDialog = (st.errorDialogText || '').trim();
        const isNewDialog = Boolean(errDialog && errDialog !== lastErrorDialogRef.current);
        if (isNewDialog) {
          lastErrorDialogRef.current = errDialog;
          if (wd.enabled) {
            appendLog('error', `Error dialog: ${errDialog.slice(0, 120)}`);
          }
          // If process is still open waiting on an AHK error dialog, alert immediately without duplicating exit alerts
          if (st.alive && wd.enabled && wd.alertOnCrash && !intentionalStopRef.current) {
            void sendAlert(
              'AutoHotkey error dialog',
              `${displayTitleRef.current} raised an error dialog and may be waiting for input.`,
              DISCORD_COLORS.crash,
              [
                {name: 'Dialog text', value: errDialog.slice(0, 450), inline: false},
                {name: 'Session uptime', value: getCurrentUptimeText(), inline: true},
              ]
            );
          }
        }

        // Freeze detection while alive
        if (st.alive && st.hasWindow && wd.enabled && !intentionalStopRef.current) {
          if (st.windowHung) {
            if (freezeStartMsRef.current === null) {
              freezeStartMsRef.current = Date.now();
              appendLog('warn', 'Window stopped responding…');
            } else {
              const hungSec = (Date.now() - freezeStartMsRef.current) / 1000;
              if (hungSec >= wd.freezeTimeoutSec && wd.autoRestartOnFreeze) {
                freezeStartMsRef.current = null;
                appendLog('error', `Window frozen for ${Math.round(hungSec)}s — restarting`);
                await stopNativeAhk();
                resetNativeState(true);
                handleUnexpectedFailureRef.current(
                  'freeze',
                  `Window frozen (${Math.round(hungSec)}s)`,
                  errDialog
                );
                return;
              }
            }
          } else {
            freezeStartMsRef.current = null;
          }
        } else if (!st.windowHung) {
          freezeStartMsRef.current = null;
        }

        if (!st.alive) {
          const wasIntentional = intentionalStopRef.current;
          resetNativeState(wd.enabled && !wasIntentional);
          if (wd.enabled && !wasIntentional) {
            const exitCode = typeof st.exitCode === 'number' ? st.exitCode : null;
            const reason = errDialog
              ? 'Error dialog / crash'
              : exitCode !== null && exitCode !== 0
                ? `Exit code ${exitCode}`
                : 'Process exited';
            appendLog('error', `${reason}${errDialog ? ` — ${errDialog.slice(0, 90)}` : ''}`);
            handleUnexpectedFailureRef.current('exit', reason, errDialog);
          }
        }
      } finally {
        inFlight = false;
      }
    }, 320);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [inDesktop, simState, resetNativeState, appendLog, sendAlert, getCurrentUptimeText]);

  // Periodic Discord heartbeat while running
  useEffect(() => {
    if (!inDesktop || simState !== 'running' || !watchdog.enabled || watchdog.heartbeatMins <= 0) {
      return;
    }
    const intervalMs = watchdog.heartbeatMins * 60_000;
    const id = window.setInterval(() => {
      if (intentionalStopRef.current) return;
      const now = Date.now();
      if (now - lastHeartbeatAtRef.current >= intervalMs) {
        lastHeartbeatAtRef.current = now;
        void sendAlert(
          'Watchdog heartbeat',
          `${displayTitleRef.current} is still running smoothly.`,
          DISCORD_COLORS.info,
          [
            {name: 'Profile', value: profileNameRef.current || 'Default', inline: true},
            {name: 'Session uptime', value: getCurrentUptimeText(), inline: true},
            {name: 'Restarts', value: `${restartCountRef.current}`, inline: true},
            {
              name: 'Stop timer',
              value:
                (configRef.current.stopAfterMins ?? 0) > 0
                  ? `${configRef.current.stopAfterMins}m`
                  : 'Off',
              inline: true,
            },
          ]
        );
      }
    }, 15_000);
    return () => window.clearInterval(id);
  }, [inDesktop, simState, watchdog.enabled, watchdog.heartbeatMins, sendAlert, getCurrentUptimeText]);

  const dockVisibleNow = Boolean(
    isActive &&
      ahkView === 'script' &&
      inDesktop &&
      docked &&
      simState !== 'idle' &&
      nativeHasWindow
  );

  // Immediately hide/restore the native docked AHK window when switching tabs, Customize, Macro Builder, or Mini HUD
  useEffect(() => {
    if (!inDesktop || simState === 'idle' || !docked) return;
    void setNativeAhkDockVisible(dockVisibleNow);
  }, [inDesktop, simState, docked, dockVisibleNow]);

  // Keep the embedded real Win32 AHK HWND locked 1:1 to the monitor frame and clipped to the scrollable viewport
  useEffect(() => {
    if (!dockVisibleNow) return;
    let lastKey = '';
    let rafId: number | null = null;

    const syncRect = () => {
      const el = monitorGlassRef.current;
      if (!el) return;
      const dpr = window.devicePixelRatio || 1;
      const mr = el.getBoundingClientRect();
      const rect = {
        x: Math.round(mr.left * dpr),
        y: Math.round(mr.top * dpr),
        width: Math.max(120, Math.round(mr.width * dpr)),
        height: Math.max(90, Math.round(mr.height * dpr)),
      };

      let clipRect: AhkClipRect | null = null;
      let visible = true;
      let visLeft = mr.left;
      let visTop = mr.top;
      let visRight = mr.right;
      let visBottom = mr.bottom;
      const vp = scrollContainerRef?.current;
      const hvp = bezelScrollRef.current;
      if (vp) {
        const vr = vp.getBoundingClientRect();
        visLeft = Math.max(visLeft, vr.left);
        visTop = Math.max(visTop, vr.top);
        visRight = Math.min(visRight, vr.right);
        visBottom = Math.min(visBottom, vr.bottom);
      }
      if (hvp) {
        const hr = hvp.getBoundingClientRect();
        visLeft = Math.max(visLeft, hr.left);
        visTop = Math.max(visTop, hr.top);
        visRight = Math.min(visRight, hr.right);
        visBottom = Math.min(visBottom, hr.bottom);
      }
      if (vp || hvp) {
        if (visRight <= visLeft + 2 || visBottom <= visTop + 2) {
          visible = false;
          clipRect = {left: 0, top: 0, right: 0, bottom: 0};
        } else {
          const isFullyInside =
            visLeft <= mr.left + 0.5 &&
            visTop <= mr.top + 0.5 &&
            visRight >= mr.right - 0.5 &&
            visBottom >= mr.bottom - 0.5;
          clipRect = isFullyInside
            ? null
            : {
                left: Math.max(0, Math.round((visLeft - mr.left) * dpr)),
                top: Math.max(0, Math.round((visTop - mr.top) * dpr)),
                right: Math.min(rect.width, Math.round((visRight - mr.left) * dpr)),
                bottom: Math.min(rect.height, Math.round((visBottom - mr.top) * dpr)),
              };
        }
      }

      const clipKey = clipRect
        ? `${clipRect.left},${clipRect.top},${clipRect.right},${clipRect.bottom}`
        : 'none';
      const key = `${rect.x},${rect.y},${rect.width},${rect.height}|${clipKey}|${visible ? 1 : 0}`;
      if (key === lastKey) return;
      lastKey = key;
      void updateNativeAhkDockRect(rect, clipRect, visible);
    };

    const scheduleSync = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        syncRect();
      });
    };

    scheduleSync();
    const t1 = window.setTimeout(syncRect, 60);
    const t2 = window.setTimeout(syncRect, 180);

    const el = monitorGlassRef.current;
    const vp = scrollContainerRef?.current ?? null;
    const hvp = bezelScrollRef.current;
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleSync) : null;
    if (el && ro) ro.observe(el);
    if (vp && ro) ro.observe(vp);
    if (hvp && ro) ro.observe(hvp);
    if (vp) vp.addEventListener('scroll', scheduleSync, {passive: true});
    if (hvp) hvp.addEventListener('scroll', scheduleSync, {passive: true});
    window.addEventListener('scroll', scheduleSync, {passive: true, capture: true});
    window.addEventListener('resize', scheduleSync);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      ro?.disconnect();
      if (vp) vp.removeEventListener('scroll', scheduleSync);
      if (hvp) hvp.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('scroll', scheduleSync, true);
      window.removeEventListener('resize', scheduleSync);
    };
  }, [dockVisibleNow, nativeSize, detailsOpen, scrollContainerRef]);

  const setDockedMode = useCallback(
    (next: boolean) => {
      setDocked(next);
      if (inDesktop && simState !== 'idle') {
        void setNativeAhkDocked(next, getDockRect());
      }
    },
    [inDesktop, simState, getDockRect]
  );

  const handleLoadFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      markIntentionalStop();
      onPatch({ahkScript: String(reader.result || '')});
      onScriptNameChange?.(file.name);
      if (inDesktop) void stopNativeAhk();
      resetNativeState(false);
      setDocked(true);
      setDetailsOpen(false);
      flashNote(`Loaded ${file.name}`, 2400);
    };
    reader.onerror = () => flashNote('Could not read that file.', 3000);
    reader.readAsText(file);
  };

  const handleActionClick = useCallback(
    async (id: AhkActionKind, label: string) => {
      if (inDesktop) {
        if (id === 'run' || id === 'reload') {
          clearCooldown();
          handlingFailureRef.current = false;
          intentionalStopRef.current = false;
          setMaxRestartsReached(false);
          restartCountRef.current = 0;
          setRestartCount(0);
          sessionStartMsRef.current = Date.now();
          lastHeartbeatAtRef.current = Date.now();
          lastErrorDialogRef.current = '';
          freezeStartMsRef.current = null;
          setSessionSec(0);

          if (id === 'reload') await stopNativeAhk();
          setDocked(true);
          setNativeHasWindow(false);
          setNativeSize(null);
          setElapsedSec(0);
          setStatusNote('Launching AutoHotkey…');
          const st = await launchNativeAhk(
            config.ahkScript,
            config.ahkExePath,
            getDockRect(),
            config.ahkScriptPath || ''
          );
          if (st && st.alive) {
            setSimState('running');
            setNativeHasWindow(st.hasWindow);
            setNativePid(st.pid);
            if (st.hasWindow && st.winWidth >= 80 && st.winHeight >= 60) {
              setNativeSize(fitNativeCssSize(st.winWidth, st.winHeight));
            }
            startTimer();
            setStatusNote(st.message || `${label} running`);
            if (watchdogRef.current.enabled) {
              appendLog('info', `Session started (PID ${st.pid})`);
              if (watchdogRef.current.alertOnManual) {
                void sendAlert(
                  'Macro started',
                  `${displayTitleRef.current} was started manually.`,
                  DISCORD_COLORS.info,
                  [{name: 'PID', value: `${st.pid}`, inline: true}]
                );
              }
            }
          } else {
            resetNativeState(false);
            const msg =
              st?.message || 'Could not launch AutoHotkey. Install AHK v2/v1 or set its path in Details.';
            setStatusNote(msg);
            if (watchdogRef.current.enabled) {
              appendLog('error', `Launch failed: ${msg}`);
            }
          }
        } else if (id === 'pause' || id === 'suspend') {
          flashNote('Use the script hotkey inside the docked window to pause/suspend.', 2600);
        } else {
          const hadActive = simState !== 'idle' || cooldownLeftSec !== null;
          const prevUptime = getCurrentUptimeText();
          markIntentionalStop();
          await stopNativeAhk();
          resetNativeState(false);
          flashNote('Stopped', 1600);
          if (watchdogRef.current.enabled && hadActive) {
            appendLog('info', 'Stopped by user');
            if (watchdogRef.current.alertOnManual) {
              void sendAlert(
                'Macro stopped manually',
                `${displayTitleRef.current} was stopped by the user.`,
                DISCORD_COLORS.info,
                [
                  {name: 'Session uptime', value: prevUptime, inline: true},
                  {name: 'Restarts', value: `${restartCountRef.current}`, inline: true},
                ]
              );
            }
          }
        }
        return;
      }

      flashNote('Open in the Windows desktop app to launch the real AutoHotkey window.', 3200);
    },
    [
      inDesktop,
      config.ahkScript,
      config.ahkExePath,
      config.ahkScriptPath,
      getDockRect,
      startTimer,
      resetNativeState,
      flashNote,
      clearCooldown,
      markIntentionalStop,
      appendLog,
      sendAlert,
      simState,
      cooldownLeftSec,
      getCurrentUptimeText,
    ]
  );

  const handleTestPing = useCallback(async () => {
    return sendAlert(
      'Watchdog test ping',
      `Discord alerts are connected for ${displayTitleRef.current}.`,
      DISCORD_COLORS.info,
      [
        {
          name: 'Status',
          value: simState === 'running' ? 'Running' : 'Idle',
          inline: true,
        },
        {
          name: 'Auto-restart',
          value: watchdogRef.current.autoRestartOnCrash ? 'On' : 'Off',
          inline: true,
        },
      ],
      true
    );
  }, [sendAlert, simState]);

  const clearWatchdogLogs = useCallback(() => {
    setWatchdogLogs([]);
  }, []);

  useEffect(() => {
    if (watchdogActionsRef) {
      watchdogActionsRef.current = {
        testPing: handleTestPing,
        clearLogs: clearWatchdogLogs,
      };
    }
  }, [watchdogActionsRef, handleTestPing, clearWatchdogLogs]);

  useEffect(() => {
    onWatchdogSync?.(
      {
        restartCount,
        cooldownLeftSec,
        maxRestartsReached,
        sessionSec,
        elapsedSec,
        simState,
        scriptTitle: displayTitle,
      },
      watchdogLogs
    );
  }, [
    onWatchdogSync,
    restartCount,
    cooldownLeftSec,
    maxRestartsReached,
    sessionSec,
    elapsedSec,
    simState,
    displayTitle,
    watchdogLogs,
  ]);

  const handleCopyReport = async () => {
    const report = buildAhkInspectorReport(config.ahkScript, parsed);
    try {
      await navigator.clipboard.writeText(report);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = report;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const isNativeFitted = Boolean(inDesktop && docked && simState !== 'idle' && nativeHasWindow && nativeSize);

  const watchdogHeaderLabel = watchdog.enabled
    ? cooldownLeftSec !== null
      ? `Restarting in ${cooldownLeftSec}s…`
      : maxRestartsReached
        ? 'Watchdog · stopped (max restarts)'
        : `Watchdog · ${restartCount} ${restartCount === 1 ? 'restart' : 'restarts'} · ${formatSessionDuration(sessionSec || elapsedSec)}`
    : null;

  return (
    <div className="space-y-3 text-xs">
      {/* Top bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <div className="ex-seg-track inline-grid grid-cols-2 gap-0.5 rounded-lg p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setAhkView('script')}
              className={`h-7 rounded-md px-2.5 font-medium transition-colors whitespace-nowrap ${
                ahkView === 'script' ? 'ex-seg-active' : 'ex-muted-btn'
              }`}
            >
              Script
            </button>
            <button
              type="button"
              onClick={() => setAhkView('macro')}
              className={`h-7 rounded-md px-2.5 font-medium transition-colors whitespace-nowrap ${
                ahkView === 'macro' ? 'ex-seg-active' : 'ex-muted-btn'
              }`}
            >
              Macro Builder
            </button>
          </div>

          {ahkView === 'script' && (
            <div className="flex min-w-0 items-center gap-1.5">
              <select
                value=""
                onChange={(e) => {
                  const s = AHK_SAMPLES.find((item) => item.id === e.target.value);
                  if (!s) return;
                  markIntentionalStop();
                  if (inDesktop) void stopNativeAhk();
                  resetNativeState(false);
                  setDocked(true);
                  onPatch({ahkScript: s.code});
                  onScriptNameChange?.(`${s.label}.ahk`);
                  setDetailsOpen(false);
                  flashNote(`Loaded ${s.label}`, 2000);
                }}
                aria-label="Pick a sample macro"
                className="ex-field ex-select h-8 rounded-xl px-2.5 text-[11px] text-zinc-200 outline-none"
              >
                <option value="" className="ex-option-dark">
                  Samples
                </option>
                {AHK_SAMPLES.map((s) => (
                  <option key={s.id} value={s.id} className="ex-option-dark">
                    {s.label}
                  </option>
                ))}
              </select>

              <input
                ref={fileRef}
                type="file"
                accept=".ahk,.txt"
                onChange={handleLoadFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="ex-btn-ghost flex h-8 items-center gap-1.5 rounded-xl px-2.5 text-[11px] font-medium text-zinc-200 whitespace-nowrap shrink-0"
              >
                <FolderOpen className="h-3.5 w-3.5 text-[var(--ex-accent)]" aria-hidden="true" />
                Open file
              </button>
            </div>
          )}

          {statusNote && (
            <span className="hidden max-w-[240px] truncate text-[10.5px] text-zinc-400 sm:inline">
              {statusNote}
            </span>
          )}
        </div>

        {ahkView === 'script' && (
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDockedMode(!docked)}
              disabled={simState === 'idle'}
              className="ex-btn-ghost flex h-8 items-center gap-1.5 rounded-xl px-2.5 text-[11px] font-medium text-zinc-200 whitespace-nowrap disabled:opacity-40"
            >
              {docked ? (
                <>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  Pop out
                </>
              ) : (
                <>
                  <MonitorUp className="h-3 w-3 text-[var(--ex-accent)]" aria-hidden="true" />
                  Dock in monitor
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setDetailsOpen((o) => !o)}
              aria-expanded={detailsOpen}
              className={`flex h-8 items-center gap-1 rounded-xl px-2.5 text-[11px] font-medium transition-all whitespace-nowrap ${
                detailsOpen ? 'ex-seg-active' : 'ex-btn-ghost text-zinc-200'
              }`}
            >
              Details
              <ChevronDown className={`h-3 w-3 transition-transform ${detailsOpen ? 'rotate-180' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => triggerFileDownload(scriptName || 'script.ahk', config.ahkScript)}
              title="Export .ahk file"
              aria-label="Export .ahk file"
              className="ex-btn-ghost flex h-8 w-8 items-center justify-center rounded-xl text-zinc-200"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {ahkView === 'macro' && (
        <MacroBuilder
          config={config}
          onPatch={onPatch}
          onExportToScript={(code, name) => {
            markIntentionalStop();
            if (inDesktop) void stopNativeAhk();
            resetNativeState(false);
            setDocked(true);
            onPatch({ahkScript: code});
            onScriptNameChange?.(name);
            setAhkView('script');
            setDetailsOpen(true);
            setDetailsTab('code');
            flashNote('Macro exported to AHK script', 2400);
          }}
        />
      )}

      {/* Script monitor & editor workspace (kept mounted so native dock/watchdog refs remain active) */}
      <div className={ahkView === 'script' ? 'space-y-3' : 'hidden'}>
      {/* Clean native viewport frame — wraps tightly around the real AutoHotkey window */}
      <div ref={bezelScrollRef} className="ex-scroll w-full overflow-x-auto pb-1">
        <div
          className="ex-monitor-bezel mx-auto overflow-hidden rounded-[10px]"
          style={isNativeFitted && nativeSize ? {width: `${nativeSize.width + 2}px`} : {width: '100%'}}
        >
          <div className="flex h-7 items-center justify-between gap-2 bg-[#141417] px-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-[11px] font-medium text-zinc-300">
                {displayTitle}
              </span>
              {watchdogHeaderLabel && (
                <span
                  className={`hidden truncate font-mono text-[10px] tabular-nums sm:inline ${
                    cooldownLeftSec !== null
                      ? 'text-amber-300'
                      : maxRestartsReached
                        ? 'text-rose-400'
                        : 'text-zinc-500'
                  }`}
                >
                  {watchdogHeaderLabel}
                </span>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2 font-mono text-[10px] text-zinc-500 tabular-nums">
              {isNativeFitted && nativeSize && (
                <span>{nativeSize.width} × {nativeSize.height}</span>
              )}
              <span className={simState === 'running' ? 'text-emerald-400' : 'text-zinc-500'}>
                {simState === 'running' ? formatElapsed(elapsedSec) : 'Idle'}
              </span>
            </div>
          </div>

          <div
            ref={monitorGlassRef}
            className={`ex-monitor-screen relative mx-auto flex shrink-0 items-center justify-center overflow-hidden ${
              isNativeFitted ? '' : 'h-[300px] w-full'
            }`}
            style={
              isNativeFitted && nativeSize
                ? {width: `${nativeSize.width}px`, height: `${nativeSize.height}px`}
                : undefined
            }
          >
            {!docked ? (
              <div className="flex flex-col items-center gap-3 px-6 text-center">
                <div className="space-y-1">
                  <p className="text-[12.5px] font-semibold text-zinc-100">
                    {displayTitle} is popped out
                  </p>
                  <p className="max-w-[300px] text-[11px] leading-relaxed text-zinc-400">
                    The macro window is running separately on your desktop.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDockedMode(true)}
                  className="ex-accent-btn flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-[11.5px] font-semibold"
                >
                  <MonitorUp className="h-3.5 w-3.5" aria-hidden="true" />
                  Dock back in
                </button>
              </div>
            ) : inDesktop && simState !== 'idle' ? (
              !nativeHasWindow ? (
                <div className="flex flex-col items-center gap-1.5 px-6 text-center">
                  <Monitor className="h-5 w-5 text-zinc-500" aria-hidden="true" />
                  <p className="text-[12.5px] font-medium text-zinc-200">
                    Waiting for {displayTitle}{nativePid ? ` (${nativePid})` : ''}
                  </p>
                  <p className="max-w-[320px] text-[11px] leading-relaxed text-zinc-500">
                    The window will snap here as soon as AutoHotkey opens it.
                  </p>
                </div>
              ) : null
            ) : (
              <div className="flex flex-col items-center gap-3 px-6 text-center">
                <div className="space-y-1">
                  <p className="text-[13px] font-semibold text-zinc-100">{displayTitle}</p>
                  <p className="max-w-[320px] text-[11px] leading-relaxed text-zinc-500">
                    {inDesktop
                      ? 'Launch to run this script and fit the frame tightly around its real AutoHotkey window.'
                      : 'Runs natively inside the Windows desktop app with the real AutoHotkey window docked here.'}
                  </p>
                </div>
                {inDesktop && (
                  <button
                    type="button"
                    onClick={() => void handleActionClick('run', 'Launch')}
                    className="ex-accent-btn flex h-8 items-center gap-1.5 rounded-lg px-4 text-[11.5px] font-semibold"
                  >
                    <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                    Launch
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Transport controls */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
        {parsed.actions.map((act) => {
          const isPrimary = act.id === 'run';
          const Icon =
            act.id === 'run'
              ? Play
              : act.id === 'stop'
                ? Square
                : act.id === 'reload'
                  ? RotateCw
                  : Pause;
          return (
            <button
              key={`${act.id}-${act.label}`}
              type="button"
              onClick={() => void handleActionClick(act.id, act.label)}
              className={`flex h-8 items-center justify-center gap-1.5 rounded-lg px-3.5 text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                isPrimary ? 'ex-accent-btn font-semibold' : 'ex-btn-ghost text-zinc-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {act.label}
            </button>
          );
        })}
      </div>

      {/* Script Inspector & Editor Workspace */}
      {detailsOpen && (
        <div className="space-y-3 border-t pt-4" style={{borderColor: 'var(--ex-divider)'}}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="ex-seg-track inline-grid grid-cols-4 gap-0.5 rounded-lg p-0.5 text-[11.5px]">
              {(
                [
                  {id: 'code', label: 'Code'},
                  {id: 'hotkeys', label: `Hotkeys · ${parsed.hotkeys.length}`},
                  {id: 'inspect', label: 'Check'},
                  {id: 'ahkPath', label: 'Paths'},
                ] as {id: DetailsTab; label: string}[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDetailsTab(item.id)}
                  className={`h-7 rounded-md px-3 font-medium transition-colors whitespace-nowrap ${
                    detailsTab === item.id ? 'ex-seg-active' : 'ex-muted-btn'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {onOpenWatchdog && (
              <button
                type="button"
                onClick={onOpenWatchdog}
                className="ex-btn-ghost flex h-8 items-center gap-1.5 rounded-lg px-3 text-[11.5px] font-medium whitespace-nowrap"
              >
                Watchdog &amp; Discord
              </button>
            )}
          </div>

          {detailsTab === 'code' && (
            <div className="space-y-2">
              <textarea
                value={config.ahkScript}
                onChange={(e) => onPatch({ahkScript: e.target.value})}
                spellCheck={false}
                placeholder="; Paste your AutoHotkey script here"
                className="ex-scroll ex-field h-32 w-full resize-none rounded-xl p-2.5 font-mono text-[10.5px] leading-relaxed text-zinc-100 outline-none placeholder:text-zinc-500"
              />
              <button
                type="button"
                onClick={() => {
                  markIntentionalStop();
                  if (inDesktop) void stopNativeAhk();
                  resetNativeState(false);
                  onPatch({ahkScript: generateAhkScript(config)});
                  onScriptNameChange?.('generated.ahk');
                  flashNote('Created script from Clicker / Keys', 2200);
                }}
                className="ex-btn-ghost flex h-9 w-full items-center justify-center gap-1.5 rounded-xl text-[11px] font-medium text-zinc-200"
              >
                <FileCode2 className="h-3.5 w-3.5 text-[var(--ex-accent)]" aria-hidden="true" />
                Create script from Clicker / Keys
              </button>
            </div>
          )}

          {detailsTab === 'hotkeys' && (
            <div className="space-y-1.5">
              {parsed.hotkeys.length === 0 ? (
                <p className="py-1.5 text-[11px] text-zinc-400">
                  No hotkeys found in this script yet.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {parsed.hotkeys.map((hk, idx) => (
                    <span
                      key={`${hk.key}-${idx}`}
                      className="ex-field flex h-8 items-center gap-2 rounded-lg px-3 text-[11px]"
                    >
                      <span className="font-mono font-semibold" style={{color: 'var(--ex-accent)'}}>
                        {hk.key}
                      </span>
                      <span className="max-w-[200px] truncate text-zinc-400">{hk.action}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {detailsTab === 'inspect' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-zinc-400">
                <span>
                  Hotkeys: {parsed.hotkeys.length}
                  {nativeSize ? ` · Native window: ${nativeSize.width} × ${nativeSize.height}` : ''}
                </span>
                <button
                  type="button"
                  onClick={handleCopyReport}
                  className="ex-btn-ghost flex h-7 items-center gap-1 rounded-lg px-2 text-[10.5px] text-zinc-200"
                >
                  {copied ? (
                    <Check className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3 w-3 text-[var(--ex-accent)]" aria-hidden="true" />
                  )}
                  {copied ? 'Copied' : 'Copy report'}
                </button>
              </div>
              <div className="ex-scroll h-20 overflow-y-auto rounded-lg border border-white/[0.08] bg-black/35 px-2.5 py-1.5 font-mono text-[10px] leading-relaxed text-zinc-300">
                {parsed.unrecognizedLines.length === 0 ? (
                  <div className="text-emerald-300">Script looks clean.</div>
                ) : (
                  parsed.unrecognizedLines.map((u) => (
                    <div key={u.lineNumber} className="truncate text-amber-200">
                      L{u.lineNumber}: {u.text}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {detailsTab === 'ahkPath' && (
            <div className="space-y-2.5">
              <label className="block space-y-1">
                <span className="text-[10.5px] text-zinc-400">
                  Direct .ahk file path (optional — keeps icons, profiles, and #Include files working in the script&apos;s own folder)
                </span>
                <input
                  type="text"
                  value={config.ahkScriptPath || ''}
                  onChange={(e) => onPatch({ahkScriptPath: e.target.value})}
                  placeholder="C:\Users\You\Macros\MyMacro\MyMacro.ahk"
                  className="ex-field h-9 w-full rounded-xl px-3 font-mono text-[11px] text-zinc-100 outline-none placeholder:text-zinc-500"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[10.5px] text-zinc-400">
                  Optional path to AutoHotkey64.exe (leave blank to auto-detect on Windows)
                </span>
                <input
                  type="text"
                  value={config.ahkExePath}
                  onChange={(e) => onPatch({ahkExePath: e.target.value})}
                  placeholder="C:\Program Files\AutoHotkey\v2\AutoHotkey64.exe"
                  className="ex-field h-9 w-full rounded-xl px-3 font-mono text-[11px] text-zinc-100 outline-none placeholder:text-zinc-500"
                />
              </label>
            </div>
          )}
        </div>
      )}

      <div className="border-t pt-4" style={{borderColor: 'var(--ex-divider)'}}>
        <SnippetShelf
          currentCode={config.ahkScript}
          onLoadSnippet={(snip) => {
            markIntentionalStop();
            if (inDesktop) void stopNativeAhk();
            resetNativeState(false);
            setDocked(true);
            onPatch({ahkScript: snip.code});
            onScriptNameChange?.(`${snip.name}.ahk`);
            setAhkView('script');
            setDetailsOpen(true);
            setDetailsTab('code');
            flashNote(`Loaded ${snip.name}`, 2000);
          }}
        />
      </div>
      </div>
    </div>
  );
}
