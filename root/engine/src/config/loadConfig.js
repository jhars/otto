import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/** The otto install root (…/otto). engine lives at otto/root/engine/src/config. */
export function resolveOttoHome(explicit) {
  if (explicit && fs.existsSync(explicit)) return explicit;
  if (process.env.OTTO_HOME && fs.existsSync(process.env.OTTO_HOME)) return process.env.OTTO_HOME;
  // …/otto/root/engine/src/config -> up 4 = …/otto
  return path.resolve(__dirname, '..', '..', '..', '..');
}

/** Walk up from a starting dir to find otto.config.json. */
export function findProjectConfig(startDir) {
  let dir = startDir || process.env.PROJECT_ROOT || process.cwd();
  dir = path.resolve(dir);
  const root = path.parse(dir).root;
  while (true) {
    const candidate = path.join(dir, 'otto.config.json');
    if (fs.existsSync(candidate)) return candidate;
    if (dir === root) return null;
    dir = path.dirname(dir);
  }
}

/** Substitute ${VAR} from process.env (and an optional env map) recursively. */
export function substituteEnv(value, extraEnv = {}) {
  if (typeof value === 'string') {
    return value.replace(/\$\{([A-Z0-9_]+)\}/gi, (_, name) => {
      if (name in extraEnv) return extraEnv[name];
      if (name in process.env) return process.env[name];
      return '';
    });
  }
  if (Array.isArray(value)) return value.map((v) => substituteEnv(v, extraEnv));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = substituteEnv(v, extraEnv);
    return out;
  }
  return value;
}

/**
 * Load pattern configs directly (no external dep). Silent-fail per entry so a bad
 * config on one pattern never blocks the engine.
 */
export function loadPatternConfigsSafe(ottoHome) {
  const dir = path.join(ottoHome, 'patterns');
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const p = path.join(dir, entry.name, 'pattern.config.json');
    if (!fs.existsSync(p)) continue;
    try {
      const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
      out.push({ ...raw, _configPath: p, _dir: path.dirname(p) });
    } catch {
      /* skip malformed */
    }
  }
  return out;
}

/**
 * Resolve a user/project label (activePattern, rolePatterns entry, agent input)
 * against pattern identity: `id`, `code`, folder name, or `aliases` — case-insensitive.
 * This is what makes stack codes "morphable": no engine-level hard-coding of codes like GMF.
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

/**
 * Load and resolve otto configuration from the config file (sync).
 *
 * This function is purely config-file-based; it does NOT run stack detection or
 * write the config file. For the boot path that auto-detects on missing/unset
 * config, use `loadConfigAsync()`.
 *
 * @returns {{
 *   projectName: string,
 *   activePattern: string|null,          // canonical pattern id (resolved from label)
 *   activePatternLabel: string|null,     // the raw label as declared in config
 *   stackCode: string|null,
 *   constraints: object|null,
 *   patternSource: 'config'|'autodetect'|'default',
 *   repoRoot: string,
 *   ottoHome: string,
 *   patternDir: string|null,
 *   adapterEntry: string|null,
 *   roles: Object,
 *   rolePatterns: Object,
 *   detected: Object|null,
 *   raw: Object,
 *   warnings: string[]
 * }}
 */
