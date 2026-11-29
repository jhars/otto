/**
 * Stack reference commands.
 *
 * A reference command that names a platform's own term is part of the Otto
 * framework (registry + root/commands/), but it is not a universal install.
 * Detection writes it into the app-type local-knowledge folder only when that
 * platform is present, and the same pass installs the slash command.
 *
 * Strapi belongs in the server slot. `/otto-strapi-collection` (Strapi's name
 * for a table) and `/otto-strapi-entry` (Strapi's name for a record in that
 * table) are written to `server/otto.local.server/commands/` when a server
 * app depends on an `@strapi/*` package. They are not installed for client
 * or webApps, and not into a project whose server apps do not.
 *
 * The project copies are generated. The source of truth stays
 * `root/commands/otto-strapi-*.md`.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { collectRoleAppDirs, DEFAULT_ROLES } from './detectStack.js';
import { STRAPI_PACKAGE_PREFIX, STRAPI_PLATFORM_FILES } from './detectors.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const STACK_REFERENCE_MARKER = 'ottoStackReference: strapi';
export const STRAPI_COMMANDS_REL = 'server/otto.local.server/commands';
const INDEX_REL = 'server/otto.local.server/INDEX.md';
const INDEX_START = '<!-- otto-stack-reference:strapi -->';
const INDEX_END = '<!-- /otto-stack-reference:strapi -->';

function ottoHome(explicit) {
  const candidates = [explicit, process.env.OTTO_HOME, path.resolve(__dirname, '..', '..', '..', '..')];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const registry = path.join(candidate, 'root', 'docs', 'OTTO_COMMAND_REGISTRY.json');
    if (fs.existsSync(registry)) return candidate;
  }
  return path.resolve(__dirname, '..', '..', '..', '..');
}

function readJsonSafe(p) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return null;
  }
}

function toRel(repoRoot, abs) {
  const rel = path.relative(repoRoot, abs);
  if (!rel || path.isAbsolute(rel)) return abs.split(path.sep).join('/');
  return rel.split(path.sep).join('/');
}

/**
 * Dependencies from a server app's package.json.
 * `readable: false` when the file is missing or cannot be parsed — file
 * markers may then stand in for the package. A readable file with no
 * `@strapi/*` dependency is not the Strapi platform, even if a Strapi-like
 * path is also present.
 */
export function readStrapiPackageSignal(appDir) {
  const pkgPath = path.join(appDir, 'package.json');
  if (!fs.existsSync(pkgPath)) return { readable: false, packages: [] };
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const merged = {
      ...(pkg.dependencies || {}),
      ...(pkg.devDependencies || {}),
      ...(pkg.peerDependencies || {}),
    };
    const packages = Object.keys(merged).filter((name) => name.startsWith(STRAPI_PACKAGE_PREFIX));
    return { readable: true, packages };
  } catch {
    return { readable: false, packages: [] };
  }
}

export function hasStrapiPlatformFile(appDir) {
  return STRAPI_PLATFORM_FILES.some((rel) => fs.existsSync(path.join(appDir, rel)));
}

/**
 * Explicit Strapi platform check for one app directory.
 * A readable package.json decides the question: any `@strapi/*` dependency
 * is the platform. Files count only when that file cannot be read.
 * @returns {{ via: 'package'|'file', packages: string[] } | null}
 */
export function strapiPlatformInApp(appDir) {
  if (!appDir) return null;
  const signal = readStrapiPackageSignal(appDir);
  if (signal.readable) {
    if (!signal.packages.length) return null;
    return { via: 'package', packages: signal.packages };
  }
  if (!hasStrapiPlatformFile(appDir)) return null;
  return { via: 'file', packages: [] };
}

function serverAppDirs(repoRoot, config) {
  const rolePath = config?.roles?.server || DEFAULT_ROLES.server;
  const roleAbs = path.isAbsolute(rolePath) ? rolePath : path.join(repoRoot, rolePath);
  return collectRoleAppDirs('server', roleAbs, repoRoot);
}

/**
 * Server apps whose packages (or, when package.json cannot be read, whose
 * Strapi-only files) show the Strapi platform. Client and webApps are ignored:
 * a Strapi app belongs in the server slot.
 * @returns {{ apps: { name: string, dir: string, via: string, packages: string[] }[] } | null}
 */
