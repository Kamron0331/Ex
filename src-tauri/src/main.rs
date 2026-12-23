#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::{Deserialize, Serialize};
use tauri::{LogicalSize, WebviewWindow};

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
struct EnginePayload {
    interval_ms: f64,
    hold_ms: f64,
    start_delay_ms: f64,
    repeat_max: u64,
    flags: u32,
    mouse_btn: u32,
    click_count: u32,
    fixed_x: i32,
    fixed_y: i32,
    target_vk: u32,
    text_payload: String,
    legacy_api: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct EngineStatus {
    running: bool,
    count: u64,
    action_req: i32,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct AhkStatus {
    alive: bool,
    pid: u32,
    docked: bool,
    has_window: bool,
    win_width: i32,
    win_height: i32,
    message: String,
    exit_code: Option<i32>,
    error_dialog_text: String,
    window_hung: bool,
}

#[cfg(windows)]
mod native {
    use super::{AhkStatus, EnginePayload, EngineStatus};
    use std::mem::size_of;
    use std::path::PathBuf;
    use std::process::{Child, Command};
    use std::sync::atomic::{AtomicBool, AtomicI32, AtomicU64, Ordering};
    use std::sync::{Mutex, OnceLock};
    use std::thread;
    use std::time::Duration;

    const INPUT_MOUSE: u32 = 0;
    const INPUT_KEYBOARD: u32 = 1;
    const KEYEVENTF_EXTENDEDKEY: u32 = 0x0001;
    const KEYEVENTF_KEYUP: u32 = 0x0002;
    const KEYEVENTF_UNICODE: u32 = 0x0004;
    const MOUSEEVENTF_MOVE: u32 = 0x0001;
    const MOUSEEVENTF_VIRTUALDESK: u32 = 0x4000;
    const MOUSEEVENTF_ABSOLUTE: u32 = 0x8000;

    const FLAG_KEY_MODE: u32 = 1 << 0;
    const FLAG_TEXT_MODE: u32 = 1 << 1;
    const FLAG_PRESS_ENTER: u32 = 1 << 2;
    const FLAG_FIXED_CURSOR: u32 = 1 << 3;
    const FLAG_MOD_CTRL: u32 = 1 << 4;
    const FLAG_MOD_SHIFT: u32 = 1 << 5;
    const FLAG_MOD_ALT: u32 = 1 << 6;
    const FLAG_MOD_WIN: u32 = 1 << 7;

    use std::collections::HashSet;

    const GWL_STYLE: i32 = -16;
    const GWL_EXSTYLE: i32 = -20;
    const GWLP_HWNDPARENT: i32 = -8;
    const WS_CHILD: isize = 0x4000_0000;
    const WS_VISIBLE: isize = 0x1000_0000;
    const WS_CLIPSIBLINGS: isize = 0x0400_0000;
    const WS_POPUP: isize = 0x8000_0000u32 as isize;
    const WS_CAPTION: isize = 0x00C0_0000;
    const WS_THICKFRAME: isize = 0x0004_0000;
    const WS_SYSMENU: isize = 0x0008_0000;
    const WS_MINIMIZEBOX: isize = 0x0002_0000;
    const WS_MAXIMIZEBOX: isize = 0x0001_0000;
    const WS_EX_TOPMOST: isize = 0x0000_0008;

    const HWND_TOPMOST: isize = -1;
    const HWND_NOTOPMOST: isize = -2;
    const HWND_TOP: isize = 0;

    const SW_HIDE: i32 = 0;
    const SW_SHOWNA: i32 = 8;

    const SWP_NOACTIVATE: u32 = 0x0010;
    const SWP_FRAMECHANGED: u32 = 0x0020;
    const SWP_SHOWWINDOW: u32 = 0x0040;
    const SWP_NOMOVE: u32 = 0x0002;
    const SWP_NOSIZE: u32 = 0x0001;
    const SWP_NOZORDER: u32 = 0x0004;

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

    #[link(name = "user32")]
    extern "system" {
        fn SendInput(c_inputs: u32, p_inputs: *const Input, cb_size: i32) -> u32;
        fn mouse_event(dw_flags: u32, dx: i32, dy: i32, dw_data: u32, dw_extra_info: usize);
        fn keybd_event(b_vk: u8, b_scan: u8, dw_flags: u32, dw_extra_info: usize);
        fn SetCursorPos(x: i32, y: i32) -> i32;
        fn GetAsyncKeyState(v_key: i32) -> i16;
        fn MapVirtualKeyW(u_code: u32, u_map_type: u32) -> u32;
        fn GetSystemMetrics(n_index: i32) -> i32;
        fn EnumWindows(cb: extern "system" fn(isize, isize) -> i32, lparam: isize) -> i32;
        fn EnumChildWindows(
            hwnd_parent: isize,
            cb: extern "system" fn(isize, isize) -> i32,
            lparam: isize,
        ) -> i32;
        fn GetWindowThreadProcessId(hwnd: isize, lpdw_process_id: *mut u32) -> u32;
        fn IsWindow(hwnd: isize) -> i32;
        fn IsWindowVisible(hwnd: isize) -> i32;
        fn IsHungAppWindow(hwnd: isize) -> i32;
        fn IsIconic(hwnd: isize) -> i32;
        fn ShowWindow(hwnd: isize, n_cmd_show: i32) -> i32;
        fn ClientToScreen(hwnd: isize, lp_point: *mut Point) -> i32;
        fn GetWindowRect(hwnd: isize, lp_rect: *mut Rect) -> i32;
        fn GetClientRect(hwnd: isize, lp_rect: *mut Rect) -> i32;
        fn GetClassNameW(hwnd: isize, lp_class_name: *mut u16, n_max_count: i32) -> i32;
        fn GetWindowTextW(hwnd: isize, lp_string: *mut u16, n_max_count: i32) -> i32;
        fn RedrawWindow(hwnd: isize, lprc_update: isize, hrgn_update: isize, flags: u32) -> i32;
        fn SetWindowPos(
            hwnd: isize,
            hwnd_insert_after: isize,
            x: i32,
            y: i32,
            cx: i32,
            cy: i32,
            u_flags: u32,
        ) -> i32;
        fn GetWindowLongPtrW(hwnd: isize, n_index: i32) -> isize;
        fn SetWindowLongPtrW(hwnd: isize, n_index: i32, dw_new_long: isize) -> isize;
        fn SetWindowRgn(hwnd: isize, h_rgn: isize, b_redraw: i32) -> i32;
    }

    #[link(name = "gdi32")]
    extern "system" {
        fn CreateRectRgn(x1: i32, y1: i32, x2: i32, y2: i32) -> isize;
        fn DeleteObject(ho: isize) -> i32;
    }

    const RDW_INVALIDATE: u32 = 0x0001;
    const RDW_ERASE: u32 = 0x0004;
    const RDW_ALLCHILDREN: u32 = 0x0080;
    const RDW_UPDATENOW: u32 = 0x0100;

    const WM_DESTROY: u32 = 0x0002;
    const WM_MOVE: u32 = 0x0003;
    const WM_WINDOWPOSCHANGED: u32 = 0x0047;
    const DOCK_SUBCLASS_ID: usize = 0x4558_5049;

    #[link(name = "comctl32")]
    extern "system" {
        fn SetWindowSubclass(
            hwnd: isize,
            pfn_subclass: extern "system" fn(isize, u32, usize, isize, usize, usize) -> isize,
            u_id_subclass: usize,
            dw_ref_data: usize,
        ) -> i32;
        fn RemoveWindowSubclass(
            hwnd: isize,
            pfn_subclass: extern "system" fn(isize, u32, usize, isize, usize, usize) -> isize,
            u_id_subclass: usize,
        ) -> i32;
        fn DefSubclassProc(hwnd: isize, u_msg: u32, w_param: usize, l_param: isize) -> isize;
    }

    #[repr(C)]
    #[derive(Copy, Clone, Default)]
    struct Point {
        x: i32,
        y: i32,
    }

    #[repr(C)]
    #[derive(Copy, Clone, Default)]
    struct Rect {
        left: i32,
        top: i32,
        right: i32,
        bottom: i32,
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

    static RUNNING: AtomicBool = AtomicBool::new(false);
    static COUNT: AtomicU64 = AtomicU64::new(0);
    static HOT_VK: AtomicI32 = AtomicI32::new(0x75); // F6
    static KILL_VK: AtomicI32 = AtomicI32::new(0x77); // F8

    use std::sync::atomic::AtomicIsize;

    // Lock-free coordinates read directly inside the Win32 drag loop (zero mutex contention)
    static DOCK_ACTIVE: AtomicBool = AtomicBool::new(false);
    static DOCK_VISIBLE: AtomicBool = AtomicBool::new(true);
    static DOCK_HWND: AtomicIsize = AtomicIsize::new(0);
    static DOCK_PARENT_HWND: AtomicIsize = AtomicIsize::new(0);
    static DOCK_OFF_X: AtomicI32 = AtomicI32::new(0);
    static DOCK_OFF_Y: AtomicI32 = AtomicI32::new(0);
    static SUBCLASSED_PARENT: AtomicIsize = AtomicIsize::new(0);
    static HOLD_MODE: AtomicBool = AtomicBool::new(false);
    static HOTKEY_BLOCKED: AtomicBool = AtomicBool::new(false);
    static ACTION_REQ: AtomicI32 = AtomicI32::new(0); // 0=none, 1=start, 2=stop
    static WORKER_GEN: AtomicU64 = AtomicU64::new(0);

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
    fn send_legacy_key(vk: u16, up: bool) {
        let scan = unsafe { MapVirtualKeyW(vk as u32, 0) as u8 };
        let mut flags = if up { KEYEVENTF_KEYUP } else { 0 };
        if is_extended(vk) {
            flags |= KEYEVENTF_EXTENDEDKEY;
        }
        unsafe { keybd_event(vk as u8, scan, flags, 0) };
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
    fn wait_until(target_ticks: i64, freq: f64) {
        loop {
            if !RUNNING.load(Ordering::Relaxed) {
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

    pub fn spawn_hotkey_watcher() {
        thread::spawn(|| {
            let mut prev_hot = false;
            let mut prev_kill = false;
            loop {
                let blocked = HOTKEY_BLOCKED.load(Ordering::Relaxed);
                let kill = KILL_VK.load(Ordering::Relaxed);
                let hot = HOT_VK.load(Ordering::Relaxed);
                let hold = HOLD_MODE.load(Ordering::Relaxed);

                let kill_down = kill > 0 && unsafe { GetAsyncKeyState(kill) } < 0;
                if kill_down && !prev_kill {
                    RUNNING.store(false, Ordering::SeqCst);
                    ACTION_REQ.store(2, Ordering::SeqCst);
                }
                prev_kill = kill_down;

                if !blocked && hot > 0 && hot != kill {
                    let hot_down = unsafe { GetAsyncKeyState(hot) } < 0;
                    if hold {
                        if hot_down && !prev_hot {
                            ACTION_REQ.store(1, Ordering::SeqCst);
                        } else if !hot_down && prev_hot {
                            RUNNING.store(false, Ordering::SeqCst);
                            ACTION_REQ.store(2, Ordering::SeqCst);
                        }
                    } else if hot_down && !prev_hot {
                        if RUNNING.load(Ordering::Relaxed) {
                            RUNNING.store(false, Ordering::SeqCst);
                            ACTION_REQ.store(2, Ordering::SeqCst);
                        } else {
                            ACTION_REQ.store(1, Ordering::SeqCst);
                        }
                    }
                    prev_hot = hot_down;
                } else {
                    prev_hot = false;
                }

                thread::sleep(Duration::from_millis(6));
            }
        });
    }

    pub fn sync_hotkeys(hot_vk: i32, kill_vk: i32, hold_mode: bool, blocked: bool) {
        HOT_VK.store(hot_vk, Ordering::Relaxed);
        KILL_VK.store(kill_vk, Ordering::Relaxed);
        HOLD_MODE.store(hold_mode, Ordering::Relaxed);
        HOTKEY_BLOCKED.store(blocked, Ordering::Relaxed);
    }

    pub fn start_engine(cfg: EnginePayload) -> bool {
        let gen = WORKER_GEN.fetch_add(1, Ordering::SeqCst) + 1;
        RUNNING.store(false, Ordering::SeqCst);
        COUNT.store(0, Ordering::SeqCst);
        ACTION_REQ.store(0, Ordering::SeqCst);
        thread::sleep(Duration::from_millis(4));

        if WORKER_GEN.load(Ordering::SeqCst) != gen {
            return false;
        }
        RUNNING.store(true, Ordering::SeqCst);

        thread::spawn(move || {
            unsafe { timeBeginPeriod(1) };
            let freq = qpc_freq();
            let sz = size_of::<Input>() as i32;

            if cfg.start_delay_ms > 0.0 {
                let target = qpc_now() + ((cfg.start_delay_ms / 1000.0) * freq) as i64;
                wait_until(target, freq);
            }

            let is_key = (cfg.flags & FLAG_KEY_MODE) != 0;
            let is_text = (cfg.flags & FLAG_TEXT_MODE) != 0;
            let press_enter = (cfg.flags & FLAG_PRESS_ENTER) != 0;
            let fixed_cursor = (cfg.flags & FLAG_FIXED_CURSOR) != 0;
            let mod_ctrl = (cfg.flags & FLAG_MOD_CTRL) != 0;
            let mod_shift = (cfg.flags & FLAG_MOD_SHIFT) != 0;
            let mod_alt = (cfg.flags & FLAG_MOD_ALT) != 0;
            let mod_win = (cfg.flags & FLAG_MOD_WIN) != 0;

            let mut mods = Vec::with_capacity(4);
            if mod_ctrl {
                mods.push(0xA2u16);
            }
            if mod_shift {
                mods.push(0xA0u16);
            }
            if mod_alt {
                mods.push(0xA4u16);
            }
            if mod_win {
                mods.push(0x5Bu16);
            }

            let text_utf16: Vec<u16> = cfg.text_payload.encode_utf16().collect();
            let (down_flag, up_flag, mouse_data) = mouse_flags_for(cfg.mouse_btn);
            let clicks = cfg.click_count.clamp(1, 3);
            let hold_ticks = if cfg.hold_ms > 0.0 {
                ((cfg.hold_ms / 1000.0) * freq) as i64
            } else {
                0
            };
            let interval_ticks = ((cfg.interval_ms.max(0.0) / 1000.0) * freq) as i64;

            let mut next_tick = qpc_now();
            while RUNNING.load(Ordering::Relaxed) && WORKER_GEN.load(Ordering::SeqCst) == gen {
                if is_key {
                    if is_text {
                        send_unicode_utf16(&text_utf16, &RUNNING);
                        if press_enter && RUNNING.load(Ordering::Relaxed) {
                            if cfg.legacy_api {
                                send_legacy_key(0x0D, false);
                                send_legacy_key(0x0D, true);
                            } else {
                                let pair = [key_input(0x0D, false), key_input(0x0D, true)];
                                unsafe { SendInput(2, pair.as_ptr(), sz) };
                            }
                        }
                    } else if cfg.target_vk > 0 {
                        let vk = cfg.target_vk as u16;
                        if cfg.legacy_api {
                            for &m in &mods {
                                send_legacy_key(m, false);
                            }
                            send_legacy_key(vk, false);
                            if hold_ticks > 0 {
                                wait_until(qpc_now() + hold_ticks, freq);
                            }
                            send_legacy_key(vk, true);
                            for &m in mods.iter().rev() {
                                send_legacy_key(m, true);
                            }
                        } else {
                            let mut downs = Vec::with_capacity(mods.len() + 1);
                            for &m in &mods {
                                downs.push(key_input(m, false));
                            }
                            downs.push(key_input(vk, false));
                            unsafe { SendInput(downs.len() as u32, downs.as_ptr(), sz) };
                            if hold_ticks > 0 {
                                wait_until(qpc_now() + hold_ticks, freq);
                            }
                            let mut ups = Vec::with_capacity(mods.len() + 1);
                            ups.push(key_input(vk, true));
                            for &m in mods.iter().rev() {
                                ups.push(key_input(m, true));
                            }
                            unsafe { SendInput(ups.len() as u32, ups.as_ptr(), sz) };
                        }
                    }
                    COUNT.fetch_add(1, Ordering::Relaxed);
                } else {
                    if fixed_cursor {
                        if cfg.legacy_api {
                            unsafe { SetCursorPos(cfg.fixed_x, cfg.fixed_y) };
                        } else {
                            let (nx, ny) = norm_xy(cfg.fixed_x, cfg.fixed_y);
                            let mv = mouse_input(
                                nx,
                                ny,
                                0,
                                MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE | MOUSEEVENTF_VIRTUALDESK,
                            );
                            unsafe { SendInput(1, &mv, sz) };
                        }
                    }
                    for _ in 0..clicks {
                        if !RUNNING.load(Ordering::Relaxed) {
                            break;
                        }
                        if cfg.legacy_api {
                            unsafe { mouse_event(down_flag, 0, 0, mouse_data, 0) };
                            if hold_ticks > 0 {
                                wait_until(qpc_now() + hold_ticks, freq);
                            }
                            unsafe { mouse_event(up_flag, 0, 0, mouse_data, 0) };
                        } else {
                            let down = mouse_input(0, 0, mouse_data, down_flag);
                            unsafe { SendInput(1, &down, sz) };
                            if hold_ticks > 0 {
                                wait_until(qpc_now() + hold_ticks, freq);
                            }
                            let up = mouse_input(0, 0, mouse_data, up_flag);
                            unsafe { SendInput(1, &up, sz) };
                        }
                        COUNT.fetch_add(1, Ordering::Relaxed);
                    }
                }

                if cfg.repeat_max > 0 && COUNT.load(Ordering::Relaxed) >= cfg.repeat_max {
                    break;
                }

                if interval_ticks > 0 {
                    next_tick += interval_ticks;
                    let now = qpc_now();
                    if next_tick < now {
                        next_tick = now;
                    }
                    wait_until(next_tick, freq);
                } else {
                    thread::yield_now();
                }
            }

            if WORKER_GEN.load(Ordering::SeqCst) == gen {
                RUNNING.store(false, Ordering::SeqCst);
            }
            unsafe { timeEndPeriod(1) };
        });

        true
    }

    pub fn stop_engine() {
        RUNNING.store(false, Ordering::SeqCst);
        ACTION_REQ.store(0, Ordering::SeqCst);
    }

    pub fn poll_engine() -> EngineStatus {
        let req = ACTION_REQ.swap(0, Ordering::SeqCst);
        EngineStatus {
            running: RUNNING.load(Ordering::Relaxed),
            count: COUNT.load(Ordering::Relaxed),
            action_req: req,
        }
    }

    struct AhkState {
        child: Option<Child>,
        pid: u32,
        hwnd: isize,
        parent_hwnd: isize,
        hwnd_score: i64,
        orig_style: isize,
        orig_exstyle: isize,
        orig_client_w: i32,
        orig_client_h: i32,
        docked: bool,
        dock_visible: bool,
        rect: (i32, i32, i32, i32),
        clip_rect: Option<(i32, i32, i32, i32)>,
        last_applied_clip: Option<(i32, i32, i32, i32)>,
        pre_existing_guis: HashSet<isize>,
        script_name: String,
        message: String,
    }

    impl Default for AhkState {
        fn default() -> Self {
            Self {
                child: None,
                pid: 0,
                hwnd: 0,
                parent_hwnd: 0,
                hwnd_score: 0,
                orig_style: 0,
                orig_exstyle: 0,
                orig_client_w: 0,
                orig_client_h: 0,
                docked: true,
                dock_visible: true,
                rect: (24, 100, 640, 320),
                clip_rect: None,
                last_applied_clip: None,
                pre_existing_guis: HashSet::new(),
                script_name: String::new(),
                message: String::new(),
            }
        }
    }

    fn ahk_state() -> &'static Mutex<AhkState> {
        static STATE: OnceLock<Mutex<AhkState>> = OnceLock::new();
        STATE.get_or_init(|| Mutex::new(AhkState::default()))
    }

    struct EnumSnapshot {
        guis: HashSet<isize>,
    }

    extern "system" fn snapshot_cb(hwnd: isize, lparam: isize) -> i32 {
        unsafe {
            let ctx = &mut *(lparam as *mut EnumSnapshot);
            if IsWindowVisible(hwnd) == 0 {
                return 1;
            }
            let mut cls_buf = [0u16; 64];
            let len = GetClassNameW(hwnd, cls_buf.as_mut_ptr(), cls_buf.len() as i32);
            if len > 0 {
                let cls = String::from_utf16_lossy(&cls_buf[..len as usize]);
                if cls == "AutoHotkeyGUI" {
                    ctx.guis.insert(hwnd);
                }
            }
        }
        1
    }

    fn snapshot_existing_ahk_guis() -> HashSet<isize> {
        let mut ctx = EnumSnapshot {
            guis: HashSet::new(),
        };
        unsafe {
            EnumWindows(snapshot_cb, (&mut ctx as *mut EnumSnapshot) as isize);
        }
        ctx.guis
    }

    struct EnumSearch {
        target_pid: u32,
        exclude_hwnd: isize,
        pre_existing: *const HashSet<isize>,
        best_hwnd: isize,
        best_score: i64,
    }

    extern "system" fn enum_cb(hwnd: isize, lparam: isize) -> i32 {
        unsafe {
            let ctx = &mut *(lparam as *mut EnumSearch);
            if hwnd == ctx.exclude_hwnd || IsWindowVisible(hwnd) == 0 {
                return 1;
            }
            let mut pid = 0u32;
            GetWindowThreadProcessId(hwnd, &mut pid);

            let mut rect = Rect::default();
            if GetWindowRect(hwnd, &mut rect) == 0 {
                return 1;
            }
            let w = (rect.right - rect.left) as i64;
            let h = (rect.bottom - rect.top) as i64;
            if w < 80 || h < 50 {
                return 1;
            }

            let mut cls_buf = [0u16; 64];
            let len = GetClassNameW(hwnd, cls_buf.as_mut_ptr(), cls_buf.len() as i32);
            let cls = if len > 0 {
                String::from_utf16_lossy(&cls_buf[..len as usize])
            } else {
                String::new()
            };
            if matches!(
                cls.as_str(),
                "tooltips_class32" | "SysShadow" | "MSCTFIME UI" | "IME"
            ) {
                return 1;
            }

            let is_ahk_gui = cls == "AutoHotkeyGUI";
            let same_pid = ctx.target_pid != 0 && pid == ctx.target_pid;
            let is_new_gui = is_ahk_gui && !(*ctx.pre_existing).contains(&hwnd);

            // Match either:
            // 1) A window belonging to our spawned AutoHotkey PID, OR
            // 2) Any brand-new AutoHotkeyGUI (handles AHK launcher stubs, relaunch-as-admin, #SingleInstance Force)
            if !same_pid && !is_new_gui {
                return 1;
            }

            let area = w * h;
            let score = area
                + if is_ahk_gui { 50_000_000 } else { 0 }
                + if same_pid { 10_000_000 } else { 0 }
                + if is_new_gui { 5_000_000 } else { 0 };

            if score > ctx.best_score {
                ctx.best_score = score;
                ctx.best_hwnd = hwnd;
            }
        }
        1
    }

    fn find_best_ahk_window(
        pid: u32,
        exclude_hwnd: isize,
        pre_existing: &HashSet<isize>,
    ) -> (isize, i64) {
        let mut ctx = EnumSearch {
            target_pid: pid,
            exclude_hwnd,
            pre_existing,
            best_hwnd: 0,
            best_score: 0,
        };
        unsafe {
            EnumWindows(enum_cb, (&mut ctx as *mut EnumSearch) as isize);
        }
        (ctx.best_hwnd, ctx.best_score)
    }

    struct DialogChildCollect {
        parts: Vec<String>,
    }

    extern "system" fn dialog_child_cb(hwnd: isize, lparam: isize) -> i32 {
        unsafe {
            let ctx = &mut *(lparam as *mut DialogChildCollect);
            let mut cls_buf = [0u16; 32];
            let clen = GetClassNameW(hwnd, cls_buf.as_mut_ptr(), cls_buf.len() as i32);
            if clen <= 0 {
                return 1;
            }
            let cls = String::from_utf16_lossy(&cls_buf[..clen as usize]);
            if cls != "Static" {
                return 1;
            }
            let mut txt_buf = [0u16; 512];
            let tlen = GetWindowTextW(hwnd, txt_buf.as_mut_ptr(), txt_buf.len() as i32);
            if tlen > 0 {
                let text = String::from_utf16_lossy(&txt_buf[..tlen as usize])
                    .trim()
                    .to_string();
                if !text.is_empty() {
                    ctx.parts.push(text);
                }
            }
        }
        1
    }

    struct DialogSearch {
        target_pid: u32,
        script_name_lower: String,
        found_text: String,
    }

    extern "system" fn dialog_enum_cb(hwnd: isize, lparam: isize) -> i32 {
        unsafe {
            let ctx = &mut *(lparam as *mut DialogSearch);
            if !ctx.found_text.is_empty() || IsWindowVisible(hwnd) == 0 {
                return if ctx.found_text.is_empty() { 1 } else { 0 };
            }
            let mut cls_buf = [0u16; 32];
            let clen = GetClassNameW(hwnd, cls_buf.as_mut_ptr(), cls_buf.len() as i32);
            if clen <= 0 {
                return 1;
            }
            let cls = String::from_utf16_lossy(&cls_buf[..clen as usize]);
            if cls != "#32770" {
                return 1;
            }
            let mut pid = 0u32;
            GetWindowThreadProcessId(hwnd, &mut pid);
            let mut title_buf = [0u16; 256];
            let tlen = GetWindowTextW(hwnd, title_buf.as_mut_ptr(), title_buf.len() as i32);
            let title = if tlen > 0 {
                String::from_utf16_lossy(&title_buf[..tlen as usize])
                    .trim()
                    .to_string()
            } else {
                String::new()
            };
            let same_pid = ctx.target_pid != 0 && pid == ctx.target_pid;
            let name_match = !ctx.script_name_lower.is_empty()
                && title.to_ascii_lowercase().contains(&ctx.script_name_lower);
            if !same_pid && !name_match {
                return 1;
            }

            let mut children = DialogChildCollect { parts: Vec::new() };
            EnumChildWindows(
                hwnd,
                dialog_child_cb,
                (&mut children as *mut DialogChildCollect) as isize,
            );
            let mut combined = String::new();
            if !title.is_empty() {
                combined.push_str(&title);
            }
            for part in children.parts {
                if !combined.is_empty() {
                    combined.push_str(" — ");
                }
                combined.push_str(&part.replace(['\r', '\n'], " "));
            }
            let normalized = combined
                .split_whitespace()
                .collect::<Vec<_>>()
                .join(" ");
            if !normalized.is_empty() {
                ctx.found_text = normalized.chars().take(400).collect();
                return 0;
            }
        }
        1
    }

    fn find_ahk_error_dialog(target_pid: u32, script_name: &str) -> String {
        if target_pid == 0 && script_name.trim().is_empty() {
            return String::new();
        }
        let mut ctx = DialogSearch {
            target_pid,
            script_name_lower: script_name.trim().to_ascii_lowercase(),
            found_text: String::new(),
        };
        unsafe {
            EnumWindows(dialog_enum_cb, (&mut ctx as *mut DialogSearch) as isize);
        }
        ctx.found_text
    }

    fn measure_client_size(hwnd: isize) -> (i32, i32) {
        unsafe {
            let mut r = Rect::default();
            if GetClientRect(hwnd, &mut r) != 0 {
                let w = (r.right - r.left).max(0);
                let h = (r.bottom - r.top).max(0);
                if w >= 80 && h >= 50 {
                    return (w, h);
                }
            }
            if GetWindowRect(hwnd, &mut r) != 0 {
                let w = (r.right - r.left).max(0);
                let h = (r.bottom - r.top).max(0);
                if w >= 80 && h >= 50 {
                    return (w, h);
                }
            }
        }
        (0, 0)
    }

    fn apply_clip_region(hwnd: isize, clip: Option<(i32, i32, i32, i32)>) {
        if hwnd == 0 {
            return;
        }
        unsafe {
            if IsWindow(hwnd) == 0 {
                return;
            }
            match clip {
                Some((l, t, r, b)) if r > l && b > t => {
                    let hrgn = CreateRectRgn(l, t, r, b);
                    if hrgn != 0 {
                        // SetWindowRgn takes ownership of hrgn on success
                        if SetWindowRgn(hwnd, hrgn, 1) == 0 {
                            DeleteObject(hrgn);
                        }
                    }
                }
                Some(_) => {
                    // Completely clipped out of view — hide overlay cleanly without resetting style
                    ShowWindow(hwnd, SW_HIDE);
                }
                None => {
                    SetWindowRgn(hwnd, 0, 1);
                }
            }
        }
    }

    fn sync_dock_atomics(
        hwnd: isize,
        parent_hwnd: isize,
        docked: bool,
        dock_visible: bool,
        rect: (i32, i32, i32, i32),
    ) {
        DOCK_OFF_X.store(rect.0, Ordering::Relaxed);
        DOCK_OFF_Y.store(rect.1, Ordering::Relaxed);
        DOCK_PARENT_HWND.store(parent_hwnd, Ordering::Relaxed);
        DOCK_HWND.store(hwnd, Ordering::Relaxed);
        DOCK_VISIBLE.store(dock_visible, Ordering::Release);
        DOCK_ACTIVE.store(
            docked && dock_visible && hwnd != 0 && parent_hwnd != 0,
            Ordering::Release,
        );
    }

    fn fast_move_overlay(parent_hwnd: isize) {
        if !DOCK_ACTIVE.load(Ordering::Acquire) || !DOCK_VISIBLE.load(Ordering::Acquire) {
            return;
        }
        let hwnd = DOCK_HWND.load(Ordering::Relaxed);
        if hwnd == 0 || parent_hwnd == 0 {
            return;
        }
        unsafe {
            if IsWindow(hwnd) == 0 {
                return;
            }
            if IsIconic(parent_hwnd) != 0 {
                ShowWindow(hwnd, SW_HIDE);
                return;
            }
            let mut pt = Point {
                x: DOCK_OFF_X.load(Ordering::Relaxed),
                y: DOCK_OFF_Y.load(Ordering::Relaxed),
            };
            ClientToScreen(parent_hwnd, &mut pt);
            // Pure GPU-composited move: zero resize, zero Z-order churn, zero RedrawWindow stall
            SetWindowPos(
                hwnd,
                0,
                pt.x,
                pt.y,
                0,
                0,
                SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE,
            );
        }
    }

    extern "system" fn dock_subclass_proc(
        hwnd: isize,
        u_msg: u32,
        w_param: usize,
        l_param: isize,
        u_id_subclass: usize,
        _dw_ref_data: usize,
    ) -> isize {
        let res = unsafe { DefSubclassProc(hwnd, u_msg, w_param, l_param) };
        match u_msg {
            WM_MOVE | WM_WINDOWPOSCHANGED => {
                fast_move_overlay(hwnd);
            }
            WM_DESTROY => {
                DOCK_ACTIVE.store(false, Ordering::Release);
                DOCK_HWND.store(0, Ordering::Relaxed);
                DOCK_PARENT_HWND.store(0, Ordering::Relaxed);
                let _ = SUBCLASSED_PARENT.compare_exchange(
                    hwnd,
                    0,
                    Ordering::SeqCst,
                    Ordering::SeqCst,
                );
                unsafe {
                    RemoveWindowSubclass(hwnd, dock_subclass_proc, u_id_subclass);
                }
            }
            _ => {}
        }
        res
    }

    fn ensure_dock_subclass(parent_hwnd: isize) {
        if parent_hwnd == 0 {
            return;
        }
        let prev = SUBCLASSED_PARENT.load(Ordering::SeqCst);
        if prev == parent_hwnd {
            return;
        }
        unsafe {
            if prev != 0 && IsWindow(prev) != 0 {
                RemoveWindowSubclass(prev, dock_subclass_proc, DOCK_SUBCLASS_ID);
            }
            if SetWindowSubclass(parent_hwnd, dock_subclass_proc, DOCK_SUBCLASS_ID, 0) != 0 {
                SUBCLASSED_PARENT.store(parent_hwnd, Ordering::SeqCst);
            }
        }
    }

    /// Positions an owned borderless WS_POPUP window directly over the monitor glass
    /// in screen coordinates so WebView2's DirectComposition compositor can NEVER cover it.
    fn position_owned_overlay(
        hwnd: isize,
        parent_hwnd: isize,
        rect: (i32, i32, i32, i32),
        clip_rect: Option<(i32, i32, i32, i32)>,
        dock_visible: bool,
        force_redraw: bool,
        sync_zorder: bool,
    ) {
        if hwnd == 0 || parent_hwnd == 0 {
            return;
        }
        unsafe {
            if IsWindow(hwnd) == 0 || IsWindow(parent_hwnd) == 0 {
                return;
            }
            let clipped_empty = matches!(clip_rect, Some((l, t, r, b)) if r <= l || b <= t);
            if !dock_visible || clipped_empty || IsIconic(parent_hwnd) != 0 {
                ShowWindow(hwnd, SW_HIDE);
                return;
            }
            let mut pt = Point {
                x: rect.0,
                y: rect.1,
            };
            ClientToScreen(parent_hwnd, &mut pt);
            let w = rect.2.max(80);
            let h = rect.3.max(50);
            let parent_topmost = (GetWindowLongPtrW(parent_hwnd, GWL_EXSTYLE) & WS_EX_TOPMOST) != 0;
            let overlay_topmost = (GetWindowLongPtrW(hwnd, GWL_EXSTYLE) & WS_EX_TOPMOST) != 0;
            let topmost_changed = parent_topmost != overlay_topmost;
            let is_vis = IsWindowVisible(hwnd) != 0;

            let mut cur = Rect::default();
            let got_rect = GetWindowRect(hwnd, &mut cur) != 0;
            let same_pos = got_rect && cur.left == pt.x && cur.top == pt.y;
            let same_size = got_rect && (cur.right - cur.left) == w && (cur.bottom - cur.top) == h;

            if same_pos && same_size && is_vis && !topmost_changed && !sync_zorder && !force_redraw {
                return;
            }

            // Fast move-only path: never trigger control resize or forced repaint when dragging
            if same_size && is_vis && !topmost_changed && !sync_zorder && !force_redraw {
                SetWindowPos(
                    hwnd,
                    0,
                    pt.x,
                    pt.y,
                    0,
                    0,
                    SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE,
                );
                return;
            }

            let insert_after = if parent_topmost {
                HWND_TOPMOST
            } else {
                HWND_NOTOPMOST
            };
            let mut flags = SWP_NOACTIVATE | SWP_SHOWWINDOW;
            if !sync_zorder && !topmost_changed {
                flags |= SWP_NOZORDER;
            }
            if same_size {
                flags |= SWP_NOSIZE;
            }
            SetWindowPos(hwnd, insert_after, pt.x, pt.y, w, h, flags);
            if !is_vis {
                ShowWindow(hwnd, SW_SHOWNA);
            }
            if force_redraw {
                RedrawWindow(
                    hwnd,
                    0,
                    0,
                    RDW_INVALIDATE | RDW_ERASE | RDW_ALLCHILDREN | RDW_UPDATENOW,
                );
            }
        }
    }

    fn dock_hwnd(
        hwnd: isize,
        parent_hwnd: isize,
        rect: (i32, i32, i32, i32),
        clip_rect: Option<(i32, i32, i32, i32)>,
        dock_visible: bool,
    ) -> (isize, isize) {
        ensure_dock_subclass(parent_hwnd);
        unsafe {
            let orig_style = GetWindowLongPtrW(hwnd, GWL_STYLE);
            let orig_exstyle = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
            let clipped_empty = matches!(clip_rect, Some((l, t, r, b)) if r <= l || b <= t);
            let show_now = dock_visible && !clipped_empty;
            let base_style = (orig_style
                & !(WS_CAPTION
                    | WS_THICKFRAME
                    | WS_SYSMENU
                    | WS_MINIMIZEBOX
                    | WS_MAXIMIZEBOX
                    | WS_CHILD
                    | WS_VISIBLE))
                | WS_POPUP
                | WS_CLIPSIBLINGS;
            let popup_style = if show_now {
                base_style | WS_VISIBLE
            } else {
                base_style
            };
            let exstyle = orig_exstyle & !WS_EX_TOPMOST;
            SetWindowLongPtrW(hwnd, GWL_STYLE, popup_style);
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, exstyle);
            // Set owner (NOT SetParent) so the real AHK GUI always renders ABOVE WebView2
            // while still minimizing/restoring and layering tightly with ExpieTask.
            SetWindowLongPtrW(hwnd, GWLP_HWNDPARENT, parent_hwnd);
            let mut swp_flags = SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_FRAMECHANGED;
            if show_now {
                swp_flags |= SWP_SHOWWINDOW;
            }
            SetWindowPos(hwnd, HWND_TOP, 0, 0, 0, 0, swp_flags);
            sync_dock_atomics(hwnd, parent_hwnd, true, dock_visible, rect);
            apply_clip_region(hwnd, clip_rect);
            if show_now {
                position_owned_overlay(hwnd, parent_hwnd, rect, clip_rect, true, true, true);
            } else {
                ShowWindow(hwnd, SW_HIDE);
            }
            (orig_style, orig_exstyle)
        }
    }

    fn undock_hwnd(hwnd: isize, orig_style: isize, orig_exstyle: isize) {
        sync_dock_atomics(0, 0, false, false, (0, 0, 0, 0));
        unsafe {
            // Clear any viewport clip region so the standalone window renders fully unclipped
            SetWindowRgn(hwnd, 0, 1);
            SetWindowLongPtrW(hwnd, GWLP_HWNDPARENT, 0);
            if orig_style != 0 {
                SetWindowLongPtrW(hwnd, GWL_STYLE, orig_style);
            }
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, orig_exstyle);
            SetWindowPos(
                hwnd,
                0,
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_FRAMECHANGED | SWP_SHOWWINDOW,
            );
        }
    }

    pub fn sync_dock_position(parent_hwnd: isize) {
        // Fast path during dragging — avoids mutex lock completely
        if DOCK_ACTIVE.load(Ordering::Acquire)
            && DOCK_VISIBLE.load(Ordering::Acquire)
            && DOCK_PARENT_HWND.load(Ordering::Relaxed) == parent_hwnd
        {
            fast_move_overlay(parent_hwnd);
            return;
        }
        let (hwnd, docked, dock_visible, rect, clip_rect) = {
            let st = ahk_state().lock().unwrap();
            (st.hwnd, st.docked, st.dock_visible, st.rect, st.clip_rect)
        };
        if docked && hwnd != 0 && parent_hwnd != 0 {
            position_owned_overlay(hwnd, parent_hwnd, rect, clip_rect, dock_visible, false, false);
        }
    }

    #[derive(Copy, Clone, PartialEq, Eq)]
    enum AhkVersion {
        V1,
        V2,
        Auto,
    }

    fn detect_ahk_version(script: &str) -> AhkVersion {
        let mut v1_score: i32 = 0;
        let mut v2_score: i32 = 0;

        for raw in script.lines() {
            let trimmed = raw.trim().trim_start_matches('\u{FEFF}');
            if trimmed.is_empty() || trimmed.starts_with(';') {
                continue;
            }
            let code_only = trimmed.split(" ;").next().unwrap_or(trimmed);
            let lower = code_only.to_ascii_lowercase();

            if let Some(rest) = lower.strip_prefix("#requires autohotkey") {
                if rest.contains("v2") || rest.trim_start().starts_with('2') {
                    return AhkVersion::V2;
                }
                if rest.contains("v1") || rest.trim_start().starts_with('1') {
                    return AhkVersion::V1;
                }
            }

            // Strong AutoHotkey v1-only directives / comma-command syntax
            if lower.starts_with("#noenv")
                || lower.starts_with("setbatchlines")
                || lower.starts_with("setkeydelay,")
                || lower.starts_with("setmousedelay,")
                || lower.starts_with("setcontroldelay,")
                || lower.starts_with("setwindelay,")
                || lower.starts_with("setdefaultmousespeed,")
                || lower.starts_with("setworkingdir,")
                || lower.starts_with("setworkingdir ")
                || lower.starts_with("sendmode,")
                || lower.starts_with("coordmode,")
                || lower.starts_with("gui,")
                || lower.starts_with("gui ")
                || lower.starts_with("msgbox,")
                || lower.starts_with("gosub,")
                || lower.starts_with("gosub ")
                || lower.starts_with("stringreplace,")
                || lower.starts_with("stringsplit,")
                || lower.starts_with("stringtrim")
                || lower.starts_with("ifwinexist")
                || lower.starts_with("ifwinactive")
                || lower.starts_with("ifeq,")
                || lower.starts_with("ifneq,")
                || lower.starts_with("ifgreater,")
                || lower.starts_with("ifless,")
                || lower.starts_with("ifinstring,")
                || lower.starts_with("ifnotexist,")
                || lower.starts_with("winget,")
                || lower.starts_with("winmove,")
                || lower.starts_with("controlsend,")
                || lower.starts_with("controlclick,")
                || lower.starts_with("imagesearch,")
                || lower.starts_with("pixelsearch,")
                || lower.starts_with("pixelgetcolor,")
                || lower.starts_with("iniread,")
                || lower.starts_with("iniwrite,")
                || lower.starts_with("fileappend,")
                || lower.starts_with("fileread,")
                || lower.starts_with("settimer,")
            {
                v1_score += 2;
            }

            // Strong AutoHotkey v2-only syntax
            if lower.contains(":= gui(")
                || lower.contains(":=gui(")
                || lower.starts_with("gui(")
                || lower.contains(":= map(")
                || lower.contains(":= array(")
                || lower.contains(":= buffer(")
                || lower.contains("a_clipboard")
                || lower.starts_with("setkeydelay(")
                || lower.starts_with("setmousedelay(")
                || lower.starts_with("sendmode(")
                || lower.starts_with("coordmode(")
                || lower.starts_with("msgbox(")
                || lower.starts_with("settimer(")
                || lower.starts_with("iniread(")
                || lower.starts_with("iniwrite(")
                || lower.starts_with("fileappend(")
                || lower.starts_with("fileread(")
                || lower.starts_with("pixelsearch(")
                || lower.starts_with("imagesearch(")
                || lower.starts_with("controlsend(")
                || lower.starts_with("controlclick(")
                || lower.starts_with("wingettitle(")
                || lower.starts_with("winactivate(")
            {
                v2_score += 2;
            }
        }

        if v1_score > v2_score && v1_score > 0 {
            AhkVersion::V1
        } else if v2_score > v1_score && v2_score > 0 {
            AhkVersion::V2
        } else {
            AhkVersion::Auto
        }
    }

    fn ahk_install_roots() -> Vec<PathBuf> {
        let mut roots = vec![
            PathBuf::from(r"C:\Program Files\AutoHotkey"),
            PathBuf::from(r"C:\Program Files (x86)\AutoHotkey"),
        ];
        if let Ok(local) = std::env::var("LOCALAPPDATA") {
            roots.push(PathBuf::from(format!(r"{local}\Programs\AutoHotkey")));
        }
        roots
    }

    fn find_versioned_exe(prefix: &str, exe_names: &[&str]) -> Option<PathBuf> {
        for root in ahk_install_roots() {
            if !root.exists() {
                continue;
            }
            // Scan versioned subfolders like v1.1.37.02 or v2.0.18 (newest first)
            if let Ok(entries) = std::fs::read_dir(&root) {
                let mut subdirs: Vec<(String, PathBuf)> = entries
                    .flatten()
                    .filter_map(|e| {
                        let p = e.path();
                        if !p.is_dir() {
                            return None;
                        }
                        let name = e.file_name().to_string_lossy().to_ascii_lowercase();
                        if name.starts_with(prefix) {
                            Some((name, p))
                        } else {
                            None
                        }
                    })
                    .collect();
                subdirs.sort_by(|a, b| b.0.cmp(&a.0));
                for (_, dir) in subdirs {
                    for exe in exe_names {
                        let candidate = dir.join(exe);
                        if candidate.exists() {
                            return Some(candidate);
                        }
                    }
                }
            }
            // Fallback to legacy root executables
            for exe in exe_names {
                let candidate = root.join(exe);
                if candidate.exists() {
                    return Some(candidate);
                }
            }
        }
        None
    }

    fn find_ux_exe() -> Option<PathBuf> {
        for root in ahk_install_roots() {
            let ux = root.join("UX").join("AutoHotkeyUX.exe");
            if ux.exists() {
                return Some(ux);
            }
        }
        None
    }

    fn resolve_ahk_exe(custom: &str, script_text: &str) -> Result<PathBuf, String> {
        let trimmed = custom.trim().trim_matches('"');
        if !trimmed.is_empty() {
            let p = PathBuf::from(trimmed);
            if p.exists() {
                return Ok(p);
            }
            return Err(format!("AutoHotkey executable not found at: {trimmed}"));
        }

        let v1_names = [
            "AutoHotkeyU64.exe",
            "AutoHotkeyU32.exe",
            "AutoHotkeyA32.exe",
        ];
        let v2_names = ["AutoHotkey64.exe", "AutoHotkey32.exe", "AutoHotkey.exe"];

        match detect_ahk_version(script_text) {
            AhkVersion::V1 => {
                if let Some(p) = find_versioned_exe("v1", &v1_names) {
                    return Ok(p);
                }
                if let Some(p) = find_ux_exe() {
                    return Ok(p);
                }
                // Check legacy root AutoHotkey.exe only if v1 subfolder doesn't exist
                for root in ahk_install_roots() {
                    let legacy = root.join("AutoHotkey.exe");
                    if legacy.exists() {
                        return Ok(legacy);
                    }
                }
                Err("This script uses AutoHotkey v1 syntax, but AutoHotkey v1.1 was not found. Install AutoHotkey v1.1 or set its path in Details → AHK path.".into())
            }
            AhkVersion::V2 => {
                if let Some(p) = find_versioned_exe("v2", &v2_names) {
                    return Ok(p);
                }
                if let Some(p) = find_ux_exe() {
                    return Ok(p);
                }
                Err("This script uses AutoHotkey v2 syntax, but AutoHotkey v2 was not found. Install AutoHotkey v2 or set its path in Details → AHK path.".into())
            }
            AhkVersion::Auto => {
                if let Some(p) = find_ux_exe() {
                    return Ok(p);
                }
                if let Some(p) = find_versioned_exe("v2", &v2_names) {
                    return Ok(p);
                }
                if let Some(p) = find_versioned_exe("v1", &v1_names) {
                    return Ok(p);
                }
                Err("AutoHotkey executable not found. Install AutoHotkey v2/v1 or set its path in Details → AHK path.".into())
            }
        }
    }

    fn stop_locked(st: &mut AhkState) {
        sync_dock_atomics(0, 0, false, false, (0, 0, 0, 0));
        if st.hwnd != 0 && unsafe { IsWindow(st.hwnd) } != 0 {
            undock_hwnd(st.hwnd, st.orig_style, st.orig_exstyle);
        }
        if let Some(mut child) = st.child.take() {
            let _ = child.kill();
            let _ = child.wait();
        }
        st.pid = 0;
        st.hwnd = 0;
        st.parent_hwnd = 0;
        st.hwnd_score = 0;
        st.orig_style = 0;
        st.orig_exstyle = 0;
        st.orig_client_w = 0;
        st.orig_client_h = 0;
        st.clip_rect = None;
        st.last_applied_clip = None;
        st.pre_existing_guis.clear();
        st.script_name.clear();
        st.message.clear();
    }

    pub fn launch_ahk(
        parent_hwnd: isize,
        script: String,
        exe_path: String,
        script_path_opt: Option<String>,
        x: i32,
        y: i32,
        width: i32,
        height: i32,
    ) -> AhkStatus {
        let mut st = ahk_state().lock().unwrap();
        stop_locked(&mut st);

        let explicit_path = script_path_opt
            .unwrap_or_default()
            .trim()
            .trim_matches('"')
            .to_string();

        let (target_script, work_dir, script_text_for_detect) = if !explicit_path.is_empty() {
            let p = PathBuf::from(&explicit_path);
            if !p.exists() {
                return AhkStatus {
                    alive: false,
                    pid: 0,
                    docked: true,
                    has_window: false,
                    win_width: 0,
                    win_height: 0,
                    message: format!("Script file not found: {}", explicit_path),
                    exit_code: None,
                    error_dialog_text: String::new(),
                    window_hung: false,
                };
            }
            let file_text = std::fs::read_to_string(&p).unwrap_or_else(|_| script.clone());
            let dir = p.parent().map(|d| d.to_path_buf());
            (p, dir, file_text)
        } else {
            let temp_path = std::env::temp_dir().join("expietask_run.ahk");
            // Prepend UTF-8 BOM so AutoHotkey v1 preserves Unicode icons/emojis cleanly
            let content = if script.starts_with('\u{FEFF}') {
                script.clone()
            } else {
                format!("\u{FEFF}{script}")
            };
            if let Err(err) = std::fs::write(&temp_path, content) {
                return AhkStatus {
                    alive: false,
                    pid: 0,
                    docked: true,
                    has_window: false,
                    win_width: 0,
                    win_height: 0,
                    message: format!("Failed to write temp script: {err}"),
                    exit_code: None,
                    error_dialog_text: String::new(),
                    window_hung: false,
                };
            }
            (temp_path, None, script)
        };

        let exe = match resolve_ahk_exe(&exe_path, &script_text_for_detect) {
            Ok(p) => p,
            Err(msg) => {
                return AhkStatus {
                    alive: false,
                    pid: 0,
                    docked: true,
                    has_window: false,
                    win_width: 0,
                    win_height: 0,
                    message: msg,
                    exit_code: None,
                    error_dialog_text: String::new(),
                    window_hung: false,
                };
            }
        };

        let pre_guis = snapshot_existing_ahk_guis();

        let mut cmd = Command::new(&exe);
        cmd.arg(&target_script);
        if let Some(dir) = work_dir {
            cmd.current_dir(dir);
        }

        let child = match cmd.spawn() {
            Ok(c) => c,
            Err(err) => {
                return AhkStatus {
                    alive: false,
                    pid: 0,
                    docked: true,
                    has_window: false,
                    win_width: 0,
                    win_height: 0,
                    message: format!("Failed to start AutoHotkey: {err}"),
                    exit_code: None,
                    error_dialog_text: String::new(),
                    window_hung: false,
                };
            }
        };

        st.pid = child.id();
        st.child = Some(child);
        st.parent_hwnd = parent_hwnd;
        st.docked = true;
        st.dock_visible = true;
        st.rect = (x, y, width.max(120), height.max(90));
        st.clip_rect = None;
        st.last_applied_clip = None;
        st.pre_existing_guis = pre_guis;
        st.script_name = target_script
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_default();
        st.message = "Waiting for script window…".into();

        // Give AutoHotkey scripts time to spawn their real AutoHotkeyGUI window
        for _ in 0..20 {
            thread::sleep(Duration::from_millis(65));
            let (found, score) =
                find_best_ahk_window(st.pid, parent_hwnd, &st.pre_existing_guis);
            if found != 0 && score >= 50_000_000 {
                st.hwnd = found;
                st.hwnd_score = score;
                let (cw, ch) = measure_client_size(found);
                st.orig_client_w = cw;
                st.orig_client_h = ch;
                let dock_rect = if cw >= 80 && ch >= 50 {
                    (st.rect.0, st.rect.1, cw, ch)
                } else {
                    st.rect
                };
                st.rect = dock_rect;
                let (os, oe) = dock_hwnd(found, parent_hwnd, dock_rect, st.clip_rect, st.dock_visible);
                st.orig_style = os;
                st.orig_exstyle = oe;
                st.message = "Docked live inside monitor".into();
                break;
            }
        }

        let err_dialog = find_ahk_error_dialog(st.pid, &st.script_name);
        AhkStatus {
            alive: true,
            pid: st.pid,
            docked: st.docked,
            has_window: st.hwnd != 0,
            win_width: st.orig_client_w,
            win_height: st.orig_client_h,
            message: st.message.clone(),
            exit_code: None,
            error_dialog_text: err_dialog,
            window_hung: false,
        }
    }

    pub fn move_ahk_dock(
        x: i32,
        y: i32,
        width: i32,
        height: i32,
        clip_rect: Option<(i32, i32, i32, i32)>,
        visible: Option<bool>,
    ) {
        let (hwnd, parent_hwnd, docked, dock_visible, rect, next_clip, clip_changed) = {
            let mut st = ahk_state().lock().unwrap();
            st.rect = (x, y, width.max(120), height.max(90));
            if let Some(vis) = visible {
                st.dock_visible = vis;
            }
            st.clip_rect = clip_rect;
            let changed = st.last_applied_clip != clip_rect;
            if changed {
                st.last_applied_clip = clip_rect;
            }
            (
                st.hwnd,
                st.parent_hwnd,
                st.docked,
                st.dock_visible,
                st.rect,
                st.clip_rect,
                changed,
            )
        };
        let clipped_empty = matches!(next_clip, Some((l, t, r, b)) if r <= l || b <= t);
        let eff_visible = dock_visible && !clipped_empty;
        sync_dock_atomics(hwnd, parent_hwnd, docked, eff_visible, rect);
        if docked && hwnd != 0 && parent_hwnd != 0 {
            if clip_changed && !clipped_empty {
                apply_clip_region(hwnd, next_clip);
            }
            position_owned_overlay(hwnd, parent_hwnd, rect, next_clip, dock_visible, false, false);
        }
    }

    pub fn set_ahk_dock_visible(visible: bool) {
        let (hwnd, parent_hwnd, docked, rect, clip_rect) = {
            let mut st = ahk_state().lock().unwrap();
            st.dock_visible = visible;
            (st.hwnd, st.parent_hwnd, st.docked, st.rect, st.clip_rect)
        };
        let clipped_empty = matches!(clip_rect, Some((l, t, r, b)) if r <= l || b <= t);
        let eff_visible = visible && !clipped_empty;
        sync_dock_atomics(hwnd, parent_hwnd, docked, eff_visible, rect);
        if docked && hwnd != 0 && unsafe { IsWindow(hwnd) } != 0 {
            if !eff_visible {
                unsafe { ShowWindow(hwnd, SW_HIDE) };
            } else if parent_hwnd != 0 {
                apply_clip_region(hwnd, clip_rect);
                position_owned_overlay(hwnd, parent_hwnd, rect, clip_rect, true, false, true);
            }
        }
    }

    pub fn set_ahk_docked(
        parent_hwnd: isize,
        docked: bool,
        x: i32,
        y: i32,
        width: i32,
        height: i32,
    ) {
        let mut st = ahk_state().lock().unwrap();
        st.parent_hwnd = parent_hwnd;
        st.docked = docked;
        st.rect = (x, y, width.max(120), height.max(90));
        if st.hwnd == 0 || unsafe { IsWindow(st.hwnd) } == 0 {
            return;
        }
        if docked {
            if st.orig_client_w == 0 || st.orig_client_h == 0 {
                let (cw, ch) = measure_client_size(st.hwnd);
                st.orig_client_w = cw;
                st.orig_client_h = ch;
            }
            let (os, oe) = dock_hwnd(st.hwnd, parent_hwnd, st.rect, st.clip_rect, st.dock_visible);
            if st.orig_style == 0 {
                st.orig_style = os;
                st.orig_exstyle = oe;
            }
            st.message = "Docked live inside monitor".into();
        } else {
            st.clip_rect = None;
            st.last_applied_clip = None;
            undock_hwnd(st.hwnd, st.orig_style, st.orig_exstyle);
            st.message = "Popped out".into();
        }
    }

    pub fn poll_ahk(parent_hwnd: isize) -> AhkStatus {
        let mut st = ahk_state().lock().unwrap();
        st.parent_hwnd = parent_hwnd;

        // Nothing launched — never scan or steal unrelated AutoHotkey windows on the user's PC
        if st.pid == 0 && st.child.is_none() && st.hwnd == 0 {
            return AhkStatus {
                alive: false,
                pid: 0,
                docked: st.docked,
                has_window: false,
                win_width: 0,
                win_height: 0,
                message: String::new(),
                exit_code: None,
                error_dialog_text: String::new(),
                window_hung: false,
            };
        }

        let mut hwnd_still_alive = st.hwnd != 0 && unsafe { IsWindow(st.hwnd) } != 0;
        let (child_exited, exit_code) = if let Some(child) = st.child.as_mut() {
            match child.try_wait() {
                Ok(Some(status)) => (true, status.code()),
                Ok(None) => (false, None),
                Err(_) => (true, None),
            }
        } else {
            (true, None)
        };

        let mut just_attached = false;

        // Keep running if EITHER the spawned process is still running OR a real GUI window
        // (e.g. from an AHK launcher stub / relaunch) is still alive!
        if child_exited && !hwnd_still_alive {
            // One final check in case the launcher stub spawned a brand-new AutoHotkeyGUI
            let (late_hwnd, late_score) =
                find_best_ahk_window(st.pid, parent_hwnd, &st.pre_existing_guis);
            if late_hwnd != 0 && late_score >= 50_000_000 {
                st.hwnd = late_hwnd;
                st.hwnd_score = late_score;
                hwnd_still_alive = true;
                just_attached = true;
                let (cw, ch) = measure_client_size(late_hwnd);
                st.orig_client_w = cw;
                st.orig_client_h = ch;
                if st.docked {
                    let dock_rect = if cw >= 80 && ch >= 50 {
                        (st.rect.0, st.rect.1, cw, ch)
                    } else {
                        st.rect
                    };
                    st.rect = dock_rect;
                    let (os, oe) =
                        dock_hwnd(late_hwnd, parent_hwnd, dock_rect, st.clip_rect, st.dock_visible);
                    st.orig_style = os;
                    st.orig_exstyle = oe;
                    st.message = "Docked live inside monitor".into();
                }
            } else {
                let had_process = st.child.is_some();
                let err_dialog = find_ahk_error_dialog(st.pid, &st.script_name);
                stop_locked(&mut st);
                let msg = if !err_dialog.is_empty() {
                    "Script error dialog detected".into()
                } else if let Some(code) = exit_code {
                    if code != 0 {
                        format!("Script exited (code {code})")
                    } else {
                        "Script exited".into()
                    }
                } else if had_process {
                    "Script exited".into()
                } else {
                    String::new()
                };
                return AhkStatus {
                    alive: false,
                    pid: 0,
                    docked: st.docked,
                    has_window: false,
                    win_width: 0,
                    win_height: 0,
                    message: msg,
                    exit_code,
                    error_dialog_text: err_dialog,
                    window_hung: false,
                };
            }
        }

        // Continuously upgrade if a larger/real AutoHotkeyGUI replaces a splash or dialog!
        // Require score >= 50_000_000 (AutoHotkeyGUI only) so error popups (#32770) stay visible.
        if !just_attached {
            let (cand_hwnd, cand_score) =
                find_best_ahk_window(st.pid, parent_hwnd, &st.pre_existing_guis);
            let should_attach = cand_hwnd != 0
                && cand_score >= 50_000_000
                && (!hwnd_still_alive
                    || (cand_hwnd != st.hwnd && cand_score > st.hwnd_score + 20_000));

            if should_attach {
                if hwnd_still_alive {
                    undock_hwnd(st.hwnd, st.orig_style, st.orig_exstyle);
                }
                st.hwnd = cand_hwnd;
                st.hwnd_score = cand_score;
                let (cw, ch) = measure_client_size(cand_hwnd);
                st.orig_client_w = cw;
                st.orig_client_h = ch;
                if st.docked {
                    let dock_rect = if cw >= 80 && ch >= 50 {
                        (st.rect.0, st.rect.1, cw, ch)
                    } else {
                        st.rect
                    };
                    st.rect = dock_rect;
                    let (os, oe) =
                        dock_hwnd(cand_hwnd, parent_hwnd, dock_rect, st.clip_rect, st.dock_visible);
                    st.orig_style = os;
                    st.orig_exstyle = oe;
                    st.message = "Docked live inside monitor".into();
                }
            } else if st.docked && hwnd_still_alive {
                position_owned_overlay(
                    st.hwnd,
                    parent_hwnd,
                    st.rect,
                    st.clip_rect,
                    st.dock_visible,
                    false,
                    false,
                );
            }
        }

        let has_win = st.hwnd != 0 && unsafe { IsWindow(st.hwnd) } != 0;
        let window_hung = has_win && unsafe { IsHungAppWindow(st.hwnd) != 0 };
        let error_dialog_text = find_ahk_error_dialog(st.pid, &st.script_name);

        AhkStatus {
            alive: true,
            pid: st.pid,
            docked: st.docked,
            has_window: has_win,
            win_width: st.orig_client_w,
            win_height: st.orig_client_h,
            message: st.message.clone(),
            exit_code: None,
            error_dialog_text,
            window_hung,
        }
    }

    pub fn stop_ahk() {
        let mut st = ahk_state().lock().unwrap();
        stop_locked(&mut st);
    }
}

#[cfg(not(windows))]
mod native {
    use super::{AhkStatus, EnginePayload, EngineStatus};

    pub fn spawn_hotkey_watcher() {}
    pub fn sync_hotkeys(_hot_vk: i32, _kill_vk: i32, _hold_mode: bool, _blocked: bool) {}
    pub fn start_engine(_cfg: EnginePayload) -> bool {
        false
    }
    pub fn stop_engine() {}
    pub fn poll_engine() -> EngineStatus {
        EngineStatus {
            running: false,
            count: 0,
            action_req: 0,
        }
    }
    pub fn launch_ahk(
        _parent_hwnd: isize,
        _script: String,
        _exe_path: String,
        _script_path_opt: Option<String>,
        _x: i32,
        _y: i32,
        _width: i32,
        _height: i32,
    ) -> AhkStatus {
        AhkStatus {
            alive: false,
            pid: 0,
            docked: true,
            has_window: false,
            win_width: 0,
            win_height: 0,
            message: "AutoHotkey docking is available on Windows only.".into(),
            exit_code: None,
            error_dialog_text: String::new(),
            window_hung: false,
        }
    }
    pub fn move_ahk_dock(
        _x: i32,
        _y: i32,
        _width: i32,
        _height: i32,
        _clip_rect: Option<(i32, i32, i32, i32)>,
        _visible: Option<bool>,
    ) {
    }
    pub fn set_ahk_dock_visible(_visible: bool) {}
    pub fn set_ahk_docked(
        _parent_hwnd: isize,
        _docked: bool,
        _x: i32,
        _y: i32,
        _width: i32,
        _height: i32,
    ) {
    }
    pub fn poll_ahk(_parent_hwnd: isize) -> AhkStatus {
        AhkStatus {
            alive: false,
            pid: 0,
            docked: true,
            has_window: false,
            win_width: 0,
            win_height: 0,
            message: String::new(),
            exit_code: None,
            error_dialog_text: String::new(),
            window_hung: false,
        }
    }
    pub fn stop_ahk() {}
    pub fn sync_dock_position(_parent_hwnd: isize) {}
}

fn get_hwnd(window: &WebviewWindow) -> isize {
    #[cfg(windows)]
    {
        if let Ok(hwnd) = window.hwnd() {
            return hwnd.0 as isize;
        }
    }
    let _ = window;
    0
}

#[tauri::command]
fn set_always_on_top(window: WebviewWindow, pinned: bool) {
    let _ = window.set_always_on_top(pinned);
}

#[tauri::command]
fn resize_window(window: WebviewWindow, width: f64, height: f64) {
    let _ = window.set_size(LogicalSize::new(width.max(360.0), height.max(460.0)));
    native::sync_dock_position(get_hwnd(&window));
}

#[tauri::command]
fn minimize_window(window: WebviewWindow) {
    let _ = window.minimize();
}

#[tauri::command]
fn close_window(window: WebviewWindow) {
    native::stop_engine();
    native::stop_ahk();
    let _ = window.close();
}

#[tauri::command]
fn start_dragging(window: WebviewWindow) {
    let _ = window.start_dragging();
}

#[tauri::command]
fn sync_hotkeys(hot_vk: i32, kill_vk: i32, hold_mode: bool, blocked: bool) {
    native::sync_hotkeys(hot_vk, kill_vk, hold_mode, blocked);
}

#[tauri::command]
fn start_engine(payload: EnginePayload) -> bool {
    native::start_engine(payload)
}

#[tauri::command]
fn stop_engine() {
    native::stop_engine();
}

#[tauri::command]
fn poll_engine() -> EngineStatus {
    native::poll_engine()
}

#[tauri::command]
fn launch_ahk(
    window: WebviewWindow,
    script: String,
    exe_path: String,
    script_path: Option<String>,
    x: i32,
    y: i32,
    width: i32,
    height: i32,
) -> AhkStatus {
    native::launch_ahk(
        get_hwnd(&window),
        script,
        exe_path,
        script_path,
        x,
        y,
        width,
        height,
    )
}

#[tauri::command]
fn move_ahk_dock(
    x: i32,
    y: i32,
    width: i32,
    height: i32,
    clip_left: Option<i32>,
    clip_top: Option<i32>,
    clip_right: Option<i32>,
    clip_bottom: Option<i32>,
    visible: Option<bool>,
) {
    let clip_rect = match (clip_left, clip_top, clip_right, clip_bottom) {
        (Some(l), Some(t), Some(r), Some(b)) => Some((l, t, r, b)),
        _ => None,
    };
    native::move_ahk_dock(x, y, width, height, clip_rect, visible);
}

#[tauri::command]
fn set_ahk_dock_visible(visible: bool) {
    native::set_ahk_dock_visible(visible);
}

#[tauri::command]
fn set_ahk_docked(window: WebviewWindow, docked: bool, x: i32, y: i32, width: i32, height: i32) {
    native::set_ahk_docked(get_hwnd(&window), docked, x, y, width, height);
}

#[tauri::command]
fn poll_ahk(window: WebviewWindow) -> AhkStatus {
    native::poll_ahk(get_hwnd(&window))
}

#[tauri::command]
fn stop_ahk() {
    native::stop_ahk();
}

fn main() {
    tauri::Builder::default()
        .setup(|_app| {
            native::spawn_hotkey_watcher();
            Ok(())
        })
        .on_window_event(|window, event| {
            match event {
                tauri::WindowEvent::CloseRequested { .. } => {
                    native::stop_engine();
                    native::stop_ahk();
                }
                tauri::WindowEvent::Moved(_)
                | tauri::WindowEvent::Resized(_)
                | tauri::WindowEvent::Focused(_) => {
                    #[cfg(windows)]
                    {
                        if let Ok(hwnd) = window.hwnd() {
                            native::sync_dock_position(hwnd.0 as isize);
                        }
                    }
                    let _ = window;
                }
                _ => {}
            }
        })
        .invoke_handler(tauri::generate_handler![
            set_always_on_top,
            resize_window,
            minimize_window,
            close_window,
            start_dragging,
            sync_hotkeys,
            start_engine,
            stop_engine,
            poll_engine,
            launch_ahk,
            move_ahk_dock,
            set_ahk_dock_visible,
            set_ahk_docked,
            poll_ahk,
            stop_ahk
        ])
        .run(tauri::generate_context!())
        .expect("error while running ExpieTask");
}
