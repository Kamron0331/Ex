import {ChevronDown} from 'lucide-react';
import {useEffect, useState} from 'react';
import {
  KEY_CATEGORIES,
  KEY_PRESETS,
  findPresetByVk,
  formatVkHex,
  mapKeyboardEventToVk,
  parseVkInput,
} from '../data/keys';

interface KeyCaptureControlProps {
  label: string;
  vkCode: number;
  keyLabel: string;
  onChange: (vk: number, label: string, code: string) => void;
  showHexAndBrowser?: boolean;
  showHex?: boolean;
  showBrowser?: boolean;
}

export function KeyCaptureControl({
  label,
  vkCode,
  keyLabel,
  onChange,
  showHexAndBrowser = false,
  showHex,
  showBrowser,
}: KeyCaptureControlProps) {
  const displayHex = showHex ?? showHexAndBrowser;
  const displayBrowser = showBrowser ?? showHexAndBrowser;
  const [capturing, setCapturing] = useState(false);
  const [hexDraft, setHexDraft] = useState(formatVkHex(vkCode));
  const [hexErr, setHexErr] = useState(false);
  const [open, setOpen] = useState(false);
  const [cat, setCat] = useState('Common');

  useEffect(() => {
    setHexDraft(formatVkHex(vkCode));
    setHexErr(false);
  }, [vkCode]);

  useEffect(() => {
    if (!capturing) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const m = mapKeyboardEventToVk(e);
      onChange(m.vk, m.label, m.code);
      setCapturing(false);
    };
    window.addEventListener('keydown', onKey, {capture: true});
    return () => window.removeEventListener('keydown', onKey, {capture: true});
  }, [capturing, onChange]);

  const commitHex = () => {
    const parsed = parseVkInput(hexDraft);
    if (parsed === null) {
      setHexErr(true);
      return;
    }
    const p = findPresetByVk(parsed);
    onChange(parsed, p ? p.label : `VK ${formatVkHex(parsed)}`, p ? p.label : formatVkHex(parsed));
    setHexErr(false);
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-1 text-[10.5px]">
        <span className="truncate font-medium" style={{color: 'var(--ex-muted)'}}>{label}</span>
        {displayHex && (
          <span className="shrink-0 font-mono tabular-nums" style={{color: 'var(--ex-muted)'}}>{formatVkHex(vkCode)}</span>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setCapturing((p) => !p)}
          title={capturing ? 'Press any key to bind' : 'Click to rebind key'}
          className={`flex h-9 min-w-0 flex-1 items-center rounded-lg px-3 text-xs font-medium transition-colors ${
            capturing
              ? 'border border-[var(--ex-accent)] bg-white/[0.08]'
              : 'ex-field justify-between'
          }`}
        >
          <span
            className={`truncate font-mono ${
              capturing ? 'mx-auto text-[11px] font-sans' : 'text-[12px] font-semibold tracking-tight'
            }`}
            style={{color: capturing ? 'var(--ex-title-text)' : 'var(--ex-mono-text)'}}
          >
            {capturing ? 'Press key...' : keyLabel}
          </span>
          {!capturing && (
            <span className="ml-2 shrink-0 text-[9.5px] font-sans font-medium" style={{color: 'var(--ex-muted)'}}>
              Bind
            </span>
          )}
        </button>

        {displayHex && (
          <input
            type="text"
            value={hexDraft}
            onChange={(e) => {
              setHexDraft(e.target.value);
              setHexErr(false);
            }}
            onBlur={commitHex}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                commitHex();
                e.currentTarget.blur();
              }
            }}
            aria-label="Raw VK hex"
            placeholder="0x20"
            className={`ex-field h-9 w-16 rounded-lg px-2 text-center font-mono text-xs text-white outline-none tabular-nums ${
              hexErr ? '!border-red-400' : ''
            }`}
          />
        )}

        {displayBrowser && (
          <button
            type="button"
            onClick={() => setOpen((p) => !p)}
            aria-label="Browse all keys"
            className={`flex h-9 items-center gap-1 rounded-lg px-2.5 text-[11px] font-medium whitespace-nowrap shrink-0 ${
              open ? 'ex-seg-active border border-white/[0.16]' : 'ex-btn-ghost text-zinc-300'
            }`}
          >
            <span>All</span>
            <ChevronDown className={`h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        )}
      </div>

      {displayHex && hexErr && <p className="text-[10.5px] text-red-300">Use 0x01–0xFE or 1–254.</p>}

      {displayBrowser && open && (
        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap gap-1">
            {KEY_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                className={`rounded-lg px-2 py-0.5 text-[10.5px] font-medium transition-colors ${
                  cat === c
                    ? 'ex-seg-active'
                    : 'text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-200'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="ex-scroll grid max-h-36 grid-cols-4 gap-1 overflow-y-auto pr-0.5">
            {KEY_PRESETS.filter((p) => p.category === cat).map((p) => (
              <button
                key={`${p.category}-${p.vk}`}
                type="button"
                onClick={() => {
                  onChange(p.vk, p.label, p.label);
                  setOpen(false);
                }}
                className={`truncate rounded-lg border px-1.5 py-1 text-[10.5px] transition-colors ${
                  p.vk === vkCode
                    ? 'border-[var(--ex-accent)] bg-white/[0.12] text-white'
                    : 'border-white/[0.07] bg-white/[0.03] text-zinc-200 hover:border-white/20 hover:bg-white/[0.07]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
