import {
  BorderStyle,
  ClickerSectionId,
  CustomStyleConfig,
  DEFAULT_CONFIG,
  DEFAULT_CUSTOM_STYLE,
  DEFAULT_UI_LAYOUT,
  DEFAULT_WATCHDOG_CONFIG,
  KeySectionId,
  Profile,
  ProfileStore,
  ShadowStyle,
  SpammerConfig,
  StyleColorKey,
  TabId,
  UiLayoutConfig,
  WatchdogConfig,
} from '../types/spammer';

export const PROFILES_KEY = 'expietask_profiles_v1';
const LEGACY_KEY = 'expietask_v3';

function sanitizeOrder<T extends string>(raw: unknown, defaults: T[]): T[] {
  if (!Array.isArray(raw)) return defaults.slice();
  const allowed = new Set<string>(defaults);
  const out: T[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && allowed.has(item) && !out.includes(item as T)) {
      out.push(item as T);
    }
  }
  for (const d of defaults) {
    if (!out.includes(d)) out.push(d);
  }
  return out;
}

function sanitizeColor(raw: unknown, fallback: string): string {
  return typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw) ? raw : fallback;
}

const ALLOWED_COLOR_KEYS: StyleColorKey[] = [
  'titleText',
  'bodyText',
  'mutedText',
  'monoText',
  'activeTabText',
  'accentBtnText',
  'ghostBtnText',
  'shellBg',
  'blockBg',
  'inputBg',
  'trackBg',
  'activeTabBg',
  'ghostBtnBg',
  'accentBtnBg',
  'glowColor',
  'shellBorder',
  'blockBorder',
  'inputBorder',
  'btnBorder',
  'dividerColor',
  'focusRing',
];

function sanitizeCustomStyle(raw: unknown): CustomStyleConfig {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Partial<CustomStyleConfig>;
  const colors: Partial<Record<StyleColorKey, string>> = {};
  if (s.colors && typeof s.colors === 'object') {
    for (const k of ALLOWED_COLOR_KEYS) {
      const val = (s.colors as Record<string, unknown>)[k];
      if (typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val)) {
        colors[k] = val.toLowerCase();
      }
    }
  }
  const colorAlpha: Partial<Record<StyleColorKey, number>> = {};
  if (s.colorAlpha && typeof s.colorAlpha === 'object') {
    for (const k of ALLOWED_COLOR_KEYS) {
      const val = (s.colorAlpha as Record<string, unknown>)[k];
      if (typeof val === 'number' && Number.isFinite(val)) {
        colorAlpha[k] = Math.max(0, Math.min(1, Number(val.toFixed(2))));
      }
    }
  }
  const borderStyle: BorderStyle =
    s.borderStyle === 'dashed' || s.borderStyle === 'dotted' || s.borderStyle === 'none'
      ? s.borderStyle
      : 'solid';
  const shadowStyle: ShadowStyle =
    s.shadowStyle === 'none' || s.shadowStyle === 'deep' || s.shadowStyle === 'hard'
      ? s.shadowStyle
      : 'soft';
  const recentRaw = Array.isArray(s.recentColors) ? s.recentColors : DEFAULT_CUSTOM_STYLE.recentColors;
  const recentColors: string[] = [];
  for (const c of recentRaw) {
    if (typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c)) {
      const norm = c.toLowerCase();
      if (!recentColors.includes(norm)) recentColors.push(norm);
    }
    if (recentColors.length >= 8) break;
  }
  return {
    colors,
    colorAlpha,
    borderWidthPx:
      typeof s.borderWidthPx === 'number' && Number.isFinite(s.borderWidthPx)
        ? Math.max(0, Math.min(4, Number(s.borderWidthPx.toFixed(1))))
        : DEFAULT_CUSTOM_STYLE.borderWidthPx,
    borderStyle,
    innerRadiusPx:
      typeof s.innerRadiusPx === 'number' && Number.isFinite(s.innerRadiusPx)
        ? Math.max(0, Math.min(24, Math.round(s.innerRadiusPx)))
        : DEFAULT_CUSTOM_STYLE.innerRadiusPx,
    blockOpacity:
      typeof s.blockOpacity === 'number' && Number.isFinite(s.blockOpacity)
        ? Math.max(0.1, Math.min(1, Number(s.blockOpacity.toFixed(2))))
        : DEFAULT_CUSTOM_STYLE.blockOpacity,
    blockBlurPx:
      typeof s.blockBlurPx === 'number' && Number.isFinite(s.blockBlurPx)
        ? Math.max(0, Math.min(20, Math.round(s.blockBlurPx)))
        : DEFAULT_CUSTOM_STYLE.blockBlurPx,
    shadowStyle,
    glowStrength:
      typeof s.glowStrength === 'number' && Number.isFinite(s.glowStrength)
        ? Math.max(0, Math.min(1, Number(s.glowStrength.toFixed(2))))
        : DEFAULT_CUSTOM_STYLE.glowStrength,
    monoFontId:
      typeof s.monoFontId === 'string' && s.monoFontId.trim()
        ? s.monoFontId.trim()
        : DEFAULT_CUSTOM_STYLE.monoFontId,
    titleScale:
      typeof s.titleScale === 'number' && Number.isFinite(s.titleScale)
        ? Math.max(0.85, Math.min(1.5, Number(s.titleScale.toFixed(2))))
        : DEFAULT_CUSTOM_STYLE.titleScale,
    letterSpacingEm:
      typeof s.letterSpacingEm === 'number' && Number.isFinite(s.letterSpacingEm)
        ? Math.max(-0.03, Math.min(0.12, Number(s.letterSpacingEm.toFixed(3))))
        : DEFAULT_CUSTOM_STYLE.letterSpacingEm,
    recentColors,
  };
}