export function loadConfig(opts = {}) {
  const configPath = opts.configPath || findProjectConfig(opts.startDir);
  const repoRoot = configPath ? path.dirname(configPath) : path.resolve(opts.startDir || process.cwd());
  const warnings = [];

  let raw = {};
  if (configPath && fs.existsSync(configPath)) {
    try {
      raw = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    } catch (e) {
      warnings.push(`failed to parse ${configPath}: ${e.message}`);
      console.error(`[otto] ${warnings[warnings.length - 1]}`);
    }
  }
  raw = substituteEnv(raw, raw.env || {});

  const ottoHome = resolveOttoHome(raw.ottoHome);
  const patternConfigs = loadPatternConfigsSafe(ottoHome);

  // Resolve the active pattern label -> canonical id via id/code/alias/folder.
  // `activeBranch` is the legacy key name (pre-rename); still honored for back-compat.
  const activePatternLabel = raw.activePattern || raw.activeBranch || null;
  let activePatternId = null;
  let stackCode = raw.stackCode || null;
  let constraints = null;
  let patternMeta = null;
  let patternSource = raw._detector ? 'autodetect' : (activePatternLabel ? 'config' : 'default');

  if (activePatternLabel) {
    const bc = resolvePatternRef(activePatternLabel, patternConfigs);
    if (bc) {
      activePatternId = bc.id;
      if (!stackCode) stackCode = bc.code || null;
      constraints = bc.constraints || null;
      // Expose full pattern metadata (minus internal-only path fields) so tools
      // like otto_describe_stack can report displayName / aliases / stack map.
      // eslint-disable-next-line no-unused-vars
      const { _configPath, _dir, ...meta } = bc;
      patternMeta = meta;
    } else {
      warnings.push(`activePattern "${activePatternLabel}" did not match any pattern id/code/alias`);
      // Surface the raw label so tools can report the problem clearly.
      activePatternId = activePatternLabel;
    }
  }

  // Resolve role slot paths (relative to repo root) with taxonomy defaults.
  const roleDefaults = { client: 'client', server: 'server', webApps: 'webApps' };
  const roleCfg = { ...roleDefaults, ...(raw.roles || {}) };
  const roles = {};
  for (const [role, rel] of Object.entries(roleCfg)) {
    roles[role] = path.isAbsolute(rel) ? rel : path.join(repoRoot, rel);
  }

  // Locate the active pattern adapter inside the otto install.
  let patternDir = null;
  let adapterEntry = null;
  if (activePatternId) {
    patternDir = path.join(ottoHome, 'patterns', activePatternId);
    const entry = path.join(patternDir, 'adapter', 'index.js');
    adapterEntry = fs.existsSync(entry) ? entry : null;
  }

  // Normalize rolePatterns — canonical ids where possible.
  const rolePatterns = {};
  const rawRolePatterns = raw.rolePatterns || raw.roleBranches || {};
  for (const [role, label] of Object.entries(rawRolePatterns)) {
    if (!label) continue;
    const b = resolvePatternRef(label, patternConfigs);
    rolePatterns[role] = b ? b.id : label;
  }

  return {
    projectName: raw.projectName || path.basename(repoRoot),
    activePattern: activePatternId,
    activePatternLabel: activePatternLabel || null,
    stackCode,
    constraints,
    patternMeta,
    patternSource,
    repoRoot,
    ottoHome,
    patternDir,
    adapterEntry,
    roles,
    rolePatterns,
    detected: raw.detected || null,
    raw,
    warnings,
  };
}

/**
 * Async config load with boot-time auto-detection.
 *
 * If otto.config.json is missing, OR both `activePattern` and `roles` are unset,
 * this function runs signature-based detection and writes/merges the config
 * before returning the resolved shape. Existing user-declared fields are
 * preserved (see writeConfig.js merge policy).
 *
 * The engine's server.js should call this on boot instead of the sync loadConfig.
 */
export async function loadConfigAsync(opts = {}) {
  const configPath = opts.configPath || findProjectConfig(opts.startDir);
  const repoRoot = configPath ? path.dirname(configPath) : path.resolve(opts.startDir || process.cwd());
  const configExisted = Boolean(configPath && fs.existsSync(configPath));

  let raw = {};
  if (configExisted) {
    try {
      raw = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    } catch (e) {
      console.error(`[otto] failed to parse ${configPath}: ${e.message}`);
    }
  }
  const rolesDeclared = raw.roles && typeof raw.roles === 'object' && Object.keys(raw.roles).length > 0;
  const needsAutoDetect = !configExisted || (!raw.activePattern && !raw.activeBranch && !rolesDeclared);

  if (needsAutoDetect && !opts.skipAutoDetect) {
    try {
      const detectMod = await import(new URL('./detectStack.js', import.meta.url).href);
      const writeMod = await import(new URL('./writeConfig.js', import.meta.url).href);
      const ottoHome = resolveOttoHome(raw.ottoHome);
      const detection = detectMod.detectProject(repoRoot, { ottoHome });
      const composed = writeMod.composeConfig(detection, repoRoot, { ottoHome });
      const result = writeMod.writeConfigFile(repoRoot, composed, { merge: true });
      if (result.changed) {
        console.error(`[otto:autodetect] ${configExisted ? 'merged' : 'wrote'} ${result.path} (activePattern=${composed.activePattern || 'none'})`);
      }
    } catch (e) {
      console.error(`[otto:autodetect] failed: ${e.message}`);
    }
  }

  return loadConfig({ ...opts, skipAutoDetect: true });
}

/**
 * Back-compat: `autoDetectPattern` used to return a pattern id from naive signals.
 * Retained as a thin, dependency-free helper for any legacy caller. Prefer
 * `detectStack.detectProject` (via `loadConfigAsync`) for the real path.
 */
export function autoDetectPattern(repoRoot) {
  try {
    const pkgPath = path.join(repoRoot, 'package.json');
    if (fs.existsSync(pkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      const keys = Object.keys({ ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) }).join(' ');
      if (/@apollo|sequelize|graphql|react-native/.test(keys)) return 'otto-gmf';
    }
  } catch {
    /* ignore */
  }
  return null;
}
