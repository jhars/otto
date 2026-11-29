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
import { detectDevOps } from '../../root/engine/src/config/detectDevOps.js';
import { syncAppCommands } from '../../root/engine/src/config/appCommands.js';
import { installAgentGitGuard } from '../../tools/install-agent-git-guard.js';
import {
  ottolinePaths,
  ottolineInstalled,
  ottolineBuilt,
  buildOttoline,
  detectAgentKeys,
  writeOttolineProjectConfig,
  writeOttolineLauncher,
} from '../lib/ottoline.js';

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
const INFRA_CHOICES = [
  { label: 'Pre-existing infrastructure — integrate hosting that is already in place', value: 'existing' },
  { label: 'Set up the standardized AWS server and network (Option B blueprint in infra/)', value: 'standard-aws' },
  { label: 'Decide later', value: 'later' },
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
      case '--infra': args.infra = argv[++i]; break;
      case '--infra-path': args.infraPath = argv[++i]; break;
      case '--infra-note': args.infraNote = argv[++i]; break;
      case '--ottoline': args.ottoline = true; break;
      case '--no-ottoline': args.ottoline = false; break;
      case '--ottoline-agent': args.ottolineAgent = argv[++i]; break;
      case '--ottoline-effort': args.ottolineEffort = argv[++i]; break;
      case '--ottoline-allow-shell': args.ottolineAllowShell = true; break;
      case '--ottoline-build': args.ottolineBuild = true; break;
      case '--no-ottoline-build': args.ottolineBuild = false; break;
      case '--launch-ottoline': args.launchOttoline = true; break;
      case '--scaffold-new': case '--scaffold': args.scaffoldNew = true; break;
      case '--preset': args.preset = argv[++i]; break;
      default:
        if (a.startsWith('--')) { /* ignore unknown flag */ }
        else args._.push(a);
    }
  }
  if (args.preset) applyPreset(args);
  return args;
}

/**
 * Named "seated" init presets — pre-fill a set of answers so a repeated setup
 * jumps straight to the step you care about. Only unset fields are filled, so
 * explicit flags always win over the preset.
 */
const PRESETS = {
  // Native macOS admin/productivity client (server + client), no stack/db yet.
  // Leaves OttoLine prompts interactive so init lands on "Set up OttoLine?".
  'mac-admin': {
    dir: '.',
    description:
      "app for connecting all the digitally administriative mundane tasks on this pour soul's machine",
    stackMode: 'none',
    gitMode: 'universal',
    type: 'mobile', // #2 client + server — a native macOS app, not a web app
    database: 'none',
    scaffoldNew: true,
  },
};

/** Fill args from a named preset for any field the user did not set explicitly. */
function applyPreset(args) {
  const preset = PRESETS[args.preset];
  if (!preset) {
    warn(`unknown preset "${args.preset}"; available: ${Object.keys(PRESETS).join(', ') || '(none)'}`);
    return;
  }
  if (args._.length === 0 && preset.dir) args._.push(preset.dir);
  const dirArg = args._[0] || preset.dir || '.';
  const dir = dirArg === '.' ? process.cwd() : path.resolve(process.cwd(), dirArg);
  if (args.name === undefined) args.name = path.basename(dir);
  const setIfUnset = (k, v) => { if (v !== undefined && args[k] === undefined) args[k] = v; };
  setIfUnset('description', preset.description);
  setIfUnset('stackMode', preset.stackMode);
  setIfUnset('gitMode', preset.gitMode);
  setIfUnset('type', preset.type);
  setIfUnset('database', preset.database);
  if (preset.scaffoldNew && args.scaffoldNew === undefined) args.scaffoldNew = true;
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
  installAgentGitGuard(projectDir, ottoHome);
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

function normalizeInfraIntent(value) {
  const v = String(value || '').trim().toLowerCase();
  if (['existing', 'preexisting', 'pre-existing'].includes(v)) return 'existing';
  if (['standard-aws', 'aws', 'standard'].includes(v)) return 'standard-aws';
  if (['later', 'skip', 'none'].includes(v)) return 'later';
  return null;
}

function projectSlug(name) {
  const s = String(name || 'app').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return s || 'app';
}

function infraPathForConfig(projectDir, abs) {
  const rel = path.relative(projectDir, abs);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return abs;
  return rel.split(path.sep).join('/');
}

/**
 * Hosting choice. `later` is the non-interactive default so `--yes` does not
 * scaffold AWS. `--infra-path` implies existing infrastructure.
 */
async function resolveInfrastructure(p, args) {
  let intent = normalizeInfraIntent(args.infra);
  if (args.infra && !intent) {
    warn(`unknown --infra "${args.infra}"; use existing, standard-aws, or later`);
  }
  if (!intent && args.infraPath) intent = 'existing';
  if (!intent) {
    intent = await p.askChoice('Hosting and network infrastructure', INFRA_CHOICES, 2);
  }

  if (intent === 'standard-aws') {
    info('Otto will copy the standardized AWS blueprint into infra/ (VPC, no load balancer, Caddy, Graviton EC2, managed RDS). It does not deploy to AWS.');
    return { intent, provider: 'aws', blueprint: 'option-b', dir: 'infra' };
  }

  if (intent === 'existing') {
    let raw = args.infraPath;
    if (raw === undefined) {
      raw = await p.ask('Path to existing infrastructure (folder of IaC, or blank if it lives only in the cloud account)', '');
    }
    const note = args.infraNote !== undefined
      ? args.infraNote
      : await p.ask('Short description of that infrastructure (blank to skip)', '');
    const out = { intent: 'existing' };
    if (raw && String(raw).trim()) {
      out.path = expandPath(String(raw).trim());
      if (!fs.existsSync(out.path)) warn(`infrastructure path does not exist yet: ${out.path}`);
    }
    if (note && String(note).trim()) out.note = String(note).trim();
    return out;
  }

  return { intent: 'later' };
}

function copyTree(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'cdk.out') continue;
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) copyTree(from, to);
    else if (!entry.isSymbolicLink()) fs.copyFileSync(from, to);
  }
}

