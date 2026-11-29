#!/usr/bin/env node
/**
 * detectStack.js — otto stack auto-detection.
 *
 * Reads **every** app dropped into a project's role slots (client/, server/,
 * webApps/) — not just the first folder — and matches each against the
 * **pattern-agnostic tech signature registry** (config/detectors.js). The result
 * is a per-app inventory: tech, purpose, relationships to the other apps in
 * this otto project, and any database that lives in that app folder.
 *
 * Detection is **signature-based and pattern-agnostic**: it identifies a technology
 * from file/dep evidence in the app folders, never a pattern/stack identity. Pattern
 * codes (e.g. GMF) play no part in detection, and detection never assigns a
 * pattern — patterns are curated presets used only to build a new app from the ground
 * up. The descriptive result (tech + platform + evidence per role) is an architectural
 * understanding of the existing code, and is what feeds the knowledge repository.
 *
 * The same pass attempts to define DevOps: the hosting and network
 * infrastructure under `infra/` (and any path recorded on `infrastructure`).
 *
 * CLI:
 *   node detectStack.js <repoRoot>                 # print JSON detection report
 *   node detectStack.js <repoRoot> --write         # also write otto.config.json (merge)
 *   node detectStack.js <repoRoot> --write --force # overwrite user-declared fields
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import {
  ROLE_DETECTORS,
  DATABASE_DETECTORS,
  TECH_PURPOSE_HINTS,
  ROLE_PURPOSE_DEFAULTS,
} from './detectors.js';
import { assignStackAppRoles, buildNetworkArchitecture } from './stackArchitecture.js';
import { detectDevOps } from './detectDevOps.js';

/** Markers that identify an app root inside a role slot. */
const APP_MARKERS = [
  'package.json',
  'angular.json',
  'composer.json',
  'pubspec.yaml',
  'src-tauri/tauri.conf.json',
  'MauiProgram.cs',
  'settings.gradle',
  'settings.gradle.kts',
  'artisan',
];

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/** Otto install root (…/otto). Avoid importing loadConfig to prevent cycles. */
function resolveOttoHomeLocal(explicit) {
  if (explicit && fs.existsSync(explicit)) return explicit;
  if (process.env.OTTO_HOME && fs.existsSync(process.env.OTTO_HOME)) return process.env.OTTO_HOME;
  return path.resolve(__dirname, '..', '..', '..', '..');
}

/** Default taxonomy role slots (relative to repo root). */
export const DEFAULT_ROLES = { client: 'client', server: 'server', webApps: 'webApps' };

/**
 * Load every pattern.config.json under <ottoHome>/patterns/*.
 * Bad JSON is skipped with a stderr warning; never throws.
 */
export function loadPatternConfigs(ottoHome) {
  const dir = path.join(ottoHome, 'patterns');
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const cfgPath = path.join(dir, entry.name, 'pattern.config.json');
    if (!fs.existsSync(cfgPath)) continue;
    try {
      const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      out.push({ ...raw, _configPath: cfgPath, _dir: path.dirname(cfgPath) });
    } catch (e) {
      console.error(`[otto:detect] skip ${cfgPath}: ${e.message}`);
    }
  }
  return out;
}

/**
 * Resolve a user/project label to a pattern config via id, code, folder, or aliases
 * (case-insensitive). Returns null if unknown.
 */
export function resolvePatternRef(label, patternConfigs) {
  if (!label || typeof label !== 'string') return null;
  const key = label.trim().toLowerCase();
  for (const cfg of patternConfigs) {
    const candidates = [cfg.id, cfg.code, path.basename(cfg._dir || ''), ...(cfg.aliases || [])]
      .filter(Boolean)
      .map((s) => String(s).toLowerCase());
    if (candidates.includes(key)) return cfg;
  }
  return null;
}

function isDirentDir(entry, abs) {
  if (entry.isDirectory()) return true;
  // Linked git mode plants apps as symlinks, whose Dirent reports
  // isDirectory() === false; resolve the target before skipping.
  if (entry.isSymbolicLink()) {
    try { return fs.statSync(abs).isDirectory(); } catch { return false; }
  }
  return false;
}

