export interface AhkHotkeyItem {
  key: string;
  action: string;
  lineIndex: number;
}

export interface AhkEditableField {
  id: string;
  label: string;
  kind: 'number' | 'text' | 'bool';
  value: string;
  lineIndex: number;
  matchType: 'assign' | 'sleep' | 'timer';
  rawName: string;
}

export interface AhkGuiControl {
  id: string;
  kind: 'button' | 'checkbox' | 'edit' | 'dropdown';
  label: string;
  options: string[];
  value: string;
  lineIndex: number;
  syntax: 'v1' | 'v2';
}

export type AhkActionKind = 'run' | 'stop' | 'pause' | 'suspend' | 'reload';

export interface AhkActionButton {
  id: AhkActionKind;
  label: string;
  source: 'gui' | 'keyword' | 'fallback';
}

export interface AhkUnrecognizedLine {
  lineNumber: number;
  text: string;
}

export interface ParsedAhkScript {
  hotkeys: AhkHotkeyItem[];
  actions: AhkActionButton[];
  fields: AhkEditableField[];
  hiddenInternalCount: number;
  guiControls: AhkGuiControl[];
  unrecognizedLines: AhkUnrecognizedLine[];
  simIntervalMs: number;
  simActions: string[];
  hasLoop: boolean;
  requiresVersion: string | null;
  hasRichGui: boolean;
  guiTitle: string | null;
}

export interface AhkSample {
  id: string;
  label: string;
  code: string;
}

export const AHK_SAMPLES: AhkSample[] = [
  {
    id: 'start-stop',
    label: 'Start / Stop',
    code: `; Simple Start and Stop clicker
#Requires AutoHotkey v2.0

delayMs := 120

Start() {
    SetTimer(DoClick, delayMs)
}

Stop() {
    SetTimer(DoClick, 0)
}

F6::Start()
F12::Stop()

DoClick() {
    Click("Left")
}
`,
  },
  {
    id: 'text-macro',
    label: 'Text Macro',
    code: `; Multi-hotkey chat sender
#Requires AutoHotkey v2.0

greeting := "gg wp!"
pressEnter := true

F7::SendText(greeting)
F8:: {
    Send("1")
    Sleep(90)
    Send("2")
}
`,
  },
  {
    id: 'pause-reload',
    label: 'Pause / Reload',
    code: `; Loop macro with exact Pause, Suspend, Reload, and Exit labels
#Requires AutoHotkey v2.0

repeatDelay := 200
autoSprint := true

Loop {
    Send("{Space}")
    Sleep(200)
}

F9::Pause
F10::Suspend
F11::Reload
Esc::ExitApp
`,
  },
  {
    id: 'custom-gui',
    label: 'Custom Gui',
    code: `; Script that defines its own button labels and controls
#Requires AutoHotkey v2.0

myGui := Gui(, "Farm Helper")
myGui.Add("Checkbox", "vAutoLoot", "Auto Loot")
myGui.Add("Edit", "vInterval", "150")
myGui.Add("DropDownList", "vMode", ["Fast", "Safe", "Burst"])
myGui.Add("Button", , "Farm")
myGui.Add("Button", , "End")
myGui.Show()

F7::Click("Right")
`,
  },
];

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function titleCaseWord(w: string): string {
  if (!w) return w;
  return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
}

const INTERNAL_VAR_PATTERN =
  /(^qpc|version|^ver$|freq$|frequency|running|paused|active|fresh|needed|blit|holdat|lastat|nextat|startat|stopat|updatedat|hwnd|ptr$|handle|tick$|ticks$|timestamp|elapsed|epoch|^state$|status|phase|stage|index$|idx$|count$|counter|cursor|buffer|cache|token|session|thread|pid$|mutex|hook|addr|offset|stride|width|height|screen|rect|dpi|scale|debug|log$|logger|flag$)/i;

/**
 * Skips internal bookkeeping variables (version metadata, QPC clock frequency,
 * runtime flags like MacroRunning/MacroPaused, frame/blit timestamps) so only
 * meaningful user-configurable settings appear under Details -> Settings.
 */
