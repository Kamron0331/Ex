import {KeyPreset} from '../types/spammer';

export const KEY_PRESETS: KeyPreset[] = [
  // Common & Action
  {vk: 0x20, label: 'Space', category: 'Common', ahk: 'Space'},
  {vk: 0x0d, label: 'Enter', category: 'Common', ahk: 'Enter'},
  {vk: 0x09, label: 'Tab', category: 'Common', ahk: 'Tab'},
  {vk: 0x1b, label: 'Escape', category: 'Common', ahk: 'Escape'},
  {vk: 0x08, label: 'Backspace', category: 'Common', ahk: 'Backspace'},
  {vk: 0x2e, label: 'Delete', category: 'Common', ahk: 'Delete'},
  {vk: 0x2d, label: 'Insert', category: 'Common', ahk: 'Insert'},
  {vk: 0x24, label: 'Home', category: 'Common', ahk: 'Home'},
  {vk: 0x23, label: 'End', category: 'Common', ahk: 'End'},
  {vk: 0x21, label: 'Page Up', category: 'Common', ahk: 'PgUp'},
  {vk: 0x22, label: 'Page Down', category: 'Common', ahk: 'PgDn'},
  {vk: 0x14, label: 'Caps Lock', category: 'Common', ahk: 'CapsLock'},

  // Mouse Buttons (VK codes)
  {vk: 0x01, label: 'Left Click', category: 'Mouse', ahk: 'LButton'},
  {vk: 0x02, label: 'Right Click', category: 'Mouse', ahk: 'RButton'},
  {vk: 0x04, label: 'Middle Click', category: 'Mouse', ahk: 'MButton'},
  {vk: 0x05, label: 'Mouse X1', category: 'Mouse', ahk: 'XButton1'},
  {vk: 0x06, label: 'Mouse X2', category: 'Mouse', ahk: 'XButton2'},

  // Letters A-Z
  ...Array.from({length: 26}, (_, i) => {
    const ch = String.fromCharCode(65 + i);
    return {vk: 0x41 + i, label: ch, category: 'Letters', ahk: ch.toLowerCase()};
  }),

  // Digits 0-9
  ...Array.from({length: 10}, (_, i) => ({
    vk: 0x30 + i,
    label: String(i),
    category: 'Digits',
    ahk: String(i),
  })),

  // Function Keys F1-F24
  ...Array.from({length: 24}, (_, i) => ({
    vk: 0x70 + i,
    label: `F${i + 1}`,
    category: 'Function',
    ahk: `F${i + 1}`,
  })),

  // Arrows
  {vk: 0x25, label: 'Arrow Left', category: 'Arrows', ahk: 'Left'},
  {vk: 0x26, label: 'Arrow Up', category: 'Arrows', ahk: 'Up'},
  {vk: 0x27, label: 'Arrow Right', category: 'Arrows', ahk: 'Right'},
  {vk: 0x28, label: 'Arrow Down', category: 'Arrows', ahk: 'Down'},

  // Modifiers
  {vk: 0xa0, label: 'Left Shift', category: 'Modifiers', ahk: 'LShift'},
  {vk: 0xa1, label: 'Right Shift', category: 'Modifiers', ahk: 'RShift'},
  {vk: 0xa2, label: 'Left Ctrl', category: 'Modifiers', ahk: 'LCtrl'},
  {vk: 0xa3, label: 'Right Ctrl', category: 'Modifiers', ahk: 'RCtrl'},
  {vk: 0xa4, label: 'Left Alt', category: 'Modifiers', ahk: 'LAlt'},
  {vk: 0xa5, label: 'Right Alt', category: 'Modifiers', ahk: 'RAlt'},
  {vk: 0x5b, label: 'Left Win', category: 'Modifiers', ahk: 'LWin'},
  {vk: 0x5c, label: 'Right Win', category: 'Modifiers', ahk: 'RWin'},

  // Numpad
  ...Array.from({length: 10}, (_, i) => ({
    vk: 0x60 + i,
    label: `Numpad ${i}`,
    category: 'Numpad',
    ahk: `Numpad${i}`,
  })),
  {vk: 0x6a, label: 'Numpad *', category: 'Numpad', ahk: 'NumpadMult'},
  {vk: 0x6b, label: 'Numpad +', category: 'Numpad', ahk: 'NumpadAdd'},
  {vk: 0x6d, label: 'Numpad -', category: 'Numpad', ahk: 'NumpadSub'},
  {vk: 0x6e, label: 'Numpad .', category: 'Numpad', ahk: 'NumpadDot'},
  {vk: 0x6f, label: 'Numpad /', category: 'Numpad', ahk: 'NumpadDiv'},

  // Symbols / OEM
  {vk: 0xba, label: '; :', category: 'Symbols', ahk: ';'},
  {vk: 0xbb, label: '= +', category: 'Symbols', ahk: '='},
  {vk: 0xbc, label: ', <', category: 'Symbols', ahk: ','},
  {vk: 0xbd, label: '- _', category: 'Symbols', ahk: '-'},
  {vk: 0xbe, label: '. >', category: 'Symbols', ahk: '.'},
  {vk: 0xbf, label: '/ ?', category: 'Symbols', ahk: '/'},
  {vk: 0xc0, label: '` ~', category: 'Symbols', ahk: '`'},
  {vk: 0xdb, label: '[ {', category: 'Symbols', ahk: '['},
  {vk: 0xdc, label: '\\ |', category: 'Symbols', ahk: '\\'},
  {vk: 0xdd, label: '] }', category: 'Symbols', ahk: ']'},
  {vk: 0xde, label: "' \"", category: 'Symbols', ahk: "'"},

  // Media & System
  {vk: 0xaf, label: 'Volume Up', category: 'Media', ahk: 'Volume_Up'},
  {vk: 0xae, label: 'Volume Down', category: 'Media', ahk: 'Volume_Down'},
  {vk: 0xad, label: 'Volume Mute', category: 'Media', ahk: 'Volume_Mute'},
  {vk: 0xb3, label: 'Play / Pause', category: 'Media', ahk: 'Media_Play_Pause'},
  {vk: 0xb0, label: 'Next Track', category: 'Media', ahk: 'Media_Next'},
  {vk: 0xb1, label: 'Prev Track', category: 'Media', ahk: 'Media_Prev'},
  {vk: 0x2c, label: 'Print Screen', category: 'Media', ahk: 'PrintScreen'},
  {vk: 0x91, label: 'Scroll Lock', category: 'Media', ahk: 'ScrollLock'},
  {vk: 0x13, label: 'Pause / Break', category: 'Media', ahk: 'Pause'},
];

