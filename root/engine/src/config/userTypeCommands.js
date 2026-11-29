/**
 * System-user types and their slash commands.
 *
 * A user type is a kind of person who uses one or more applications in this
 * Otto project's suite (an admin user, a fantasy user, a partner user). It is
 * not a login account and not an application folder.
 *
 * The profile is the source of truth:
 *   otto.local/information/user-types/<CallName>.md
 *
 * The call name is a practical given name (`David`, `Adam`, `Fred`). Defining
 * a profile installs a project-local slash command whose name always starts
 * with `otto-usertype-` and whose written form includes the generic type:
 * `/otto-usertype-David (Developer)`. The command file is generated. It is
 * never a registry entry and never promoted to the otto root.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OTTO_HOME_FALLBACK = path.resolve(__dirname, '..', '..', '..', '..');

export const USER_TYPES_REL = 'otto.local/information/user-types';
export const USER_TYPE_PROFILE_MARKER = 'ottoUserType: true';
export const USER_TYPE_COMMAND_MARKER = 'ottoUserTypeCommand: true';
export const USER_TYPE_COMMAND_PREFIX = 'otto-usertype-';

/** Command file stem. `David` → `otto-usertype-David`. */
export function userTypeCommandSlug(callName) {
  return `${USER_TYPE_COMMAND_PREFIX}${callName}`;
}

/**
 * Written command name, including the generic type.
 * `David` + `Developer` → `/otto-usertype-David (Developer)`.
 */
export function userTypeCommandLabel(callName, kind) {
  const slug = userTypeCommandSlug(callName);
  const typeName = String(kind || '').replace(/\s+/g, ' ').trim();
  return typeName ? `/${slug} (${typeName})` : `/${slug}`;
}

/**
 * Accept a given name, `otto-usertype-David`, or `/otto-usertype-David (Developer)`.
 * @returns {string|null}
 */
export function parseCallNameRef(raw) {
  let s = String(raw || '').trim();
  if (s.startsWith('/')) s = s.slice(1);
  const paren = /^(.*?)\s+\([^)]*\)\s*$/.exec(s);
  if (paren) s = paren[1].trim();
  if (s.toLowerCase().startsWith(USER_TYPE_COMMAND_PREFIX)) {
    s = s.slice(USER_TYPE_COMMAND_PREFIX.length);
  }
  return normalizeCallName(s);
}

const SCAFFOLD_FILES = new Set(['README.md', 'INDEX.md']);
const RESERVED_CALL_NAMES = new Set(['readme', 'index']);

function readJsonSafe(p) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return null;
  }
}

export function userTypesDir(repoRoot) {
  return path.join(path.resolve(repoRoot), ...USER_TYPES_REL.split('/'));
}

/**
 * Practical given name. One word: a letter, then letters or digits.
 * Capitalization is preserved. The slash command is
 * `/otto-usertype-<CallName> (<Kind>)`, not `/<CallName>`.
 * @returns {string|null}
 */
export function normalizeCallName(raw) {
  const s = String(raw || '').trim();
  if (!/^[A-Za-z][A-Za-z0-9]{0,63}$/.test(s)) return null;
  if (RESERVED_CALL_NAMES.has(s.toLowerCase())) return null;
  return s;
}

function normalizeKind(raw) {
  const kind = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!kind || kind.length > 160) return null;
  return kind;
}

function normalizeApps(raw) {
  const list = Array.isArray(raw) ? raw : String(raw || '').split(',');
  const out = [];
  for (const item of list) {
    const s = String(item || '').trim();
    if (!s || s.length > 120) continue;
    if (!out.includes(s)) out.push(s);
  }
  return out;
}

function loadRegistryCommandNames(ottoHome) {
  const home = ottoHome || process.env.OTTO_HOME || OTTO_HOME_FALLBACK;
  const registry = readJsonSafe(path.join(home, 'root', 'docs', 'OTTO_COMMAND_REGISTRY.json'));
  const names = new Set();
  for (const cmd of registry?.commands || []) {
    if (cmd?.name) names.add(cmd.name);
  }
  return names;
}

function nameTaken(callName, names) {
  const lower = callName.toLowerCase();
  for (const name of names) {
    if (String(name).toLowerCase() === lower) return true;
  }
  return false;
}

