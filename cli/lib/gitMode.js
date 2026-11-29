/**
 * gitMode.js — apply and resolve the project's git strategy.
 *
 *   universal : one git repo at the project root; a single root .gitignore.
 *   per-app   : an independent git repo inside each app dir (server/<app>,
 *               client/<app>, webApps/<app>); each gets its own .gitignore; the
 *               root .gitignore lists the app dirs so a root repo (if any) does
 *               not swallow the nested repos.
 *
 * The mode is chosen once at `otto init` (the user noted per-app has
 * complications) and persisted to otto.config.json `git.mode`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

export const GIT_MODES = ['universal', 'per-app', 'linked'];

const BASE_IGNORE = [
  'node_modules/',
  '.expo/',
  'dist/',
  'build/',
  '.env',
  '*.local',
  'ios/',
  'android/',
  '.DS_Store',
  'coverage/',
  '.otto/events.log',
  '.otto/command-allow.json',
];

function gitInit(dir) {
  fs.mkdirSync(dir, { recursive: true });
  // Skip if already a repo.
  if (fs.existsSync(path.join(dir, '.git'))) return { dir, skipped: true };
  try {
    execSync('git init', { cwd: dir, stdio: 'ignore' });
    return { dir, initialized: true };
  } catch (e) {
    return { dir, error: e.message };
  }
}

function writeIgnore(dir, lines) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, '.gitignore'), lines.join('\n') + '\n');
}

/** True if `abs` is a symbolic link (does not follow it). */
function isSymlink(abs) {
  try {
    return fs.lstatSync(abs).isSymbolicLink();
  } catch {
    return false;
  }
}

/**
 * True if `dir` lives inside `projectDir`. Absolute-path linked roles point OUTSIDE
 * the tree, so there is no in-tree artifact for git to track and nothing to ignore.
 * @param {string} projectDir
 * @param {string} dir  repo-relative or absolute
 */
function isInTree(projectDir, dir) {
  const rel = path.isAbsolute(dir) ? path.relative(projectDir, dir) : dir;
  return !!rel && !rel.startsWith('..') && !path.isAbsolute(rel);
}

/**
 * Ensure a linked (external) app dir is listed in the project root .gitignore so
 * a universal root repo does not track the symlink / swallow the linked repo.
 * @returns {boolean} true if a line was added.
 */
export function ensureLinkedDirIgnored(projectDir, dir) {
  // Bare path (no trailing slash) so the pattern also matches the symlink itself,
  // not just a real directory — the linked slot is a symlink git would otherwise
  // track (embedding a machine-specific absolute path).
  const rel = String(dir || '').replace(/\/$/, '');
  if (!rel) return false;
  // Absolute-path (config-only) linked roles live outside the tree: no symlink is
  // written into the project, so there is nothing for git to track or ignore.
  if (!isInTree(path.resolve(projectDir), rel)) return false;
  const ignorePath = path.join(projectDir, '.gitignore');
  let current = '';
  try { current = fs.readFileSync(ignorePath, 'utf8'); } catch { /* none yet */ }
  const lines = current.split('\n');
  if (lines.some((l) => l.trim() === rel || l.trim() === `${rel}/`)) return false;
  const header = '# otto: linked (external) repos own their own history';
  const additions = [];
  if (!lines.some((l) => l.trim() === header)) additions.push(header);
  additions.push(rel);
  const next = (current && !current.endsWith('\n') ? current + '\n' : current) + additions.join('\n') + '\n';
  fs.mkdirSync(projectDir, { recursive: true });
  fs.writeFileSync(ignorePath, next);
  return true;
}

/**
 * Apply the chosen git mode.
 * @param {string} projectDir
 * @param {'universal'|'per-app'} mode
 * @param {string[]} appDirs - repo-relative app directories (only used for per-app)
 * @param {object} [opts]
 * @param {string[]} [opts.linkedDirs] - repo-relative dirs that are linked external
 *        repos; these already own a `.git`, so otto never re-inits them or writes a
 *        `.gitignore` into them, and always lists them in the root `.gitignore`.
 * @returns {{ mode:string, repos:string[], notes:string[] }}
 */
