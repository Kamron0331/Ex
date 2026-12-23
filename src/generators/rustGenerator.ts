import {formatVkHex} from '../data/keys';
import {MouseButton, SpammerConfig, totalIntervalMs} from '../types/spammer';

function mouseFlagsRust(btn: MouseButton): {down: string; up: string; data: number} {
  if (btn === 'right') return {down: '0x0008', up: '0x0010', data: 0};
  if (btn === 'middle') return {down: '0x0020', up: '0x0040', data: 0};
  if (btn === 'x1') return {down: '0x0080', up: '0x0100', data: 1};
  if (btn === 'x2') return {down: '0x0080', up: '0x0100', data: 2};
  return {down: '0x0002', up: '0x0004', data: 0};
}

/**
 * Shared zero-dependency Win32 FFI types, constants, SendInput helpers,
 * QPC high-precision timing, and virtual-desktop multi-monitor normalization.
 * Used identically by both the native DLL engine (expietask_core.dll)
 * and the standalone headless Rust executable export (ExpieTask.rs).
 */
const WIN32_SHARED_CORE_RS = `
use std::mem::size_of;
use std::sync::atomic::{AtomicBool, AtomicI32, AtomicU64, Ordering};
use std::thread;
use std::time::Duration;

#[repr(C)]
#[derive(Copy, Clone)]
struct MouseInput {
    dx: i32,
    dy: i32,
    mouse_data: u32,
    dw_flags: u32,
    time: u32,
    dw_extra_info: usize,
}

#[repr(C)]
#[derive(Copy, Clone)]
struct KeybdInput {
    w_vk: u16,
    w_scan: u16,
    dw_flags: u32,
    time: u32,
    dw_extra_info: usize,
}

#[repr(C)]
#[derive(Copy, Clone)]
struct HardwareInput {
    u_msg: u32,
    w_param_l: u16,
    w_param_h: u16,
}

#[repr(C)]
#[derive(Copy, Clone)]
union InputUnion {
    mi: MouseInput,
    ki: KeybdInput,
    hi: HardwareInput,
}

#[repr(C)]
#[derive(Copy, Clone)]
struct Input {
    kind: u32,
    u: InputUnion,
}

const INPUT_MOUSE: u32 = 0;
const INPUT_KEYBOARD: u32 = 1;
const KEYEVENTF_EXTENDEDKEY: u32 = 0x0001;
const KEYEVENTF_KEYUP: u32 = 0x0002;
const KEYEVENTF_UNICODE: u32 = 0x0004;
const MOUSEEVENTF_MOVE: u32 = 0x0001;
const MOUSEEVENTF_VIRTUALDESK: u32 = 0x4000;
const MOUSEEVENTF_ABSOLUTE: u32 = 0x8000;

#[link(name = "user32")]
extern "system" {
    fn SendInput(c_inputs: u32, p_inputs: *const Input, cb_size: i32) -> u32;
    fn GetAsyncKeyState(v_key: i32) -> i16;
    fn MapVirtualKeyW(u_code: u32, u_map_type: u32) -> u32;
    fn GetSystemMetrics(n_index: i32) -> i32;
}

#[link(name = "kernel32")]
extern "system" {
    fn QueryPerformanceCounter(lp_performance_count: *mut i64) -> i32;
    fn QueryPerformanceFrequency(lp_frequency: *mut i64) -> i32;
}

#[link(name = "winmm")]
extern "system" {
    fn timeBeginPeriod(u_period: u32) -> u32;
    fn timeEndPeriod(u_period: u32) -> u32;
}

#[inline(always)]
fn qpc_now() -> i64 {
    let mut t = 0i64;
    unsafe { QueryPerformanceCounter(&mut t) };
    t
}

#[inline(always)]
fn qpc_freq() -> f64 {
    let mut f = 1i64;
    unsafe { QueryPerformanceFrequency(&mut f) };
    f as f64
}

#[inline(always)]
fn is_extended(vk: u16) -> bool {
    matches!(
        vk,
        0x21..=0x28 | 0x2D | 0x2E | 0x5B | 0x5C | 0x5D | 0x6F | 0xA3 | 0xA5
    )
}

#[inline(always)]
fn mouse_flags_for(btn: u32) -> (u32, u32, u32) {
    match btn {
        1 => (0x0008, 0x0010, 0),
        2 => (0x0020, 0x0040, 0),
        3 => (0x0080, 0x0100, 1),
        4 => (0x0080, 0x0100, 2),
        _ => (0x0002, 0x0004, 0),
    }
}

#[inline(always)]
fn key_input(vk: u16, up: bool) -> Input {
    let scan = unsafe { MapVirtualKeyW(vk as u32, 0) as u16 };
    let mut flags = if up { KEYEVENTF_KEYUP } else { 0 };
    if is_extended(vk) {
        flags |= KEYEVENTF_EXTENDEDKEY;
    }
    Input {
        kind: INPUT_KEYBOARD,
        u: InputUnion {
            ki: KeybdInput {
                w_vk: vk,
                w_scan: scan,
                dw_flags: flags,
                time: 0,
                dw_extra_info: 0,
            },
        },
    }
}

#[inline(always)]
fn mouse_input(dx: i32, dy: i32, data: u32, flags: u32) -> Input {
    Input {
        kind: INPUT_MOUSE,
        u: InputUnion {
            mi: MouseInput {
                dx,
                dy,
                mouse_data: data,
                dw_flags: flags,
                time: 0,
                dw_extra_info: 0,
            },
        },
    }
}

#[inline(always)]
fn norm_xy(x: i32, y: i32) -> (i32, i32) {
    unsafe {
        let l = GetSystemMetrics(76);
        let t = GetSystemMetrics(77);
        let w = (GetSystemMetrics(78) - 1).max(1) as i64;
        let h = (GetSystemMetrics(79) - 1).max(1) as i64;
        (
            (((x - l) as i64 * 65535) / w) as i32,
            (((y - t) as i64 * 65535) / h) as i32,
        )
    }
}

#[inline(always)]
fn send_unicode_utf16(units: &[u16], running: &AtomicBool) {
    let sz = size_of::<Input>() as i32;
    for &unit in units {
        if !running.load(Ordering::Relaxed) {
            return;
        }
        let pair = [
            Input {
                kind: INPUT_KEYBOARD,
                u: InputUnion {
                    ki: KeybdInput {
                        w_vk: 0,
                        w_scan: unit,
                        dw_flags: KEYEVENTF_UNICODE,
                        time: 0,
                        dw_extra_info: 0,
                    },
                },
            },
            Input {
                kind: INPUT_KEYBOARD,
                u: InputUnion {
                    ki: KeybdInput {
                        w_vk: 0,
                        w_scan: unit,
                        dw_flags: KEYEVENTF_UNICODE | KEYEVENTF_KEYUP,
                        time: 0,
                        dw_extra_info: 0,
                    },
                },
            },
        ];
        unsafe { SendInput(2, pair.as_ptr(), sz) };
    }
}

#[inline(always)]
fn wait_until(target_ticks: i64, freq: f64, running: &AtomicBool) {
    loop {
        if !running.load(Ordering::Relaxed) {
            return;
        }
        let rem = target_ticks - qpc_now();
        if rem <= 0 {
            return;
        }
        let rem_ms = (rem as f64) * 1000.0 / freq;
        if rem_ms > 2.2 {
            thread::sleep(Duration::from_millis((rem_ms - 1.5).min(15.0) as u64));
        } else {
            std::hint::spin_loop();
        }
    }
}

#[repr(C)]
#[derive(Copy, Clone)]
pub struct EtConfig {
    pub interval_ms: f64,
    pub hold_ms: f64,
    pub start_delay_ms: f64,
    pub repeat_max: u64,
    pub flags: u32,
    pub mouse_btn: u32,
    pub click_count: u32,
    pub fixed_x: i32,
    pub fixed_y: i32,
    pub target_vk: u32,
}

const FLAG_KEY_MODE: u32 = 1 << 0;
const FLAG_TEXT_MODE: u32 = 1 << 1;
const FLAG_PRESS_ENTER: u32 = 1 << 2;
const FLAG_FIXED_CURSOR: u32 = 1 << 3;
const FLAG_MOD_CTRL: u32 = 1 << 4;
const FLAG_MOD_SHIFT: u32 = 1 << 5;
const FLAG_MOD_ALT: u32 = 1 << 6;
const FLAG_MOD_WIN: u32 = 1 << 7;

fn run_engine_loop(cfg: EtConfig, text_units: &[u16], running: &AtomicBool, sent: &AtomicU64) {
    let freq = qpc_freq();
    let sz = size_of::<Input>() as i32;

    let key_mode = (cfg.flags & FLAG_KEY_MODE) != 0;
    let text_mode = (cfg.flags & FLAG_TEXT_MODE) != 0;
    let press_enter = (cfg.flags & FLAG_PRESS_ENTER) != 0;
    let fixed_cursor = (cfg.flags & FLAG_FIXED_CURSOR) != 0;
    let (m_down, m_up, m_data) = mouse_flags_for(cfg.mouse_btn);
    let clicks = (cfg.click_count as usize).clamp(1, 3);

    // Pre-build mouse batch on stack (zero heap allocations in hot loop)
    let mut mouse_buf = [mouse_input(0, 0, 0, 0); 7];
    let mut m_len = 0usize;
    if fixed_cursor {
        let (nx, ny) = norm_xy(cfg.fixed_x, cfg.fixed_y);
        mouse_buf[m_len] = mouse_input(
            nx,
            ny,
            0,
            MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK,
        );
        m_len += 1;
    }
    for _ in 0..clicks {
        mouse_buf[m_len] = mouse_input(0, 0, m_data, m_down);
        mouse_buf[m_len + 1] = mouse_input(0, 0, m_data, m_up);
        m_len += 2;
    }

    // Pre-build single-key & modifier buffers on stack (reverse release order)
    let vk = (cfg.target_vk & 0xFFFF) as u16;
    let k_down = [key_input(vk, false)];
    let k_up = [key_input(vk, true)];
    let k_tap = [k_down[0], k_up[0]];
    let enter_tap = [key_input(0x0D, false), key_input(0x0D, true)];

    let mut mods_dn = [key_input(0, false); 4];
    let mut mod_dn_n = 0usize;
    if (cfg.flags & FLAG_MOD_CTRL) != 0 { mods_dn[mod_dn_n] = key_input(0xA2, false); mod_dn_n += 1; }
    if (cfg.flags & FLAG_MOD_SHIFT) != 0 { mods_dn[mod_dn_n] = key_input(0xA0, false); mod_dn_n += 1; }
    if (cfg.flags & FLAG_MOD_ALT) != 0 { mods_dn[mod_dn_n] = key_input(0xA4, false); mod_dn_n += 1; }
    if (cfg.flags & FLAG_MOD_WIN) != 0 { mods_dn[mod_dn_n] = key_input(0x5B, false); mod_dn_n += 1; }

    let mut mods_up = [key_input(0, true); 4];
    let mut mod_up_n = 0usize;
    if (cfg.flags & FLAG_MOD_WIN) != 0 { mods_up[mod_up_n] = key_input(0x5B, true); mod_up_n += 1; }
    if (cfg.flags & FLAG_MOD_ALT) != 0 { mods_up[mod_up_n] = key_input(0xA4, true); mod_up_n += 1; }
    if (cfg.flags & FLAG_MOD_SHIFT) != 0 { mods_up[mod_up_n] = key_input(0xA0, true); mod_up_n += 1; }
    if (cfg.flags & FLAG_MOD_CTRL) != 0 { mods_up[mod_up_n] = key_input(0xA2, true); mod_up_n += 1; }

    unsafe { timeBeginPeriod(1) };

    if cfg.start_delay_ms > 0.0 {
        wait_until(qpc_now() + (cfg.start_delay_ms * freq / 1000.0) as i64, freq, running);
    }

    let mut next_tick = qpc_now();
    while running.load(Ordering::Relaxed) {
        if !key_mode {
            unsafe { SendInput(m_len as u32, mouse_buf.as_ptr(), sz) };
        } else {
            if mod_dn_n > 0 {
                unsafe { SendInput(mod_dn_n as u32, mods_dn.as_ptr(), sz) };
            }
            if !text_mode {
                if cfg.hold_ms <= 0.0 {
                    unsafe { SendInput(2, k_tap.as_ptr(), sz) };
                } else {
                    unsafe { SendInput(1, k_down.as_ptr(), sz) };
                    wait_until(qpc_now() + (cfg.hold_ms * freq / 1000.0) as i64, freq, running);
                    unsafe { SendInput(1, k_up.as_ptr(), sz) };
                }
            } else {
                if !text_units.is_empty() {
                    send_unicode_utf16(text_units, running);
                }
                if press_enter && running.load(Ordering::Relaxed) {
                    unsafe { SendInput(2, enter_tap.as_ptr(), sz) };
                }
            }
            if mod_up_n > 0 {
                unsafe { SendInput(mod_up_n as u32, mods_up.as_ptr(), sz) };
            }
        }

        let done = sent.fetch_add(1, Ordering::Relaxed) + 1;
        if cfg.repeat_max > 0 && done >= cfg.repeat_max {
            running.store(false, Ordering::Release);
            break;
        }

        if cfg.interval_ms > 0.0 {
            next_tick += (cfg.interval_ms * freq / 1000.0) as i64;
            let now = qpc_now();
            if next_tick > now {
                wait_until(next_tick, freq, running);
            } else if (now - next_tick) as f64 > freq * 0.05 {
                next_tick = now;
            }
        }
    }

    unsafe { timeEndPeriod(1) };
}
`;

