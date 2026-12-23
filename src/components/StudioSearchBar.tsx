import {
  Box,
  Code2,
  CornerDownLeft,
  LayoutGrid,
  Palette,
  Search,
  Sparkles,
  Type,
  Wand2,
  X,
} from 'lucide-react';
import {memo, useEffect, useMemo, useRef, useState} from 'react';
import {COLOR_PALETTES, ColorPalette, StyleColorKey} from '../types/spammer';
import {STYLE_COLOR_TARGETS} from '../utils/colorMath';
import type {StudioPageId} from './CustomizeStudio';

export interface StudioSearchEntry {
  id: string;
  page: StudioPageId;
  section?: string;
  label: string;
  hint: string;
  keywords: string;
  kind: 'setting' | 'color' | 'theme';
  colorKey?: StyleColorKey;
  palette?: ColorPalette;
}

const SETTING_ENTRIES: StudioSearchEntry[] = [
  // Transparency & glass (top priority keywords!)
  {id: 'transparency', page: 'blocks', section: 'transparency', kind: 'setting', label: 'UI Transparency & Glass', hint: 'Blocks · Solid / Frosted / Clear / Ghost', keywords: 'transparent opacity see through clear glass ghost frosted blur alpha window sidebar header panel ui'},
  {id: 'shell-opacity', page: 'blocks', section: 'transparency', kind: 'setting', label: 'Window opacity', hint: 'Blocks · Main window background transparency', keywords: 'window shell background transparent opacity see through clear'},
  {id: 'sidebar-opacity', page: 'blocks', section: 'transparency', kind: 'setting', label: 'Sidebar & header opacity', hint: 'Blocks · Navigation rail translucency', keywords: 'sidebar rail header topbar transparent opacity chrome'},
  {id: 'block-opacity', page: 'blocks', section: 'transparency', kind: 'setting', label: 'Card & panel opacity', hint: 'Blocks · Grouped card translucency', keywords: 'block card panel opacity transparent surface'},
  {id: 'glass-blur', page: 'blocks', section: 'transparency', kind: 'setting', label: 'Glass blur (frost)', hint: 'Blocks · Backdrop blur strength', keywords: 'blur glass frost acrylic backdrop mica transparent'},
  {id: 'ui-opacity', page: 'blocks', section: 'transparency', kind: 'setting', label: 'Whole UI opacity', hint: 'Blocks · Fade entire app including text', keywords: 'whole entire ui app fade ghost opacity transparent overlay'},

  // Themes
  {id: 'themes-presets', page: 'themes', section: 'presets', kind: 'setting', label: 'Preset themes', hint: 'Themes · 75 dark, light & Pride looks', keywords: 'theme preset look palette dark light pride cyber nature retro fun minimal clear'},
  {id: 'themes-backdrop', page: 'themes', section: 'backdrop', kind: 'setting', label: 'Background image or GIF', hint: 'Themes · Upload, direct URL, fit, blur & scrim', keywords: 'background image gif wallpaper photo url upload fit cover contain blur scrim dim compress'},

  // Colors
  {id: 'colors-wheel', page: 'colors', section: 'colors', kind: 'setting', label: 'Color wheel & per-part colors', hint: 'Colors · Customize text, blocks & borders', keywords: 'color wheel hex rgb picker tint accent custom override auto'},

  // Effects
  {id: 'fx-animated', page: 'effects', section: 'animated-fx', kind: 'setting', label: 'Live animated effects', hint: 'Effects · Aurora, snow, embers, rain, starfield', keywords: 'animation animated effect aurora drift color shift scanline snow embers dust rain starfield particles pulse glow'},
  {id: 'fx-sticker', page: 'effects', section: 'sticker', kind: 'setting', label: 'GIF sticker overlay', hint: 'Effects · Corner or centered GIF badge', keywords: 'gif sticker overlay corner image upload url flip size opacity'},
  {id: 'fx-perf', page: 'effects', section: 'perf', kind: 'setting', label: 'Performance & battery mode', hint: 'Effects · Auto, Potato, Balanced, Smooth', keywords: 'performance battery potato auto smooth balanced fps pause unfocused freeze gif lag low end'},
  {id: 'fx-gradient', page: 'effects', section: 'gradient', kind: 'setting', label: 'Background gradient', hint: 'Effects · Solid, linear, radial, aurora, split', keywords: 'gradient backdrop angle linear radial aurora split secondary stop'},
  {id: 'fx-pattern', page: 'effects', section: 'pattern', kind: 'setting', label: 'Surface pattern overlay', hint: 'Effects · Dots, halftone, grid, graph, hex', keywords: 'pattern dots halftone grid graph stripes scanlines crosshatch hex texture'},
  {id: 'fx-glow', page: 'effects', section: 'glow', kind: 'setting', label: 'Ambient glow & edge vignette', hint: 'Effects · Wash position, strength & vignette', keywords: 'glow vignette ambient halo wash corners bottom top'},
  {id: 'fx-grading', page: 'effects', section: 'grading', kind: 'setting', label: 'Color grading filters', hint: 'Effects · Saturation, contrast, brightness, hue', keywords: 'grading saturation contrast brightness hue rotate filter vivid'},
  {id: 'fx-motion', page: 'effects', section: 'motion', kind: 'setting', label: 'Motion speed, press feel & scrollbars', hint: 'Effects · Instant/Snappy/Smooth/Relaxed', keywords: 'motion speed transition button press depth spring tactile scrollbar thin hidden accent wide'},

  // Blocks
  {id: 'blocks-shape', page: 'blocks', section: 'shape', kind: 'setting', label: 'Box style & shape', hint: 'Blocks · Soft, Round, Sharp, Bold, Cut, Squircle, Wire, Brutal', keywords: 'box shape style soft round pill sharp crisp bold tactile cut squircle wire brutal chamfer'},
  {id: 'blocks-radius', page: 'blocks', section: 'borders', kind: 'setting', label: 'Corners & borders', hint: 'Blocks · Outer/inner radius, width & style', keywords: 'corner radius border width solid dashed dotted double none outline'},
  {id: 'blocks-shadow', page: 'blocks', section: 'shadow', kind: 'setting', label: 'Window shadow & top glow', hint: 'Blocks · None, soft, deep, hard, glow, inset', keywords: 'shadow drop hard glow inset deep soft opacity glow'},
  {id: 'blocks-spacing', page: 'blocks', section: 'spacing', kind: 'setting', label: 'Spacing density & window width', hint: 'Blocks · Cozy, Normal, Airy', keywords: 'spacing density cozy compact normal roomy airy width padding'},
  {id: 'blocks-shading', page: 'blocks', section: 'shading', kind: 'setting', label: 'Surface shading', hint: 'Blocks · Matte, Top-lit, Recessed, Rim glow, Gloss, Duotone', keywords: 'shading matte top lit recessed rim glow gloss duotone texture bevel finish'},
  {id: 'blocks-geometry', page: 'blocks', section: 'shading', kind: 'setting', label: 'Fine geometry overrides', hint: 'Blocks · Button/input radius, outer padding', keywords: 'geometry override button radius input radius outer shell padding shadow opacity'},

  // Text
  {id: 'text-fonts', page: 'text', section: 'fonts', kind: 'setting', label: 'Fonts & custom font upload', hint: 'Text · Body font, monospace font, weight', keywords: 'font typography family weight bold upload ttf otf woff2 mono jetbrains'},
  {id: 'text-scale', page: 'text', section: 'fonts', kind: 'setting', label: 'Font scale, title size & spacing', hint: 'Text · Scale, heading size, letter spacing', keywords: 'scale size letter spacing tracking title heading'},
  {id: 'text-fx', page: 'text', section: 'text-fx', kind: 'setting', label: 'Animated title effect', hint: 'Text · Rainbow, Glitch, Fade, Shimmer, Neon', keywords: 'animated title text effect rainbow glitch fade shimmer neon static wordmark'},
  {id: 'text-display', page: 'text', section: 'text-fx', kind: 'setting', label: 'Display font, case & line height', hint: 'Text · Heading font, UPPER/lower/Title, tabular numbers', keywords: 'display heading font case uppercase lowercase capitalize line height tabular numbers'},

  // Layout
  {id: 'layout-brand', page: 'layout', section: 'layout-brand', kind: 'setting', label: 'App title & edit hotkey', hint: 'Layout · Rename brand & Studio shortcut', keywords: 'title brand name rename app hotkey shortcut'},
  {id: 'layout-tabs', page: 'layout', section: 'layout-tabs', kind: 'setting', label: 'Tabs order, labels & visibility', hint: 'Layout · Reorder, rename, or hide tools', keywords: 'tab order rename hide show autoclicker keyspammer navigation'},
  {id: 'layout-sections', page: 'layout', section: 'layout-sections', kind: 'setting', label: 'Section order & visibility', hint: 'Layout · Reorder Autoclicker & Keyspammer blocks', keywords: 'section order hide show interval mouse repeat cursor modifiers timing'},
  {id: 'layout-chrome', page: 'layout', section: 'layout-chrome', kind: 'setting', label: 'Sidebar position & nav style', hint: 'Layout · Left rail, right rail, top bar, icons', keywords: 'sidebar position left right top bar width nav style outline solid underline text icons subtitles brand style'},

  // Export
  {id: 'export-all', page: 'export', section: 'export', kind: 'setting', label: 'Export / import JSON & CSS', hint: 'Export · Copy theme JSON, CSS variables, share', keywords: 'export import json css variables share backup copy paste theme code'},
];

