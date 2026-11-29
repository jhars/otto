/**
 * otto open — open this otto project in a Cursor IDE window.
 *
 * Resolves the otto project root (walks up for otto.config.json, else uses the
 * given/current dir) and opens it in Cursor. Prefers the `cursor` CLI; falls
 * back to the OS "open the app with this folder" affordance so it still works
 * when the `cursor` shell command isn't installed.
 *
 * Usage:
 *   otto open                 # open the current otto project
 *   otto open /path/to/repo   # open a specific project
 *   otto open --reuse         # reuse the current window instead of a new one
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { banner, ok, info, warn, fail, c } from '../lib/ui.js';

/** Walk up from startDir looking for otto.config.json; return its directory. */
function findRepoRoot(startDir) {
  let dir = path.resolve(startDir || process.cwd());
  const root = path.parse(dir).root;
  while (true) {
    if (fs.existsSync(path.join(dir, 'otto.config.json'))) return dir;
    if (dir === root) return null;
    dir = path.dirname(dir);
  }
}

/** True when the `cursor` CLI is resolvable on PATH. */
function hasCursorCli() {
  const probe = process.platform === 'win32' ? 'where' : 'which';
  const res = spawnSync(probe, ['cursor'], { stdio: 'ignore' });
  return res.status === 0;
}

/** Open `target` via the OS default handler (fallback when no `cursor` CLI). */
function openWithOS(target) {
  const platform = process.platform;
  // Prefer launching the Cursor app explicitly where the OS supports it.
  if (platform === 'darwin') return spawnSync('open', ['-a', 'Cursor', target], { stdio: 'ignore' }).status === 0;
  if (platform === 'win32') return spawnSync('cmd', ['/c', 'start', '', 'cursor', target], { stdio: 'ignore' }).status === 0;
  return spawnSync('xdg-open', [target], { stdio: 'ignore' }).status === 0;
}

export async function runOpen(argv, { ottoHome } = {}) {
  const flags = new Set(argv.filter((a) => a.startsWith('--')));
  const dirArg = argv.find((a) => !a.startsWith('--'));
  const reuse = flags.has('--reuse') || flags.has('-r');

  banner('otto open', 'open this project in a Cursor IDE window');

  const repoRoot = findRepoRoot(dirArg);
  const target = repoRoot || path.resolve(dirArg || process.cwd());

  if (!repoRoot) {
    warn('no otto.config.json found above the target; opening the directory as-is.');
  }
  info(`project: ${target}`);

  if (hasCursorCli()) {
    const cursorArgs = reuse ? ['--reuse-window', target] : [target];
    const child = spawn('cursor', cursorArgs, { stdio: 'ignore', detached: true });
    child.on('error', () => {
      if (openWithOS(target)) ok(`opened ${c.bold(path.basename(target))} in Cursor`);
      else fail('could not launch Cursor (install the `cursor` shell command from Cursor → Command Palette → "Install \'cursor\' command")');
    });
    child.unref();
    ok(`opened ${c.bold(path.basename(target))} in Cursor${reuse ? ' (reused window)' : ''}`);
    return 0;
  }

  if (openWithOS(target)) {
    ok(`opened ${c.bold(path.basename(target))} in Cursor`);
    return 0;
  }

  fail('could not find Cursor. Install the `cursor` shell command via Cursor → Command Palette → "Install \'cursor\' command", then retry.');
  return 1;
}
