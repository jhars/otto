/**
 * otto init — interactive project setup (mirrors the GMF `create` flow, adapted
 * to the otto taxonomy + engine).
 *
 * Terminal command (not an AI chat command). It is deterministic for prompts +
 * scaffolding, but engine/agent-assisted: it runs otto stack detection to
 * suggest a CODE and emits SETUP_PLAN.md as a hand-off for the Cursor agent.
 *
 * Non-interactive: pass --yes (a.k.a. -y) to accept all defaults; any flag also
 * overrides its prompt (see parseArgs). This powers automated/CI setup.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { Prompter, banner, step, ok, warn, info, c } from '../lib/ui.js';
import { writeProjectConfig, readConfig } from '../lib/projectConfig.js';
import { applyGitMode, GIT_MODES, collectAppDirs } from '../lib/gitMode.js';
import { linkRepo, collectLinkedDirs, inferLinkMechanism, ROLE_SLOTS } from '../lib/linkRepo.js';
import { inferStackAppRole, buildNetworkArchitecture } from '../../root/engine/src/config/stackArchitecture.js';
import { syncAppCommands } from '../../root/engine/src/config/appCommands.js';

/** Expand a leading ~ and resolve to an absolute path. */
function expandPath(p) {
  if (!p) return p;
  const s = p.replace(/^~(?=$|\/)/, process.env.HOME || '~');
  return path.resolve(process.cwd(), s);
}

const STACK_MODE_CHOICES = [
  { label: 'Choose a pre-existing tech stack (CODE)', value: 'existing' },
  { label: 'Create a new tech stack', value: 'create' },
  { label: 'None — start a new project without a stack', value: 'none' },
  {
    label: 'I will add project folders to the server/client/webapp directories and you can auto-detect',
    value: 'autodetect',
  },
];
const TYPE_CHOICES = [
  { label: 'Full-Stack (server + client + webApp)', value: 'fullstack' },
  { label: 'Mobile app (client + server)', value: 'mobile' },
  { label: 'Website / WebApp only', value: 'webapp' },
  { label: 'Server + database (API backend)', value: 'server' },
];
const DB_CHOICES = [
  { label: 'PostgreSQL', value: 'postgresql' },
  { label: 'SQLite (lightweight)', value: 'sqlite' },
  { label: 'None', value: 'none' },
];
const GIT_MODE_CHOICES = [
  { label: 'universal — one repo at the project root (simple)', value: 'universal' },
  { label: 'per-app — an independent repo inside each app dir (isolated)', value: 'per-app' },
  { label: 'linked — attach pre-existing repos in place; each keeps its own git', value: 'linked' },
];

function parseArgs(argv) {
  const args = { _: [], yes: false, skipInstall: false, noGit: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    switch (a) {
      case '--yes': case '-y': args.yes = true; break;
      case '--skip-install': args.skipInstall = true; break;
      case '--no-git': args.noGit = true; break;
      case '--name': args.name = argv[++i]; break;
      case '--description': case '--desc': args.description = argv[++i]; break;
      case '--pattern': case '--code': case '--stack': args.pattern = argv[++i]; break;
      case '--stack-mode': args.stackMode = argv[++i]; break;
      case '--type': args.type = argv[++i]; break;
      case '--server': args.server = argv[++i]; break;
      case '--client': args.client = argv[++i]; break;
      case '--webapp': args.webapp = argv[++i]; break;
      case '--link-server': args.linkServer = argv[++i]; break;
      case '--link-client': args.linkClient = argv[++i]; break;
      case '--link-webapp': args.linkWebapp = argv[++i]; break;
      case '--database': case '--db': args.database = argv[++i]; break;
      case '--db-name': args.dbName = argv[++i]; break;
      case '--git-mode': args.gitMode = argv[++i]; break;
      default:
        if (a.startsWith('--')) { /* ignore unknown flag */ }
        else args._.push(a);
    }
  }
  return args;
}

function indexOfValue(choices, value, fallback = 0) {
  const i = choices.findIndex((ch) => ch.value === value);
  return i >= 0 ? i : fallback;
}

/** Load every patterns/<id>/pattern.config.json as a stack CODE entry. */
function listAvailableStacks(ottoHome) {
  const dir = path.join(ottoHome, 'patterns');
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const cfgPath = path.join(dir, entry.name, 'pattern.config.json');
    if (!fs.existsSync(cfgPath)) continue;
    try {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      const id = cfg.id || entry.name;
      const code = cfg.code || id;
      const display = cfg.displayName || code;
      out.push({
        id,
        code,
        displayName: display,
        aliases: Array.isArray(cfg.aliases) ? cfg.aliases : [],
        label: `${code} — ${display.replace(new RegExp(`^${code}\\s*[—\\-]\\s*`), '')}`,
      });
    } catch {
      /* skip bad configs */
    }
  }
  return out.sort((a, b) => a.code.localeCompare(b.code));
}