function hasAppMarker(dir) {
  return APP_MARKERS.some((m) => fs.existsSync(path.join(dir, m)));
}

/**
 * Locate EVERY recognizable app dir inside a role slot.
 *   - `roleDir` itself if it is a single-app slot (markers on the slot root)
 *   - otherwise every child directory that has app markers (multi-app slot)
 * An empty array means the slot is missing or has no recognizable apps.
 */
export function findAppDirs(roleDir) {
  if (!roleDir || !fs.existsSync(roleDir)) return [];
  let stat;
  try {
    stat = fs.statSync(roleDir);
  } catch {
    return [];
  }
  if (!stat.isDirectory()) return [];
  if (hasAppMarker(roleDir)) return [roleDir];
  const out = [];
  for (const entry of fs.readdirSync(roleDir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const child = path.join(roleDir, entry.name);
    if (!isDirentDir(entry, child)) continue;
    if (hasAppMarker(child)) out.push(child);
  }
  return out.sort((a, b) => path.basename(a).localeCompare(path.basename(b)));
}

/**
 * Locate the first app dir inside a role slot (backward-compatible helper).
 * Prefer `findAppDirs` — a slot can contain many apps.
 */
export function findAppDir(roleDir) {
  const dirs = findAppDirs(roleDir);
  return dirs[0] || null;
}

/**
 * When `roles.server` points at `server/laxAPI`, still scan `server/` so sibling
 * apps in the same slot are not hidden. An absolute-path linked app outside the
 * taxonomy slot is included as well.
 */
export function collectRoleAppDirs(role, roleAbs, repoRoot) {
  const dirs = new Set();
  const defaultRel = DEFAULT_ROLES[role] || role;
  const defaultSlot = path.isAbsolute(defaultRel) ? defaultRel : path.join(repoRoot, defaultRel);
  const add = (d) => {
    try { dirs.add(fs.realpathSync(d)); }
    catch { dirs.add(path.normalize(d)); }
  };
  const addFrom = (dir) => {
    for (const d of findAppDirs(dir)) add(d);
  };
  try {
    if (fs.existsSync(defaultSlot)) {
      const slotReal = fs.realpathSync(defaultSlot);
      const absReal = roleAbs && fs.existsSync(roleAbs) ? fs.realpathSync(roleAbs) : roleAbs;
      const rel = absReal ? path.relative(slotReal, absReal) : '..';
      if (rel === '' || (rel && !rel.startsWith('..') && !path.isAbsolute(rel))) {
        addFrom(slotReal);
      } else {
        addFrom(defaultSlot);
      }
    }
  } catch {
    if (fs.existsSync(defaultSlot)) addFrom(defaultSlot);
  }
  if (roleAbs) addFrom(roleAbs);
  return [...dirs].sort((a, b) => path.basename(a).localeCompare(path.basename(b)));
}

/**
 * Read cheap, structural signals from an app dir:
 *   - `deps`: union of dependencies/devDependencies/peerDependencies from package.json
 *   - `packageReadable`: true only when package.json parsed. False when it is
 *     missing or unreadable, so file markers can stand in for package evidence.
 *   - `appDir`: absolute app dir (so scoring can probe file paths without re-derive)
 *   - `pkgName` / `pkgDescription`: identity text used to infer purpose
 * File presence is checked lazily in scoreSignature for the exact paths a signature
 * lists, so we do not have to enumerate every possible marker up-front.
 */
export function readSignals(appDir) {
  const deps = new Set();
  let pkgName = null;
  let pkgDescription = null;
  let packageReadable = false;
  if (!appDir) return { deps, appDir, pkgName, pkgDescription, packageReadable };
  const pkgPath = path.join(appDir, 'package.json');
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      packageReadable = true;
      const merged = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}), ...(pkg.peerDependencies || {}) };
      for (const d of Object.keys(merged)) deps.add(d);
      if (pkg.name) pkgName = String(pkg.name);
      if (pkg.description) pkgDescription = String(pkg.description).trim();
    } catch {
      // package.json unreadable — malformed, or EPERM from a non-FDA process when
      // the app is a VM-held folder gated behind macOS Full Disk Access (a VM-hosted
      // role). Detection still proceeds on file-presence markers; the residual
      // VM-runtime facts (exact toolchain versions/installers) are deferred to a
      // shared-folder probe manifest. See root/docs/OTTO_EXTERNAL_BUILD_ENVIRONMENTS.md.
    }
  }
  return { deps, appDir, pkgName, pkgDescription, packageReadable };
}

