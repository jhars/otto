#!/usr/bin/env node
/**
 * claude-agent.js
 * ---------------
 * Point the Claude Code agent in VS Code at this file.
 *
 * Running it refreshes one Otto project's slash commands — the same set Cline
 * and Continue.dev already install — as Claude Code skills under
 * <repo>/.claude/skills/<name>/SKILL.md. Each skill links to
 * .cursor/commands/<name>.md and does not copy the procedure.
 *
 * stdout is one line: the absolute project path. In the Claude Code panel,
 * open that folder, or run /add-dir with that path when the panel was started
 * somewhere else. Status text goes to stderr.
 *
 *   node tools/claude-agent.js --repo <repo>
 *   node tools/claude-agent.js
 *
 * With no --repo, the repo is the current directory, or the nearest parent
 * that has otto.config.json or is the Otto root checkout.
 *
 * Process: root/docs/OTTO_CLAUDE_AGENT.md
 */
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const OTTO_HOME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const args = { help: false, repo: '' };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') args.help = true;
    else if (a === '--repo') args.repo = argv[++i] || '';
    else {
      console.error(`[claude-agent] unknown argument "${a}"`);
      process.exit(1);
    }
  }
  return args;
}

function isOttoRoot(dir) {
  return (
    fs.existsSync(path.join(dir, 'root', 'engine')) &&
    fs.existsSync(path.join(dir, 'root', 'docs', 'OTTO_COMMAND_REGISTRY.json'))
  );
}

function findRepo(start) {
  let dir = path.resolve(start);
  const root = path.parse(dir).root;
  while (true) {
    if (fs.existsSync(path.join(dir, 'otto.config.json')) || isOttoRoot(dir)) return dir;
    if (dir === root) return null;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function fail(message) {
  console.error(`[claude-agent] ${message}`);
  process.exit(1);
}

const args = parseArgs(process.argv);
if (args.help) {
  console.error('Usage: node tools/claude-agent.js [--repo <otto-project>]');
  console.error('Prints the project path on stdout after installing Claude Code skills.');
  console.error('See root/docs/OTTO_CLAUDE_AGENT.md');
  process.exit(0);
}

const repo = path.resolve(args.repo || findRepo(process.cwd()) || '');
if (!repo || !fs.existsSync(repo) || !fs.statSync(repo).isDirectory()) {
  fail('no Otto project. Pass --repo <path> to a folder with otto.config.json.');
}

const config = path.join(repo, 'otto.config.json');
const toolkit = path.resolve(repo) === OTTO_HOME;
if (!toolkit && !fs.existsSync(config)) {
  fail(`${repo} has no otto.config.json`);
}

const resolveArgs = [
  path.join(OTTO_HOME, 'tools', 'resolve-commands.js'),
  '--out',
  path.join(repo, '.cursor', 'commands'),
];
if (fs.existsSync(config)) resolveArgs.push('--config', config);

const resolved = spawnSync(process.execPath, resolveArgs, {
  cwd: OTTO_HOME,
  stdio: ['ignore', 'pipe', 'inherit'],
});
if (resolved.status !== 0) {
  fail(`resolve-commands.js exited ${resolved.status}`);
}

const skills = path.join(repo, '.claude', 'skills');
if (!fs.existsSync(skills)) {
  fail(`skills directory was not written at ${skills}`);
}

console.error(`[claude-agent] skills ${skills}`);
console.error('[claude-agent] Open this project in VS Code, or in the Claude Code panel run /add-dir with the path below.');
console.error('[claude-agent] If .claude/skills was created during this session, run /reload-skills.');
console.error('[claude-agent] Slash commands match Cline and Continue. Example: /otto-framework');
process.stdout.write(`${repo}\n`);
