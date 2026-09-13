/**
 * stackArchitecture.js — stack-app roles + network architecture summary.
 *
 * Folder slots (client / server / webApps) say *where* an app lives.
 * A stack-app role says *what it is* in the project's network:
 *   MAIN SERVER API | ADMIN WEBAPP | MOBILE CLIENT | PUBLIC WEBAPP |
 *   NATIVE DESKTOP CLIENT | UNKNOWN
 *
 * The network architecture summary describes how those apps talk, with
 * example API requests and a Mermaid diagram.
 */

export const STACK_APP_ROLES = [
  'MAIN SERVER API',
  'ADMIN WEBAPP',
  'MOBILE CLIENT',
  'PUBLIC WEBAPP',
  'NATIVE DESKTOP CLIENT',
  'UNKNOWN',
];

const DESKTOP_TECH = new Set(['tauri', 'electron', 'dotnet-maui']);
const MOBILE_TECH = new Set([
  'flutter',
  'react-native-expo',
  'capacitor',
  'ionic',
  'native-ios',
  'native-android',
]);
const API_TECH = new Set(['node-apollo-graphql', 'strapi']);

const CONSUMER_ROLES = new Set([
  'ADMIN WEBAPP',
  'MOBILE CLIENT',
  'PUBLIC WEBAPP',
  'NATIVE DESKTOP CLIENT',
]);

