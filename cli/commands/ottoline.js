/**
 * otto ottoline [dir] [-- …flags] — launch the OttoLine unified agent console
 * (AI agent + text editor + shell) against an otto project.
 *
 * Resolves the ottoline bundle in this otto repo (building it on first run if
 * needed) and execs it with OTTO_HOME set so the otto-engine MCP server is
 * reachable even when the project lives outside the repo. The first non-flag
 * argument is the project directory (default: cwd); remaining args pass through
 * to ottoline (e.g. `--version`).
 */
import path from 'node:path';
import { spawn } from 'node:child_process';
import { warn, info } from '../lib/ui.js';
import { ottolinePaths, ottolineInstalled, ottolineBuilt, buildOttoline } from '../lib/ottoline.js';

export async function runOttoline(argv, { ottoHome }) {
  // First non-flag arg = project dir; everything else passes through to ottoline.
  const passthrough = [];
  let dirArg = null;
  for (const a of argv) {
    if (dirArg === null && !a.startsWith('-')) dirArg = a;
    else passthrough.push(a);
  }
  const projectDir = path.resolve(process.cwd(), dirArg || '.');
  const { pkgDir, entry } = ottolinePaths(ottoHome);

  if (!ottolineInstalled(ottoHome)) {
    warn(`ottoline package not found at ${pkgDir}`);
    info('this otto repo does not ship the ottoline tool.');
    return 1;
  }

  if (!ottolineBuilt(ottoHome)) {
    info('building ottoline (first run)…');
    const r = buildOttoline(ottoHome);
    if (!r.ok) {
      warn(`ottoline ${r.step} failed (exit ${r.status})`);
      return 1;
    }
  }

  return new Promise((resolve) => {
    const child = spawn('node', [entry, projectDir, ...passthrough], {
      stdio: 'inherit',
      env: { ...process.env, OTTO_HOME: ottoHome },
    });
    child.on('close', (code) => resolve(code ?? 0));
    child.on('error', (err) => {
      warn(`failed to launch ottoline: ${err.message}`);
      resolve(1);
    });
  });
}
