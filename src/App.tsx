import {
  FileCode2,
  Keyboard,
  Minimize2,
  Minus,
  MousePointerClick,
  Pin,
  PinOff,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {CSSProperties, ReactNode, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AhkPanel, AhkWatchdogActions, NativeMonitorFrame} from './components/AhkPanel';
import {AtmosphereLayer} from './components/AtmosphereLayer';
import {CustomizeStudio} from './components/CustomizeStudio';
import {KeyCaptureControl} from './components/KeyCaptureControl';
import {LiveTesterPanel} from './components/LiveTesterPanel';
import {MiniHudBar} from './components/MiniHudBar';
import {ProfileMenu} from './components/ProfileMenu';
import {TimingSafetyPanel} from './components/TimingSafetyPanel';
import {WatchdogLogEntry, WatchdogRuntimeSnapshot, WatchdogTab} from './components/WatchdogTab';
import {findPresetByVk, formatVkHex, mapKeyboardEventToVk, parseVkInput} from './data/keys';
import {
  addProfile,
  deleteProfile,
  duplicateProfile,
  importProfileFromCode,
  loadProfileStore,
  renameProfile,
  saveProfileStore,
} from './data/profiles';
import {
  closeNativeWindow,
  isDesktopApp,
  minimizeNativeWindow,
  resizeNativeWindow,
  setNativeAlwaysOnTop,
  startNativeDrag,
  syncNativeHotkeys,
} from './desktop/bridge';
import {
  BrandStyle,
  ClickType,
  ClickerSectionId,
  CustomStyleConfig,
  DEFAULT_CUSTOM_STYLE,
  DEFAULT_UI_LAYOUT,
  DEFAULT_WATCHDOG_CONFIG,
  InputMethod,
  KeySectionId,
  ModifierFlags,
  MouseButton,
  ProfileStore,
  SpammerConfig,
  TabId,
  TriggerMode,
  UiLayoutConfig,
  WatchdogConfig,
  resolveActiveFont,
  totalIntervalMs,
} from './types/spammer';
import {resolveThemeTokens} from './utils/colorMath';
import {deleteMediaAsset} from './utils/mediaStore';
import {useLiveRunner} from './utils/useLiveRunner';
import {usePerfBudget} from './utils/usePerfBudget';

type WorkspaceView = TabId | 'ahk' | 'watchdog';

const BASIC_CLICKER_SECTIONS: ClickerSectionId[] = ['interval', 'mouse'];

const DEFAULT_WATCHDOG_RUNTIME: WatchdogRuntimeSnapshot = {
  restartCount: 0,
  cooldownLeftSec: null,
  maxRestartsReached: false,
  sessionSec: 0,
  elapsedSec: 0,
  simState: 'idle',
  scriptTitle: 'Macro Window',
};

export default function App() {
  const [store, setStore] = useState<ProfileStore>(loadProfileStore);
  const [activeView, setActiveView] = useState<WorkspaceView>('clicker');
  const [studioOpen, setStudioOpen] = useState(false);
  const [miniMode, setMiniMode] = useState(false);
  const [ahkNativeFrame, setAhkNativeFrame] = useState<NativeMonitorFrame | null>(null);
  const [ahkScriptName, setAhkScriptName] = useState('');
  const [storageNote, setStorageNote] = useState('');
  const [hexDraft, setHexDraft] = useState('');
  const [hexErr, setHexErr] = useState(false);
  const [watchdogRuntime, setWatchdogRuntime] = useState<WatchdogRuntimeSnapshot>(DEFAULT_WATCHDOG_RUNTIME);
  const [watchdogLogs, setWatchdogLogs] = useState<WatchdogLogEntry[]>([]);
  const watchdogActionsRef = useRef<AhkWatchdogActions | null>(null);
  const scrollViewportRef = useRef<HTMLDivElement>(null);
  const inDesktop = isDesktopApp();

  const ahkOpen = activeView === 'ahk';
  const activeProfile = store.profiles.find((p) => p.id === store.activeId) || store.profiles[0];
  const config = activeProfile.config;
  const runner = useLiveRunner(config);
  const layout = config.uiLayout;
  const cs = layout.customStyle;
  const perfBudget = usePerfBudget(
    cs.qualityMode || 'auto',
    cs.pauseWhenUnfocused !== false,
    Boolean(cs.freezeGifs)
  );

  const watchdog = useMemo<WatchdogConfig>(
    () => ({...DEFAULT_WATCHDOG_CONFIG, ...(config.watchdog || {})}),
    [config.watchdog]
  );

  useEffect(() => {
    setHexDraft(formatVkHex(config.vkCode));
    setHexErr(false);
  }, [config.vkCode]);

  const patch = useCallback(
    (p: Partial<SpammerConfig>) =>
      setStore((prev) => ({
        ...prev,
        profiles: prev.profiles.map((prof) =>
          prof.id === prev.activeId
            ? {...prof, updatedAt: Date.now(), config: {...prof.config, ...p}}
            : prof
        ),
      })),
    []
  );

  const patchLayout = useCallback(
    (lp: Partial<UiLayoutConfig>) =>
      setStore((prev) => ({
        ...prev,
        profiles: prev.profiles.map((prof) =>
          prof.id === prev.activeId
            ? {
                ...prof,
                updatedAt: Date.now(),
                config: {
                  ...prof.config,
                  uiLayout: {...prof.config.uiLayout, ...lp},
                },
              }
            : prof
        ),
      })),
    []
  );

  const patchCustomStyle = useCallback(
    (cp: Partial<CustomStyleConfig>) =>
      setStore((prev) => ({
        ...prev,
        profiles: prev.profiles.map((prof) =>
          prof.id === prev.activeId
            ? {
                ...prof,
                updatedAt: Date.now(),
                config: {
                  ...prof.config,
                  uiLayout: {
                    ...prof.config.uiLayout,
                    customStyle: {...prof.config.uiLayout.customStyle, ...cp},
                  },
                },
              }
            : prof
        ),
      })),
    []
  );

  const patchWatchdog = useCallback(
    (wp: Partial<WatchdogConfig>) =>
      setStore((prev) => ({
        ...prev,
        profiles: prev.profiles.map((prof) =>
          prof.id === prev.activeId
            ? {
                ...prof,
                updatedAt: Date.now(),
                config: {
                  ...prof.config,
                  watchdog: {
                    ...DEFAULT_WATCHDOG_CONFIG,
                    ...(prof.config.watchdog || {}),
                    ...wp,
                  },
                },
              }
            : prof
        ),
      })),
    []
  );

  const handleWatchdogSync = useCallback(
    (snapshot: WatchdogRuntimeSnapshot, logs: WatchdogLogEntry[]) => {
      setWatchdogRuntime(snapshot);
      setWatchdogLogs(logs);
    },
    []
  );

  const handleWatchdogTestPing = useCallback(async () => {
    if (watchdogActionsRef.current) {
      return watchdogActionsRef.current.testPing();
    }
    return {ok: false, message: 'Watchdog engine is initializing.'};
  }, []);

  const handleWatchdogClearLogs = useCallback(() => {
    if (watchdogActionsRef.current) {
      watchdogActionsRef.current.clearLogs();
    } else {
      setWatchdogLogs([]);
    }
  }, []);

  const resetAll = () => {
    if (config.bgAssetId) void deleteMediaAsset(config.bgAssetId);
    if (cs.stickerAssetId) void deleteMediaAsset(cs.stickerAssetId);
    setStore((prev) => ({
      ...prev,
      profiles: prev.profiles.map((prof) =>
        prof.id === prev.activeId
          ? {
              ...prof,
              updatedAt: Date.now(),
              config: {
                ...prof.config,
                bgMode: 'color',
                bgColor: '#11141a',
                bgImageDataUrl: '',
                bgMediaUrl: '',
                bgAssetId: '',
                bgFit: 'cover',
                bgPosition: 'center',
                bgBlurPx: 0,
                scrimOpacity: 0.18,
                fontId: 'dm',
                fontWeight: '400',
                customFontName: '',
                customFontDataUrl: '',
                uiLayout: {
                  ...DEFAULT_UI_LAYOUT,
                  tabOrder: DEFAULT_UI_LAYOUT.tabOrder.slice(),
                  hiddenTabs: [],
                  tabLabels: {...DEFAULT_UI_LAYOUT.tabLabels},
                  clickerOrder: DEFAULT_UI_LAYOUT.clickerOrder.slice(),
                  keyOrder: DEFAULT_UI_LAYOUT.keyOrder.slice(),
                  hiddenSections: [],
                  customStyle: {
                    ...DEFAULT_CUSTOM_STYLE,
                    colors: {},
                    colorAlpha: {},
                    recentColors: DEFAULT_CUSTOM_STYLE.recentColors.slice(),
                  },
                },
              },
            }
          : prof
      ),
    }));
  };

  const resetLook = () => {
    if (config.bgAssetId) void deleteMediaAsset(config.bgAssetId);
    if (cs.stickerAssetId) void deleteMediaAsset(cs.stickerAssetId);
    setStore((prev) => ({
      ...prev,
      profiles: prev.profiles.map((prof) =>
        prof.id === prev.activeId
          ? {
              ...prof,
              updatedAt: Date.now(),
              config: {
                ...prof.config,
                bgMode: 'color',
                bgColor: '#11141a',
                bgImageDataUrl: '',
                bgMediaUrl: '',
                bgAssetId: '',
                bgFit: 'cover',
                bgPosition: 'center',
                bgBlurPx: 0,
                scrimOpacity: 0.18,
                fontId: 'dm',
                fontWeight: '400',
                uiLayout: {
                  ...prof.config.uiLayout,
                  widthPx: DEFAULT_UI_LAYOUT.widthPx,
                  radiusPx: DEFAULT_UI_LAYOUT.radiusPx,
                  density: DEFAULT_UI_LAYOUT.density,
                  boxStyle: DEFAULT_UI_LAYOUT.boxStyle,
                  fontScale: DEFAULT_UI_LAYOUT.fontScale,
                  accentColor: DEFAULT_UI_LAYOUT.accentColor,
                  surfaceColor: DEFAULT_UI_LAYOUT.surfaceColor,
                  borderColor: DEFAULT_UI_LAYOUT.borderColor,
                  textColor: DEFAULT_UI_LAYOUT.textColor,
                  customStyle: {
                    ...DEFAULT_CUSTOM_STYLE,
                    colors: {},
                    colorAlpha: {},
                    recentColors: prof.config.uiLayout.customStyle.recentColors.slice(),
                  },
                },
              },
            }
          : prof
      ),
    }));
  };

  const toggleMod = (m: keyof ModifierFlags) =>
    setStore((prev) => ({
      ...prev,
      profiles: prev.profiles.map((prof) =>
        prof.id === prev.activeId
          ? {
              ...prof,
              updatedAt: Date.now(),
              config: {
                ...prof.config,
                modifiers: {...prof.config.modifiers, [m]: !prof.config.modifiers[m]},
              },
            }
          : prof
      ),
    }));

  const visibleEngineTabs = useMemo(
    () => layout.tabOrder.filter((t) => !layout.hiddenTabs.includes(t)),
    [layout.tabOrder, layout.hiddenTabs]
  );

  useEffect(() => {
    if (
      (activeView === 'clicker' || activeView === 'keys') &&
      visibleEngineTabs.length > 0 &&
      !visibleEngineTabs.includes(activeView)
    ) {
      setActiveView(visibleEngineTabs[0]);
    }
  }, [visibleEngineTabs, activeView]);

  const selectView = (next: WorkspaceView) => {
    setStudioOpen(false);
    setActiveView(next);
    if (next === 'clicker') patch({engineMode: 'clicker'});
    if (next === 'keys') patch({engineMode: 'key'});
  };

  // Quick keyboard toggle for Customize Studio
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (ahkOpen || e.repeat) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (mapKeyboardEventToVk(e).vk === layout.editHotkeyVk) {
        e.preventDefault();
        setStudioOpen((m) => !m);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ahkOpen, layout.editHotkeyVk]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      const res = saveProfileStore(store);
      if (res.trimmedAssets) {
        setStorageNote('Browser storage full — large images/fonts cleared while all settings stayed saved.');
      } else if (res.ok) {
        setStorageNote((prev) => (prev ? '' : prev));
      }
    }, 300);
    const flush = () => {
      window.clearTimeout(id);
      saveProfileStore(store);
    };
    window.addEventListener('beforeunload', flush);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener('beforeunload', flush);
    };
  }, [store]);

  // Apply selected font (including uploaded .ttf/.otf/.woff2 font file)
  useEffect(() => {
    let styleEl = document.getElementById('ks-custom-font') as HTMLStyleElement | null;
    if (config.fontId === 'custom' && config.customFontName && config.customFontDataUrl) {
      if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'ks-custom-font';
        document.head.appendChild(styleEl);
      }
      styleEl.textContent = `@font-face { font-family: '${config.customFontName}'; src: url('${config.customFontDataUrl}'); font-display: swap; }`;
    } else if (styleEl) {
      styleEl.textContent = '';
    }
    document.documentElement.style.setProperty('--app-font', resolveActiveFont(config).cssFamily);
  }, [config.fontId, config.customFontName, config.customFontDataUrl]);

  // Toggle Pin strictly between always-on-top overlay and normal tab-out mode
  const togglePin = () => {
    const next = !config.alwaysOnTop;
    patch({alwaysOnTop: next});
    void setNativeAlwaysOnTop(next);
  };

  useEffect(() => {
    if (!inDesktop) return;
    document.documentElement.dataset.desktop = 'true';
    void setNativeAlwaysOnTop(config.alwaysOnTop);
    return () => {
      delete document.documentElement.dataset.desktop;
    };
  }, [inDesktop, config.alwaysOnTop]);

  useEffect(() => {
    if (!inDesktop) return;
    void syncNativeHotkeys(config, ahkOpen || activeView === 'watchdog' || studioOpen);
  }, [inDesktop, config.hotkeyVk, config.killVk, config.triggerMode, ahkOpen, activeView, studioOpen]);

  useEffect(() => {
    if (!inDesktop) return;
    if (ahkOpen && ahkNativeFrame && !studioOpen) {
      const availW = window.screen?.availWidth || 1280;
      const availH = window.screen?.availHeight || 720;
      const targetW = Math.min(availW - 24, Math.max(760, ahkNativeFrame.width + 296));
      const targetH = Math.min(
        availH - 40,
        Math.max(580, ahkNativeFrame.height + 240 + (ahkNativeFrame.detailsOpen ? 180 : 0))
      );
      void resizeNativeWindow(targetW, targetH);
    } else {
      void resizeNativeWindow(1040, 680);
    }
  }, [inDesktop, studioOpen, ahkOpen, ahkNativeFrame]);

  const commitAdvancedHex = () => {
    const parsed = parseVkInput(hexDraft);
    if (parsed === null) {
      setHexErr(true);
      return;
    }
    const p = findPresetByVk(parsed);
    patch({
      vkCode: parsed,
      keyLabel: p ? p.label : `VK ${formatVkHex(parsed)}`,
      keyCode: p ? p.label : formatVkHex(parsed),
    });
    setHexErr(false);
  };

  const totalMs = totalIntervalMs(config);
  const gapClass = layout.density === 'compact' ? 'space-y-3' : layout.density === 'roomy' ? 'space-y-6' : 'space-y-5';

  const tokens = useMemo(() => resolveThemeTokens(config), [config]);
  const isLightTheme = tokens.isLight;

  const isTransparentShell =
    (cs.shellOpacity ?? 1) < 0.99 ||
    (cs.sidebarOpacity ?? 1) < 0.99 ||
    (cs.uiOpacity ?? 1) < 0.99;

  const shellStyle = {
    ...tokens.cssVars,
    backgroundColor: 'var(--ex-shell-bg)',
    opacity: cs.uiOpacity ?? 1,
    maxWidth: ahkOpen && ahkNativeFrame && !studioOpen
      ? `${Math.min((typeof window !== 'undefined' ? window.screen?.availWidth || 1280 : 1280) - 32, Math.max(820, ahkNativeFrame.width + 296))}px`
      : '1080px',
    fontSize: `${Math.round(13 * layout.fontScale)}px`,
    fontWeight: Number(config.fontWeight || '400'),
  } as CSSProperties;

  const clickerSections: Record<ClickerSectionId, ReactNode> = {
    interval: (
      <div className="space-y-2">
        <div className="text-[11.5px] font-medium" style={{color: 'var(--ex-muted)'}}>
          Click interval
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {(
            [
              {k: 'hours', l: 'Hours'},
              {k: 'mins', l: 'Mins'},
              {k: 'secs', l: 'Secs'},
              {k: 'ms', l: 'ms'},
            ] as const
          ).map((f) => (
            <label key={f.k} className="space-y-1">
              <span className="block text-[10.5px]" style={{color: 'var(--ex-muted)'}}>
                {f.l}
              </span>
              <input
                type="number"
                min={0}
                value={config[f.k]}
                onChange={(e) => patch({[f.k]: Math.max(0, Number(e.target.value) || 0)})}
                className="no-spin ex-field h-10 w-full rounded-lg px-3 font-mono text-[13px] outline-none tabular-nums"
                style={{color: 'var(--ex-mono-text)'}}
              />
            </label>
          ))}
        </div>
        <div className="font-mono text-[11px] tabular-nums" style={{color: 'var(--ex-muted)'}}>
          Total delay: {totalMs.toLocaleString()} ms
          {totalMs > 0 ? ` · ${(1000 / totalMs).toFixed(totalMs < 100 ? 1 : 2)} cycles/s` : ' · Maximum speed'}
        </div>
      </div>
    ),
    mouse: (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className="block text-[11.5px] font-medium" style={{color: 'var(--ex-muted)'}}>
            Mouse button
          </span>
          <select
            value={config.mouseButton}
            onChange={(e) => patch({mouseButton: e.target.value as MouseButton})}
            className="ex-field ex-select h-10 w-full rounded-lg px-3 text-[12.5px] outline-none"
          >
            <option value="left" className="ex-option-dark">Left button</option>
            <option value="right" className="ex-option-dark">Right button</option>
            <option value="middle" className="ex-option-dark">Middle button</option>
            <option value="x1" className="ex-option-dark">Side X1</option>
            <option value="x2" className="ex-option-dark">Side X2</option>
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="block text-[11.5px] font-medium" style={{color: 'var(--ex-muted)'}}>
            Click type
          </span>
          <select
            value={config.clickType}
            onChange={(e) => patch({clickType: Number(e.target.value) as ClickType})}
            className="ex-field ex-select h-10 w-full rounded-lg px-3 text-[12.5px] outline-none"
          >
            <option value={1} className="ex-option-dark">Single click</option>
            <option value={2} className="ex-option-dark">Double click</option>
            <option value={3} className="ex-option-dark">Triple click</option>
          </select>
        </label>
      </div>
    ),
    repeat: (
      <div className="space-y-1.5">
        <span className="block text-[11.5px] font-medium" style={{color: 'var(--ex-muted)'}}>
          Repeat mode
        </span>
        <div className="flex items-center gap-2">
          <div className="ex-seg-track grid flex-1 grid-cols-2 gap-0.5 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => patch({repeatMode: 'infinite'})}
              className={`h-8 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                config.repeatMode === 'infinite' ? 'ex-seg-active' : 'ex-muted-btn'
              }`}
            >
              Until stopped
            </button>
            <button
              type="button"
              onClick={() => patch({repeatMode: 'count'})}
              className={`h-8 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                config.repeatMode === 'count' ? 'ex-seg-active' : 'ex-muted-btn'
              }`}
            >
              Repeat count
            </button>
          </div>
          <input
            type="number"
            min={1}
            disabled={config.repeatMode === 'infinite'}
            value={config.repeatCount}
            onChange={(e) => patch({repeatCount: Math.max(1, Math.round(Number(e.target.value) || 1))})}
            aria-label="Repeat count"
            className="no-spin ex-field h-9 w-24 rounded-lg px-3 text-right font-mono text-xs outline-none tabular-nums disabled:opacity-35"
            style={{color: 'var(--ex-mono-text)'}}
          />
        </div>
      </div>
    ),
    cursor: (
      <div className="space-y-2">
        <span className="block text-[11.5px] font-medium" style={{color: 'var(--ex-muted)'}}>
          Cursor position
        </span>
        <div className="ex-seg-track grid grid-cols-2 gap-0.5 rounded-lg p-0.5">
          <button
            type="button"
            onClick={() => patch({cursorMode: 'current'})}
            className={`h-8 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap ${
              config.cursorMode === 'current' ? 'ex-seg-active' : 'ex-muted-btn'
            }`}
          >
            Current cursor
          </button>
          <button
            type="button"
            onClick={() => patch({cursorMode: 'fixed'})}
            className={`h-8 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap ${
              config.cursorMode === 'fixed' ? 'ex-seg-active' : 'ex-muted-btn'
            }`}
          >
            Fixed X / Y
          </button>
        </div>

        {config.cursorMode === 'fixed' && (
          <div className="grid grid-cols-2 gap-2.5 pt-0.5">
            <label className="ex-field flex h-9 items-center gap-2 rounded-lg px-3">
              <span className="text-[11px] font-medium" style={{color: 'var(--ex-muted)'}}>X</span>
              <input
                type="number"
                value={config.fixedX}
                onChange={(e) => patch({fixedX: Math.round(Number(e.target.value) || 0)})}
                className="no-spin w-full bg-transparent text-right font-mono text-xs outline-none tabular-nums"
                style={{color: 'var(--ex-mono-text)'}}
              />
            </label>
            <label className="ex-field flex h-9 items-center gap-2 rounded-lg px-3">
              <span className="text-[11px] font-medium" style={{color: 'var(--ex-muted)'}}>Y</span>
              <input
                type="number"
                value={config.fixedY}
                onChange={(e) => patch({fixedY: Math.round(Number(e.target.value) || 0)})}
                className="no-spin w-full bg-transparent text-right font-mono text-xs outline-none tabular-nums"
                style={{color: 'var(--ex-mono-text)'}}
              />
            </label>
          </div>
        )}
      </div>
    ),
    api: (
      <div className="grid grid-cols-2 gap-2.5">
        <label className="space-y-1.5">
          <span className="block text-[11.5px] font-medium" style={{color: 'var(--ex-muted)'}}>
            Input API
          </span>
          <select
            value={config.inputMethod}
            onChange={(e) => patch({inputMethod: e.target.value as InputMethod})}
            aria-label="Input API"
            className="ex-field ex-select h-9 w-full rounded-lg px-3 text-xs outline-none"
          >
            <option value="sendinput" className="ex-option-dark">SendInput (fast)</option>
            <option value="legacy" className="ex-option-dark">Legacy API</option>
          </select>
        </label>
        <label className="space-y-1.5">
          <span className="block text-[11.5px] font-medium" style={{color: 'var(--ex-muted)'}}>
            Start delay
          </span>
          <div className="ex-field flex h-9 items-center gap-1.5 rounded-lg px-3">
            <input
              type="number"
              min={0}
              value={config.startDelayMs}
              onChange={(e) => patch({startDelayMs: Math.max(0, Number(e.target.value) || 0)})}
              className="no-spin w-full bg-transparent font-mono text-xs outline-none tabular-nums"
              style={{color: 'var(--ex-mono-text)'}}
            />
            <span className="text-[10.5px]" style={{color: 'var(--ex-muted)'}}>ms</span>
          </div>
        </label>
      </div>
    ),
  };

  const keySections: Record<KeySectionId, ReactNode> = {
    mode: (
      <div className="space-y-1.5">
        <span className="block text-[11.5px] font-medium" style={{color: 'var(--ex-muted)'}}>
          Send mode
        </span>
        <div className="ex-seg-track grid grid-cols-2 gap-0.5 rounded-lg p-0.5">
          <button
            type="button"
            onClick={() => patch({keyMode: 'single'})}
            className={`h-8 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap ${
              config.keyMode === 'single' ? 'ex-seg-active' : 'ex-muted-btn'
            }`}
          >
            Single key / VK
          </button>
          <button
            type="button"
            onClick={() => patch({keyMode: 'text'})}
            className={`h-8 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap ${
              config.keyMode === 'text' ? 'ex-seg-active' : 'ex-muted-btn'
            }`}
          >
            Unicode text
          </button>
        </div>
      </div>
    ),
    input:
      config.keyMode === 'single' ? (
        <KeyCaptureControl
          label="Target key"
          vkCode={config.vkCode}
          keyLabel={config.keyLabel}
          showBrowser
          showHex={false}
          onChange={(vk, label, code) => patch({vkCode: vk, keyLabel: label, keyCode: code})}
        />
      ) : (
        <div className="space-y-2.5">
          <label className="block space-y-1.5">
            <span className="block text-[11.5px] font-medium" style={{color: 'var(--ex-muted)'}}>
              Text payload
            </span>
            <input
              type="text"
              value={config.textPayload}
              onChange={(e) => patch({textPayload: e.target.value})}
              placeholder="Text to spam..."
              className="ex-field h-10 w-full rounded-lg px-3 text-[12.5px] outline-none placeholder:text-zinc-500"
            />
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 text-[12px]" style={{color: 'var(--ex-text)'}}>
            <input
              type="checkbox"
              checked={config.pressEnterAfterText}
              onChange={(e) => patch({pressEnterAfterText: e.target.checked})}
              className="ex-check"
            />
            Press Enter after each send
          </label>
        </div>
      ),
    modifiers: (
      <div className="space-y-1.5">
        <span className="block text-[11.5px] font-medium" style={{color: 'var(--ex-muted)'}}>
          Held modifiers
        </span>
        <div className="grid grid-cols-4 gap-2">
          {(['ctrl', 'shift', 'alt', 'win'] as (keyof ModifierFlags)[]).map((m) => {
            const activeMod = config.modifiers[m];
            return (
              <button
                key={m}
                type="button"
                aria-pressed={activeMod}
                onClick={() => toggleMod(m)}
                className={`h-9 rounded-lg text-[11.5px] font-medium capitalize transition-colors whitespace-nowrap ${
                  activeMod
                    ? 'border border-[var(--ex-accent)] bg-[color-mix(in_srgb,var(--ex-accent)_14%,transparent)]'
                    : 'ex-btn-ghost'
                }`}
                style={activeMod ? {color: 'var(--ex-title-text)'} : undefined}
              >
                {m}
              </button>
            );
          })}
        </div>
      </div>
    ),
    timing: (
      <div className="grid grid-cols-2 gap-2.5">
        <label className="space-y-1.5">
          <span className="block text-[11.5px] font-medium" style={{color: 'var(--ex-muted)'}}>
            Interval
          </span>
          <div className="ex-field flex h-10 items-center gap-1.5 rounded-lg px-3">
            <input
              type="number"
              min={0}
              value={totalMs}
              onChange={(e) => patch({hours: 0, mins: 0, secs: 0, ms: Math.max(0, Number(e.target.value) || 0)})}
              className="no-spin w-full bg-transparent font-mono text-[13px] outline-none tabular-nums"
              style={{color: 'var(--ex-mono-text)'}}
            />
            <span className="text-[10.5px]" style={{color: 'var(--ex-muted)'}}>ms</span>
          </div>
        </label>
        <label className="space-y-1.5">
          <span className="block text-[11.5px] font-medium" style={{color: 'var(--ex-muted)'}}>
            Hold duration
          </span>
          <div className="ex-field flex h-10 items-center gap-1.5 rounded-lg px-3">
            <input
              type="number"
              min={0}
              value={config.holdMs}
              onChange={(e) => patch({holdMs: Math.max(0, Number(e.target.value) || 0)})}
              className="no-spin w-full bg-transparent font-mono text-[13px] outline-none tabular-nums"
              style={{color: 'var(--ex-mono-text)'}}
            />
            <span className="text-[10.5px]" style={{color: 'var(--ex-muted)'}}>ms</span>
          </div>
        </label>
      </div>
    ),
  };

  const renderClickerContent = () => {
    const visibleBasic = layout.clickerOrder.filter(
      (s) => BASIC_CLICKER_SECTIONS.includes(s) && !layout.hiddenSections.includes(`clicker:${s}`)
    );
    const visibleAdv = layout.clickerOrder.filter(
      (s) => !BASIC_CLICKER_SECTIONS.includes(s) && !layout.hiddenSections.includes(`clicker:${s}`)
    );

    return (
      <div className={gapClass}>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.95fr)]">
          {/* Primary Timing & Mouse Settings */}
          <section className="ex-panel-surface space-y-5 p-5">
            <div className="ex-divider-b pb-2.5">
              <h2 className="ex-display text-[14px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
                Timing &amp; mouse
              </h2>
              <p className="text-[11.5px]" style={{color: 'var(--ex-muted)'}}>
                Configure click cadence, target button, and multi-click behavior.
              </p>
            </div>
            {visibleBasic.map((secId) => (
              <div key={secId}>{clickerSections[secId]}</div>
            ))}
            {visibleAdv.filter((s) => s === 'repeat').map((secId) => (
              <div key={secId} className="ex-divider-t pt-4">
                {clickerSections[secId]}
              </div>
            ))}
          </section>

          {/* Triggers, Coordinates & Engine */}
          <section className="ex-panel-surface space-y-5 p-5">
            <div className="ex-divider-b pb-2.5">
              <h2 className="ex-display text-[14px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
                Trigger &amp; execution
              </h2>
              <p className="text-[11.5px]" style={{color: 'var(--ex-muted)'}}>
                Global hotkeys, target coordinates, and Windows input engine.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <span className="block text-[11.5px] font-medium" style={{color: 'var(--ex-muted)'}}>
                  Trigger mode
                </span>
                <select
                  value={config.triggerMode}
                  onChange={(e) => patch({triggerMode: e.target.value as TriggerMode})}
                  aria-label="Trigger mode"
                  className="ex-field ex-select h-9 w-full rounded-lg px-3 text-xs outline-none"
                >
                  <option value="toggle" className="ex-option-dark">Toggle on / off</option>
                  <option value="hold" className="ex-option-dark">Hold to run</option>
                </select>
              </div>
              <KeyCaptureControl
                label="Start / Stop hotkey"
                vkCode={config.hotkeyVk}
                keyLabel={config.hotkeyLabel}
                onChange={(vk, label) => patch({hotkeyVk: vk, hotkeyLabel: label})}
              />
            </div>

            {visibleAdv.filter((s) => s !== 'repeat').map((secId) => (
              <div key={secId} className="ex-divider-t pt-4">
                {clickerSections[secId]}
              </div>
            ))}

            <div className="ex-divider-t pt-4">
              <KeyCaptureControl
                label="Emergency kill switch"
                vkCode={config.killVk}
                keyLabel={config.killLabel}
                onChange={(vk, label) => patch({killVk: vk, killLabel: label})}
              />
            </div>
          </section>
        </div>

        <section className="ex-panel-surface p-5">
          <TimingSafetyPanel config={config} onPatch={patch} />
        </section>

        <LiveTesterPanel config={config} runner={runner} />
      </div>
    );
  };

  const renderKeysContent = () => {
    const showInput = !layout.hiddenSections.includes('keys:input');
    const showMode = !layout.hiddenSections.includes('keys:mode');
    const showMods = !layout.hiddenSections.includes('keys:modifiers');
    const showTiming = !layout.hiddenSections.includes('keys:timing');

    return (
      <div className={gapClass}>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.95fr)]">
          {/* Primary Payload & Timing */}
          <section className="ex-panel-surface space-y-5 p-5">
            <div className="ex-divider-b pb-2.5">
              <h2 className="ex-display text-[14px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
                Key payload &amp; timing
              </h2>
              <p className="text-[11.5px]" style={{color: 'var(--ex-muted)'}}>
                Send any virtual key or Unicode text string at a custom interval.
              </p>
            </div>
            {showMode && <div>{keySections.mode}</div>}
            {showInput && <div>{keySections.input}</div>}
            {showTiming && <div className="ex-divider-t pt-4">{keySections.timing}</div>}
          </section>

          {/* Triggers, Modifiers & Raw VK */}
          <section className="ex-panel-surface space-y-5 p-5">
            <div className="ex-divider-b pb-2.5">
              <h2 className="ex-display text-[14px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
                Trigger &amp; modifiers
              </h2>
              <p className="text-[11.5px]" style={{color: 'var(--ex-muted)'}}>
                Hotkeys, modifier holds, raw VK hex override, and safety kill switch.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <span className="block text-[11.5px] font-medium" style={{color: 'var(--ex-muted)'}}>
                  Trigger mode
                </span>
                <select
                  value={config.triggerMode}
                  onChange={(e) => patch({triggerMode: e.target.value as TriggerMode})}
                  aria-label="Trigger mode"
                  className="ex-field ex-select h-9 w-full rounded-lg px-3 text-xs outline-none"
                >
                  <option value="toggle" className="ex-option-dark">Toggle on / off</option>
                  <option value="hold" className="ex-option-dark">Hold to run</option>
                </select>
              </div>
              <KeyCaptureControl
                label="Start / Stop hotkey"
                vkCode={config.hotkeyVk}
                keyLabel={config.hotkeyLabel}
                onChange={(vk, label) => patch({hotkeyVk: vk, hotkeyLabel: label})}
              />
            </div>

            {showMods && <div className="ex-divider-t pt-4">{keySections.modifiers}</div>}

            {config.keyMode === 'single' && (
              <div className="ex-divider-t space-y-1.5 pt-4">
                <span className="block text-[11.5px] font-medium" style={{color: 'var(--ex-muted)'}}>
                  Raw VK hex code
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={hexDraft}
                    onChange={(e) => {
                      setHexDraft(e.target.value);
                      setHexErr(false);
                    }}
                    onBlur={commitAdvancedHex}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        commitAdvancedHex();
                        e.currentTarget.blur();
                      }
                    }}
                    aria-label="Raw VK hex"
                    placeholder="0x20"
                    className={`ex-field h-9 w-28 rounded-lg px-3 font-mono text-xs outline-none tabular-nums ${
                      hexErr ? '!border-rose-400' : ''
                    }`}
                    style={{color: 'var(--ex-mono-text)'}}
                  />
                  <span className="text-[11px]" style={{color: 'var(--ex-muted)'}}>
                    {hexErr ? 'Use 0x01–0xFE or 1–254.' : 'Accepts hex (0x20) or decimal (32)'}
                  </span>
                </div>
              </div>
            )}

            <div className="ex-divider-t pt-4">
              <KeyCaptureControl
                label="Emergency kill switch"
                vkCode={config.killVk}
                keyLabel={config.killLabel}
                onChange={(vk, label) => patch({killVk: vk, killLabel: label})}
              />
            </div>
          </section>
        </div>

        <section className="ex-panel-surface p-5">
          <TimingSafetyPanel config={config} onPatch={patch} />
        </section>

        <LiveTesterPanel config={config} runner={runner} />
      </div>
    );
  };

  const navItems: Array<{
    id: WorkspaceView;
    label: string;
    icon: typeof MousePointerClick;
    meta?: string;
  }> = [
    ...visibleEngineTabs.map((id) => ({
      id,
      label: layout.tabLabels[id],
      icon: id === 'clicker' ? MousePointerClick : Keyboard,
    })),
    {
      id: 'ahk',
      label: 'AHK Runner',
      icon: FileCode2,
    },
    {
      id: 'watchdog',
      label: 'Watchdog',
      icon: ShieldCheck,
      meta: watchdog.enabled ? 'On' : undefined,
    },
  ];

  const headerMeta: Record<WorkspaceView, {title: string; subtitle: string}> = {
    clicker: {
      title: layout.tabLabels.clicker,
      subtitle: `${totalMs.toLocaleString()} ms interval · ${config.mouseButton} ×${config.clickType}`,
    },
    keys: {
      title: layout.tabLabels.keys,
      subtitle:
        config.keyMode === 'single'
          ? `${config.keyLabel} (${formatVkHex(config.vkCode)}) · ${totalMs.toLocaleString()} ms`
          : `Unicode text · ${totalMs.toLocaleString()} ms`,
    },
    ahk: {
      title: ahkScriptName ? ahkScriptName.replace(/\.(ahk|txt)$/i, '') : 'AHK Runner',
      subtitle: 'AutoHotkey script runner, native dock, and inspector',
    },
    watchdog: {
      title: 'Watchdog',
      subtitle: watchdog.enabled
        ? `Armed · ${watchdogRuntime.restartCount} ${watchdogRuntime.restartCount === 1 ? 'restart' : 'restarts'} · Discord alerts`
        : 'Crash recovery and Discord webhook alerts',
    },
  };

  const currentMeta = studioOpen
    ? {title: 'Customize Studio', subtitle: `Editing look for profile “${activeProfile.name}”`}
    : headerMeta[activeView];

  const sidebarPos = cs.sidebarPosition || 'left';
  const isTopBar = sidebarPos === 'top';
  const isRightRail = sidebarPos === 'right';
  const showNavIcons = cs.showNavIcons !== false;
  const showHeaderSubtitles = cs.showHeaderSubtitles !== false;
  const brandStyle: BrandStyle = cs.brandStyle || 'plain';

  const renderBrandWordmark = (title: string) => {
    const clean = title || 'ExpieTask';
    if (brandStyle === 'upper') return clean.toUpperCase();
    if (brandStyle === 'bracket') return `[${clean}]`;
    if (brandStyle === 'accent') {
      const split = Math.max(1, Math.ceil(clean.length / 2));
      return (
        <>
          <span style={{color: 'var(--ex-accent)'}}>{clean.slice(0, split)}</span>
          {clean.slice(split)}
        </>
      );
    }
    return clean;
  };

  return (
    <div
      className={
        inDesktop
          ? 'flex min-h-screen w-full items-stretch justify-center bg-transparent p-0'
          : `flex min-h-screen w-full items-center justify-center p-4 transition-colors duration-300 md:p-6 ${
              isTransparentShell
                ? isLightTheme
                  ? 'ex-transparency-backdrop-light'
                  : 'ex-transparency-backdrop'
                : ''
            }`
      }
      style={
        inDesktop
          ? undefined
          : {
              backgroundColor: isLightTheme ? '#e4e8ed' : '#090b0f',
            }
      }
    >
      <main
        data-theme={isLightTheme ? 'light' : 'dark'}
        data-box={layout.boxStyle || 'crisp'}
        data-shading={cs.surfaceShading || 'matte'}
        data-text-fx={cs.textEffect || 'none'}
        data-nav={cs.navStyle || 'tint'}
        data-press={cs.pressDepth || 'subtle'}
        data-tabular={cs.tabularNumbers === false ? 'false' : 'true'}
        data-scroll={cs.scrollbarStyle || 'thin'}
        data-transparent={isTransparentShell ? 'true' : 'false'}
        data-anim-paused={perfBudget.paused ? 'true' : 'false'}
        data-low-power={!perfBudget.allowBlur ? 'true' : 'false'}
        className={`ex-theme-shell relative flex w-full flex-col overflow-hidden ${
          inDesktop
            ? miniMode
              ? 'h-auto min-h-0 shadow-none'
              : 'h-screen min-h-0 shadow-none'
            : miniMode
              ? 'h-auto min-h-0'
              : 'h-[min(860px,calc(100vh-2rem))] min-h-[540px] md:h-[min(860px,calc(100vh-3rem))]'
        }`}
        style={
          miniMode
            ? {...shellStyle, maxWidth: inDesktop ? '100%' : '580px', ...(inDesktop ? {boxShadow: 'none'} : {})}
            : inDesktop
              ? {...shellStyle, maxWidth: '100%', boxShadow: 'none'}
              : shellStyle
        }
      >
        {/* Ultra-lightweight scoped backdrop stage: CSS drifts, GIFs, particle canvas, glow pulse, vignette, sticker */}
        <AtmosphereLayer
          cs={cs}
          bgMode={config.bgMode}
          bgImageDataUrl={config.bgImageDataUrl}
          bgMediaUrl={config.bgMediaUrl}
          bgAssetId={config.bgAssetId}
          bgFit={config.bgFit}
          bgPosition={config.bgPosition}
          bgBlurPx={config.bgBlurPx}
          scrimOpacity={config.scrimOpacity}
          accentColor={layout.accentColor}
          isLightTheme={isLightTheme}
          budget={perfBudget}
        />

        {miniMode && (
          <MiniHudBar
            title={layout.appTitle || 'ExpieTask'}
            profileName={activeProfile.name}
            config={config}
            runner={runner}
            watchdogEnabled={watchdog.enabled}
            onExpand={() => setMiniMode(false)}
          />
        )}

        {/* Studio Workspace Grid: Sidebar (left/right) or Top Bar + Main Canvas (hidden when in Mini mode so AhkPanel & Watchdog stay alive) */}
        <div
          className={
            miniMode
              ? 'hidden'
              : isTopBar
                ? 'relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden'
                : 'relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden md:grid'
          }
          style={
            miniMode || isTopBar
              ? undefined
              : {
                  gridTemplateColumns: isRightRail
                    ? 'minmax(0,1fr) var(--ex-sidebar-w, 232px)'
                    : 'var(--ex-sidebar-w, 232px) minmax(0,1fr)',
                }
          }
        >
          {/* Desktop Sidebar Navigation (hidden when layout is Top Bar) */}
          {!isTopBar && (
            <aside
              className={`ex-sidebar ex-scroll hidden min-h-0 flex-col justify-between overflow-y-auto p-4 md:flex ${
                isRightRail ? 'order-2 ex-divider-l' : 'ex-divider-r'
              }`}
            >
              <div className="space-y-6">
                {/* Brand Zone (single text element wordmark) */}
                <div
                  data-tauri-drag-region={inDesktop ? true : undefined}
                  onMouseDown={
                    inDesktop
                      ? (e) => {
                          if ((e.target as HTMLElement).closest('button, input, select')) return;
                          void startNativeDrag();
                        }
                      : undefined
                  }
                  className={`px-2 pt-1 ${inDesktop ? 'cursor-grab active:cursor-grabbing select-none' : ''}`}
                >
                  <h1 className="ex-title ex-text-fx truncate font-semibold tracking-tight select-none">
                    {renderBrandWordmark(layout.appTitle)}
                  </h1>
                </div>

                {/* Primary Tool Navigation */}
                <nav aria-label="Primary tools" className="space-y-1">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = !studioOpen && activeView === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectView(item.id)}
                        className={`ex-nav-item flex h-9 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-[12.5px] font-medium whitespace-nowrap ${
                          isActive ? 'ex-nav-item-active' : ''
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          {showNavIcons && (
                            <Icon className="ex-nav-icon h-4 w-4 shrink-0" aria-hidden="true" />
                          )}
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.meta && (
                          <span className="shrink-0 font-mono text-[10.5px] text-emerald-400">
                            {item.meta}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
              </div>

              {/* Sidebar Utility Footer */}
              <div className="ex-divider-t space-y-2.5 pt-4">
                <div className="space-y-1">
                  <div className="px-1 text-[10.5px] font-medium" style={{color: 'var(--ex-muted)'}}>
                    Active profile
                  </div>
                <ProfileMenu
                  placement="sidebar"
                  profiles={store.profiles}
                  activeId={activeProfile.id}
                  onSelect={(id) => setStore((prev) => ({...prev, activeId: id}))}
                  onCreate={(name) => setStore((prev) => addProfile(prev, name, config))}
                  onRename={(id, name) => setStore((prev) => renameProfile(prev, id, name))}
                  onDuplicate={(id) => setStore((prev) => duplicateProfile(prev, id))}
                  onDelete={(id) => setStore((prev) => deleteProfile(prev, id))}
                  onImport={(name, importedConfig) =>
                    setStore((prev) => importProfileFromCode(prev, name, importedConfig))
                  }
                />
              </div>

                <button
                  type="button"
                  onClick={() => setStudioOpen((v) => !v)}
                  title={`Open Customize Studio (${layout.editHotkeyLabel})`}
                  className={`ex-nav-item flex h-9 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-[12px] font-medium whitespace-nowrap ${
                    studioOpen ? 'ex-nav-item-active' : ''
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {showNavIcons && (
                      <SlidersHorizontal className="ex-nav-icon h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>Customize</span>
                  </span>
                  <span className="font-mono text-[10px]" style={{color: 'var(--ex-muted)'}}>
                    {layout.editHotkeyLabel}
                  </span>
                </button>
              </div>
            </aside>
          )}

          {/* Main Workspace Column */}
          <div
            className={`flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden ${
              !isTopBar && isRightRail ? 'order-1' : ''
            }`}
          >
            {/* Compact Top Header Bar (acts as drag bar in frameless Tauri window) */}
            <header
              data-tauri-drag-region={inDesktop ? true : undefined}
              onMouseDown={
                inDesktop
                  ? (e) => {
                      if ((e.target as HTMLElement).closest('button, input, select')) return;
                      void startNativeDrag();
                    }
                  : undefined
              }
              className={`ex-topbar ex-divider-b flex items-center justify-between gap-4 px-5 py-3.5 md:px-6 ${
                inDesktop ? 'cursor-grab active:cursor-grabbing select-none' : ''
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-baseline gap-2.5">
                  <span
                    className={`ex-title ex-text-fx truncate font-semibold tracking-tight ${
                      isTopBar ? '' : 'md:hidden'
                    }`}
                  >
                    {renderBrandWordmark(layout.appTitle)}
                  </span>
                  <h2
                    className={`ex-display truncate text-[15px] font-semibold tracking-tight ${
                      isTopBar ? 'hidden sm:inline' : ''
                    }`}
                    style={{color: 'var(--ex-title-text)'}}
                  >
                    {currentMeta.title}
                  </h2>
                </div>
                {showHeaderSubtitles && (
                  <p className="hidden truncate text-[11.5px] sm:block" style={{color: 'var(--ex-muted)'}}>
                    {currentMeta.subtitle}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <div className={isTopBar ? '' : 'md:hidden'}>
                  <ProfileMenu
                    placement="topbar"
                    profiles={store.profiles}
                    activeId={activeProfile.id}
                    onSelect={(id) => setStore((prev) => ({...prev, activeId: id}))}
                    onCreate={(name) => setStore((prev) => addProfile(prev, name, config))}
                    onRename={(id, name) => setStore((prev) => renameProfile(prev, id, name))}
                    onDuplicate={(id) => setStore((prev) => duplicateProfile(prev, id))}
                    onDelete={(id) => setStore((prev) => deleteProfile(prev, id))}
                    onImport={(name, importedConfig) =>
                      setStore((prev) => importProfileFromCode(prev, name, importedConfig))
                    }
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setStudioOpen((v) => !v)}
                  title={`Open Customize Studio (${layout.editHotkeyLabel})`}
                  aria-label="Open Customize Studio"
                  className={`flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg px-2.5 text-[11.5px] font-medium whitespace-nowrap ${
                    studioOpen ? 'ex-nav-item-active' : 'ex-btn-ghost'
                  } ${isTopBar ? '' : 'w-8 px-0 md:hidden'}`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  {isTopBar && <span className="hidden sm:inline">Customize</span>}
                </button>

                <button
                  type="button"
                  onClick={() => setMiniMode(true)}
                  title="Collapse to compact Mini HUD overlay"
                  aria-label="Open Mini HUD"
                  className="ex-btn-ghost flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Mini</span>
                </button>

                <button
                  type="button"
                  onClick={togglePin}
                  aria-pressed={config.alwaysOnTop}
                  title={
                    config.alwaysOnTop
                      ? 'Pinned: stays overlaid above other apps. Click to allow tabbing out.'
                      : 'Unpinned: tabs behind other apps normally. Click to keep overlaid.'
                  }
                  className={`flex h-8 items-center gap-1.5 rounded-lg px-3 text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    config.alwaysOnTop
                      ? 'border border-[var(--ex-accent)] bg-[color-mix(in_srgb,var(--ex-accent)_14%,transparent)]'
                      : 'ex-btn-ghost'
                  }`}
                  style={config.alwaysOnTop ? {color: 'var(--ex-title-text)'} : undefined}
                >
                  {config.alwaysOnTop ? <Pin className="h-3.5 w-3.5" /> : <PinOff className="h-3.5 w-3.5" />}
                  {config.alwaysOnTop ? 'Pinned' : 'Pin'}
                </button>

                {inDesktop && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void minimizeNativeWindow()}
                      title="Minimize"
                      aria-label="Minimize window"
                      className="ex-btn-ghost flex h-8 w-8 items-center justify-center rounded-lg"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void closeNativeWindow()}
                      title="Close"
                      aria-label="Close window"
                      className="ex-btn-ghost flex h-8 w-8 items-center justify-center rounded-lg hover:border-rose-400/40 hover:bg-rose-500/20 hover:text-rose-200"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </header>

            {/* Horizontal Nav (always shown in Top Bar mode, or on narrow screens) */}
            <nav
              aria-label="Primary tools horizontal"
              className={`ex-divider-b flex gap-1 overflow-x-auto px-4 py-2 md:px-6 ${
                isTopBar ? '' : 'md:hidden'
              }`}
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = !studioOpen && activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectView(item.id)}
                    className={`flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[11.5px] font-medium whitespace-nowrap transition-colors ${
                      isActive ? 'ex-nav-item-active' : 'ex-nav-item'
                    }`}
                  >
                    {showNavIcons && (
                      <Icon className="ex-nav-icon h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{item.label}</span>
                    {item.meta && (
                      <span className="font-mono text-[10px] text-emerald-400">{item.meta}</span>
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Main Scrollable Content Canvas */}
            <div
              ref={scrollViewportRef}
              className="ex-scroll ex-contain-panel min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 pb-8 md:p-6 md:pb-8"
            >
              {storageNote && (
                <p className="mb-4 text-[11.5px] leading-snug text-amber-200">{storageNote}</p>
              )}

              {studioOpen ? (
                <CustomizeStudio
                  config={config}
                  profileName={activeProfile.name}
                  budget={perfBudget}
                  onPatch={patch}
                  onPatchLayout={patchLayout}
                  onPatchCustomStyle={patchCustomStyle}
                  onResetLook={resetLook}
                  onResetAll={resetAll}
                  onClose={() => setStudioOpen(false)}
                />
              ) : (
                <>
                  {activeView === 'clicker' && renderClickerContent()}
                  {activeView === 'keys' && renderKeysContent()}
                  {activeView === 'watchdog' && (
                    <WatchdogTab
                      watchdog={watchdog}
                      runtime={watchdogRuntime}
                      logs={watchdogLogs}
                      onChange={patchWatchdog}
                      onTestPing={handleWatchdogTestPing}
                      onClearLogs={handleWatchdogClearLogs}
                      onOpenAhk={() => selectView('ahk')}
                    />
                  )}
                </>
              )}

              {/* Keep AhkPanel mounted continuously so native monitoring, auto-restart & Discord heartbeats stay alive across tabs */}
              <div className={!studioOpen && activeView === 'ahk' ? 'block' : 'hidden'}>
                <AhkPanel
                  config={config}
                  profileName={activeProfile.name}
                  scriptName={ahkScriptName}
                  isActive={!studioOpen && !miniMode && activeView === 'ahk'}
                  scrollContainerRef={scrollViewportRef}
                  onScriptNameChange={setAhkScriptName}
                  onPatch={patch}
                  onNativeFrameChange={setAhkNativeFrame}
                  onOpenWatchdog={() => selectView('watchdog')}
                  onWatchdogSync={handleWatchdogSync}
                  watchdogActionsRef={watchdogActionsRef}
                />
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
