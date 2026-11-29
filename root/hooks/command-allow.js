/**
 * Temporary command grant for Otto projects.
 *
 * `/otto-allow-commands` writes `<repo>/.otto/command-allow.json`.
 * `/otto-end-allow-commands` deletes it. The shell hook reads it and allows
 * a blocked command only when every blocked action in that command is one of
 * the granted classes and the grant has not expired.
 *
 * readGrant never throws. A missing, invalid, or expired grant grants nothing.
 */
import fs from 'node:fs';
import path from 'node:path';

export const GRANT_FILENAME = 'command-allow.json';
export const DEFAULT_HOURS = 4;
export const MIN_HOURS = 0.25;
export const MAX_HOURS = 12;

export const COMMAND_CLASSES = {
  'aws-cli': 'Mutating AWS CLI (the aws binary)',
  'amplify-cli': 'Cloud-changing Amplify CLI (amplify push/publish/init/delete/remove, ampx sandbox)',
  cdk: 'AWS CDK or CDKTF deploy, destroy, or bootstrap',
  sam: 'AWS SAM deploy, sync, or delete',
  serverless: 'Serverless Framework deploy or remove',
  eksctl: 'Mutating eksctl',
  pulumi: 'Pulumi up, destroy, or delete',
  terraform: 'Terraform, OpenTofu, or Terragrunt apply or destroy',
  'git-publish': 'Remote git publish (git push, GitHub, GitLab, sync-kb --push)',
};

const CLASS_PREFIXES = [
  ['git-publish', /^(git |gh |glab |hub |sync-kb )/],
  ['terraform', /^(terraform |tofu |terragrunt )/],
  ['aws-cli', /^aws /],
  ['amplify-cli', /^(amplify |ampx )/],
  ['cdk', /^(cdk |cdktf )/],
  ['sam', /^sam /],
  ['serverless', /^(serverless |sls )/],
  ['eksctl', /^eksctl /],
  ['pulumi', /^pulumi /],
];

function coreReason(reason) {
  let text = String(reason).trim();
  for (let i = 0; i < 6; i++) {
    const wrapped = text.match(/^package script \S+ \((.*)\)$/);
    if (!wrapped) break;
    text = wrapped[1].trim();
  }
  return text;
}

export function classForReason(reason) {
  if (typeof reason !== 'string' || !reason.trim()) return null;
  const text = coreReason(reason);
  for (const [id, pattern] of CLASS_PREFIXES) {
    if (pattern.test(text)) return id;
  }
  return null;
}

export function findProjectRoot(startDir) {
  let dir = path.resolve(startDir || process.cwd());
  for (let i = 0; i < 32; i++) {
    try {
      if (fs.existsSync(path.join(dir, 'otto.config.json'))) return dir;
    } catch {
      return null;
    }
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
  return null;
}

export function grantPath(projectRoot) {
  return path.join(projectRoot, '.otto', GRANT_FILENAME);
}

function normalizeGrant(data, file, now) {
  if (!data || data.version !== 1 || !Array.isArray(data.classes)) {
    return { valid: false, file, error: 'invalid', classes: [] };
  }
  const classes = [];
  for (const name of data.classes) {
    if (Object.hasOwn(COMMAND_CLASSES, name) && !classes.includes(name)) classes.push(name);
  }
  if (!classes.length) return { valid: false, file, error: 'classes', classes: [] };
  const expiresAt = Date.parse(data.expiresAt);
  if (!Number.isFinite(expiresAt)) return { valid: false, file, error: 'expiry', classes };
  const base = {
    valid: false,
    file,
    classes,
    scopeText: typeof data.scopeText === 'string' ? data.scopeText : '',
    grantedAt: typeof data.grantedAt === 'string' ? data.grantedAt : null,
    expiresAt: data.expiresAt,
  };
  if (expiresAt <= now.getTime()) return { ...base, error: 'expired' };
  return { ...base, valid: true, error: null };
}

export function readGrant(startDir, now = new Date()) {
  let root;
  try {
    root = findProjectRoot(startDir);
  } catch {
    return null;
  }
  if (!root) return null;
  const file = grantPath(root);
  let raw;
  try {
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) return null;
    raw = fs.readFileSync(file, 'utf8');
  } catch {
    return { valid: false, file, error: 'unreadable', classes: [] };
  }
  try {
    return normalizeGrant(JSON.parse(raw), file, now);
  } catch {
    return { valid: false, file, error: 'invalid', classes: [] };
  }
}

export function grantCovers(grant, commandClass) {
  return Boolean(grant && grant.valid && commandClass && Array.isArray(grant.classes) && grant.classes.includes(commandClass));
}

function assertProject(projectRoot) {
  const root = path.resolve(projectRoot);
  if (!fs.existsSync(path.join(root, 'otto.config.json'))) {
    throw new Error('not an Otto project: otto.config.json is missing');
  }
  return root;
}

export function writeGrant(projectRoot, { classes, scopeText, hours = DEFAULT_HOURS, now = new Date() } = {}) {
  const root = assertProject(projectRoot);
  const unique = [];
  for (const name of classes || []) {
    if (!Object.hasOwn(COMMAND_CLASSES, name)) {
      throw new Error(`unknown command class "${name}". Known classes: ${Object.keys(COMMAND_CLASSES).join(', ')}`);
    }
    if (!unique.includes(name)) unique.push(name);
  }
  if (!unique.length) throw new Error('at least one command class is required');
  const scope = String(scopeText || '').trim();
  if (!scope) throw new Error('scope text is required');
  if (scope.length > 500) throw new Error('scope text is too long');
  const span = Number(hours);
  if (!Number.isFinite(span) || span < MIN_HOURS || span > MAX_HOURS) {
    throw new Error(`hours must be between ${MIN_HOURS} and ${MAX_HOURS}`);
  }
  const grantedAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + span * 3600 * 1000).toISOString();
  const body = { version: 1, scopeText: scope, classes: unique, grantedAt, expiresAt };
  const file = grantPath(root);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(body, null, 2)}\n`);
  fs.renameSync(tmp, file);
  return { ...body, file };
}

export function revokeGrant(projectRoot) {
  const root = assertProject(projectRoot);
  const file = grantPath(root);
  if (!fs.existsSync(file)) return { file, removed: false };
  fs.unlinkSync(file);
  return { file, removed: true };
}