/**
 * Generates a zero-crate native Rust dynamic library (expietask_core.rs -> expietask_core.dll)
 * loaded via P/Invoke from the C# 5.0 WinForms UI shell.
 *
 * Build command (zero crates):
 *   rustc --crate-type=cdylib -O -C target-cpu=native -C lto=yes -C codegen-units=1 -C panic=abort -C strip=symbols expietask_core.rs -o expietask_core.dll
 */
export function generateRustDllSource(): string {
  return `//! ExpieTask Core — Zero-Dependency Native Rust Engine DLL (Win32 C-ABI)
//! Loaded by ExpieTask.exe (C# WinForms shell) for zero-GC SendInput + QPC timing + global hotkeys.
#![allow(dead_code)]

${WIN32_SHARED_CORE_RS}

static RUNNING: AtomicBool = AtomicBool::new(false);
static SHUTDOWN: AtomicBool = AtomicBool::new(false);
static HOT_STARTED: AtomicBool = AtomicBool::new(false);
static SENT_COUNT: AtomicU64 = AtomicU64::new(0);
static HOTKEY_VK: AtomicI32 = AtomicI32::new(0x75);
static KILL_VK: AtomicI32 = AtomicI32::new(0x7B);
static TRIGGER_HOLD: AtomicBool = AtomicBool::new(false);
static CAPTURING: AtomicBool = AtomicBool::new(false);
static ACTION_REQ: AtomicI32 = AtomicI32::new(0); // 0=none, 1=start, 2=stop

fn hotkey_thread() {
    let mut prev_hot = false;
    let mut prev_kill = false;
    let mut hold_sent_start = false;
    while !SHUTDOWN.load(Ordering::Acquire) {
        let cap = CAPTURING.load(Ordering::Relaxed);
        let kill_vk = KILL_VK.load(Ordering::Relaxed);
        let hot_vk = HOTKEY_VK.load(Ordering::Relaxed);
        let hold_mode = TRIGGER_HOLD.load(Ordering::Relaxed);

        let kill_down = kill_vk != 0 && unsafe { (GetAsyncKeyState(kill_vk) as u16 & 0x8000) != 0 };
        if !cap && kill_down && !prev_kill {
            RUNNING.store(false, Ordering::Release);
            ACTION_REQ.store(2, Ordering::Release);
            hold_sent_start = false;
        }
        prev_kill = kill_down;

        let hot_down = hot_vk != 0 && unsafe { (GetAsyncKeyState(hot_vk) as u16 & 0x8000) != 0 };
        if !cap {
            if hold_mode {
                if hot_down && !prev_hot {
                    if !RUNNING.load(Ordering::Acquire) && !hold_sent_start {
                        ACTION_REQ.store(1, Ordering::Release);
                        hold_sent_start = true;
                    }
                } else if !hot_down && prev_hot {
                    RUNNING.store(false, Ordering::Release);
                    ACTION_REQ.store(2, Ordering::Release);
                    hold_sent_start = false;
                }
            } else if hot_down && !prev_hot {
                if RUNNING.load(Ordering::Acquire) {
                    RUNNING.store(false, Ordering::Release);
                    ACTION_REQ.store(2, Ordering::Release);
                } else {
                    ACTION_REQ.store(1, Ordering::Release);
                }
            }
        } else {
            hold_sent_start = false;
        }
        prev_hot = hot_down;
        thread::sleep(Duration::from_millis(8));
    }
}

#[no_mangle]
pub extern "system" fn et_init(hot_vk: i32, kill_vk: i32, hold_mode: i32) {
    HOTKEY_VK.store(hot_vk, Ordering::Relaxed);
    KILL_VK.store(kill_vk, Ordering::Relaxed);
    TRIGGER_HOLD.store(hold_mode != 0, Ordering::Relaxed);
    SHUTDOWN.store(false, Ordering::Release);
    CAPTURING.store(false, Ordering::Relaxed);
    ACTION_REQ.store(0, Ordering::Release);
    if HOT_STARTED
        .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
        .is_ok()
    {
        thread::spawn(hotkey_thread);
    }
}

#[no_mangle]
pub extern "system" fn et_set_hotkeys(hot_vk: i32, kill_vk: i32, hold_mode: i32, capturing: i32) {
    HOTKEY_VK.store(hot_vk, Ordering::Relaxed);
    KILL_VK.store(kill_vk, Ordering::Relaxed);
    TRIGGER_HOLD.store(hold_mode != 0, Ordering::Relaxed);
    CAPTURING.store(capturing != 0, Ordering::Relaxed);
}

#[no_mangle]
pub unsafe extern "system" fn et_start(
    cfg_ptr: *const EtConfig,
    text_ptr: *const u16,
    text_len: u32,
) -> i32 {
    if cfg_ptr.is_null() {
        return 0;
    }
    if RUNNING
        .compare_exchange(false, true, Ordering::AcqRel, Ordering::Acquire)
        .is_err()
    {
        return 0;
    }
    let cfg = *cfg_ptr;
    let text_units: Vec<u16> = if !text_ptr.is_null() && text_len > 0 {
        std::slice::from_raw_parts(text_ptr, text_len as usize).to_vec()
    } else {
        Vec::new()
    };
    SENT_COUNT.store(0, Ordering::Release);
    thread::spawn(move || {
        run_engine_loop(cfg, &text_units, &RUNNING, &SENT_COUNT);
        RUNNING.store(false, Ordering::Release);
    });
    1
}

#[no_mangle]
pub extern "system" fn et_stop() {
    RUNNING.store(false, Ordering::Release);
}

#[no_mangle]
pub unsafe extern "system" fn et_poll_status(
    out_running: *mut i32,
    out_count: *mut u64,
    out_action_req: *mut i32,
) {
    if !out_running.is_null() {
        *out_running = if RUNNING.load(Ordering::Acquire) { 1 } else { 0 };
    }
    if !out_count.is_null() {
        *out_count = SENT_COUNT.load(Ordering::Acquire);
    }
    if !out_action_req.is_null() {
        *out_action_req = ACTION_REQ.swap(0, Ordering::AcqRel);
    }
}

#[no_mangle]
pub extern "system" fn et_shutdown() {
    RUNNING.store(false, Ordering::Release);
    SHUTDOWN.store(true, Ordering::Release);
}
`;
}

