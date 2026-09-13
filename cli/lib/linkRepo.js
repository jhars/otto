/**
 * linkRepo.js — link a pre-existing project folder into an otto role slot
 * WITHOUT moving or copying the original code.
 *
 * There are two link mechanisms; otto INFERS which one to use (see
 * `inferLinkMechanism`) — the user is never asked:
 *
 *   - 'symlink'  : a filesystem symlink materializes the slot on disk
 *                  (`server/<name>` → `/abs/path/to/repo`). The taxonomy layout
 *                  physically exists and tools that walk the tree see the app in
 *                  place. `roles.<role>` stays repo-relative (`server/<name>`).
 *   - 'absolute' : no on-disk symlink; the slot is a pure config reference and
 *                  `roles.<role>` holds the target's absolute path. Nothing
 *                  machine-specific is written into the (tracked) project tree.
 *
 * Either way the original repository (and its `.git`) stays exactly where it is,
 * so no git remotes/history need to be re-defined, and the engine — which
 * resolves role paths to absolute — reads the linked app transparently.
 *
 * A linked slot is recorded in otto.config.json as an `apps` entry with a `link`
 * block (`{ target, external: true, mechanism }`), so downstream tools (git mode,
 * dashboard, git-commit routing) know the folder is an external, self-owned repo.
 */
import fs from 'node:fs';
import path from 'node:path';

/** Canonical taxonomy role → slot parent directory. */
export const ROLE_SLOTS = { server: 'server', client: 'client', webApps: 'webApps' };

/** Supported link mechanisms. otto infers one; it is never prompted for. */
export const LINK_MECHANISMS = ['symlink', 'absolute'];

/** Accept a few friendly aliases for the webApps role. */
export function normalizeRole(role) {
  const r = String(role || '').trim();
  const lower = r.toLowerCase();
  if (lower === 'server') return 'server';
  if (lower === 'client') return 'client';
  if (lower === 'webapp' || lower === 'webapps' || lower === 'web') return 'webApps';
  return null;
}

/** True if `p` is a symbolic link (does not follow it). */
export function isSymlink(p) {
  try {
    return fs.lstatSync(p).isSymbolicLink();
  } catch {
    return false;
  }
}

