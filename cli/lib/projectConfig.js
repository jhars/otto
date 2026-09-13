/**
 * projectConfig.js — shared reader/writer for a project's otto.config.json,
 * used by the otto CLI (`otto init`).
 *
 * Two writers exist in otto, by design:
 *   - Detection writer (root/engine/src/config/writeConfig.js): "never clobber
 *     the user" — fills gaps and refreshes `detected` provenance only.
 *   - This CLI writer: "user-authoritative" — `otto init` answers win for the
 *     fields it owns (projectName/description/activePattern/roles/git/apps),
 *     while detection provenance (detected/rolePatterns/stackCode/_detector) is
 *     preserved unless explicitly overridden.
 */
import fs from 'node:fs';
import path from 'node:path';

export function configPath(projectDir) {
  return path.join(projectDir, 'otto.config.json');
}

export function readConfig(projectDir) {
  const p = configPath(projectDir);
  if (!fs.existsSync(p)) return {};
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (e) {
    console.error(`[otto] existing ${p} is invalid JSON; starting fresh: ${e.message}`);
    return {};
  }
}

const PLAIN_OBJECT = (v) => v && typeof v === 'object' && !Array.isArray(v);

/** Shallow-per-key deep merge where `next` wins; objects merge one level down. */
function mergeInto(base, next) {
  const out = { ...base };
  for (const [k, v] of Object.entries(next)) {
    if (v === undefined) continue;
    if (PLAIN_OBJECT(v) && PLAIN_OBJECT(out[k])) {
      out[k] = { ...out[k], ...v };
    } else {
      out[k] = v;
    }
  }
  return out;
}

/**
 * Write a project's otto.config.json with init's fields taking precedence.
 * @param {string} projectDir
 * @param {object} fields - user-authoritative fields to set
 * @returns {{ path:string, config:object, created:boolean }}
 */
export function writeProjectConfig(projectDir, fields) {
  const p = configPath(projectDir);
  const created = !fs.existsSync(p);
  const existing = readConfig(projectDir);
  const merged = mergeInto(existing, fields);
  fs.mkdirSync(projectDir, { recursive: true });
  fs.writeFileSync(p, JSON.stringify(merged, null, 2) + '\n');
  return { path: p, config: merged, created };
}
