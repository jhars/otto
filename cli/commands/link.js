/**
 * otto link — link a pre-existing project folder into a role slot.
 *
 * Instead of moving/copying an existing repo into `server/`, `client/`, or
 * `webApps/`, this attaches it in place. The original code and its `.git` stay put
 * (no remotes/history to re-define), and otto.config.json records the slot as an
 * external, self-owned repo. The attach mechanism — an on-disk symlink or an
 * absolute-path role reference — is INFERRED from the project's git strategy,
 * project type, and folder location (see linkRepo.inferLinkMechanism); it is
 * never prompted for.
 *
 *   otto link <role> <path> [--name <slot>] [--project <dir>] [--force] [--yes]
 *
 * Roles: server | client | webApps (aliases: webapp, web).
 */
import fs from 'node:fs';
import path from 'node:path';
import { Prompter, banner, step, ok, warn, info, fail, c } from '../lib/ui.js';
import { readConfig, writeProjectConfig } from '../lib/projectConfig.js';
import { linkRepo, applyLinkToConfig, normalizeRole } from '../lib/linkRepo.js';
import { ensureLinkedDirIgnored } from '../lib/gitMode.js';
import { syncAppCommands } from '../../root/engine/src/config/appCommands.js';

const ROLE_CHOICES = [
  { label: 'server — backend / API service', value: 'server' },
  { label: 'client — mobile / desktop client', value: 'client' },
  { label: 'webApps — web app / admin portal', value: 'webApps' },
];

/** Sensible default dashboard status endpoint per role. */
function defaultStatus(role) {
  if (role === 'server') return { local: { host: 'localhost', port: 4000, healthPath: '/health' } };
  if (role === 'client') return { local: { host: 'localhost', port: 8081 } };
  if (role === 'webApps') return { local: { host: 'localhost', port: 5173 } };
  return undefined;
}

function parseArgs(argv) {
  const args = { _: [], yes: false, force: false, project: '.' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    switch (a) {
      case '--yes': case '-y': args.yes = true; break;
      case '--force': case '-f': args.force = true; break;
      case '--name': args.name = argv[++i]; break;
      case '--project': case '--dir': args.project = argv[++i]; break;
      default:
        if (a.startsWith('--')) { /* ignore unknown flag */ }
        else args._.push(a);
    }
  }
  return args;
}

export async function runLink(argv, { ottoHome } = {}) {
  const args = parseArgs(argv);
  const interactive = !args.yes;
  const p = new Prompter({ interactive });

  banner('otto link', 'link a pre-existing folder into a role slot');

  const projectDir = path.resolve(process.cwd(), args.project || '.');
  if (!fs.existsSync(path.join(projectDir, 'otto.config.json'))) {
    warn(`no otto.config.json at ${projectDir}`);
    info('run `otto init` first, or pass --project <dir> pointing at an otto project');
  }

  // Role
  let role = normalizeRole(args._[0]);
  if (!role) {
    if (args._[0]) warn(`unknown role "${args._[0]}"`);
    role = await p.askChoice('Which role slot?', ROLE_CHOICES, 0);
  }

  // Target path
  let targetPath = args._[1];
  if (!targetPath) targetPath = await p.ask('Path to the existing folder to link', '');
  targetPath = (targetPath || '').replace(/^~(?=$|\/)/, process.env.HOME || '~');

  p.close();

  if (!targetPath) {
    fail('no target folder given');
    return 1;
  }

  // Load config first so the git strategy can drive mechanism inference.
  const existing = readConfig(projectDir);
  const gitMode = existing?.git?.mode || 'universal';

  let link;
  try {
    // mechanism (symlink vs absolute-path role) is inferred — never prompted.
    link = linkRepo({ projectDir, role, targetPath, name: args.name, force: args.force, gitMode });
  } catch (e) {
    fail(e.message);
    return 1;
  }

  if (link.mechanism === 'absolute') {
    step(`linked ${c.bold(role)} → ${link.target} ${c.gray('(absolute-path role, no symlink)')}`);
  } else {
    step(`linked ${c.bold(link.dir)} → ${link.target} ${c.gray('(symlink)')}`);
  }
  ok(link.isRepo ? 'target is a git repo — its history stays in place' : 'linked (target has no .git of its own)');

  // Update otto.config.json (roles + apps with external link marker).
  const merged = applyLinkToConfig(existing, link, defaultStatus(role));
  writeProjectConfig(projectDir, merged);
  ok('updated otto.config.json (roles + apps)');

  try {
    const appCmds = syncAppCommands(projectDir, { config: merged });
    const names = appCmds.written.map((w) => `/${w.name}`);
    if (names.length) ok(`application commands: ${names.join(' ')}`);
    const userNames = (appCmds.userTypes?.written || []).map((w) => `/${w.name}`);
    if (userNames.length) ok(`user-type commands: ${userNames.join(' ')}`);
  } catch (e) {
    warn(`could not refresh application commands: ${e.message}`);
  }

  // Keep a universal root repo from swallowing the linked repo.
  if (ensureLinkedDirIgnored(projectDir, link.dir)) {
    info(`added ${link.dir} to root .gitignore (linked repo owns its own history)`);
  }

  console.log('');
  info('Next steps:');
  if (link.mechanism === 'absolute') {
    console.log('    ' + c.gray(`# ${role} role now references `) + c.cyan(link.target));
  } else {
    console.log('    ' + c.gray('# the linked folder is now visible under ') + c.cyan(link.dir));
  }
  console.log('    ' + c.cyan('otto detect . --write') + c.gray('   # (re)detect the stack across role slots'));
  console.log('');
  return 0;
}
