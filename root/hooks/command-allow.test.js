import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  classForReason,
  readGrant,
  revokeGrant,
  writeGrant,
} from './command-allow.js';

const CLI = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../tools/command-allow.js');

function project() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'otto-grant-'));
  fs.writeFileSync(path.join(dir, 'otto.config.json'), '{}\n');
  return dir;
}

test('classForReason unwraps package scripts', () => {
  assert.equal(classForReason('git push'), 'git-publish');
  assert.equal(classForReason('aws s3 cp'), 'aws-cli');
  assert.equal(classForReason('package script ship (terraform apply)'), 'terraform');
  assert.equal(classForReason('package script outer (package script inner (git push))'), 'git-publish');
  assert.equal(classForReason('amplify env add'), 'amplify-cli');
  assert.equal(classForReason('nope'), null);
});

test('write, read, expire, and revoke a grant inside the project only', () => {
  const dir = project();
  const child = path.join(dir, 'server', 'api');
  fs.mkdirSync(child, { recursive: true });
  const written = writeGrant(dir, {
    classes: ['aws-cli', 'amplify-cli', 'aws-cli'],
    scopeText: 'allow all commands to aws cli tools including amplify',
    hours: 1,
  });
  assert.deepEqual(written.classes, ['aws-cli', 'amplify-cli']);
  const grant = readGrant(child);
  assert.equal(grant.valid, true);
  assert.equal(grant.file, path.join(dir, '.otto', 'command-allow.json'));
  const later = new Date(Date.now() + 2 * 60 * 60 * 1000);
  assert.equal(readGrant(child, later).error, 'expired');

  const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'otto-parent-'));
  fs.mkdirSync(path.join(parent, '.otto'), { recursive: true });
  fs.writeFileSync(path.join(parent, '.otto', 'command-allow.json'), JSON.stringify({
    version: 1,
    classes: ['git-publish'],
    expiresAt: '2099-01-01T00:00:00.000Z',
  }));
  const nested = path.join(parent, 'proj');
  fs.mkdirSync(nested);
  fs.writeFileSync(path.join(nested, 'otto.config.json'), '{}\n');
  assert.equal(readGrant(nested), null);

  assert.equal(revokeGrant(dir).removed, true);
  assert.equal(readGrant(dir), null);
  assert.equal(revokeGrant(dir).removed, false);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.rmSync(parent, { recursive: true, force: true });
});

test('rejects unknown classes, missing projects, and overlong grants', () => {
  const dir = project();
  assert.throws(() => writeGrant(dir, { classes: ['everything'], scopeText: 'all', hours: 1 }), /unknown command class/);
  assert.throws(() => writeGrant(dir, { classes: ['aws-cli'], scopeText: 'aws', hours: 24 }), /hours must be/);
  const bare = fs.mkdtempSync(path.join(os.tmpdir(), 'otto-bare-'));
  assert.throws(() => writeGrant(bare, { classes: ['aws-cli'], scopeText: 'aws', hours: 1 }), /otto.config.json/);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.rmSync(bare, { recursive: true, force: true });
});

test('cli grant and revoke', () => {
  const dir = project();
  const grant = spawnSync(process.execPath, [
    CLI, 'grant', '--repo', dir, '--class', 'aws-cli', '--class', 'amplify-cli',
    '--scope', 'allow all commands to aws cli tools including amplify', '--hours', '2',
  ], { encoding: 'utf8' });
  assert.equal(grant.status, 0, grant.stderr);
  const body = JSON.parse(grant.stdout);
  assert.deepEqual(body.classes, ['aws-cli', 'amplify-cli']);
  const status = spawnSync(process.execPath, [CLI, 'status', '--repo', dir], { encoding: 'utf8' });
  assert.equal(JSON.parse(status.stdout).active, true);
  const bad = spawnSync(process.execPath, [CLI, 'grant', '--repo', dir, '--class', 'all', '--scope', 'all'], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
  const revoked = spawnSync(process.execPath, [CLI, 'revoke', '--repo', dir], { encoding: 'utf8' });
  assert.equal(JSON.parse(revoked.stdout).removed, true);
  fs.rmSync(dir, { recursive: true, force: true });
});