export function isInternalAhkVar(name: string, rawVal: string): boolean {
  if (/^_+/.test(name)) return true;
  if (INTERNAL_VAR_PATTERN.test(name)) return true;
  // Trailing "At" timestamp suffix (e.g. NoteHoldAt, NoteBlitAt, ClickAt)
  if (/^[a-zA-Z0-9]*[a-z]At$/.test(name)) return true;
  // Semver strings (e.g. "1.2.1") are metadata, not user settings
  if (/^"\d+\.\d+(?:\.\d+)*(?:-[^"]*)?"$/.test(rawVal)) return true;
  // Huge raw frequency/bitmask constants (e.g. 10000000) unless clearly a delay
  if (/^-?\d{7,}$/.test(rawVal) && !/(delay|interval|sleep|wait|ms)/i.test(name)) return true;
  return false;
}

function inferActionKind(label: string): AhkActionKind {
  const lo = label.toLowerCase();
  if (/\b(stop|end|halt|exit|exitapp|quit|kill|disable|cancel|off|break)\b/.test(lo)) return 'stop';
  if (/\b(suspend)\b/.test(lo)) return 'suspend';
  if (/\b(pause|freeze|hold)\b/.test(lo)) return 'pause';
  if (/\b(reload|reset|restart|refresh)\b/.test(lo)) return 'reload';
  return 'run';
}