/**
 * Generates a zero-dependency, pure Win32 FFI standalone Rust executable (ExpieTask.rs).
 * Compiles to a tiny ~150-220 KB native Windows .exe that starts in <10 ms.
 */
export function generateRustSource(c: SpammerConfig): string {
  const mf = mouseFlagsRust(c.mouseButton);
  const iv = Math.max(0, totalIntervalMs(c));
  const rep = c.repeatMode === 'count' ? Math.max(0, Math.round(c.repeatCount)) : 0;
  const escapedText = c.textPayload
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n');

  let flagsExpr = '0';
  const flagParts: string[] = [];
  if (c.engineMode === 'key') flagParts.push('FLAG_KEY_MODE');
  if (c.keyMode === 'text') flagParts.push('FLAG_TEXT_MODE');
  if (c.pressEnterAfterText) flagParts.push('FLAG_PRESS_ENTER');
  if (c.cursorMode === 'fixed') flagParts.push('FLAG_FIXED_CURSOR');
  if (c.modifiers.ctrl) flagParts.push('FLAG_MOD_CTRL');
  if (c.modifiers.shift) flagParts.push('FLAG_MOD_SHIFT');
  if (c.modifiers.alt) flagParts.push('FLAG_MOD_ALT');
  if (c.modifiers.win) flagParts.push('FLAG_MOD_WIN');
  if (flagParts.length > 0) flagsExpr = flagParts.join(' | ');

  const btnIdx =
    c.mouseButton === 'right'
      ? 1
      : c.mouseButton === 'middle'
        ? 2
        : c.mouseButton === 'x1'
          ? 3
          : c.mouseButton === 'x2'
            ? 4
            : 0;

  return `//! ExpieTask — Zero-Dependency Native Rust Engine (Win32 FFI)
//! Starts in <10ms · ~170KB stripped release binary · zero GC · zero allocations in loop
//!
//! Build on Windows (zero crates needed!):
//!   rustc -O -C target-cpu=native -C lto=yes -C codegen-units=1 -C panic=abort -C strip=symbols ExpieTask.rs -o ExpieTask.exe
//!
//! Target preset baked in:
//!   Mode: ${c.engineMode} | Button: ${c.mouseButton} x${c.clickType} (${mf.down}/${mf.up}) | Key VK: ${formatVkHex(c.vkCode)} (${c.keyLabel})
//!   Interval: ${iv} ms | Repeat: ${rep === 0 ? 'infinite' : rep}
//!   Hotkey: ${c.hotkeyLabel} (${formatVkHex(c.hotkeyVk)}) | Kill: ${c.killLabel} (${formatVkHex(c.killVk)})

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
#![allow(dead_code)]

use std::ffi::c_void;

${WIN32_SHARED_CORE_RS}

#[link(name = "user32")]
extern "system" {
    fn MessageBoxW(hwnd: *mut c_void, text: *const u16, caption: *const u16, utype: u32) -> i32;
    fn SetProcessDPIAware() -> i32;
}

const TEXT_PAYLOAD: &str = "${escapedText}";
const TRIGGER_HOLD: bool = ${c.triggerMode === 'hold'};
const HOTKEY_VK: i32 = ${formatVkHex(c.hotkeyVk)};
const KILL_VK: i32 = ${formatVkHex(c.killVk)};

static RUNNING: AtomicBool = AtomicBool::new(false);
static SENT_COUNT: AtomicU64 = AtomicU64::new(0);

fn baked_config() -> EtConfig {
    EtConfig {
        interval_ms: ${iv}.0,
        hold_ms: ${Math.max(0, c.holdMs)}.0,
        start_delay_ms: ${Math.max(0, c.startDelayMs)}.0,
        repeat_max: ${rep},
        flags: ${flagsExpr},
        mouse_btn: ${btnIdx},
        click_count: ${c.clickType},
        fixed_x: ${Math.round(c.fixedX)},
        fixed_y: ${Math.round(c.fixedY)},
        target_vk: ${formatVkHex(c.vkCode)},
    }
}

fn wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}

fn spawn_worker() {
    SENT_COUNT.store(0, Ordering::Release);
    let cfg = baked_config();
    let units: Vec<u16> = TEXT_PAYLOAD.encode_utf16().collect();
    thread::spawn(move || {
        run_engine_loop(cfg, &units, &RUNNING, &SENT_COUNT);
        RUNNING.store(false, Ordering::Release);
    });
}

fn main() {
    unsafe { SetProcessDPIAware() };

    let title = wide("ExpieTask Rust Engine");
    let msg = wide(
        "Running in background (zero-overhead mode).\\n\\n\\
         Start/Stop: ${c.hotkeyLabel}\\n\\
         Emergency Exit: ${c.killLabel}\\n\\n\\
         Click OK to arm hotkeys."
    );
    unsafe { MessageBoxW(std::ptr::null_mut(), msg.as_ptr(), title.as_ptr(), 0x40) };

    let mut prev_hot = false;
    loop {
        let kill_down = unsafe { (GetAsyncKeyState(KILL_VK) as u16 & 0x8000) != 0 };
        if kill_down {
            RUNNING.store(false, Ordering::Release);
            break;
        }

        let hot_down = unsafe { (GetAsyncKeyState(HOTKEY_VK) as u16 & 0x8000) != 0 };
        if TRIGGER_HOLD {
            if hot_down && !RUNNING.load(Ordering::Acquire) {
                RUNNING.store(true, Ordering::Release);
                spawn_worker();
            } else if !hot_down && RUNNING.load(Ordering::Acquire) {
                RUNNING.store(false, Ordering::Release);
            }
        } else if hot_down && !prev_hot {
            if RUNNING.load(Ordering::Acquire) {
                RUNNING.store(false, Ordering::Release);
            } else {
                RUNNING.store(true, Ordering::Release);
                spawn_worker();
            }
        }
        prev_hot = hot_down;
        thread::sleep(Duration::from_millis(8));
    }
}
`;
}

export function generateRustBuildBat(): string {
  return `@echo off
setlocal
title Building ExpieTask.exe (Rust -O)...
where rustc >nul 2>nul
if errorlevel 1 (
  echo Rust compiler not found. Install from https://rustup.rs/
  pause
  exit /b 1
)
rustc --edition=2021 -O -C target-cpu=native -C lto=yes -C codegen-units=1 -C panic=abort -C strip=symbols "%~dp0ExpieTask.rs" -o "%~dp0ExpieTask.exe"
if errorlevel 1 (
  pause
  exit /b 1
)
echo Built native Rust ExpieTask.exe!
start "" "%~dp0ExpieTask.exe"
`.replace(/\r?\n/g, '\r\n');
}
