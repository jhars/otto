/**
 * Electron main process for the ottoline desktop shell.
 *
 * Responsibilities:
 *   - Create the window and load the xterm.js renderer.
 *   - Spawn the built ottoline TUI inside a PTY (so Ink sees a real TTY) and
 *     bridge PTY <-> renderer over IPC.
 *   - Own ⌘/⌘⇧ shortcuts (via the app Menu + a `before-input-event` chord
 *     leader) and deliver them to the TUI over the control socket.
 *   - Keep ⌘C/⌘X as local clipboard copies of the xterm selection; deliver ⌘V
 *     as a `paste` control action so the TUI inserts the clipboard directly.
 */
import { app, BrowserWindow, Menu, ipcMain, clipboard, type MenuItemConstructorOptions } from 'electron';
import { spawn as ptySpawn, type IPty } from 'node-pty';
import net from 'node:net';
import os from 'node:os';
import fs from 'node:fs';
import { join, resolve } from 'node:path';
import { inspectConnection } from '../../../src/connection.js';
import { loadConfig } from '../../../src/config.js';
import { desktopWindowTitle } from '../../../src/gettingStarted.js';
import { findProjectRoot } from '../../../src/project.js';

// --- paths -----------------------------------------------------------------

// __dirname at runtime: <ottoline>/desktop/out/main
const OTTOLINE_ROOT = resolve(__dirname, '..', '..', '..'); // tools/ottoline
const OTTO_HOME = resolve(OTTOLINE_ROOT, '..', '..'); // otto repo root
const TUI_ENTRY = join(OTTOLINE_ROOT, 'dist', 'index.js');
let projectDir = process.env.OTTOLINE_PROJECT || OTTO_HOME;
let ctrlSock = '';
let spawnCount = 0;
let ptySize = { cols: 100, rows: 30 };

function preloadPath(): string {
  const mjs = join(__dirname, '..', 'preload', 'index.mjs');
  const cjs = join(__dirname, '..', 'preload', 'index.js');
  return fs.existsSync(mjs) ? mjs : cjs;
}

// --- state -----------------------------------------------------------------

let win: BrowserWindow | null = null;
let pty: IPty | null = null;
let ctrl: net.Socket | null = null;
const ctrlQueue: string[] = [];

// ⌘K chord-leader state (for the optional Sublime-style sequence).
let leader = false;
let leaderTimer: ReturnType<typeof setTimeout> | null = null;

// --- control socket (delivers ⌘ chords to the TUI, off the TTY) ------------

function flushCtrl(): void {
  if (!ctrl) return;
  while (ctrlQueue.length) ctrl.write(ctrlQueue.shift()!);
}

function connectCtrl(sockPath: string, attempt = 0): void {
  if (sockPath !== ctrlSock) return;
  const sock = net.connect(sockPath);
  sock.setEncoding('utf8');
  let buf = '';
  sock.on('connect', () => {
    if (sockPath !== ctrlSock) {
      sock.destroy();
      return;
    }
    ctrl = sock;
    flushCtrl();
  });
  sock.on('data', (chunk: string) => {
    buf += chunk;
    let nl: number;
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (line) handleTuiRequest(line);
    }
  });
  sock.on('error', () => {
    sock.destroy();
    if (attempt < 100) setTimeout(() => connectCtrl(sockPath, attempt + 1), 100);
  });
  sock.on('close', () => {
    if (ctrl === sock) ctrl = null;
  });
}

function handleTuiRequest(line: string): void {
  let msg: { type?: unknown; dir?: unknown };
  try {
    msg = JSON.parse(line);
  } catch {
    return;
  }
  if (msg.type === 'switch-project' && typeof msg.dir === 'string') switchProject(msg.dir);
}

/** Restart the console in this window against another Otto project. */
function switchProject(dir: string): void {
  const target = resolve(dir);
  try {
    if (!fs.statSync(target).isDirectory()) return;
  } catch {
    return;
  }
  projectDir = target;
  const old = pty;
  pty = null;
  ctrl?.destroy();
  ctrl = null;
  ctrlQueue.length = 0;
  old?.kill();
  win?.setTitle(connectionTitle());
  win?.webContents.send('pty:data', '\x1bc');
  startPty();
}

function sendVkey(action: string): void {
  ctrlQueue.push(JSON.stringify({ type: 'vkey', action }) + '\n');
  flushCtrl();
}

// --- PTY <-> renderer bridge ----------------------------------------------

function startPty(): void {
  if (!fs.existsSync(TUI_ENTRY)) {
    win?.webContents.send(
      'pty:data',
      `\r\n\x1b[31mottoline is not built.\x1b[0m Run: cd ${OTTOLINE_ROOT} && npm run build\r\n`,
    );
    return;
  }
  spawnCount += 1;
  ctrlSock = join(os.tmpdir(), `ottoline-${process.pid}-${spawnCount}.sock`);
  const child = ptySpawn(process.execPath, [TUI_ENTRY, projectDir], {
    name: 'xterm-256color',
    cols: ptySize.cols,
    rows: ptySize.rows,
    cwd: projectDir,
    env: {
      ...process.env,
      // Run Electron's bundled Node as a plain Node interpreter for the child.
      ELECTRON_RUN_AS_NODE: '1',
      OTTO_HOME,
      OTTOLINE_GUI: '1',
      OTTOLINE_CTRL_SOCK: ctrlSock,
      TERM: 'xterm-256color',
    },
  });
  pty = child;
  child.onData((d) => {
    if (pty === child) win?.webContents.send('pty:data', d);
  });
  child.onExit(() => {
    if (pty !== child) return;
    win?.webContents.send('pty:data', '\r\n\x1b[90m[ottoline exited]\x1b[0m\r\n');
    pty = null;
  });
  connectCtrl(ctrlSock);
}