/** Resolve a user label (id, CODE, or alias) to a stack entry. */
function resolveStackRef(label, stacks) {
  if (!label) return null;
  const needle = String(label).trim().toLowerCase();
  return stacks.find((s) =>
    s.id.toLowerCase() === needle
    || s.code.toLowerCase() === needle
    || s.aliases.some((a) => String(a).toLowerCase() === needle)
  ) || null;
}

/**
 * Scaffold a new stack under patterns/<id> via otto-pattern.sh, then stamp
 * morphable code / aliases onto pattern.config.json.
 */
function createNewStack(ottoHome, { id, code, displayName }) {
  const script = path.join(ottoHome, 'tools', 'otto-pattern.sh');
  const r = spawnSync('bash', [script, id, displayName], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`otto-pattern.sh failed (exit ${r.status})`);
  const cfgPath = path.join(ottoHome, 'patterns', id, 'pattern.config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  cfg.code = code;
  cfg.aliases = Array.from(new Set([code, code.toLowerCase(), id]));
  cfg.displayName = displayName;
  cfg.constraints = cfg.constraints || {
    summary: `${code} stack — scaffolded stub. Fill in constraints as the adapter matures.`,
    language: [],
    network: [],
    data: [],
    notes: ['Scaffolded by otto init. Implement adapter + detect signatures next.'],
  };
  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + '\n');
  return { id, code, displayName };
}

/** Copy a template file, substituting {{TOKENS}}. */
function copyTemplate(src, dest, replacements) {
  let content = fs.readFileSync(src, 'utf8');
  for (const [k, v] of Object.entries(replacements)) {
    content = content.replace(new RegExp(k.replace(/[{}]/g, '\\$&'), 'g'), v);
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, content);
}

function scaffoldRoles(opts) {
  const { projectDir, pattern, ottoHome, roles, replacements } = opts;
  const boilerplate = pattern
    ? path.join(ottoHome, 'patterns', pattern, 'templates', 'boilerplate')
    : null;
  const hasBoilerplate = Boolean(boilerplate && fs.existsSync(boilerplate));

  const ensure = (rel, subdirs) => {
    const dir = path.join(projectDir, rel);
    for (const s of subdirs) fs.mkdirSync(path.join(dir, s), { recursive: true });
    return dir;
  };

  if (roles.server) {
    const dir = ensure(roles.server, ['src/graphql', 'src/models', 'database/migrations']);
    const tpl = hasBoilerplate ? path.join(boilerplate, 'server.package.json') : null;
    if (tpl && fs.existsSync(tpl)) copyTemplate(tpl, path.join(dir, 'package.json'), replacements);
    else writeStubPackage(dir, `${replacements['{{PROJECT_NAME}}']}-server`);
  }
  if (roles.client) {
    const dir = ensure(roles.client, ['src/views', 'src/API', 'src/navigation', 'src/generated']);
    const tpl = hasBoilerplate ? path.join(boilerplate, 'client.package.json') : null;
    if (tpl && fs.existsSync(tpl)) copyTemplate(tpl, path.join(dir, 'package.json'), replacements);
    else writeStubPackage(dir, `${replacements['{{PROJECT_NAME}}']}-client`);
  }
  if (roles.webApps) {
    const dir = ensure(roles.webApps, ['src']);
    const tpl = hasBoilerplate ? path.join(boilerplate, 'webapp.package.json') : null;
    if (tpl && fs.existsSync(tpl)) copyTemplate(tpl, path.join(dir, 'package.json'), replacements);
    else writeStubPackage(dir, `${replacements['{{PROJECT_NAME}}']}-webapp`);
  }
}

/** Empty role slots for the auto-detect path — user drops apps in later. */
function ensureEmptyRoleSlots(projectDir) {
  for (const slot of ['server', 'client', 'webApps']) {
    fs.mkdirSync(path.join(projectDir, slot), { recursive: true });
  }
}

function writeStubPackage(dir, name, angular = false) {
  const pkg = angular
    ? { name, version: '0.1.0', private: true, dependencies: { '@angular/core': '^17.0.0', '@angular/common': '^17.0.0', '@angular/router': '^17.0.0' } }
    : { name, version: '0.1.0', private: true };
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify(pkg, null, 2) + '\n');
}

