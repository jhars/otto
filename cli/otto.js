#!/usr/bin/env node
/**
 * otto — the framework CLI dispatcher.
 *
 * Makes `otto <cmd>` work like a framework tool once installed on PATH
 * (via `npm link` in this repo, or tools/install-otto-cli.sh symlink fallback).
 *
 * Subcommands:
 *   otto init [dir] [--yes] [flags]   Interactive project setup (mirrors GMF create)
 *   otto link <role> <path> [flags]   Symlink a pre-existing folder into a role slot
 *   otto dashboard [--port N] [dir]   Launch the localhost system dashboard
 *   otto detect [dir] [--write]       Run stack auto-detection, including DevOps/hosting
 *   otto install [dir] [pattern]       Resolve + install otto commands into a repo
 *   otto meeting start|stop|status|ingest   Capture a meeting (OTTO_MEETINGS.md)
 *   otto git-push-preflight [dir] [--json]  Read-only push/deploy repo report
 *   otto ottoline [dir]               Launch the OttoLine unified agent console
 *   otto open [dir] [--reuse]         Open this otto project in a Cursor IDE window
 *   otto create <dir> [--yes]         Alias of `otto init <dir>`
 *   otto help                         Show this help
 */
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { c } from './lib/ui.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const OTTO_HOME = path.resolve(__dirname, '..');

const argv = process.argv.slice(2);
const command = argv[0];
const rest = argv.slice(1);

function usage() {
  console.log(`
  ${c.cyan(c.bold('otto'))} — agnostic development framework CLI

  ${c.bold('Usage:')}
    ${c.cyan('otto init')} [dir] [--yes]        Set up a new (or existing) otto project (interactive)
    ${c.cyan('otto link')} <role> <path>        Symlink a pre-existing folder into a role slot (no code move)
    ${c.cyan('otto dashboard')} [dir] [--port N]  Launch the localhost system dashboard
    ${c.cyan('otto detect')} [dir] [--write]     Auto-detect the tech stack and hosting (DevOps)
    ${c.cyan('otto install')} [dir] [pattern]     Install otto commands + MCP wiring into a repo
    ${c.cyan('otto meeting')} start|stop|status|ingest <video>
                                       Record this project's desktop and audio.
                                       Stops after 10 min idle once the meeting is gone.
    ${c.cyan('otto git-push-preflight')} [dir] [--json]
                                       Report app repos + deploy branches for /otto-git-push
    ${c.cyan('otto ottoline')} [dir]             Launch the OttoLine unified agent console (AI + editor + shell)
    ${c.cyan('otto open')} [dir] [--reuse]       Open this otto project in a Cursor IDE window
    ${c.cyan('otto create')} <dir> [--yes]       Alias of ${c.cyan('otto init')}
    ${c.cyan('otto help')}                       Show this help

  ${c.bold('Examples:')}
    ${c.gray('otto init my-app --yes')}
    ${c.gray('otto init . --code GMF --git-mode per-app')}
    ${c.gray('otto init --preset mac-admin        # seated setup → jumps to the OttoLine prompt')}
    ${c.gray('otto init . --stack-mode autodetect --yes')}
    ${c.gray('otto init . --link-server ~/dev/legacy-api --link-webapp ~/dev/admin --yes')}
    ${c.gray('otto link server ~/dev/legacy-api')}
    ${c.gray('otto dashboard')}
    ${c.gray('otto ottoline')}
    ${c.gray('otto open')}
    ${c.gray('otto detect . --write')}
    ${c.gray('otto meeting start')}
    ${c.gray('otto meeting ingest ~/Movies/demo.mp4')}

  ${c.gray('Install globally from this repo:')} ${c.gray('cd ' + OTTO_HOME + ' && npm link')}
  ${c.gray('or:')} ${c.gray('bash ' + path.join(OTTO_HOME, 'tools/install-otto-cli.sh'))}
`);
}

/** Run a child process, inheriting stdio, resolving with the exit code. */
function run(cmd, args, opts = {}) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: 'inherit', ...opts });
    child.on('close', (code) => resolve(code ?? 0));
    child.on('error', (err) => {
      console.error(c.red(`  failed to run ${cmd}: ${err.message}`));
      resolve(1);
    });
  });
}

async function main() {
  switch (command) {
    case undefined:
    case 'help':
    case '--help':
    case '-h':
      usage();
      return 0;

    case 'init':
    case 'create': {
      const { runInit } = await import('./commands/init.js');
      return runInit(rest, { ottoHome: OTTO_HOME });
    }

    case 'link': {
      const { runLink } = await import('./commands/link.js');
      return runLink(rest, { ottoHome: OTTO_HOME });
    }

    case 'dashboard': {
      const { runDashboard } = await import('./commands/dashboard.js');
      return runDashboard(rest, { ottoHome: OTTO_HOME });
    }

    case 'detect': {
      // Delegate to the engine's detectStack CLI (supports [dir] [--write] [--force]).
      const detect = path.join(OTTO_HOME, 'root', 'engine', 'src', 'config', 'detectStack.js');
      return run('node', [detect, ...rest]);
    }

    case 'install': {
      const installer = path.join(OTTO_HOME, 'tools', 'otto-install.sh');
      const dir = rest[0] || '.';
      return run('bash', [installer, dir, ...rest.slice(1)]);
    }

    case 'meeting': {
      const { runMeeting } = await import('./commands/meeting.js');
      return runMeeting(rest, { ottoHome: OTTO_HOME });
    }

    case 'git-push-preflight': {
      const { runGitPushPreflightCommand } = await import('./commands/gitPushPreflight.js');
      return runGitPushPreflightCommand(rest, { ottoHome: OTTO_HOME });
    }

    case 'ottoline': {
      const { runOttoline } = await import('./commands/ottoline.js');
      return runOttoline(rest, { ottoHome: OTTO_HOME });
    }

    case 'open': {
      const { runOpen } = await import('./commands/open.js');
      return runOpen(rest, { ottoHome: OTTO_HOME });
    }

    default:
      console.error(c.red(`\n  Unknown command: ${command}`));
      console.error(c.gray('  Run "otto help" for available commands.\n'));
      return 1;
  }
}

main()
  .then((code) => process.exit(code || 0))
  .catch((err) => {
    console.error(c.red(`\n  otto: ${err.stack || err.message}\n`));
    process.exit(1);
  });
