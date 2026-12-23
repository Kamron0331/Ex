import {formatVkHex, vkToAhkKey} from '../data/keys';
import {
  DEFAULT_UI_LAYOUT,
  MouseButton,
  SpammerConfig,
  getContrastInk,
  resolveActiveFont,
  totalIntervalMs,
} from '../types/spammer';

const esc = (s: string) =>
  s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r/g, '\\r').replace(/\n/g, '\\n').replace(/\t/g, '\\t');

const escAhk = (s: string) =>
  s.replace(/`/g, '``').replace(/"/g, '`"').replace(/\r/g, '`r').replace(/\n/g, '`n').replace(/\t/g, '`t');

function extractEmbeddedB64(c: SpammerConfig): string {
  if (c.bgMode === 'image' && c.bgImageDataUrl.includes('base64,')) {
    return c.bgImageDataUrl.split('base64,')[1];
  }
  return '';
}

function chunkStr(s: string, width: number, indent: string, join: string): string {
  const out: string[] = [];
  for (let i = 0; i < s.length; i += width) {
    out.push(indent + '"' + s.slice(i, i + width) + '"');
  }
  return out.join(join);
}

function btnToIndex(b: MouseButton): number {
  return b === 'left' ? 0 : b === 'right' ? 1 : b === 'middle' ? 2 : b === 'x1' ? 3 : 4;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [22, 18, 19];
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

/**
 * Generates an ultra-compact, zero-allocation C# 5.0 WinForms native Windows app
 * combining full OP Auto Clicker features + unrestricted Key Spammer.
 * Compiles cleanly with Windows 10/11 built-in csc.exe (.NET Framework 4.x).
 */
export function generateCSharpSource(c: SpammerConfig): string {
  const ui = c.uiLayout || DEFAULT_UI_LAYOUT;
  const b64 = extractEmbeddedB64(c);
  const b64Cs = b64 ? chunkStr(b64, 120, '"', '+\r\n') : '""';
  const [cr, cg, cb] = hexToRgb(c.bgColor);
  const [ar, ag, ab] = hexToRgb(ui.accentColor);
  const [air, aig, aib] = hexToRgb(getContrastInk(ui.accentColor));
  const [sr, sg, sb] = hexToRgb(ui.surfaceColor);
  const [br, bg_, bb] = hexToRgb(ui.borderColor);
  const [tr, tg, tb] = hexToRgb(ui.textColor);
  const winW = Math.max(368, Math.min(520, Math.round(ui.widthPx || 376)));
  const cardW = winW - 20;
  const innerW = cardW - 20;
  const winTitle = esc(ui.appTitle || 'ExpieTask');
  const winFontPt = Math.max(7.2, Math.min(11.0, Number((8.5 * (ui.fontScale || 1)).toFixed(1))));
  const dim = Math.round(Math.max(0, Math.min(0.85, c.scrimOpacity)) * 255);
  const hasImg = Boolean(b64 && c.bgMode === 'image');
  const winFont = esc(resolveActiveFont(c).winFont);
  const bgFitIdx = c.bgFit === 'contain' ? 1 : c.bgFit === 'fill' ? 2 : 0;
  const fontBoldInit = c.fontWeight === '700' ? 'true' : 'false';
  const isKey = c.engineMode === 'key';
  const isText = c.keyMode === 'text';

  const winTabIds = (['clicker', 'keys', 'look'] as const);
  const orderedWinTabs = (ui.tabOrder as string[]).filter(
    (t): t is (typeof winTabIds)[number] => (t === 'clicker' || t === 'keys' || t === 'look') && !(ui.hiddenTabs as string[]).includes(t)
  );
  const finalWinTabs: (typeof winTabIds)[number][] = orderedWinTabs.length > 0 ? orderedWinTabs : ['clicker'];
  const addTabsCs = finalWinTabs
    .map((id) => {
      const vName = id === 'clicker' ? 'pClk' : id === 'keys' ? 'pKey' : 'pLook';
      return `        tabs.TabPages.Add(${vName});`;
    })
    .join('\n');
  const lblClk = esc(ui.tabLabels.clicker || 'Autoclicker');
  const lblKey = esc(ui.tabLabels.keys || 'Keyspammer');
  const lblLook = esc((ui.tabLabels as Record<string, string>).look || 'Looks');
  const defaultTabIdx = Math.max(0, finalWinTabs.indexOf(isKey ? 'keys' : 'clicker'));

  return `// ExpieTask.cs — Compact OP Auto Clicker + Key Spammer (C# 5.0 / .NET 4.x)
// Zero-alloc SendInput + timeBeginPeriod(1) + virtual-desktop X/Y picker + TopMost pin + auto-save config
using Microsoft.Win32;
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Globalization;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;

namespace KS {
static class Win {
    public const int IN_MOUSE = 0, IN_KEY = 1;
    public const uint KF_EXT = 1, KF_UP = 2, KF_UNI = 4;
    public const uint MF_MOVE = 1, MF_LD = 2, MF_LU = 4, MF_RD = 8, MF_RU = 16, MF_MD = 32, MF_MU = 64, MF_XD = 128, MF_XU = 256, MF_VDESK = 0x4000, MF_ABS = 0x8000;
    public static readonly IntPtr HWND_TOPMOST = new IntPtr(-1), HWND_NOTOPMOST = new IntPtr(-2);
    public const uint SWP_NOSIZE = 1, SWP_NOMOVE = 2, SWP_NOACTIVATE = 0x10;
    public static readonly int INPUT_SIZE = Marshal.SizeOf(typeof(INPUT));

    [StructLayout(LayoutKind.Sequential)] public struct INPUT { public int t; public IU u; }
    [StructLayout(LayoutKind.Explicit)] public struct IU {
        [FieldOffset(0)] public MI m;
        [FieldOffset(0)] public KI k;
        [FieldOffset(0)] public HI h;
    }
    [StructLayout(LayoutKind.Sequential)] public struct MI { public int dx, dy; public uint data, flags, time; public IntPtr extra; }
    [StructLayout(LayoutKind.Sequential)] public struct KI { public ushort vk, scan; public uint flags, time; public IntPtr extra; }
    [StructLayout(LayoutKind.Sequential)] public struct HI { public uint msg; public ushort lo, hi; }

    [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
    public const int GWL_STYLE = -16, GWL_EXSTYLE = -20;
    public const int WS_CHILD = 0x40000000, WS_POPUP = unchecked((int)0x80000000), WS_BORDER = 0x00800000, WS_CLIPSIBLINGS = 0x04000000, WS_CLIPCHILDREN = 0x02000000;
    public const int WS_CAPTION = 0x00C00000, WS_THICKFRAME = 0x00040000, WS_MINIMIZEBOX = 0x00020000, WS_MAXIMIZEBOX = 0x00010000, WS_SYSMENU = 0x00080000, WS_VISIBLE = 0x10000000, SW_SHOW = 5;
    public const int WS_EX_TOPMOST = 0x00000008, WS_EX_TOOLWINDOW = 0x00000080, WS_EX_APPWINDOW = 0x00040000;
    public const uint SWP_NOZORDER = 0x0004, SWP_FRAMECHANGED = 0x0020, SWP_SHOWWINDOW = 0x0040;

    [DllImport("user32.dll")] public static extern uint SendInput(uint n, INPUT[] p, int sz);
    [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte sc, uint fl, UIntPtr ex);
    [DllImport("user32.dll")] public static extern void mouse_event(uint fl, uint dx, uint dy, uint d, UIntPtr ex);
    [DllImport("user32.dll")] public static extern short GetAsyncKeyState(int vk);
    [DllImport("user32.dll")] public static extern uint MapVirtualKey(uint code, uint map);
    [DllImport("user32.dll")] public static extern int GetSystemMetrics(int idx);
    [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint f);
    [DllImport("user32.dll")] public static extern IntPtr SetParent(IntPtr hWndChild, IntPtr hWndNewParent);
    [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr hWnd, int nIndex);
    [DllImport("user32.dll")] public static extern int SetWindowLong(IntPtr hWnd, int nIndex, int dwNewLong);
    [DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr hWnd, int x, int y, int cx, int cy, bool repaint);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);
    [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
    [DllImport("winmm.dll")] public static extern uint timeBeginPeriod(uint ms);
    [DllImport("winmm.dll")] public static extern uint timeEndPeriod(uint ms);

    public static bool IsExt(int vk) {
        return (vk >= 0x21 && vk <= 0x28) || vk == 0x2D || vk == 0x2E || vk == 0x5B || vk == 0x5C || vk == 0x5D || vk == 0x6F || vk == 0xA3 || vk == 0xA5;
    }
    public static int NormX(int x) {
        int l = GetSystemMetrics(76), w = Math.Max(1, GetSystemMetrics(78));
        return (int)(((long)(x - l) * 65535L) / Math.Max(1, w - 1));
    }
    public static int NormY(int y) {
        int t = GetSystemMetrics(77), h = Math.Max(1, GetSystemMetrics(79));
        return (int)(((long)(y - t) * 65535L) / Math.Max(1, h - 1));
    }
    public static void MouseFlags(int btn, out uint down, out uint up, out uint data) {
        data = 0;
        if (btn == 1) { down = MF_RD; up = MF_RU; }
        else if (btn == 2) { down = MF_MD; up = MF_MU; }
        else if (btn == 3) { down = MF_XD; up = MF_XU; data = 1; }
        else if (btn == 4) { down = MF_XD; up = MF_XU; data = 2; }
        else { down = MF_LD; up = MF_LU; }
    }
    public static INPUT KeyInp(int vk, bool up) {
        INPUT i = new INPUT();
        i.t = IN_KEY;
        i.u.k.vk = (ushort)vk;
        i.u.k.scan = (ushort)MapVirtualKey((uint)vk, 0);
        i.u.k.flags = (up ? KF_UP : 0) | (IsExt(vk) ? KF_EXT : 0);
        return i;
    }
    public static void SendUni(char ch) {
        INPUT[] a = new INPUT[2];
        a[0].t = IN_KEY; a[0].u.k.scan = ch; a[0].u.k.flags = KF_UNI;
        a[1].t = IN_KEY; a[1].u.k.scan = ch; a[1].u.k.flags = KF_UNI | KF_UP;
        SendInput(2, a, INPUT_SIZE);
    }
}

sealed class PickerOverlay : Form {
    public Point Picked;
    public bool Accepted;
    public PickerOverlay() {
        Bounds = SystemInformation.VirtualScreen;
        FormBorderStyle = FormBorderStyle.None;
        TopMost = true;
        Opacity = 0.24;
        BackColor = Color.Black;
        Cursor = Cursors.Cross;
        KeyPreview = true;
        MouseDown += delegate(object s, MouseEventArgs e) { Picked = Cursor.Position; Accepted = true; Close(); };
        KeyDown += delegate(object s, KeyEventArgs e) { if (e.KeyCode == Keys.Escape) Close(); };
    }
}

static class BgAsset {
    public static readonly string B64 =
${b64Cs};
    public static Image LoadDefault() {
        if (string.IsNullOrEmpty(B64)) return null;
        try { return Image.FromStream(new MemoryStream(Convert.FromBase64String(B64))); } catch { return null; }
    }
}

sealed class DockHostPanel : Panel {
    public DockHostPanel() {
        BackColor = Color.FromArgb(11, 13, 18);
        BorderStyle = BorderStyle.None;
    }
    protected override CreateParams CreateParams {
        get {
            CreateParams cp = base.CreateParams;
            cp.Style |= Win.WS_CLIPCHILDREN | Win.WS_CLIPSIBLINGS;
            return cp;
        }
    }
}

sealed class MonitorBezelPanel : Panel {
    public bool PowerOn;
    public Color LedColor = Color.FromArgb(82, 82, 91);
    public MonitorBezelPanel() {
        DoubleBuffered = true;
        BackColor = Color.Transparent;
        SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.UserPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw, true);
    }
    static GraphicsPath RoundedRect(Rectangle r, int rad) {
        GraphicsPath p = new GraphicsPath();
        int d = Math.Max(2, rad * 2);
        p.AddArc(r.X, r.Y, d, d, 180, 90);
        p.AddArc(r.Right - d, r.Y, d, d, 270, 90);
        p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90);
        p.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
        p.CloseFigure();
        return p;
    }
    protected override void OnPaint(PaintEventArgs e) {
        Graphics g = e.Graphics;
        g.SmoothingMode = SmoothingMode.AntiAlias;
        int w = Width;
        int h = Height;
        if (w < 60 || h < 60) return;
        int standH = 26;
        Rectangle body = new Rectangle(1, 1, w - 3, h - standH - 2);
        using (GraphicsPath bp = RoundedRect(body, 14)) {
            using (LinearGradientBrush br = new LinearGradientBrush(body, Color.FromArgb(42, 42, 48), Color.FromArgb(18, 18, 22), 90f)) {
                g.FillPath(br, bp);
            }
            using (Pen pen = new Pen(Color.FromArgb(72, 72, 82), 1f)) {
                g.DrawPath(pen, bp);
            }
        }
        // Subtle webcam dot centered on top bezel
        using (SolidBrush cam = new SolidBrush(Color.FromArgb(58, 58, 66))) {
            g.FillEllipse(cam, (w / 2) - 3, 7, 6, 6);
        }
        // Power LED on bottom chin
        using (SolidBrush led = new SolidBrush(PowerOn ? Color.FromArgb(52, 211, 153) : LedColor)) {
            g.FillEllipse(led, body.Right - 22, body.Bottom - 13, 7, 7);
        }
        using (Font mf = new Font("Segoe UI", 7.2f, FontStyle.Regular))
        using (SolidBrush tb = new SolidBrush(Color.FromArgb(132, 134, 142))) {
            g.DrawString("Macro Monitor", mf, tb, 14, body.Bottom - 16);
        }
        // Sculpted monitor neck
        Rectangle neck = new Rectangle((w / 2) - 24, body.Bottom - 1, 48, 16);
        using (LinearGradientBrush nb = new LinearGradientBrush(neck, Color.FromArgb(48, 48, 54), Color.FromArgb(24, 24, 28), 0f)) {
            g.FillRectangle(nb, neck);
        }
        // Wide monitor base foot
        Rectangle foot = new Rectangle((w / 2) - 72, body.Bottom + 13, 144, 10);
        using (GraphicsPath fp = RoundedRect(foot, 5)) {
            using (LinearGradientBrush fb = new LinearGradientBrush(foot, Color.FromArgb(52, 52, 58), Color.FromArgb(26, 26, 30), 90f)) {
                g.FillPath(fb, fp);
            }
            using (Pen fpen = new Pen(Color.FromArgb(72, 72, 82), 1f)) {
                g.DrawPath(fpen, fp);
            }
        }
    }
}

public sealed class AppForm : Form {
    Image bgImg;
    string bgImgPath = "";
    Color bgCol = Color.FromArgb(${cr}, ${cg}, ${cb});
    bool useColor = ${hasImg ? 'false' : 'true'};
    int dimAlpha = ${dim};
    int bgFitMode = ${bgFitIdx};
    bool fontBold = ${fontBoldInit};
    int lookPresetIdx;
    Font uiFont;

    volatile bool running, closing, isHold, modalOpen;
    bool cfgReady;
    long count, startTicks, noticeUntilTicks;
    string noticeText = "";
    int hotVk = ${c.hotkeyVk}, killVk = ${c.killVk}, keyVk = ${c.vkCode}, capSlot;
    string keyName = "${esc(c.keyLabel)}";

    // Snapshot vars read by worker thread with zero UI Invoke
    bool sKeyMode, sTextMode, sEnter, sSendInput, sFixed, sInf;
    bool sCtrl, sShift, sAlt, sWin;
    int sBtn, sClicks, sFx, sFy, sKeyVk;
    long sRepeat;
    double sInterval, sHold, sDelay;
    string sPayload;

    // Controls
    Panel card;
    TabControl tabs;
    TabPage pClk, pKey, pLook;
    TextBox tHr, tMn, tSc, tMs, tRep, tFx, tFy, tHex, tPay, tHold, tDel;
    ComboBox cBtn, cType, cTrig, cApi;
    RadioButton rInf, rCnt, rCur, rFix, rKS, rKT;
    CheckBox chkEnt, chkC, chkS, chkA, chkW;
    Button bKey, bHot, bKill, bPin, bGo;
    Label lStat, lRate, lLookPreset;
    TrackBar trDim;
    Process ahkProc;
    TextBox tAhk, tAhkExe;
    Label lAhk, lAhkHostEmpty;
    Button bAhkTog, bAhkBack, bAhkOpen, bAhkDock, bAhkSize, bAhkDet, bAhkInst, bAhkExe;
    Label lTrig, lHot, lKill, lAhkHksTitle;
    Panel pAhk, pAhkDetails;
    DockHostPanel pAhkHost;
    MonitorBezelPanel pAhkMonitor;
    FlowLayoutPanel pAhkActs, pAhkHks, pAhkDyn;
    bool updatingAhk, ahkDetailsOpen, ahkExpanded, ahkDocked = true;
    int ahkFrameMode; // 0=auto, 1=compact, 2=expanded
    int ahkEmbedW = 720, ahkEmbedH = 440, ahkOrigStyle, ahkOrigExStyle, ahkEmbedTries, ahkHotkeyCount;
    IntPtr ahkEmbedHwnd = IntPtr.Zero;
    string ahkScriptTitle = "Macro Window";
    Thread thRun, thHot;
    System.Windows.Forms.Timer tUi;

    Color ACC = Color.FromArgb(${ar}, ${ag}, ${ab});
    Color ACC_INK = Color.FromArgb(${air}, ${aig}, ${aib});
    Color SURF = Color.FromArgb(${sr}, ${sg}, ${sb});
    Color BDR = Color.FromArgb(${br}, ${bg_}, ${bb});
    Color TXT = Color.FromArgb(${tr}, ${tg}, ${tb});

    static readonly Color DEF_BG = Color.FromArgb(${cr}, ${cg}, ${cb});
    static readonly Color DEF_ACC = Color.FromArgb(${ar}, ${ag}, ${ab});
    static readonly Color DEF_SURF = Color.FromArgb(${sr}, ${sg}, ${sb});
    static readonly Color DEF_BDR = Color.FromArgb(${br}, ${bg_}, ${bb});
    static readonly Color DEF_TXT = Color.FromArgb(${tr}, ${tg}, ${tb});
    static readonly int DEF_DIM = ${dim};

    static readonly string[] LOOK_NAMES = new string[] {
        "Rose Dark", "Midnight", "Terminal", "Carbon", "Obsidian", "Espresso", "Arctic",
        "Lavender", "Sunset", "Arcade", "Bubblegum",
        "Paper", "Cloud", "Matcha", "Apricot",
        "Super Clear", "Chalk"
    };
    static readonly int[][] LOOK_DATA = new int[][] {
        new int[] { 22,18,19, 30,25,27, 58,49,52, 247,244,242, 242,155,178, 107 },
        new int[] { 11,17,27, 17,26,40, 36,53,77, 238,245,252, 56,189,248, 97 },
        new int[] { 12,18,14, 19,29,23, 37,56,44, 236,253,243, 52,211,153, 117 },
        new int[] { 21,18,15, 31,26,21, 76,62,44, 250,243,235, 251,191,36, 102 },
        new int[] { 17,17,20, 26,26,32, 50,50,61, 245,245,247, 251,113,133, 112 },
        new int[] { 23,17,14, 35,26,21, 68,51,42, 246,237,230, 230,177,126, 92 },
        new int[] { 11,20,23, 17,32,37, 35,63,71, 234,248,251, 45,212,191, 102 },
        new int[] { 23,18,33, 34,27,48, 67,53,92, 246,242,255, 196,181,253, 97 },
        new int[] { 27,17,23, 41,25,34, 82,48,65, 255,241,245, 251,146,60, 89 },
        new int[] { 20,21,33, 30,32,51, 78,84,128, 246,247,255, 250,204,21, 107 },
        new int[] { 19,29,28, 27,41,40, 54,84,81, 240,253,250, 244,114,182, 97 },
        new int[] { 243,240,234, 255,255,255, 215,209,199, 26,24,22, 79,70,229, 10 },
        new int[] { 234,242,250, 255,255,255, 197,215,234, 21,34,51, 2,132,199, 12 },
        new int[] { 237,242,235, 250,252,249, 197,209,192, 29,38,28, 47,133,90, 10 },
        new int[] { 250,240,232, 255,250,246, 226,204,186, 41,28,21, 234,88,12, 10 },
        new int[] { 5,5,5, 18,18,18, 250,204,21, 255,255,255, 250,204,21, 166 },
        new int[] { 244,244,242, 255,255,255, 26,26,26, 10,10,10, 17,24,39, 5 }
    };
    Random lookRng = new Random();

    Label lTitle;
    ComboBox cProf;
    Button bProfAdd, bProfMenu;
    ContextMenuStrip mProf;
    ToolTip pinTip;
    string curProf = "Default";
    bool switchingProf;

    public AppForm() {
        Text = "${winTitle}";
        ClientSize = new Size(${winW}, 476);
        MinimumSize = new Size(356, 446);
        StartPosition = FormStartPosition.CenterScreen;
        ShowInTaskbar = true;
        MinimizeBox = true;
        DoubleBuffered = true;
        KeyPreview = true;
        BackColor = bgCol;
        uiFont = MakeSafeFont("${winFont}", ${winFontPt}f, fontBold);
        Font = uiFont;
        bgImg = BgAsset.LoadDefault();

        Build();
        MigrateLegacyCfg();
        LoadProfileList();
        bool startPin = ${c.alwaysOnTop ? 'true' : 'false'};
        LoadCfg(curProf, ref startPin);
        cfgReady = true;
        SetPin(startPin);

        tUi = new System.Windows.Forms.Timer { Interval = 50 };
        tUi.Tick += OnTick;
        tUi.Start();

        thHot = new Thread(HotLoop) { IsBackground = true };
        thHot.Start();

        FormClosing += delegate {
            closing = true;
            StopActive();
            SaveCfg();
            StopAhk();
            tUi.Stop();
            if (bgImg != null) bgImg.Dispose();
        };
    }

    static string BaseDir() {
        return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "ExpieTask");
    }

    static string ProfilesDir() {
        return Path.Combine(BaseDir(), "profiles");
    }

    static string ActiveFile() {
        return Path.Combine(BaseDir(), "active.txt");
    }

    static string SafeProfName(string name) {
        if (string.IsNullOrEmpty(name)) return "Default";
        char[] bad = Path.GetInvalidFileNameChars();
        string s = name.Trim();
        for (int i = 0; i < bad.Length; i++) s = s.Replace(bad[i].ToString(), "_");
        return string.IsNullOrEmpty(s) ? "Default" : s;
    }

    static string CfgPath(string prof) {
        return Path.Combine(ProfilesDir(), SafeProfName(prof) + ".ini");
    }

    void MigrateLegacyCfg() {
        try {
            string old = Path.Combine(BaseDir(), "config.ini");
            string def = CfgPath("Default");
            if (File.Exists(old) && !File.Exists(def)) {
                if (!Directory.Exists(ProfilesDir())) Directory.CreateDirectory(ProfilesDir());
                File.Copy(old, def, false);
            }
        } catch { }
    }

    void LoadProfileList() {
        switchingProf = true;
        try {
            if (!Directory.Exists(ProfilesDir())) Directory.CreateDirectory(ProfilesDir());
            if (File.Exists(ActiveFile())) {
                string saved = File.ReadAllText(ActiveFile(), System.Text.Encoding.UTF8).Trim();
                if (!string.IsNullOrEmpty(saved)) curProf = SafeProfName(saved);
            }
            string[] files = Directory.GetFiles(ProfilesDir(), "*.ini");
            cProf.Items.Clear();
            bool foundCur = false;
            for (int i = 0; i < files.Length; i++) {
                string nm = Path.GetFileNameWithoutExtension(files[i]);
                if (!string.IsNullOrEmpty(nm)) {
                    cProf.Items.Add(nm);
                    if (string.Equals(nm, curProf, StringComparison.OrdinalIgnoreCase)) { curProf = nm; foundCur = true; }
                }
            }
            if (cProf.Items.Count == 0) {
                curProf = "Default";
                cProf.Items.Add(curProf);
                foundCur = true;
            } else if (!foundCur) {
                curProf = cProf.Items[0].ToString();
            }
            cProf.SelectedItem = curProf;
        } catch { }
        switchingProf = false;
    }

    void SaveActivePointer() {
        try {
            if (!Directory.Exists(BaseDir())) Directory.CreateDirectory(BaseDir());
            File.WriteAllText(ActiveFile(), curProf, System.Text.Encoding.UTF8);
        } catch { }
    }

    string UniqueProfName(string raw) {
        string baseName = SafeProfName(raw);
        if (baseName.Length > 32) baseName = baseName.Substring(0, 32);
        bool taken = false;
        for (int i = 0; i < cProf.Items.Count; i++) {
            if (string.Equals(cProf.Items[i].ToString(), baseName, StringComparison.OrdinalIgnoreCase)) { taken = true; break; }
        }
        if (!taken) return baseName;
        for (int n = 2; n < 100; n++) {
            string cand = baseName + " " + n.ToString();
            bool exists = false;
            for (int i = 0; i < cProf.Items.Count; i++) {
                if (string.Equals(cProf.Items[i].ToString(), cand, StringComparison.OrdinalIgnoreCase)) { exists = true; break; }
            }
            if (!exists) return cand;
        }
        return baseName + " " + DateTime.Now.Ticks.ToString().Substring(0, 3);
    }

    void ShowNotice(string msg) {
        noticeText = msg;
        noticeUntilTicks = Stopwatch.GetTimestamp() + (long)(3.5 * Stopwatch.Frequency);
        if (lStat != null) { lStat.Text = msg; lStat.ForeColor = ACC; }
    }

    string PromptProfileName() {
        modalOpen = true;
        try {
            using (Form f = new Form { Text = "New Profile", ClientSize = new Size(260, 92), FormBorderStyle = FormBorderStyle.FixedDialog, StartPosition = FormStartPosition.CenterParent, MaximizeBox = false, MinimizeBox = false, BackColor = SURF, ForeColor = TXT, TopMost = TopMost }) {
                Label l = new Label { Text = "Profile name (e.g. game name):", Location = new Point(10, 10), Size = new Size(240, 16), ForeColor = TXT };
                TextBox t = Box("", 10, 30, 240);
                Button ok = Btn("Create", 166, 60, 84, 24, true);
                ok.DialogResult = DialogResult.OK;
                f.Controls.AddRange(new Control[] { l, t, ok });
                f.AcceptButton = ok;
                return f.ShowDialog(this) == DialogResult.OK ? t.Text.Trim() : "";
            }
        } finally {
            modalOpen = false;
        }
    }

    string PromptImportCode() {
        modalOpen = true;
        try {
            using (Form f = new Form { Text = "Import Share Code", ClientSize = new Size(320, 128), FormBorderStyle = FormBorderStyle.FixedDialog, StartPosition = FormStartPosition.CenterParent, MaximizeBox = false, MinimizeBox = false, BackColor = SURF, ForeColor = TXT, TopMost = TopMost }) {
                Label l = new Label { Text = "Paste a profile share code (EX1:...):", Location = new Point(10, 10), Size = new Size(300, 16), ForeColor = TXT };
                TextBox t = new TextBox { Multiline = true, Location = new Point(10, 30), Size = new Size(300, 56), BackColor = Color.FromArgb(28, 23, 25), ForeColor = TXT, BorderStyle = BorderStyle.FixedSingle, ScrollBars = ScrollBars.Vertical };
                Button cancel = Btn("Cancel", 142, 94, 78, 24, false);
                cancel.DialogResult = DialogResult.Cancel;
                Button ok = Btn("Import", 226, 94, 84, 24, true);
                ok.DialogResult = DialogResult.OK;
                f.Controls.AddRange(new Control[] { l, t, cancel, ok });
                f.AcceptButton = ok;
                f.CancelButton = cancel;
                return f.ShowDialog(this) == DialogResult.OK ? t.Text.Trim() : "";
            }
        } finally {
            modalOpen = false;
        }
    }

    static string Base64UrlEncode(byte[] data) {
        return Convert.ToBase64String(data).Replace('+', '-').Replace('/', '_').TrimEnd('=');
    }

    static byte[] Base64UrlDecode(string raw) {
        string norm = raw.Replace('-', '+').Replace('_', '/');
        int mod = norm.Length % 4;
        if (mod == 2) norm += "==";
        else if (mod == 3) norm += "=";
        else if (mod == 1) throw new FormatException("Invalid base64url length");
        return Convert.FromBase64String(norm);
    }

    static string DictStr(Dictionary<string, object> d, string k, string defVal) {
        object v;
        if (d.TryGetValue(k, out v) && v != null) return v.ToString();
        return defVal;
    }

    static double DictNum(Dictionary<string, object> d, string k, double defVal) {
        object v;
        if (!d.TryGetValue(k, out v) || v == null) return defVal;
        double num;
        if (double.TryParse(Convert.ToString(v, CultureInfo.InvariantCulture), NumberStyles.Float, CultureInfo.InvariantCulture, out num)) return num;
        return defVal;
    }

    static bool DictBool(Dictionary<string, object> d, string k, bool defVal) {
        object v;
        if (!d.TryGetValue(k, out v) || v == null) return defVal;
        if (v is bool) return (bool)v;
        bool b;
        if (bool.TryParse(v.ToString(), out b)) return b;
        return defVal;
    }

    void CopyShareCode() {
        try {
            string btnStr = cBtn.SelectedIndex == 1 ? "right" : cBtn.SelectedIndex == 2 ? "middle" : cBtn.SelectedIndex == 3 ? "x1" : cBtn.SelectedIndex == 4 ? "x2" : "left";
            string activeTag = tabs.SelectedTab != null ? (tabs.SelectedTab.Tag as string) : "";
            Dictionary<string, object> mods = new Dictionary<string, object>();
            mods["ctrl"] = chkC.Checked;
            mods["shift"] = chkS.Checked;
            mods["alt"] = chkA.Checked;
            mods["win"] = chkW.Checked;

            Dictionary<string, object> cfg = new Dictionary<string, object>();
            cfg["engineMode"] = activeTag == "keys" ? "key" : "clicker";
            cfg["hours"] = (int)Math.Max(0, Dbl(tHr.Text));
            cfg["mins"] = (int)Math.Max(0, Dbl(tMn.Text));
            cfg["secs"] = (int)Math.Max(0, Dbl(tSc.Text));
            cfg["ms"] = Math.Max(0, Dbl(tMs.Text));
            cfg["mouseButton"] = btnStr;
            cfg["clickType"] = Math.Max(1, Math.Min(3, cType.SelectedIndex + 1));
            cfg["repeatMode"] = rInf.Checked ? "infinite" : "count";
            cfg["repeatCount"] = Math.Max(1, Int(tRep.Text));
            cfg["cursorMode"] = rFix.Checked ? "fixed" : "current";
            cfg["fixedX"] = Int(tFx.Text);
            cfg["fixedY"] = Int(tFy.Text);
            cfg["inputMethod"] = cApi.SelectedIndex == 0 ? "sendinput" : "legacy";
            cfg["startDelayMs"] = Math.Max(0, Dbl(tDel.Text));
            cfg["keyMode"] = rKT.Checked ? "text" : "single";
            cfg["vkCode"] = keyVk;
            cfg["keyLabel"] = string.IsNullOrEmpty(keyName) ? ((Keys)keyVk).ToString() : keyName;
            cfg["textPayload"] = tPay.Text ?? "";
            cfg["pressEnterAfterText"] = chkEnt.Checked;
            cfg["modifiers"] = mods;
            cfg["holdMs"] = Math.Max(0, Dbl(tHold.Text));
            cfg["triggerMode"] = cTrig.SelectedIndex == 1 ? "hold" : "toggle";
            cfg["hotkeyVk"] = hotVk;
            cfg["hotkeyLabel"] = ((Keys)hotVk).ToString();
            cfg["killVk"] = killVk;
            cfg["killLabel"] = ((Keys)killVk).ToString();
            cfg["alwaysOnTop"] = TopMost;
            cfg["bgMode"] = "color";
            cfg["bgColor"] = string.Format("#{0:X2}{1:X2}{2:X2}", bgCol.R, bgCol.G, bgCol.B);
            cfg["scrimOpacity"] = Math.Round(dimAlpha / 255.0, 2);

            Dictionary<string, object> payload = new Dictionary<string, object>();
            payload["v"] = 1;
            payload["name"] = string.IsNullOrEmpty(curProf) ? "Shared Profile" : curProf;
            payload["config"] = cfg;

            JavaScriptSerializer ser = new JavaScriptSerializer();
            string json = ser.Serialize(payload);
            string code = "EX1:" + Base64UrlEncode(Encoding.UTF8.GetBytes(json));
            Clipboard.SetText(code);
            ShowNotice("Share code copied");
        } catch {
            ShowNotice("Could not copy code");
        }
    }

    void ImportShareCodeFromDialog() {
        string raw = PromptImportCode();
        if (string.IsNullOrEmpty(raw)) return;
        string trimmed = Regex.Replace(raw, "\\\\s+", "");
        if (!trimmed.StartsWith("EX1:")) {
            ShowNotice("Code must start with EX1:");
            return;
        }
        string body = trimmed.Substring(4);
        if (string.IsNullOrEmpty(body) || !Regex.IsMatch(body, "^[A-Za-z0-9\\\\-_]+$")) {
            ShowNotice("Invalid share code");
            return;
        }
        try {
            byte[] bytes = Base64UrlDecode(body);
            string json = Encoding.UTF8.GetString(bytes);
            JavaScriptSerializer ser = new JavaScriptSerializer();
            Dictionary<string, object> root = ser.Deserialize<Dictionary<string, object>>(json);
            if (root == null || (int)DictNum(root, "v", -1) != 1 || !root.ContainsKey("config")) {
                ShowNotice("Unsupported share code");
                return;
            }
            Dictionary<string, object> cfg = root["config"] as Dictionary<string, object>;
            if (cfg == null) {
                ShowNotice("Corrupted share code");
                return;
            }

            SaveCfg();
            string profName = UniqueProfName(DictStr(root, "name", "Shared Profile"));
            curProf = profName;
            switchingProf = true;
            cProf.Items.Add(curProf);
            cProf.SelectedItem = curProf;
            switchingProf = false;

            cfgReady = false;
            tHr.Text = ((int)Math.Max(0, DictNum(cfg, "hours", 0))).ToString();
            tMn.Text = ((int)Math.Max(0, DictNum(cfg, "mins", 0))).ToString();
            tSc.Text = ((int)Math.Max(0, DictNum(cfg, "secs", 0))).ToString();
            tMs.Text = Math.Max(0, DictNum(cfg, "ms", 10)).ToString(CultureInfo.InvariantCulture);

            string btn = DictStr(cfg, "mouseButton", "left").ToLowerInvariant();
            cBtn.SelectedIndex = btn == "right" ? 1 : btn == "middle" ? 2 : btn == "x1" ? 3 : btn == "x2" ? 4 : 0;
            cType.SelectedIndex = Math.Max(0, Math.Min(2, (int)DictNum(cfg, "clickType", 1) - 1));
            if (DictStr(cfg, "repeatMode", "infinite") == "count") rCnt.Checked = true; else rInf.Checked = true;
            tRep.Text = ((int)Math.Max(1, DictNum(cfg, "repeatCount", 100))).ToString();
            if (DictStr(cfg, "cursorMode", "current") == "fixed") rFix.Checked = true; else rCur.Checked = true;
            tFx.Text = ((int)DictNum(cfg, "fixedX", 0)).ToString();
            tFy.Text = ((int)DictNum(cfg, "fixedY", 0)).ToString();
            cApi.SelectedIndex = DictStr(cfg, "inputMethod", "sendinput") == "legacy" ? 1 : 0;
            tDel.Text = Math.Max(0, DictNum(cfg, "startDelayMs", 0)).ToString(CultureInfo.InvariantCulture);

            if (DictStr(cfg, "keyMode", "single") == "text") rKT.Checked = true; else rKS.Checked = true;
            int ivk = (int)DictNum(cfg, "vkCode", keyVk);
            if (ivk >= 1 && ivk <= 254) keyVk = ivk;
            string kl = DictStr(cfg, "keyLabel", "");
            keyName = string.IsNullOrEmpty(kl) ? ((Keys)keyVk).ToString() : kl;
            tHex.Text = "0x" + keyVk.ToString("X2");
            bKey.Text = keyName + " (0x" + keyVk.ToString("X2") + ")";
            tPay.Text = DictStr(cfg, "textPayload", "");
            chkEnt.Checked = DictBool(cfg, "pressEnterAfterText", false);
            tHold.Text = Math.Max(0, DictNum(cfg, "holdMs", 0)).ToString(CultureInfo.InvariantCulture);

            object modsObj;
            if (cfg.TryGetValue("modifiers", out modsObj) && modsObj is Dictionary<string, object>) {
                Dictionary<string, object> mods = (Dictionary<string, object>)modsObj;
                chkC.Checked = DictBool(mods, "ctrl", false);
                chkS.Checked = DictBool(mods, "shift", false);
                chkA.Checked = DictBool(mods, "alt", false);
                chkW.Checked = DictBool(mods, "win", false);
            }

            isHold = DictStr(cfg, "triggerMode", "toggle") == "hold";
            cTrig.SelectedIndex = isHold ? 1 : 0;
            int hvk = (int)DictNum(cfg, "hotkeyVk", hotVk);
            if (hvk >= 1 && hvk <= 254) hotVk = hvk;
            int kv = (int)DictNum(cfg, "killVk", killVk);
            if (kv >= 1 && kv <= 254) killVk = kv;
            bHot.Text = ((Keys)hotVk).ToString();
            bKill.Text = ((Keys)killVk).ToString();

            string hexCol = DictStr(cfg, "bgColor", "").Trim();
            if (Regex.IsMatch(hexCol, "^#[0-9a-fA-F]{6}$")) {
                bgCol = ColorTranslator.FromHtml(hexCol);
                useColor = true;
                BackColor = bgCol;
            }
            double scOp = DictNum(cfg, "scrimOpacity", dimAlpha / 255.0);
            dimAlpha = Math.Max(0, Math.Min(215, (int)Math.Round(Math.Max(0, Math.Min(0.85, scOp)) * 255)));
            if (trDim != null) trDim.Value = dimAlpha;

            string wantTag = DictStr(cfg, "engineMode", "clicker") == "key" ? "keys" : "clicker";
            for (int i = 0; i < tabs.TabPages.Count; i++) {
                if ((tabs.TabPages[i].Tag as string) == wantTag) { tabs.SelectedIndex = i; break; }
            }

            bool wantPin = DictBool(cfg, "alwaysOnTop", TopMost);
            cfgReady = true;
            SetPin(wantPin);
            Invalidate();
            ShowNotice("Imported: " + curProf);
        } catch {
            cfgReady = true;
            ShowNotice("Invalid share code");
        }
    }

    void SaveCfg() {
        if (!cfgReady) return;
        try {
            string p = CfgPath(curProf);
            string dir = Path.GetDirectoryName(p);
            if (!Directory.Exists(dir)) Directory.CreateDirectory(dir);
            string payB64 = Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes(tPay.Text ?? ""));
            string ahkB64 = Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes(tAhk != null ? (tAhk.Text ?? "") : ""));
            string[] lines = new string[] {
                "tab=" + tabs.SelectedIndex,
                "hr=" + tHr.Text.Trim(),
                "mn=" + tMn.Text.Trim(),
                "sc=" + tSc.Text.Trim(),
                "ms=" + tMs.Text.Trim(),
                "btn=" + cBtn.SelectedIndex,
                "type=" + cType.SelectedIndex,
                "inf=" + (rInf.Checked ? "1" : "0"),
                "rep=" + tRep.Text.Trim(),
                "fix=" + (rFix.Checked ? "1" : "0"),
                "fx=" + tFx.Text.Trim(),
                "fy=" + tFy.Text.Trim(),
                "api=" + cApi.SelectedIndex,
                "del=" + tDel.Text.Trim(),
                "ktext=" + (rKT.Checked ? "1" : "0"),
                "kvk=" + keyVk,
                "kname=" + (keyName ?? ""),
                "pay=" + payB64,
                "ent=" + (chkEnt.Checked ? "1" : "0"),
                "ctrl=" + (chkC.Checked ? "1" : "0"),
                "shift=" + (chkS.Checked ? "1" : "0"),
                "alt=" + (chkA.Checked ? "1" : "0"),
                "win=" + (chkW.Checked ? "1" : "0"),
                "hold=" + tHold.Text.Trim(),
                "trig=" + cTrig.SelectedIndex,
                "hot=" + hotVk,
                "kill=" + killVk,
                "pin=" + (TopMost ? "1" : "0"),
                "usecol=" + (useColor ? "1" : "0"),
                "col=" + bgCol.ToArgb(),
                "dim=" + dimAlpha,
                "bgfit=" + bgFitMode,
                "acc=" + ACC.ToArgb(),
                "surf=" + SURF.ToArgb(),
                "bdr=" + BDR.ToArgb(),
                "txt=" + TXT.ToArgb(),
                "lookidx=" + lookPresetIdx,
                "fbold=" + (fontBold ? "1" : "0"),
                "bgpath=" + (bgImgPath ?? ""),
                "fname=" + uiFont.Name,
                "fsize=" + uiFont.Size.ToString(CultureInfo.InvariantCulture),
                "ahkexe=" + (tAhkExe != null ? tAhkExe.Text.Trim() : ""),
                "ahk=" + ahkB64
            };
            File.WriteAllLines(p, lines, System.Text.Encoding.UTF8);
            SaveActivePointer();
        } catch { }
    }

    void LoadCfg(string prof, ref bool startPin) {
        try {
            string p = CfgPath(prof);
            if (!File.Exists(p)) return;
            string[] lines = File.ReadAllLines(p, System.Text.Encoding.UTF8);
            string fName = uiFont.Name;
            float fSize = uiFont.Size;
            bool fontChanged = false;
            string loadedBgPath = "";
            for (int i = 0; i < lines.Length; i++) {
                int eq = lines[i].IndexOf('=');
                if (eq <= 0) continue;
                string k = lines[i].Substring(0, eq);
                string v = lines[i].Substring(eq + 1);
                int iv; float fv;
                if (k == "tab" && int.TryParse(v, out iv) && iv >= 0 && iv < tabs.TabPages.Count) tabs.SelectedIndex = iv;
                else if (k == "hr") tHr.Text = v;
                else if (k == "mn") tMn.Text = v;
                else if (k == "sc") tSc.Text = v;
                else if (k == "ms") tMs.Text = v;
                else if (k == "btn" && int.TryParse(v, out iv) && iv >= 0 && iv < cBtn.Items.Count) cBtn.SelectedIndex = iv;
                else if (k == "type" && int.TryParse(v, out iv) && iv >= 0 && iv < cType.Items.Count) cType.SelectedIndex = iv;
                else if (k == "inf") { if (v == "1") rInf.Checked = true; else rCnt.Checked = true; }
                else if (k == "rep") tRep.Text = v;
                else if (k == "fix") { if (v == "1") rFix.Checked = true; else rCur.Checked = true; }
                else if (k == "fx") tFx.Text = v;
                else if (k == "fy") tFy.Text = v;
                else if (k == "api" && int.TryParse(v, out iv) && iv >= 0 && iv < cApi.Items.Count) cApi.SelectedIndex = iv;
                else if (k == "del") tDel.Text = v;
                else if (k == "ktext") { if (v == "1") rKT.Checked = true; else rKS.Checked = true; }
                else if (k == "kvk" && int.TryParse(v, out iv) && iv >= 1 && iv <= 254) { keyVk = iv; tHex.Text = "0x" + iv.ToString("X2"); }
                else if (k == "kname" && !string.IsNullOrEmpty(v)) keyName = v;
                else if (k == "pay") { try { tPay.Text = System.Text.Encoding.UTF8.GetString(Convert.FromBase64String(v)); } catch { } }
                else if (k == "ent") chkEnt.Checked = (v == "1");
                else if (k == "ctrl") chkC.Checked = (v == "1");
                else if (k == "shift") chkS.Checked = (v == "1");
                else if (k == "alt") chkA.Checked = (v == "1");
                else if (k == "win") chkW.Checked = (v == "1");
                else if (k == "hold") tHold.Text = v;
                else if (k == "trig" && int.TryParse(v, out iv) && iv >= 0 && iv < cTrig.Items.Count) { cTrig.SelectedIndex = iv; isHold = (iv == 1); }
                else if (k == "hot" && int.TryParse(v, out iv) && iv >= 1 && iv <= 254) hotVk = iv;
                else if (k == "kill" && int.TryParse(v, out iv) && iv >= 1 && iv <= 254) killVk = iv;
                else if (k == "pin") startPin = (v == "1");
                else if (k == "usecol") useColor = (v == "1");
                else if (k == "col" && int.TryParse(v, out iv)) { bgCol = Color.FromArgb(iv); BackColor = bgCol; }
                else if (k == "dim" && int.TryParse(v, out iv)) { dimAlpha = Math.Max(0, Math.Min(215, iv)); if (trDim != null) trDim.Value = dimAlpha; }
                else if (k == "bgfit" && int.TryParse(v, out iv)) { bgFitMode = Math.Max(0, Math.Min(2, iv)); }
                else if (k == "acc" && int.TryParse(v, out iv)) { ACC = Color.FromArgb(iv); ACC_INK = ContrastInk(ACC); }
                else if (k == "surf" && int.TryParse(v, out iv)) { SURF = Color.FromArgb(iv); }
                else if (k == "bdr" && int.TryParse(v, out iv)) { BDR = Color.FromArgb(iv); }
                else if (k == "txt" && int.TryParse(v, out iv)) { TXT = Color.FromArgb(iv); }
                else if (k == "lookidx" && int.TryParse(v, out iv)) { lookPresetIdx = Math.Max(0, Math.Min(LOOK_NAMES.Length - 1, iv)); }
                else if (k == "fbold") { fontBold = (v == "1"); fontChanged = true; }
                else if (k == "bgpath") loadedBgPath = v;
                else if (k == "fname" && !string.IsNullOrEmpty(v)) { fName = v; fontChanged = true; }
                else if (k == "fsize" && float.TryParse(v, NumberStyles.Float, CultureInfo.InvariantCulture, out fv) && fv >= 6f && fv <= 24f) { fSize = fv; fontChanged = true; }
                else if (k == "ahkexe" && tAhkExe != null) tAhkExe.Text = v;
                else if (k == "ahk" && tAhk != null) {
                    try { updatingAhk = true; tAhk.Text = System.Text.Encoding.UTF8.GetString(Convert.FromBase64String(v)); } catch { }
                    finally { updatingAhk = false; }
                    RebuildAhkUi();
                }
            }
            if (!string.IsNullOrEmpty(loadedBgPath) && File.Exists(loadedBgPath)) {
                try { Image old = bgImg; bgImg = Image.FromFile(loadedBgPath); bgImgPath = loadedBgPath; if (old != null) old.Dispose(); } catch { }
            } else {
                Image old = bgImg; bgImg = BgAsset.LoadDefault(); bgImgPath = ""; if (old != null) old.Dispose();
            }
            bKey.Text = keyName + " (0x" + keyVk.ToString("X2") + ")";
            bHot.Text = ((Keys)hotVk).ToString();
            bKill.Text = ((Keys)killVk).ToString();
            if (fontChanged) {
                uiFont = MakeSafeFont(fName, fSize, fontBold);
                ApplyFontRecursive(this, uiFont);
                if (lTitle != null) lTitle.Font = new Font(uiFont.FontFamily, 12.5f, FontStyle.Bold);
            }
            ApplyLookTheme();
            Invalidate();
        } catch { }
    }

    static bool IsLightColor(Color c) {
        double lum = (0.299 * c.R + 0.587 * c.G + 0.114 * c.B) / 255.0;
        return lum > 0.58;
    }

    static Color ContrastInk(Color c) {
        return IsLightColor(c) ? Color.FromArgb(22, 18, 19) : Color.White;
    }

    static Font MakeSafeFont(string name, float sz, bool bold) {
        FontStyle st = bold ? FontStyle.Bold : FontStyle.Regular;
        try { return new Font(name, sz, st); } catch { return new Font("Segoe UI", sz, st); }
    }

    void ApplyLookPreset(int idx) {
        lookPresetIdx = (idx + LOOK_NAMES.Length) % LOOK_NAMES.Length;
        int[] d = LOOK_DATA[lookPresetIdx];
        useColor = true;
        bgCol = Color.FromArgb(d[0], d[1], d[2]);
        SURF = Color.FromArgb(d[3], d[4], d[5]);
        BDR = Color.FromArgb(d[6], d[7], d[8]);
        TXT = Color.FromArgb(d[9], d[10], d[11]);
        ACC = Color.FromArgb(d[12], d[13], d[14]);
        ACC_INK = ContrastInk(ACC);
        dimAlpha = d[15];
        if (trDim != null) trDim.Value = Math.Max(0, Math.Min(215, dimAlpha));
        ApplyLookTheme();
        SaveCfg();
    }

    void UpdateThemeControls(Control parent, Color ctrlBg, Color mutedInk, bool light) {
        foreach (Control c in parent.Controls) {
            if (c == bGo || c == bPin || c == bAhkInst || c == pAhkMonitor || c == pAhkHost || c == lAhkHostEmpty) continue;
            if (c is Button) {
                Button b = (Button)c;
                b.BackColor = ctrlBg;
                b.ForeColor = TXT;
                b.FlatAppearance.BorderColor = BDR;
            } else if (c is TextBox) {
                c.BackColor = light ? Color.FromArgb(247, 245, 241) : Color.FromArgb(28, 23, 25);
                c.ForeColor = TXT;
            } else if (c is ComboBox) {
                c.BackColor = light ? Color.FromArgb(247, 245, 241) : Color.FromArgb(30, 25, 26);
                c.ForeColor = TXT;
            } else if (c is CheckBox || c is RadioButton) {
                c.ForeColor = TXT;
            } else if (c is Label && c != lTitle && c != lStat && c != lAhk) {
                c.ForeColor = mutedInk;
            }
            if (c.HasChildren) UpdateThemeControls(c, ctrlBg, mutedInk, light);
        }
    }

    void ApplyLookTheme() {
        bool light = IsLightColor(SURF);
        Color ctrlBg = light ? Color.FromArgb(245, 242, 237) : Color.FromArgb(Math.Min(255, SURF.R + 12), Math.Min(255, SURF.G + 10), Math.Min(255, SURF.B + 11));
        Color mutedInk = light ? Color.FromArgb(90, 84, 77) : Color.FromArgb(182, 176, 178);
        BackColor = bgCol;
        if (card != null) {
            card.BackColor = Color.FromArgb(light ? 242 : 215, SURF.R, SURF.G, SURF.B);
            UpdateThemeControls(card, ctrlBg, mutedInk, light);
        }
        if (lTitle != null) lTitle.ForeColor = TXT;
        if (lLookPreset != null) {
            lLookPreset.Text = LOOK_NAMES[lookPresetIdx] + " (" + (lookPresetIdx + 1) + "/" + LOOK_NAMES.Length + ")";
            lLookPreset.ForeColor = TXT;
        }
        if (pClk != null) pClk.BackColor = SURF;
        if (pKey != null) pKey.BackColor = SURF;
        if (pLook != null) pLook.BackColor = SURF;
        if (trDim != null) trDim.BackColor = SURF;
        if (pAhk != null) pAhk.BackColor = SURF;
        if (pAhkHost != null) pAhkHost.BackColor = Color.FromArgb(14, 12, 13);
        if (lAhkHostEmpty != null) lAhkHostEmpty.ForeColor = Color.FromArgb(182, 176, 178);
        if (mProf != null) { mProf.BackColor = SURF; mProf.ForeColor = TXT; }
        if (bGo != null) { bGo.BackColor = ACC; bGo.ForeColor = ACC_INK; bGo.FlatAppearance.BorderColor = ACC; }
        if (bAhkInst != null) { bAhkInst.BackColor = ACC; bAhkInst.ForeColor = ACC_INK; bAhkInst.FlatAppearance.BorderColor = ACC; }
        if (bPin != null) {
            bPin.BackColor = TopMost ? ACC : ctrlBg;
            bPin.ForeColor = TopMost ? ACC_INK : TXT;
            bPin.FlatAppearance.BorderColor = TopMost ? ACC : BDR;
        }
        if (lStat != null && !running) lStat.ForeColor = light ? ACC : ACC;
        Invalidate();
    }

    void OpenCustomizeDialog() {
        modalOpen = true;
        try {
            using (Form f = new Form { Text = "Make It Yours", ClientSize = new Size(320, 236), FormBorderStyle = FormBorderStyle.FixedDialog, StartPosition = FormStartPosition.CenterParent, MaximizeBox = false, MinimizeBox = false, BackColor = SURF, ForeColor = TXT, TopMost = TopMost, Font = uiFont }) {
                Label lFit = new Label { Text = "Picture fit", Location = new Point(14, 16), Size = new Size(88, 18), ForeColor = TXT };
                ComboBox cF = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList, Location = new Point(106, 12), Size = new Size(198, 24), BackColor = IsLightColor(SURF) ? Color.White : Color.FromArgb(30, 25, 26), ForeColor = TXT };
                cF.Items.AddRange(new object[] { "Fill frame", "Show whole picture", "Stretch" });
                cF.SelectedIndex = bgFitMode;
                cF.SelectedIndexChanged += delegate { bgFitMode = cF.SelectedIndex; Invalidate(); SaveCfg(); };

                Label lWt = new Label { Text = "Text boldness", Location = new Point(14, 50), Size = new Size(88, 18), ForeColor = TXT };
                ComboBox cW = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList, Location = new Point(106, 46), Size = new Size(198, 24), BackColor = IsLightColor(SURF) ? Color.White : Color.FromArgb(30, 25, 26), ForeColor = TXT };
                cW.Items.AddRange(new object[] { "Normal", "Bold (easier to read)" });
                cW.SelectedIndex = fontBold ? 1 : 0;
                cW.SelectedIndexChanged += delegate {
                    fontBold = cW.SelectedIndex == 1;
                    uiFont = MakeSafeFont(uiFont.Name, uiFont.Size, fontBold);
                    ApplyFontRecursive(this, uiFont);
                    lTitle.Font = new Font(uiFont.FontFamily, 12.5f, FontStyle.Bold);
                    SaveCfg();
                };

                Label lHint = new Label { Text = "Tap any button below to pick a new color:", Location = new Point(14, 82), Size = new Size(290, 16), ForeColor = IsLightColor(SURF) ? Color.FromArgb(90, 84, 77) : Color.FromArgb(182, 176, 178) };

                Button bA = Btn("Main Button...", 14, 104, 140, 30, false);
                bA.Click += delegate { using (ColorDialog d = new ColorDialog { Color = ACC }) { if (d.ShowDialog() == DialogResult.OK) { ACC = d.Color; ACC_INK = ContrastInk(ACC); ApplyLookTheme(); SaveCfg(); f.BackColor = SURF; f.ForeColor = TXT; } } };
                Button bS = Btn("Box Color...", 164, 104, 140, 30, false);
                bS.Click += delegate { using (ColorDialog d = new ColorDialog { Color = SURF }) { if (d.ShowDialog() == DialogResult.OK) { SURF = d.Color; ApplyLookTheme(); SaveCfg(); f.BackColor = SURF; f.ForeColor = TXT; } } };
                Button bB = Btn("Outline Color...", 14, 142, 140, 30, false);
                bB.Click += delegate { using (ColorDialog d = new ColorDialog { Color = BDR }) { if (d.ShowDialog() == DialogResult.OK) { BDR = d.Color; ApplyLookTheme(); SaveCfg(); } } };
                Button bT = Btn("Text Color...", 164, 142, 140, 30, false);
                bT.Click += delegate { using (ColorDialog d = new ColorDialog { Color = TXT }) { if (d.ShowDialog() == DialogResult.OK) { TXT = d.Color; ApplyLookTheme(); SaveCfg(); f.ForeColor = TXT; } } };

                Button bRes = Btn("Reset Colors", 14, 188, 140, 32, false);
                bRes.Click += delegate { ResetLookToDefaults(); f.BackColor = SURF; f.ForeColor = TXT; cF.SelectedIndex = bgFitMode; cW.SelectedIndex = fontBold ? 1 : 0; };
                Button bDone = Btn("Done", 164, 188, 140, 32, true);
                bDone.DialogResult = DialogResult.OK;
                f.Controls.AddRange(new Control[] { lFit, cF, lWt, cW, lHint, bA, bS, bB, bT, bRes, bDone });
                f.AcceptButton = bDone;
                f.ShowDialog(this);
            }
        } finally {
            modalOpen = false;
        }
    }

    void ResetLookToDefaults() {
        Image old = bgImg; bgImg = null; bgImgPath = ""; if (old != null) old.Dispose();
        useColor = true;
        bgCol = DEF_BG;
        ACC = DEF_ACC;
        ACC_INK = ContrastInk(ACC);
        SURF = DEF_SURF;
        BDR = DEF_BDR;
        TXT = DEF_TXT;
        lookPresetIdx = 0;
        dimAlpha = DEF_DIM;
        bgFitMode = 0;
        fontBold = false;
        if (trDim != null) trDim.Value = Math.Max(0, Math.Min(215, dimAlpha));
        uiFont = MakeSafeFont("${winFont}", ${winFontPt}f, false);
        ApplyFontRecursive(this, uiFont);
        if (lTitle != null) lTitle.Font = new Font(uiFont.FontFamily, 12.5f, FontStyle.Bold);
        ApplyLookTheme();
        SaveCfg();
    }

    void SetPin(bool pin) {
        TopMost = pin;
        Win.SetWindowPos(Handle, pin ? Win.HWND_TOPMOST : Win.HWND_NOTOPMOST, 0, 0, 0, 0, Win.SWP_NOMOVE | Win.SWP_NOSIZE | Win.SWP_NOACTIVATE);
        if (bPin != null) {
            bPin.Text = pin ? "Pinned" : "Pin";
            bPin.BackColor = pin ? ACC : Color.FromArgb(36, 30, 32);
            bPin.ForeColor = pin ? ACC_INK : TXT;
            if (pinTip != null) {
                pinTip.SetToolTip(
                    bPin,
                    pin
                        ? "Pinned: stays overlaid above other apps. Click to allow tabbing out."
                        : "Unpinned: tabs behind other apps normally. Click to keep overlaid."
                );
            }
        }
        SaveCfg();
    }

    Label Lbl(string t, int x, int y, int w) {
        return new Label { Text = t, Location = new Point(x, y), Size = new Size(w, 16), ForeColor = Color.FromArgb(182, 176, 178), BackColor = Color.Transparent };
    }
    TextBox Box(string v, int x, int y, int w) {
        return new TextBox { Text = v, Location = new Point(x, y), Size = new Size(w, 24), BackColor = Color.FromArgb(28, 23, 25), ForeColor = TXT, BorderStyle = BorderStyle.FixedSingle };
    }
    Button Btn(string t, int x, int y, int w, int h, bool acc) {
        Button b = new Button { Text = t, Location = new Point(x, y), Size = new Size(w, h), FlatStyle = FlatStyle.Flat, Cursor = Cursors.Hand };
        b.FlatAppearance.BorderSize = 1;
        b.FlatAppearance.BorderColor = acc ? ACC : BDR;
        b.BackColor = acc ? ACC : Color.FromArgb(30, 25, 27);
        b.ForeColor = acc ? ACC_INK : TXT;
        return b;
    }

    void Build() {
        card = new Panel { Location = new Point(10, 10), Size = new Size(${cardW}, 456), Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right, BackColor = Color.FromArgb(215, SURF.R, SURF.G, SURF.B) };
        Controls.Add(card);

        lTitle = new Label { Text = "${winTitle}", Font = new Font(uiFont.FontFamily, 12.5f, FontStyle.Bold), ForeColor = TXT, BackColor = Color.Transparent, Location = new Point(12, 10), Size = new Size(${cardW - 242}, 24), Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right };
        card.Controls.Add(lTitle);

        cProf = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList, Location = new Point(${cardW - 226}, 11), Size = new Size(94, 22), BackColor = Color.FromArgb(30, 25, 26), ForeColor = TXT, Anchor = AnchorStyles.Top | AnchorStyles.Right };
        cProf.SelectedIndexChanged += delegate {
            if (switchingProf || cProf.SelectedItem == null) return;
            string next = cProf.SelectedItem.ToString();
            if (next == curProf) return;
            SaveCfg();
            curProf = next;
            bool pFlag = TopMost;
            cfgReady = false;
            LoadCfg(curProf, ref pFlag);
            cfgReady = true;
            SetPin(pFlag);
        };
        card.Controls.Add(cProf);

        bProfAdd = Btn("+", ${cardW - 129}, 10, 22, 23, false);
        bProfAdd.Anchor = AnchorStyles.Top | AnchorStyles.Right;
        bProfAdd.Click += delegate {
            string rawNm = PromptProfileName();
            if (string.IsNullOrEmpty(rawNm)) return;
            string nm = UniqueProfName(rawNm);
            SaveCfg();
            curProf = nm;
            cfgReady = true;
            SaveCfg();
            switchingProf = true;
            if (!cProf.Items.Contains(curProf)) cProf.Items.Add(curProf);
            cProf.SelectedItem = curProf;
            switchingProf = false;
        };
        card.Controls.Add(bProfAdd);

        mProf = new ContextMenuStrip();
        mProf.BackColor = SURF;
        mProf.ForeColor = TXT;
        ToolStripMenuItem miShare = new ToolStripMenuItem("Copy share code (EX1:)");
        miShare.Click += delegate { CopyShareCode(); };
        ToolStripMenuItem miImport = new ToolStripMenuItem("Import share code...");
        miImport.Click += delegate { ImportShareCodeFromDialog(); };
        ToolStripMenuItem miDel = new ToolStripMenuItem("Delete profile");
        miDel.Click += delegate {
            try {
                string fp = CfgPath(curProf);
                if (File.Exists(fp)) File.Delete(fp);
            } catch { }
            if (cProf.Items.Count <= 1) {
                curProf = "Default";
                SaveCfg();
            } else {
                LoadProfileList();
                bool pFlag = TopMost;
                cfgReady = false;
                LoadCfg(curProf, ref pFlag);
                cfgReady = true;
                SetPin(pFlag);
            }
        };
        ToolStripMenuItem miSetup = new ToolStripMenuItem("Setup / Uninstall...");
        miSetup.Click += delegate {
            try {
                Process.Start(new ProcessStartInfo(Application.ExecutablePath, "--setup") { UseShellExecute = true });
            } catch {
                ShowNotice("Could not open setup");
            }
        };
        mProf.Items.AddRange(new ToolStripItem[] { miShare, miImport, new ToolStripSeparator(), miSetup, miDel });

        bProfMenu = Btn("...", ${cardW - 104}, 10, 24, 23, false);
        bProfMenu.Anchor = AnchorStyles.Top | AnchorStyles.Right;
        bProfMenu.Click += delegate { mProf.Show(bProfMenu, new Point(0, bProfMenu.Height)); };
        card.Controls.Add(bProfMenu);

        pinTip = new ToolTip();
        bPin = Btn("Pin", ${cardW - 76}, 9, 64, 24, true);
        bPin.Anchor = AnchorStyles.Top | AnchorStyles.Right;
        bPin.Click += delegate { SetPin(!TopMost); };
        card.Controls.Add(bPin);

        tabs = new TabControl { Location = new Point(10, 40), Size = new Size(${innerW}, 294), Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right };
        pClk = new TabPage("${lblClk}") { BackColor = SURF, Tag = "clicker" };
        pKey = new TabPage("${lblKey}") { BackColor = SURF, Tag = "keys" };
        pLook = new TabPage("${lblLook}") { BackColor = SURF, Tag = "look" };
${addTabsCs}
        tabs.SelectedIndex = ${defaultTabIdx};
        card.Controls.Add(tabs);

        pAhk = new Panel { Location = new Point(10, 40), Size = new Size(${innerW}, 406), Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right, BackColor = SURF, Visible = false };
        card.Controls.Add(pAhk);
        pAhk.BringToFront();

        // --- OP Auto Clicker Tab ---
        pClk.Controls.Add(Lbl("Hours", 10, 10, 72)); pClk.Controls.Add(Lbl("Mins", 88, 10, 72));
        pClk.Controls.Add(Lbl("Secs", 166, 10, 72)); pClk.Controls.Add(Lbl("ms (0=max)", 244, 10, 74));
        tHr = Box("${c.hours}", 10, 28, 72); tMn = Box("${c.mins}", 88, 28, 72);
        tSc = Box("${c.secs}", 166, 28, 72); tMs = Box("${c.ms}", 244, 28, 74);
        pClk.Controls.AddRange(new Control[] { tHr, tMn, tSc, tMs });

        pClk.Controls.Add(Lbl("Mouse button", 10, 60, 100));
        cBtn = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList, Location = new Point(10, 78), Size = new Size(148, 22), BackColor = Color.FromArgb(30, 25, 26), ForeColor = Color.White };
        cBtn.Items.AddRange(new object[] { "Left", "Right", "Middle", "X1", "X2" });
        cBtn.SelectedIndex = ${btnToIndex(c.mouseButton)};
        pClk.Controls.Add(cBtn);

        pClk.Controls.Add(Lbl("Click type", 170, 60, 100));
        cType = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList, Location = new Point(170, 78), Size = new Size(148, 22), BackColor = Color.FromArgb(30, 25, 26), ForeColor = Color.White };
        cType.Items.AddRange(new object[] { "Single", "Double", "Triple" });
        cType.SelectedIndex = ${c.clickType - 1};
        pClk.Controls.Add(cType);

        rInf = new RadioButton { Text = "Repeat until stopped", Checked = ${c.repeatMode === 'infinite' ? 'true' : 'false'}, ForeColor = Color.White, BackColor = Color.Transparent, Location = new Point(10, 114), Size = new Size(154, 20) };
        rCnt = new RadioButton { Text = "Repeat", Checked = ${c.repeatMode === 'count' ? 'true' : 'false'}, ForeColor = Color.White, BackColor = Color.Transparent, Location = new Point(170, 114), Size = new Size(68, 20) };
        tRep = Box("${c.repeatCount}", 242, 113, 76);
        pClk.Controls.AddRange(new Control[] { rInf, rCnt, tRep });

        rCur = new RadioButton { Text = "Current cursor", Checked = ${c.cursorMode === 'current' ? 'true' : 'false'}, ForeColor = Color.White, BackColor = Color.Transparent, Location = new Point(10, 150), Size = new Size(118, 20) };
        rFix = new RadioButton { Text = "Pick fixed X/Y:", Checked = ${c.cursorMode === 'fixed' ? 'true' : 'false'}, ForeColor = Color.White, BackColor = Color.Transparent, Location = new Point(132, 150), Size = new Size(110, 20) };
        Button bPick = Btn("Pick", 252, 147, 66, 24, false);
        bPick.Click += delegate {
            Hide();
            using (PickerOverlay ov = new PickerOverlay()) {
                ov.ShowDialog();
                if (ov.Accepted) {
                    Point picked = ov.Picked;
                    tFx.Text = picked.X.ToString();
                    tFy.Text = picked.Y.ToString();
                    rFix.Checked = true;
                }
            }
            Show();
        };
        pClk.Controls.AddRange(new Control[] { rCur, rFix, bPick });

        pClk.Controls.Add(Lbl("X:", 10, 184, 20)); tFx = Box("${c.fixedX}", 30, 181, 86);
        pClk.Controls.Add(Lbl("Y:", 130, 184, 20)); tFy = Box("${c.fixedY}", 150, 181, 86);
        pClk.Controls.AddRange(new Control[] { tFx, tFy });

        pClk.Controls.Add(Lbl("Input API", 10, 214, 80));
        cApi = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList, Location = new Point(10, 232), Size = new Size(148, 22), BackColor = Color.FromArgb(30, 25, 26), ForeColor = Color.White };
        cApi.Items.AddRange(new object[] { "SendInput (fastest)", "Legacy API" });
        cApi.SelectedIndex = ${c.inputMethod === 'sendinput' ? 0 : 1};
        pClk.Controls.Add(cApi);

        pClk.Controls.Add(Lbl("Start delay (ms)", 170, 214, 120));
        tDel = Box("${c.startDelayMs}", 170, 232, 148);
        pClk.Controls.Add(tDel);

        // --- Keys Tab ---
        rKS = new RadioButton { Text = "Single key / VK", Checked = ${isText ? 'false' : 'true'}, ForeColor = Color.White, BackColor = Color.Transparent, Location = new Point(10, 10), Size = new Size(124, 20) };
        rKT = new RadioButton { Text = "Unicode text", Checked = ${isText ? 'true' : 'false'}, ForeColor = Color.White, BackColor = Color.Transparent, Location = new Point(144, 10), Size = new Size(110, 20) };
        pKey.Controls.AddRange(new Control[] { rKS, rKT });

        pKey.Controls.Add(Lbl("Target key (click to capture):", 10, 38, 206));
        bKey = Btn(keyName + " (0x" + keyVk.ToString("X2") + ")", 10, 56, 218, 26, false);
        bKey.Click += delegate { capSlot = 1; bKey.Text = "Press any key..."; Focus(); };
        pKey.Controls.Add(bKey);

        pKey.Controls.Add(Lbl("VK Hex", 236, 38, 82));
        tHex = Box("0x" + keyVk.ToString("X2"), 236, 58, 82);
        tHex.Leave += delegate { ParseHex(); };
        pKey.Controls.Add(tHex);

        pKey.Controls.Add(Lbl("Text sequence:", 10, 92, 160));
        tPay = Box("${esc(c.textPayload)}", 10, 110, 226);
        chkEnt = new CheckBox { Text = "+ Enter", Checked = ${c.pressEnterAfterText ? 'true' : 'false'}, ForeColor = Color.White, BackColor = Color.Transparent, Location = new Point(244, 111), Size = new Size(76, 20) };
        pKey.Controls.AddRange(new Control[] { tPay, chkEnt });

        pKey.Controls.Add(Lbl("Hold modifiers:", 10, 144, 100));
        chkC = MkChk("Ctrl", ${c.modifiers.ctrl ? 'true' : 'false'}, 10, 164);
        chkS = MkChk("Shift", ${c.modifiers.shift ? 'true' : 'false'}, 84, 164);
        chkA = MkChk("Alt", ${c.modifiers.alt ? 'true' : 'false'}, 158, 164);
        chkW = MkChk("Win", ${c.modifiers.win ? 'true' : 'false'}, 232, 164);
        pKey.Controls.AddRange(new Control[] { chkC, chkS, chkA, chkW });

        pKey.Controls.Add(Lbl("Key hold time (ms)", 10, 202, 140));
        tHold = Box("${c.holdMs}", 10, 220, 140);
        pKey.Controls.Add(tHold);
        pKey.Controls.Add(Lbl("Interval uses Clicker H/M/S/ms", 160, 223, 162));

        // --- Look Tab (17-Look Switcher + Surprise + Easy Picture/Text/Color Controls) ---
        Button bLookPrev = Btn("<", 10, 12, 32, 30, false);
        bLookPrev.Click += delegate { ApplyLookPreset(lookPresetIdx - 1); };
        lLookPreset = new Label {
            Text = LOOK_NAMES[0] + " (1/" + LOOK_NAMES.Length + ")",
            Location = new Point(44, 12), Size = new Size(162, 30),
            TextAlign = ContentAlignment.MiddleCenter, ForeColor = TXT, BackColor = Color.Transparent,
            Font = new Font(uiFont.FontFamily, 9.0f, FontStyle.Bold)
        };
        Button bLookNext = Btn(">", 208, 12, 32, 30, false);
        bLookNext.Click += delegate { ApplyLookPreset(lookPresetIdx + 1); };
        Button bLookRand = Btn("Surprise", 244, 12, 74, 30, true);
        bLookRand.Click += delegate {
            int next = lookRng.Next(LOOK_NAMES.Length);
            if (next == lookPresetIdx && LOOK_NAMES.Length > 1) next = (next + 1) % LOOK_NAMES.Length;
            ApplyLookPreset(next);
        };
        pLook.Controls.AddRange(new Control[] { bLookPrev, lLookPreset, bLookNext, bLookRand });

        Button bImg = Btn("Upload Picture...", 10, 52, 150, 30, false);
        bImg.Click += delegate {
            using (OpenFileDialog d = new OpenFileDialog { Filter = "Images|*.png;*.jpg;*.jpeg;*.bmp;*.gif" }) {
                if (d.ShowDialog() == DialogResult.OK) {
                    try {
                        Image old = bgImg;
                        bgImg = Image.FromFile(d.FileName);
                        bgImgPath = d.FileName;
                        useColor = false;
                        if (old != null) old.Dispose();
                        Invalidate();
                        SaveCfg();
                    } catch { MessageBox.Show("That file did not open. Try a PNG or JPG picture."); }
                }
            }
        };
        Button bCol = Btn("Pick Color...", 168, 52, 150, 30, false);
        bCol.Click += delegate {
            using (ColorDialog d = new ColorDialog { Color = bgCol }) {
                if (d.ShowDialog() == DialogResult.OK) { bgCol = d.Color; useColor = true; BackColor = bgCol; Invalidate(); SaveCfg(); }
            }
        };
        pLook.Controls.AddRange(new Control[] { bImg, bCol });

        Button bRst = Btn("Remove Picture", 10, 90, 150, 30, false);
        bRst.Click += delegate {
            Image old = bgImg; bgImg = null; bgImgPath = ""; useColor = true;
            if (old != null) old.Dispose(); Invalidate(); SaveCfg();
        };
        Button bFnt = Btn("Change Font...", 168, 90, 150, 30, false);
        bFnt.Click += delegate {
            using (FontDialog d = new FontDialog { Font = uiFont }) {
                if (d.ShowDialog() == DialogResult.OK) {
                    uiFont = d.Font;
                    fontBold = uiFont.Bold;
                    ApplyFontRecursive(this, uiFont);
                    lTitle.Font = new Font(uiFont.FontFamily, 12.5f, FontStyle.Bold);
                    SaveCfg();
                }
            }
        };
        pLook.Controls.AddRange(new Control[] { bRst, bFnt });

        pLook.Controls.Add(Lbl("Fade background (helps reading)", 10, 130, 260));
        trDim = new TrackBar { Minimum = 0, Maximum = 215, Value = Math.Max(0, Math.Min(215, dimAlpha)), TickStyle = TickStyle.None, Location = new Point(10, 150), Size = new Size(308, 28), BackColor = SURF };
        trDim.ValueChanged += delegate { dimAlpha = trDim.Value; Invalidate(); SaveCfg(); };
        pLook.Controls.Add(trDim);

        Button bCust = Btn("More Customize Options...", 10, 192, 308, 32, false);
        bCust.Click += delegate { OpenCustomizeDialog(); };
        pLook.Controls.Add(bCust);

        // --- Embedded AHK Macro Window Host (Real Win32 SetParent docking for GUI macros) ---
        bAhkBack = Btn("Back", 8, 8, 52, 26, false);
        bAhkBack.Click += delegate { SetAhkMode(false); };
        bAhkOpen = Btn("Open .ahk", 64, 8, 78, 26, false);
        bAhkOpen.Click += delegate {
            using (OpenFileDialog d = new OpenFileDialog { Filter = "AutoHotkey|*.ahk;*.txt|All|*.*" }) {
                if (d.ShowDialog() == DialogResult.OK) {
                    try {
                        ahkScriptTitle = Path.GetFileNameWithoutExtension(d.FileName);
                        tAhk.Text = File.ReadAllText(d.FileName);
                        lAhk.Text = Path.GetFileName(d.FileName);
                        ahkDetailsOpen = false;
                        pAhkDetails.Visible = false;
                        bAhkDet.Text = "Details";
                        SetAhkMode(true);
                    } catch { lAhk.Text = "Could not read file."; }
                }
            }
        };
        bAhkDock = Btn("Undock", 146, 8, 62, 26, false);
        bAhkDock.Visible = false;
        bAhkDock.Click += delegate {
            if (ahkDocked) { ahkDocked = false; UndockAhkWindow(true); }
            else { ahkDocked = true; DockAhkWindow(); }
        };
        bAhkSize = Btn("Expand", 146, 8, 62, 26, false);
        bAhkSize.Click += delegate {
            ahkFrameMode = ahkExpanded ? 1 : 2;
            ApplyAhkLayout(true);
        };
        bAhkInst = Btn("Install", 212, 8, 54, 26, true);
        bAhkInst.Visible = false;
        bAhkInst.Click += delegate {
            try {
                ProcessStartInfo psi = new ProcessStartInfo("winget", "install --id AutoHotkey.AutoHotkey -e");
                psi.UseShellExecute = true;
                Process.Start(psi);
                lAhk.Text = "Installing AHK v2 via winget...";
            } catch {
                lAhk.Text = "winget unavailable. Use Details > AHK.exe.";
            }
        };
        bAhkDet = Btn("Details", 270, 8, 56, 26, false);
        bAhkDet.Click += delegate {
            ahkDetailsOpen = !ahkDetailsOpen;
            bAhkDet.Text = ahkDetailsOpen ? "Hide" : "Details";
            ApplyAhkLayout(true);
        };
        pAhk.Controls.AddRange(new Control[] { bAhkBack, bAhkOpen, bAhkDock, bAhkSize, bAhkInst, bAhkDet });

        // Primary action button row extracted verbatim from the script
        pAhkActs = new FlowLayoutPanel {
            Location = new Point(8, 42), Size = new Size(318, 38),
            AutoScroll = true, BackColor = Color.Transparent,
            WrapContents = true, Padding = new Padding(0)
        };
        pAhk.Controls.Add(pAhkActs);

        lAhk = Lbl("Ready", 10, 84, 316);
        pAhk.Controls.Add(lAhk);

        lAhkHksTitle = Lbl("Hotkeys", 10, 106, 80);
        pAhk.Controls.Add(lAhkHksTitle);

        pAhkHks = new FlowLayoutPanel {
            Location = new Point(8, 124), Size = new Size(318, 44),
            AutoScroll = true, BackColor = Color.Transparent,
            WrapContents = true, Padding = new Padding(0)
        };
        pAhk.Controls.Add(pAhkHks);

        // Mock Monitor bezel wrapping the real local Win32 child-window host (pAhkHost)
        pAhkMonitor = new MonitorBezelPanel {
            Location = new Point(8, 96), Size = new Size(724, 384), Visible = false
        };
        pAhkHost = new DockHostPanel {
            Location = new Point(12, 18), Size = new Size(700, 316)
        };
        lAhkHostEmpty = new Label {
            Text = "Press Start or Run above.\\nYour macro window docks locally inside this monitor screen so it never floats over ExpieTask.",
            Location = new Point(24, 24), Size = new Size(652, 268),
            TextAlign = ContentAlignment.MiddleCenter, ForeColor = Color.FromArgb(182, 186, 196), BackColor = Color.Transparent
        };
        pAhkHost.Controls.Add(lAhkHostEmpty);
        pAhkHost.Resize += delegate {
            if (ahkDocked && ahkEmbedHwnd != IntPtr.Zero && Win.IsWindow(ahkEmbedHwnd)) {
                Win.MoveWindow(ahkEmbedHwnd, 0, 0, Math.Max(1, pAhkHost.ClientSize.Width), Math.Max(1, pAhkHost.ClientSize.Height), true);
            }
            if (lAhkHostEmpty != null) {
                lAhkHostEmpty.SetBounds(20, 20, Math.Max(120, pAhkHost.ClientSize.Width - 40), Math.Max(60, pAhkHost.ClientSize.Height - 40));
            }
        };
        pAhkMonitor.Controls.Add(pAhkHost);
        pAhkMonitor.Resize += delegate {
            int sw = Math.Max(120, pAhkMonitor.Width - 24);
            int sh = Math.Max(100, pAhkMonitor.Height - 66);
            pAhkHost.SetBounds(12, 18, sw, sh);
        };
        pAhk.Controls.Add(pAhkMonitor);

        // Collapsible Details container: filtered editable settings + raw script editor + AHK.exe path
        pAhkDetails = new Panel {
            Location = new Point(8, 178), Size = new Size(318, 222),
            BackColor = Color.FromArgb(18, 15, 16), Visible = false
        };
        pAhk.Controls.Add(pAhkDetails);

        pAhkDyn = new FlowLayoutPanel {
            Location = new Point(4, 4), Size = new Size(310, 62),
            AutoScroll = true, BackColor = Color.Transparent,
            WrapContents = true, Padding = new Padding(2)
        };
        pAhkDetails.Controls.Add(pAhkDyn);

        tAhk = new TextBox {
            Text = "${esc(c.ahkScript)}".Replace("\\n", Environment.NewLine),
            Multiline = true, ScrollBars = ScrollBars.Vertical, AcceptsReturn = true, AcceptsTab = true,
            Location = new Point(4, 70), Size = new Size(310, 114),
            BackColor = Color.FromArgb(24, 20, 21), ForeColor = Color.White,
            Font = new Font("Consolas", 8.0f), BorderStyle = BorderStyle.FixedSingle
        };
        tAhk.TextChanged += delegate { if (!updatingAhk) RebuildAhkUi(); };
        pAhkDetails.Controls.Add(tAhk);

        tAhkExe = Box("${esc(c.ahkExePath)}", 4, 190, 232);
        bAhkExe = Btn("AHK.exe", 240, 190, 74, 24, false);
        bAhkExe.Click += delegate {
            using (OpenFileDialog d = new OpenFileDialog { Filter = "AutoHotkey exe|*.exe" }) {
                if (d.ShowDialog() == DialogResult.OK) tAhkExe.Text = d.FileName;
            }
        };
        pAhkDetails.Controls.AddRange(new Control[] { tAhkExe, bAhkExe });
        RebuildAhkUi();

        // --- Shared Trigger & Action Footer ---
        lTrig = Lbl("Trigger", 12, 340, 80);
        card.Controls.Add(lTrig);
        cTrig = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList, Location = new Point(12, 357), Size = new Size(92, 22), BackColor = Color.FromArgb(30, 25, 26), ForeColor = Color.White };
        cTrig.Items.AddRange(new object[] { "Toggle", "Hold" });
        cTrig.SelectedIndex = ${c.triggerMode === 'hold' ? 1 : 0};
        isHold = cTrig.SelectedIndex == 1;
        cTrig.SelectedIndexChanged += delegate { isHold = cTrig.SelectedIndex == 1; };
        card.Controls.Add(cTrig);

        lHot = Lbl("Start / Stop", 112, 340, 110);
        card.Controls.Add(lHot);
        bHot = Btn(((Keys)hotVk).ToString(), 112, 356, 110, 24, false);
        bHot.Click += delegate { capSlot = 2; bHot.Text = "Key..."; Focus(); };
        card.Controls.Add(bHot);

        lKill = Lbl("Kill switch", 230, 340, 110);
        card.Controls.Add(lKill);
        bKill = Btn(((Keys)killVk).ToString(), 230, 356, 114, 24, false);
        bKill.Click += delegate { capSlot = 3; bKill.Text = "Key..."; Focus(); };
        card.Controls.Add(bKill);

        bGo = Btn("Start (" + ((Keys)hotVk).ToString() + ")", 12, 390, ${cardW - 64}, 34, true);
        bGo.Font = new Font(uiFont.FontFamily, 9.5f, FontStyle.Bold);
        bGo.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
        bGo.Click += delegate { if (running) StopActive(); else StartLoop(); };
        card.Controls.Add(bGo);

        bAhkTog = Btn("AHK", ${cardW - 46}, 390, 34, 34, false);
        bAhkTog.Font = new Font("Consolas", 7.2f, FontStyle.Bold);
        bAhkTog.Anchor = AnchorStyles.Top | AnchorStyles.Right;
        bAhkTog.Click += delegate { SetAhkMode(!pAhk.Visible); };
        card.Controls.Add(bAhkTog);
        tabs.SelectedIndexChanged += delegate {
            string curTag = tabs.SelectedTab != null ? (tabs.SelectedTab.Tag as string) : "";
            bool showBtn = !pAhk.Visible && curTag != "look";
            bAhkTog.Visible = showBtn;
            bGo.Width = showBtn ? ${cardW - 64} : ${cardW - 24};
        };

        lStat = Lbl("Ready", 12, 430, 140);
        lStat.ForeColor = ACC;
        card.Controls.Add(lStat);

        lRate = Lbl("0 · 0.0/s", ${cardW - 196}, 430, 184);
        lRate.TextAlign = ContentAlignment.MiddleRight;
        lRate.Font = new Font("Consolas", 8.5f);
        lRate.Anchor = AnchorStyles.Top | AnchorStyles.Right;
        card.Controls.Add(lRate);
    }

    IntPtr FindProcessTopWindow(int pid) {
        IntPtr found = IntPtr.Zero;
        Win.EnumWindows(delegate(IntPtr h, IntPtr l) {
            if (!Win.IsWindowVisible(h)) return true;
            uint wPid;
            Win.GetWindowThreadProcessId(h, out wPid);
            if ((int)wPid != pid) return true;
            if (h == Handle) return true;
            Win.RECT r;
            if (!Win.GetWindowRect(h, out r)) return true;
            int w = r.Right - r.Left;
            int ht = r.Bottom - r.Top;
            if (w >= 100 && ht >= 60) {
                found = h;
                return false;
            }
            return true;
        }, IntPtr.Zero);
        return found;
    }

    void DockAhkWindow() {
        if (ahkEmbedHwnd == IntPtr.Zero || !Win.IsWindow(ahkEmbedHwnd)) return;
        Rectangle area = Screen.FromControl(this).WorkingArea;
        int wantW = Math.Max(520, Math.Min(area.Width - 60, ahkEmbedW + 24));
        int wantH = Math.Max(340, Math.Min(area.Height - 210, ahkEmbedH + 66));
        ahkExpanded = true;
        ahkDocked = true;
        ClientSize = new Size(wantW + 36, wantH + 178);
        ApplyAhkLayout(true);

        // Strip WS_POPUP, caption, resize borders, AND WS_EX_TOPMOST so the macro stays locked strictly inside the monitor
        int st = Win.GetWindowLong(ahkEmbedHwnd, Win.GWL_STYLE);
        st = (st & ~(Win.WS_POPUP | Win.WS_CAPTION | Win.WS_THICKFRAME | Win.WS_BORDER | Win.WS_MINIMIZEBOX | Win.WS_MAXIMIZEBOX | Win.WS_SYSMENU)) | Win.WS_CHILD | Win.WS_CLIPSIBLINGS | Win.WS_VISIBLE;
        Win.SetWindowLong(ahkEmbedHwnd, Win.GWL_STYLE, st);

        int ex = Win.GetWindowLong(ahkEmbedHwnd, Win.GWL_EXSTYLE);
        ex = ex & ~(Win.WS_EX_TOPMOST | Win.WS_EX_TOOLWINDOW | Win.WS_EX_APPWINDOW);
        Win.SetWindowLong(ahkEmbedHwnd, Win.GWL_EXSTYLE, ex);

        Win.SetParent(ahkEmbedHwnd, pAhkHost.Handle);
        Win.SetWindowPos(ahkEmbedHwnd, IntPtr.Zero, 0, 0, Math.Max(1, pAhkHost.ClientSize.Width), Math.Max(1, pAhkHost.ClientSize.Height), Win.SWP_NOZORDER | Win.SWP_FRAMECHANGED | Win.SWP_SHOWWINDOW);
        Win.MoveWindow(ahkEmbedHwnd, 0, 0, Math.Max(1, pAhkHost.ClientSize.Width), Math.Max(1, pAhkHost.ClientSize.Height), true);
        Win.ShowWindow(ahkEmbedHwnd, Win.SW_SHOW);
        if (pAhkMonitor != null) { pAhkMonitor.PowerOn = true; pAhkMonitor.Invalidate(); }
        if (lAhkHostEmpty != null) lAhkHostEmpty.Visible = false;
        if (bAhkDock != null) { bAhkDock.Text = "Pop Out"; bAhkDock.Visible = true; }
        if (bAhkSize != null) bAhkSize.Visible = false;
        if (lAhk != null) lAhk.Text = ahkScriptTitle + " locked inside monitor";
    }

    void UndockAhkWindow(bool resizeCompact) {
        if (ahkEmbedHwnd != IntPtr.Zero && Win.IsWindow(ahkEmbedHwnd)) {
            Win.SetParent(ahkEmbedHwnd, IntPtr.Zero);
            if (ahkOrigStyle != 0) Win.SetWindowLong(ahkEmbedHwnd, Win.GWL_STYLE, ahkOrigStyle);
            if (ahkOrigExStyle != 0) Win.SetWindowLong(ahkEmbedHwnd, Win.GWL_EXSTYLE, ahkOrigExStyle);
            Rectangle area = Screen.FromControl(this).WorkingArea;
            int ux = area.Left + Math.Max(20, (area.Width - ahkEmbedW) / 2);
            int uy = area.Top + Math.Max(20, (area.Height - ahkEmbedH) / 2);
            Win.SetWindowPos(ahkEmbedHwnd, IntPtr.Zero, ux, uy, Math.Max(200, ahkEmbedW), Math.Max(120, ahkEmbedH), Win.SWP_NOZORDER | Win.SWP_FRAMECHANGED | Win.SWP_SHOWWINDOW);
            Win.ShowWindow(ahkEmbedHwnd, Win.SW_SHOW);
        }
        if (pAhkMonitor != null) { pAhkMonitor.PowerOn = false; pAhkMonitor.Invalidate(); }
        if (bAhkDock != null) bAhkDock.Text = "Dock In";
        if (lAhkHostEmpty != null) {
            lAhkHostEmpty.Text = "Window is popped out. Click Dock In above to pull it back inside this monitor.";
            lAhkHostEmpty.Visible = true;
        }
        if (resizeCompact) {
            ahkExpanded = false;
            ApplyAhkLayout(true);
        }
    }

    bool HasRichAhkGui(string code) {
        if (string.IsNullOrEmpty(code)) return false;
        string codeOnly = Regex.Replace(code, ";.*$", "", RegexOptions.Multiline);
        Match mV2 = Regex.Match(codeOnly, "Gui\\\\s*\\\\([^,)]*,\\\\s*\\"([^\\"]+)\\"", RegexOptions.IgnoreCase);
        Match mV1 = Regex.Match(codeOnly, "Gui\\\\s*,\\\\s*Show\\\\s*,[^,\\\\r\\\\n]*,\\\\s*([^\\\\r\\\\n]+)", RegexOptions.IgnoreCase);
        if (mV2.Success && !string.IsNullOrEmpty(mV2.Groups[1].Value.Trim())) ahkScriptTitle = mV2.Groups[1].Value.Trim();
        else if (mV1.Success && !string.IsNullOrEmpty(mV1.Groups[1].Value.Trim())) ahkScriptTitle = mV1.Groups[1].Value.Trim();
        bool hasGuiObj = Regex.IsMatch(codeOnly, "\\\\bGui\\\\s*\\\\(", RegexOptions.IgnoreCase);
        int nonBtn = Regex.Matches(codeOnly, "(?:\\\\.Add(?:Edit|CheckBox|Radio|DropDownList|DDL|ComboBox|ListBox|Slider|UpDown|Text|Tab|ListView)\\\\b|Gui\\\\s*,\\\\s*Add\\\\s*,\\\\s*(?:Edit|CheckBox|Radio|DropDownList|DDL|ComboBox|ListBox|Slider|UpDown|Text|Tab|ListView)\\\\b)", RegexOptions.IgnoreCase).Count;
        int btnCnt = Regex.Matches(codeOnly, "(?:\\\\.AddButton\\\\b|\\\\.Add\\\\s*\\\\(\\\\s*\\"Button\\"|Gui\\\\s*,\\\\s*Add\\\\s*,\\\\s*Button\\\\b)", RegexOptions.IgnoreCase).Count;
        return hasGuiObj || nonBtn >= 2 || btnCnt >= 3;
    }

    void ApplyAhkLayout(bool on) {
        if (!on) {
            ahkExpanded = false;
            ClientSize = new Size(${winW}, 476);
            if (pAhkMonitor != null) pAhkMonitor.Visible = false;
            return;
        }
        bool hasEmbedded = ahkEmbedHwnd != IntPtr.Zero && Win.IsWindow(ahkEmbedHwnd);
        bool rich = HasRichAhkGui(tAhk != null ? tAhk.Text : "");
        if (!hasEmbedded) {
            ahkExpanded = ahkFrameMode == 2 || (ahkFrameMode == 0 && rich);
        } else {
            ahkExpanded = ahkDocked;
        }

        if (bAhkDock != null) bAhkDock.Visible = hasEmbedded;
        if (bAhkSize != null) {
            bAhkSize.Visible = !hasEmbedded;
            bAhkSize.Text = ahkExpanded ? "Compact" : "Expand";
        }

        if (ahkExpanded) {
            if (!hasEmbedded && ClientSize.Width < 740) ClientSize = new Size(780, 560);
            int pw = Math.Max(318, pAhk.Width);
            int ph = Math.Max(420, pAhk.Height);
            bAhkBack.SetBounds(8, 8, 54, 26);
            bAhkOpen.SetBounds(66, 8, 82, 26);
            if (hasEmbedded) bAhkDock.SetBounds(152, 8, 72, 26);
            else bAhkSize.SetBounds(152, 8, 72, 26);
            bAhkInst.SetBounds(pw - 134, 8, 62, 26);
            bAhkDet.SetBounds(pw - 68, 8, 60, 26);

            pAhkActs.SetBounds(8, 40, pw - 16, 36);
            lAhk.SetBounds(10, 78, pw - 20, 16);
            lAhkHksTitle.Visible = false;
            pAhkHks.Visible = false;

            int hostTop = 98;
            int hostH = Math.Max(210, ph - hostTop - (ahkDetailsOpen ? 168 : 8));
            if (pAhkMonitor != null) {
                pAhkMonitor.SetBounds(8, hostTop, pw - 16, hostH);
                pAhkMonitor.Visible = true;
            }
            if (hasEmbedded && ahkDocked) {
                Win.MoveWindow(ahkEmbedHwnd, 0, 0, Math.Max(1, pAhkHost.ClientSize.Width), Math.Max(1, pAhkHost.ClientSize.Height), true);
            }
            if (lAhkHostEmpty != null) {
                lAhkHostEmpty.SetBounds(20, 20, Math.Max(120, pAhkHost.ClientSize.Width - 40), Math.Max(60, pAhkHost.ClientSize.Height - 40));
            }
            if (ahkDetailsOpen) {
                int dw = pw - 16;
                pAhkDetails.SetBounds(8, hostTop + hostH + 6, dw, 156);
                pAhkDyn.SetBounds(4, 4, dw - 8, 40);
                tAhk.SetBounds(4, 48, dw - 8, 74);
                tAhkExe.SetBounds(4, 126, dw - 84, 24);
                bAhkExe.SetBounds(dw - 76, 126, 72, 24);
                pAhkDetails.Visible = true;
            } else {
                pAhkDetails.Visible = false;
            }
        } else {
            ClientSize = new Size(${winW}, 476);
            int pw = Math.Max(318, pAhk.Width);
            bAhkBack.SetBounds(8, 8, 52, 26);
            bAhkOpen.SetBounds(64, 8, 78, 26);
            if (hasEmbedded) bAhkDock.SetBounds(146, 8, 66, 26);
            else bAhkSize.SetBounds(146, 8, 66, 26);
            bAhkInst.SetBounds(pw - 118, 8, 54, 26);
            bAhkDet.SetBounds(pw - 60, 8, 54, 26);

            if (pAhkMonitor != null) pAhkMonitor.Visible = false;
            pAhkActs.SetBounds(8, 42, pw - 16, 40);
            lAhk.SetBounds(10, 86, pw - 20, 16);
            lAhkHksTitle.Visible = ahkHotkeyCount > 0;
            pAhkHks.Visible = ahkHotkeyCount > 0;
            pAhkHks.SetBounds(8, 124, pw - 16, 46);
            if (ahkDetailsOpen) {
                int dw = pw - 16;
                pAhkDetails.SetBounds(8, 178, dw, 222);
                pAhkDyn.SetBounds(4, 4, dw - 8, 62);
                tAhk.SetBounds(4, 70, dw - 8, 114);
                tAhkExe.SetBounds(4, 190, dw - 84, 24);
                bAhkExe.SetBounds(dw - 76, 190, 72, 24);
                pAhkDetails.Visible = true;
            } else {
                pAhkDetails.Visible = false;
            }
        }
    }

    void SetAhkMode(bool on) {
        if (on) StopActive();
        pAhk.Visible = on;
        if (on) pAhk.BringToFront();
        tabs.Visible = !on;
        cProf.Visible = !on;
        bProfAdd.Visible = !on;
        bProfMenu.Visible = !on;
        lTrig.Visible = !on;
        cTrig.Visible = !on;
        lHot.Visible = !on;
        bHot.Visible = !on;
        lKill.Visible = !on;
        bKill.Visible = !on;
        bGo.Visible = !on;
        string curTag = tabs.SelectedTab != null ? (tabs.SelectedTab.Tag as string) : "";
        bAhkTog.Visible = !on && curTag != "look";
        lStat.Visible = !on;
        lRate.Visible = !on;
        ApplyAhkLayout(on);
    }

    bool IsAhkAlive() {
        try { return ahkProc != null && !ahkProc.HasExited; } catch { return false; }
    }

    string FindAhkExe() {
        string custom = tAhkExe != null ? tAhkExe.Text.Trim() : "";
        if (!string.IsNullOrEmpty(custom) && File.Exists(custom)) return custom;
        string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
        string pf86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
        string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        string[] cands = new string[] {
            Path.Combine(pf, @"AutoHotkey\\v2\\AutoHotkey64.exe"),
            Path.Combine(pf, @"AutoHotkey\\v2\\AutoHotkey32.exe"),
            Path.Combine(pf, @"AutoHotkey\\AutoHotkeyU64.exe"),
            Path.Combine(pf, @"AutoHotkey\\AutoHotkey.exe"),
            Path.Combine(pf86, @"AutoHotkey\\AutoHotkey.exe"),
            Path.Combine(local, @"Programs\\AutoHotkey\\v2\\AutoHotkey64.exe"),
            Path.Combine(local, @"Programs\\AutoHotkey\\AutoHotkey.exe")
        };
        for (int i = 0; i < cands.Length; i++) if (File.Exists(cands[i])) return cands[i];
        return null;
    }

    void RunAhk() {
        string exe = FindAhkExe();
        if (exe == null) {
            lAhk.Text = "AutoHotkey v2 not found.";
            if (bAhkInst != null) bAhkInst.Visible = true;
            return;
        }
        if (bAhkInst != null) bAhkInst.Visible = false;
        try {
            string tmp = Path.Combine(Path.GetTempPath(), "ks_run.ahk");
            File.WriteAllText(tmp, tAhk.Text, System.Text.Encoding.UTF8);
            ProcessStartInfo psi = new ProcessStartInfo(exe, "/ErrorStdOut \\"" + tmp + "\\"");
            psi.UseShellExecute = false;
            ahkEmbedHwnd = IntPtr.Zero;
            ahkEmbedTries = 0;
            ahkDocked = true;
            ahkProc = Process.Start(psi);
            tAhkExe.Text = exe;
            lAhk.Text = "Launched PID " + ahkProc.Id + " — checking for GUI window...";
            if (lAhkHostEmpty != null) {
                lAhkHostEmpty.Text = "Launching macro — waiting for its window to dock here...";
                lAhkHostEmpty.Visible = true;
            }
        } catch (Exception ex) {
            lAhk.Text = "Error: " + ex.Message;
        }
    }

    static bool IsInternalAhkVar(string name, string rawVal) {
        if (string.IsNullOrEmpty(name)) return true;
        if (name.StartsWith("_")) return true;
        if (Regex.IsMatch(name, "(^qpc|version|^ver$|freq$|frequency|running|paused|active|fresh|needed|blit|holdat|lastat|nextat|startat|stopat|updatedat|hwnd|ptr$|handle|tick$|ticks$|timestamp|elapsed|epoch|^state$|status|phase|stage|index$|idx$|count$|counter|cursor|buffer|cache|token|session|thread|pid$|mutex|hook|addr|offset|stride|width|height|screen|rect|dpi|scale|debug|log$|logger|flag$)", RegexOptions.IgnoreCase))
            return true;
        if (Regex.IsMatch(name, "^[a-zA-Z0-9]*[a-z]At$")) return true;
        if (Regex.IsMatch(rawVal, "^-?\\\\d{7,}$") && !Regex.IsMatch(name, "(delay|interval|sleep|wait|ms)", RegexOptions.IgnoreCase))
            return true;
        return false;
    }

    void RebuildAhkUi() {
        if (pAhkActs == null || pAhkHks == null || pAhkDyn == null || tAhk == null) return;
        pAhkActs.SuspendLayout();
        pAhkHks.SuspendLayout();
        pAhkDyn.SuspendLayout();
        pAhkActs.Controls.Clear();
        pAhkHks.Controls.Clear();
        pAhkDyn.Controls.Clear();

        string code = tAhk.Text ?? "";
        string codeOnly = Regex.Replace(code, ";.*$", "", RegexOptions.Multiline);

        // Priority 1: Explicit Gui button labels from the script
        MatchCollection gBtns = Regex.Matches(codeOnly, "(?:\\\\.Add(?:Button)?\\\\s*\\\\([^)]*?\\"([^\\"]+)\\"\\\\s*\\\\)|Gui\\\\s*,\\\\s*Add\\\\s*,\\\\s*Button\\\\s*,[^,]*,\\\\s*([^\\\\r\\\\n]+))", RegexOptions.IgnoreCase);
        int btnAdded = 0;
        for (int i = 0; i < gBtns.Count && btnAdded < 6; i++) {
            string lineText = gBtns[i].Value;
            if (lineText.IndexOf("Button", StringComparison.OrdinalIgnoreCase) < 0) continue;
            string cap = !string.IsNullOrEmpty(gBtns[i].Groups[1].Value) ? gBtns[i].Groups[1].Value : gBtns[i].Groups[2].Value.Trim();
            if (string.IsNullOrEmpty(cap)) continue;
            string capL = cap.ToLowerInvariant();
            bool isStop = Regex.IsMatch(capL, "\\\\b(stop|end|halt|exit|quit|kill|disable)\\\\b");
            Button bg = Btn(cap, 0, 0, Math.Max(84, Math.Min(150, cap.Length * 8 + 30)), 32, !isStop);
            bg.Font = new Font(uiFont.FontFamily, 9.0f, FontStyle.Bold);
            bg.Margin = new Padding(0, 0, 6, 4);
            if (isStop) bg.Click += delegate { StopAhk(); };
            else bg.Click += delegate { RunAhk(); };
            pAhkActs.Controls.Add(bg);
            btnAdded++;
        }

        // Priority 2: Exact action words actually written in the script (max 1 per kind)
        if (btnAdded == 0) {
            string[] runWords = new string[] { "Start", "Play", "Begin", "Launch", "Enable", "Resume", "Toggle", "Go", "Run" };
            string[] stopWords = new string[] { "Stop", "Halt", "End", "Disable", "Quit", "Kill", "ExitApp", "Exit" };
            for (int i = 0; i < runWords.Length; i++) {
                if (Regex.IsMatch(codeOnly, "\\\\b" + runWords[i] + "\\\\b", RegexOptions.IgnoreCase)) {
                    Button bp = Btn(runWords[i], 0, 0, 96, 32, true);
                    bp.Font = new Font(uiFont.FontFamily, 9.0f, FontStyle.Bold);
                    bp.Margin = new Padding(0, 0, 6, 4);
                    bp.Click += delegate { RunAhk(); };
                    pAhkActs.Controls.Add(bp);
                    btnAdded++;
                    break;
                }
            }
            if (Regex.IsMatch(codeOnly, "\\\\bReload\\\\b", RegexOptions.IgnoreCase)) {
                Button br = Btn("Reload", 0, 0, 86, 32, false);
                br.Margin = new Padding(0, 0, 6, 4);
                br.Click += delegate { StopAhk(); RunAhk(); };
                pAhkActs.Controls.Add(br);
                btnAdded++;
            }
            for (int i = 0; i < stopWords.Length; i++) {
                if (Regex.IsMatch(codeOnly, "\\\\b" + stopWords[i] + "\\\\b", RegexOptions.IgnoreCase)) {
                    string lbl = stopWords[i] == "ExitApp" ? "Exit" : stopWords[i];
                    Button bs = Btn(lbl, 0, 0, 86, 32, false);
                    bs.Margin = new Padding(0, 0, 6, 4);
                    bs.Click += delegate { StopAhk(); };
                    pAhkActs.Controls.Add(bs);
                    btnAdded++;
                    break;
                }
            }
            if (btnAdded == 0) {
                Button bd = Btn("Run", 0, 0, 110, 32, true);
                bd.Font = new Font(uiFont.FontFamily, 9.0f, FontStyle.Bold);
                bd.Margin = new Padding(0, 0, 6, 4);
                bd.Click += delegate { RunAhk(); };
                pAhkActs.Controls.Add(bd);
            }
        }

        // Hotkeys section (compact view)
        MatchCollection hks = Regex.Matches(code, "^\\\\s*([#!^+*~<>$\\\\w]+)::", RegexOptions.Multiline);
        int hkAdded = 0;
        for (int i = 0; i < hks.Count && hkAdded < 8; i++) {
            string hkKey = hks[i].Groups[1].Value;
            if (string.Equals(hkKey, "return", StringComparison.OrdinalIgnoreCase)) continue;
            Button bh = Btn(hkKey, 0, 0, Math.Max(46, hkKey.Length * 8 + 18), 22, false);
            bh.Font = new Font("Consolas", 8.0f, FontStyle.Bold);
            bh.ForeColor = ACC;
            bh.Margin = new Padding(0, 0, 4, 4);
            string capHk = hkKey;
            bh.Click += delegate { lAhk.Text = "Hotkey: " + capHk; };
            pAhkHks.Controls.Add(bh);
            hkAdded++;
        }
        ahkHotkeyCount = hkAdded;
        if (lAhkHksTitle != null) lAhkHksTitle.Visible = !ahkExpanded && hkAdded > 0;
        pAhkHks.Visible = !ahkExpanded && hkAdded > 0;

        // Filtered editable settings placed strictly inside Details -> pAhkDyn
        int added = 0;
        MatchCollection boolVars = Regex.Matches(code, "^\\\\s*([a-zA-Z_][a-zA-Z0-9_]*)\\\\s*:=\\\\s*(true|false)\\\\s*$", RegexOptions.Multiline | RegexOptions.IgnoreCase);
        for (int i = 0; i < boolVars.Count && added < 3; i++) {
            string bName = boolVars[i].Groups[1].Value;
            if (IsInternalAhkVar(bName, boolVars[i].Groups[2].Value)) continue;
            bool bVal = string.Equals(boolVars[i].Groups[2].Value, "true", StringComparison.OrdinalIgnoreCase);
            CheckBox cb = new CheckBox { Text = bName, Checked = bVal, AutoSize = true, ForeColor = Color.FromArgb(228, 222, 220), BackColor = Color.Transparent, Margin = new Padding(4, 3, 6, 0) };
            string capB = bName;
            cb.CheckedChanged += delegate {
                updatingAhk = true;
                try { tAhk.Text = Regex.Replace(tAhk.Text, "(^\\\\s*" + Regex.Escape(capB) + "\\\\s*:=\\\\s*)(true|false)", "\${1}" + (cb.Checked ? "true" : "false"), RegexOptions.Multiline | RegexOptions.IgnoreCase); }
                finally { updatingAhk = false; }
            };
            pAhkDyn.Controls.Add(cb);
            added++;
        }
        MatchCollection vars = Regex.Matches(code, "^\\\\s*([a-zA-Z_][a-zA-Z0-9_]*)\\\\s*:=\\\\s*(-?\\\\d+(?:\\\\.\\\\d+)?)\\\\s*$", RegexOptions.Multiline);
        for (int i = 0; i < vars.Count && added < 5; i++) {
            string vName = vars[i].Groups[1].Value;
            string vVal = vars[i].Groups[2].Value;
            if (IsInternalAhkVar(vName, vVal)) continue;
            Label lv = new Label { Text = vName + ":", AutoSize = true, ForeColor = Color.FromArgb(190, 184, 186), Margin = new Padding(3, 5, 1, 0) };
            TextBox tv = new TextBox { Text = vVal, Width = 46, BackColor = Color.FromArgb(30, 25, 27), ForeColor = Color.White, BorderStyle = BorderStyle.FixedSingle, Margin = new Padding(1, 2, 6, 0) };
            string capturedName = vName;
            tv.TextChanged += delegate {
                updatingAhk = true;
                try {
                    tAhk.Text = Regex.Replace(tAhk.Text, "(^\\\\s*" + Regex.Escape(capturedName) + "\\\\s*:=\\\\s*)(-?\\\\d+(?:\\\\.\\\\d+)?)", "\${1}" + tv.Text.Trim(), RegexOptions.Multiline);
                } finally { updatingAhk = false; }
            };
            pAhkDyn.Controls.Add(lv);
            pAhkDyn.Controls.Add(tv);
            added++;
        }
        Match slp = Regex.Match(code, "\\\\bSleep\\\\s*\\\\(\\\\s*(\\\\d+)", RegexOptions.IgnoreCase);
        if (slp.Success && added < 6) {
            Label ls = new Label { Text = "Sleep:", AutoSize = true, ForeColor = Color.FromArgb(190, 184, 186), Margin = new Padding(3, 5, 1, 0) };
            TextBox ts = new TextBox { Text = slp.Groups[1].Value, Width = 46, BackColor = Color.FromArgb(30, 25, 27), ForeColor = Color.White, BorderStyle = BorderStyle.FixedSingle, Margin = new Padding(1, 2, 6, 0) };
            ts.TextChanged += delegate {
                int ms; if (!int.TryParse(ts.Text.Trim(), out ms)) return;
                updatingAhk = true;
                try { tAhk.Text = Regex.Replace(tAhk.Text, "(\\\\bSleep\\\\s*\\\\(\\\\s*)\\\\d+", "\${1}" + Math.Max(0, ms), RegexOptions.IgnoreCase); }
                finally { updatingAhk = false; }
            };
            pAhkDyn.Controls.Add(ls);
            pAhkDyn.Controls.Add(ts);
            added++;
        }
        Match tmr = Regex.Match(code, "\\\\bSetTimer\\\\s*\\\\([^,]+,\\\\s*(\\\\d+)", RegexOptions.IgnoreCase);
        if (tmr.Success && added < 6) {
            Label lt = new Label { Text = "Timer:", AutoSize = true, ForeColor = Color.FromArgb(190, 184, 186), Margin = new Padding(3, 5, 1, 0) };
            TextBox tt = new TextBox { Text = tmr.Groups[1].Value, Width = 46, BackColor = Color.FromArgb(30, 25, 27), ForeColor = Color.White, BorderStyle = BorderStyle.FixedSingle, Margin = new Padding(1, 2, 6, 0) };
            tt.TextChanged += delegate {
                int ms; if (!int.TryParse(tt.Text.Trim(), out ms) || ms < 1) return;
                updatingAhk = true;
                try { tAhk.Text = Regex.Replace(tAhk.Text, "(\\\\bSetTimer\\\\s*\\\\([^,]+,\\\\s*)\\\\d+", "\${1}" + ms, RegexOptions.IgnoreCase); }
                finally { updatingAhk = false; }
            };
            pAhkDyn.Controls.Add(lt);
            pAhkDyn.Controls.Add(tt);
        }

        pAhkActs.ResumeLayout();
        pAhkHks.ResumeLayout();
        pAhkDyn.ResumeLayout();
    }

    void StopAhk() {
        if (ahkEmbedHwnd != IntPtr.Zero && Win.IsWindow(ahkEmbedHwnd)) {
            try { Win.SetParent(ahkEmbedHwnd, IntPtr.Zero); } catch { }
        }
        ahkEmbedHwnd = IntPtr.Zero;
        ahkOrigStyle = 0;
        ahkOrigExStyle = 0;
        ahkEmbedTries = 0;
        if (pAhkMonitor != null) { pAhkMonitor.PowerOn = false; pAhkMonitor.Invalidate(); }
        try {
            if (ahkProc != null && !ahkProc.HasExited) ahkProc.Kill();
        } catch { }
        ahkProc = null;
        if (bAhkDock != null) bAhkDock.Visible = false;
        if (bAhkSize != null) bAhkSize.Visible = true;
        if (lAhkHostEmpty != null) {
            lAhkHostEmpty.Text = "Press Start or Run above.\\nYour macro window docks locally inside this monitor screen so it never floats over ExpieTask.";
            lAhkHostEmpty.Visible = true;
        }
        if (lAhk != null) lAhk.Text = "Stopped";
    }

    CheckBox MkChk(string t, bool ch, int x, int y) {
        return new CheckBox { Text = t, Checked = ch, ForeColor = Color.White, BackColor = Color.Transparent, Location = new Point(x, y), Size = new Size(68, 20) };
    }

    static void ApplyFontRecursive(Control parent, Font f) {
        foreach (Control c in parent.Controls) {
            if (c is Label || c is Button || c is CheckBox || c is RadioButton || c is TextBox || c is ComboBox || c is TabControl)
                c.Font = f;
            if (c.HasChildren) ApplyFontRecursive(c, f);
        }
    }

    void ParseHex() {
        string s = tHex.Text.Trim(); int v;
        bool ok = s.StartsWith("0x", StringComparison.OrdinalIgnoreCase)
            ? int.TryParse(s.Substring(2), NumberStyles.HexNumber, CultureInfo.InvariantCulture, out v)
            : int.TryParse(s, out v);
        if (ok && v >= 1 && v <= 254) {
            keyVk = v; keyName = ((Keys)v).ToString();
            bKey.Text = keyName + " (0x" + v.ToString("X2") + ")";
            tHex.Text = "0x" + v.ToString("X2");
        }
    }

    protected override bool ProcessCmdKey(ref Message msg, Keys keyData) {
        if (capSlot != 0) {
            int vk = (int)(keyData & Keys.KeyCode);
            if (vk != 0) {
                if (capSlot == 1) { keyVk = vk; keyName = ((Keys)vk).ToString(); bKey.Text = keyName + " (0x" + vk.ToString("X2") + ")"; tHex.Text = "0x" + vk.ToString("X2"); }
                else if (capSlot == 2) { hotVk = vk; bHot.Text = ((Keys)vk).ToString(); }
                else if (capSlot == 3) { killVk = vk; bKill.Text = ((Keys)vk).ToString(); }
                capSlot = 0;
                return true;
            }
        }
        return base.ProcessCmdKey(ref msg, keyData);
    }

    protected override void OnPaintBackground(PaintEventArgs e) {
        base.OnPaintBackground(e);
        if (!useColor && bgImg != null) {
            e.Graphics.InterpolationMode = InterpolationMode.HighQualityBicubic;
            Rectangle d;
            if (bgFitMode == 2) {
                d = new Rectangle(0, 0, ClientSize.Width, ClientSize.Height);
            } else {
                float ir = (float)bgImg.Width / Math.Max(1, bgImg.Height);
                float wr = (float)ClientSize.Width / Math.Max(1, ClientSize.Height);
                if (bgFitMode == 1) {
                    using (SolidBrush fb = new SolidBrush(bgCol)) e.Graphics.FillRectangle(fb, ClientRectangle);
                    if (wr > ir) { int w = (int)(ClientSize.Height * ir); d = new Rectangle((ClientSize.Width - w) / 2, 0, w, ClientSize.Height); }
                    else { int h = (int)(ClientSize.Width / ir); d = new Rectangle(0, (ClientSize.Height - h) / 2, ClientSize.Width, h); }
                } else {
                    if (wr > ir) { int h = (int)(ClientSize.Width / ir); d = new Rectangle(0, (ClientSize.Height - h) / 2, ClientSize.Width, h); }
                    else { int w = (int)(ClientSize.Height * ir); d = new Rectangle((ClientSize.Width - w) / 2, 0, w, ClientSize.Height); }
                }
            }
            e.Graphics.DrawImage(bgImg, d);
        } else {
            using (SolidBrush b = new SolidBrush(bgCol)) e.Graphics.FillRectangle(b, ClientRectangle);
        }
        Color scrimCol = IsLightColor(SURF) ? Color.FromArgb(dimAlpha, 245, 242, 238) : Color.FromArgb(dimAlpha, 12, 10, 11);
        using (SolidBrush sc = new SolidBrush(scrimCol)) e.Graphics.FillRectangle(sc, ClientRectangle);
    }

    static double Dbl(string s) { double v; return double.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out v) && v > 0 ? v : 0; }
    static int Int(string s) { int v; return int.TryParse(s, out v) ? v : 0; }

    void StopActive() {
        running = false;
    }

    void StartLoop() {
        if (running) return;
        ParseHex();
        string activeTag = tabs.SelectedTab != null ? (tabs.SelectedTab.Tag as string) : "";
        sKeyMode = activeTag == "keys";
        sTextMode = rKT.Checked;
        sPayload = tPay.Text;
        sEnter = chkEnt.Checked;
        sCtrl = chkC.Checked; sShift = chkS.Checked; sAlt = chkA.Checked; sWin = chkW.Checked;
        sBtn = cBtn.SelectedIndex;
        sClicks = cType.SelectedIndex + 1;
        sInf = rInf.Checked;
        sRepeat = Math.Max(0, Int(tRep.Text));
        sFixed = rFix.Checked;
        sFx = Int(tFx.Text); sFy = Int(tFy.Text);
        sKeyVk = keyVk;
        sSendInput = cApi.SelectedIndex == 0;
        sInterval = Dbl(tHr.Text) * 3600000.0 + Dbl(tMn.Text) * 60000.0 + Dbl(tSc.Text) * 1000.0 + Dbl(tMs.Text);
        sHold = Dbl(tHold.Text);
        sDelay = Dbl(tDel.Text);
        SaveCfg();

        Interlocked.Exchange(ref count, 0);
        startTicks = Stopwatch.GetTimestamp();
        running = true;
        thRun = new Thread(RunLoop) { IsBackground = true, Priority = ThreadPriority.Highest };
        thRun.Start();
    }

    void WaitPrecise(double ms, Stopwatch sw) {
        if (ms <= 0) return;
        long target = sw.ElapsedTicks + (long)(ms * Stopwatch.Frequency / 1000.0);
        if (ms > 2.5) {
            long sleepTicks = target - (long)(2.0 * Stopwatch.Frequency / 1000.0);
            while (running && !closing && sw.ElapsedTicks < sleepTicks) {
                double remMs = (sleepTicks - sw.ElapsedTicks) * 1000.0 / Stopwatch.Frequency;
                if (remMs >= 1.0) Thread.Sleep(remMs > 16 ? 15 : 1);
                else break;
            }
        }
        while (running && !closing && sw.ElapsedTicks < target) Thread.SpinWait(8);
    }

    void RunLoop() {
        Win.timeBeginPeriod(1);
        Stopwatch sw = Stopwatch.StartNew();
        int sz = Win.INPUT_SIZE;

        // Pre-allocate mouse batch once (zero GC in hot loop!)
        uint mDown, mUp, mData;
        Win.MouseFlags(sBtn, out mDown, out mUp, out mData);
        int extraMove = sFixed ? 1 : 0;
        Win.INPUT[] mBatch = new Win.INPUT[extraMove + sClicks * 2];
        if (sFixed) {
            mBatch[0].t = Win.IN_MOUSE;
            mBatch[0].u.m.dx = Win.NormX(sFx);
            mBatch[0].u.m.dy = Win.NormY(sFy);
            mBatch[0].u.m.flags = Win.MF_MOVE | Win.MF_ABS | Win.MF_VDESK;
        }
        for (int i = 0; i < sClicks; i++) {
            int o = extraMove + i * 2;
            mBatch[o].t = Win.IN_MOUSE; mBatch[o].u.m.data = mData; mBatch[o].u.m.flags = mDown;
            mBatch[o + 1].t = Win.IN_MOUSE; mBatch[o + 1].u.m.data = mData; mBatch[o + 1].u.m.flags = mUp;
        }

        // Pre-allocate single-key inputs
        Win.INPUT[] kDown = new Win.INPUT[] { Win.KeyInp(sKeyVk, false) };
        Win.INPUT[] kUp = new Win.INPUT[] { Win.KeyInp(sKeyVk, true) };
        Win.INPUT[] kTap = new Win.INPUT[] { kDown[0], kUp[0] };
        Win.INPUT[] enterTap = new Win.INPUT[] { Win.KeyInp(0x0D, false), Win.KeyInp(0x0D, true) };
        Win.INPUT[] modsDown = BuildMods(false);
        Win.INPUT[] modsUp = BuildMods(true);

        try {
            if (sDelay > 0) WaitPrecise(sDelay, sw);
            double nextTargetMs = sw.Elapsed.TotalMilliseconds;

            while (running && !closing) {
                if (!sKeyMode) {
                    if (sSendInput) Win.SendInput((uint)mBatch.Length, mBatch, sz);
                    else {
                        if (sFixed) Cursor.Position = new Point(sFx, sFy);
                        for (int i = 0; i < sClicks; i++) {
                            Win.mouse_event(mDown, 0, 0, mData, UIntPtr.Zero);
                            Win.mouse_event(mUp, 0, 0, mData, UIntPtr.Zero);
                        }
                    }
                } else {
                    if (modsDown.Length > 0) Win.SendInput((uint)modsDown.Length, modsDown, sz);
                    if (!sTextMode) {
                        if (sSendInput) {
                            if (sHold <= 0) Win.SendInput(2, kTap, sz);
                            else { Win.SendInput(1, kDown, sz); WaitPrecise(sHold, sw); Win.SendInput(1, kUp, sz); }
                        } else {
                            byte sc = (byte)kDown[0].u.k.scan;
                            Win.keybd_event((byte)sKeyVk, sc, kDown[0].u.k.flags, UIntPtr.Zero);
                            if (sHold > 0) WaitPrecise(sHold, sw);
                            Win.keybd_event((byte)sKeyVk, sc, kUp[0].u.k.flags, UIntPtr.Zero);
                        }
                    } else {
                        if (!string.IsNullOrEmpty(sPayload)) {
                            for (int i = 0; i < sPayload.Length && running && !closing; i++) Win.SendUni(sPayload[i]);
                        }
                        if (sEnter && running && !closing) Win.SendInput(2, enterTap, sz);
                    }
                    if (modsUp.Length > 0) Win.SendInput((uint)modsUp.Length, modsUp, sz);
                }

                long c = Interlocked.Increment(ref count);
                if (!sInf && sRepeat > 0 && c >= sRepeat) { running = false; break; }

                if (sInterval > 0) {
                    nextTargetMs += sInterval;
                    double wait = nextTargetMs - sw.Elapsed.TotalMilliseconds;
                    if (wait > 0) WaitPrecise(wait, sw);
                    else if (wait < -50) nextTargetMs = sw.Elapsed.TotalMilliseconds;
                }
            }
        } finally {
            Win.timeEndPeriod(1);
        }
    }

    Win.INPUT[] BuildMods(bool up) {
        int n = (sCtrl ? 1 : 0) + (sShift ? 1 : 0) + (sAlt ? 1 : 0) + (sWin ? 1 : 0);
        Win.INPUT[] a = new Win.INPUT[n];
        int i = 0;
        if (!up) {
            if (sCtrl) a[i++] = Win.KeyInp(0xA2, false);
            if (sShift) a[i++] = Win.KeyInp(0xA0, false);
            if (sAlt) a[i++] = Win.KeyInp(0xA4, false);
            if (sWin) a[i++] = Win.KeyInp(0x5B, false);
        } else {
            if (sWin) a[i++] = Win.KeyInp(0x5B, true);
            if (sAlt) a[i++] = Win.KeyInp(0xA4, true);
            if (sShift) a[i++] = Win.KeyInp(0xA0, true);
            if (sCtrl) a[i++] = Win.KeyInp(0xA2, true);
        }
        return a;
    }

    void HotLoop() {
        bool pH = false, pK = false;
        while (!closing) {
            bool activeBlocked = capSlot != 0 || modalOpen || (pAhk != null && pAhk.Visible);
            bool kd = (Win.GetAsyncKeyState(killVk) & 0x8000) != 0;
            if (kd && !pK && capSlot == 0 && !modalOpen) running = false;
            pK = kd;

            bool hd = (Win.GetAsyncKeyState(hotVk) & 0x8000) != 0;
            if (!activeBlocked) {
                if (isHold) {
                    if (hd && !running) BeginInvoke((Action)StartLoop);
                    else if (!hd && running) running = false;
                } else if (hd && !pH) {
                    if (running) running = false; else BeginInvoke((Action)StartLoop);
                }
            }
            pH = hd;
            Thread.Sleep(10);
        }
    }

    void OnTick(object s, EventArgs e) {
        bool isActive = running;
        long c = Interlocked.Read(ref count);
        double sec = isActive ? Math.Max(0.02, (Stopwatch.GetTimestamp() - startTicks) / (double)Stopwatch.Frequency) : 0;
        double rate = isActive ? c / sec : 0;
        bGo.Text = (isActive ? "Stop (" : "Start (") + ((Keys)hotVk).ToString() + ")";
        bool showNotice = !isActive && noticeUntilTicks > 0 && Stopwatch.GetTimestamp() < noticeUntilTicks;
        if (showNotice) {
            lStat.Text = noticeText;
            lStat.ForeColor = ACC;
        } else {
            noticeUntilTicks = 0;
            lStat.Text = isActive ? "Active" : "Ready";
            lStat.ForeColor = isActive ? Color.FromArgb(134, 239, 172) : ACC;
        }
        lRate.Text = c.ToString("N0") + " · " + rate.ToString("0.0") + "/s";
        if (ahkProc != null && !IsAhkAlive()) {
            ahkProc = null;
            ahkEmbedHwnd = IntPtr.Zero;
            ahkOrigStyle = 0;
            ahkOrigExStyle = 0;
            if (pAhkMonitor != null) { pAhkMonitor.PowerOn = false; pAhkMonitor.Invalidate(); }
            if (bAhkDock != null) bAhkDock.Visible = false;
            if (bAhkSize != null) bAhkSize.Visible = true;
            if (lAhkHostEmpty != null) {
                lAhkHostEmpty.Text = "Macro stopped. Press Start or Run above to launch again.";
                lAhkHostEmpty.Visible = true;
            }
            if (lAhk != null) lAhk.Text = "Stopped";
        } else if (ahkProc != null && IsAhkAlive()) {
            if (ahkEmbedHwnd != IntPtr.Zero && !Win.IsWindow(ahkEmbedHwnd)) {
                ahkEmbedHwnd = IntPtr.Zero;
                ahkOrigStyle = 0;
                ahkOrigExStyle = 0;
                ahkEmbedTries = 0;
            }
            if (ahkEmbedHwnd == IntPtr.Zero) {
                ahkEmbedTries++;
                IntPtr hw = FindProcessTopWindow(ahkProc.Id);
                if (hw != IntPtr.Zero) {
                    Win.RECT r;
                    if (Win.GetWindowRect(hw, out r)) {
                        ahkEmbedW = Math.Max(300, r.Right - r.Left);
                        ahkEmbedH = Math.Max(180, r.Bottom - r.Top);
                    }
                    ahkOrigStyle = Win.GetWindowLong(hw, Win.GWL_STYLE);
                    ahkOrigExStyle = Win.GetWindowLong(hw, Win.GWL_EXSTYLE);
                    ahkEmbedHwnd = hw;
                    DockAhkWindow();
                } else if (ahkEmbedTries == 60) {
                    if (lAhkHostEmpty != null) {
                        lAhkHostEmpty.Text = "No window detected yet — still watching in case this macro opens one.";
                        lAhkHostEmpty.Visible = true;
                    }
                    if (lAhk != null) lAhk.Text = "Running in background (PID " + ahkProc.Id + ")";
                }
            }
        }
    }

    [STAThread]
    static void Main(string[] args) {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        bool forceApp = false;
        bool forceSetup = false;
        bool uninstallFocus = false;
        if (args != null) {
            for (int i = 0; i < args.Length; i++) {
                string a = (args[i] ?? "").ToLowerInvariant();
                if (a == "--app") forceApp = true;
                else if (a == "--setup" || a == "--install") forceSetup = true;
                else if (a == "--uninstall") { forceSetup = true; uninstallFocus = true; }
            }
        }
        string exeName = "";
        try { exeName = Path.GetFileNameWithoutExtension(Application.ExecutablePath).ToLowerInvariant(); } catch { }
        bool nameIsSetup = exeName.Contains("setup") || exeName.Contains("install");
        if (!forceApp && (forceSetup || nameIsSetup)) {
            Application.Run(new SetupForm(uninstallFocus));
        } else {
            Application.Run(new AppForm());
        }
    }
}

sealed class SetupForm : Form {
    const string UNINST_KEY = "Software\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Uninstall\\\\ExpieTask";
    static readonly Color ACC = Color.FromArgb(${ar}, ${ag}, ${ab});
    static readonly Color ACC_INK = Color.FromArgb(${air}, ${aig}, ${aib});
    static readonly Color SURF = Color.FromArgb(${sr}, ${sg}, ${sb});
    static readonly Color BDR = Color.FromArgb(${br}, ${bg_}, ${bb});
    static readonly Color TXT = Color.FromArgb(${tr}, ${tg}, ${tb});
    static readonly Color BG = Color.FromArgb(${cr}, ${cg}, ${cb});

    Label lStatus, lPath, lMsg;
    CheckBox chkDesk, chkWipe;
    Button bInst, bOpen, bUninst;
    bool uninstallFocus;

    public SetupForm(bool startUninstall) {
        uninstallFocus = startUninstall;
        Text = startUninstall ? "${winTitle} Uninstall" : "${winTitle} Setup";
        ClientSize = new Size(376, 232);
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = BG;
        ForeColor = TXT;
        Font uiFont;
        try { uiFont = new Font("${winFont}", 9.0f, FontStyle.Regular); } catch { uiFont = new Font("Segoe UI", 9.0f); }
        Font = uiFont;

        Panel card = new Panel { Location = new Point(12, 12), Size = new Size(352, 208), BackColor = SURF };
        Controls.Add(card);

        Label lHead = new Label {
            Text = startUninstall ? "Uninstall ${winTitle}" : "${winTitle} Setup",
            Font = new Font(uiFont.FontFamily, 12.5f, FontStyle.Bold),
            ForeColor = TXT,
            Location = new Point(16, 14),
            Size = new Size(320, 24)
        };
        card.Controls.Add(lHead);

        lStatus = new Label { Text = "", ForeColor = ACC, Location = new Point(16, 44), Size = new Size(320, 18) };
        lPath = new Label { Text = "", ForeColor = MutedInk(), Location = new Point(16, 62), Size = new Size(320, 18), Font = new Font("Consolas", 7.8f) };
        card.Controls.AddRange(new Control[] { lStatus, lPath });

        chkDesk = new CheckBox {
            Text = "Create Desktop shortcut",
            Checked = true,
            ForeColor = TXT,
            Location = new Point(16, 92),
            Size = new Size(320, 20)
        };
        chkWipe = new CheckBox {
            Text = "Also delete saved profiles when uninstalling",
            Checked = false,
            ForeColor = MutedInk(),
            Location = new Point(16, 116),
            Size = new Size(320, 20)
        };
        card.Controls.AddRange(new Control[] { chkDesk, chkWipe });

        bInst = MakeBtn("Install", 16, 146, 102, 32, !startUninstall);
        bInst.Font = new Font(uiFont.FontFamily, 9.0f, FontStyle.Bold);
        bInst.Click += delegate { DoInstall(); };

        bOpen = MakeBtn("Open", 125, 146, 102, 32, false);
        bOpen.Click += delegate { DoOpen(); };

        bUninst = MakeBtn("Uninstall", 234, 146, 102, 32, startUninstall);
        bUninst.Click += delegate { DoUninstall(); };

        card.Controls.AddRange(new Control[] { bInst, bOpen, bUninst });

        lMsg = new Label { Text = "", ForeColor = MutedInk(), Location = new Point(16, 184), Size = new Size(320, 18) };
        card.Controls.Add(lMsg);

        RefreshState();
    }

    static bool IsLightColor(Color c) {
        return (0.299 * c.R + 0.587 * c.G + 0.114 * c.B) / 255.0 > 0.58;
    }

    static Color MutedInk() {
        return IsLightColor(SURF) ? Color.FromArgb(90, 84, 77) : Color.FromArgb(182, 176, 178);
    }

    static Color SubtleBtnBg() {
        return IsLightColor(SURF) ? Color.FromArgb(245, 242, 237) : Color.FromArgb(Math.Min(255, SURF.R + 12), Math.Min(255, SURF.G + 10), Math.Min(255, SURF.B + 11));
    }

    Button MakeBtn(string text, int x, int y, int w, int h, bool accent) {
        Button b = new Button {
            Text = text,
            Location = new Point(x, y),
            Size = new Size(w, h),
            FlatStyle = FlatStyle.Flat,
            Cursor = Cursors.Hand
        };
        b.FlatAppearance.BorderSize = 1;
        b.FlatAppearance.BorderColor = accent ? ACC : BDR;
        b.BackColor = accent ? ACC : SubtleBtnBg();
        b.ForeColor = accent ? ACC_INK : TXT;
        return b;
    }

    static string InstallDir() {
        return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "ExpieTask");
    }

    static string InstalledExe() {
        return Path.Combine(InstallDir(), "ExpieTask.exe");
    }

    static string StartMenuLink() {
        return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "ExpieTask.lnk");
    }

    static string DesktopLink() {
        return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "ExpieTask.lnk");
    }

    static string DataDir() {
        return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "ExpieTask");
    }

    static bool IsInstalled() {
        return File.Exists(InstalledExe());
    }

    static void CloseRunningInstalledCopies(string installedPath) {
        int myPid = Process.GetCurrentProcess().Id;
        string normTarget = Path.GetFullPath(installedPath);
        Process[] procs = Process.GetProcesses();
        for (int i = 0; i < procs.Length; i++) {
            Process p = procs[i];
            try {
                if (p.Id == myPid) continue;
                string procPath = "";
                try { procPath = p.MainModule != null ? Path.GetFullPath(p.MainModule.FileName) : ""; } catch { }
                if (!string.IsNullOrEmpty(procPath) && string.Equals(procPath, normTarget, StringComparison.OrdinalIgnoreCase)) {
                    try { p.CloseMainWindow(); } catch { }
                    if (!p.WaitForExit(1200)) {
                        try { p.Kill(); p.WaitForExit(1200); } catch { }
                    }
                }
            } catch { }
            finally { try { p.Dispose(); } catch { } }
        }
    }

    void RefreshState() {
        bool inst = IsInstalled();
        lStatus.Text = inst ? "Installed on this PC" : "Not installed yet";
        lPath.Text = InstallDir();
        bInst.Text = inst ? "Update" : "Install";
        bUninst.Enabled = inst || uninstallFocus;
        bUninst.ForeColor = bUninst.Enabled ? (uninstallFocus ? ACC_INK : TXT) : MutedInk();
    }

    static void CreateShortcut(string lnkPath, string targetExe, string args, string workDir, string desc) {
        try {
            Type shType = Type.GetTypeFromProgID("WScript.Shell");
            if (shType == null) return;
            object shell = Activator.CreateInstance(shType);
            object sc = shType.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { lnkPath });
            Type scType = sc.GetType();
            scType.InvokeMember("TargetPath", BindingFlags.SetProperty, null, sc, new object[] { targetExe });
            if (!string.IsNullOrEmpty(args)) {
                scType.InvokeMember("Arguments", BindingFlags.SetProperty, null, sc, new object[] { args });
            }
            scType.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, sc, new object[] { workDir });
            scType.InvokeMember("Description", BindingFlags.SetProperty, null, sc, new object[] { desc });
            scType.InvokeMember("IconLocation", BindingFlags.SetProperty, null, sc, new object[] { targetExe + ",0" });
            scType.InvokeMember("Save", BindingFlags.InvokeMethod, null, sc, null);
        } catch { }
    }

    static void TryDeleteFile(string path) {
        try { if (File.Exists(path)) File.Delete(path); } catch { }
    }

    void DoInstall() {
        try {
            string dir = InstallDir();
            if (!Directory.Exists(dir)) Directory.CreateDirectory(dir);
            string self = Path.GetFullPath(Application.ExecutablePath);
            string dest = Path.GetFullPath(InstalledExe());
            if (!string.Equals(self, dest, StringComparison.OrdinalIgnoreCase)) {
                CloseRunningInstalledCopies(dest);
                File.Copy(self, dest, true);
            }

            CreateShortcut(StartMenuLink(), dest, "--app", dir, "${winTitle}");
            if (chkDesk.Checked) {
                CreateShortcut(DesktopLink(), dest, "--app", dir, "${winTitle}");
            }

            using (RegistryKey key = Registry.CurrentUser.CreateSubKey(UNINST_KEY)) {
                if (key != null) {
                    key.SetValue("DisplayName", "${winTitle}");
                    key.SetValue("Publisher", "${winTitle}");
                    key.SetValue("DisplayVersion", "1.0.0");
                    key.SetValue("InstallLocation", dir);
                    key.SetValue("DisplayIcon", dest + ",0");
                    key.SetValue("UninstallString", "\\"" + dest + "\\" --uninstall");
                    key.SetValue("QuietUninstallString", "\\"" + dest + "\\" --uninstall");
                    key.SetValue("NoModify", 1, RegistryValueKind.DWord);
                    key.SetValue("NoRepair", 1, RegistryValueKind.DWord);
                }
            }

            RefreshState();
            lMsg.ForeColor = IsLightColor(SURF) ? Color.FromArgb(22, 130, 74) : Color.FromArgb(134, 239, 172);
            lMsg.Text = "Installed. Click Open to start.";
        } catch (IOException) {
            lMsg.ForeColor = IsLightColor(SURF) ? Color.FromArgb(180, 100, 10) : Color.FromArgb(251, 191, 36);
            lMsg.Text = "Close running ExpieTask first, then retry.";
        } catch (Exception ex) {
            lMsg.ForeColor = IsLightColor(SURF) ? Color.FromArgb(185, 28, 28) : Color.FromArgb(248, 113, 113);
            lMsg.Text = "Install failed: " + ex.Message;
        }
    }

    void DoOpen() {
        try {
            string target = IsInstalled() ? InstalledExe() : Application.ExecutablePath;
            Process.Start(new ProcessStartInfo(target, "--app") {
                UseShellExecute = true,
                WorkingDirectory = Path.GetDirectoryName(target)
            });
            Close();
        } catch (Exception ex) {
            lMsg.ForeColor = IsLightColor(SURF) ? Color.FromArgb(185, 28, 28) : Color.FromArgb(248, 113, 113);
            lMsg.Text = "Could not open app: " + ex.Message;
        }
    }

    void DoUninstall() {
        string prompt = chkWipe.Checked
            ? "Remove ${winTitle} AND delete all saved profiles from this PC?"
            : "Remove ${winTitle} from this PC? (Your saved profiles will be kept.)";
        DialogResult confirm = MessageBox.Show(this, prompt, "Uninstall ${winTitle}", MessageBoxButtons.YesNo, MessageBoxIcon.Question);
        if (confirm != DialogResult.Yes) return;

        try {
            string self = Path.GetFullPath(Application.ExecutablePath);
            string dest = Path.GetFullPath(InstalledExe());
            string dir = InstallDir();

            CloseRunningInstalledCopies(dest);
            TryDeleteFile(StartMenuLink());
            TryDeleteFile(DesktopLink());
            try { Registry.CurrentUser.DeleteSubKeyTree(UNINST_KEY, false); } catch { }

            if (chkWipe.Checked) {
                try {
                    string data = DataDir();
                    if (Directory.Exists(data)) Directory.Delete(data, true);
                } catch { }
            }

            if (string.Equals(self, dest, StringComparison.OrdinalIgnoreCase)) {
                string args = "/c ping 127.0.0.1 -n 3 >nul & del /f /q \\"" + dest + "\\" & rmdir /q \\"" + dir + "\\"";
                Process.Start(new ProcessStartInfo("cmd.exe", args) {
                    CreateNoWindow = true,
                    UseShellExecute = false,
                    WindowStyle = ProcessWindowStyle.Hidden
                });
                Application.Exit();
                return;
            } else {
                TryDeleteFile(dest);
                try {
                    if (Directory.Exists(dir) && Directory.GetFileSystemEntries(dir).Length == 0) {
                        Directory.Delete(dir, false);
                    }
                } catch { }
                RefreshState();
                lMsg.ForeColor = IsLightColor(SURF) ? Color.FromArgb(22, 130, 74) : Color.FromArgb(134, 239, 172);
                lMsg.Text = "Uninstalled cleanly.";
            }
        } catch (Exception ex) {
            lMsg.ForeColor = IsLightColor(SURF) ? Color.FromArgb(185, 28, 28) : Color.FromArgb(248, 113, 113);
            lMsg.Text = "Uninstall failed: " + ex.Message;
        }
    }
}
}
`;
}

/**
 * Generates the GitHub Actions workflow YAML that compiles ExpieTaskSetup.cs
 * on a hosted Windows runner into a standalone ExpieTask-Setup.exe artifact
 * (zero .bat files, zero external packages).
 */
export function generateGitHubWorkflowYaml(): string {
  return `name: Build Windows Setup (.exe)

on:
  push:
    branches: [ main, master ]
    tags: [ 'v*' ]
  workflow_dispatch:

jobs:
  build-exe:
    runs-on: windows-latest
    permissions:
      contents: write
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Compile ExpieTask-Setup.exe
        shell: pwsh
        run: |
          $csc = Join-Path $env:WINDIR 'Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe'
          if (!(Test-Path $csc)) {
            $csc = Join-Path $env:WINDIR 'Microsoft.NET\\Framework\\v4.0.30319\\csc.exe'
          }
          if (!(Test-Path $csc)) {
            throw '.NET Framework 4.x csc.exe not found on runner.'
          }
          $src = if (Test-Path 'windows/ExpieTaskSetup.cs') { 'windows/ExpieTaskSetup.cs' } elseif (Test-Path 'ExpieTaskSetup.cs') { 'ExpieTaskSetup.cs' } else { throw 'Place ExpieTaskSetup.cs in windows/ExpieTaskSetup.cs or repo root.' }
          & $csc /nologo /target:winexe /optimize+ /unsafe- /platform:x64 /out:ExpieTask-Setup.exe /r:System.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll /r:System.Web.Extensions.dll $src
          if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

      - name: Upload ExpieTask-Setup.exe artifact
        uses: actions/upload-artifact@v4
        with:
          name: ExpieTask-Setup-Windows
          path: ExpieTask-Setup.exe

      - name: Attach to GitHub Release (on v* tags)
        if: startsWith(github.ref, 'refs/tags/v')
        uses: softprops/action-gh-release@v2
        with:
          files: ExpieTask-Setup.exe
`;
}

/**
 * One-line PowerShell command that compiles ExpieTaskSetup.cs into ExpieTask-Setup.exe
 * using Windows 10/11's built-in .NET Framework csc.exe (zero third-party downloads).
 */
export const WINDOWS_ONE_LINE_BUILD_CMD =
  '$csc="$env:WINDIR\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe"; if(!(Test-Path $csc)){$csc="$env:WINDIR\\Microsoft.NET\\Framework\\v4.0.30319\\csc.exe"}; & $csc /nologo /target:winexe /optimize+ /unsafe- /platform:x64 /out:ExpieTask-Setup.exe /r:System.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll /r:System.Web.Extensions.dll ExpieTaskSetup.cs';

/**
 * Lean, high-precision Python 3 Windows GUI (OP Auto Clicker + Key Spammer + customizable BG/Font/Pin).
 */
export function generatePythonScript(c: SpammerConfig): string {
  const rawB64 = extractEmbeddedB64(c);
  const b64 = rawB64 ? chunkStr(rawB64, 100, '    ', '\n') : '    ""';
  const interval = totalIntervalMs(c);
  const winFont = esc(resolveActiveFont(c).winFont);
  return `"""Compact OP Auto Clicker + Key Spammer (Windows ctypes SendInput + timeBeginPeriod(1))."""
import base64, ctypes, io, threading, time, tkinter as tk
from ctypes import wintypes
from tkinter import colorchooser, filedialog, font as tkfont, ttk

BG_B64 = (
${b64}
)

u32 = ctypes.WinDLL("user32", use_last_error=True)
winmm = ctypes.WinDLL("winmm")
UPTR = wintypes.WPARAM

class MI(ctypes.Structure):
    _fields_ = [("dx", wintypes.LONG), ("dy", wintypes.LONG), ("data", wintypes.DWORD), ("flags", wintypes.DWORD), ("time", wintypes.DWORD), ("extra", UPTR)]
class KI(ctypes.Structure):
    _fields_ = [("vk", wintypes.WORD), ("scan", wintypes.WORD), ("flags", wintypes.DWORD), ("time", wintypes.DWORD), ("extra", UPTR)]
class HI(ctypes.Structure):
    _fields_ = [("msg", wintypes.DWORD), ("lo", wintypes.WORD), ("hi", wintypes.WORD)]
class _U(ctypes.Union):
    _fields_ = [("m", MI), ("k", KI), ("h", HI)]
class INPUT(ctypes.Structure):
    _fields_ = [("t", wintypes.DWORD), ("u", _U)]

ISZ = ctypes.sizeof(INPUT)
BTN_MAP = {"Left": (2, 4, 0), "Right": (8, 16, 0), "Middle": (32, 64, 0), "X1": (128, 256, 1), "X2": (128, 256, 2)}
EXT = {0x21,0x22,0x23,0x24,0x25,0x26,0x27,0x28,0x2D,0x2E,0x5B,0x5C,0x5D,0x6F,0xA3,0xA5}

def make_key(vk, up=False):
    fl = (2 if up else 0) | (1 if vk in EXT else 0)
    return INPUT(t=1, u=_U(k=KI(vk, u32.MapVirtualKeyW(vk, 0), fl, 0, 0)))

def send_uni(ch):
    arr = (INPUT * 2)(INPUT(t=1, u=_U(k=KI(0, ord(ch), 4, 0, 0))), INPUT(t=1, u=_U(k=KI(0, ord(ch), 6, 0, 0))))
    u32.SendInput(2, ctypes.byref(arr), ISZ)

def norm_xy(x, y):
    l, t = u32.GetSystemMetrics(76), u32.GetSystemMetrics(77)
    w, h = max(1, u32.GetSystemMetrics(78) - 1), max(1, u32.GetSystemMetrics(79) - 1)
    return int(((x - l) * 65535) / w), int(((y - t) * 65535) / h)

class App:
    def __init__(self, root):
        self.root = root
        root.title("ExpieTask")
        root.geometry("360x440")
        root.configure(bg="${c.bgColor}")
        self.pinned = ${c.alwaysOnTop ? 'True' : 'False'}
        root.attributes("-topmost", self.pinned)
        self.running = self.closing = False
        self.count = 0; self.t0 = 0.0
        self.hot_vk, self.kill_vk, self.key_vk = ${c.hotkeyVk}, ${c.killVk}, ${c.vkCode}
        self.font_name = "${winFont}"
        self.bg_photo = None
        self.cv = tk.Canvas(root, highlightthickness=0, bg="${c.bgColor}")
        self.cv.pack(fill="both", expand=True)
        if BG_B64:
            self.set_bg_bytes(base64.b64decode(BG_B64))

        f = tk.Frame(self.cv, bg="#141011", padx=12, pady=10, highlightbackground="#3f3336", highlightthickness=1)
        f.place(relx=0.5, rely=0.5, anchor="center", width=336, height=412)

        top = tk.Frame(f, bg="#141011"); top.pack(fill="x", pady=(0, 6))
        tk.Label(top, text="ExpieTask", fg="#fff", bg="#141011", font=(self.font_name, 12, "bold")).pack(side="left")
        self.b_pin = tk.Button(top, text="Pinned" if self.pinned else "Pin", command=self.toggle_pin, bg="#f29bb2" if self.pinned else "#2b2426", fg="#161112" if self.pinned else "#fff", relief="flat", padx=8)
        self.b_pin.pack(side="right")

        nb = ttk.Notebook(f); nb.pack(fill="both", expand=True)
        t_c, t_k, t_l = tk.Frame(nb, bg="#181415", padx=8, pady=8), tk.Frame(nb, bg="#181415", padx=8, pady=8), tk.Frame(nb, bg="#181415", padx=8, pady=8)
        nb.add(t_c, text="Clicker"); nb.add(t_k, text="Keys"); nb.add(t_l, text="Look")
        self.nb = nb
        nb.select(${c.engineMode === 'key' ? 1 : 0})

        self.v_ms = self.row(t_c, "Interval ms (0=max):", "${interval}", 0)
        self.v_btn = tk.StringVar(value="${c.mouseButton[0].toUpperCase() + c.mouseButton.slice(1)}")
        tk.Label(t_c, text="Button / Clicks:", fg="#ddd", bg="#181415").grid(row=1, column=0, sticky="w", pady=2)
        ttk.Combobox(t_c, textvariable=self.v_btn, values=list(BTN_MAP.keys()), width=7, state="readonly").grid(row=1, column=1, sticky="w")
        self.v_ct = tk.IntVar(value=${c.clickType})
        ttk.Combobox(t_c, textvariable=self.v_ct, values=[1, 2, 3], width=3, state="readonly").grid(row=1, column=1, sticky="e")
        self.v_rep = self.row(t_c, "Repeat (0=inf):", "${c.repeatMode === 'count' ? c.repeatCount : 0}", 2)
        self.v_fx = self.row(t_c, "Fixed X (blank=cur):", "${c.cursorMode === 'fixed' ? c.fixedX : ''}", 3)
        self.v_fy = self.row(t_c, "Fixed Y:", "${c.cursorMode === 'fixed' ? c.fixedY : ''}", 4)

        self.v_kmode = tk.StringVar(value="${c.keyMode}")
        tk.Radiobutton(t_k, text="Single VK", variable=self.v_kmode, value="single", bg="#181415", fg="#fff", selectcolor="#251f21").grid(row=0, column=0, sticky="w")
        tk.Radiobutton(t_k, text="Text", variable=self.v_kmode, value="text", bg="#181415", fg="#fff", selectcolor="#251f21").grid(row=0, column=1, sticky="w")
        self.v_vk = self.row(t_k, "Target VK hex:", "${formatVkHex(c.vkCode)}", 1)
        self.v_txt = self.row(t_k, "Text payload:", "${esc(c.textPayload)}", 2)
        self.v_hold = self.row(t_k, "Hold ms:", "${c.holdMs}", 3)

        tk.Button(t_l, text="Choose Background Image", command=self.pick_img, bg="#261f21", fg="#fff", relief="flat", pady=5).pack(fill="x", pady=4)
        tk.Button(t_l, text="Solid Background Color", command=self.pick_col, bg="#261f21", fg="#fff", relief="flat", pady=5).pack(fill="x", pady=4)
        tk.Label(t_l, text="Font family:", fg="#ddd", bg="#181415").pack(anchor="w", pady=(8, 2))
        self.v_font = tk.StringVar(value=self.font_name)
        cb = ttk.Combobox(t_l, textvariable=self.v_font, values=sorted(tkfont.families())[:80])
        cb.pack(fill="x"); cb.bind("<<ComboboxSelected>>", lambda e: self.apply_font())

        self.b_go = tk.Button(f, text="Start (F6)", command=self.toggle, bg="#f29bb2", fg="#161112", font=(self.font_name, 10, "bold"), relief="flat", pady=7)
        self.b_go.pack(fill="x", pady=(8, 4))
        self.l_stat = tk.Label(f, text="Ready · 0 · 0.0/s", fg="#f29bb2", bg="#141011")
        self.l_stat.pack(fill="x")

        root.protocol("WM_DELETE_WINDOW", self.close)
        threading.Thread(target=self.hot_loop, daemon=True).start()
        self.tick()

    def row(self, p, label, val, r):
        tk.Label(p, text=label, fg="#ddd", bg="#181415").grid(row=r, column=0, sticky="w", pady=3)
        v = tk.StringVar(value=val)
        tk.Entry(p, textvariable=v, bg="#261f21", fg="#fff", insertbackground="#fff", relief="flat", width=13).grid(row=r, column=1, sticky="ew", ipady=2)
        p.columnconfigure(1, weight=1)
        return v

    def set_bg_bytes(self, raw):
        try:
            from PIL import Image, ImageTk
            img = Image.open(io.BytesIO(raw)).resize((360, 440))
            self.bg_photo = ImageTk.PhotoImage(img)
            self.cv.create_image(0, 0, anchor="nw", image=self.bg_photo)
        except Exception:
            pass

    def pick_img(self):
        p = filedialog.askopenfilename(filetypes=[("Images", "*.png *.jpg *.jpeg *.bmp")])
        if p: self.set_bg_bytes(open(p, "rb").read())

    def pick_col(self):
        c = colorchooser.askcolor()[1]
        if c: self.cv.delete("all"); self.cv.configure(bg=c)

    def apply_font(self):
        self.font_name = self.v_font.get()
        self.b_go.config(font=(self.font_name, 10, "bold"))

    def toggle_pin(self):
        self.pinned = not self.pinned
        self.root.attributes("-topmost", self.pinned)
        self.b_pin.config(text="Pinned" if self.pinned else "Pin", bg="#f29bb2" if self.pinned else "#2b2426", fg="#161112" if self.pinned else "#fff")

    def toggle(self):
        if self.running: self.running = False
        else:
            self.count = 0; self.t0 = time.perf_counter(); self.running = True
            threading.Thread(target=self.loop, daemon=True).start()

    def loop(self):
        winmm.timeBeginPeriod(1)
        try:
            iv = max(0.0, float(self.v_ms.get() or 0))
            rep = max(0, int(float(self.v_rep.get() or 0)))
            is_key = self.nb.index("current") == 1
            dn, up, dt = BTN_MAP[self.v_btn.get()]
            ct = max(1, min(3, int(self.v_ct.get())))
            fx_s, fy_s = self.v_fx.get().strip(), self.v_fy.get().strip()
            fixed = bool(fx_s and fy_s)
            items = []
            if fixed:
                nx, ny = norm_xy(int(fx_s), int(fy_s))
                items.append(INPUT(t=0, u=_U(m=MI(nx, ny, 0, 0xC001, 0, 0))))
            for _ in range(ct):
                items.append(INPUT(t=0, u=_U(m=MI(0, 0, dt, dn, 0, 0))))
                items.append(INPUT(t=0, u=_U(m=MI(0, 0, dt, up, 0, 0))))
            mbatch = (INPUT * len(items))(*items)
            vk_s = self.v_vk.get().strip()
            vk = int(vk_s, 16) if vk_s.lower().startswith("0x") else int(vk_s)
            ktap = (INPUT * 2)(make_key(vk, False), make_key(vk, True))
            txt = self.v_txt.get()
            kmode = self.v_kmode.get()
            next_t = time.perf_counter()

            while self.running and not self.closing:
                if not is_key:
                    u32.SendInput(len(mbatch), ctypes.byref(mbatch), ISZ)
                elif kmode == "single":
                    u32.SendInput(2, ctypes.byref(ktap), ISZ)
                else:
                    for ch in txt:
                        if not self.running: break
                        send_uni(ch)
                self.count += 1
                if rep and self.count >= rep:
                    self.running = False; break
                if iv > 0:
                    next_t += iv / 1000.0
                    rem = next_t - time.perf_counter()
                    if rem > 0.002: time.sleep(rem - 0.001)
                    while self.running and time.perf_counter() < next_t: pass
        finally:
            winmm.timeEndPeriod(1)

    def hot_loop(self):
        ph = pk = False
        while not self.closing:
            kd = bool(u32.GetAsyncKeyState(self.kill_vk) & 0x8000)
            if kd and not pk: self.running = False
            pk = kd
            hd = bool(u32.GetAsyncKeyState(self.hot_vk) & 0x8000)
            if hd and not ph: self.toggle()
            ph = hd
            time.sleep(0.01)

    def tick(self):
        rate = self.count / max(0.02, time.perf_counter() - self.t0) if self.running else 0.0
        self.b_go.config(text="Stop (F6)" if self.running else "Start (F6)")
        self.l_stat.config(text=f"{'Active' if self.running else 'Ready'} · {self.count:,} · {rate:.1f}/s")
        if not self.closing: self.root.after(80, self.tick)

    def close(self):
        self.closing = True; self.running = False; self.root.destroy()

if __name__ == "__main__":
    r = tk.Tk(); App(r); r.mainloop()
`;
}

/**
 * Lightweight AutoHotkey v2 script supporting both OP Auto Clicker & Key Spammer modes.
 */
export function generateAhkScript(c: SpammerConfig): string {
  const hot = vkToAhkKey(c.hotkeyVk, c.hotkeyLabel);
  const kill = vkToAhkKey(c.killVk, c.killLabel);
  const iv = Math.max(0, totalIntervalMs(c));
  const jitter = Math.max(0, Math.min(50, c.jitterPct ?? 0));
  const stopMins = Math.max(0, Math.min(1440, c.stopAfterMins ?? 0));
  const afkOn = Boolean(c.antiAfkEnabled);
  const afkMs = Math.max(1, c.antiAfkIntervalMins ?? 12) * 60_000;
  const afkBody =
    c.antiAfkKey === 'w-tap'
      ? `    Send("{w down}")\n    Sleep(90)\n    Send("{w up}")`
      : c.antiAfkKey === 'jump-combo'
        ? `    Send("{Space down}")\n    Sleep(75)\n    Send("{Space up}")\n    Sleep(60)\n    Send("{Right down}")\n    Sleep(110)\n    Send("{Right up}")`
        : `    Send("{Space down}")\n    Sleep(80)\n    Send("{Space up}")`;
  const btnAhk = c.mouseButton === 'right' ? 'Right' : c.mouseButton === 'middle' ? 'Middle' : c.mouseButton === 'x1' ? 'X1' : c.mouseButton === 'x2' ? 'X2' : 'Left';
  const coords = c.cursorMode === 'fixed' ? `, ${c.fixedX}, ${c.fixedY}` : '';
  const mods = (c.modifiers.ctrl ? '^' : '') + (c.modifiers.shift ? '+' : '') + (c.modifiers.alt ? '!' : '') + (c.modifiers.win ? '#' : '');
  const tgt = vkToAhkKey(c.vkCode, c.keyLabel);
  const action =
    c.engineMode === 'clicker'
      ? `Click("${btnAhk}${coords}", ${c.clickType})`
      : c.keyMode === 'text'
        ? `SendText("${escAhk(c.textPayload)}")${c.pressEnterAfterText ? '\n    Send("{Enter}")' : ''}`
        : `Send("${mods}{${tgt}}")`;
  const nextDelay =
    jitter > 0
      ? `Max(1, Round(iv * (1 + (Random(-${jitter}, ${jitter}) / 100))))`
      : `iv > 0 ? iv : 1`;

  return `#Requires AutoHotkey v2.0
#SingleInstance Force
CoordMode "Mouse", "Screen"

active := false, cnt := 0, iv := ${iv}, maxR := ${c.repeatMode === 'count' ? c.repeatCount : 0}, deadlineMs := 0
${hot}:: {
    global active, cnt, iv, deadlineMs
    active := !active
    if active {
        cnt := 0
        deadlineMs := ${stopMins > 0 ? `A_TickCount + ${stopMins * 60_000}` : '0'}
        ${afkOn ? `SetTimer(AntiAfk, ${afkMs})` : '; Anti-AFK disabled'}
        SetTimer(Tick, -${iv > 0 ? iv : 1})
    } else {
        SetTimer(Tick, 0)
        ${afkOn ? 'SetTimer(AntiAfk, 0)' : ''}
    }
}
${kill}:: {
    global active
    active := false
    SetTimer(Tick, 0)
    ${afkOn ? 'SetTimer(AntiAfk, 0)' : ''}
}
Tick() {
    global active, cnt, iv, maxR, deadlineMs
    if !active {
        SetTimer(Tick, 0)
        return
    }
    if (deadlineMs > 0 && A_TickCount >= deadlineMs) {
        active := false
        SetTimer(Tick, 0)
        ${afkOn ? 'SetTimer(AntiAfk, 0)' : ''}
        return
    }
    ${action}
    cnt += 1
    if (maxR > 0 && cnt >= maxR) {
        active := false
        SetTimer(Tick, 0)
        ${afkOn ? 'SetTimer(AntiAfk, 0)' : ''}
        return
    }
    SetTimer(Tick, -(${nextDelay}))
}
${afkOn ? `\nAntiAfk() {\n    global active\n    if !active\n        return\n${afkBody}\n}\n` : ''}`;
}

export function triggerFileDownload(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const url = URL.createObjectURL(new Blob([content], {type: mime}));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