export function applyGitMode(projectDir, mode, appDirs = [], opts = {}) {
  const repos = [];
  const notes = [];
  const linked = new Set((opts.linkedDirs || []).filter(Boolean));
  const isLinked = (rel) => linked.has(rel) || isSymlink(path.join(projectDir, rel));

  if (mode === 'universal') {
    const r = gitInit(projectDir);
    if (r.initialized) repos.push('.');
    // Only symlinked (in-tree) linked dirs need ignoring; absolute-path roles are
    // out-of-tree config references with no artifact for the root repo to track.
    const linkedHere = appDirs.filter((d) => d && isLinked(d) && isInTree(projectDir, d));
    const ignore = [...BASE_IGNORE];
    if (linkedHere.length) {
      // Bare paths (no trailing slash) so the symlink itself is ignored too.
      ignore.push('', '# otto: linked (external) repos own their own history', ...linkedHere.map((d) => d.replace(/\/$/, '')));
    }
    writeIgnore(projectDir, ignore);
    notes.push('universal: one repo at the project root versions every app together.');
    if (linkedHere.length) notes.push(`Linked (external) apps are gitignored at the root: ${linkedHere.join(', ')}.`);
    return { mode, repos, notes };
  }

  if (mode === 'per-app') {
    const cleanDirs = appDirs.filter(Boolean);
    for (const rel of cleanDirs) {
      // Linked repos already have their own .git — never init or overwrite it.
      if (isLinked(rel)) {
        repos.push(`${rel} (linked)`);
        continue;
      }
      const abs = path.join(projectDir, rel);
      const r = gitInit(abs);
      if (r.initialized || r.skipped) repos.push(rel);
      writeIgnore(abs, BASE_IGNORE);
    }
    // Root .gitignore excludes the nested app repos to avoid nested-repo confusion.
    // Linked (symlink) dirs use a bare path so the symlink itself is ignored;
    // real nested dirs use a trailing slash.
    const rootIgnore = [
      '# per-app git mode: each app owns its own repo (ignored here)',
      ...cleanDirs
        .filter((d) => isInTree(projectDir, d))
        .map((d) => (isLinked(d) ? d.replace(/\/$/, '') : d.replace(/\/?$/, '/'))),
      '',
      '.DS_Store',
      '.otto/events.log',
      '.otto/command-allow.json',
    ];
    writeIgnore(projectDir, rootIgnore);
    notes.push('per-app: each app directory is its own git repo.');
    notes.push('The root is intentionally NOT a git repo; its .gitignore lists app dirs.');
    notes.push('Tradeoff: cross-app changes require commits in each app repo (see OTTO_GIT_MODES.md).');
    return { mode, repos, notes };
  }

  if (mode === 'linked') {
    // Every app is a pre-existing, self-owned repo attached in place. Otto never
    // runs git init or writes a .gitignore into a linked repo, and the root is
    // intentionally not a repo (its .gitignore lists the linked app dirs).
    const cleanDirs = appDirs.filter(Boolean);
    for (const rel of cleanDirs) repos.push(`${rel} (linked)`);
    const rootIgnore = [
      '# linked git mode: each app is a pre-existing repo attached in place (ignored here)',
      // Linked (symlink) dirs use a bare path so the symlink itself is ignored.
      // Absolute-path (config-only) roles live outside the tree — nothing to ignore.
      ...cleanDirs
        .filter((d) => isInTree(projectDir, d))
        .map((d) => (isLinked(d) ? d.replace(/\/$/, '') : d.replace(/\/?$/, '/'))),
      '',
      '.DS_Store',
      '.otto/events.log',
      '.otto/command-allow.json',
    ];
    writeIgnore(projectDir, rootIgnore);
    notes.push('linked: each app is a pre-existing repo attached in place; it keeps its own git.');
    notes.push('The root is intentionally NOT a git repo; its .gitignore lists the linked app dirs.');
    notes.push('Otto never re-inits or writes into a linked repo (see OTTO_GIT_MODES.md).');
    return { mode, repos, notes };
  }

  throw new Error(`Unknown git mode "${mode}". Expected one of: ${GIT_MODES.join(', ')}`);
}

/**
 * Resolve which repositories a commit-style command should operate on, given a
 * loaded otto config. `otto-git-commit` uses this to act at the root (universal)
 * or per app dir (per-app).
 * @param {object} config - parsed otto.config.json (with optional `apps`/`roles`)
 * @param {string} repoRoot
 * @returns {{ mode:string, targets:string[] }} targets are absolute dirs
 */
export function resolveGitTargets(config, repoRoot) {
  const mode = config?.git?.mode || 'universal';
  // per-app and linked both commit inside each app dir (linked dirs resolve to a
  // .git through their symlink); the root is not a repo in either mode.
  if (mode === 'per-app' || mode === 'linked') {
    const dirs = collectAppDirs(config);
    const targets = dirs.map((d) => path.resolve(repoRoot, d)).filter((d) => fs.existsSync(path.join(d, '.git')));
    return { mode, targets: targets.length ? targets : [repoRoot] };
  }
  return { mode, targets: [repoRoot] };
}

/** Gather app directories from config.apps (preferred) or config.roles (fallback). */
export function collectAppDirs(config) {
  const dirs = new Set();
  if (config?.apps && typeof config.apps === 'object') {
    for (const list of Object.values(config.apps)) {
      if (!Array.isArray(list)) continue;
      for (const app of list) {
        if (app && app.dir) dirs.add(app.dir);
      }
    }
  }
  if (dirs.size === 0 && config?.roles && typeof config.roles === 'object') {
    for (const rel of Object.values(config.roles)) {
      if (typeof rel === 'string') dirs.add(rel);
    }
  }
  return [...dirs];
}