export const KEY_CATEGORIES = [
  'Common',
  'Letters',
  'Digits',
  'Function',
  'Mouse',
  'Arrows',
  'Modifiers',
  'Numpad',
  'Symbols',
  'Media',
];

const CODE_TO_VK: Record<string, {vk: number; label: string}> = {
  Space: {vk: 0x20, label: 'Space'},
  Enter: {vk: 0x0d, label: 'Enter'},
  NumpadEnter: {vk: 0x0d, label: 'Numpad Enter'},
  Tab: {vk: 0x09, label: 'Tab'},
  Escape: {vk: 0x1b, label: 'Escape'},
  Backspace: {vk: 0x08, label: 'Backspace'},
  Delete: {vk: 0x2e, label: 'Delete'},
  Insert: {vk: 0x2d, label: 'Insert'},
  Home: {vk: 0x24, label: 'Home'},
  End: {vk: 0x23, label: 'End'},
  PageUp: {vk: 0x21, label: 'Page Up'},
  PageDown: {vk: 0x22, label: 'Page Down'},
  CapsLock: {vk: 0x14, label: 'Caps Lock'},
  NumLock: {vk: 0x90, label: 'Num Lock'},
  ScrollLock: {vk: 0x91, label: 'Scroll Lock'},
  Pause: {vk: 0x13, label: 'Pause'},
  PrintScreen: {vk: 0x2c, label: 'Print Screen'},
  ArrowLeft: {vk: 0x25, label: 'Arrow Left'},
  ArrowUp: {vk: 0x26, label: 'Arrow Up'},
  ArrowRight: {vk: 0x27, label: 'Arrow Right'},
  ArrowDown: {vk: 0x28, label: 'Arrow Down'},
  ShiftLeft: {vk: 0xa0, label: 'Left Shift'},
  ShiftRight: {vk: 0xa1, label: 'Right Shift'},
  ControlLeft: {vk: 0xa2, label: 'Left Ctrl'},
  ControlRight: {vk: 0xa3, label: 'Right Ctrl'},
  AltLeft: {vk: 0xa4, label: 'Left Alt'},
  AltRight: {vk: 0xa5, label: 'Right Alt'},
  MetaLeft: {vk: 0x5b, label: 'Left Win'},
  MetaRight: {vk: 0x5c, label: 'Right Win'},
  ContextMenu: {vk: 0x5d, label: 'Menu'},
  Semicolon: {vk: 0xba, label: ';'},
  Equal: {vk: 0xbb, label: '='},
  Comma: {vk: 0xbc, label: ','},
  Minus: {vk: 0xbd, label: '-'},
  Period: {vk: 0xbe, label: '.'},
  Slash: {vk: 0xbf, label: '/'},
  Backquote: {vk: 0xc0, label: '`'},
  BracketLeft: {vk: 0xdb, label: '['},
  Backslash: {vk: 0xdc, label: '\\'},
  BracketRight: {vk: 0xdd, label: ']'},
  Quote: {vk: 0xde, label: "'"},
  NumpadMultiply: {vk: 0x6a, label: 'Numpad *'},
  NumpadAdd: {vk: 0x6b, label: 'Numpad +'},
  NumpadSubtract: {vk: 0x6d, label: 'Numpad -'},
  NumpadDecimal: {vk: 0x6e, label: 'Numpad .'},
  NumpadDivide: {vk: 0x6f, label: 'Numpad /'},
};

