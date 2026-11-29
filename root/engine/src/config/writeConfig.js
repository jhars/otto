/**
 * Compose and write otto.config.json from a detection report.
 *
 * Detection is pattern-agnostic and descriptive, so the composed config records the
 * architectural understanding of the existing code (`roles` + `detected`) and never
 * assigns a pattern. `activePattern` / `stackCode` belong to greenfield builds (a chosen
 * preset) and are only ever set by the user / init flow — merge mode preserves them.
 */
import fs from 'fs';
import path from 'path';
import { buildNetworkArchitecture } from './stackArchitecture.js';
import { syncAppCommands } from './appCommands.js';

/**
 * Build a config object from a detection report.
 * @param {ReturnType<import('./detectStack.js').detectProject>} detection
 * @param {string} repoRoot
 * @param {{ ottoHome?: string, projectName?: string }} [opts]
 */
function serializeDetectedApp(app, repoRoot) {
  return {
    name: app.name,
    dir: toRel(repoRoot, app.dir),
    ...(app.role ? { role: app.role } : {}),
    techs: app.techs || [],
    tech: app.techs?.[0] || null,
    ...(app.platform ? { platform: app.platform } : {}),
    confidence: app.confidence || 0,
    evidence: app.evidence || [],
    purpose: app.purpose || null,
    stackAppRole: app.stackAppRole || 'UNKNOWN',
    hasLocalDatabase: app.hasLocalDatabase === true,
    ...(app.hasLocalDatabase && app.database ? { database: app.database } : {}),
    relationships: app.relationships || [],
    ...(app.pkgName ? { pkgName: app.pkgName } : {}),
    ...(app.note ? { note: app.note } : {}),
  };
}

function seedAppsFromDetection(detection, repoRoot) {
  const apps = {};
  for (const [role, info] of Object.entries(detection.roles || {})) {
    const list = info.apps || [];
    if (!list.length) continue;
    apps[role] = list.map((app) => ({
      name: app.name,
      dir: toRel(repoRoot, app.dir),
      kind: 'app',
      purpose: app.purpose || null,
      stackAppRole: app.stackAppRole || 'UNKNOWN',
      hasLocalDatabase: app.hasLocalDatabase === true,
      ...(app.techs?.[0] ? { tech: app.techs[0] } : {}),
      relationships: app.relationships || [],
      ...(app.hasLocalDatabase && app.database
        ? {
            database: {
              name: `${app.name}-db`,
              kind: 'database',
              tech: app.database.tech,
              ownedBy: `${role}:${app.name}`,
              local: true,
            },
          }
        : {}),
    }));
  }
  return apps;
}

export function composeConfig(detection, repoRoot, opts = {}) {
  const roles = {};
  for (const [role, info] of Object.entries(detection.roles || {})) {
    const appCount = (info.apps || []).length;
    if (appCount > 1 && info.slotDir) {
      // Multiple apps in the slot: roles.<role> points at the slot so nothing
      // is hidden behind the first child. Adapters that need a single app
      // should read detected.roles.<role>.apps / config.apps.<role>.
      roles[role] = toRel(repoRoot, info.slotDir);
    } else if (info.appDir) {
      roles[role] = toRel(repoRoot, info.appDir);
    } else if (info.slotDir) {
      roles[role] = toRel(repoRoot, info.slotDir);
    } else {
      roles[role] = role;
    }
  }

  const detected = {
    at: detection.detectedAt || new Date().toISOString(),
    roles: {},
  };
  for (const [role, info] of Object.entries(detection.roles || {})) {
    const appList = (info.apps || []).map((a) => serializeDetectedApp(a, repoRoot));
    detected.roles[role] = {
      tech: info.techs?.[0] || (info.techs?.length ? info.techs.join('+') : null) || null,
      techs: info.techs || [],
      ...(info.platform ? { platform: info.platform } : {}),
      confidence: info.confidence,
      evidence: info.evidence || [],
      apps: appList,
      ...(info.note ? { note: info.note } : {}),
    };
  }

  const seededApps = seedAppsFromDetection(detection, repoRoot);
  const networkArchitecture = detection.networkArchitecture
    || buildNetworkArchitecture(Object.values(detection.roles || {}).flatMap((r) => r.apps || []));
  detected.networkArchitecture = networkArchitecture;
  if (detection.devops) detected.devops = detection.devops;

  return {
    projectName: opts.projectName || path.basename(repoRoot),
    roles,
    ...(Object.keys(seededApps).length ? { apps: seededApps } : {}),
    networkArchitecture,
    ...(detection.devops ? { devops: detection.devops } : {}),
    detected,
    _detector: 'otto-auto-detect',
  };
}

function toRel(repoRoot, abs) {
  if (!abs) return abs;
  let from = repoRoot;
  let to = abs;
  try { if (fs.existsSync(repoRoot)) from = fs.realpathSync(repoRoot); } catch { /* keep */ }
  try { if (fs.existsSync(abs)) to = fs.realpathSync(abs); } catch { /* keep */ }
  const rel = path.relative(from, to);
  return rel || '.';
}

function appKey(app) {
  return String(app?.dir || app?.name || '').toLowerCase();
}

