/**
 * Install the Otto agent action guards into an application project:
 *   .cursor/rules/otto-no-remote-git-push.mdc
 *   .cursor/rules/otto-no-aws-service-update.mdc
 *   .cursor/rules/otto-no-terraform-aws-update.mdc
 *   .cursor/rules/otto-no-sloppy-commit.mdc    (coding rule, constraint #20)
 *   .cursor/hooks.json                         (Cursor beforeShellExecution deny)
 *
 * The hook script stays in the framework (`root/hooks/block-remote-git-publish.js`).
 * Re-running this refresh updates the rule and the hook entry without dropping
 * other Cursor hooks the project already has.
 *
 * A legacy Otto hooks.json (command-submit context injector) is not valid Cursor
 * hook config. If that file is present it is moved to `.cursor/otto-context-hooks.json`
 * before the Cursor hook file is written. Slash-command context still comes from
 * the resolved command files.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_OTTO_HOME = path.resolve(__dirname, '..');
const HOOK_MARKER = 'block-remote-git-publish.js';

function shellQuote(value) {
  return `'${String(value).replace(/'/g, `'\\''`)}'`;
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

function isLegacyInjector(config) {
  const submit = config?.hooks?.['command-submit'];
  return !!submit && !Array.isArray(submit);
}

function isCursorHooks(config) {
  return !!config
    && typeof config.version === 'number'
    && config.version >= 1
    && config.hooks
    && typeof config.hooks === 'object'
    && !isLegacyInjector(config);
}

export function installAgentGitGuard(repoRoot, ottoHome = DEFAULT_OTTO_HOME) {
  const cursorDir = path.join(repoRoot, '.cursor');
  const rulesDir = path.join(cursorDir, 'rules');
  fs.mkdirSync(rulesDir, { recursive: true });

  const ruleNames = [
    'otto-no-remote-git-push.mdc',
    'otto-no-aws-service-update.mdc',
    'otto-no-terraform-aws-update.mdc',
    'otto-no-sloppy-commit.mdc',
  ];
  const rulePaths = ruleNames.map((name) => {
    const dst = path.join(rulesDir, name);
    fs.copyFileSync(path.join(ottoHome, 'root', 'rules', name), dst);
    return dst;
  });

  const script = path.join(ottoHome, 'root', 'hooks', 'block-remote-git-publish.js');
  const hooksPath = path.join(cursorDir, 'hooks.json');
  const legacyPath = path.join(cursorDir, 'otto-context-hooks.json');
  let existing = fs.existsSync(hooksPath) ? readJson(hooksPath) : null;

  if (isLegacyInjector(existing)) {
    if (!fs.existsSync(legacyPath)) {
      fs.writeFileSync(legacyPath, `${JSON.stringify(existing, null, 2)}\n`);
    }
    existing = null;
  }

  // Absolute node so the hook still runs when Cursor's shell PATH lacks nvm/fnm.
  const hook = {
    command: `${shellQuote(process.execPath)} ${shellQuote(script)}`,
    failClosed: true,
  };

  const next = isCursorHooks(existing)
    ? existing
    : { version: 1, hooks: {} };
  next.version = 1;
  const prev = Array.isArray(next.hooks.beforeShellExecution) ? next.hooks.beforeShellExecution : [];
  next.hooks.beforeShellExecution = [
    ...prev.filter((entry) => !(entry && typeof entry.command === 'string' && entry.command.includes(HOOK_MARKER))),
    hook,
  ];
  fs.writeFileSync(hooksPath, `${JSON.stringify(next, null, 2)}\n`);

  return { hooksPath, ruleDst: rulePaths[0], rulePaths, legacyPath: fs.existsSync(legacyPath) ? legacyPath : null };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const repo = process.argv[2] ? path.resolve(process.argv[2]) : process.cwd();
  const ottoHome = process.argv[3] ? path.resolve(process.argv[3]) : DEFAULT_OTTO_HOME;
  const written = installAgentGitGuard(repo, ottoHome);
  for (const rule of written.rulePaths) console.error(`[git-guard] rule ${rule}`);
  console.error(`[git-guard] hook ${written.hooksPath}`);
  if (written.legacyPath) console.error(`[git-guard] legacy injector kept at ${written.legacyPath}`);
}