export function mapKeyboardEventToVk(e: KeyboardEvent): {
  vk: number;
  label: string;
  code: string;
} {
  if (CODE_TO_VK[e.code]) {
    const hit = CODE_TO_VK[e.code];
    return {vk: hit.vk, label: hit.label, code: e.code};
  }
  if (/^Key[A-Z]$/.test(e.code)) {
    const ch = e.code.slice(3);
    return {vk: ch.charCodeAt(0), label: ch, code: e.code};
  }
  if (/^Digit[0-9]$/.test(e.code)) {
    const d = e.code.slice(5);
    return {vk: d.charCodeAt(0), label: d, code: e.code};
  }
  if (/^Numpad[0-9]$/.test(e.code)) {
    const d = parseInt(e.code.slice(6), 10);
    return {vk: 0x60 + d, label: `Numpad ${d}`, code: e.code};
  }
  if (/^F([1-9]|1[0-9]|2[0-4])$/.test(e.code)) {
    const n = parseInt(e.code.slice(1), 10);
    return {vk: 0x6f + n, label: `F${n}`, code: e.code};
  }
  // Unrestricted fallback: accept browser keyCode / charCode directly
  const fallbackVk = e.keyCode || e.which || (e.key.length === 1 ? e.key.toUpperCase().charCodeAt(0) : 0x20);
  const label = e.key === ' ' ? 'Space' : e.key || `VK ${formatVkHex(fallbackVk)}`;
  return {vk: fallbackVk & 0xff, label, code: e.code || label};
}

export function formatVkHex(vk: number): string {
  const clamped = Math.max(0, Math.min(255, Math.round(vk)));
  return '0x' + clamped.toString(16).toUpperCase().padStart(2, '0');
}

export function parseVkInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^0x[0-9a-f]{1,2}$/i.test(trimmed)) {
    const val = parseInt(trimmed.slice(2), 16);
    return val >= 1 && val <= 254 ? val : null;
  }
  if (/^[0-9]+$/.test(trimmed)) {
    const val = parseInt(trimmed, 10);
    return val >= 1 && val <= 254 ? val : null;
  }
  return null;
}

export function findPresetByVk(vk: number): KeyPreset | undefined {
  return KEY_PRESETS.find((p) => p.vk === vk);
}

export function vkToCharOutput(vk: number, keyLabel: string): string {
  if (vk === 0x20) return ' ';
  if (vk === 0x0d) return '\n';
  if (vk === 0x09) return '\t';
  if (vk >= 0x41 && vk <= 0x5a) return String.fromCharCode(vk).toLowerCase();
  if (vk >= 0x30 && vk <= 0x39) return String.fromCharCode(vk);
  if (vk >= 0x60 && vk <= 0x69) return String(vk - 0x60);
  if (keyLabel.length === 1) return keyLabel;
  return `[${keyLabel}]`;
}

export function vkToAhkKey(vk: number, label: string): string {
  const preset = findPresetByVk(vk);
  if (preset && preset.ahk) return preset.ahk;
  const hex = vk.toString(16).toUpperCase().padStart(2, '0');
  return label.length === 1 ? label.toLowerCase() : `vk${hex}`;
}
