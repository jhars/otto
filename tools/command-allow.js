#!/usr/bin/env node
/**
 * Write or remove the temporary command grant for one Otto project.
 *
 *   node tools/command-allow.js grant --repo <project> --class aws-cli --scope "..." [--hours 4]
 *   node tools/command-allow.js revoke --repo <project>
 *   node tools/command-allow.js status --repo <project>
 *
 * The shell hook reads the file this writes. Hand-editing it is not the
 * supported path. stdout is one JSON object.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_HOURS,
  readGrant,
  revokeGrant,
  writeGrant,
} from '../root/hooks/command-allow.js';

const FLAGS = new Set(['--repo', '--class', '--scope', '--hours']);

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

function parseArgs(argv) {
  const action = argv[0];
  if (!action || action.startsWith('--')) fail('usage: command-allow.js <grant|revoke|status> --repo <project> [--class <id> ...] [--scope <text>] [--hours <n>]');
  if (!['grant', 'revoke', 'status'].includes(action)) fail(`unknown action "${action}"`);
  const values = { '--repo': [], '--class': [], '--scope': [], '--hours': [] };
  for (let i = 1; i < argv.length; i++) {
    const flag = argv[i];
    if (!FLAGS.has(flag)) fail(`unknown argument "${flag}"`);
    const value = argv[i + 1];
    if (!value || value.startsWith('--')) fail(`${flag} needs a value`);
    values[flag].push(value);
    i++;
  }
  const repo = values['--repo'];
  if (repo.length !== 1) fail('--repo is required once');
  if (action !== 'grant' && (values['--class'].length || values['--scope'].length || values['--hours'].length)) {
    fail(`${action} accepts only --repo`);
  }
  if (action === 'grant') {
    if (!values['--class'].length) fail('grant requires at least one --class');
    if (values['--scope'].length !== 1) fail('grant requires --scope once');
    if (values['--hours'].length > 1) fail('--hours may be set once');
  }
  return {
    action,
    repo: path.resolve(repo[0]),
    classes: values['--class'],
    scopeText: values['--scope'][0] || '',
    hours: values['--hours'].length ? Number(values['--hours'][0]) : DEFAULT_HOURS,
  };
}

function print(payload) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.action === 'status') {
    const grant = readGrant(args.repo);
    if (!grant) {
      print({ action: 'status', active: false, file: null });
      process.stderr.write('No command grant.\n');
      return;
    }
    print({
      action: 'status',
      active: grant.valid === true,
      file: grant.file,
      error: grant.error || null,
      classes: grant.classes || [],
      scopeText: grant.scopeText || '',
      grantedAt: grant.grantedAt || null,
      expiresAt: grant.expiresAt || null,
    });
    process.stderr.write(grant.valid
      ? `Command grant active until ${grant.expiresAt}. Classes: ${grant.classes.join(', ')}.\n`
      : `Command grant is not active (${grant.error}).\n`);
    return;
  }
  if (args.action === 'revoke') {
    const result = revokeGrant(args.repo);
    print({ action: 'revoke', ...result });
    process.stderr.write(result.removed ? 'Command grant removed.\n' : 'No command grant to remove.\n');
    return;
  }
  try {
    const written = writeGrant(args.repo, {
      classes: args.classes,
      scopeText: args.scopeText,
      hours: args.hours,
    });
    print({ action: 'grant', ...written });
    process.stderr.write(`Command grant written until ${written.expiresAt}. Classes: ${written.classes.join(', ')}.\n`);
  } catch (err) {
    fail(err && err.message ? err.message : String(err));
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) main();
