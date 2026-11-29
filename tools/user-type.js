#!/usr/bin/env node
/**
 * Define, update, remove, or list system-user types for one Otto project.
 *
 * Profiles are written to otto.local/information/user-types/<CallName>.md.
 * A successful define, update, or remove then re-resolves commands so Cursor,
 * VS Code Cline, Continue.dev, and the VS Code Claude Code agent install or drop
 * `/otto-usertype-<CallName> (<Kind>)`.
 *
 *   node tools/user-type.js --repo <repo> --mode list
 *   node tools/user-type.js --repo <repo> --mode define <<'EOF'
 *   {"callName":"Adam","kind":"admin user","apps":["admin"],"profile":"..."}
 *   EOF
 *   node tools/user-type.js --repo <repo> --mode remove --call-name Adam
 */
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { listProjectApps, loadRegistryCommandNames } from '../root/engine/src/config/appCommands.js';
import {
  listUserTypes,
  removeUserTypeProfile,
  userTypeCommandLabel,
  userTypeCommandSlug,
  writeUserTypeProfile,
  USER_TYPE_COMMAND_MARKER,
} from '../root/engine/src/config/userTypeCommands.js';

const OTTO_HOME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const out = { mode: 'list', repo: process.cwd(), resolve: true, callName: '', help: false };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--mode') out.mode = argv[++i];
    else if (a === '--repo') out.repo = path.resolve(argv[++i] || '');
    else if (a === '--call-name') out.callName = argv[++i] || '';
    else if (a === '--no-resolve') out.resolve = false;
    else if (a === '--help' || a === '-h') out.help = true;
    else {
      console.error(`[user-type] unknown argument: ${a}`);
      process.exit(1);
    }
  }
  return out;
}

function printHelp() {
  console.error(`Usage:
  node tools/user-type.js --repo <repo> --mode list
  node tools/user-type.js --repo <repo> --mode define|update   # JSON on stdin
  node tools/user-type.js --repo <repo> --mode remove --call-name <Name>`);
}

async function readStdin() {
  if (process.stdin.isTTY) return '';
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

function readPayload(text) {
  const raw = String(text || '').trim();
  if (!raw) return { error: 'define and update expect a JSON object on stdin.' };
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return { error: 'stdin JSON must be an object.' };
    }
    return { value };
  } catch (e) {
    return { error: `stdin is not JSON: ${e.message}` };
  }
}

function readConfig(repo) {
  try {
    return JSON.parse(fs.readFileSync(path.join(repo, 'otto.config.json'), 'utf8'));
  } catch {
    return {};
  }
}

function reservedNames(repo) {
  const names = loadRegistryCommandNames(OTTO_HOME);
  for (const app of listProjectApps(repo, readConfig(repo))) {
    if (app.name) names.add(app.name);
  }
  const localDir = path.join(repo, '.otto', 'commands');
  if (fs.existsSync(localDir)) {
    for (const file of fs.readdirSync(localDir)) {
      if (file.endsWith('.md')) names.add(file.slice(0, -3));
    }
  }
  return names;
}

function commandInstalled(repo, callName) {
  try {
    const body = fs.readFileSync(path.join(repo, '.cursor', 'commands', `${userTypeCommandSlug(callName)}.md`), 'utf8');
    return body.includes(USER_TYPE_COMMAND_MARKER);
  } catch {
    return false;
  }
}

function resolveCommands(repo) {
  const config = path.join(repo, 'otto.config.json');
  const out = path.join(repo, '.cursor', 'commands');
  const script = path.join(OTTO_HOME, 'tools', 'resolve-commands.js');
  const args = [script];
  if (fs.existsSync(config)) args.push('--config', config);
  args.push('--out', out);
  const child = spawnSync(process.execPath, args, { cwd: OTTO_HOME, stdio: 'inherit' });
  return child.status == null ? 1 : child.status;
}

function publicList(repo) {
  return listUserTypes(repo).map((t) => ({
    callName: t.callName,
    kind: t.kind,
    apps: t.apps,
    profile: t.profile,
    file: t.rel,
    command: userTypeCommandLabel(t.callName, t.kind),
  }));
}

async function main() {
  const args = parseArgs(process.argv);
  if (args.help) {
    printHelp();
    return;
  }
  if (!args.repo) {
    console.error('[user-type] --repo is required');
    process.exit(1);
  }

  let result;
  if (args.mode === 'list') {
    result = { ok: true, mode: 'list', userTypes: publicList(args.repo) };
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  const reserved = reservedNames(args.repo);
  if (args.mode === 'remove') {
    result = removeUserTypeProfile(args.repo, args.callName, { ottoHome: OTTO_HOME, reservedNames: reserved });
  } else if (args.mode === 'define' || args.mode === 'update') {
    const payload = readPayload(await readStdin());
    if (payload.error) {
      console.error(`[user-type] ${payload.error}`);
      process.exit(1);
    }
    result = writeUserTypeProfile(args.repo, payload.value, {
      mode: args.mode,
      ottoHome: OTTO_HOME,
      reservedNames: reserved,
    });
  } else {
    console.error(`[user-type] unknown mode: ${args.mode}`);
    printHelp();
    process.exit(1);
  }

  if (!result.ok) {
    console.log(JSON.stringify(result, null, 2));
    process.exit(1);
  }

  if (args.resolve) {
    const status = resolveCommands(args.repo);
    result.resolve = { ran: true, status };
    const callName = result.userType?.callName || result.removed;
    if (status === 0 && callName && args.mode !== 'remove' && !commandInstalled(args.repo, callName)) {
      if (args.mode === 'define') {
        removeUserTypeProfile(args.repo, callName, { ottoHome: OTTO_HOME, reservedNames: reserved });
      }
      result.ok = false;
      result.reason = `${userTypeCommandLabel(callName, result.userType?.kind)} is already a command. Pick a different call name.`;
      console.log(JSON.stringify(result, null, 2));
      process.exit(1);
    }
    console.log(JSON.stringify(result, null, 2));
    if (status !== 0) process.exit(status);
    return;
  }

  result.resolve = { ran: false };
  console.log(JSON.stringify(result, null, 2));
}

main().catch((err) => {
  console.error(`[user-type] ${err.message}`);
  process.exit(1);
});
