#!/usr/bin/env node
/**
 * Resolve an Otto app's role directories from otto.config.json.
 * Start at PROJECT_ROOT or the current working directory and walk upward.
 *
 *   node resolve-roles.mjs --shell
 *   node resolve-roles.mjs
 */
import fs from 'fs';
import path from 'path';

function findProject(start) {
  let dir = path.resolve(start);
  const root = path.parse(dir).root;
  while (true) {
    const configPath = path.join(dir, 'otto.config.json');
    if (fs.existsSync(configPath)) {
      const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      return { dir, config };
    }
    if (dir === root) return null;
    dir = path.dirname(dir);
  }
}

const start = process.env.PROJECT_ROOT || process.cwd();
const found = findProject(start);
if (!found) {
  console.error('otto.config.json not found from ' + start);
  process.exit(1);
}

const roles = found.config.roles || {};
const server = roles.server || 'server';
const client = roles.client || 'client';
const webApps = roles.webApps || 'webApps';
const serverName = path.basename(server) || 'server';

const payload = {
  repoRoot: found.dir,
  projectName: found.config.projectName || path.basename(found.dir),
  server,
  client,
  webApps,
  serverName,
};

if (process.argv.includes('--shell')) {
  const q = (value) => `'${String(value).replace(/'/g, `'\\''`)}'`;
  process.stdout.write(
    [
      `PROJECT_ROOT=${q(payload.repoRoot)}`,
      `SERVER_ROOT=${q(payload.server)}`,
      `CLIENT_ROOT=${q(payload.client)}`,
      `WEBAPPS_ROOT=${q(payload.webApps)}`,
      `SERVER_NAME=${q(payload.serverName)}`,
      '',
    ].join('\n'),
  );
} else {
  process.stdout.write(JSON.stringify(payload, null, 2) + '\n');
}
