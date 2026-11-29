import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const resolver = path.join(repo, 'tools', 'resolve-commands.js');

function printCommands(args) {
  const r = spawnSync(process.execPath, [resolver, ...args, '--print'], {
    cwd: repo,
    encoding: 'utf8',
  });
  assert.equal(r.status, 0, r.stderr);
  const json = JSON.parse(r.stdout);
  return json.commands.map((c) => c.name);
}

test('toolkit repo install ignores pattern commands and application commands', () => {
  const names = printCommands([
    '--config',
    path.join(repo, 'otto.config.json'),
    '--pattern',
    'otto-gmf',
  ]);
  assert.ok(names.includes('otto-tooling'));
  assert.ok(names.includes('otto-framework'));
  assert.ok(names.includes('otto-root'));
  assert.ok(names.includes('otto-local-tool'));
  assert.ok(names.includes('otto-local-kb'));
  assert.equal(names.includes('otto-ios'), false);
  assert.ok(names.includes('otto-project'));
  assert.ok(names.includes('otto-command'));
  assert.ok(names.includes('otto-elegant'));
  assert.ok(names.includes('otto-sloppy'));
  assert.equal(names.includes('otto-android'), false);
  assert.equal(names.includes('otto-web'), false);
  assert.equal(names.includes('otto'), false);
  assert.equal(names.includes('otto-server'), false);
  assert.equal(names.includes('otto-usertype-David'), false);
  assert.ok(names.length < 25);
});

test('application repo install writes Claude Code skills and prunes stale ones', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'otto-claude-skills-'));
  fs.writeFileSync(path.join(dir, 'otto.config.json'), JSON.stringify({ projectName: 'sample' }));
  const skills = path.join(dir, '.claude', 'skills');
  fs.mkdirSync(path.join(skills, 'keep-mine'), { recursive: true });
  fs.writeFileSync(path.join(skills, 'keep-mine', 'SKILL.md'), '# local skill\n');
  fs.mkdirSync(path.join(skills, 'otto-stale'), { recursive: true });
  fs.writeFileSync(
    path.join(skills, 'otto-stale', 'SKILL.md'),
    '---\nmetadata:\n  otto-managed: claude-skill\n---\n# gone\n',
  );
  const r = spawnSync(process.execPath, [
    resolver,
    '--config',
    path.join(dir, 'otto.config.json'),
    '--out',
    path.join(dir, '.cursor', 'commands'),
  ], { cwd: repo, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const otto = fs.readFileSync(path.join(skills, 'otto', 'SKILL.md'), 'utf8');
  assert.match(otto, /otto-managed: claude-skill/);
  assert.match(otto, /disable-model-invocation: true/);
  assert.match(otto, /\$\{CLAUDE_PROJECT_DIR\}\/\.cursor\/commands\/otto\.md/);
  assert.equal(otto.includes('## How to run'), false);
  const local = fs.readFileSync(path.join(skills, 'otto.local', 'SKILL.md'), 'utf8');
  assert.match(local, /name: "otto\.local"/);
  assert.equal(fs.existsSync(path.join(skills, 'keep-mine', 'SKILL.md')), true);
  assert.equal(fs.existsSync(path.join(skills, 'otto-stale')), false);
});

test('claude-agent.js prints the project path', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'otto-claude-agent-'));
  fs.writeFileSync(path.join(dir, 'otto.config.json'), JSON.stringify({ projectName: 'sample' }));
  const script = path.join(repo, 'tools', 'claude-agent.js');
  const r = spawnSync(process.execPath, [script, '--repo', dir], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, `${path.resolve(dir)}\n`);
  assert.equal(
    fs.existsSync(path.join(dir, '.claude', 'skills', 'otto-framework', 'SKILL.md')),
    true,
  );
});