function haystack(app) {
  // Do not use fallback purpose copy (it mentions "admin"/"client" generically
  // and would mis-label unlabeled apps). Only name, package id, and a
  // package/README-authored purpose count as evidence.
  const authored = app.purposeSource === 'package' || app.purposeSource === 'readme'
    ? app.purpose
    : (app.pkgDescription || '');
  return [app.name, app.pkgName, authored, ...(app.techs || [])]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function appRef(app) {
  return `${app.role}:${app.name}`;
}

function safeId(name) {
  const id = String(name || 'app').replace(/[^A-Za-z0-9_]/g, '_');
  return id.match(/^[A-Za-z]/) ? id : `app_${id}`;
}

/**
 * Classify one app into a stack-app role. Returns UNKNOWN when the
 * folder slot + tech + name/purpose do not make a confident match.
 */
export function inferStackAppRole(app, allApps = []) {
  const text = haystack(app);
  const techs = app.techs || [];
  const platform = app.platform;
  const slot = app.role;

  if (
    platform === 'desktop'
    || techs.some((t) => DESKTOP_TECH.has(t))
    || /\b(desktop|tauri|electron)\b/.test(text)
  ) {
    return 'NATIVE DESKTOP CLIENT';
  }

  if (
    platform === 'mobile'
    || techs.some((t) => MOBILE_TECH.has(t))
    || /\b(mobile|ios|android|expo|react[- ]?native)\b/.test(text)
  ) {
    return 'MOBILE CLIENT';
  }

  if (slot === 'server') {
    if (techs.some((t) => API_TECH.has(t)) || /\b(api|graphql|strapi|backend)\b/.test(text)) {
      return 'MAIN SERVER API';
    }
    const servers = allApps.filter((a) => a.role === 'server');
    if (servers.length <= 1) return 'MAIN SERVER API';
    if (techs.length) return 'MAIN SERVER API';
    return 'UNKNOWN';
  }

  if (slot === 'webApps') {
    if (/\b(admin|operator|back-?office|backoffice|dashboard)\b/.test(text)) {
      return 'ADMIN WEBAPP';
    }
    if (
      techs.includes('laravel')
      || /\b(shop|store|public|marketing|www|site)\b/.test(text)
    ) {
      return 'PUBLIC WEBAPP';
    }
    return 'UNKNOWN';
  }

  if (slot === 'client') return 'UNKNOWN';
  return 'UNKNOWN';
}

/**
 * True when THIS app folder owns a locally connected database (Sequelize,
 * Prisma, Eloquent, SQLite in this project dir, …). False when it only
 * reads data through another app's API. Consuming a server is not a local DB.
 */
export function inferHasLocalDatabase(app) {
  if (typeof app.hasLocalDatabase === 'boolean') return app.hasLocalDatabase;
  if (app.database && (app.database.tech || app.database.name || app.database.kind === 'database')) {
    return true;
  }
  return false;
}

/**
 * Stamp `stackAppRole` and `hasLocalDatabase` on every app after the full set
 * is known. hasLocalDatabase is only about a DB connected to that app folder —
 * not data fetched from another server.
 */
export function assignStackAppRoles(apps) {
  for (const app of apps) {
    if (!(app.stackAppRole && STACK_APP_ROLES.includes(app.stackAppRole) && app.stackAppRole !== 'UNKNOWN')) {
      app.stackAppRole = inferStackAppRole(app, apps);
    }
    app.hasLocalDatabase = inferHasLocalDatabase(app);
    if (!app.hasLocalDatabase) {
      // Do not leave a stale database object on an app that only talks HTTP.
      if (app.database && !app.database.tech && !app.database.name) app.database = null;
    }
  }
  return apps;
}

function hostHint(app) {
  const port = app.status?.local?.port;
  if (port) return `http://localhost:${port}`;
  if (app.stackAppRole === 'MAIN SERVER API') return 'http://localhost:4000';
  if (app.stackAppRole === 'ADMIN WEBAPP' || app.stackAppRole === 'PUBLIC WEBAPP') return 'http://localhost:5173';
  return `http://${app.name}.local`;
}

function exampleRequest(from, to) {
  const techs = to.techs || [];
  const fromRef = appRef(from);
  const toRef = appRef(to);
  const base = hostHint(to);

  if (techs.includes('node-apollo-graphql')) {
    return {
      from: fromRef,
      fromStackRole: from.stackAppRole,
      to: toRef,
      toStackRole: to.stackAppRole,
      protocol: 'GraphQL',
      method: 'POST',
      path: '/graphql',
      example: `POST ${base}/graphql\n{ "query": "{ me { id name } }" }`,
    };
  }
  if (techs.includes('strapi')) {
    return {
      from: fromRef,
      fromStackRole: from.stackAppRole,
      to: toRef,
      toStackRole: to.stackAppRole,
      protocol: 'REST',
      method: 'GET',
      path: '/api/:contentType',
      example: `GET ${base}/api/articles`,
    };
  }
  if (techs.includes('laravel')) {
    return {
      from: fromRef,
      fromStackRole: from.stackAppRole,
      to: toRef,
      toStackRole: to.stackAppRole,
      protocol: 'HTTP',
      method: 'GET',
      path: '/',
      example: `GET ${base}/  (same-origin Blade / JSON)`,
    };
  }
  return {
    from: fromRef,
    fromStackRole: from.stackAppRole,
    to: toRef,
    toStackRole: to.stackAppRole,
    protocol: 'REST',
    method: 'GET',
    path: '/api',
    example: `GET ${base}/api`,
  };
}

function mermaidDiagram(apps, requests) {
  const lines = ['flowchart LR'];
  const used = new Set();
  const node = (app) => {
    const id = safeId(app.name);
    if (!used.has(id)) {
      used.add(id);
      const role = app.stackAppRole || 'UNKNOWN';
      const db = app.hasLocalDatabase ? ' · local DB' : '';
      lines.push(`  ${id}["${app.name}<br/>${role}${db}"]`);
    }
    return id;
  };
  for (const app of apps) node(app);
  const seenEdge = new Set();
  for (const req of requests) {
    const from = apps.find((a) => appRef(a) === req.from);
    const to = apps.find((a) => appRef(a) === req.to);
    if (!from || !to) continue;
    const key = `${safeId(from.name)}>${safeId(to.name)}>${req.method} ${req.path}`;
    if (seenEdge.has(key)) continue;
    seenEdge.add(key);
    lines.push(`  ${safeId(from.name)} -->|"${req.method} ${req.path}"| ${safeId(to.name)}`);
  }
  for (const app of apps) {
    if (!app.hasLocalDatabase) continue;
    const dbId = `${safeId(app.name)}_db`;
    lines.push(`  ${dbId}[("${app.name}-db<br/>${app.database.tech || 'database'}")]`);
    lines.push(`  ${safeId(app.name)} --- ${dbId}`);
  }
  if (lines.length === 1) {
    for (const app of apps) node(app);
  }
  return lines.join('\n');
}

function proseSummary(apps, requests) {
  if (!apps.length) {
    return 'No applications detected yet. Drop apps into server/, client/, and webApps/ and re-run detection.';
  }
  const labeled = apps.filter((a) => a.stackAppRole && a.stackAppRole !== 'UNKNOWN');
  const unknown = apps.filter((a) => !a.stackAppRole || a.stackAppRole === 'UNKNOWN');
  const parts = [];
  parts.push(
    `This otto project has ${apps.length} application${apps.length === 1 ? '' : 's'}`
    + (labeled.length ? `, classified as: ${labeled.map((a) => `${a.name} (${a.stackAppRole})`).join(', ')}.` : '.')
  );
  if (unknown.length) {
    parts.push(`UNKNOWN (could not classify): ${unknown.map((a) => a.name).join(', ')}.`);
  }
  const apis = apps.filter((a) => a.stackAppRole === 'MAIN SERVER API');
  const consumers = apps.filter((a) => CONSUMER_ROLES.has(a.stackAppRole));
  if (apis.length && consumers.length) {
    parts.push(
      `${consumers.map((a) => `${a.name} (${a.stackAppRole})`).join(', ')}`
      + ` send HTTP/API requests to ${apis.map((a) => `${a.name} (${a.stackAppRole})`).join(', ')}.`
    );
  } else if (apis.length && !consumers.length) {
    parts.push(`${apis.map((a) => a.name).join(', ')} expose${apis.length === 1 ? 's' : ''} an API; no classified consumer apps were found.`);
  }
  const monoliths = apps.filter((a) => (a.techs || []).includes('laravel'));
  if (monoliths.length) {
    parts.push(
      `${monoliths.map((a) => a.name).join(', ')} ${monoliths.length === 1 ? 'is a' : 'are'} self-contained web stack${monoliths.length === 1 ? '' : 's'} (UI + server + data on one origin).`
    );
  }
  const withDb = apps.filter((a) => a.hasLocalDatabase);
  const withoutDb = apps.filter((a) => !a.hasLocalDatabase);
  if (withDb.length) {
    parts.push(
      `Locally connected databases (owned by that app folder, not fetched via another server): ${withDb.map((a) => `${a.name} → ${a.database?.tech || 'database'}`).join(', ')}.`
    );
  }
  if (withoutDb.length) {
    parts.push(
      `No locally connected database: ${withoutDb.map((a) => a.name).join(', ')}`
      + ` (they may still request data through a MAIN SERVER API).`
    );
  }
  if (requests.length) {
    parts.push(`Typical traffic: ${requests.map((r) => `${r.from} ${r.method} ${r.path} → ${r.to}`).join('; ')}.`);
  }
  return parts.join(' ');
}

/**
 * Build the tech stack network architecture summary for a set of apps
 * that already have stackAppRole (and relationships).
 */
export function buildNetworkArchitecture(apps) {
  const list = Array.isArray(apps) ? apps : [];
  const requests = [];
  const apis = list.filter((a) => a.stackAppRole === 'MAIN SERVER API');
  const consumers = list.filter((a) => CONSUMER_ROLES.has(a.stackAppRole));

  for (const from of consumers) {
    const monolith = (from.techs || []).includes('laravel');
    if (monolith) continue;
    for (const to of apis) {
      requests.push(exampleRequest(from, to));
    }
  }
  // Laravel public/admin web apps still show a same-origin request.
  for (const app of list) {
    if (!(app.techs || []).includes('laravel')) continue;
    requests.push(exampleRequest(app, app));
  }
  // Fallback: uses consumes relationships when no stack roles matched.
  if (!requests.length) {
    for (const from of list) {
      for (const rel of from.relationships || []) {
        if (rel.type !== 'consumes') continue;
        const to = list.find((a) => appRef(a) === rel.to);
        if (to) requests.push(exampleRequest(from, to));
      }
    }
  }

  return {
    summary: proseSummary(list, requests),
    exampleRequests: requests,
    mermaid: mermaidDiagram(list, requests),
  };
}

export default {
  STACK_APP_ROLES,
  inferStackAppRole,
  assignStackAppRoles,
  inferHasLocalDatabase,
  buildNetworkArchitecture,
};