function parseV2GuiItems(rawList: string): string[] {
  const m = rawList.match(/\[([^\]]*)\]/);
  if (!m) return [];
  return m[1]
    .split(',')
    .map((s) => s.trim().replace(/^["']|["']$/g, ''))
    .filter(Boolean);
}

function extractSimCommands(code: string): string[] {
  const out: string[] = [];
  const lines = code.split(/\r?\n/);
  for (const raw of lines) {
    const t = raw.trim().replace(/;.*$/, '').trim();
    if (!t) continue;
    const m = t.match(/\b(Click|SendText|SendInput|Send|ControlClick|ControlSend)\s*\(([^)]*)\)/i);
    if (m) {
      out.push(`${m[1]}(${m[2].trim()})`);
    } else {
      const m1 = t.match(/^(Click|SendInput|Send)\s+(.+)$/i);
      if (m1) out.push(`${m1[1]} ${m1[2].trim()}`);
    }
    if (out.length >= 6) break;
  }
  return out;
}

/**
 * Extracts exact action button labels from the script with zero invented extras:
 * 1) Explicit Gui Button captions (e.g. "Farm" / "End", "Start" / "Stop")
 * 2) Exact action words present in the script's functions, labels, hotkeys, or commands
 * 3) Single "Run" fallback only if the script declares zero action words
 */
function extractExactActions(code: string, guiControls: AhkGuiControl[]): AhkActionButton[] {
  const result: AhkActionButton[] = [];
  const seen = new Set<string>();

  const pushUnique = (label: string, id: AhkActionKind, source: AhkActionButton['source']) => {
    const clean = label.trim().slice(0, 22);
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push({id, label: clean, source});
  };

  // Priority 1: Explicit Gui button labels defined by the script itself
  for (const ctrl of guiControls) {
    if (ctrl.kind === 'button') {
      pushUnique(ctrl.label, inferActionKind(ctrl.label), 'gui');
    }
  }
  if (result.length > 0) return result.slice(0, 6);

  // Priority 2: Exact verbs actually written in the script (comments included only if clean label words)
  // Ordered cleanly so primary start/run action appears first when present.
  const candidates: {regex: RegExp; id: AhkActionKind; label?: string}[] = [
    {regex: /\b(Start)\b/i, id: 'run'},
    {regex: /\b(Play)\b/i, id: 'run'},
    {regex: /\b(Begin)\b/i, id: 'run'},
    {regex: /\b(Launch)\b/i, id: 'run'},
    {regex: /\b(Enable)\b/i, id: 'run'},
    {regex: /\b(Resume)\b/i, id: 'run'},
    {regex: /\b(Toggle)\b/i, id: 'run'},
    {regex: /\b(Go)\b/i, id: 'run'},
    {regex: /\b(Run)\b/i, id: 'run'},
    {regex: /\b(Pause)\b/i, id: 'pause'},
    {regex: /\b(Suspend)\b/i, id: 'suspend'},
    {regex: /\b(Reload)\b/i, id: 'reload'},
    {regex: /\b(Reset)\b/i, id: 'reload'},
    {regex: /\b(Restart)\b/i, id: 'reload'},
    {regex: /\b(Stop)\b/i, id: 'stop'},
    {regex: /\b(Halt)\b/i, id: 'stop'},
    {regex: /\b(End)\b/i, id: 'stop'},
    {regex: /\b(Disable)\b/i, id: 'stop'},
    {regex: /\b(Quit)\b/i, id: 'stop'},
    {regex: /\b(Kill)\b/i, id: 'stop'},
    {regex: /\b(ExitApp)\b/i, id: 'stop', label: 'Exit'},
    {regex: /\b(Exit)\b/i, id: 'stop'},
  ];

  // Scan non-comment code first so random comment prose doesn't invent buttons
  const codeOnly = code
    .split(/\r?\n/)
    .map((l) => l.replace(/;.*$/, ''))
    .join('\n');

  const usedKinds = new Set<AhkActionKind>();
  for (const c of candidates) {
    // At most one primary button per kind unless the script wrote an explicit label/function pair
    if (usedKinds.has(c.id)) continue;
    const m = codeOnly.match(c.regex);
    if (m) {
      usedKinds.add(c.id);
      pushUnique(c.label || titleCaseWord(m[1]), c.id, 'keyword');
    }
  }

  // Fallback: if nothing matched in code, check explicit function/label names without stripping custom words
  if (result.length === 0) {
    pushUnique('Run', 'run', 'fallback');
  }

  return result.slice(0, 6);
}

export function parseAhkScript(code: string): ParsedAhkScript {
  const lines = code.split(/\r?\n/);
  const hotkeys: AhkHotkeyItem[] = [];
  const fields: AhkEditableField[] = [];
  const guiControls: AhkGuiControl[] = [];
  const unrecognizedLines: AhkUnrecognizedLine[] = [];
  let requiresVersion: string | null = null;
  let guiTitle: string | null = null;
  let hasGuiObject = false;
  let simIntervalMs = 250;

  const seenVars = new Set<string>();
  let hiddenInternalCount = 0;
  let foundSleep = false;
  let foundTimer = false;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith(';')) continue;

    const noComment = trimmed.replace(/\s+;.*$/, '').trim();
    let recognized = false;

    const req = noComment.match(/^#Requires\s+AutoHotkey\s+([^\s;]+)/i);
    if (req) {
      requiresVersion = req[1];
      recognized = true;
    } else if (/^(#[a-zA-Z]+|CoordMode\b|SetWorkingDir\b|SendMode\b|SetTitleMatchMode\b|global\b|local\b|static\b|return\b|else\b|\{|\}|\}\s*else\b|Loop\b|While\b|if\b|try\b|catch\b|finally\b)/i.test(noComment)) {
      recognized = true;
    }

    if (/^[a-zA-Z_][a-zA-Z0-9_]*\s*\([^)]*\)\s*\{?$/.test(noComment)) recognized = true;
    const gCreate = noComment.match(/^\w+\s*:=\s*Gui\s*\(\s*[^,]*,\s*["']([^"']+)["']/i);
    if (gCreate && !guiTitle) {
      guiTitle = gCreate[1].trim();
      hasGuiObject = true;
      recognized = true;
    } else if (/^\w+\s*:=\s*Gui\s*\(/i.test(noComment)) {
      hasGuiObject = true;
      recognized = true;
    }
    const g1Show = noComment.match(/^Gui\s*,\s*Show\s*,\s*[^,]*,\s*(.+)$/i);
    if (g1Show && !guiTitle) {
      guiTitle = g1Show[1].trim().replace(/^["']|["']$/g, '');
      hasGuiObject = true;
      recognized = true;
    } else if (/\.Show\s*\(/i.test(noComment) || /\.OnEvent\s*\(/i.test(noComment)) {
      recognized = true;
    }
    if (/\b(Click|SendText|SendInput|Send|ControlClick|ControlSend|Pause|Suspend|Reload|ExitApp|Break|MsgBox|ToolTip)\b/i.test(noComment)) {
      recognized = true;
    }

    // AHK v2 Gui controls: myGui.Add("Button", "opts", "Label"), myGui.Add("Button", , "Label"), or AddButton(...)
    const g2 = noComment.match(
      /\.Add(Button|Checkbox|Edit|DropDownList)?\s*\(\s*(?:["'](Button|Checkbox|Edit|DropDownList)["']\s*,\s*)?(?:["']([^"']*)["']|\s*)\s*,?\s*(.+)?\)$/i
    );
    if (g2 && guiControls.length < 8) {
      const typeRaw = (g2[1] || g2[2] || '').toLowerCase();
      if (typeRaw) {
        const rest = (g2[4] || '').replace(/^,\s*/, '').trim();
        const opts = g2[3] || '';
        const nameMatch = opts.match(/\bv([a-zA-Z_][a-zA-Z0-9_]*)/);
        const kind: AhkGuiControl['kind'] =
          typeRaw === 'button'
            ? 'button'
            : typeRaw === 'checkbox'
              ? 'checkbox'
              : typeRaw === 'edit'
                ? 'edit'
                : 'dropdown';
        const items = kind === 'dropdown' ? parseV2GuiItems(rest) : [];
        const labelText =
          kind === 'dropdown'
            ? nameMatch?.[1] || 'Mode'
            : rest.replace(/^["']|["']$/g, '') || nameMatch?.[1] || typeRaw;
        guiControls.push({
          id: `gui2-${i}-${guiControls.length}`,
          kind,
          label: labelText,
          options: items,
          value: kind === 'checkbox' ? 'false' : kind === 'dropdown' ? items[0] || '' : kind === 'edit' ? labelText : '',
          lineIndex: i,
          syntax: 'v2',
        });
        recognized = true;
      }
    }

    // AHK v1 Gui controls
    const g1 = noComment.match(/^Gui\s*,\s*Add\s*,\s*(Button|Checkbox|Edit|DropDownList)\s*(?:,\s*([^,]*))?(?:,\s*(.*))?$/i);
    if (g1 && guiControls.length < 8) {
      const typeRaw = g1[1].toLowerCase();
      const opts = (g1[2] || '').trim();
      const text = (g1[3] || '').trim();
      const nameMatch = opts.match(/\bv([a-zA-Z_][a-zA-Z0-9_]*)/);
      const kind: AhkGuiControl['kind'] =
        typeRaw === 'button'
          ? 'button'
          : typeRaw === 'checkbox'
            ? 'checkbox'
            : typeRaw === 'edit'
              ? 'edit'
              : 'dropdown';
      const items = kind === 'dropdown' ? text.split('|').filter(Boolean) : [];
      guiControls.push({
        id: `gui1-${i}-${guiControls.length}`,
        kind,
        label: kind === 'dropdown' ? nameMatch?.[1] || 'Choice' : text || nameMatch?.[1] || typeRaw,
        options: items,
        value: kind === 'checkbox' ? (/\bChecked\b/i.test(opts) ? 'true' : 'false') : kind === 'dropdown' ? items[0] || '' : text,
        lineIndex: i,
        syntax: 'v1',
      });
      recognized = true;
    }

    // Hotkeys
    const hk = noComment.match(/^([#\!\^\+\*~<>\$\w]+)::(.*)$/);
    if (hk && !/^return$/i.test(hk[1])) {
      let action = hk[2].trim();
      if (!action || action === '{') {
        for (let j = i + 1; j < Math.min(i + 5, lines.length); j++) {
          const nxt = lines[j].trim();
          if (nxt && !nxt.startsWith(';') && !/^global\b/i.test(nxt) && nxt !== '{') {
            action = nxt.replace(/\s*;.*$/, '').trim();
            break;
          }
        }
      }
      if (!action || action === '{') action = 'Run block';
      if (action.length > 28) action = action.slice(0, 28) + '…';
      if (hotkeys.length < 8) {
        hotkeys.push({key: hk[1], action, lineIndex: i});
      }
      recognized = true;
    }

    // Variables & booleans (skip internal runtime flags / metadata)
    const asg = noComment.match(
      /^([a-zA-Z_][a-zA-Z0-9_]*)\s*:=\s*(true|false|-?\d+(?:\.\d+)?|"[^"]*")$/i
    );
    if (asg) {
      recognized = true;
      if (!seenVars.has(asg[1])) {
        seenVars.add(asg[1]);
        const valRaw = asg[2];
        const isBool = /^(true|false)$/i.test(valRaw);
        const isStr = valRaw.startsWith('"');
        if (!isStr && !isBool && /delay|interval|sleep|ms/i.test(asg[1])) {
          const parsedNum = Number(valRaw);
          if (parsedNum > 0) simIntervalMs = parsedNum;
        }
        if (isInternalAhkVar(asg[1], valRaw)) {
          hiddenInternalCount++;
        } else if (fields.length < 8) {
          const kind: AhkEditableField['kind'] = isBool ? 'bool' : isStr ? 'text' : 'number';
          const value = isBool ? valRaw.toLowerCase() : isStr ? valRaw.slice(1, -1) : valRaw;
          fields.push({
            id: `assign-${i}-${asg[1]}`,
            label: asg[1],
            kind,
            value,
            lineIndex: i,
            matchType: 'assign',
            rawName: asg[1],
          });
        }
      }
    } else if (/^[a-zA-Z_][a-zA-Z0-9_]*\s*(:=|\+=|-=)\s*/.test(noComment)) {
      recognized = true;
    }

    const slp = noComment.match(/\bSleep(?:\(|\s+)(\d+)\)?/i);
    if (slp) {
      recognized = true;
      if (!foundSleep && fields.length < 8) {
        foundSleep = true;
        const ms = Number(slp[1]);
        if (ms > 0) simIntervalMs = ms;
        fields.push({
          id: `sleep-${i}`,
          label: 'Sleep (ms)',
          kind: 'number',
          value: slp[1],
          lineIndex: i,
          matchType: 'sleep',
          rawName: 'Sleep',
        });
      }
    }

    const tmr = noComment.match(/\bSetTimer\s*\(\s*[^,]+,\s*(\d+)\s*\)/i);
    if (tmr) {
      recognized = true;
      if (!foundTimer && fields.length < 8 && Number(tmr[1]) > 0) {
        foundTimer = true;
        simIntervalMs = Number(tmr[1]);
        fields.push({
          id: `timer-${i}`,
          label: 'Timer (ms)',
          kind: 'number',
          value: tmr[1],
          lineIndex: i,
          matchType: 'timer',
          rawName: 'SetTimer',
        });
      }
    } else if (/\bSetTimer\s*\(/i.test(noComment)) {
      recognized = true;
    }

    if (!recognized && unrecognizedLines.length < 12) {
      unrecognizedLines.push({
        lineNumber: i + 1,
        text: noComment.length > 64 ? noComment.slice(0, 64) + '…' : noComment,
      });
    }
  }

  const actions = extractExactActions(code, guiControls);
  const lower = code.toLowerCase();
  const nonButtonGuiCount = guiControls.filter((g) => g.kind !== 'button').length;
  const guiButtonCount = guiControls.filter((g) => g.kind === 'button').length;
  const hasRichGui = hasGuiObject || nonButtonGuiCount >= 2 || guiButtonCount >= 3 || actions.length >= 3;

  return {
    hotkeys,
    actions,
    fields,
    hiddenInternalCount,
    guiControls,
    unrecognizedLines,
    simIntervalMs: Math.max(60, Math.min(5000, simIntervalMs)),
    simActions: extractSimCommands(code),
    hasLoop: /\b(loop|while|settimer)\b/.test(lower),
    requiresVersion,
    hasRichGui,
    guiTitle,
  };
}

export function applyAhkFieldUpdate(
  code: string,
  field: AhkEditableField,
  newValue: string
): string {
  const lines = code.split(/\r?\n/);
  const line = lines[field.lineIndex];
  if (line === undefined) return code;

  if (field.matchType === 'assign') {
    const safeVal =
      field.kind === 'bool'
        ? newValue === 'true'
          ? 'true'
          : 'false'
        : field.kind === 'text'
          ? `"${newValue.replace(/"/g, '`"')}"`
          : `${/^-?\d+(?:\.\d+)?$/.test(newValue.trim()) ? newValue.trim() : '0'}`;
    lines[field.lineIndex] = line.replace(
      new RegExp(`(${escapeRegExp(field.rawName)}\\s*:=\\s*)(true|false|-?\\d+(?:\\.\\d+)?|"[^"]*")`, 'i'),
      (_m, prefix: string) => prefix + safeVal
    );
  } else if (field.matchType === 'sleep') {
    const num = Math.max(0, Math.round(Number(newValue) || 0));
    lines[field.lineIndex] = line.replace(
      /(\bSleep(?:\(|\s+))\d+/i,
      (_m, prefix: string) => prefix + String(num)
    );
  } else if (field.matchType === 'timer') {
    const num = Math.max(1, Math.round(Number(newValue) || 1));
    lines[field.lineIndex] = line.replace(
      /(\bSetTimer\s*\(\s*[^,]+,\s*)\d+/i,
      (_m, prefix: string) => prefix + String(num)
    );
  }

  return lines.join('\n');
}

export function applyAhkGuiEditUpdate(
  code: string,
  ctrl: AhkGuiControl,
  newValue: string
): string {
  const lines = code.split(/\r?\n/);
  const line = lines[ctrl.lineIndex];
  if (line === undefined || ctrl.kind !== 'edit') return code;

  if (ctrl.syntax === 'v2') {
    lines[ctrl.lineIndex] = line.replace(
      /(\.Add(?:Edit)?\s*\([^,]+,\s*[^,]+,\s*)"[^"]*"/i,
      (_m, prefix: string) => `${prefix}"${newValue.replace(/"/g, '`"')}"`
    );
  } else {
    lines[ctrl.lineIndex] = line.replace(
      /^(Gui\s*,\s*Add\s*,\s*Edit\s*,\s*[^,]*,\s*).*/i,
      (_m, prefix: string) => prefix + newValue
    );
  }
  return lines.join('\n');
}

export function buildAhkInspectorReport(code: string, parsed: ParsedAhkScript): string {
  const lineCount = code.split(/\r?\n/).length;
  const parts: string[] = [
    `ExpieTask AHK UI Report (${lineCount} lines, ${parsed.requiresVersion || 'unspecified version'})`,
    `Buttons: ${parsed.actions.map((a) => `${a.label} (${a.id})`).join(', ') || 'none'}`,
    `Settings (${parsed.fields.length}, filtered ${parsed.hiddenInternalCount} internal): ${parsed.fields.map((f) => `${f.label}:${f.kind}=${f.value}`).join(', ') || 'none'}`,
    `Gui Controls (${parsed.guiControls.length}): ${parsed.guiControls.map((g) => `${g.kind}("${g.label}")`).join(', ') || 'none'}`,
    `Hotkeys (${parsed.hotkeys.length}): ${parsed.hotkeys.map((h) => `${h.key}=>${h.action}`).join(', ') || 'none'}`,
    `Sim Interval: ${parsed.simIntervalMs}ms | Sim Cmds: ${parsed.simActions.join('; ') || 'none'}`,
  ];
  if (parsed.unrecognizedLines.length > 0) {
    parts.push('Unrecognized lines:');
    for (const u of parsed.unrecognizedLines) {
      parts.push(`  L${u.lineNumber}: ${u.text}`);
    }
  } else {
    parts.push('Unrecognized lines: none');
  }
  return parts.join('\n');
}
