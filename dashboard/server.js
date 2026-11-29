#!/usr/bin/env node
/**
 * otto dashboard server — a dependency-light localhost dashboard describing the
 * whole otto system for a project.
 *
 * Node built-in `http` only (no framework/build). Serves a vanilla SPA from
 * ./public and exposes:
 *   GET /api/system        apps/databases by role (from otto.config.json + adapter describe)
 *   GET /api/status        on/off/connected per app (TCP for local ports, HTTP for remote)
 *   GET /api/logs          SSE stream tailing <repo>/.otto/events.log
 *   GET /api/transactions  placeholder data-transaction feed
 *   GET /api/design        Figma link status (no token)
 *   POST /api/design/cloud save token + Figma URL
 *   POST /api/design/local save local design-file label/path
 *   POST /api/design/test  token check and optional file metadata fetch
 *
 * Launch via `otto dashboard` (cli/commands/dashboard.js) or directly:
 *   node dashboard/server.js [repoRoot] [--port 4599]
 */
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { designStatus, saveCloudLink, saveLocalLink, testDesignConnection } from '../root/engine/src/design/status.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OTTO_HOME = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

/* --------------------------- config + system model --------------------------- */

function findConfig(startDir) {
  let dir = path.resolve(startDir || process.cwd());
  const root = path.parse(dir).root;
  while (true) {
    const c = path.join(dir, 'otto.config.json');
    if (fs.existsSync(c)) return c;
    if (dir === root) return null;
    dir = path.dirname(dir);
  }
}

function readJSON(p, fallback = {}) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return fallback;
  }
}

/**
 * Build the system model: every app/database grouped by role, local + remote.
 * Prefers config.apps; fills gaps from detected.roles.*.apps so every folder
 * in a slot appears. Tech/purpose/relationships come from detection first,
 * then the pattern preset, then the app declaration.
 */
function buildSystem(repoRoot) {
  const cfgPath = path.join(repoRoot, 'otto.config.json');
  const cfg = readJSON(cfgPath, {});
  const patternId = cfg.activePattern || cfg.activeBranch || null;
  let patternStack = {};
  if (patternId) {
    const bc = readJSON(path.join(OTTO_HOME, 'patterns', patternId, 'pattern.config.json'), {});
    patternStack = bc.stack || {};
  }

  const roleOrder = ['server', 'client', 'webApps', 'database'];
  const apps = [];
  const seen = new Set();

  const fromApps = cfg.apps && typeof cfg.apps === 'object' ? cfg.apps : {};
  const detectedRoles = cfg.detected?.roles && typeof cfg.detected.roles === 'object' ? cfg.detected.roles : {};
  const roleKeys = [...roleOrder, ...Object.keys(fromApps), ...Object.keys(detectedRoles)]
    .filter((r, i, all) => all.indexOf(r) === i);

  for (const role of roleKeys) {
    const declared = Array.isArray(fromApps[role]) ? fromApps[role] : [];
    const detectedApps = Array.isArray(detectedRoles[role]?.apps) ? detectedRoles[role].apps : [];
    const byKey = new Map();
    for (const app of declared) {
      const key = `${role}:${app.name || app.dir || 'app'}`;
      byKey.set(key, { ...app, _from: 'apps' });
    }
    for (const app of detectedApps) {
      const key = `${role}:${app.name || app.dir || 'app'}`;
      const cur = byKey.get(key);
      if (!cur) byKey.set(key, { ...app, kind: app.kind || 'app', _from: 'detected' });
      else {
        byKey.set(key, {
          ...app,
          ...cur,
          purpose: cur.purpose || app.purpose,
          relationships: (cur.relationships && cur.relationships.length) ? cur.relationships : app.relationships,
          database: cur.database || app.database,
          tech: cur.tech || app.tech || (app.techs && app.techs[0]) || null,
          techs: cur.techs || app.techs,
          stackAppRole: cur.stackAppRole || app.stackAppRole,
          hasLocalDatabase: typeof cur.hasLocalDatabase === 'boolean' ? cur.hasLocalDatabase : app.hasLocalDatabase,
        });
      }
    }
    if (!byKey.size && cfg.roles && cfg.roles[role]) {
      const dir = String(cfg.roles[role]);
      byKey.set(`${role}:${path.basename(dir)}`, { name: path.basename(dir), dir });
    }
    for (const app of byKey.values()) {
      const card = normalizeApp(role, app, patternStack, detectedRoles[role]);
      if (seen.has(card.id)) continue;
      seen.add(card.id);
      apps.push(card);
    }
  }

  return {
    projectName: cfg.projectName || path.basename(repoRoot),
    description: cfg.description || null,
    activePattern: patternId,
    stackCode: cfg.stackCode || null,
    gitMode: cfg.git?.mode || 'universal',
    repoRoot,
    apps,
    networkArchitecture: cfg.networkArchitecture || cfg.detected?.networkArchitecture || null,
    generatedAt: new Date().toISOString(),
  };
}