function sanitizeLayout(raw: unknown): UiLayoutConfig {
  const l = (raw && typeof raw === 'object' ? raw : {}) as Partial<UiLayoutConfig>;
  const tabOrder = sanitizeOrder<TabId>(l.tabOrder, DEFAULT_UI_LAYOUT.tabOrder);
  const hiddenRaw = Array.isArray(l.hiddenTabs)
    ? l.hiddenTabs.filter((t): t is TabId => typeof t === 'string' && tabOrder.includes(t as TabId))
    : [];
  // Always keep at least one tab visible
  const hiddenTabs = hiddenRaw.length >= tabOrder.length ? hiddenRaw.slice(0, tabOrder.length - 1) : hiddenRaw;
  const labelsRaw: Partial<Record<string, string>> =
    l.tabLabels && typeof l.tabLabels === 'object' ? (l.tabLabels as Record<string, string>) : {};
  const upgradeLabel = (rawVal: unknown, legacy: string, next: string) => {
    const clean = typeof rawVal === 'string' ? rawVal.trim().slice(0, 16) : '';
    if (!clean || clean === legacy) return next;
    return clean;
  };
  const tabLabels: Record<TabId, string> = {
    clicker: upgradeLabel(labelsRaw.clicker, 'Clicker', 'Autoclicker'),
    keys: upgradeLabel(labelsRaw.keys, 'Keys', 'Keyspammer'),
  };
  return {
    appTitle: typeof l.appTitle === 'string' && l.appTitle.trim() ? l.appTitle.trim().slice(0, 24) : DEFAULT_UI_LAYOUT.appTitle,
    tabOrder,
    hiddenTabs,
    tabLabels,
    clickerOrder: sanitizeOrder<ClickerSectionId>(l.clickerOrder, DEFAULT_UI_LAYOUT.clickerOrder),
    keyOrder: sanitizeOrder<KeySectionId>(l.keyOrder, DEFAULT_UI_LAYOUT.keyOrder),
    hiddenSections: Array.isArray(l.hiddenSections)
      ? l.hiddenSections.filter((s): s is string => typeof s === 'string')
      : [],
    widthPx: typeof l.widthPx === 'number' ? Math.max(320, Math.min(560, Math.round(l.widthPx))) : DEFAULT_UI_LAYOUT.widthPx,
    radiusPx: typeof l.radiusPx === 'number' ? Math.max(0, Math.min(28, Math.round(l.radiusPx))) : DEFAULT_UI_LAYOUT.radiusPx,
    density: l.density === 'compact' || l.density === 'roomy' ? l.density : 'normal',
    boxStyle: l.boxStyle === 'pill' || l.boxStyle === 'crisp' || l.boxStyle === 'tactile' ? l.boxStyle : 'soft',
    fontScale: typeof l.fontScale === 'number' ? Math.max(0.85, Math.min(1.25, Number(l.fontScale.toFixed(2)))) : DEFAULT_UI_LAYOUT.fontScale,
    accentColor: sanitizeColor(l.accentColor, DEFAULT_UI_LAYOUT.accentColor),
    surfaceColor: sanitizeColor(l.surfaceColor, DEFAULT_UI_LAYOUT.surfaceColor),
    borderColor: sanitizeColor(l.borderColor, DEFAULT_UI_LAYOUT.borderColor),
    textColor: sanitizeColor(l.textColor, DEFAULT_UI_LAYOUT.textColor),
    editHotkeyVk: typeof l.editHotkeyVk === 'number' && l.editHotkeyVk >= 1 && l.editHotkeyVk <= 254 ? l.editHotkeyVk : DEFAULT_UI_LAYOUT.editHotkeyVk,
    editHotkeyLabel: typeof l.editHotkeyLabel === 'string' && l.editHotkeyLabel.trim() ? l.editHotkeyLabel.trim().slice(0, 12) : DEFAULT_UI_LAYOUT.editHotkeyLabel,
    customStyle: sanitizeCustomStyle(l.customStyle),
  };
}

