/**
 * Application pointer commands.
 *
 * Every recognizable app in server/, client/, or webApps/ gets a Cursor slash
 * command named after its folder (`webApps/admin` → `/admin`) so the user can
 * refer to that application directly — especially when a slot holds several apps.
 *
 * These are project-local and generated. They are never added to the universal
 * otto registry. Config + on-disk slot folders are the source of truth; the
 * markdown in `.cursor/commands/` is regenerated on detect/write, link, init,
 * and command resolve/install.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { DEFAULT_ROLES, collectRoleAppDirs } from './detectStack.js';
import { scaffoldLocalKnowledge } from './localKnowledge.js';
import { syncUserTypeCommands } from './userTypeCommands.js';
import { syncStackReferenceCommands } from './stackReferenceCommands.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OTTO_HOME_FALLBACK = path.resolve(__dirname, '..', '..', '..', '..');
export const APP_COMMAND_ROLES = ['server', 'client', 'webApps'];
const APP_COMMAND_MARKER = 'ottoAppCommand: true';

function readJsonSafe(p) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return null;
  }
}

function real(p) {
  try { if (p && fs.existsSync(p)) return fs.realpathSync(p); } catch { /* keep */ }
  return p;
}

function toRel(repoRoot, abs) {
  if (!abs) return abs;
  if (!path.isAbsolute(abs)) return abs.split(path.sep).join('/');
  const rel = path.relative(real(repoRoot) || repoRoot, real(abs) || abs);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return abs.split(path.sep).join('/');
  return rel.split(path.sep).join('/');
}

function appKey(role, dir, name) {
  const d = String(dir || '').replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
  const n = String(name || path.basename(d) || '').toLowerCase();
  return `${role}:${n}`;
}

function commandSlug(name) {
  const s = String(name || '').trim().replace(/\s+/g, '-');
  if (!s || !/^[A-Za-z0-9._-]+$/.test(s)) return null;
  return s;
}

function resolveRoleAbs(repoRoot, rolePath, role) {
  const raw = rolePath || DEFAULT_ROLES[role] || role;
  return path.isAbsolute(raw) ? raw : path.join(repoRoot, raw);
}

function preferRelDir(a, b) {
  const isRel = (d) => d && !path.isAbsolute(d);
  if (isRel(a) && !isRel(b)) return a;
  if (isRel(b) && !isRel(a)) return b;
  return a || b || null;
}

function mergeApp(into, next) {
  return {
    role: next.role || into.role,
    name: next.name || into.name,
    dir: preferRelDir(into.dir, next.dir),
    purpose: into.purpose || next.purpose || null,
    stackAppRole: (into.stackAppRole && into.stackAppRole !== 'UNKNOWN')
      ? into.stackAppRole
      : (next.stackAppRole || 'UNKNOWN'),
    hasLocalDatabase: into.hasLocalDatabase === true || next.hasLocalDatabase === true,
    tech: into.tech || next.tech || null,
    techs: (Array.isArray(into.techs) && into.techs.length) ? into.techs : (next.techs || []),
  };
}

/**
 * Inventory every application otto should expose as a slash command.
 * Declared config apps, detected apps, and on-disk slot folders are merged.
 */
export function listProjectApps(repoRoot, config = {}) {
  const byKey = new Map();
  const add = (app) => {
    const role = app.role;
    const name = app.name || (app.dir ? path.basename(app.dir) : '');
    if (!role || !APP_COMMAND_ROLES.includes(role) || !name) return;
    if (app.kind === 'database') return;
    const key = appKey(role, app.dir, name);
    const prev = byKey.get(key);
    const next = {
      role,
      name,
      dir: app.dir ? toRel(repoRoot, app.dir) : null,
      purpose: app.purpose || null,
      stackAppRole: app.stackAppRole || 'UNKNOWN',
      hasLocalDatabase: app.hasLocalDatabase === true || Boolean(app.database),
      tech: app.tech || (Array.isArray(app.techs) ? app.techs[0] : null) || null,
      techs: app.techs || (app.tech ? [app.tech] : []),
    };
    byKey.set(key, prev ? mergeApp(prev, next) : next);
  };

  for (const role of APP_COMMAND_ROLES) {
    const declared = config.apps?.[role];
    if (Array.isArray(declared)) {
      for (const a of declared) add({ ...a, role });
    }
    const detected = config.detected?.roles?.[role]?.apps;
    if (Array.isArray(detected)) {
      for (const a of detected) add({ ...a, role });
    }
  }

  for (const role of APP_COMMAND_ROLES) {
    const roleAbs = resolveRoleAbs(repoRoot, config.roles?.[role], role);
    for (const abs of collectRoleAppDirs(role, roleAbs, repoRoot)) {
      add({
        role,
        name: path.basename(abs),
        dir: toRel(repoRoot, abs),
      });
    }
  }

  return [...byKey.values()].sort((a, b) => {
    const ri = APP_COMMAND_ROLES.indexOf(a.role) - APP_COMMAND_ROLES.indexOf(b.role);
    if (ri !== 0) return ri;
    return String(a.name).localeCompare(String(b.name));
  });
}