function writeHooks(projectDir, ottoHome) {
  const hookScript = path.join(ottoHome, 'root', 'hooks', 'otto-hook.js');
  const hooks = {
    version: '1.0',
    hooks: { 'command-submit': { enabled: true, pattern: '^/otto-.*', handler: 'otto-context-injector' } },
    handlers: {
      'otto-context-injector': {
        type: 'script',
        script: hookScript,
        env: { OTTO_HOME: ottoHome, PROJECT_ROOT: '.' },
      },
    },
    contextInjection: { enabled: true, strategy: 'prepend', priority: ['CRITICAL', 'HIGH'], maxContextSize: '200000' },
  };
  fs.mkdirSync(path.join(projectDir, '.cursor'), { recursive: true });
  fs.writeFileSync(path.join(projectDir, '.cursor', 'hooks.json'), JSON.stringify(hooks, null, 2) + '\n');
}

/** Wire MCP only (no pattern → no command resolve). Used for none / autodetect. */
function ensureMcpOnly(projectDir, ottoHome) {
  const mcp = path.join(projectDir, '.cursor', 'mcp.json');
  const engine = path.join(ottoHome, 'root', 'engine', 'src', 'index.js');
  fs.mkdirSync(path.join(projectDir, '.cursor'), { recursive: true });
  const r = spawnSync('node', [path.join(ottoHome, 'tools', 'otto-ensure-mcp.cjs'), mcp, engine], { stdio: 'inherit' });
  return r.status === 0;
}

const INIT_PURPOSE = {
  server: 'Backend/API service. Provides data and business logic to client and web applications in this otto project.',
  client: 'Non-browser client (desktop or mobile). Consumes the project server API.',
  webApps: 'Browser web application (admin, portal, or site). Consumes the project server API unless it is a self-contained monolith.',
};

function initRelationships(roles) {
  const names = {};
  for (const [role, dir] of Object.entries(roles || {})) names[role] = path.basename(dir);
  const rels = { server: [], client: [], webApps: [] };
  if (names.server && names.client) {
    rels.server.push({ to: `client:${names.client}`, role: 'client', name: names.client, type: 'serves', note: `Provides the API the ${names.client} client consumes.` });
    rels.client.push({ to: `server:${names.server}`, role: 'server', name: names.server, type: 'consumes', note: `Consumes the ${names.server} API.` });
  }
  if (names.server && names.webApps) {
    rels.server.push({ to: `webApps:${names.webApps}`, role: 'webApps', name: names.webApps, type: 'serves', note: `Provides the API the ${names.webApps} web app consumes.` });
    rels.webApps.push({ to: `server:${names.server}`, role: 'server', name: names.server, type: 'consumes', note: `Consumes the ${names.server} API from the browser.` });
  }
  if (!names.server && names.webApps && names.client) {
    rels.webApps.push({ to: `client:${names.client}`, role: 'client', name: names.client, type: 'sibling', note: `Peer of the ${names.client} client in this otto project.` });
    rels.client.push({ to: `webApps:${names.webApps}`, role: 'webApps', name: names.webApps, type: 'sibling', note: `Peer of the ${names.webApps} web app.` });
  }
  return rels;
}

function buildApps({ roles, database, dbName, endpoints, links = {} }) {
  const apps = {};
  const push = (role, entry) => { (apps[role] ||= []).push(entry); };
  const linkOf = (role) => (links[role]
    ? { link: { target: links[role].target, external: true, ...(links[role].mechanism ? { mechanism: links[role].mechanism } : {}) } }
    : {});
  const rels = initRelationships(roles);
  const dbOwner = roles.server ? 'server' : roles.webApps ? 'webApps' : roles.client ? 'client' : null;
  const attachDb = (role, name) => {
    if (!database || database === 'none' || role !== dbOwner) return {};
    const db = { name: dbName || `${name}-db`, kind: 'database', tech: database, ownedBy: `${role}:${name}` };
    if (endpoints.database) db.status = endpoints.database;
    return { hasLocalDatabase: true, database: db };
  };
  if (roles.server) {
    const name = path.basename(roles.server);
    const draft = { name, role: 'server', techs: [], purpose: INIT_PURPOSE.server };
    push('server', { name, dir: roles.server, kind: 'app', purpose: INIT_PURPOSE.server, stackAppRole: inferStackAppRole(draft, [draft]), hasLocalDatabase: false, relationships: rels.server, ...attachDb('server', name), ...linkOf('server'), status: endpoints.server });
  }
  if (roles.client) {
    const name = path.basename(roles.client);
    const draft = { name, role: 'client', techs: [], purpose: INIT_PURPOSE.client };
    push('client', { name, dir: roles.client, kind: 'app', purpose: INIT_PURPOSE.client, stackAppRole: inferStackAppRole(draft, [draft]), hasLocalDatabase: false, relationships: rels.client, ...attachDb('client', name), ...linkOf('client'), status: endpoints.client });
  }
  if (roles.webApps) {
    const name = path.basename(roles.webApps);
    const draft = { name, role: 'webApps', techs: [], purpose: INIT_PURPOSE.webApps };
    push('webApps', { name, dir: roles.webApps, kind: 'app', purpose: INIT_PURPOSE.webApps, stackAppRole: inferStackAppRole(draft, [draft]), hasLocalDatabase: false, relationships: rels.webApps, ...attachDb('webApps', name), ...linkOf('webApps'), status: endpoints.webApps });
  }
  return apps;
}

