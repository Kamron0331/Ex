import {SpammerConfig, totalIntervalMs} from '../types/spammer';

interface TauriInternals {
  invoke?: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
}

declare global {
  interface Window {
    __TAURI_INTERNALS__?: TauriInternals;
    __TAURI__?: {
      core?: {
        invoke?: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
      };
    };
  }
}

/**
 * True only when ExpieTask is running inside the native Tauri v2 Windows (.exe) shell.
 * In a regular web browser this returns false, so web-only UI (like Download) stays visible
 * while the desktop .exe automatically hides it and enables real Win32 OS features.
 */
export function isDesktopApp(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.__TAURI_INTERNALS__?.invoke || window.__TAURI__?.core?.invoke);
}

async function tauriInvoke<T = unknown>(cmd: string, args?: Record<string, unknown>): Promise<T | null> {
  if (typeof window === 'undefined') return null;
  const invoker = window.__TAURI_INTERNALS__?.invoke || window.__TAURI__?.core?.invoke;
  if (!invoker) return null;
  return invoker<T>(cmd, args);
}

export async function setNativeAlwaysOnTop(pinned: boolean): Promise<void> {
  if (!isDesktopApp()) return;
  try {
    await tauriInvoke('set_always_on_top', {pinned});
  } catch {
    // Ignore outside desktop shell
  }
}

export async function resizeNativeWindow(width: number, height: number): Promise<void> {
  if (!isDesktopApp()) return;
  try {
    await tauriInvoke('resize_window', {width: Math.round(width), height: Math.round(height)});
  } catch {
    // Ignore outside desktop shell
  }
}

export async function minimizeNativeWindow(): Promise<void> {
  if (!isDesktopApp()) return;
  try {
    await tauriInvoke('minimize_window');
  } catch {
    // Ignore outside desktop shell
  }
}

export async function closeNativeWindow(): Promise<void> {
  if (!isDesktopApp()) return;
  try {
    await tauriInvoke('close_window');
  } catch {
    // Ignore outside desktop shell
  }
}

export async function startNativeDrag(): Promise<void> {
  if (!isDesktopApp()) return;
  try {
    await tauriInvoke('start_dragging');
  } catch {
    // Ignore outside desktop shell
  }
}

export interface NativeEngineStatus {
  running: boolean;
  count: number;
  actionReq: number; // 0 = none, 1 = hotkey start requested, 2 = hotkey stop requested
}

function mouseBtnToIndex(btn: SpammerConfig['mouseButton']): number {
  if (btn === 'right') return 1;
  if (btn === 'middle') return 2;
  if (btn === 'x1') return 3;
  if (btn === 'x2') return 4;
  return 0;
}

export async function syncNativeHotkeys(config: SpammerConfig, blocked = false): Promise<void> {
  if (!isDesktopApp()) return;
  try {
    await tauriInvoke('sync_hotkeys', {
      hotVk: config.hotkeyVk,
      killVk: config.killVk,
      holdMode: config.triggerMode === 'hold',
      blocked,
    });
  } catch {
    // Ignore
  }
}

export async function startNativeEngine(config: SpammerConfig): Promise<boolean> {
  if (!isDesktopApp()) return false;
  let flags = 0;
  if (config.engineMode === 'key') flags |= 1 << 0;
  if (config.keyMode === 'text') flags |= 1 << 1;
  if (config.pressEnterAfterText) flags |= 1 << 2;
  if (config.cursorMode === 'fixed') flags |= 1 << 3;
  if (config.modifiers.ctrl) flags |= 1 << 4;
  if (config.modifiers.shift) flags |= 1 << 5;
  if (config.modifiers.alt) flags |= 1 << 6;
  if (config.modifiers.win) flags |= 1 << 7;

  const res = await tauriInvoke<boolean>('start_engine', {
    payload: {
      intervalMs: Math.max(0, totalIntervalMs(config)),
      holdMs: Math.max(0, config.holdMs),
      startDelayMs: Math.max(0, config.startDelayMs),
      repeatMax: config.repeatMode === 'count' ? Math.max(1, Math.round(config.repeatCount)) : 0,
      flags,
      mouseBtn: mouseBtnToIndex(config.mouseButton),
      clickCount: config.clickType,
      fixedX: Math.round(config.fixedX),
      fixedY: Math.round(config.fixedY),
      targetVk: config.vkCode,
      textPayload: config.textPayload,
      legacyApi: config.inputMethod === 'legacy',
    },
  });
  return Boolean(res);
}

