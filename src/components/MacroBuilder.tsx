import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Copy,
  FileCode2,
  Play,
  Plus,
  Square,
  Trash2,
} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {
  AhkSnippet,
  STARTER_SNIPPETS,
  loadSavedSnippets,
  persistSavedSnippets,
} from '../data/ahkSnippets';
import {MacroStep, MacroStepKind, SpammerConfig} from '../types/spammer';

const ROBLOX_EXAMPLE_STEPS: MacroStep[] = [
  {id: 'rx-1', kind: 'click', value: 'left', delayMs: 250},
  {id: 'rx-2', kind: 'key', value: 'e', delayMs: 350},
  {id: 'rx-3', kind: 'wait', value: 'Wait', delayMs: 800},
  {id: 'rx-4', kind: 'key', value: 'Space', delayMs: 400},
];

function makeStep(kind: MacroStepKind): MacroStep {
  const id = `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  if (kind === 'click') return {id, kind, value: 'left', delayMs: 200};
  if (kind === 'text') return {id, kind, value: 'hi', delayMs: 300};
  if (kind === 'wait') return {id, kind, value: 'Pause', delayMs: 500};
  return {id, kind: 'key', value: 'e', delayMs: 200};
}

function escapeAhkStr(s: string): string {
  return s.replace(/`/g, '``').replace(/"/g, '`"').replace(/\r/g, '`r').replace(/\n/g, '`n');
}

export function compileMacroToAhk(steps: MacroStep[], loops: number, config: SpammerConfig): string {
  const jitter = Math.max(0, Math.min(50, config.jitterPct ?? 0));
  const stopMins = Math.max(0, Math.min(1440, config.stopAfterMins ?? 0));
  const afkOn = Boolean(config.antiAfkEnabled);
  const afkMs = Math.max(1, config.antiAfkIntervalMins ?? 12) * 60_000;
  const afkCode =
    config.antiAfkKey === 'w-tap'
      ? `    Send("{w down}")\n    Sleep(90)\n    Send("{w up}")`
      : config.antiAfkKey === 'jump-combo'
        ? `    Send("{Space down}")\n    Sleep(75)\n    Send("{Space up}")\n    Sleep(60)\n    Send("{Right down}")\n    Sleep(110)\n    Send("{Right up}")`
        : `    Send("{Space down}")\n    Sleep(80)\n    Send("{Space up}")`;

  const stepLines = steps.map((st) => {
    const waitExpr =
      jitter > 0
        ? `Sleep(Max(10, Round(${st.delayMs} * (1 + (Random(-${jitter}, ${jitter}) / 100)))))`
        : `Sleep(${st.delayMs})`;
    if (st.kind === 'wait') return `        ${waitExpr}`;
    if (st.kind === 'click') {
      const btn =
        st.value === 'right' ? 'Right' : st.value === 'middle' ? 'Middle' : 'Left';
      return `        Click("${btn}")\n        ${waitExpr}`;
    }
    if (st.kind === 'text') {
      return `        SendText("${escapeAhkStr(st.value)}")\n        ${waitExpr}`;
    }
    const cleanKey = (st.value || 'Space').replace(/[{}]/g, '').trim() || 'Space';
    const sendToken = cleanKey.length === 1 ? `"${cleanKey}"` : `"{${cleanKey}}"`;
    return `        Send(${sendToken})\n        ${waitExpr}`;
  });

  return `; Built with ExpieTask Macro Builder
#Requires AutoHotkey v2.0
#SingleInstance Force

active := false, doneLoops := 0, maxLoops := ${loops}, deadlineMs := 0

F6:: {
    global active, doneLoops, deadlineMs
    active := !active
    if active {
        doneLoops := 0
        deadlineMs := ${stopMins > 0 ? `A_TickCount + ${stopMins * 60_000}` : '0'}
        ${afkOn ? `SetTimer(AntiAfk, ${afkMs})` : '; Anti-AFK disabled'}
        SetTimer(RunMacro, -10)
    } else {
        ${afkOn ? 'SetTimer(AntiAfk, 0)' : ''}
    }
}

F12:: {
    global active
    active := false
    ${afkOn ? 'SetTimer(AntiAfk, 0)' : ''}
}

RunMacro() {
    global active, doneLoops, maxLoops, deadlineMs
    while active {
        if (deadlineMs > 0 && A_TickCount >= deadlineMs) {
            active := false
            break
        }
${stepLines.join('\n') || '        Sleep(250)'}
        doneLoops += 1
        if (maxLoops > 0 && doneLoops >= maxLoops) {
            active := false
            break
        }
    }
    ${afkOn ? 'SetTimer(AntiAfk, 0)' : ''}
}
${afkOn ? `\nAntiAfk() {\n    global active\n    if !active\n        return\n${afkCode}\n}\n` : ''}`;
}