/**
 * Fixed local endpoints for the dashboard status chart. Not prompted during
 * init — edit otto.config.json (or the dashboard later) if you need different
 * hosts/ports.
 *
 * Defaults: Apollo :4000, Expo Metro :8081, Vite :5173 / Angular :4200,
 * Postgres :5432. SQLite has no network endpoint. Health path is stack-agnostic
 * `/health` (not a GraphQL-specific route).
 */
function defaultEndpoints(database) {
  const webPort = 5173;
  const out = {
    server: { local: { host: 'localhost', port: 4000, healthPath: '/health' } },
    client: { local: { host: 'localhost', port: 8081 } },
    webApps: { local: { host: 'localhost', port: webPort } },
  };
  if (database === 'postgresql') {
    out.database = { local: { host: 'localhost', port: 5432 } };
  }
  return out;
}

/**
 * Prompt (or resolve from flags) for Tech Stack mode + CODE.
 * Returns { mode, pattern, stackCode }.
 */
async function resolveTechStack(p, args, { ottoHome, detected }) {
  const stacks = listAvailableStacks(ottoHome);

  // Explicit CODE / pattern / stack flag → existing mode.
  if (args.pattern) {
    const hit = resolveStackRef(args.pattern, stacks);
    if (!hit) {
      warn(`unknown tech stack CODE "${args.pattern}"; available: ${stacks.map((s) => s.code).join(', ') || '(none)'}`);
      throw new Error(`unknown tech stack: ${args.pattern}`);
    }
    return { mode: 'existing', pattern: hit.id, stackCode: hit.code };
  }

  let mode = args.stackMode || null;
  if (!mode) {
    mode = await p.askChoice('Tech Stack:', STACK_MODE_CHOICES, 0);
  }

  if (mode === 'existing') {
    if (!stacks.length) {
      warn('no pre-existing tech stacks found under patterns/');
      info('falling through to create a new one');
      mode = 'create';
    } else {
      const choices = stacks.map((s) => ({ label: s.label, value: s.id }));
      const suggested = resolveStackRef(detected?.activePattern, stacks);
      const defIdx = suggested ? indexOfValue(choices, suggested.id, 0) : 0;
      if (suggested) info(`detection suggested CODE: ${suggested.code}`);
      const pattern = await p.askChoice('Which tech stack CODE?', choices, defIdx);
      const hit = stacks.find((s) => s.id === pattern) || resolveStackRef(pattern, stacks);
      return { mode: 'existing', pattern: hit.id, stackCode: hit.code };
    }
  }

  if (mode === 'create') {
    const rawCode = await p.ask('New stack CODE (short label, e.g. LAXFAN)', 'NEWSTACK');
    const code = String(rawCode || 'NEWSTACK').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const displayName = await p.ask('Display name', `${code} — custom stack`);
    const defaultId = `otto-${code.toLowerCase()}`;
    const id = (await p.ask('Pattern folder id', defaultId)).trim() || defaultId;
    if (fs.existsSync(path.join(ottoHome, 'patterns', id))) {
      throw new Error(`stack folder already exists: patterns/${id}`);
    }
    step(`scaffolding new tech stack ${c.bold(code)} → patterns/${id}`);
    createNewStack(ottoHome, { id, code, displayName });
    ok(`created tech stack CODE ${code}`);
    return { mode: 'create', pattern: id, stackCode: code };
  }

  if (mode === 'none') {
    return { mode: 'none', pattern: null, stackCode: null };
  }

  if (mode === 'autodetect') {
    return { mode: 'autodetect', pattern: null, stackCode: null };
  }

  warn(`unknown stack mode "${mode}", defaulting to none`);
  return { mode: 'none', pattern: null, stackCode: null };
}