export function serverHasStrapiPlatform(repoRoot, config) {
  const root = path.resolve(repoRoot);
  const apps = [];
  for (const abs of serverAppDirs(root, config)) {
    const hit = strapiPlatformInApp(abs);
    if (!hit) continue;
    apps.push({
      name: path.basename(abs),
      dir: toRel(root, abs),
      via: hit.via,
      packages: hit.packages,
    });
  }
  if (!apps.length) return null;
  return { apps };
}

function loadStrapiReferenceCommands(home) {
  const registry = readJsonSafe(path.join(home, 'root', 'docs', 'OTTO_COMMAND_REGISTRY.json'));
  const listed = (registry?.commands || []).filter(
    (cmd) => Array.isArray(cmd?.requiresTech) && cmd.requiresTech.includes('strapi'),
  );
  const loaded = [];
  for (const cmd of listed) {
    if (cmd.installTo && cmd.installTo !== STRAPI_COMMANDS_REL) {
      console.error(`[otto] stack reference ${cmd.name}: installTo must be ${STRAPI_COMMANDS_REL}`);
      continue;
    }
    const src = path.join(home, 'root', 'commands', `${cmd.name}.md`);
    if (!fs.existsSync(src)) {
      console.error(`[otto] stack reference ${cmd.name}: missing root/commands/${cmd.name}.md`);
      continue;
    }
    const body = fs.readFileSync(src, 'utf8');
    if (!body.includes(STACK_REFERENCE_MARKER)) {
      console.error(`[otto] stack reference ${cmd.name}: source is missing ${STACK_REFERENCE_MARKER}`);
      continue;
    }
    loaded.push({ name: cmd.name, body });
  }
  return loaded;
}

function indexBlock(commands) {
  const lines = [
    INDEX_START,
    '',
    '## Strapi reference commands',
    '',
    'Generated when a server app depends on an `@strapi/*` package. Source of truth is `root/commands/` in the Otto framework. This copy is refreshed on init, detect, and command resolve.',
    '',
  ];
  for (const cmd of commands) {
    if (cmd.name === 'otto-strapi-collection') {
      lines.push('- `commands/otto-strapi-collection.md` — Strapi\'s name for a table (a collection)');
    } else if (cmd.name === 'otto-strapi-entry') {
      lines.push('- `commands/otto-strapi-entry.md` — Strapi\'s name for a record in a collection (an entry)');
    } else {
      lines.push(`- \`commands/${cmd.name}.md\` — /${cmd.name}`);
    }
  }
  lines.push('', INDEX_END, '');
  return lines.join('\n');
}

function upsertIndexBlock(indexPath, block, dryRun) {
  if (!fs.existsSync(indexPath)) return;
  const current = fs.readFileSync(indexPath, 'utf8');
  const re = new RegExp(`${INDEX_START}[\\s\\S]*?${INDEX_END}\\n?`);
  const next = re.test(current)
    ? current.replace(re, block)
    : `${current.replace(/\s*$/, '\n\n')}${block}`;
  if (next !== current && !dryRun) fs.writeFileSync(indexPath, next);
}

function removeIndexBlock(indexPath, dryRun) {
  if (!fs.existsSync(indexPath)) return;
  const current = fs.readFileSync(indexPath, 'utf8');
  const re = new RegExp(`\\n*${INDEX_START}[\\s\\S]*?${INDEX_END}\\n?`);
  if (!re.test(current)) return;
  const next = current.replace(re, '\n').replace(/\n{3,}/g, '\n\n').replace(/\s*$/, '\n');
  if (next !== current && !dryRun) fs.writeFileSync(indexPath, next);
}

function markerFiles(dir) {
  if (!dir || !fs.existsSync(dir)) return [];
  const found = [];
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith('.md') || file === 'README.md' || file === 'INDEX.md') continue;
    const abs = path.join(dir, file);
    let body = '';
    try {
      body = fs.readFileSync(abs, 'utf8');
    } catch {
      continue;
    }
    if (!body.includes(STACK_REFERENCE_MARKER)) continue;
    found.push({ name: file.replace(/\.md$/, ''), abs });
  }
  return found;
}

