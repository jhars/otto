/**
 * How an OttoLine session is tied to a Cursor project.
 *
 * Properly connected means the project directory exists, the Cursor application
 * can be reached, and a Cursor agent key is set. In the terminal that also
 * requires `:connect` to have opened the project in Cursor. The desktop window
 * uses the same checks as confirmation that the graphical app is up.
 */
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface ConnectionSnapshot {
  mode: 'terminal' | 'desktop';
  projectRoot: string;
  projectName: string;
  projectExists: boolean;
  /** True when otto.config.json was found for this project. */
  configured: boolean;
  cursorCli: boolean;
  /** macOS Cursor.app (or a Windows install) was found on disk. */
  cursorApp: boolean;
  cursorReachable: boolean;
  cursorApiKey: boolean;
  engineConnected: boolean;
  desktopInstalled: boolean;
  /** `:connect` opened this session's project in Cursor. */
  openedInCursor: boolean;
  openFailed: boolean;
  openDetail?: string;
  ottolineRoot: string;
  properlyConnected: boolean;
}

export interface OpenProjectResult {
  ok: boolean;
  method: 'cursor-cli' | 'os' | 'none';
  detail?: string;
}

const KNOWN_CURSOR_BINS = ['/usr/local/bin/cursor', '/opt/homebrew/bin/cursor'];

/** Directory of the ottoline package (parent of `src/` or of bundled `dist/`). */
export function defaultOttolineRoot(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(here, '..');
}

/** Apply the result of `openProjectInCursor` to a snapshot and recompute connection. */
export function markOpened(s: ConnectionSnapshot, opened: OpenProjectResult): ConnectionSnapshot {
  return finalizeConnection({
    ...withoutDerived(s),
    openedInCursor: opened.ok,
    openFailed: !opened.ok,
    openDetail: opened.detail,
    cursorCli: opened.method === 'cursor-cli' ? true : s.cursorCli,
    cursorApp: opened.method === 'os' ? true : s.cursorApp,
  });
}

function withoutDerived(
  s: ConnectionSnapshot,
): Omit<ConnectionSnapshot, 'properlyConnected' | 'cursorReachable'> {
  const { properlyConnected: _connected, cursorReachable: _reachable, ...rest } = s;
  return rest;
}

export function finalizeConnection(
  s: Omit<ConnectionSnapshot, 'properlyConnected' | 'cursorReachable'>,
): ConnectionSnapshot {
  const cursorReachable = s.cursorCli || s.cursorApp;
  const base = s.projectExists && cursorReachable && s.cursorApiKey && !s.openFailed;
  const properlyConnected = s.mode === 'desktop' ? base : base && s.openedInCursor;
  return { ...s, cursorReachable, properlyConnected };
}

export function inspectConnection(opts: {
  projectRoot: string;
  projectName: string;
  configured: boolean;
  cursorApiKey: boolean;
  engineConnected: boolean;
  mode: 'terminal' | 'desktop';
  openedInCursor?: boolean;
  openFailed?: boolean;
  openDetail?: string;
  ottolineRoot?: string;
}): ConnectionSnapshot {
  const ottolineRoot = opts.ottolineRoot ?? defaultOttolineRoot();
  return finalizeConnection({
    mode: opts.mode,
    projectRoot: opts.projectRoot,
    projectName: opts.projectName,
    projectExists: isDir(opts.projectRoot),
    configured: opts.configured,
    cursorCli: cursorCliPath() !== null,
    cursorApp: cursorAppInstalled(),
    cursorApiKey: opts.cursorApiKey,
    engineConnected: opts.engineConnected,
    desktopInstalled: fs.existsSync(path.join(ottolineRoot, 'desktop', 'node_modules', 'electron')),
    openedInCursor: opts.openedInCursor ?? false,
    openFailed: opts.openFailed ?? false,
    openDetail: opts.openDetail,
    ottolineRoot,
  });
}

/** Resolve `:connect` argument against the session root. Empty means the session root. */
export function resolveConnectTarget(
  arg: string | undefined,
  sessionRoot: string,
): { ok: true; dir: string; sameSession: boolean } | { ok: false; detail: string } {
  const trimmed = arg?.trim();
  const dir = path.resolve(trimmed ? trimmed : sessionRoot);
  if (!isDir(dir)) {
    return {
      ok: false,
      detail: fs.existsSync(dir) ? `not a directory: ${dir}` : `no such directory: ${dir}`,
    };
  }
  return { ok: true, dir, sameSession: path.resolve(dir) === path.resolve(sessionRoot) };
}

/** Open `target` in the Cursor application. Prefers the `cursor` command. */
export async function openProjectInCursor(target: string): Promise<OpenProjectResult> {
  const bin = cursorCliPath();
  if (bin) {
    const via = await spawnDetached(bin, [target]);
    if (via.ok) return { ok: true, method: 'cursor-cli' };
    const osOpen = await openWithOs(target);
    if (osOpen.ok) return { ok: true, method: 'os', detail: via.detail };
    return { ok: false, method: 'none', detail: via.detail || osOpen.detail };
  }
  const osOpen = await openWithOs(target);
  if (osOpen.ok) return { ok: true, method: 'os' };
  return { ok: false, method: 'none', detail: osOpen.detail ?? 'Cursor application was not found' };
}

export function cursorCliPath(): string | null {
  const probe = process.platform === 'win32' ? 'where' : 'which';
  try {
    const res = spawnSync(probe, ['cursor'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const line =
      res.status === 0
        ? res.stdout
            .split(/\r?\n/)
            .map((s) => s.trim())
            .find(Boolean)
        : undefined;
    if (line) return line;
  } catch {
    /* probe missing */
  }
  if (process.platform !== 'win32') {
    for (const p of KNOWN_CURSOR_BINS) if (fs.existsSync(p)) return p;
  }
  return null;
}

function cursorAppInstalled(): boolean {
  if (process.platform === 'darwin') {
    return ['/Applications/Cursor.app', path.join(os.homedir(), 'Applications', 'Cursor.app')].some((p) =>
      fs.existsSync(p),
    );
  }
  if (process.platform === 'win32') {
    const local = process.env.LOCALAPPDATA;
    return Boolean(local && fs.existsSync(path.join(local, 'Programs', 'cursor', 'Cursor.exe')));
  }
  return false;
}

function openWithOs(target: string): Promise<{ ok: boolean; detail?: string }> {
  if (process.platform === 'darwin') return spawnDetached('open', ['-a', 'Cursor', target]);
  if (process.platform === 'win32') return spawnDetached('cmd', ['/c', 'start', '', 'cursor', target]);
  return spawnDetached('xdg-open', [target]);
}

function spawnDetached(command: string, args: string[]): Promise<{ ok: boolean; detail?: string }> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean, detail?: string) => {
      if (settled) return;
      settled = true;
      resolve({ ok, detail });
    };
    let child: ChildProcess;
    try {
      child = spawn(command, args, { stdio: 'ignore', detached: true });
    } catch (e) {
      finish(false, String(e));
      return;
    }
    child.on('error', (e) => finish(false, (e as NodeJS.ErrnoException).code || String(e)));
    child.on('exit', (code) => {
      if (code === 0) finish(true);
      else if (code !== null) finish(false, `exit ${code}`);
    });
    child.unref();
    setTimeout(() => finish(true), 500);
  });
}

function isDir(p: string): boolean {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}