export function renderUserTypeProfile({ callName, kind, apps, profile }) {
  const body = String(profile || '').replace(/\s+$/, '');
  return `---
callName: ${callName}
kind: ${JSON.stringify(kind)}
apps: ${JSON.stringify((apps || []).join(', '))}
${USER_TYPE_PROFILE_MARKER}
---

${body}
`;
}

/**
 * @returns {{ callName: string, kind: string, apps: string[], profile: string }|null}
 */
export function parseUserTypeProfile(text) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(String(text || ''));
  if (!match) return null;
  if (!match[1].includes(USER_TYPE_PROFILE_MARKER)) return null;
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim()) continue;
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (value.startsWith('"')) {
      try { value = JSON.parse(value); } catch { /* keep the raw token */ }
    } else if (value === 'true') value = true;
    else if (value === 'false') value = false;
    data[key] = value;
  }
  const callName = normalizeCallName(data.callName);
  const kind = normalizeKind(data.kind);
  if (!callName || !kind) return null;
  const apps = normalizeApps(data.apps || '');
  const profile = match[2].replace(/^\r?\n/, '').replace(/\s+$/, '');
  return { callName, kind, apps, profile };
}

function relProfile(fileName) {
  return `${USER_TYPES_REL}/${fileName}`;
}

export function listUserTypes(repoRoot) {
  const dir = userTypesDir(repoRoot);
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith('.md')) continue;
    if (SCAFFOLD_FILES.has(file)) continue;
    const abs = path.join(dir, file);
    let text = '';
    try {
      if (!fs.statSync(abs).isFile()) continue;
      text = fs.readFileSync(abs, 'utf8');
    } catch {
      continue;
    }
    const parsed = parseUserTypeProfile(text);
    if (!parsed) continue;
    out.push({ ...parsed, file: abs, rel: relProfile(file), fileName: file });
  }
  out.sort((a, b) => a.callName.localeCompare(b.callName));
  return out;
}

export function findUserType(repoRoot, callName) {
  const name = parseCallNameRef(callName);
  if (!name) return null;
  const want = name.toLowerCase();
  return listUserTypes(repoRoot).find((t) => t.callName.toLowerCase() === want) || null;
}

function yamlEscape(value) {
  const s = String(value || '').replace(/\s+/g, ' ').trim();
  if (!s) return '""';
  if (/[:#{}[\],&*?|!<>='"%@`]/.test(s)) return JSON.stringify(s);
  return s;
}

/**
 * Render the generated slash-command body for one user type.
 * The profile file remains the source of truth; this file is regenerated.
 */
export function renderUserTypeCommand(userType) {
  const cmd = userType.callName;
  const apps = userType.apps?.length ? userType.apps : [];
  const appLines = apps.length
    ? apps.map((name) => `- \`${name}\``).join('\n')
    : '- (none named yet)';
  const kind = userType.kind || 'user';
  const slug = userTypeCommandSlug(cmd);
  const label = userTypeCommandLabel(cmd, kind);
  const desc = `Reference ${label}`;
  const profile = userType.profile || '(no profile text yet)';

  return `---
description: ${yamlEscape(desc)}
${USER_TYPE_COMMAND_MARKER}
---

# ${label}

Project-local **user-type** pointer for **${cmd}** (${kind}). Generated from
\`${userType.rel || `${USER_TYPES_REL}/${cmd}.md`}\`. Not a universal otto
command — never copy it to the otto root registry.

**Command:** \`${label}\`
**Call name:** ${cmd}
**Kind:** ${kind}
**Profile file:** \`${userType.rel || `${USER_TYPES_REL}/${cmd}.md`}\`

When the user invokes \`/${slug}\`, or writes \`${label}\`, they are referring
to this **system-user type** — a kind of person who uses the applications
below — not to a login account and not to an application folder.

## Applications
${appLines}

## Profile
${profile}

## What to do
1. Read the profile file (source of truth) in case it is newer than this
   generated command.
2. Call \`otto_describe_stack\` and locate each application named above.
3. Use the profile as the lens for the rest of the prompt: what this user type
   can see and do in those applications. Do not invent permissions or apps.
4. If the prompt is only the name, show the command, call name, kind,
   applications, and profile text.
5. Do not define, update, or remove the profile from this command. Those verbs
   belong to \`/otto-user-type\`.

## Constraints
Always apply \`root/docs/OTTO_CONSTRAINTS.md\`. This file is generated — change
the profile, then let \`/otto-user-type\` or command resolve regenerate it.
Never promote the profile or this command to the otto root.
`;
}

const USER_TYPES_README = `# User types

Profiles for **system-user types** in this Otto project: a kind of person who
uses one or more applications in the suite.

Authored with \`/otto-user-type\` (\`define\`, \`update\`, \`remove\`). Each
profile's slash command always uses the \`otto-usertype-\` prefix, and the
written name includes the generic type in parentheses:
\`/otto-usertype-David (Developer)\`, \`/otto-usertype-Adam (admin user)\`.

One profile file per call name: \`<CallName>.md\`. The generated command is
\`.cursor/commands/otto-usertype-<CallName>.md\`. Do not hand-edit it.

Project-local. Never copy these profiles to the otto root.
`;

function ensureUserTypesReadme(repoRoot, dryRun) {
  const dir = userTypesDir(repoRoot);
  if (dryRun) return;
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'README.md'), USER_TYPES_README);
}