export async function stopNativeEngine(): Promise<void> {
  if (!isDesktopApp()) return;
  try {
    await tauriInvoke('stop_engine');
  } catch {
    // Ignore
  }
}

export async function pollNativeEngine(): Promise<NativeEngineStatus | null> {
  if (!isDesktopApp()) return null;
  try {
    return await tauriInvoke<NativeEngineStatus>('poll_engine');
  } catch {
    return null;
  }
}

export interface NativeAhkStatus {
  alive: boolean;
  pid: number;
  docked: boolean;
  hasWindow: boolean;
  winWidth: number;
  winHeight: number;
  message: string;
  exitCode?: number | null;
  errorDialogText?: string;
  windowHung?: boolean;
}

export async function launchNativeAhk(
  script: string,
  exePath: string,
  rect: {x: number; y: number; width: number; height: number},
  scriptPath = ''
): Promise<NativeAhkStatus | null> {
  if (!isDesktopApp()) return null;
  return tauriInvoke<NativeAhkStatus>('launch_ahk', {
    script,
    exePath,
    scriptPath,
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    width: Math.max(100, Math.round(rect.width)),
    height: Math.max(80, Math.round(rect.height)),
  });
}

export interface AhkClipRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export async function updateNativeAhkDockRect(
  rect: {
    x: number;
    y: number;
    width: number;
    height: number;
  },
  clipRect?: AhkClipRect | null,
  visible?: boolean
): Promise<void> {
  if (!isDesktopApp()) return;
  try {
    await tauriInvoke('move_ahk_dock', {
      x: Math.round(rect.x),
      y: Math.round(rect.y),
      width: Math.max(100, Math.round(rect.width)),
      height: Math.max(80, Math.round(rect.height)),
      clipLeft: clipRect ? Math.round(clipRect.left) : null,
      clipTop: clipRect ? Math.round(clipRect.top) : null,
      clipRight: clipRect ? Math.round(clipRect.right) : null,
      clipBottom: clipRect ? Math.round(clipRect.bottom) : null,
      visible: typeof visible === 'boolean' ? visible : null,
    });
  } catch {
    // Ignore
  }
}

export async function setNativeAhkDockVisible(visible: boolean): Promise<void> {
  if (!isDesktopApp()) return;
  try {
    await tauriInvoke('set_ahk_dock_visible', {visible});
  } catch {
    // Ignore
  }
}

export async function setNativeAhkDocked(
  docked: boolean,
  rect: {x: number; y: number; width: number; height: number}
): Promise<void> {
  if (!isDesktopApp()) return;
  try {
    await tauriInvoke('set_ahk_docked', {
      docked,
      x: Math.round(rect.x),
      y: Math.round(rect.y),
      width: Math.max(100, Math.round(rect.width)),
      height: Math.max(80, Math.round(rect.height)),
    });
  } catch {
    // Ignore
  }
}

export async function stopNativeAhk(): Promise<void> {
  if (!isDesktopApp()) return;
  try {
    await tauriInvoke('stop_ahk');
  } catch {
    // Ignore
  }
}

export async function pollNativeAhk(): Promise<NativeAhkStatus | null> {
  if (!isDesktopApp()) return null;
  try {
    return await tauriInvoke<NativeAhkStatus>('poll_ahk');
  } catch {
    return null;
  }
}