function writeSetupPlan({ projectDir, projectName, description, pattern, stackCode, stackMode, type, roles, database, dbName, gitMode, apps, detected, links = {}, networkArchitecture = null }) {
  const lines = [];
  lines.push(`# ${projectName} — otto SETUP_PLAN`);
  lines.push('');
  lines.push('> Agent hand-off generated by `otto init`. This describes the project so the Cursor agent can continue setup and start building.');
  lines.push('');
  if (description) { lines.push(`**Description:** ${description}`); lines.push(''); }
  lines.push('## Stack');
  lines.push(`- Mode: \`${stackMode}\``);
  if (stackCode) lines.push(`- Tech stack CODE: \`${stackCode}\``);
  if (pattern) lines.push(`- Active pattern: \`${pattern}\``);
  else lines.push('- Active pattern: _(none yet)_');
  if (type) lines.push(`- Project type: ${type}`);
  if (detected?.activePattern) lines.push(`- Detection suggested: \`${detected.activePattern}\``);
  lines.push('');

  if (stackMode === 'autodetect') {
    lines.push('## Auto-detect path');
    lines.push('Empty `server/`, `client/`, and `webApps/` slots were created.');
    lines.push('1. Drop your existing app folders into those directories.');
    lines.push('2. Run `otto detect . --write` (or boot the otto engine) to auto-detect the tech stack CODE.');
    lines.push('3. Run `otto install .` once a CODE is written to `otto.config.json`.');
    lines.push('');
  } else if (stackMode === 'none') {
    lines.push('## No stack yet');
    lines.push('Project was started without a tech stack CODE. Pick or create one later, then run `otto install . <pattern-id>`.');
    lines.push('');
  }

  lines.push('## Role slots');
  if (Object.keys(roles).length) {
    for (const [role, dir] of Object.entries(roles)) {
      const meta = links[role];
      const how = meta ? (meta.mechanism === 'absolute' ? 'absolute-path role' : 'symlink') : null;
      const linked = meta ? ` — _linked (${how})_ → \`${meta.target}\`` : '';
      lines.push(`- \`${role}\` → \`${dir}\`${linked}`);
    }
  } else if (stackMode === 'autodetect') {
    lines.push('- `server/` / `client/` / `webApps/` — empty slots awaiting your apps');
  } else {
    lines.push('- _(none)_');
  }
  if (database && database !== 'none') lines.push(`- primary database → ${database}${dbName ? ` (\`${dbName}\`)` : ''} (owned by the primary app folder; other apps may declare their own)`);
  lines.push('');
  lines.push('## Apps (full stack inventory)');
  if (Object.keys(apps).length) {
    for (const [role, list] of Object.entries(apps)) {
      for (const app of list) {
        const ep = app.status?.local ? `local:${app.status.local.host}:${app.status.local.port}` : app.status?.remote ? `remote:${app.status.remote.url}` : 'n/a';
        lines.push(`- **[${role}] ${app.name}** — ${app.stackAppRole || 'UNKNOWN'} — ${ep}`);
        if (app.purpose) lines.push(`  - Purpose: ${app.purpose}`);
        lines.push(`  - Locally connected database: ${app.hasLocalDatabase ? `yes${app.database ? ` (${app.database.tech || app.database.name})` : ''}` : 'no'}`);
        if (Array.isArray(app.relationships) && app.relationships.length) {
          for (const r of app.relationships) {
            lines.push(`  - ${r.type} → \`${r.to}\`${r.note ? ` — ${r.note}` : ''}`);
          }
        }
      }
    }
  } else {
    lines.push('- _(none yet)_');
  }
  lines.push('');
  if (networkArchitecture) {
    lines.push('## Tech stack network architecture summary');
    if (networkArchitecture.summary) lines.push(networkArchitecture.summary, '');
    if (Array.isArray(networkArchitecture.exampleRequests) && networkArchitecture.exampleRequests.length) {
      lines.push('### Example API requests');
      for (const r of networkArchitecture.exampleRequests) {
        lines.push(`- \`${r.from}\` (${r.fromStackRole || '?'}) → \`${r.to}\` (${r.toStackRole || '?'}): \`${r.method} ${r.path}\``);
        if (r.example) lines.push(`  \`\`\`\n  ${r.example.replace(/\n/g, '\n  ')}\n  \`\`\``);
      }
      lines.push('');
    }
    if (networkArchitecture.mermaid) {
      lines.push('### Diagram');
      lines.push('```mermaid');
      lines.push(networkArchitecture.mermaid);
      lines.push('```');
      lines.push('');
    }
  }
  lines.push('## Git strategy');
  lines.push(`- Mode: \`${gitMode}\``);
  if (gitMode === 'per-app') {
    lines.push('- Each app directory is its own git repo. Commit within each app.');
  } else if (gitMode === 'linked') {
    lines.push('- Each app is a pre-existing repo linked (symlinked) in place; it keeps its own git.');
    lines.push('- The root is intentionally NOT a git repo; its `.gitignore` lists the linked app dirs.');
  } else {
    lines.push('- One repo at the project root versions all apps together.');
  }
  lines.push('');
  lines.push('## Next steps for the agent');
  lines.push('1. Open this project in Cursor (the otto-engine MCP server is wired in `.cursor/mcp.json`).');
  if (stackMode === 'autodetect') {
    lines.push('2. After apps are dropped in, run `/otto-detect` (or `otto detect . --write`) to resolve the CODE.');
  } else if (pattern) {
    lines.push('2. Run `/otto-context` to confirm the active stack CODE + constraints.');
  } else {
    lines.push('2. Choose or create a tech stack CODE, then run `otto install`.');
  }
  lines.push('3. Install dependencies in each app dir (`npm install`).');
  lines.push('4. Refer to a specific app with `/<folder-name>` (one command per app in `server/`, `client/`, `webApps/`). Use `/otto-fullstack` (or role commands) for cross-app feature work.');
  lines.push('5. Launch `otto dashboard` to watch app status, engine events, and errors.');
  lines.push('');
  fs.writeFileSync(path.join(projectDir, 'SETUP_PLAN.md'), lines.join('\n'));
}