function normalizeApp(role, app, patternStack, detectedRole) {
  const name = app.name || (app.dir ? path.basename(app.dir) : role);
  const id = `${role}:${name}`;
  const detectedMatch = Array.isArray(detectedRole?.apps)
    ? detectedRole.apps.find((a) => a.name === name || a.dir === app.dir)
    : null;
  const tech = app.tech
    || (app.techs && app.techs[0])
    || detectedMatch?.tech
    || (detectedMatch?.techs && detectedMatch.techs[0])
    || patternStack[role]
    || null;
  return {
    id,
    role,
    name,
    dir: app.dir || null,
    kind: app.kind || (role === 'database' ? 'database' : 'app'),
    tech,
    techs: app.techs || detectedMatch?.techs || (tech ? [tech] : []),
    purpose: app.purpose || detectedMatch?.purpose || null,
    stackAppRole: app.stackAppRole || detectedMatch?.stackAppRole || 'UNKNOWN',
    hasLocalDatabase: typeof app.hasLocalDatabase === 'boolean'
      ? app.hasLocalDatabase
      : (typeof detectedMatch?.hasLocalDatabase === 'boolean'
        ? detectedMatch.hasLocalDatabase
        : Boolean(app.database || detectedMatch?.database)),
    relationships: app.relationships || detectedMatch?.relationships || [],
    database: app.database || detectedMatch?.database || null,
    status: app.status || {},
  };
}

/* ------------------------------- status probes ------------------------------- */

function probeTcp(host, port, timeout = 900) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let done = false;
    const finish = (state) => {
      if (done) return;
      done = true;
      try { socket.destroy(); } catch { /* noop */ }
      resolve(state);
    };
    socket.setTimeout(timeout);
    socket.once('connect', () => finish('on'));
    socket.once('timeout', () => finish('off'));
    socket.once('error', () => finish('off'));
    try { socket.connect(port, host || 'localhost'); } catch { finish('off'); }
  });
}

function probeHttp(url, timeout = 1500) {
  return new Promise((resolve) => {
    const httpMod = url.startsWith('https:') ? https : http;
    try {
      const req = httpMod.request(url, { method: 'GET', timeout }, (res) => {
        res.resume();
        resolve(res.statusCode && res.statusCode < 500 ? 'connected' : 'off');
      });
      req.on('timeout', () => { req.destroy(); resolve('off'); });
      req.on('error', () => resolve('off'));
      req.end();
    } catch {
      resolve('off');
    }
  });
}

async function probeApp(app) {
  const out = { id: app.id, local: null, remote: null, state: 'unknown' };
  const s = app.status || {};
  if (s.local && s.local.port) {
    out.local = await probeTcp(s.local.host || 'localhost', s.local.port);
  }
  if (s.remote && s.remote.url) {
    const base = s.remote.url.replace(/\/$/, '');
    const url = s.remote.healthPath ? base + s.remote.healthPath : base;
    out.remote = await probeHttp(url);
  }
  // Aggregate: connected(remote) or on(local) beats off; nothing configured => unknown.
  if (out.remote === 'connected' || out.local === 'on') out.state = out.remote === 'connected' ? 'connected' : 'on';
  else if (out.local === 'off' || out.remote === 'off') out.state = 'off';
  else out.state = 'unknown';
  return out;
}

/* --------------------------------- logs (SSE) -------------------------------- */

function eventsLogPath(repoRoot) {
  return path.join(repoRoot, '.otto', 'events.log');
}

function readEvents(repoRoot, limit = 200) {
  const p = eventsLogPath(repoRoot);
  if (!fs.existsSync(p)) return [];
  const lines = fs.readFileSync(p, 'utf8').split('\n').filter(Boolean).slice(-limit);
  const out = [];
  for (const l of lines) {
    try { out.push(JSON.parse(l)); } catch { /* skip */ }
  }
  return out;
}

function streamLogs(repoRoot, req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  // Replay recent history first.
  for (const e of readEvents(repoRoot, 100)) {
    res.write(`data: ${JSON.stringify(e)}\n\n`);
  }
  const p = eventsLogPath(repoRoot);
  let size = fs.existsSync(p) ? fs.statSync(p).size : 0;

  const tick = setInterval(() => {
    try {
      if (!fs.existsSync(p)) return;
      const stat = fs.statSync(p);
      if (stat.size > size) {
        const fd = fs.openSync(p, 'r');
        const buf = Buffer.alloc(stat.size - size);
        fs.readSync(fd, buf, 0, buf.length, size);
        fs.closeSync(fd);
        size = stat.size;
        for (const line of buf.toString('utf8').split('\n').filter(Boolean)) {
          try { JSON.parse(line); res.write(`data: ${line}\n\n`); } catch { /* skip partial */ }
        }
      } else if (stat.size < size) {
        size = stat.size; // file rotated/truncated
      }
    } catch { /* ignore */ }
  }, 1000);

  const heartbeat = setInterval(() => res.write(': ping\n\n'), 15000);

  req.on('close', () => { clearInterval(tick); clearInterval(heartbeat); });
}