/**
 * Score database signatures that live *inside* an app folder.
 * Returns the best match, or null when the app has no local data layer.
 */
export function detectAppDatabase(signals) {
  const hits = [];
  for (const sig of DATABASE_DETECTORS) {
    const r = scoreSignature(signals, sig);
    if (r.matched && r.score > 0) {
      hits.push({ tech: sig.tech, score: r.score, evidence: r.evidence });
    }
  }
  if (!hits.length) return null;
  hits.sort((a, b) => b.score - a.score);
  const best = hits[0];
  return {
    tech: best.tech,
    techs: hits.map((h) => h.tech),
    confidence: Math.max(0, Math.min(1, best.score / 6)),
    evidence: best.evidence,
    note: 'App-local database in this project folder (not a shared project-level data role).',
  };
}

function readReadmeBlurb(appDir) {
  for (const name of ['README.md', 'readme.md', 'README.txt']) {
    const p = path.join(appDir, name);
    if (!fs.existsSync(p)) continue;
    try {
      const text = fs.readFileSync(p, 'utf8');
      const para = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('#') && !l.startsWith('<!--') && !l.startsWith('['))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (para) return para.slice(0, 280);
    } catch {
      /* ignore */
    }
  }
  return null;
}

/**
 * Infer a short purpose for one app from package.json, README, then role/tech defaults.
 */
export function inferAppPurpose({ role, name, techs, pkgDescription, appDir }) {
  if (pkgDescription) return { purpose: pkgDescription, purposeSource: 'package' };
  const blurb = appDir ? readReadmeBlurb(appDir) : null;
  if (blurb) return { purpose: blurb, purposeSource: 'readme' };
  const tech = techs?.[0];
  if (tech && TECH_PURPOSE_HINTS[tech]) return { purpose: TECH_PURPOSE_HINTS[tech], purposeSource: 'tech' };
  const roleDefault = ROLE_PURPOSE_DEFAULTS[role] || 'Application in this otto project.';
  const purpose = name ? `${roleDefault} Folder: ${name}.` : roleDefault;
  return { purpose, purposeSource: 'default' };
}

function appRef(app) {
  return `${app.role}:${app.name}`;
}

/**
 * Infer how each app relates to the others in this otto project.
 * Topology is role-based (servers serve clients/webApps; siblings share a slot)
 * and tightened when names share a product prefix (e.g. laxAPI + laxFan).
 */