const COLOR_ENTRIES: StudioSearchEntry[] = STYLE_COLOR_TARGETS.map((t) => ({
  id: `color-${t.key}`,
  page: 'colors',
  section: 'colors',
  kind: 'color',
  colorKey: t.key,
  label: t.label,
  hint: `Color · ${t.hint}`,
  keywords: `color ${t.label} ${t.hint} ${t.group} ${t.key} alpha opacity`,
}));

const THEME_ENTRIES: StudioSearchEntry[] = COLOR_PALETTES.map((p) => ({
  id: `theme-${p.id}`,
  page: 'themes',
  section: 'presets',
  kind: 'theme',
  palette: p,
  label: p.label,
  hint: `Theme · ${p.category} · ${p.tagline}`,
  keywords: `theme preset ${p.label} ${p.category} ${p.tagline}`,
}));

const PAGE_ICON: Record<StudioPageId, typeof Sparkles> = {
  themes: Sparkles,
  colors: Palette,
  effects: Wand2,
  blocks: Box,
  text: Type,
  layout: LayoutGrid,
  export: Code2,
};

const QUICK_SEARCH_CHIPS: {label: string; query: string}[] = [
  {label: 'Transparent', query: 'transparent'},
  {label: 'Pride', query: 'pride'},
  {label: 'Rainbow text', query: 'rainbow'},
  {label: 'GIF', query: 'gif'},
  {label: 'Blur', query: 'blur'},
  {label: 'Sidebar', query: 'sidebar'},
];