function existingNonUserTypeCommands(outDir) {
  const blocked = new Set();
  if (!outDir || !fs.existsSync(outDir)) return blocked;
  for (const file of fs.readdirSync(outDir)) {
    if (!file.endsWith('.md')) continue;
    const abs = path.join(outDir, file);
    let body = '';
    try { body = fs.readFileSync(abs, 'utf8'); } catch { continue; }
    if (body.includes(USER_TYPE_COMMAND_MARKER)) continue;
    blocked.add(file.replace(/\.md$/, ''));
  }
  return blocked;
}

function isUserTypeCommandFile(abs) {
  try {
    return fs.readFileSync(abs, 'utf8').includes(USER_TYPE_COMMAND_MARKER);
  } catch {
    return false;
  }
}

/**
 * Write (and prune stale) `/otto-usertype-<CallName>` commands from the profile folder.
 *
 * @returns {{ written: object[], skipped: object[], removed: string[] }}
 */
export function syncUserTypeCommands(repoRoot, opts = {}) {
  const root = path.resolve(repoRoot);
  const outDir = opts.outDir || path.join(root, '.cursor', 'commands');
  const dryRun = opts.dryRun === true;
  const reserved = new Set(opts.reservedNames || loadRegistryCommandNames(opts.ottoHome));
  const blocked = existingNonUserTypeCommands(outDir);

  ensureUserTypesReadme(root, dryRun);

  const written = [];
  const skipped = [];
  const planned = [];
  const used = new Set();

  for (const userType of listUserTypes(root)) {
    const slug = userTypeCommandSlug(userType.callName);
    if (nameTaken(slug, reserved) || nameTaken(slug, blocked) || nameTaken(slug, used)) {
      skipped.push({
        callName: userType.callName,
        command: userTypeCommandLabel(userType.callName, userType.kind),
        reason: `${userTypeCommandLabel(userType.callName, userType.kind)} is already a command. Pick a different call name.`,
      });
      continue;
    }
    used.add(slug);
    planned.push(userType);
  }

  if (!dryRun && planned.length) fs.mkdirSync(outDir, { recursive: true });

  for (const userType of planned) {
    const body = renderUserTypeCommand(userType);
    const slug = userTypeCommandSlug(userType.callName);
    const dest = path.join(outDir, `${slug}.md`);
    if (!dryRun) fs.writeFileSync(dest, body);
    written.push({
      name: slug,
      callName: userType.callName,
      kind: userType.kind,
      command: userTypeCommandLabel(userType.callName, userType.kind),
      file: userType.rel,
      source: 'user-type-command',
    });
  }

  const removed = [];
  if (outDir && fs.existsSync(outDir)) {
    const keep = new Set(planned.map((t) => `${userTypeCommandSlug(t.callName)}.md`));
    for (const file of fs.readdirSync(outDir)) {
      if (!file.endsWith('.md') || keep.has(file)) continue;
      const abs = path.join(outDir, file);
      if (!isUserTypeCommandFile(abs)) continue;
      if (!dryRun) fs.unlinkSync(abs);
      removed.push(file.replace(/\.md$/, ''));
    }
  }

  return { written, skipped, removed };
}

function collisionReason(callName, kind) {
  return `${userTypeCommandLabel(callName, kind || 'user')} is already a command. Pick a different call name.`;
}