/** True if `target` is inside `parent` (prevents circular / self links). */
function isInside(parent, target) {
  const rel = path.relative(parent, target);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

/**
 * Decide HOW to attach a pre-existing folder — 'symlink' (materialize the slot on
 * disk) or 'absolute' (config-only reference). This is inferred automatically from
 * three signals; the user is never asked:
 *
 *   1. Folder location / OS — on Windows symlinks need elevation/Developer Mode and
 *      travel poorly through zip/checkout, so absolute-path roles are used there.
 *   2. Git strategy (`git.mode`):
 *        - 'linked'  → symlink. The whole mode is a physical assembly of pre-existing
 *                      repos into the taxonomy; a real on-disk layout is the point.
 *        - 'per-app' → symlink. The root is intentionally NOT a tracked repo, so an
 *                      in-tree symlink pollutes nothing and keeps the taxonomy real.
 *        - 'universal' → decided by project type + location (below).
 *   3. Project type + location (universal only): a self-owned external repo (`.git`)
 *      living OUTSIDE the project's parent subtree is referenced by absolute path so
 *      no machine-specific symlink is baked into the single tracked root repo.
 *      A plain folder, or one co-located near the project, is symlinked.
 *
 * @param {object} opts
 * @param {'universal'|'per-app'|'linked'} [opts.gitMode]
 * @param {string} opts.projectDir
 * @param {string} opts.targetPath
 * @param {boolean} [opts.targetIsRepo]  whether the target owns a `.git`.
 * @param {NodeJS.Platform} [opts.platform]  defaults to process.platform.
 * @returns {'symlink'|'absolute'}
 */
export function inferLinkMechanism(opts = {}) {
  const platform = opts.platform || process.platform;
  if (platform === 'win32') return 'absolute';

  const gitMode = opts.gitMode || 'universal';
  if (gitMode === 'linked' || gitMode === 'per-app') return 'symlink';

  // universal: one tracked repo at the root — avoid embedding a machine-specific
  // symlink when the target is a self-owned repo that lives elsewhere on disk.
  const projectDir = path.resolve(opts.projectDir || '.');
  const target = path.resolve(opts.targetPath || '');
  const coLocated = isInside(path.dirname(projectDir), target);
  if (opts.targetIsRepo && !coLocated) return 'absolute';
  return 'symlink';
}

/**
 * Link a pre-existing folder into a role slot. The attach mechanism ('symlink' or
 * 'absolute') is inferred via `inferLinkMechanism` unless `opts.mechanism` forces it.
 *
 * @param {object} opts
 * @param {string} opts.projectDir  otto project root (absolute or cwd-relative).
 * @param {string} opts.role        'server' | 'client' | 'webApps' (aliases ok).
 * @param {string} opts.targetPath  path to the existing folder to link.
 * @param {string} [opts.name]      slot name (defaults to the target's basename).
 * @param {boolean} [opts.force]    replace an existing symlink at the slot path.
 * @param {'universal'|'per-app'|'linked'} [opts.gitMode]  drives mechanism inference.
 * @param {'symlink'|'absolute'} [opts.mechanism]  override inference (rarely needed).
 * @returns {{ role:string, slotName:string, dir:string, target:string, isRepo:boolean, replaced:boolean, mechanism:string }}
 */
export function linkRepo(opts) {
  const role = normalizeRole(opts.role);
  if (!role) {
    throw new Error(`unknown role "${opts.role}". Expected: server | client | webApps`);
  }

  const projectDir = path.resolve(opts.projectDir || '.');
  const target = path.resolve(opts.targetPath || '');

  if (!fs.existsSync(target)) throw new Error(`target folder does not exist: ${target}`);
  if (!fs.statSync(target).isDirectory()) throw new Error(`target is not a directory: ${target}`);
  if (isInside(projectDir, target)) {
    throw new Error(`target is inside the project (${path.relative(projectDir, target) || '.'}); link an external folder instead of one already in the project`);
  }

  const slotName = (opts.name || path.basename(target)).trim();
  if (!slotName || slotName.includes('/') || slotName.includes('\\')) {
    throw new Error(`invalid slot name "${slotName}"`);
  }

  const isRepo = fs.existsSync(path.join(target, '.git'));
  const mechanism = opts.mechanism
    || inferLinkMechanism({ gitMode: opts.gitMode, projectDir, targetPath: target, targetIsRepo: isRepo });

  // absolute: no on-disk artifact — the role slot is a pure config reference to the
  // target's absolute path. Nothing is created under the taxonomy directory.
  if (mechanism === 'absolute') {
    return { role, slotName, dir: target, target, isRepo, replaced: false, mechanism };
  }

  // symlink: physically materialize the slot at server/<name> (etc.).
  const slotParent = path.join(projectDir, ROLE_SLOTS[role]);
  fs.mkdirSync(slotParent, { recursive: true });

  const linkPath = path.join(slotParent, slotName);
  let replaced = false;
  if (fs.existsSync(linkPath) || isSymlink(linkPath)) {
    if (!opts.force) {
      throw new Error(`slot already exists: ${path.relative(projectDir, linkPath)} (use force to replace)`);
    }
    if (!isSymlink(linkPath)) {
      throw new Error(`refusing to replace a real directory at ${path.relative(projectDir, linkPath)}; only existing symlinks are replaceable`);
    }
    fs.unlinkSync(linkPath);
    replaced = true;
  }

  // Absolute link target — robust regardless of where the project is opened from.
  fs.symlinkSync(target, linkPath, 'dir');

  const dir = path.posix.join(ROLE_SLOTS[role], slotName);
  return { role, slotName, dir, target, isRepo, replaced, mechanism };
}

/**
 * Merge a linked role into an otto config `fields` object (roles + apps).
 * Returns a new fields object; callers persist it via writeProjectConfig.
 *
 * @param {object} config     existing/base config object.
 * @param {object} link       result of linkRepo().
 * @param {object} [status]   optional dashboard status endpoint for this app.
 */
export function applyLinkToConfig(config, link, status) {
  const next = { ...(config || {}) };
  next.roles = { ...(next.roles || {}), [link.role]: link.dir };

  const apps = { ...(next.apps || {}) };
  const list = Array.isArray(apps[link.role]) ? apps[link.role].slice() : [];
  const entry = {
    name: link.slotName,
    dir: link.dir,
    kind: 'app',
    link: { target: link.target, external: true, ...(link.mechanism ? { mechanism: link.mechanism } : {}) },
    ...(status ? { status } : {}),
  };
  const existingIdx = list.findIndex((a) => a && a.dir === link.dir);
  if (existingIdx >= 0) list[existingIdx] = { ...list[existingIdx], ...entry };
  else list.push(entry);
  apps[link.role] = list;
  next.apps = apps;
  return next;
}

/** Gather role-relative dirs that are linked (external) from a config object. */
export function collectLinkedDirs(config) {
  const dirs = new Set();
  if (config?.apps && typeof config.apps === 'object') {
    for (const list of Object.values(config.apps)) {
      if (!Array.isArray(list)) continue;
      for (const app of list) {
        if (app && app.dir && app.link && app.link.external) dirs.add(app.dir);
      }
    }
  }
  return [...dirs];
}