function sanitizeWatchdog(raw: unknown): WatchdogConfig {
  const w = (raw && typeof raw === 'object' ? raw : {}) as Partial<WatchdogConfig>;
  const clampNum = (val: unknown, fallback: number, min: number, max: number) =>
    typeof val === 'number' && Number.isFinite(val)
      ? Math.max(min, Math.min(max, Math.round(val)))
      : fallback;
  const hb = w.heartbeatMins;
  const heartbeatMins: WatchdogConfig['heartbeatMins'] =
    hb === 30 || hb === 60 || hb === 120 ? hb : 0;
  return {
    enabled: typeof w.enabled === 'boolean' ? w.enabled : DEFAULT_WATCHDOG_CONFIG.enabled,
    autoRestartOnCrash:
      typeof w.autoRestartOnCrash === 'boolean'
        ? w.autoRestartOnCrash
        : DEFAULT_WATCHDOG_CONFIG.autoRestartOnCrash,
    autoRestartOnFreeze:
      typeof w.autoRestartOnFreeze === 'boolean'
        ? w.autoRestartOnFreeze
        : DEFAULT_WATCHDOG_CONFIG.autoRestartOnFreeze,
    freezeTimeoutSec: clampNum(w.freezeTimeoutSec, DEFAULT_WATCHDOG_CONFIG.freezeTimeoutSec, 5, 300),
    cooldownSec: clampNum(w.cooldownSec, DEFAULT_WATCHDOG_CONFIG.cooldownSec, 1, 120),
    maxRestarts: clampNum(w.maxRestarts, DEFAULT_WATCHDOG_CONFIG.maxRestarts, 0, 100),
    webhookUrl: typeof w.webhookUrl === 'string' ? w.webhookUrl.trim().slice(0, 300) : '',
    alertOnCrash:
      typeof w.alertOnCrash === 'boolean' ? w.alertOnCrash : DEFAULT_WATCHDOG_CONFIG.alertOnCrash,
    alertOnRestart:
      typeof w.alertOnRestart === 'boolean'
        ? w.alertOnRestart
        : DEFAULT_WATCHDOG_CONFIG.alertOnRestart,
    alertOnMaxRestarts:
      typeof w.alertOnMaxRestarts === 'boolean'
        ? w.alertOnMaxRestarts
        : DEFAULT_WATCHDOG_CONFIG.alertOnMaxRestarts,
    alertOnManual:
      typeof w.alertOnManual === 'boolean'
        ? w.alertOnManual
        : DEFAULT_WATCHDOG_CONFIG.alertOnManual,
    heartbeatMins,
  };
}

function sanitizeConfig(raw: unknown): SpammerConfig {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Partial<SpammerConfig> & {bgMode?: string};
  const bgFit = p.bgFit === 'contain' || p.bgFit === 'fill' ? p.bgFit : 'cover';
  const bgPosition =
    p.bgPosition === 'top' || p.bgPosition === 'bottom' || p.bgPosition === 'left' || p.bgPosition === 'right'
      ? p.bgPosition
      : 'center';
  const bgBlurPx =
    typeof p.bgBlurPx === 'number' && !Number.isNaN(p.bgBlurPx)
      ? Math.max(0, Math.min(16, Math.round(p.bgBlurPx)))
      : DEFAULT_CONFIG.bgBlurPx;
  const fontWeight = p.fontWeight === '500' || p.fontWeight === '700' ? p.fontWeight : '400';
  return {
    ...DEFAULT_CONFIG,
    ...p,
    bgMode: p.bgMode === 'image' ? 'image' : 'color',
    bgFit,
    bgPosition,
    bgBlurPx,
    fontWeight,
    modifiers: {...DEFAULT_CONFIG.modifiers, ...(p.modifiers || {})},
    watchdog: sanitizeWatchdog(p.watchdog),
    uiLayout: sanitizeLayout(p.uiLayout),
  };
}