/* --------------------------------- http server ------------------------------- */

function sendJSON(res, obj, code = 200) {
  const body = JSON.stringify(obj, null, 2);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body);
}

function serveStatic(res, urlPath) {
  let rel = urlPath === '/' ? '/index.html' : urlPath;
  rel = rel.split('?')[0];
  const filePath = path.join(PUBLIC_DIR, path.normalize(rel).replace(/^(\.\.[/\\])+/, ''));
  if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('not found');
    return;
  }
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

function configForDesign(repoRoot) {
  const raw = readJSON(path.join(repoRoot, 'otto.config.json'), {});
  const patternId = raw.activePattern || raw.activeBranch || null;
  let patternMeta = null;
  if (patternId && patternId !== 'synthesized') {
    const bc = readJSON(path.join(OTTO_HOME, 'patterns', patternId, 'pattern.config.json'), null);
    if (bc && bc.stack) patternMeta = { stack: bc.stack };
  }
  const roles = {};
  for (const [role, rel] of Object.entries(raw.roles || {})) {
    if (typeof rel === 'string') roles[role] = path.isAbsolute(rel) ? rel : path.join(repoRoot, rel);
  }
  return { ...raw, repoRoot, patternMeta, roles, activePattern: patternId };
}

export function createDashboardServer(repoRoot) {
  return http.createServer(async (req, res) => {
    const url = req.url || '/';
    const pathname = url.split('?')[0];
    try {
      if (pathname === '/api/system') return sendJSON(res, buildSystem(repoRoot));
      if (pathname === '/api/status') {
        const system = buildSystem(repoRoot);
        const statuses = await Promise.all(system.apps.map(probeApp));
        return sendJSON(res, { at: new Date().toISOString(), statuses });
      }
      if (pathname.startsWith('/api/logs')) return streamLogs(repoRoot, req, res);
      if (pathname === '/api/transactions') {
        // Placeholder feed (real data-transaction capture is future work).
        return sendJSON(res, {
          at: new Date().toISOString(),
          placeholder: true,
          note: 'Data-transaction capture is not implemented yet.',
          transactions: [],
        });
      }
      if (pathname === '/api/design' && req.method === 'GET') {
        return sendJSON(res, designStatus(repoRoot, configForDesign(repoRoot)));
      }
      if (pathname === '/api/design/cloud' && req.method === 'POST') {
        const body = await readBody(req);
        const saved = saveCloudLink(repoRoot, body);
        return sendJSON(res, { ...saved, status: designStatus(repoRoot, configForDesign(repoRoot)) });
      }
      if (pathname === '/api/design/local' && req.method === 'POST') {
        const body = await readBody(req);
        const local = saveLocalLink(repoRoot, body);
        return sendJSON(res, { local, status: designStatus(repoRoot, configForDesign(repoRoot)) });
      }
      if (pathname === '/api/design/test' && req.method === 'POST') {
        const body = await readBody(req);
        const test = await testDesignConnection(repoRoot, body);
        return sendJSON(res, { test, status: designStatus(repoRoot, configForDesign(repoRoot)) });
      }
      return serveStatic(res, url);
    } catch (e) {
      sendJSON(res, { error: e.message }, 500);
    }
  });
}

/* ----------------------------------- CLI ------------------------------------- */

function parsePort(argv, fallback) {
  const i = argv.indexOf('--port');
  if (i >= 0 && argv[i + 1]) return parseInt(argv[i + 1], 10) || fallback;
  if (process.env.OTTO_DASHBOARD_PORT) return parseInt(process.env.OTTO_DASHBOARD_PORT, 10) || fallback;
  return fallback;
}

export function startDashboard(argv = []) {
  const positional = argv.find((a) => !a.startsWith('--') && argv[argv.indexOf(a) - 1] !== '--port');
  const startDir = positional ? path.resolve(positional) : process.cwd();
  const cfgPath = findConfig(startDir);
  const repoRoot = cfgPath ? path.dirname(cfgPath) : startDir;
  const port = parsePort(argv, 4599);

  if (!cfgPath) {
    console.error(`[otto:dashboard] warning: no otto.config.json found from ${startDir}. Serving with an empty system model.`);
  }

  const server = createDashboardServer(repoRoot);
  server.listen(port, () => {
    console.error(`[otto:dashboard] http://localhost:${port}  (project: ${path.basename(repoRoot)})`);
  });
  return { server, port, repoRoot };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  startDashboard(process.argv.slice(2));
}