function writeGenerated(dest, body, dryRun) {
  if (fs.existsSync(dest)) {
    let current = '';
    try {
      current = fs.readFileSync(dest, 'utf8');
    } catch {
      current = '';
    }
    if (current && !current.includes(STACK_REFERENCE_MARKER)) {
      return 'skipped';
    }
    if (current === body) return 'unchanged';
  }
  if (!dryRun) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, body);
  }
  return 'written';
}

/**
 * What `otto_describe_stack` should report. Empty when no server app is Strapi.
 */
export function describeStackReferences(repoRoot, config) {
  if (!repoRoot) return [];
  const hit = serverHasStrapiPlatform(repoRoot, config);
  if (!hit) return [];
  const commands = loadStrapiReferenceCommands(ottoHome());
  return [{
    tech: 'strapi',
    role: 'server',
    dir: STRAPI_COMMANDS_REL,
    commands: commands.map((cmd) => `/${cmd.name}`),
    apps: hit.apps,
    note: 'A Strapi app belongs in the server slot. These reference commands are generated into server/otto.local.server/commands/ because a server app depends on an @strapi/* package (or, when package.json cannot be read, a Strapi-only file).',
  }];
}

/**
 * Install or remove Strapi reference commands for this project.
 * Writes `server/otto.local.server/commands/` and the slash-command copy in
 * `.cursor/commands/`. Removes those generated files when the server slot
 * no longer has the Strapi platform.
 *
 * @returns {{ active: boolean, apps: object[], written: object[], removed: string[], skipped: object[] }}
 */
export function syncStackReferenceCommands(repoRoot, opts = {}) {
  const root = path.resolve(repoRoot);
  const config = opts.config || readJsonSafe(path.join(root, 'otto.config.json')) || {};
  const outDir = opts.outDir || path.join(root, '.cursor', 'commands');
  const dryRun = opts.dryRun === true;
  const home = ottoHome(opts.ottoHome);
  const hit = serverHasStrapiPlatform(root, config);
  const localDir = path.join(root, ...STRAPI_COMMANDS_REL.split('/'));
  const indexPath = path.join(root, ...INDEX_REL.split('/'));
  const commands = hit ? loadStrapiReferenceCommands(home) : [];
  const keep = new Set(commands.map((cmd) => cmd.name));
  const written = [];
  const removed = [];
  const skipped = [];

  if (hit) {
    for (const cmd of commands) {
      const localDest = path.join(localDir, `${cmd.name}.md`);
      const cursorDest = path.join(outDir, `${cmd.name}.md`);
      const localResult = writeGenerated(localDest, cmd.body, dryRun);
      const cursorResult = writeGenerated(cursorDest, cmd.body, dryRun);
      if (localResult === 'skipped') {
        skipped.push({ name: cmd.name, path: STRAPI_COMMANDS_REL, reason: 'existing file is not a generated stack reference' });
      }
      if (cursorResult === 'skipped') {
        skipped.push({ name: cmd.name, path: '.cursor/commands', reason: 'existing file is not a generated stack reference' });
      }
      if (localResult === 'written' || cursorResult === 'written') {
        written.push({
          name: cmd.name,
          role: 'server',
          dir: STRAPI_COMMANDS_REL,
          source: 'stack-reference',
        });
      } else if (localResult !== 'skipped' && cursorResult !== 'skipped') {
        written.push({
          name: cmd.name,
          role: 'server',
          dir: STRAPI_COMMANDS_REL,
          source: 'stack-reference',
          unchanged: true,
        });
      }
    }
    if (commands.length) upsertIndexBlock(indexPath, indexBlock(commands), dryRun);
  } else {
    removeIndexBlock(indexPath, dryRun);
  }

  // A failed source load must not delete copies that are still the right platform.
  if (!hit || commands.length) {
    for (const dir of [localDir, outDir]) {
      for (const file of markerFiles(dir)) {
        if (keep.has(file.name)) continue;
        if (!dryRun) fs.unlinkSync(file.abs);
        if (!removed.includes(file.name)) removed.push(file.name);
      }
    }
  }

  for (const s of skipped) {
    console.error(`[otto] skip stack reference "${s.name}" in ${s.path}: ${s.reason}`);
  }

  return {
    active: Boolean(hit),
    apps: hit?.apps || [],
    written,
    removed,
    skipped,
  };
}
