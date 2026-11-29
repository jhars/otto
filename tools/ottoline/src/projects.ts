/**
 * Discover Otto projects on this machine: directories that contain an
 * `otto.config.json`, i.e. projects bound to an Otto framework install.
 *
 * Search roots come from `OTTOLINE_PROJECT_ROOTS` (path-delimited) when set,
 * otherwise the usual development folders under the home directory. The scan
 * never follows symlinks and never descends into a found project.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export interface OttoProjectEntry {
  root: string;
  name: string;
  /** The project is the Otto framework install itself (has `root/engine`). */
  isFramework: boolean;
  /** The project this OttoLine session is bound to. */
  isSession: boolean;
}

export interface DiscoverOptions {
  sessionRoot: string;
  /** Otto framework root, always listed when it holds an otto.config.json. */
  ottoHome?: string | null;
  roots?: string[];
  maxDepth?: number;
}

const DEFAULT_ROOT_NAMES = [
  'dev',
  'Developer',
  'Projects',
  'projects',
  'code',
  'Code',
  'src',
  'repos',
  'workspace',
  'Documents',
  'Desktop',
];

const SKIP_DIRS = new Set([
  'node_modules',
  'Library',
  'Applications',
  'Pictures',
  'Music',
  'Movies',
  'dist',
  'build',
  'out',
  'vendor',
  'Pods',
  'target',
  'venv',
]);

const MAX_DIRS_VISITED = 20000;

export function defaultSearchRoots(): string[] {
  const env = process.env.OTTOLINE_PROJECT_ROOTS;
  if (env) {
    return env
      .split(path.delimiter)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => path.resolve(p.replace(/^~(?=$|\/)/, os.homedir())));
  }
  const home = os.homedir();
  return DEFAULT_ROOT_NAMES.map((n) => path.join(home, n));
}

export async function discoverOttoProjects(opts: DiscoverOptions): Promise<OttoProjectEntry[]> {
  const maxDepth = opts.maxDepth ?? 4;
  const found = new Map<string, string>();
  let visited = 0;

  const addIfProject = async (dir: string): Promise<boolean> => {
    if (!(await exists(path.join(dir, 'otto.config.json')))) return false;
    const real = await realpathSafe(dir);
    if (!found.has(real)) found.set(real, dir);
    return true;
  };

  for (const extra of [opts.sessionRoot, opts.ottoHome]) {
    if (extra) await addIfProject(path.resolve(extra));
  }

  const queue: Array<{ dir: string; depth: number }> = [];
  for (const r of opts.roots ?? defaultSearchRoots()) {
    if (await isDir(r)) queue.push({ dir: path.resolve(r), depth: 0 });
  }

  while (queue.length && visited < MAX_DIRS_VISITED) {
    const { dir, depth } = queue.shift()!;
    visited += 1;
    if (await addIfProject(dir)) continue;
    if (depth >= maxDepth) continue;
    let children: fs.Dirent[];
    try {
      children = await fs.promises.readdir(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const c of children) {
      if (!c.isDirectory()) continue;
      if (c.name.startsWith('.') || SKIP_DIRS.has(c.name)) continue;
      queue.push({ dir: path.join(dir, c.name), depth: depth + 1 });
    }
  }

  const sessionReal = await realpathSafe(path.resolve(opts.sessionRoot));
  const entries: OttoProjectEntry[] = [];
  for (const [real, dir] of found) {
    entries.push({
      root: dir,
      name: await projectName(dir),
      isFramework: await exists(path.join(dir, 'root', 'engine', 'src', 'index.js')),
      isSession: real === sessionReal,
    });
  }
  entries.sort((a, b) => {
    if (a.isSession !== b.isSession) return a.isSession ? -1 : 1;
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) || a.root.localeCompare(b.root);
  });
  return entries;
}

/** Case-insensitive match on project name or path; every space-separated term must match. */
export function filterProjects(entries: OttoProjectEntry[], query: string): OttoProjectEntry[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return entries;
  return entries.filter((e) => {
    const hay = `${e.name} ${e.root}`.toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
}

export function tildePath(p: string): string {
  const home = os.homedir();
  return p === home || p.startsWith(home + path.sep) ? `~${p.slice(home.length)}` : p;
}

async function projectName(dir: string): Promise<string> {
  try {
    const cfg = JSON.parse(await fs.promises.readFile(path.join(dir, 'otto.config.json'), 'utf8')) as {
      projectName?: unknown;
    };
    if (typeof cfg.projectName === 'string' && cfg.projectName.trim()) return cfg.projectName.trim();
  } catch {
    /* unreadable config: fall back to the folder name */
  }
  return path.basename(dir);
}

async function exists(p: string): Promise<boolean> {
  try {
    await fs.promises.access(p);
    return true;
  } catch {
    return false;
  }
}

async function isDir(p: string): Promise<boolean> {
  try {
    return (await fs.promises.stat(p)).isDirectory();
  } catch {
    return false;
  }
}

async function realpathSafe(p: string): Promise<string> {
  try {
    return await fs.promises.realpath(p);
  } catch {
    return p;
  }
}