export function inferRelationships(apps) {
  const servers = apps.filter((a) => a.role === 'server');
  const clients = apps.filter((a) => a.role === 'client');
  const webApps = apps.filter((a) => a.role === 'webApps');

  const prefix = (name) => {
    const m = String(name || '').match(/^([A-Za-z]{2,})/);
    return m ? m[1].toLowerCase() : '';
  };
  const relatedByName = (a, b) => {
    const pa = prefix(a.name);
    const pb = prefix(b.name);
    return Boolean(pa && pb && pa === pb && pa.length >= 3);
  };

  const push = (from, to, type, note) => {
    from.relationships = from.relationships || [];
    const key = `${type}:${appRef(to)}`;
    if (from.relationships.some((r) => `${r.type}:${r.to}` === key)) return;
    from.relationships.push({ to: appRef(to), role: to.role, name: to.name, type, note });
  };

  for (const server of servers) {
    for (const client of clients) {
      const paired = relatedByName(server, client);
      push(server, client, 'serves', paired
        ? `Primary API for the ${client.name} client (shared '${prefix(server.name)}' product).`
        : `Provides the API this project's ${client.name} client consumes.`);
      push(client, server, 'consumes', paired
        ? `Consumes the ${server.name} API as its backend.`
        : `Consumes data/commands from the ${server.name} server.`);
    }
    for (const web of webApps) {
      const paired = relatedByName(server, web);
      const monolith = (web.techs || []).includes('laravel');
      if (monolith) {
        push(web, server, 'sibling', `${web.name} is a self-contained web stack; it may still share users/data with ${server.name}.`);
        push(server, web, 'sibling', `Peer of the ${web.name} web app in this otto project.`);
      } else {
        push(server, web, 'serves', paired
          ? `API consumed by the ${web.name} web app.`
          : `Provides the API this project's ${web.name} web app consumes.`);
        push(web, server, 'consumes', `Consumes the ${server.name} API from the browser.`);
      }
    }
  }

  if (servers.length === 0) {
    for (const web of webApps) {
      for (const client of clients) {
        push(web, client, 'serves', `${web.name} is the web surface; ${client.name} is the non-browser client of the same otto project.`);
        push(client, web, 'sibling', `Peer of the ${web.name} web app (no dedicated server slot detected).`);
      }
    }
  }

  const byRole = { server: servers, client: clients, webApps };
  for (const siblings of Object.values(byRole)) {
    if (siblings.length < 2) continue;
    for (const a of siblings) {
      for (const b of siblings) {
        if (a === b || appRef(a) === appRef(b)) continue;
        push(a, b, 'sibling', `Peer ${a.role} app in the same otto role slot.`);
      }
    }
  }

  for (const app of apps) {
    if (!app.database && !app.hasLocalDatabase) continue;
    app.relationships = app.relationships || [];
    const dbTo = `${appRef(app)}#database`;
    if (!app.relationships.some((r) => r.to === dbTo)) {
      app.relationships.push({
        to: dbTo,
        role: app.role,
        name: `${app.name}-db`,
        type: 'persists-to',
        note: `Owns an app-local ${app.database.tech} database inside ${app.name}/.`,
      });
    }
  }

  return apps;
}

/**
 * Score one signature against the collected signals.
 * @param {{deps:Set, appDir:string, packageReadable?:boolean}} signals
 * @param {{files?:string[], deps?:string[], depPrefixes?:string[], platformFiles?:string[], anyOf?:boolean, match?:string, tech:string}} sig
 * @returns {{score:number, matched:boolean, evidence:string[]}}
 */
export function scoreSignature(signals, sig) {
  const evidence = [];
  let fileMatches = 0;
  const files = sig.files || [];
  for (const f of files) {
    if (fs.existsSync(path.join(signals.appDir, f))) {
      fileMatches++;
      evidence.push('file:' + f);
    }
  }
  let listedDepMatches = 0;
  const seen = new Set();
  for (const d of sig.deps || []) {
    if (signals.deps.has(d)) {
      listedDepMatches++;
      seen.add(d);
      evidence.push('dep:' + d);
    }
  }
  let prefixMatches = 0;
  for (const prefix of sig.depPrefixes || []) {
    if (!prefix) continue;
    for (const dep of signals.deps) {
      if (seen.has(dep)) continue;
      if (typeof dep === 'string' && dep.startsWith(prefix)) {
        prefixMatches++;
        seen.add(dep);
        evidence.push('dep:' + dep);
      }
    }
  }
  let platformFileMatches = 0;
  for (const f of sig.platformFiles || []) {
    if (files.includes(f)) continue;
    if (fs.existsSync(path.join(signals.appDir, f))) {
      platformFileMatches++;
      evidence.push('file:' + f);
    }
  }
  const depMatches = listedDepMatches + prefixMatches;
  const mode = sig.match || (sig.anyOf === false ? 'all' : 'any');

  if (mode === 'package-or-unreadable-file') {
    const fileOk = signals.packageReadable !== true && (fileMatches + platformFileMatches) > 0;
    const matched = depMatches > 0 || fileOk;
    const ev = !matched
      ? []
      : (signals.packageReadable === true ? evidence.filter((e) => e.startsWith('dep:')) : evidence);
    const score = depMatches + (fileOk ? (fileMatches + platformFileMatches) * 2 : 0);
    return { score: matched ? score : 0, matched, evidence: ev };
  }

  if (mode === 'dep-and-file') {
    const fileFallback = signals.packageReadable !== true && platformFileMatches > 0;
    const platform = depMatches > 0 || fileFallback;
    const matched = fileMatches > 0 && platform;
    const ev = !matched
      ? []
      : (signals.packageReadable === true
        ? evidence.filter((entry) => entry.startsWith('dep:') || files.some((file) => entry === `file:${file}`))
        : evidence);
    const score = fileMatches * 2 + depMatches + (fileFallback ? platformFileMatches : 0);
    return { score: matched ? score : 0, matched, evidence: ev };
  }

  if (mode === 'any') {
    const total = fileMatches + depMatches + platformFileMatches;
    return { score: fileMatches * 2 + platformFileMatches * 2 + depMatches, matched: total > 0, evidence };
  }

  const prefixes = sig.depPrefixes || [];
  const prefixOk = prefixes.every((prefix) => [...signals.deps].some((d) => typeof d === 'string' && d.startsWith(prefix)));
  const platformFiles = (sig.platformFiles || []).filter((f) => !files.includes(f));
  const matched = fileMatches === files.length
    && listedDepMatches === (sig.deps || []).length
    && prefixOk
    && platformFileMatches === platformFiles.length;
  return {
    score: matched ? fileMatches * 2 + depMatches + platformFileMatches : 0,
    matched,
    evidence: matched ? evidence : [],
  };
}