export async function runInit(argv, { ottoHome }) {
  const args = parseArgs(argv);
  const interactive = !args.yes;
  const p = new Prompter({ interactive });

  banner('otto init', 'set up an otto project');

  // 1) Project directory + identity
  const targetArg = args._[0] || (await p.ask('Project directory (or "." for current)', args.name || 'my-otto-app'));
  const projectDir = path.resolve(process.cwd(), targetArg === '.' ? '.' : targetArg);
  const defaultName = path.basename(projectDir);
  const projectName = args.name || (await p.ask('Project name', defaultName));
  const description = args.description !== undefined ? args.description : (await p.ask('Project description', ''));

  // 2) Engine-assisted suggestion (detect existing apps in the target dir)
  let detected = null;
  try {
    const detectUrl = pathToFileURL(path.join(ottoHome, 'root', 'engine', 'src', 'config', 'detectStack.js')).href;
    const { detectProject } = await import(detectUrl);
    detected = detectProject(projectDir, { ottoHome });
    if (detected?.activePattern) info(`detected an existing stack: ${detected.activePattern}`);
  } catch {
    /* detection is best-effort */
  }

  // 3) Tech Stack (CODE — morphable label for the code pattern)
  let stack;
  try {
    stack = await resolveTechStack(p, args, { ottoHome, detected });
  } catch (e) {
    p.close();
    failOrThrow(e);
    return 1;
  }
  const { mode: stackMode, pattern, stackCode } = stack;

  // 4) Git strategy (required — chosen up front because it shapes the project
  // structure: `linked` assembles pre-existing repos, so the role prompts below
  // ask for existing folders to link instead of scaffolding new ones).
  let gitMode = args.gitMode || (await p.askChoice('Git strategy (chosen once, at setup)', GIT_MODE_CHOICES, 0));
  if (!GIT_MODES.includes(gitMode)) { warn(`unknown git mode "${gitMode}", defaulting to universal`); gitMode = 'universal'; }
  const linkOnly = gitMode === 'linked';
  if (linkOnly && stackMode !== 'autodetect') {
    info('linked git mode: each role points at a pre-existing repo (linked in place; no code moved).');
  }

  // 5–8) Project shape — skipped for autodetect (slots only)
  let type = null;
  let serverName = null;
  let clientName = null;
  let webAppName = null;
  let database = 'none';
  let dbName = null;
  const endpoints = {};
  // role -> { target } for pre-existing folders linked (symlinked) into a slot.
  const linkTargets = {};

  // Resolve one role. In `linked` git mode the role is link-only: it prompts for
  // an existing folder path (blank = skip that role). In universal/per-app it can
  // either link an existing folder (path) or scaffold a new one (directory name).
  const resolveRole = async (role, linkFlag, defaultName) => {
    const nameFlag = role === 'server' ? args.server : role === 'client' ? args.client : args.webapp;
    let target = linkFlag ? expandPath(linkFlag) : null;
    if (!target) {
      const prompt = linkOnly
        ? `Path to existing ${role} repo to link (blank to skip)`
        : `Existing ${role} folder to link (path), or blank to scaffold new`;
      const answer = await p.ask(prompt, '');
      if (answer) target = expandPath(answer);
    }
    if (target) {
      linkTargets[role] = { target };
      // Slot name comes from an explicit --<role> flag or the target's basename.
      return nameFlag || path.basename(target);
    }
    if (linkOnly) return null; // linked mode never scaffolds new folders
    return nameFlag || (await p.ask(`${role} directory name`, defaultName));
  };

  if (stackMode === 'autodetect') {
    info('role slots will be left empty for you to fill; otto will auto-detect later');
  } else {
    type = args.type || (await p.askChoice('What are you building?', TYPE_CHOICES, 0));

    serverName = type !== 'webapp' ? await resolveRole('server', args.linkServer, `${projectName}-api`) : null;
    clientName = (type === 'fullstack' || type === 'mobile') ? await resolveRole('client', args.linkClient, `${projectName}-mobile`) : null;
    webAppName = (type === 'fullstack' || type === 'webapp') ? await resolveRole('webApps', args.linkWebapp, `${projectName}-admin`) : null;

    database = args.database || (await p.askChoice('Database (attached to the primary app folder; each server/webApp/client may also have its own)', DB_CHOICES, type === 'webapp' ? 2 : 0));
    dbName = database !== 'none' ? (args.dbName || (await p.ask('Database name', `${projectName.replace(/-/g, '_')}_dev`))) : null;

    // Hosts/ports are predefined — never prompted. Edit otto.config.json to change.
    const def = defaultEndpoints(database);
    if (serverName) endpoints.server = def.server;
    if (clientName) endpoints.client = def.client;
    if (webAppName) endpoints.webApps = def.webApps;
    if (def.database) endpoints.database = def.database;

    if (linkOnly && Object.keys(linkTargets).length === 0) {
      warn('linked git mode selected but no folders were linked; the project will have empty role slots.');
      info('link repos later with: otto link <role> <path>');
    }
  }

  p.close();

  // ---- Build config ----
  // For each linked role, infer the attach mechanism (symlink vs absolute-path
  // role) from the git strategy, project type, and folder location — never asked.
  // An absolute-path role points `roles.<role>` straight at the target; a symlink
  // role keeps the repo-relative slot path (server/<name>, etc.).
  const linkMeta = {};
  for (const [role, { target }] of Object.entries(linkTargets)) {
    const targetIsRepo = fs.existsSync(path.join(target, '.git'));
    const mechanism = inferLinkMechanism({ gitMode, projectDir, targetPath: target, targetIsRepo });
    linkMeta[role] = { target, mechanism };
  }
  const slotDir = (role, name) => {
    const meta = linkMeta[role];
    if (meta && meta.mechanism === 'absolute') return meta.target;
    return `${ROLE_SLOTS[role]}/${name}`;
  };

  const roles = {};
  if (serverName) roles.server = slotDir('server', serverName);
  if (clientName) roles.client = slotDir('client', clientName);
  if (webAppName) roles.webApps = slotDir('webApps', webAppName);

  const apps = buildApps({ roles, database, dbName, endpoints, links: linkMeta });
  const flatApps = Object.entries(apps).flatMap(([role, list]) =>
    (list || []).filter((a) => a.kind !== 'database').map((a) => ({ ...a, role }))
  );
  const networkArchitecture = flatApps.length ? buildNetworkArchitecture(flatApps) : null;

  const fields = {
    projectName,
    ...(description ? { description } : {}),
    ...(pattern ? { activePattern: pattern } : {}),
    ...(stackCode ? { stackCode } : {}),
    ...(Object.keys(roles).length ? { roles } : {}),
    git: { mode: gitMode },
    ...(Object.keys(apps).length ? { apps } : {}),
    ...(networkArchitecture ? { networkArchitecture } : {}),
    ...(stackMode === 'autodetect' ? { _awaitingDetect: true } : {}),
  };

  console.log('');
  step(`creating project at ${c.bold(projectDir)}`);
  fs.mkdirSync(projectDir, { recursive: true });

  // 1. Write config
  writeProjectConfig(projectDir, fields);
  ok('wrote otto.config.json');

  // 2. Link pre-existing folders, scaffold new role folders, or empty slots.
  if (stackMode === 'autodetect') {
    ensureEmptyRoleSlots(projectDir);
    ok('created empty server/ client/ webApps/ slots');
  } else {
    // 2a. Attach any pre-existing folders in place (original code stays put). The
    // mechanism was inferred above; a 'symlink' materializes server/<name>, an
    // 'absolute' role touches nothing on disk (the config reference is enough).
    for (const [role, { target }] of Object.entries(linkTargets)) {
      const mechanism = linkMeta[role]?.mechanism;
      try {
        const res = linkRepo({ projectDir, role, targetPath: target, name: path.basename(roles[role]), force: true, mechanism });
        const how = res.mechanism === 'absolute' ? 'absolute-path role' : 'symlink';
        ok(`linked ${role} (${how}): ${res.dir} → ${res.target}${res.isRepo ? ' (git repo preserved)' : ''}`);
      } catch (e) {
        warn(`could not link ${role} (${target}): ${e.message}`);
      }
    }
    // 2b. Scaffold only the roles that were NOT linked.
    const scaffoldRolesObj = {};
    for (const [role, dir] of Object.entries(roles)) {
      if (!linkTargets[role]) scaffoldRolesObj[role] = dir;
    }
    const replacements = {
      '{{PROJECT_NAME}}': projectName,
      '{{SERVER_NAME}}': serverName || '',
      '{{CLIENT_NAME}}': clientName || '',
      '{{WEBAPP_NAME}}': webAppName || '',
      '{{DB_NAME}}': dbName || '',
    };
    scaffoldRoles({ projectDir, pattern, ottoHome, roles: scaffoldRolesObj, replacements });
    const scaffolded = Object.keys(scaffoldRolesObj);
    if (scaffolded.length) ok(`scaffolded role folders: ${scaffolded.join(', ')}`);
  }

  // 3. .cursor/hooks.json (pattern ^/otto-.*)
  writeHooks(projectDir, ottoHome);
  ok('wrote .cursor/hooks.json');

  // 4. Install commands (needs a CODE/pattern) or MCP-only for none/autodetect
  if (!args.skipInstall) {
    if (pattern) {
      step('installing otto commands + MCP wiring…');
      const r = spawnSync('bash', [path.join(ottoHome, 'tools', 'otto-install.sh'), projectDir, pattern], { stdio: 'inherit' });
      if (r.status === 0) ok('otto commands installed'); else warn('otto-install reported a non-zero exit; check output above');
    } else {
      step('wiring otto-engine MCP (no CODE yet — commands install later)…');
      if (ensureMcpOnly(projectDir, ottoHome)) ok('otto-engine MCP wired');
      else warn('MCP wiring failed; you can re-run otto install once a CODE is set');
      info('run `otto detect . --write` then `otto install .` after apps are in place');
    }
  } else {
    info('skipped otto-install (--skip-install)');
  }

  // Pointer commands for each app folder (`/admin`, `/laxAPI`, …) — resolve/install
  // also regenerates them; run here so they exist even when install is skipped.
  try {
    const afterInstall = readConfig(projectDir);
    const appCmds = syncAppCommands(projectDir, {
      config: afterInstall && Object.keys(afterInstall).length ? afterInstall : fields,
      ottoHome,
    });
    const names = appCmds.written.map((w) => `/${w.name}`);
    if (names.length) ok(`application commands: ${names.join(' ')}`);
  } catch (e) {
    warn(`could not write application commands: ${e.message}`);
  }

  // 5. Apply git mode
  if (!args.noGit) {
    step(`applying git mode: ${gitMode}`);
    const res = applyGitMode(projectDir, gitMode, collectAppDirs(fields), { linkedDirs: collectLinkedDirs(fields) });
    for (const n of res.notes) info(n);
    ok(`git mode applied (${res.repos.length} repo${res.repos.length === 1 ? '' : 's'})`);
  } else {
    info('skipped git init (--no-git)');
  }

  // 6. Emit SETUP_PLAN.md agent hand-off
  writeSetupPlan({
    projectDir, projectName, description, pattern, stackCode, stackMode,
    type, roles, database, dbName, gitMode, apps, detected, links: linkMeta,
    networkArchitecture,
  });
  ok('wrote SETUP_PLAN.md (agent hand-off)');

  // ---- Summary ----
  console.log('');
  banner(`${projectName} is ready`, projectDir);
  info('Next steps:');
  const relDir = path.relative(process.cwd(), projectDir);
  if (relDir) console.log('    ' + c.cyan('cd') + ' ' + relDir);
  if (stackMode === 'autodetect') {
    console.log('    ' + c.gray('# drop apps into server/ client/ webApps/, then:'));
    console.log('    ' + c.cyan('otto detect . --write') + ' && ' + c.cyan('otto install .'));
  } else if (pattern) {
    console.log('    ' + c.gray('# open in Cursor, then run ') + c.cyan('/otto-context'));
  } else {
    console.log('    ' + c.gray('# choose a CODE later, then ') + c.cyan('otto install . <pattern-id>'));
  }
  console.log('    ' + c.cyan('otto dashboard') + c.gray('   # watch app status + engine events'));
  console.log('');
  return 0;
}

function failOrThrow(e) {
  const msg = e?.message || String(e);
  console.error('  ' + c.red('✗') + ' ' + msg);
}
