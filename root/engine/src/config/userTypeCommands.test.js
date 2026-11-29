import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  findUserType,
  listUserTypes,
  normalizeCallName,
  parseCallNameRef,
  removeUserTypeProfile,
  syncUserTypeCommands,
  userTypeCommandLabel,
  userTypeCommandSlug,
  writeUserTypeProfile,
  USER_TYPE_COMMAND_MARKER,
} from './userTypeCommands.js';

function tempRepo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'otto-user-type-'));
  const outDir = path.join(root, '.cursor', 'commands');
  fs.mkdirSync(outDir, { recursive: true });
  return { root, outDir };
}

const optsFor = (repo) => ({ ottoHome: path.resolve(repo.root, '..', '..', '..', '..'), outDir: repo.outDir, reservedNames: new Set(['otto', 'otto-user-type']) });

test('call names are practical given names', () => {
  assert.equal(normalizeCallName('Adam'), 'Adam');
  assert.equal(normalizeCallName('  Fred '), 'Fred');
  assert.equal(normalizeCallName('MaryAnn'), 'MaryAnn');
  assert.equal(normalizeCallName('Mary-Ann'), null);
  assert.equal(normalizeCallName('adam user'), null);
  assert.equal(normalizeCallName('1Adam'), null);
  assert.equal(normalizeCallName('README'), null);
});

test('user-type commands always use the otto-usertype- prefix', () => {
  assert.equal(userTypeCommandSlug('David'), 'otto-usertype-David');
  assert.equal(userTypeCommandLabel('David', 'Developer'), '/otto-usertype-David (Developer)');
  assert.equal(userTypeCommandLabel('Adam', 'admin user'), '/otto-usertype-Adam (admin user)');
  assert.equal(parseCallNameRef('/otto-usertype-David (Developer)'), 'David');
  assert.equal(parseCallNameRef('otto-usertype-Adam'), 'Adam');
  assert.equal(parseCallNameRef('Fred'), 'Fred');
});

test('define, update, reference, and remove a user type', () => {
  const repo = tempRepo();
  try {
    const defined = writeUserTypeProfile(repo.root, {
      callName: 'Adam',
      kind: 'admin user',
      apps: ['admin', 'laxFan'],
      profile: 'Manages the league from the admin webApp.',
    }, optsFor(repo));
    assert.equal(defined.ok, true);
    assert.equal(defined.userType.command, '/otto-usertype-Adam (admin user)');
    assert.equal(fs.existsSync(path.join(repo.root, 'otto.local/information/user-types/Adam.md')), true);
    assert.equal(fs.existsSync(path.join(repo.outDir, 'Adam.md')), false);
    const command = fs.readFileSync(path.join(repo.outDir, 'otto-usertype-Adam.md'), 'utf8');
    assert.match(command, new RegExp(USER_TYPE_COMMAND_MARKER));
    assert.match(command, /Manages the league/);
    assert.match(command, /# \/otto-usertype-Adam \(admin user\)/);

    const again = writeUserTypeProfile(repo.root, {
      callName: 'adam',
      kind: 'admin user',
      profile: 'duplicate',
    }, optsFor(repo));
    assert.equal(again.ok, false);

    const updated = writeUserTypeProfile(repo.root, {
      callName: 'Adam',
      profile: 'Also reviews partner reports.',
    }, { ...optsFor(repo), mode: 'update' });
    assert.equal(updated.ok, true);
    assert.equal(updated.userType.kind, 'admin user');
    assert.deepEqual(updated.userType.apps, ['admin', 'laxFan']);
    assert.match(fs.readFileSync(path.join(repo.outDir, 'otto-usertype-Adam.md'), 'utf8'), /partner reports/);

    const listed = listUserTypes(repo.root);
    assert.equal(listed.length, 1);
    assert.equal(findUserType(repo.root, 'adam')?.callName, 'Adam');

    const removed = removeUserTypeProfile(repo.root, 'Adam', optsFor(repo));
    assert.equal(removed.ok, true);
    assert.equal(fs.existsSync(path.join(repo.root, 'otto.local/information/user-types/Adam.md')), false);
    assert.equal(fs.existsSync(path.join(repo.outDir, 'otto-usertype-Adam.md')), false);
    assert.equal(listUserTypes(repo.root).length, 0);
  } finally {
    fs.rmSync(repo.root, { recursive: true, force: true });
  }
});

test('the prefixed command is refused when that slug is already taken', () => {
  const repo = tempRepo();
  try {
    fs.writeFileSync(path.join(repo.outDir, 'admin.md'), '---\ndescription: app\nottoAppCommand: true\n---\n# /admin\n');
    const alongside = writeUserTypeProfile(repo.root, {
      callName: 'admin',
      kind: 'admin user',
      apps: ['admin'],
      profile: 'Uses the admin app. The command is prefixed, so /admin stays the app pointer.',
    }, optsFor(repo));
    assert.equal(alongside.ok, true);
    assert.equal(alongside.userType.command, '/otto-usertype-admin (admin user)');
    assert.match(fs.readFileSync(path.join(repo.outDir, 'admin.md'), 'utf8'), /ottoAppCommand: true/);
    assert.equal(fs.existsSync(path.join(repo.outDir, 'otto-usertype-admin.md')), true);

    const reserved = writeUserTypeProfile(repo.root, {
      callName: 'Otto',
      kind: 'admin user',
      profile: 'Collides with the prefixed command name.',
    }, { ...optsFor(repo), reservedNames: new Set(['otto', 'otto-user-type', 'otto-usertype-Otto']) });
    assert.equal(reserved.ok, false);
    assert.equal(fs.existsSync(path.join(repo.root, 'otto.local/information/user-types/Otto.md')), false);
  } finally {
    fs.rmSync(repo.root, { recursive: true, force: true });
  }
});

test('sync prunes a stale user-type command and leaves other commands', () => {
  const repo = tempRepo();
  try {
    fs.writeFileSync(path.join(repo.outDir, 'Keep.md'), '---\ndescription: app\nottoAppCommand: true\n---\n# /Keep\n');
    fs.writeFileSync(path.join(repo.outDir, 'Gone.md'), `---\ndescription: old\n${USER_TYPE_COMMAND_MARKER}\n---\n# /Gone\n`);
    const sync = syncUserTypeCommands(repo.root, optsFor(repo));
    assert.deepEqual(sync.removed, ['Gone']);
    assert.equal(fs.existsSync(path.join(repo.outDir, 'Keep.md')), true);
    assert.equal(fs.existsSync(path.join(repo.outDir, 'Gone.md')), false);
    assert.equal(fs.existsSync(path.join(repo.root, 'otto.local/information/user-types/README.md')), true);
  } finally {
    fs.rmSync(repo.root, { recursive: true, force: true });
  }
});
