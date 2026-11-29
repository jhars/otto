/**
 * Per-project meeting session store.
 *
 * Raw media (audio, frames, full-profile video) counts against a cap and is
 * dropped oldest-first. Transcripts, briefs, and tasks are kept.
 */
import fs from 'node:fs';
import path from 'node:path';
import { findProjectConfig } from '../../root/engine/src/config/loadConfig.js';
import { MEETINGS_OUTPUT_REL } from '../../root/engine/src/config/localKnowledge.js';

export const DEFAULT_CAP_BYTES = 8 * 1024 * 1024 * 1024;

const RAW_EXT = new Set(['.m4a', '.wav', '.mp3', '.mp4', '.mov', '.jpg', '.jpeg', '.png', '.raw']);
const BUSY = new Set(['recording', 'processing']);

export function repoRootFrom(startDir) {
  const cfg = findProjectConfig(startDir || process.cwd());
  return cfg ? path.dirname(cfg) : null;
}

export function meetingsRoot(repoRoot) {
  return path.join(repoRoot, '.otto', 'meetings');
}

export function sessionDir(repoRoot, id) {
  return path.join(meetingsRoot(repoRoot), id);
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
}

export function resolveCapBytes(repoRoot) {
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'otto.config.json'), 'utf8'));
    const gb = cfg?.meetings?.capGB;
    if (typeof gb === 'number' && Number.isFinite(gb) && gb > 0) {
      return Math.floor(gb * 1024 * 1024 * 1024);
    }
  } catch {
    /* no override */
  }
  const policy = readJson(path.join(meetingsRoot(repoRoot), 'policy.json'), null);
  if (policy && typeof policy.capBytes === 'number' && policy.capBytes > 0) return policy.capBytes;
  return DEFAULT_CAP_BYTES;
}

export function ensureStore(repoRoot) {
  const root = meetingsRoot(repoRoot);
  fs.mkdirSync(root, { recursive: true });
  const capBytes = resolveCapBytes(repoRoot);
  writeJson(path.join(root, 'policy.json'), { capBytes, evict: 'oldest-raw-first' });
  const indexPath = path.join(root, 'index.json');
  if (!fs.existsSync(indexPath)) {
    writeJson(indexPath, { version: '0.1.0', sessions: [] });
  }
  return { root, capBytes };
}

export function noteConsent(repoRoot) {
  ensureStore(repoRoot);
  const file = path.join(meetingsRoot(repoRoot), 'consent.json');
  if (fs.existsSync(file)) return { first: false, message: null };
  const message = 'Otto is recording every display, the system audio mix, and the microphone. This includes whatever is on screen. Nothing is uploaded. Raw media stays in .otto/meetings/ and is capped for this project.';
  writeJson(file, {
    notedAt: new Date().toISOString(),
    scope: 'all-displays-system-audio-microphone',
  });
  return { first: true, message };
}

export function readIndex(repoRoot) {
  ensureStore(repoRoot);
  const index = readJson(path.join(meetingsRoot(repoRoot), 'index.json'), { version: '0.1.0', sessions: [] });
  if (!Array.isArray(index.sessions)) index.sessions = [];
  return index;
}

function writeIndex(repoRoot, index) {
  writeJson(path.join(meetingsRoot(repoRoot), 'index.json'), index);
}

export function readManifest(dir) {
  return readJson(path.join(dir, 'manifest.json'), null);
}

export function writeManifest(dir, manifest) {
  writeJson(path.join(dir, 'manifest.json'), manifest);
}

function newId(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  const stamp = `${now.getUTCFullYear()}${p(now.getUTCMonth() + 1)}${p(now.getUTCDate())}T${p(now.getUTCHours())}${p(now.getUTCMinutes())}${p(now.getUTCSeconds())}`;
  const rand = Math.random().toString(36).slice(2, 6);
  return `${stamp}-${rand}`;
}

export function projectSnapshot(repoRoot) {
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'otto.config.json'), 'utf8'));
    return {
      name: cfg.projectName || path.basename(repoRoot),
      activePattern: cfg.activePattern || cfg.activeBranch || null,
      roles: cfg.roles || {},
      apps: cfg.apps || {},
    };
  } catch {
    return { name: path.basename(repoRoot), activePattern: null, roles: {}, apps: {} };
  }
}

export function publishPaths(id) {
  return {
    dir: MEETINGS_OUTPUT_REL,
    brief: path.join(MEETINGS_OUTPUT_REL, `${id}-brief.md`),
    tasks: path.join(MEETINGS_OUTPUT_REL, `${id}-tasks.md`),
    plan: path.join(MEETINGS_OUTPUT_REL, `PLAN_${id}.md`),
  };
}