interface StudioSearchBarProps {
  onJumpSetting: (page: StudioPageId, section?: string) => void;
  onJumpColor: (key: StyleColorKey) => void;
  onApplyPalette: (pal: ColorPalette) => void;
}

export const StudioSearchBar = memo(function StudioSearchBar({
  onJumpSetting,
  onJumpColor,
  onApplyPalette,
}: StudioSearchBarProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  // Ctrl+K or '/' focuses Customize search when Studio is open
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
        return;
      }
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return SETTING_ENTRIES.slice(0, 8);
    }
    const tokens = q.split(/\s+/).filter(Boolean);
    const matchEntry = (entry: StudioSearchEntry): number => {
      const lbl = entry.label.toLowerCase();
      const hay = `${lbl} ${entry.hint.toLowerCase()} ${entry.keywords.toLowerCase()}`;
      if (!tokens.every((tok) => hay.includes(tok))) return 0;
      let score = entry.kind === 'setting' ? 30 : entry.kind === 'color' ? 20 : 12;
      if (lbl.startsWith(q)) score += 25;
      else if (lbl.includes(q)) score += 14;
      return score;
    };

    const scored: {entry: StudioSearchEntry; score: number}[] = [];
    for (const entry of SETTING_ENTRIES) {
      const score = matchEntry(entry);
      if (score > 0) scored.push({entry, score});
    }
    for (const entry of COLOR_ENTRIES) {
      const score = matchEntry(entry);
      if (score > 0) scored.push({entry, score});
    }
    let themeMatches = 0;
    for (const entry of THEME_ENTRIES) {
      const score = matchEntry(entry);
      if (score > 0) {
        scored.push({entry, score});
        themeMatches++;
        if (themeMatches >= 12) break;
      }
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 14).map((s) => s.entry);
  }, [query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  const pickEntry = (entry: StudioSearchEntry) => {
    if (entry.kind === 'color' && entry.colorKey) {
      onJumpColor(entry.colorKey);
    } else if (entry.kind === 'theme' && entry.palette) {
      onApplyPalette(entry.palette);
    } else {
      onJumpSetting(entry.page, entry.section);
    }
    setOpen(false);
    setQuery('');
    inputRef.current?.blur();
  };

  return (
    <div ref={wrapRef} className="relative">
      <div className="ex-field flex h-9 items-center gap-2 rounded-xl px-3">
        <Search className="h-3.5 w-3.5 shrink-0 opacity-65" style={{color: 'var(--ex-muted)'}} aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              if (query) setQuery('');
              else setOpen(false);
              inputRef.current?.blur();
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              setOpen(true);
              setActiveIdx((i) => (results.length ? (i + 1) % results.length : 0));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setOpen(true);
              setActiveIdx((i) => (results.length ? (i - 1 + results.length) % results.length : 0));
            } else if (e.key === 'Enter' && open && results[activeIdx]) {
              e.preventDefault();
              pickEntry(results[activeIdx]);
            }
          }}
          placeholder="Search settings, transparency, colors, themes, effects..."
          aria-label="Search Customize Studio"
          aria-expanded={open}
          role="combobox"
          aria-controls="studio-search-listbox"
          className="min-w-0 flex-1 bg-transparent text-[12px] outline-none placeholder:opacity-55"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="flex h-5 w-5 items-center justify-center rounded opacity-70 hover:opacity-100"
            style={{color: 'var(--ex-muted)'}}
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : (
          <kbd
            className="hidden rounded border border-[var(--ex-divider)] px-1.5 py-0.5 font-mono text-[10px] sm:inline"
            style={{color: 'var(--ex-muted)'}}
          >
            Ctrl K
          </kbd>
        )}
      </div>

      {open && (
        <div
          id="studio-search-listbox"
          role="listbox"
          className="ex-block ex-scroll absolute inset-x-0 top-11 z-40 max-h-80 overflow-y-auto p-1.5 shadow-2xl"
          style={{backgroundColor: 'var(--ex-surface)'}}
        >
          {!query.trim() && (
            <div className="flex flex-wrap items-center gap-1 px-2 pb-2 pt-1">
              <span className="mr-1 text-[10px]" style={{color: 'var(--ex-muted)'}}>
                Quick jump:
              </span>
              {QUICK_SEARCH_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setQuery(chip.query);
                    inputRef.current?.focus();
                  }}
                  className="ex-btn-ghost h-6 rounded-md px-2 text-[10.5px] font-medium whitespace-nowrap"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          )}

          {results.length === 0 ? (
            <p className="px-3 py-5 text-center text-[11.5px]" style={{color: 'var(--ex-muted)'}}>
              No settings, colors, or themes match &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <div className="space-y-0.5">
              {results.map((entry, idx) => {
                const Icon = PAGE_ICON[entry.page];
                const isSelected = idx === activeIdx;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      pickEntry(entry);
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition-colors ${
                      isSelected
                        ? 'bg-[color-mix(in_srgb,var(--ex-accent)_16%,transparent)]'
                        : 'hover:bg-white/5'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {entry.kind === 'theme' && entry.palette ? (
                        <span
                          className="h-4 w-4 shrink-0 rounded-full border border-white/25"
                          style={{
                            background: `linear-gradient(135deg, ${entry.palette.bgColor} 50%, ${entry.palette.accentColor} 50%)`,
                          }}
                        />
                      ) : (
                        <Icon
                          className="h-3.5 w-3.5 shrink-0"
                          style={{color: isSelected ? 'var(--ex-accent)' : 'var(--ex-muted)'}}
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0">
                        <div
                          className="truncate text-[12px] font-medium"
                          style={{color: 'var(--ex-title-text)'}}
                        >
                          {entry.label}
                        </div>
                        <div className="truncate text-[10.5px]" style={{color: 'var(--ex-muted)'}}>
                          {entry.hint}
                        </div>
                      </div>
                    </div>
                    <CornerDownLeft
                      className={`h-3 w-3 shrink-0 transition-opacity ${
                        isSelected ? 'opacity-70' : 'opacity-0'
                      }`}
                      style={{color: 'var(--ex-muted)'}}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
});