/**
 * Create or replace a user-type profile, then refresh its slash command.
 *
 * @param {string} repoRoot
 * @param {{ callName: string, kind?: string, apps?: string[]|string, profile?: string }} input
 * @param {{ mode?: 'define'|'update', reservedNames?: Set<string>|string[], outDir?: string, ottoHome?: string, dryRun?: boolean }} [opts]
 */
export function writeUserTypeProfile(repoRoot, input = {}, opts = {}) {
  const mode = opts.mode === 'update' ? 'update' : 'define';
  const callName = parseCallNameRef(input.callName);
  if (!callName) {
    return {
      ok: false,
      reason: 'Call name must be a practical given name like Adam: a letter, then letters or digits, no spaces or hyphens.',
    };
  }

  const existing = findUserType(repoRoot, callName);
  if (mode === 'define' && existing) {
    return {
      ok: false,
      reason: `A user type named ${existing.callName} already exists. Use update to change it.`,
      existing: publicUserType(existing),
    };
  }
  if (mode === 'update' && !existing) {
    return { ok: false, reason: `No user type named ${callName}. Use define to create it.` };
  }

  const kind = input.kind == null || String(input.kind).trim() === ''
    ? (mode === 'update' ? existing.kind : null)
    : normalizeKind(input.kind);
  if (!kind) return { ok: false, reason: 'Kind is required (for example "admin user").' };

  const apps = input.apps == null
    ? (mode === 'update' ? existing.apps : [])
    : normalizeApps(input.apps);

  const profile = input.profile == null || String(input.profile).trim() === ''
    ? (mode === 'update' ? existing.profile : '')
    : String(input.profile).trim();
  if (!profile) return { ok: false, reason: 'Profile text is required.' };

  const storedName = mode === 'update' ? existing.callName : callName;
  const reserved = new Set(opts.reservedNames || loadRegistryCommandNames(opts.ottoHome));
  const outDir = opts.outDir || path.join(path.resolve(repoRoot), '.cursor', 'commands');
  const blocked = existingNonUserTypeCommands(outDir);
  const slug = userTypeCommandSlug(storedName);
  if (nameTaken(slug, reserved) || nameTaken(slug, blocked)) {
    return { ok: false, reason: collisionReason(storedName, kind) };
  }

  const dir = userTypesDir(repoRoot);
  fs.mkdirSync(dir, { recursive: true });
  const dest = mode === 'update' ? existing.file : path.join(dir, `${storedName}.md`);
  if (mode === 'define' && fs.existsSync(dest)) {
    return {
      ok: false,
      reason: `${relProfile(path.basename(dest))} already exists. Use update to change it.`,
    };
  }
  const body = renderUserTypeProfile({ callName: storedName, kind, apps, profile });
  if (opts.dryRun !== true) fs.writeFileSync(dest, body);

  const sync = syncUserTypeCommands(repoRoot, opts);
  const installed = sync.written.some((w) => w.callName === storedName);
  if (!installed) {
    if (mode === 'define' && opts.dryRun !== true) {
      try { fs.unlinkSync(dest); } catch { /* already gone */ }
    }
    const skip = sync.skipped.find((s) => s.callName === storedName);
    return { ok: false, reason: skip?.reason || collisionReason(storedName, kind), sync };
  }

  return {
    ok: true,
    mode,
    userType: {
      callName: storedName,
      kind,
      apps,
      profile,
      rel: relProfile(path.basename(dest)),
      command: userTypeCommandLabel(storedName, kind),
    },
    sync,
  };
}

export function removeUserTypeProfile(repoRoot, callName, opts = {}) {
  const name = parseCallNameRef(callName);
  if (!name) {
    return {
      ok: false,
      reason: 'Call name must be a practical given name like Adam: a letter, then letters or digits, no spaces or hyphens.',
    };
  }
  const existing = findUserType(repoRoot, name);
  if (!existing) return { ok: false, reason: `No user type named ${name}.` };
  if (opts.dryRun !== true) fs.unlinkSync(existing.file);
  const sync = syncUserTypeCommands(repoRoot, opts);
  return { ok: true, removed: existing.callName, sync };
}

function publicUserType(userType) {
  return {
    callName: userType.callName,
    kind: userType.kind,
    apps: userType.apps,
    profile: userType.profile,
    rel: userType.rel,
    command: userTypeCommandLabel(userType.callName, userType.kind),
  };
}