function scoreAppAgainst(signals, sigs) {
  const hits = [];
  for (const sig of sigs) {
    const r = scoreSignature(signals, sig);
    if (r.matched && r.score > 0) {
      hits.push({ tech: sig.tech, platform: sig.platform || null, score: r.score, evidence: r.evidence });
    }
  }
  hits.sort((a, b) => b.score - a.score);
  const techs = [];
  const evidence = [];
  let platform = null;
  let scoreSum = 0;
  for (const h of hits) {
    if (!techs.includes(h.tech)) techs.push(h.tech);
    if (!platform && h.platform) platform = h.platform;
    for (const e of h.evidence) if (!evidence.includes(e)) evidence.push(e);
    scoreSum += h.score;
  }
  const confidence = Math.max(0, Math.min(1, scoreSum / 6));
  return { techs, platform, confidence, evidence, hits };
}

/**
 * Inspect one app folder: tech signatures, app-local database, and a purpose draft.
 */
function refineAppDatabase(database, appTechs) {
  if (!database) return null;
  // Laravel Eloquent only counts when the app itself is Laravel — a generic
  // database/migrations folder on another stack (including Strapi) is not Eloquent.
  if ((appTechs || []).includes('laravel')) return database;
  const leftover = (database.techs || []).filter((tech) => tech !== 'laravel-eloquent');
  if (leftover.length === (database.techs || []).length) return database;
  if (!leftover.length) return null;
  return {
    ...database,
    tech: database.tech === 'laravel-eloquent' ? leftover[0] : database.tech,
    techs: leftover,
  };
}

/**
 * Inspect one app folder: tech signatures, app-local database, and a purpose draft.
 */
export function detectOneApp(appDir, role, detectors) {
  const signals = readSignals(appDir);
  const name = path.basename(appDir);
  const scored = scoreAppAgainst(signals, detectors[role] || []);
  const database = refineAppDatabase(detectAppDatabase(signals), scored.techs);
  const { purpose, purposeSource } = inferAppPurpose({
    role,
    name,
    techs: scored.techs,
    pkgDescription: signals.pkgDescription,
    appDir,
  });
  return {
    name,
    dir: appDir,
    role,
    techs: scored.techs,
    platform: scored.platform,
    confidence: scored.confidence,
    evidence: scored.evidence,
    purpose,
    purposeSource,
    stackAppRole: 'UNKNOWN',
    database,
    relationships: [],
    pkgName: signals.pkgName || null,
    pkgDescription: signals.pkgDescription || null,
    note: scored.techs.length ? undefined : 'app found but no known tech signature matched',
  };
}