test('application repo install writes Copilot prompts, instructions, settings, and helpers', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'otto-copilot-'));
  fs.writeFileSync(path.join(dir, 'otto.config.json'), JSON.stringify({ projectName: 'sample' }));
  const promptsDir = path.join(dir, '.copilot', 'prompts');
  fs.mkdirSync(promptsDir, { recursive: true });
  // a stale Otto-managed prompt that should be pruned, and a non-managed one kept
  fs.writeFileSync(path.join(promptsDir, 'otto-stale.prompt.md'), '<!-- otto-managed: copilot-prompt -->\n# gone\n');
  fs.writeFileSync(path.join(promptsDir, 'mine.prompt.md'), '# keep me\n');
  const r = spawnSync(process.execPath, [
    resolver,
    '--config',
    path.join(dir, 'otto.config.json'),
    '--out',
    path.join(dir, '.cursor', 'commands'),
  ], { cwd: repo, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);

  const prompt = fs.readFileSync(path.join(promptsDir, 'otto-save-plan.prompt.md'), 'utf8');
  assert.match(prompt, /otto-managed: copilot-prompt/);
  assert.match(prompt, /\.cursor\/commands\/otto-save-plan\.md/);
  assert.equal(fs.existsSync(path.join(promptsDir, 'otto-stale.prompt.md')), false);
  assert.equal(fs.existsSync(path.join(promptsDir, 'mine.prompt.md')), true);

  const instr = fs.readFileSync(path.join(dir, '.copilot', 'instructions', 'otto.instructions.md'), 'utf8');
  assert.match(instr, /applyTo:/);
  assert.match(instr, /otto-managed: copilot-instructions/);

  const settings = JSON.parse(fs.readFileSync(path.join(dir, '.vscode', 'settings.json'), 'utf8'));
  assert.equal(settings['chat.promptFilesLocations']['.copilot/prompts'], true);
  assert.equal(settings['chat.instructionsFilesLocations']['.copilot/instructions'], true);

  assert.equal(fs.existsSync(path.join(dir, '.otto', 'helpers', 'next-plan-id.cjs')), true);
});

test('vscode settings merge preserves existing strict-JSON keys', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'otto-vscode-'));
  fs.writeFileSync(path.join(dir, 'otto.config.json'), JSON.stringify({ projectName: 'sample' }));
  fs.mkdirSync(path.join(dir, '.vscode'), { recursive: true });
  fs.writeFileSync(
    path.join(dir, '.vscode', 'settings.json'),
    JSON.stringify({ 'editor.tabSize': 2, 'chat.promptFilesLocations': { '.github/prompts': true } }, null, 2),
  );
  const r = spawnSync(process.execPath, [
    resolver,
    '--config',
    path.join(dir, 'otto.config.json'),
    '--out',
    path.join(dir, '.cursor', 'commands'),
  ], { cwd: repo, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const settings = JSON.parse(fs.readFileSync(path.join(dir, '.vscode', 'settings.json'), 'utf8'));
  assert.equal(settings['editor.tabSize'], 2);
  assert.equal(settings['chat.promptFilesLocations']['.github/prompts'], true);
  assert.equal(settings['chat.promptFilesLocations']['.copilot/prompts'], true);
  assert.equal(settings['chat.instructionsFilesLocations']['.copilot/instructions'], true);
});

test('next-plan-id helper computes per-folder max+1 and slugifies the subject', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'otto-nextid-'));
  const helper = path.join(repo, 'root', 'helpers', 'next-plan-id.cjs');
  // empty folder -> 1
  let r = spawnSync(process.execPath, [helper, '--dir', dir, '--id-only'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim(), '0000000000001');
  // seed files incl. a leading-zero id (base-10) and a non-matching file
  fs.writeFileSync(path.join(dir, 'aws-creds_0000000000007.md'), '');
  fs.writeFileSync(path.join(dir, 'report_0000000000010.md'), '');
  fs.writeFileSync(path.join(dir, 'notes.md'), '');
  r = spawnSync(process.execPath, [helper, '--dir', dir, '--subject', 'My Plan: Phase #2!'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim(), 'my-plan-phase-2_0000000000011.md');
});

test('application repo install keeps the registry and the active pattern', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'otto-resolve-'));
  fs.writeFileSync(path.join(dir, 'otto.config.json'), JSON.stringify({ projectName: 'sample' }));
  const names = printCommands([
    '--config',
    path.join(dir, 'otto.config.json'),
    '--pattern',
    'otto-gmf',
  ]);
  assert.ok(names.includes('otto'));
  assert.ok(names.includes('otto-project'));
  assert.ok(names.includes('otto-command'));
  assert.ok(names.includes('otto-elegant'));
  assert.ok(names.includes('otto-sloppy'));
  assert.ok(names.includes('otto-server'));
  assert.ok(names.includes('otto-ios'));
  assert.ok(names.includes('otto-tooling'));
  const adminOnly = names.filter((n) => n === 'otto-local-tool');
  assert.deepEqual(adminOnly, ['otto-local-tool']);
});
