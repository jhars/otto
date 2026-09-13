/**
 * loadCatalog.js — read the knowledge catalog as a merged view of:
 *   1. catalog.json         — the canonical, synced source of truth
 *   2. catalog.local.json   — LOCAL learnings not yet synced to the Otto Root Repo
 *
 * Local-first knowledge model: while working in this localized environment, otto
 * records newly-learned stacks/practices into catalog.local.json. `/otto-sync-kb`
 * (tools/sync-kb.js) promotes those entries into catalog.json and pushes upstream.
 *
 * Entries are merged by `id`; a local entry overrides the canonical one and is
 * tagged `_local: true` so callers (and sync) can tell what has not been synced.
 *
 * Zero deps; usable from both the engine (ESM) and the tools/ scripts.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Resolve the knowledge dir inside an otto install (defaults to this repo). */
export function knowledgeDir(ottoHome) {
  if (ottoHome) return path.join(ottoHome, 'root', 'knowledge');
  return __dirname;
}

export function canonicalPath(ottoHome) {
  return path.join(knowledgeDir(ottoHome), 'catalog.json');
}

export function localPath(ottoHome) {
  return path.join(knowledgeDir(ottoHome), 'catalog.local.json');
}

function readJSONSafe(p) {
  try {
    if (!fs.existsSync(p)) return null;
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * Load the merged catalog.
 * @returns {{ stacks: object[], canonical: object|null, local: object|null, localIds: Set<string> }}
 */
export function loadCatalog(ottoHome) {
  const canonical = readJSONSafe(canonicalPath(ottoHome)) || { stacks: [] };
  const local = readJSONSafe(localPath(ottoHome));

  const byId = new Map();
  for (const s of canonical.stacks || []) byId.set(s.id, { ...s });

  const localIds = new Set();
  if (local && Array.isArray(local.stacks)) {
    for (const s of local.stacks) {
      localIds.add(s.id);
      byId.set(s.id, { ...s, _local: true });
    }
  }

  return { stacks: [...byId.values()], canonical, local, localIds };
}

/** Look up a single cataloged stack by tech id (merged view). */
export function getStack(techId, ottoHome) {
  if (!techId) return null;
  const { stacks } = loadCatalog(ottoHome);
  return stacks.find((s) => s.id === techId) || null;
}

/** Look up the `practices` block for a tech id, or null if none cataloged. */
export function getPractices(techId, ottoHome) {
  const stack = getStack(techId, ottoHome);
  return stack && stack.practices ? stack.practices : null;
}

export default loadCatalog;