export function loadRegistryCommandNames(ottoHome) {
  const home = ottoHome || process.env.OTTO_HOME || OTTO_HOME_FALLBACK;
  const registry = readJsonSafe(path.join(home, 'root', 'docs', 'OTTO_COMMAND_REGISTRY.json'));
  const names = new Set();
  for (const cmd of registry?.commands || []) {
    if (cmd?.name) names.add(cmd.name);
  }
  return names;
}

function existingNonAppCommands(outDir) {
  const blocked = new Set();
  if (!outDir || !fs.existsSync(outDir)) return blocked;
  for (const file of fs.readdirSync(outDir)) {
    if (!file.endsWith('.md')) continue;
    const body = fs.readFileSync(path.join(outDir, file), 'utf8');
    if (body.includes(APP_COMMAND_MARKER)) continue;
    blocked.add(file.replace(/\.md$/, ''));
  }
  return blocked;
}

function pickCommandName(app, used, reserved, blocked) {
  const base = commandSlug(app.name);
  if (!base) return null;
  const candidates = [base];
  if (`${app.role}-${base}` !== base) candidates.push(`${app.role}-${base}`);
  for (const c of candidates) {
    if (reserved.has(c) || used.has(c) || blocked.has(c)) continue;
    return c;
  }
  return null;
}