ipcMain.on('pty:write', (_e, data: string) => pty?.write(data));
ipcMain.on('pty:resize', (_e, size: { cols: number; rows: number }) => {
  ptySize = { cols: Math.max(1, size.cols | 0), rows: Math.max(1, size.rows | 0) };
  try {
    pty?.resize(ptySize.cols, ptySize.rows);
  } catch {
    /* resize can race shutdown */
  }
});
ipcMain.handle('clipboard:read', () => clipboard.readText());
ipcMain.handle('clipboard:write', (_e, text: string) => clipboard.writeText(text ?? ''));

// --- menu (owns ⌘ shortcuts) ----------------------------------------------

function toRenderer(action: string): void {
  win?.webContents.send('menu', action);
}

function buildMenu(): void {
  const template: MenuItemConstructorOptions[] = [
    { role: 'appMenu' },
    {
      label: 'Edit',
      submenu: [
        // Copy/Cut need the on-screen xterm selection, so they live in the
        // renderer. Paste goes over the control socket instead: the TUI reads
        // the system clipboard and inserts directly, so we never depend on Ink
        // re-parsing a bracketed-paste byte sequence out of the raw TTY.
        { label: 'Copy', accelerator: 'CommandOrControl+C', click: () => toRenderer('copy') },
        { label: 'Cut', accelerator: 'CommandOrControl+X', click: () => toRenderer('cut') },
        { label: 'Paste', accelerator: 'CommandOrControl+V', click: () => sendVkey('paste') },
        { type: 'separator' },
        // macOS line selection on the command line (delivered off the TTY).
        {
          label: 'Select to Line Start',
          accelerator: 'CommandOrControl+Shift+Left',
          click: () => sendVkey('select-to-line-start'),
        },
        {
          label: 'Select to Line End',
          accelerator: 'CommandOrControl+Shift+Right',
          click: () => sendVkey('select-to-line-end'),
        },
        { type: 'separator' },
        { label: 'Save', accelerator: 'CommandOrControl+S', click: () => sendVkey('save') },
        {
          label: 'UPPERCASE Selection',
          accelerator: 'CommandOrControl+Shift+U',
          click: () => sendVkey('uppercase'),
        },
        {
          label: 'lowercase Selection',
          accelerator: 'CommandOrControl+Shift+L',
          click: () => sendVkey('lowercase'),
        },
        { type: 'separator' },
        {
          label: 'Copy Last Response',
          accelerator: 'CommandOrControl+Shift+C',
          click: () => sendVkey('copy-last'),
        },
        { label: 'Clear Console', accelerator: 'CommandOrControl+Shift+K', click: () => sendVkey('clear') },
      ],
    },
    { role: 'windowMenu' },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// Optional Sublime-style chord leader: ⌘K then U / L. Menu accelerators can't
// express two-stroke chords, so we intercept at the input layer.
function installChordLeader(w: BrowserWindow): void {
  const clearLeader = (): void => {
    leader = false;
    if (leaderTimer) {
      clearTimeout(leaderTimer);
      leaderTimer = null;
    }
  };
  w.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const key = (input.key || '').toLowerCase();
    if (leader) {
      if (key === 'u' || key === 'l') {
        event.preventDefault();
        sendVkey(key === 'u' ? 'uppercase' : 'lowercase');
      }
      clearLeader();
      return;
    }
    // ⌘K (without Shift — ⌘⇧K is the menu's Clear Console) starts the chord.
    if (input.meta && !input.shift && key === 'k') {
      event.preventDefault();
      leader = true;
      leaderTimer = setTimeout(clearLeader, 1500);
    }
  });
}

// --- window / app lifecycle ------------------------------------------------

function connectionTitle(): string {
  const project = findProjectRoot(projectDir);
  const config = loadConfig(project.root);
  const snap = inspectConnection({
    projectRoot: project.root,
    projectName: project.name,
    configured: project.configured,
    cursorApiKey: Boolean(config.cursorApiKey),
    engineConnected: false,
    mode: 'desktop',
    ottolineRoot: OTTOLINE_ROOT,
  });
  return desktopWindowTitle(snap);
}

function createWindow(): void {
  win = new BrowserWindow({
    width: 980,
    height: 640,
    title: connectionTitle(),
    backgroundColor: '#1e1e1e',
    webPreferences: {
      preload: preloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  const devUrl = process.env.ELECTRON_RENDERER_URL;
  if (devUrl) win.loadURL(devUrl);
  else win.loadFile(join(__dirname, '..', 'renderer', 'index.html'));

  installChordLeader(win);
  win.on('page-title-updated', (e) => e.preventDefault());
  win.webContents.on('did-finish-load', () => startPty());
  win.on('closed', () => {
    win = null;
  });
}

app.whenReady().then(() => {
  buildMenu();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  pty?.kill();
  try {
    if (ctrlSock && fs.existsSync(ctrlSock)) fs.unlinkSync(ctrlSock);
  } catch {
    /* ignore */
  }
  app.quit();
});
