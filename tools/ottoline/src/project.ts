/**
 * Otto project discovery and otto-engine resolution.
 *
 * ottoline runs *inside* an Otto project (the cwd / passed dir), and reaches
 * the otto-engine MCP server that lives in the surrounding otto repo
 * (`<ottoRoot>/root/engine/src/index.js`).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface ProjectInfo {
  /** Resolved Otto project root (dir containing otto.config.json, or the start dir). */
  root: string;
  /** True when an otto.config.json was found. */
  configured: boolean;
  /** Project name from config, or the folder basename. */
  name: string;
  /** Active pattern / stack code, when configured. */
  activePattern: string | null;
}

const ENGINE_REL = path.join('root', 'engine', 'src', 'index.js');

function readJsonSafe(p: string): Record<string, unknown> | null {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8')) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Walk up from `startDir` looking for otto.config.json. */
export function findProjectRoot(startDir: string): ProjectInfo {
  let dir = path.resolve(startDir);
  const { root } = path.parse(dir);
  for (;;) {
    const cfgPath = path.join(dir, 'otto.config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = readJsonSafe(cfgPath) ?? {};
      return {
        root: dir,
        configured: true,
        name: (cfg.projectName as string) || path.basename(dir),
        activePattern: (cfg.activePattern as string) || (cfg.activeBranch as string) || (cfg.stackCode as string) || null,
      };
    }
    if (dir === root) break;
    dir = path.dirname(dir);
  }
  const resolved = path.resolve(startDir);
  return { root: resolved, configured: false, name: path.basename(resolved), activePattern: null };
}

/**
 * Resolve the otto-engine entry (`root/engine/src/index.js`).
 *
 * Order: `OTTO_HOME` env, then walk up from this module's own location (works
 * in both dev `src/` and bundled `dist/`), then walk up from the project root.
 * Returns null if the engine cannot be located.
 */
export function resolveOttoEngineEntry(projectRoot?: string): string | null {
  const candidates: string[] = [];

  if (process.env.OTTO_HOME) {
    candidates.push(path.join(process.env.OTTO_HOME, ENGINE_REL));
  }

  const here = path.dirname(fileURLToPath(import.meta.url));
  for (const base of walkUp(here)) {
    candidates.push(path.join(base, ENGINE_REL));
  }
  if (projectRoot) {
    for (const base of walkUp(projectRoot)) {
      candidates.push(path.join(base, ENGINE_REL));
    }
  }

  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

function* walkUp(startDir: string): Generator<string> {
  let dir = path.resolve(startDir);
  const { root } = path.parse(dir);
  for (;;) {
    yield dir;
    if (dir === root) return;
    dir = path.dirname(dir);
  }
}

/** The otto repo root (parent of `root/engine/...`), if the engine was found. */
export function ottoHomeFromEngine(enginePath: string | null): string | null {
  if (!enginePath) return null;
  // <home>/root/engine/src/index.js -> <home>
  return path.resolve(path.dirname(enginePath), '..', '..', '..');
}