export function createSession(repoRoot, { source, profile, ingestFile, status }) {
  ensureStore(repoRoot);
  const id = newId();
  const dir = sessionDir(repoRoot, id);
  fs.mkdirSync(path.join(dir, 'frames'), { recursive: true });
  const startedAt = new Date().toISOString();
  const manifest = {
    id,
    status: status || 'recording',
    profile: profile || 'sparse',
    source,
    startedAt,
    stoppedAt: null,
    pid: null,
    repoRoot,
    project: projectSnapshot(repoRoot),
    ingestFile: ingestFile || null,
    rawPurged: false,
    rawBytes: 0,
    whisper: null,
    publish: publishPaths(id),
    paths: {
      systemAudio: 'system.m4a',
      micAudio: 'mic.m4a',
      frames: 'frames',
      transcript: 'transcript.md',
      visualCues: 'visual-cues.md',
      meetingWindow: 'meeting-window.md',
      brief: 'brief.md',
      tasks: 'tasks.md',
    },
  };
  writeManifest(dir, manifest);
  const index = readIndex(repoRoot);
  index.sessions.push({
    id,
    startedAt,
    stoppedAt: null,
    status: manifest.status,
    profile: manifest.profile,
    source,
    rawPurged: false,
    rawBytes: 0,
  });
  writeIndex(repoRoot, index);
  return { id, dir, manifest };
}

export function updateSession(repoRoot, id, patch) {
  const dir = sessionDir(repoRoot, id);
  const manifest = readManifest(dir);
  if (!manifest) throw new Error(`meeting session not found: ${id}`);
  Object.assign(manifest, patch);
  manifest.rawBytes = rawBytes(dir);
  writeManifest(dir, manifest);
  const index = readIndex(repoRoot);
  const row = index.sessions.find((s) => s.id === id);
  if (row) {
    if (patch.status) row.status = patch.status;
    if (Object.prototype.hasOwnProperty.call(patch, 'stoppedAt')) row.stoppedAt = patch.stoppedAt;
    if (Object.prototype.hasOwnProperty.call(patch, 'rawPurged')) row.rawPurged = patch.rawPurged;
    row.rawBytes = manifest.rawBytes;
  }
  writeIndex(repoRoot, index);
  return manifest;
}

function walkFiles(dir, out) {
  if (!fs.existsSync(dir)) return;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walkFiles(p, out);
    else out.push(p);
  }
}

export function rawBytes(dir) {
  const files = [];
  walkFiles(dir, files);
  let total = 0;
  for (const file of files) {
    if (!RAW_EXT.has(path.extname(file).toLowerCase())) continue;
    try {
      total += fs.statSync(file).size;
    } catch {
      /* gone */
    }
  }
  return total;
}

export function purgeRaw(repoRoot, id) {
  const dir = sessionDir(repoRoot, id);
  const frames = path.join(dir, 'frames');
  if (fs.existsSync(frames)) fs.rmSync(frames, { recursive: true, force: true });
  if (fs.existsSync(dir)) {
    for (const name of fs.readdirSync(dir)) {
      const ext = path.extname(name).toLowerCase();
      if (RAW_EXT.has(ext)) fs.rmSync(path.join(dir, name), { force: true });
    }
  }
  return updateSession(repoRoot, id, {
    rawPurged: true,
    rawPurgedAt: new Date().toISOString(),
  });
}

/**
 * Drop raw media from the oldest finished sessions until under the cap.
 * Sessions still recording or processing are left intact.
 */
export function enforceCap(repoRoot, opts = {}) {
  ensureStore(repoRoot);
  const capBytes = opts.capBytes ?? resolveCapBytes(repoRoot);
  const index = readIndex(repoRoot);
  const ordered = [...index.sessions].sort((a, b) => String(a.startedAt).localeCompare(String(b.startedAt)));
  const purged = [];
  const usedNow = () => ordered.reduce((sum, row) => sum + rawBytes(sessionDir(repoRoot, row.id)), 0);
  let used = usedNow();
  for (const row of ordered) {
    if (used <= capBytes) break;
    const dir = sessionDir(repoRoot, row.id);
    const manifest = readManifest(dir);
    if (!manifest || BUSY.has(manifest.status) || manifest.rawPurged) continue;
    const before = rawBytes(dir);
    if (before <= 0) continue;
    purgeRaw(repoRoot, row.id);
    purged.push(row.id);
    used -= before;
  }
  return { capBytes, usedBytes: usedNow(), purged };
}

export function listSessions(repoRoot) {
  const index = readIndex(repoRoot);
  return [...index.sessions].sort((a, b) => String(a.startedAt).localeCompare(String(b.startedAt)));
}

export function formatBytes(n) {
  if (!Number.isFinite(n)) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let v = n;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}