export function cloneConfig(c: SpammerConfig): SpammerConfig {
  return {
    ...c,
    modifiers: {...c.modifiers},
    watchdog: {...DEFAULT_WATCHDOG_CONFIG, ...(c.watchdog || {})},
    uiLayout: {
      ...c.uiLayout,
      tabOrder: c.uiLayout.tabOrder.slice(),
      hiddenTabs: c.uiLayout.hiddenTabs.slice(),
      tabLabels: {...c.uiLayout.tabLabels},
      clickerOrder: c.uiLayout.clickerOrder.slice(),
      keyOrder: c.uiLayout.keyOrder.slice(),
      hiddenSections: c.uiLayout.hiddenSections.slice(),
      customStyle: {
        ...c.uiLayout.customStyle,
        colors: {...c.uiLayout.customStyle.colors},
        colorAlpha: {...c.uiLayout.customStyle.colorAlpha},
        recentColors: c.uiLayout.customStyle.recentColors.slice(),
      },
    },
  };
}

function makeId(): string {
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function makeUniqueName(base: string, existing: Profile[], ignoreId?: string): string {
  const clean = base.trim().slice(0, 32) || 'Profile';
  const taken = new Set(
    existing.filter((p) => p.id !== ignoreId).map((p) => p.name.toLowerCase())
  );
  if (!taken.has(clean.toLowerCase())) return clean;
  for (let i = 2; i < 100; i++) {
    const candidate = `${clean} ${i}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  return `${clean} ${Date.now().toString().slice(-3)}`;
}

export function createDefaultStore(initialConfig?: SpammerConfig): ProfileStore {
  const p: Profile = {
    id: 'default',
    name: 'Default',
    updatedAt: Date.now(),
    config: cloneConfig(initialConfig || DEFAULT_CONFIG),
  };
  return {activeId: p.id, profiles: [p]};
}

export function loadProfileStore(): ProfileStore {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ProfileStore>;
      if (Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
        const profiles: Profile[] = parsed.profiles
          .filter((item) => item && typeof item === 'object' && typeof item.id === 'string')
          .map((item) => ({
            id: item.id,
            name: typeof item.name === 'string' && item.name.trim() ? item.name.trim() : 'Profile',
            updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
            config: sanitizeConfig(item.config),
          }));
        if (profiles.length > 0) {
          const activeId =
            typeof parsed.activeId === 'string' && profiles.some((p) => p.id === parsed.activeId)
              ? parsed.activeId
              : profiles[0].id;
          return {activeId, profiles};
        }
      }
    }

    // One-time migration from legacy single-config storage
    const legacyRaw = localStorage.getItem(LEGACY_KEY);
    if (legacyRaw) {
      const legacyCfg = sanitizeConfig(JSON.parse(legacyRaw));
      return createDefaultStore(legacyCfg);
    }
  } catch {
    // Fall through to clean default
  }
  return createDefaultStore();
}

export function saveProfileStore(store: ProfileStore): {ok: boolean; trimmedAssets: boolean} {
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(store));
    return {ok: true, trimmedAssets: false};
  } catch {
    // Quota hit (likely multiple large uploaded images/fonts): preserve all settings & strip heavy base64 assets
    try {
      const slim: ProfileStore = {
        activeId: store.activeId,
        profiles: store.profiles.map((p) => ({
          ...p,
          config: {
            ...p.config,
            bgImageDataUrl: p.id === store.activeId ? '' : '',
            customFontDataUrl: '',
            bgMode: p.config.bgMode === 'image' ? 'color' : p.config.bgMode,
          },
        })),
      };
      localStorage.setItem(PROFILES_KEY, JSON.stringify(slim));
      return {ok: true, trimmedAssets: true};
    } catch {
      return {ok: false, trimmedAssets: false};
    }
  }
}

export function addProfile(store: ProfileStore, rawName: string, baseConfig: SpammerConfig): ProfileStore {
  const name = makeUniqueName(rawName, store.profiles);
  const next: Profile = {
    id: makeId(),
    name,
    updatedAt: Date.now(),
    config: cloneConfig(baseConfig),
  };
  return {
    activeId: next.id,
    profiles: [...store.profiles, next],
  };
}

export function duplicateProfile(store: ProfileStore, id: string): ProfileStore {
  const src = store.profiles.find((p) => p.id === id);
  if (!src) return store;
  const name = makeUniqueName(`${src.name} Copy`, store.profiles);
  const next: Profile = {
    id: makeId(),
    name,
    updatedAt: Date.now(),
    config: cloneConfig(src.config),
  };
  return {
    activeId: next.id,
    profiles: [...store.profiles, next],
  };
}

export function renameProfile(store: ProfileStore, id: string, rawName: string): ProfileStore {
  const target = store.profiles.find((p) => p.id === id);
  if (!target) return store;
  const name = makeUniqueName(rawName, store.profiles, id);
  return {
    ...store,
    profiles: store.profiles.map((p) => (p.id === id ? {...p, name, updatedAt: Date.now()} : p)),
  };
}

export function deleteProfile(store: ProfileStore, id: string): ProfileStore {
  const remaining = store.profiles.filter((p) => p.id !== id);
  if (remaining.length === 0) return createDefaultStore();
  return {
    activeId: store.activeId === id ? remaining[0].id : store.activeId,
    profiles: remaining,
  };
}

export const SHARE_CODE_PREFIX = 'EX1:';

function utf8ToBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToUtf8(b64url: string): string {
  const norm = b64url.replace(/-/g, '+').replace(/_/g, '/');
  const pad = norm.length % 4 === 0 ? '' : '='.repeat(4 - (norm.length % 4));
  const binary = atob(norm + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8', {fatal: true}).decode(bytes);
}

/**
 * Encodes a profile into a compact portable EX1: share code.
 * Heavy embedded images/fonts are omitted so codes stay short and chat-friendly.
 */
export function encodeProfileShareCode(profile: Profile): string {
  const cleanConfig: SpammerConfig = {
    ...cloneConfig(profile.config),
    bgMode: profile.config.bgMode === 'image' ? 'color' : profile.config.bgMode,
    bgImageDataUrl: '',
    customFontDataUrl: '',
  };
  if (cleanConfig.fontId === 'custom') {
    cleanConfig.fontId = 'dm';
    cleanConfig.customFontName = '';
  }
  const payload = {
    v: 1,
    name: profile.name.trim().slice(0, 32) || 'Shared Profile',
    config: cleanConfig,
  };
  return SHARE_CODE_PREFIX + utf8ToBase64Url(JSON.stringify(payload));
}

export type DecodeShareCodeResult =
  | {ok: true; name: string; config: SpammerConfig}
  | {ok: false; error: string};

export function decodeProfileShareCode(raw: string): DecodeShareCodeResult {
  const trimmed = raw.trim().replace(/\s+/g, '');
  if (!trimmed) {
    return {ok: false, error: 'Paste a share code starting with EX1:.'};
  }
  if (!trimmed.startsWith(SHARE_CODE_PREFIX)) {
    return {ok: false, error: 'Invalid code format. Expected EX1: prefix.'};
  }
  const body = trimmed.slice(SHARE_CODE_PREFIX.length);
  if (!body || !/^[A-Za-z0-9\-_]+$/.test(body)) {
    return {ok: false, error: 'Share code contains invalid characters.'};
  }
  try {
    const json = base64UrlToUtf8(body);
    const parsed = JSON.parse(json) as {v?: unknown; name?: unknown; config?: unknown};
    if (!parsed || typeof parsed !== 'object' || parsed.v !== 1 || !parsed.config || typeof parsed.config !== 'object') {
      return {ok: false, error: 'Unsupported or corrupted share code.'};
    }
    const name =
      typeof parsed.name === 'string' && parsed.name.trim()
        ? parsed.name.trim().slice(0, 32)
        : 'Shared Profile';
    return {
      ok: true,
      name,
      config: sanitizeConfig(parsed.config),
    };
  } catch {
    return {ok: false, error: 'Could not decode share code. Check that nothing was cut off.'};
  }
}

export function importProfileFromCode(
  store: ProfileStore,
  name: string,
  config: SpammerConfig
): ProfileStore {
  const uniqueName = makeUniqueName(name, store.profiles);
  const next: Profile = {
    id: makeId(),
    name: uniqueName,
    updatedAt: Date.now(),
    config: cloneConfig(config),
  };
  return {
    activeId: next.id,
    profiles: [...store.profiles, next],
  };
}
