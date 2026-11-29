import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { DATABASE_DETECTORS, ROLE_DETECTORS } from './detectors.js';
import { detectOneApp, scoreSignature } from './detectStack.js';
import {
  STACK_REFERENCE_MARKER,
  describeStackReferences,
  serverHasStrapiPlatform,
  syncStackReferenceCommands,
} from './stackReferenceCommands.js';
import { syncAppCommands } from './appCommands.js';

const strapiSig = ROLE_DETECTORS.server.find((sig) => sig.tech === 'strapi');
const strapiDbSig = DATABASE_DETECTORS.find((sig) => sig.tech === 'strapi-db');

function tempRepo() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'otto-strapi-'));
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2));
}

function signals(appDir, deps, packageReadable) {
  return { appDir, deps: new Set(deps), packageReadable };
}

test('Strapi platform detection requires an @strapi package when package.json is readable', () => {
  const dir = tempRepo();
  try {
    fs.mkdirSync(path.join(dir, 'config'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'src', 'api'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'config', 'database.js'), 'module.exports = {};\n');
    const generic = signals(dir, ['express', 'knex'], true);
    assert.equal(scoreSignature(generic, strapiSig).matched, false);
    assert.equal(scoreSignature(generic, strapiDbSig).matched, false);

    const pluginOnly = signals(dir, ['@strapi/plugin-users-permissions'], true);
    const pluginHit = scoreSignature(pluginOnly, strapiSig);
    assert.equal(pluginHit.matched, true);
    assert.ok(pluginHit.evidence.includes('dep:@strapi/plugin-users-permissions'));
    assert.equal(scoreSignature(pluginOnly, strapiDbSig).matched, true);

    const core = signals(dir, ['@strapi/strapi', '@strapi/plugin-cloud'], true);
    const coreHit = scoreSignature(core, strapiSig);
    assert.equal(coreHit.matched, true);
    assert.ok(coreHit.evidence.includes('dep:@strapi/strapi'));
    assert.ok(coreHit.evidence.includes('dep:@strapi/plugin-cloud'));
    assert.equal(coreHit.evidence.filter((item) => item === 'dep:@strapi/strapi').length, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Strapi-only files count only when package.json cannot be read', () => {
  const dir = tempRepo();
  try {
    const example = path.join(dir, 'src', 'admin', 'app.example.js');
    fs.mkdirSync(path.dirname(example), { recursive: true });
    fs.writeFileSync(example, '// strapi admin example\n');
    fs.mkdirSync(path.join(dir, 'config'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'config', 'database.js'), 'module.exports = {};\n');

    assert.equal(scoreSignature(signals(dir, [], false), strapiSig).matched, true);
    assert.equal(scoreSignature(signals(dir, [], false), strapiDbSig).matched, true);
    assert.equal(scoreSignature(signals(dir, ['express'], true), strapiSig).matched, false);
    assert.equal(scoreSignature(signals(dir, ['express'], true), strapiDbSig).matched, false);
    const db = scoreSignature(signals(dir, ['@strapi/strapi'], true), strapiDbSig);
    assert.equal(db.matched, true);
    assert.equal(db.evidence.includes('file:config/database.js'), true);
    assert.equal(db.evidence.includes('file:src/admin/app.example.js'), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('reference commands install into server/otto.local.server only for a Strapi server app', () => {
  const repo = tempRepo();
  try {
    writeJson(path.join(repo, 'server', 'api', 'package.json'), {
      dependencies: { '@strapi/strapi': '5.16.0', '@strapi/plugin-users-permissions': '5.16.0' },
    });
    fs.mkdirSync(path.join(repo, 'server', 'otto.local.server'), { recursive: true });
    fs.writeFileSync(
      path.join(repo, 'server', 'otto.local.server', 'INDEX.md'),
      '# otto.local.server — server · Topic Index\n\nCurated index of app-type topics for the `server/` role slot.\n',
    );
    writeJson(path.join(repo, 'webApps', 'site', 'package.json'), {
      dependencies: { '@strapi/strapi': '5.16.0' },
    });

    const described = describeStackReferences(repo, { roles: { server: 'server' } });
    assert.equal(described.length, 1);
    assert.deepEqual(described[0].commands, ['/otto-strapi-collection', '/otto-strapi-entry']);
    assert.equal(described[0].dir, 'server/otto.local.server/commands');
    assert.equal(described[0].apps[0].via, 'package');
    assert.ok(described[0].apps[0].packages.includes('@strapi/strapi'));

    const outDir = path.join(repo, '.cursor', 'commands');
    const first = syncStackReferenceCommands(repo, { outDir });
    assert.equal(first.active, true);
    assert.equal(first.written.length, 2);
    for (const name of ['otto-strapi-collection', 'otto-strapi-entry']) {
      const local = fs.readFileSync(path.join(repo, 'server', 'otto.local.server', 'commands', `${name}.md`), 'utf8');
      const cursor = fs.readFileSync(path.join(outDir, `${name}.md`), 'utf8');
      assert.equal(local, cursor);
      assert.match(local, new RegExp(STACK_REFERENCE_MARKER));
    }
    assert.match(fs.readFileSync(path.join(repo, 'server', 'otto.local.server', 'commands', 'otto-strapi-collection.md'), 'utf8'), /name the Strapi platform uses for a table/);
    assert.match(fs.readFileSync(path.join(repo, 'server', 'otto.local.server', 'commands', 'otto-strapi-entry.md'), 'utf8'), /one record in a collection/);
    const index = fs.readFileSync(path.join(repo, 'server', 'otto.local.server', 'INDEX.md'), 'utf8');
    assert.equal(index.split('<!-- otto-stack-reference:strapi -->').length, 2);

    const again = syncStackReferenceCommands(repo, { outDir });
    assert.equal(again.written.length, 2);
    assert.ok(again.written.every((item) => item.unchanged));
    assert.equal(fs.readFileSync(path.join(repo, 'server', 'otto.local.server', 'INDEX.md'), 'utf8').split('<!-- otto-stack-reference:strapi -->').length, 2);
    assert.equal(fs.existsSync(path.join(repo, 'webApps', 'otto.local.webApp', 'commands', 'otto-strapi-collection.md')), false);

    writeJson(path.join(repo, 'server', 'api', 'package.json'), { dependencies: { express: '4.0.0' } });
    const removed = syncStackReferenceCommands(repo, { outDir });
    assert.equal(removed.active, false);
    assert.deepEqual(removed.removed.sort(), ['otto-strapi-collection', 'otto-strapi-entry']);
    assert.equal(fs.existsSync(path.join(repo, 'server', 'otto.local.server', 'commands', 'otto-strapi-collection.md')), false);
    assert.equal(fs.existsSync(path.join(outDir, 'otto-strapi-entry.md')), false);
    assert.equal(fs.readFileSync(path.join(repo, 'server', 'otto.local.server', 'INDEX.md'), 'utf8').includes('otto-stack-reference'), false);
    assert.equal(describeStackReferences(repo, {}).length, 0);
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
  }
});

test('a Strapi package in webApps does not install server reference commands', () => {
  const repo = tempRepo();
  try {
    writeJson(path.join(repo, 'webApps', 'cms', 'package.json'), {
      dependencies: { '@strapi/strapi': '5.16.0' },
    });
    writeJson(path.join(repo, 'server', 'api', 'package.json'), {
      dependencies: { express: '4.0.0' },
    });
    const result = syncStackReferenceCommands(repo, { outDir: path.join(repo, '.cursor', 'commands') });
    assert.equal(result.active, false);
    assert.equal(serverHasStrapiPlatform(repo, {}), null);
    assert.equal(fs.existsSync(path.join(repo, 'server', 'otto.local.server', 'commands', 'otto-strapi-collection.md')), false);
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
  }
});

test('unreadable package.json falls back to a Strapi-only file, a readable non-Strapi package does not', () => {
  const fallback = tempRepo();
  try {
    const example = path.join(fallback, 'server', 'api', 'src', 'admin', 'app.example.js');
    fs.mkdirSync(path.dirname(example), { recursive: true });
    fs.writeFileSync(example, '// example\n');
    fs.writeFileSync(path.join(fallback, 'server', 'api', 'package.json'), '{');
    const hit = serverHasStrapiPlatform(fallback, { roles: { server: 'server' } });
    assert.equal(hit.apps[0].via, 'file');
    const installed = syncStackReferenceCommands(fallback, { outDir: path.join(fallback, '.cursor', 'commands') });
    assert.equal(installed.active, true);
    assert.equal(installed.written.length, 2);
  } finally {
    fs.rmSync(fallback, { recursive: true, force: true });
  }

  const readable = tempRepo();
  try {
    const example = path.join(readable, 'server', 'api', 'src', 'admin', 'app.example.js');
    fs.mkdirSync(path.dirname(example), { recursive: true });
    fs.writeFileSync(example, '// example\n');
    writeJson(path.join(readable, 'server', 'api', 'package.json'), { dependencies: { express: '4.0.0' } });
    assert.equal(serverHasStrapiPlatform(readable, {}), null);
    const installed = syncStackReferenceCommands(readable, { outDir: path.join(readable, '.cursor', 'commands') });
    assert.equal(installed.active, false);
    assert.equal(installed.written.length, 0);
  } finally {
    fs.rmSync(readable, { recursive: true, force: true });
  }
});

test('a Strapi app migrations folder is not recorded as Laravel Eloquent', () => {
  const dir = tempRepo();
  try {
    writeJson(path.join(dir, 'package.json'), { dependencies: { '@strapi/strapi': '5.16.0' } });
    fs.mkdirSync(path.join(dir, 'config'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'database', 'migrations'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'config', 'database.js'), 'module.exports = {};\n');
    const app = detectOneApp(dir, 'server', ROLE_DETECTORS);
    assert.equal(app.techs.includes('strapi'), true);
    assert.equal(app.database.tech, 'strapi-db');
    assert.equal(app.database.techs.includes('laravel-eloquent'), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('syncAppCommands writes the Strapi reference commands for a detected server package', () => {
  const repo = tempRepo();
  try {
    writeJson(path.join(repo, 'server', 'api', 'package.json'), {
      name: 'api',
      dependencies: { '@strapi/provider-upload-aws-s3': '5.19.0' },
    });
    const result = syncAppCommands(repo, { config: { roles: { server: 'server' } }, outDir: path.join(repo, '.cursor', 'commands') });
    assert.equal(result.stackReferences.active, true);
    assert.ok(result.stackReferences.apps[0].packages.includes('@strapi/provider-upload-aws-s3'));
    assert.equal(fs.existsSync(path.join(repo, 'server', 'otto.local.server', 'commands', 'otto-strapi-entry.md')), true);
    assert.equal(fs.existsSync(path.join(repo, '.cursor', 'commands', 'otto-strapi-collection.md')), true);
    const readme = fs.readFileSync(path.join(repo, 'server', 'otto.local.server', 'README.md'), 'utf8');
    assert.match(readme, /\/otto-strapi-collection/);
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
  }
});