/** Copy root/templates/infra into the project's infra/ slot. Does not deploy. */
function copyInfraBlueprint(ottoHome, projectDir, projectName) {
  const src = path.join(ottoHome, 'root', 'templates', 'infra');
  const dest = path.join(projectDir, 'infra');
  if (!fs.existsSync(src)) {
    warn('standardized AWS blueprint template is missing from this Otto install');
    return false;
  }
  if (fs.existsSync(dest) && fs.readdirSync(dest).some((name) => name !== '.gitkeep')) {
    warn('infra/ already has files; left it in place');
    return false;
  }
  copyTree(src, dest);
  const slug = projectSlug(projectName);
  const hosting = path.join(dest, 'lib', 'config', 'hosting-config.ts');
  if (fs.existsSync(hosting)) {
    const text = fs.readFileSync(hosting, 'utf8')
      .replace("projectName: 'otto-app'", `projectName: '${slug}'`)
      .replace('otto-app-scraped-data-', `${slug}-scraped-data-`);
    fs.writeFileSync(hosting, text);
  }
  const pkgPath = path.join(dest, 'package.json');
  if (fs.existsSync(pkgPath)) {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    pkg.name = `${slug}-infra`;
    fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');
  }
  return true;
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

function writeSetupPlan({ projectDir, projectName, description, pattern, stackCode, stackMode, type, roles, database, dbName, gitMode, apps, detected, links = {}, networkArchitecture = null, infrastructure = null, devops = null }) {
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
  lines.push('## Hosting and network infrastructure');
  if (infrastructure?.intent === 'standard-aws') {
    lines.push('- Choice: set up the standardized AWS blueprint (Option B) in `infra/`.');
    lines.push('- Topology: one VPC, no load balancer, Caddy on the instance, Graviton-class EC2, managed RDS.');
    lines.push('- Init copies the blueprint only. It does not deploy to AWS.');
    lines.push('- Edit `infra/lib/config/hosting-config.ts`, then use `/otto-infrastructure` for the hosting work.');
  } else if (infrastructure?.intent === 'existing') {
    lines.push('- Choice: integrate pre-existing infrastructure.');
    if (infrastructure.path) lines.push(`- Path: \`${infrastructure.path}\``);
    if (infrastructure.note) lines.push(`- Note: ${infrastructure.note}`);
  } else {
    lines.push('- Choice: decide later. Run `/otto-infrastructure` when you are ready.');
  }
  if (devops?.summary) lines.push(`- DevOps: ${devops.summary}`);
  lines.push('');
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

const OTTOLINE_AGENT_CHOICES = [
  { label: 'Auto — pick the best available agent', value: 'auto' },
  { label: 'Cursor agents (via the Cursor SDK)', value: 'cursor' },
  { label: 'Claude (via the Anthropic API)', value: 'claude' },
];
const OTTOLINE_EFFORT_CHOICES = [
  { label: 'medium — balanced', value: 'medium' },
  { label: 'low — fast', value: 'low' },
  { label: 'high — thorough', value: 'high' },
];

/**
 * Gather OttoLine answers during the interactive phase (actions run later, once
 * the project directory exists). Returns { enabled, agent, effort, allowShell,
 * build, launch } or { enabled:false, missing? }.
 */
async function resolveOttolineOptions(p, args, { ottoHome }) {
  if (args.ottoline === false) return { enabled: false };
  if (!ottolineInstalled(ottoHome)) return { enabled: false, missing: true };

  const enabled = args.ottoline === true
    ? true
    : await p.askYN('Set up the OttoLine unified agent console (AI + editor + shell) for this project?', true);
  if (!enabled) return { enabled: false };

  const agent = args.ottolineAgent ?? (await p.askChoice('Default OttoLine agent', OTTOLINE_AGENT_CHOICES, 0));
  const effort = args.ottolineEffort ?? (await p.askChoice('Default effort / reasoning level', OTTOLINE_EFFORT_CHOICES, 0));
  const allowShell = args.ottolineAllowShell ?? (await p.askYN('Allow OttoLine to run shell commands by default?', false));

  let build;
  if (args.ottolineBuild !== undefined) build = args.ottolineBuild;
  else if (ottolineBuilt(ottoHome)) build = false; // already built
  else build = await p.askYN('Build OttoLine now (needed before first run)?', true);

  // Launching is only ever opt-in via flag — `otto init` may run headless/CI.
  const launch = args.launchOttoline === true;

  return { enabled: true, agent, effort, allowShell, build, launch };
}

/**
 * Perform the OttoLine setup actions: write per-project (non-secret) defaults,
 * build the bundle if needed, write a project launcher, and report which agents
 * are available based on detected API keys. Returns info used by the summary
 * and SETUP_PLAN section.
 */
async function applyOttolineSetup({ projectDir, ottoHome, opts }) {
  step('setting up OttoLine (unified agent console)');

  // 1) Per-project defaults (never secrets).
  const settings = { controls: { effort: opts.effort, allowShell: opts.allowShell } };
  if (opts.agent && opts.agent !== 'auto') settings.preferredProvider = opts.agent;
  const cfgPath = writeOttolineProjectConfig(projectDir, settings);
  ok(`wrote ${path.relative(projectDir, cfgPath)} (project defaults)`);

  // 2) Build if requested and not already built.
  let built = ottolineBuilt(ottoHome);
  if (opts.build && !built) {
    step('building ottoline…');
    const r = buildOttoline(ottoHome);
    if (r.ok) { ok('ottoline built'); built = true; }
    else warn(`ottoline ${r.step} failed (exit ${r.status}); build later with: cd ${ottolinePaths(ottoHome).pkgDir} && npm install && npm run build`);
  } else if (built) {
    info('ottoline is already built');
  } else {
    info('skipped build; `otto ottoline` will build it on first run');
  }

  // 3) Project launcher.
  const launcher = writeOttolineLauncher(projectDir, ottoHome);
  ok(`wrote ${path.relative(projectDir, launcher)} (project launcher)`);

  // 4) Report available agents from detected keys (presence only — no values).
  const keys = detectAgentKeys();
  const agents = [];
  if (keys.cursor) agents.push('Cursor');
  if (keys.anthropic) agents.push('Claude');
  if (agents.length) {
    ok(`agents ready: ${agents.join(' + ')}`);
  } else {
    warn('no API keys detected — OttoLine will have no agents until you set one');
    info('set CURSOR_API_KEY and/or ANTHROPIC_API_KEY in your environment, or add them under');
    info(`  "apiKeys" in ${keys.userConfigPath}`);
  }

  return { built, keys, agents, cfgPath, launcher };
}

/** Append an OttoLine section to the project's SETUP_PLAN.md hand-off. */
function appendOttolineSetupPlan(projectDir, { opts, info }) {
  const lines = [];
  lines.push('');
  lines.push('## OttoLine — unified agent console');
  lines.push('');
  lines.push('`ottoline` is a terminal-first console (AI agent + text editor + shell) that runs *alongside* this project while it is open in Cursor. It was wired up by `otto init`.');
  lines.push('');
  lines.push('**Launch it:**');
  lines.push('- `otto ottoline` from the project root, or');
  lines.push('- `.otto/ottoline` (the generated project launcher).');
  lines.push('');
  lines.push('**Defaults for this project** (`.otto/ottoline.json`):');
  lines.push(`- Agent: \`${opts.agent}\``);
  lines.push(`- Effort: \`${opts.effort}\``);
  lines.push(`- Shell commands: ${opts.allowShell ? 'allowed by default' : 'disabled (enable in-session with `:allow-shell`)'}`);
  lines.push('');
  if (info.agents && info.agents.length) {
    lines.push(`**Agents detected:** ${info.agents.join(' + ')} (API keys found).`);
  } else {
    lines.push('**No agents yet** — set an API key to enable them:');
    lines.push('- `export CURSOR_API_KEY=…` — Cursor agents (via the Cursor SDK)');
    lines.push('- `export ANTHROPIC_API_KEY=…` — Claude (via the Anthropic API)');
    lines.push(`- …or add them under \`"apiKeys"\` in \`${info.keys.userConfigPath}\`.`);
  }
  lines.push('- Secrets are **never** written to this project; OttoLine reads them from the environment or your user config.');
  lines.push('');
  if (!info.built) {
    lines.push('**First run builds it:** `otto ottoline` builds the bundle automatically if it is missing.');
    lines.push('');
  }
  fs.appendFileSync(path.join(projectDir, 'SETUP_PLAN.md'), lines.join('\n'));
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
    // --scaffold-new skips the "link an existing folder?" prompt (always scaffold).
    if (!target && !args.scaffoldNew) {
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
    // With --scaffold-new, take the flag/default name without prompting.
    if (args.scaffoldNew) return nameFlag || defaultName;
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

  // Hosting: integrate what already exists, or copy the standardized AWS blueprint.
  // Asked for every stack mode, including auto-detect. `--yes` defaults to later.
  const infrastructureAns = await resolveInfrastructure(p, args);

  // OttoLine unified agent console — gather answers now; actions run after scaffold.
  const ottolineOpts = await resolveOttolineOptions(p, args, { ottoHome });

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

  if (infrastructureAns.path) {
    infrastructureAns.path = infraPathForConfig(projectDir, infrastructureAns.path);
  }
  fields.infrastructure = infrastructureAns;

  console.log('');
  step(`creating project at ${c.bold(projectDir)}`);
  fs.mkdirSync(projectDir, { recursive: true });

  if (infrastructureAns.intent === 'standard-aws') {
    if (copyInfraBlueprint(ottoHome, projectDir, projectName)) {
      ok('copied standardized AWS blueprint into infra/');
      info('edit infra/lib/config/hosting-config.ts — this does not deploy to AWS');
    }
  }

  const infraExtra = infrastructureAns.path ? [path.resolve(projectDir, infrastructureAns.path)] : [];
  fields.devops = detectDevOps(projectDir, { extraPaths: infraExtra });
  if (fields.devops.defined) info(fields.devops.summary);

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

  // 3. Agent git guard: always-on rule + beforeShellExecution hook.
  writeHooks(projectDir, ottoHome);
  ok('installed agent git guard (.cursor/rules + .cursor/hooks.json)');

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
    const userNames = (appCmds.userTypes?.written || []).map((w) => `/${w.name}`);
    if (userNames.length) ok(`user-type commands: ${userNames.join(' ')}`);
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
    networkArchitecture, infrastructure: infrastructureAns, devops: fields.devops,
  });
  ok('wrote SETUP_PLAN.md (agent hand-off)');

  // 7. OttoLine unified agent console — set it up to run alongside this project.
  let ottolineInfo = null;
  if (ottolineOpts.enabled) {
    ottolineInfo = await applyOttolineSetup({ projectDir, ottoHome, opts: ottolineOpts });
    appendOttolineSetupPlan(projectDir, { opts: ottolineOpts, info: ottolineInfo });
    ok('updated SETUP_PLAN.md with the OttoLine section');
  } else if (ottolineOpts.missing) {
    info('ottoline package not found in this otto repo; skipped agent-console setup');
  }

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
  if (infrastructureAns.intent === 'standard-aws') {
    console.log('    ' + c.gray('# fill infra/lib/config/hosting-config.ts, then ') + c.cyan('/otto-infrastructure'));
  } else if (infrastructureAns.intent === 'existing') {
    console.log('    ' + c.gray('# integrate the recorded hosting with ') + c.cyan('/otto-infrastructure'));
  }
  if (ottolineInfo) {
    console.log('    ' + c.cyan('otto ottoline') + c.gray('   # unified agent console (AI + editor + shell)'));
  }
  console.log('');

  // Optional auto-launch (opt-in via --launch-ottoline).
  if (ottolineOpts.enabled && ottolineOpts.launch) {
    if (ottolineInfo?.built) {
      step('launching ottoline…');
      spawnSync('node', [ottolinePaths(ottoHome).entry, projectDir], {
        stdio: 'inherit',
        env: { ...process.env, OTTO_HOME: ottoHome },
      });
    } else {
      warn('cannot launch ottoline: it is not built yet (run `otto ottoline` to build + launch)');
    }
  }

  return 0;
}

function failOrThrow(e) {
  const msg = e?.message || String(e);
  console.error('  ' + c.red('✗') + ' ' + msg);
}