/**
 * Detect the stack across every role — every app in each slot, not just the first.
 *
 * Detection is **pattern-agnostic and purely descriptive**: it reports the tech(s),
 * platform, purpose, app-local database, and relationships found for each app.
 * It intentionally does NOT assign a pattern or an activePattern — patterns are
 * curated presets used only when building a NEW app from the ground up.
 *
 * @param {string} repoRoot
 * @param {object} [opts]
 * @param {object} [opts.roleCfg] role -> path (relative to repoRoot); defaults to taxonomy defaults
 * @param {object} [opts.detectors] role -> tech signatures; defaults to ROLE_DETECTORS
 * @param {string} [opts.ottoHome]
 */
export function detectProject(repoRoot, opts = {}) {
  const ottoHome = opts.ottoHome || resolveOttoHomeLocal();
  const roleCfg = { ...DEFAULT_ROLES, ...(opts.roleCfg || {}) };
  const detectors = opts.detectors || ROLE_DETECTORS;

  const roles = {};
  const allApps = [];

  for (const [role, roleRel] of Object.entries(roleCfg)) {
    const roleAbs = path.isAbsolute(roleRel) ? roleRel : path.join(repoRoot, roleRel);
    const appDirs = collectRoleAppDirs(role, roleAbs, repoRoot);
    if (!appDirs.length) {
      roles[role] = {
        slotDir: roleAbs,
        appDir: null,
        apps: [],
        techs: [],
        platform: null,
        confidence: 0,
        evidence: [],
        note: fs.existsSync(roleAbs) ? 'slot present but no app marker' : 'slot not present',
      };
      continue;
    }
    const seen = new Set();
    const apps = [];
    for (const dir of appDirs) {
      let key = dir;
      try { key = fs.realpathSync(dir); } catch { /* keep */ }
      if (seen.has(key)) continue;
      seen.add(key);
      apps.push(detectOneApp(dir, role, detectors));
    }
    allApps.push(...apps);

    const techs = [];
    const evidence = [];
    let platform = null;
    let confidence = 0;
    for (const app of apps) {
      for (const t of app.techs) if (!techs.includes(t)) techs.push(t);
      for (const e of app.evidence) if (!evidence.includes(e)) evidence.push(e);
      if (!platform && app.platform) platform = app.platform;
      if (app.confidence > confidence) confidence = app.confidence;
    }
    const unmatched = apps.filter((a) => !a.techs.length).length;
    roles[role] = {
      slotDir: roleAbs,
      appDir: apps[0].dir,
      apps,
      techs,
      platform,
      confidence,
      evidence,
      ...(unmatched ? { note: `${unmatched} of ${apps.length} app(s) matched no known tech signature` } : {}),
    };
  }

  assignStackAppRoles(allApps);
  inferRelationships(allApps);
  const networkArchitecture = buildNetworkArchitecture(allApps);
  const devops = detectDevOps(repoRoot);

  return {
    repoRoot,
    ottoHome,
    detectedAt: new Date().toISOString(),
    roleCfg,
    roles,
    apps: allApps,
    networkArchitecture,
    devops,
  };
}

/* -------------------------- CLI ---------------------------------------- */

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;

async function main() {
  const argv = process.argv.slice(2);
  const write = argv.includes('--write');
  const force = argv.includes('--force');
  const positional = argv.find((a) => !a.startsWith('--'));
  const repoRoot = path.resolve(positional || process.cwd());
  const detection = detectProject(repoRoot);

  if (!write) {
    process.stdout.write(JSON.stringify(detection, null, 2) + '\n');
    return;
  }

  // Lazy import so detectStack.js has no compile-time dep on writeConfig.js.
  const wcUrl = pathToFileURL(path.join(path.dirname(__filename), 'writeConfig.js')).href;
  const { composeConfig, writeConfigFile } = await import(wcUrl);
  const cfg = composeConfig(detection, repoRoot);
  const result = writeConfigFile(repoRoot, cfg, { merge: !force, force });
  process.stdout.write(JSON.stringify({ detection, wrote: result }, null, 2) + '\n');
}

if (isMain) {
  main().catch((e) => {
    console.error('[otto:detect] fatal:', e);
    process.exit(1);
  });
}