interface MacroBuilderProps {
  config: SpammerConfig;
  onPatch: (patch: Partial<SpammerConfig>) => void;
  onExportToScript: (code: string, name: string) => void;
}

const KIND_LABELS: Record<MacroStepKind, string> = {
  click: 'Click',
  key: 'Key',
  text: 'Text',
  wait: 'Wait',
};

export function MacroBuilder({config, onPatch, onExportToScript}: MacroBuilderProps) {
  const steps = config.macroSteps || [];
  const loops = Math.max(0, config.macroLoops ?? 0);

  const [previewing, setPreviewing] = useState(false);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [loopDone, setLoopDone] = useState(0);
  const timerRef = useRef<number | null>(null);
  const runRef = useRef(false);
  const stepsRef = useRef(steps);
  stepsRef.current = steps;
  const loopsRef = useRef(loops);
  loopsRef.current = loops;

  const stopPreview = () => {
    runRef.current = false;
    setPreviewing(false);
    setActiveIdx(null);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => stopPreview, []);

  const runStep = (idx: number, done: number) => {
    if (!runRef.current) return;
    const list = stepsRef.current;
    if (list.length === 0) {
      stopPreview();
      return;
    }
    const nextIdx = idx >= list.length ? 0 : idx;
    const nextDone = idx >= list.length ? done + 1 : done;
    if (idx >= list.length && loopsRef.current > 0 && nextDone >= loopsRef.current) {
      setLoopDone(nextDone);
      stopPreview();
      return;
    }
    setActiveIdx(nextIdx);
    setLoopDone(nextDone);
    const wait = Math.max(40, Math.min(3000, list[nextIdx].delayMs));
    timerRef.current = window.setTimeout(() => runStep(nextIdx + 1, nextDone), wait);
  };

  const togglePreview = () => {
    if (previewing) {
      stopPreview();
      return;
    }
    if (steps.length === 0) return;
    runRef.current = true;
    setPreviewing(true);
    setLoopDone(0);
    runStep(0, 0);
  };

  const updateStep = (id: string, patch: Partial<MacroStep>) => {
    onPatch({
      macroSteps: steps.map((s) => (s.id === id ? {...s, ...patch} : s)),
    });
  };

  const moveStep = (idx: number, delta: number) => {
    const target = idx + delta;
    if (target < 0 || target >= steps.length) return;
    const next = steps.slice();
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    onPatch({macroSteps: next});
  };

  const duplicateStep = (idx: number) => {
    const copy: MacroStep = {
      ...steps[idx],
      id: `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    };
    const next = steps.slice();
    next.splice(idx + 1, 0, copy);
    onPatch({macroSteps: next.slice(0, 64)});
  };

  const removeStep = (id: string) => {
    onPatch({macroSteps: steps.filter((s) => s.id !== id)});
  };

  return (
    <div className="space-y-4">
      {/* Add step bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['click', 'key', 'text', 'wait'] as MacroStepKind[]).map((kind) => (
            <button
              key={kind}
              type="button"
              onClick={() => onPatch({macroSteps: [...steps, makeStep(kind)].slice(0, 64)})}
              className="ex-btn-ghost flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-medium whitespace-nowrap"
            >
              <Plus className="h-3 w-3" style={{color: 'var(--ex-accent)'}} aria-hidden="true" />
              {KIND_LABELS[kind]}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            stopPreview();
            onPatch({
              macroSteps: ROBLOX_EXAMPLE_STEPS.map((s, i) => ({...s, id: `rx-${Date.now()}-${i}`})),
            });
          }}
          className="text-[11px] font-medium hover:underline whitespace-nowrap"
          style={{color: 'var(--ex-accent)'}}
        >
          Load Roblox example
        </button>
      </div>

      {/* Step sequence */}
      {steps.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--ex-divider)] px-4 py-10 text-center">
          <p className="text-[12.5px] font-medium" style={{color: 'var(--ex-title-text)'}}>
            No macro steps yet
          </p>
          <p className="max-w-[340px] text-[11px]" style={{color: 'var(--ex-muted)'}}>
            Add clicks, keys, text, or waits above to build a looping sequence, then export straight to AutoHotkey v2.
          </p>
        </div>
      ) : (
        <div className="ex-scroll max-h-[310px] space-y-1.5 overflow-y-auto pr-1">
          {steps.map((step, idx) => {
            const isCurrent = activeIdx === idx;
            return (
              <div
                key={step.id}
                className={`ex-field flex flex-wrap items-center gap-2 rounded-lg px-2.5 py-1.5 transition-colors sm:flex-nowrap ${
                  isCurrent ? '!border-[var(--ex-accent)] bg-[color-mix(in_srgb,var(--ex-accent)_12%,transparent)]' : ''
                }`}
              >
                <span
                  className="w-5 shrink-0 font-mono text-[10.5px] tabular-nums"
                  style={{color: isCurrent ? 'var(--ex-accent)' : 'var(--ex-muted)'}}
                >
                  {idx + 1}.
                </span>

                <select
                  value={step.kind}
                  onChange={(e) => {
                    const nextKind = e.target.value as MacroStepKind;
                    updateStep(step.id, {
                      kind: nextKind,
                      value: nextKind === 'click' ? 'left' : nextKind === 'key' ? 'e' : nextKind === 'wait' ? 'Pause' : '',
                    });
                  }}
                  aria-label={`Step ${idx + 1} type`}
                  className="ex-select h-7 w-20 shrink-0 rounded-md border border-[var(--ex-divider)] bg-transparent px-2 text-[11px] font-medium outline-none"
                >
                  <option value="click" className="ex-option-dark">Click</option>
                  <option value="key" className="ex-option-dark">Key</option>
                  <option value="text" className="ex-option-dark">Text</option>
                  <option value="wait" className="ex-option-dark">Wait</option>
                </select>

                {step.kind === 'click' ? (
                  <select
                    value={step.value || 'left'}
                    onChange={(e) => updateStep(step.id, {value: e.target.value})}
                    aria-label={`Step ${idx + 1} mouse button`}
                    className="ex-select h-7 min-w-[90px] flex-1 rounded-md border border-[var(--ex-divider)] bg-transparent px-2 text-[11px] outline-none"
                  >
                    <option value="left" className="ex-option-dark">Left button</option>
                    <option value="right" className="ex-option-dark">Right button</option>
                    <option value="middle" className="ex-option-dark">Middle button</option>
                  </select>
                ) : step.kind === 'wait' ? (
                  <span className="flex-1 text-[11px]" style={{color: 'var(--ex-muted)'}}>
                    Hold before next step
                  </span>
                ) : (
                  <input
                    type="text"
                    value={step.value}
                    onChange={(e) => updateStep(step.id, {value: e.target.value})}
                    placeholder={step.kind === 'key' ? 'e.g. Space, e, F1' : 'Text to type...'}
                    aria-label={`Step ${idx + 1} value`}
                    className="h-7 min-w-[90px] flex-1 rounded-md border border-[var(--ex-divider)] bg-transparent px-2 font-mono text-[11px] outline-none"
                    style={{color: 'var(--ex-mono-text)'}}
                  />
                )}

                <label className="flex shrink-0 items-center gap-1 text-[10.5px]" style={{color: 'var(--ex-muted)'}}>
                  <input
                    type="number"
                    min={10}
                    max={600000}
                    value={step.delayMs}
                    onChange={(e) =>
                      updateStep(step.id, {
                        delayMs: Math.max(10, Math.min(600_000, Math.round(Number(e.target.value) || 10))),
                      })
                    }
                    aria-label={`Step ${idx + 1} delay ms`}
                    className="no-spin h-7 w-16 rounded-md border border-[var(--ex-divider)] bg-transparent px-1.5 text-right font-mono text-[11px] tabular-nums outline-none"
                    style={{color: 'var(--ex-mono-text)'}}
                  />
                  <span>ms</span>
                </label>

                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveStep(idx, -1)}
                    aria-label={`Move step ${idx + 1} up`}
                    className="rounded p-1 hover:bg-white/10 disabled:opacity-25"
                  >
                    <ArrowUp className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === steps.length - 1}
                    onClick={() => moveStep(idx, 1)}
                    aria-label={`Move step ${idx + 1} down`}
                    className="rounded p-1 hover:bg-white/10 disabled:opacity-25"
                  >
                    <ArrowDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => duplicateStep(idx)}
                    aria-label={`Duplicate step ${idx + 1}`}
                    className="rounded p-1 hover:bg-white/10"
                  >
                    <Copy className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeStep(step.id)}
                    aria-label={`Delete step ${idx + 1}`}
                    className="rounded p-1 text-rose-400/80 hover:bg-rose-500/15 hover:text-rose-300"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer actions */}
      <div className="ex-divider-t flex flex-wrap items-center justify-between gap-3 pt-3">
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1.5 text-[11px]" style={{color: 'var(--ex-muted)'}}>
            <span>Loops</span>
            <input
              type="number"
              min={0}
              max={9999}
              value={loops}
              onChange={(e) =>
                onPatch({macroLoops: Math.max(0, Math.min(9999, Math.round(Number(e.target.value) || 0)))})
              }
              aria-label="Macro loop count"
              className="no-spin ex-field h-8 w-16 rounded-lg px-2 text-center font-mono text-[11px] tabular-nums outline-none"
              style={{color: 'var(--ex-mono-text)'}}
            />
            <span>(0 = ∞)</span>
          </label>
          {previewing && (
            <span className="font-mono text-[11px] tabular-nums text-emerald-400">
              Loop {loopDone + 1}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={steps.length === 0}
            onClick={togglePreview}
            className="ex-btn-ghost flex h-8 items-center gap-1.5 rounded-lg px-3 text-[11px] font-medium whitespace-nowrap disabled:opacity-40"
          >
            {previewing ? (
              <Square className="h-3 w-3 fill-current" aria-hidden="true" />
            ) : (
              <Play className="h-3 w-3 fill-current" aria-hidden="true" />
            )}
            {previewing ? 'Stop preview' : 'Preview'}
          </button>

          <button
            type="button"
            disabled={steps.length === 0}
            onClick={() => {
              stopPreview();
              const code = compileMacroToAhk(steps, loops, config);
              onExportToScript(code, 'CustomMacro.ahk');
            }}
            className="ex-accent-btn flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-[11.5px] font-semibold whitespace-nowrap disabled:opacity-40"
          >
            <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
            Send to AHK Script
          </button>
        </div>
      </div>
    </div>
  );
}

interface SnippetShelfProps {
  currentCode: string;
  onLoadSnippet: (snippet: AhkSnippet) => void;
}

export function SnippetShelf({currentCode, onLoadSnippet}: SnippetShelfProps) {
  const [saved, setSaved] = useState<AhkSnippet[]>(() => loadSavedSnippets());
  const [filter, setFilter] = useState<'all' | 'starter' | 'saved'>('all');
  const [nameDraft, setNameDraft] = useState('');
  const [note, setNote] = useState('');

  const handleSave = () => {
    const cleanName = nameDraft.trim().slice(0, 40);
    if (!cleanName) {
      setNote('Enter a short snippet name first.');
      return;
    }
    if (!currentCode.trim()) {
      setNote('Script editor is empty.');
      return;
    }
    const nextItem: AhkSnippet = {
      id: `snip-${Date.now().toString(36)}`,
      name: cleanName,
      category: 'saved',
      note: 'Saved custom snippet',
      code: currentCode,
      updatedAt: Date.now(),
    };
    const next = [nextItem, ...saved.filter((s) => s.name.toLowerCase() !== cleanName.toLowerCase())].slice(0, 40);
    setSaved(next);
    persistSavedSnippets(next);
    setNameDraft('');
    setNote(`Saved "${cleanName}".`);
  };

  const handleDelete = (id: string) => {
    const next = saved.filter((s) => s.id !== id);
    setSaved(next);
    persistSavedSnippets(next);
    setNote('Removed saved snippet.');
  };

  const visible =
    filter === 'starter'
      ? STARTER_SNIPPETS
      : filter === 'saved'
        ? saved
        : [...saved, ...STARTER_SNIPPETS];

  return (
    <div className="ex-divider-t space-y-3 pt-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <h3 className="text-[12px] font-semibold" style={{color: 'var(--ex-title-text)'}}>
            Snippet library
          </h3>
          <span className="text-[10.5px]" style={{color: 'var(--ex-muted)'}}>
            {STARTER_SNIPPETS.length} starters · {saved.length} saved
          </span>
        </div>

        <div className="ex-seg-track flex gap-0.5 rounded-lg p-0.5 text-[10.5px]">
          {(['all', 'starter', 'saved'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`h-6 rounded-md px-2 font-medium capitalize whitespace-nowrap ${
                filter === f ? 'ex-seg-active' : 'ex-muted-btn'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Save current script */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={nameDraft}
          onChange={(e) => {
            setNameDraft(e.target.value);
            if (note) setNote('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSave();
          }}
          placeholder="Name current script to save..."
          aria-label="Snippet name"
          className="ex-field h-8 min-w-[180px] flex-1 rounded-lg px-2.5 text-[11px] outline-none placeholder:opacity-55"
        />
        <button
          type="button"
          onClick={handleSave}
          className="ex-btn-ghost flex h-8 items-center gap-1.5 rounded-lg px-3 text-[11px] font-medium whitespace-nowrap"
        >
          <BookmarkPlus className="h-3.5 w-3.5" style={{color: 'var(--ex-accent)'}} aria-hidden="true" />
          Save snippet
        </button>
      </div>

      {note && (
        <p className="text-[10.5px]" style={{color: 'var(--ex-accent)'}}>
          {note}
        </p>
      )}

      {visible.length === 0 ? (
        <p className="py-3 text-center text-[11px]" style={{color: 'var(--ex-muted)'}}>
          No custom snippets saved yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {visible.map((snip) => (
            <div
              key={snip.id}
              className="ex-field flex items-center justify-between gap-2 rounded-lg px-2.5 py-2"
            >
              <button
                type="button"
                onClick={() => onLoadSnippet(snip)}
                className="min-w-0 flex-1 text-left"
              >
                <div className="truncate text-[11.5px] font-medium" style={{color: 'var(--ex-title-text)'}}>
                  {snip.name}
                </div>
                <div className="truncate text-[10px]" style={{color: 'var(--ex-muted)'}}>
                  {snip.category === 'starter' ? 'Starter' : 'Saved'} · {snip.note}
                </div>
              </button>
              {snip.category === 'saved' && (
                <button
                  type="button"
                  onClick={() => handleDelete(snip.id)}
                  aria-label={`Delete snippet ${snip.name}`}
                  className="shrink-0 rounded p-1 text-rose-400/80 hover:bg-rose-500/15 hover:text-rose-300"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