/**
 * Merge detected apps into user-declared apps without clobbering status/link/build
 * or a user-authored purpose/relationships/database.
 */
export function mergeApps(existing, incoming) {
  const out = { ...existing };
  for (const [role, list] of Object.entries(incoming || {})) {
    if (!Array.isArray(list)) continue;
    const prev = Array.isArray(out[role]) ? out[role] : [];
    const byKey = new Map(prev.map((a) => [appKey(a), a]));
    const merged = [];
    for (const next of list) {
      const cur = byKey.get(appKey(next));
      if (!cur) {
        merged.push(next);
        continue;
      }
      byKey.delete(appKey(next));
      merged.push({
        ...next,
        ...cur,
        purpose: cur.purpose || next.purpose || null,
        stackAppRole: (cur.stackAppRole && cur.stackAppRole !== 'UNKNOWN')
          ? cur.stackAppRole
          : (next.stackAppRole || 'UNKNOWN'),
        hasLocalDatabase: typeof cur.hasLocalDatabase === 'boolean'
          ? cur.hasLocalDatabase
          : (next.hasLocalDatabase === true),
        relationships: (Array.isArray(cur.relationships) && cur.relationships.length)
          ? cur.relationships
          : (next.relationships || []),
        database: cur.database || next.database || undefined,
        tech: cur.tech || next.tech || undefined,
      });
    }
    for (const leftover of byKey.values()) merged.push(leftover);
    out[role] = merged;
  }
  return out;
}

function overlayNarrativeOntoDetected(detected, existingApps) {
  if (!detected?.roles || !existingApps) return detected;
  for (const [role, info] of Object.entries(detected.roles)) {
    const declared = existingApps[role];
    if (!Array.isArray(declared) || !Array.isArray(info.apps)) continue;
    for (const app of info.apps) {
      const cur = declared.find((a) => appKey(a) === appKey(app) || a.name === app.name);
      if (!cur) continue;
      if (cur.purpose) app.purpose = cur.purpose;
      if (cur.stackAppRole) app.stackAppRole = cur.stackAppRole;
      if (typeof cur.hasLocalDatabase === 'boolean') app.hasLocalDatabase = cur.hasLocalDatabase;
      if (Array.isArray(cur.relationships) && cur.relationships.length) app.relationships = cur.relationships;
    }
  }
  return detected;
}

/** Fields merge mode will not overwrite when already set by the user. */
const PROTECTED = new Set([
  'activePattern',
  'activeBranch',
  'roles',
  'stackCode',
  'projectName',
  'ottoHome',
  'env',
  'gmf',
  'git',
  'apps',
  // Init-time hosting choice. Detection refreshes `devops`, not this.
  'infrastructure',
]);

/**
 * Write (or merge) otto.config.json.
 * @returns {{ path: string, changed: boolean, merged: boolean, before: object|null, after: object }}
 */
export function writeConfigFile(repoRoot, cfg, opts = {}) {
  const force = opts.force === true;
  const merge = force ? false : opts.merge !== false;
  const configPath = path.join(repoRoot, 'otto.config.json');

  let before = null;
  if (fs.existsSync(configPath)) {
    try {
      before = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    } catch {
      before = {};
    }
  }

  let after;
  if (!before || force || !merge) {
    after = { ...cfg };
  } else {
    after = { ...before };
    for (const [k, v] of Object.entries(cfg)) {
      if (PROTECTED.has(k)) {
        if (after[k] === undefined || after[k] === null || after[k] === '') {
          after[k] = v;
        } else if (k === 'roles' && typeof after.roles === 'object' && typeof v === 'object') {
          after.roles = { ...v, ...after.roles };
        } else if (k === 'apps' && typeof after.apps === 'object' && typeof v === 'object') {
          after.apps = mergeApps(after.apps, v);
        }
      } else if (k === 'detected' || k === '_detector' || k === 'networkArchitecture' || k === 'devops') {
        after[k] = k === 'detected' ? overlayNarrativeOntoDetected(v, after.apps) : v;
      } else if (after[k] === undefined) {
        after[k] = v;
      }
    }
    if (after.detected?.roles) {
      const flat = Object.entries(after.detected.roles).flatMap(([role, info]) =>
        (info.apps || []).map((app) => ({ ...app, role: app.role || role })),
      );
      if (flat.length) {
        const net = buildNetworkArchitecture(flat);
        after.detected.networkArchitecture = net;
        after.networkArchitecture = net;
      }
    }
  }

  const serialized = JSON.stringify(after, null, 2) + '\n';
  const prev = before ? JSON.stringify(before, null, 2) + '\n' : null;
  const changed = serialized !== prev;

  if (changed) {
    fs.mkdirSync(repoRoot, { recursive: true });
    fs.writeFileSync(configPath, serialized);
  }

  let appCommands = null;
  try {
    appCommands = syncAppCommands(repoRoot, { config: after });
  } catch (e) {
    console.error(`[otto] app command sync failed: ${e.message}`);
  }

  return {
    path: configPath,
    changed,
    merged: Boolean(before) && merge && !force,
    before,
    after,
    appCommands,
  };
}