function yamlEscape(value) {
  const s = String(value || '').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  if (/[:#{}[\],&*?|!<>='"%@`]/.test(s) || s !== value) return JSON.stringify(s);
  return s;
}

function roleLabel(role) {
  if (role === 'webApps') return 'webApps';
  return role;
}

/**
 * Render the slash-command body for one application.
 */
export function renderAppCommand(app, siblings = []) {
  const cmd = app.commandName || app.name;
  const dir = app.dir || `${app.role}/${app.name}`;
  const tech = app.tech || (app.techs && app.techs[0]) || null;
  const others = siblings.filter((s) => s.name !== app.name || s.role !== app.role);
  const siblingLines = others.length
    ? others.map((s) => `- \`${s.name}\` (${roleLabel(s.role)}${s.dir ? `: \`${s.dir}\`` : ''})`).join('\n')
    : '- (none — this is the only recognized app in its slot so far)';

  const purpose = app.purpose || `The ${app.name} application in the ${roleLabel(app.role)} role slot.`;
  const desc = `Work specifically on the ${app.name} application (${roleLabel(app.role)}: ${dir})`;

  return `---
description: ${yamlEscape(desc)}
ottoAppCommand: true
---

# /${cmd}

Project-local **application pointer** for **${app.name}**. Generated when this app
was added to the otto project (not a universal otto command — never copy it to the
otto root registry).

**Role slot:** \`${roleLabel(app.role)}\`
**Path:** \`${dir}\`
**Stack-app role:** ${app.stackAppRole || 'UNKNOWN'}
**Locally connected database:** ${app.hasLocalDatabase ? 'yes' : 'no'} (a DB in this app folder — not data fetched through another server)
**Tech:** ${tech || '(not yet detected)'}
**Purpose:** ${purpose}

When the user invokes \`/${cmd}\`, they are referring to **this application
directly** — not the whole \`${roleLabel(app.role)}\` slot, and not sibling apps.

## Sibling apps (do not touch unless asked)
${siblingLines}

## What to do
1. Call \`otto_describe_stack\` and locate this app in \`applications[]\` by name
   (\`${app.name}\`) and/or dir (\`${dir}\`).
2. Scope **all** subsequent reads, plans, and writes to \`${dir}\` unless the user
   explicitly widens the request.
3. If this slot has multiple apps, treat siblings as out of scope. Role-wide
   commands (\`/otto-server\`, \`/otto-client-*\`, \`/otto-webApp-*\`) still apply
   for workflow, but the file plan stays inside this folder.
4. Follow the agnostic workflow in \`root/docs/OTTO_WORKFLOWS.md\`; the active
   adapter emits stack-specific code for this app.

## Constraints
Always apply \`root/docs/OTTO_CONSTRAINTS.md\` (never auto-commit, never
auto-migrate, never edit generated files, respect role isolation). Honor any
"not yet mapped" roles reported by the active adapter.
`;
}

function isAppCommandFile(abs) {
  try {
    return fs.readFileSync(abs, 'utf8').includes(APP_COMMAND_MARKER);
  } catch {
    return false;
  }
}

/**
 * Write (and prune stale) application pointer commands into a repo's
 * `.cursor/commands/` folder.
 *
 * Also scaffolds local-knowledge folders: project-root `otto.local/` plus
 * `server/otto.local.server/`, `client/otto.local.client/`, and
 * `webApps/otto.local.webApp/`. Legacy `<role>/otto.local/` folders are renamed
 * on sync. This runs on every init/sync/detect because those flows all funnel
 * through here.
 *
 * Also refreshes `/otto-usertype-<CallName> (<Kind>)` user-type commands from
 * `otto.local/information/user-types/`.
 *
 * Also installs Strapi reference commands into `server/otto.local.server/commands/`
 * when a server app depends on an `@strapi/*` package, and removes those
 * generated files when it does not.
 *
 * @returns {{ written: object[], skipped: object[], removed: string[], apps: object[], localKnowledge: object, userTypes: object, stackReferences: object }}
 */
export function syncAppCommands(repoRoot, opts = {}) {
  const root = path.resolve(repoRoot);
  const config = opts.config || readJsonSafe(path.join(root, 'otto.config.json')) || {};
  const outDir = opts.outDir || path.join(root, '.cursor', 'commands');
  const reserved = new Set(opts.reservedNames || loadRegistryCommandNames(opts.ottoHome));
  const dryRun = opts.dryRun === true;

  // Project-level otto.local/ plus app-type otto.local.{server,client,webApp}/.
  // Idempotent; renames legacy <role>/otto.local/ and never clobbers hand-edited content.
  let localKnowledge = { created: [], existing: [], renamed: [], readmesRefreshed: [], dirs: [] };
  try {
    localKnowledge = scaffoldLocalKnowledge(root, { dryRun });
    for (const moved of localKnowledge.renamed || []) {
      console.error(`[otto] local knowledge ${dryRun ? 'would rename' : 'renamed'} ${moved.from} -> ${moved.to}`);
    }
  } catch (e) {
    console.error(`[otto] otto.local scaffold failed: ${e.message}`);
  }
  const apps = listProjectApps(root, config);
  const blocked = existingNonAppCommands(outDir);
  const used = new Set();
  const planned = [];
  const skipped = [];

  for (const app of apps) {
    const commandName = pickCommandName(app, used, reserved, blocked);
    if (!commandName) {
      skipped.push({ ...app, reason: 'name collides with a reserved or existing command' });
      continue;
    }
    used.add(commandName);
    planned.push({ ...app, commandName });
  }

  const sameSlot = (app) => planned.filter((s) => s.role === app.role);
  const written = [];
  if (!dryRun && planned.length) fs.mkdirSync(outDir, { recursive: true });

  for (const app of planned) {
    const body = renderAppCommand(app, sameSlot(app));
    const dest = path.join(outDir, `${app.commandName}.md`);
    if (!dryRun) fs.writeFileSync(dest, body);
    written.push({ name: app.commandName, role: app.role, dir: app.dir, source: 'app-command' });
  }

  const removed = [];
  if (outDir && fs.existsSync(outDir)) {
    const keep = new Set(planned.map((a) => `${a.commandName}.md`));
    for (const file of fs.readdirSync(outDir)) {
      if (!file.endsWith('.md') || keep.has(file)) continue;
      const abs = path.join(outDir, file);
      if (!isAppCommandFile(abs)) continue;
      if (!dryRun) fs.unlinkSync(abs);
      removed.push(file.replace(/\.md$/, ''));
    }
  }

  let userTypes = { written: [], skipped: [], removed: [] };
  try {
    const taken = new Set(reserved);
    for (const name of used) taken.add(name);
    userTypes = syncUserTypeCommands(root, {
      outDir,
      reservedNames: taken,
      dryRun,
      ottoHome: opts.ottoHome,
    });
    for (const s of userTypes.skipped) {
      console.error(`[otto] skip user-type command "${s.callName}": ${s.reason}`);
    }
  } catch (e) {
    console.error(`[otto] user-type command sync failed: ${e.message}`);
  }

  let stackReferences = { active: false, apps: [], written: [], removed: [], skipped: [] };
  try {
    stackReferences = syncStackReferenceCommands(root, {
      config,
      outDir,
      dryRun,
      ottoHome: opts.ottoHome,
    });
  } catch (e) {
    console.error(`[otto] stack reference command sync failed: ${e.message}`);
  }

  return { written, skipped, removed, apps: planned, localKnowledge, userTypes, stackReferences };
}
