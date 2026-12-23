export interface AhkSnippet {
  id: string;
  name: string;
  category: 'starter' | 'saved';
  note: string;
  code: string;
  updatedAt: number;
}

const STORAGE_KEY = 'expietask_ahk_snippets_v1';

export const STARTER_SNIPPETS: AhkSnippet[] = [
  {
    id: 'starter-anti-afk',
    name: 'Anti-AFK Jump',
    category: 'starter',
    note: 'Taps Space every 12 minutes to avoid idle kick',
    updatedAt: 0,
    code: `; Anti-AFK Jump (Roblox 20-min idle prevention)
#Requires AutoHotkey v2.0
#SingleInstance Force

active := false
F6:: {
    global active
    active := !active
    SetTimer(Nudge, active ? 720000 : 0)
    if active
        Nudge()
}
F12:: {
    global active
    active := false
    SetTimer(Nudge, 0)
}
Nudge() {
    Send("{Space down}")
    Sleep(80)
    Send("{Space up}")
}
`,
  },
  {
    id: 'starter-rapid-e',
    name: 'Rapid E Interact',
    category: 'starter',
    note: 'Repeatedly presses E with slight random jitter',
    updatedAt: 0,
    code: `; Rapid E Interact Loop (with light jitter)
#Requires AutoHotkey v2.0
#SingleInstance Force

active := false
F6:: {
    global active
    active := !active
    if active
        Step()
}
F12:: {
    global active
    active := false
}
Step() {
    global active
    if !active
        return
    Send("e")
    SetTimer(Step, -Random(95, 145))
}
`,
  },
  {
    id: 'starter-auto-walk',
    name: 'Auto-Walk Hold W',
    category: 'starter',
    note: 'Toggles holding W down until pressed again',
    updatedAt: 0,
    code: `; Auto-Walk Toggle (Hold W)
#Requires AutoHotkey v2.0
#SingleInstance Force

walking := false
F6:: {
    global walking
    walking := !walking
    Send(walking ? "{w down}" : "{w up}")
}
F12:: {
    global walking
    walking := false
    Send("{w up}")
}
`,
  },
  {
    id: 'starter-camera-nudge',
    name: 'Camera Spin Nudge',
    category: 'starter',
    note: 'Brief right-drag micro nudge every 10 minutes',
    updatedAt: 0,
    code: `; Subtle Camera Nudge every 10 minutes
#Requires AutoHotkey v2.0
#SingleInstance Force

active := false
F6:: {
    global active
    active := !active
    SetTimer(Turn, active ? 600000 : 0)
    if active
        Turn()
}
F12:: {
    global active
    active := false
    SetTimer(Turn, 0)
}
Turn() {
    Send("{Right down}")
    Sleep(140)
    Send("{Right up}")
    Sleep(80)
    Send("{Left down}")
    Sleep(140)
    Send("{Left up}")
}
`,
  },
];

export function loadSavedSnippets(): AhkSnippet[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((s): s is AhkSnippet => Boolean(s && typeof s.id === 'string' && typeof s.name === 'string' && typeof s.code === 'string'))
      .map((s) => ({
        id: s.id.slice(0, 64),
        name: s.name.trim().slice(0, 40) || 'Untitled',
        category: 'saved' as const,
        note: typeof s.note === 'string' ? s.note.slice(0, 80) : 'Custom saved snippet',
        code: s.code.slice(0, 50_000),
        updatedAt: typeof s.updatedAt === 'number' ? s.updatedAt : Date.now(),
      }))
      .slice(0, 40);
  } catch {
    return [];
  }
}

export function persistSavedSnippets(list: AhkSnippet[]): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const clean = list.filter((s) => s.category === 'saved').slice(0, 40);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}
