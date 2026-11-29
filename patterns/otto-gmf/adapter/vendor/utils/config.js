import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

/**
 * Walk upward from startDir for otto.config.json.
 * Role paths come from that file, not from a toolkit config inside the app.
 */
export function findOttoProject(startDir) {
  let dir = path.resolve(startDir || process.env.PROJECT_ROOT || process.cwd());
  const root = path.parse(dir).root;
  while (true) {
    const configPath = path.join(dir, 'otto.config.json');
    if (fs.existsSync(configPath)) {
      return { dir, config: JSON.parse(fs.readFileSync(configPath, 'utf8')) };
    }
    if (dir === root) return null;
    dir = path.dirname(dir);
  }
}

export function resolveWorkspaceRoot() {
  if (process.env.PROJECT_ROOT) return path.resolve(process.env.PROJECT_ROOT);
  const found = findOttoProject(process.cwd());
  return found ? found.dir : process.cwd();
}

const workspaceRoot = resolveWorkspaceRoot();

dotenv.config({ path: path.join(workspaceRoot, '.env') });

/**
 * Load role paths from otto.config.json into the shape generators expect.
 * @returns {Object} Configuration object
 */
export function loadConfig(startDir) {
  const found = findOttoProject(startDir || workspaceRoot);
  if (!found) {
    throw new Error('otto.config.json not found. Set PROJECT_ROOT to the Otto app repo.');
  }

  const roles = found.config.roles || {};
  const layout = found.config.raw?.gmf || {};
  const serverRoot = roles.server || 'server';
  const clientRoot = roles.client || 'client';
  const processedConfig = {
    projectName: found.config.projectName || path.basename(found.dir),
    server: {
      root: serverRoot,
      graphqlModules: layout.server?.graphqlModules || 'src/graphql',
      processName: path.basename(serverRoot),
    },
    client: {
      root: clientRoot,
      apiFolder: layout.client?.apiFolder || 'src/API',
    },
    webApps: {
      root: roles.webApps || 'webApps',
    },
    _workspaceRoot: found.dir,
  };

  validateConfig(processedConfig);
  return processedConfig;
}

export function getWorkspaceRoot() {
  return workspaceRoot;
}

function validateConfig(config) {
  if (!config.projectName || !config.server?.root || !config.client?.root) {
    throw new Error('otto.config.json is missing projectName or roles.server / roles.client');
  }
  if (!config.server.graphqlModules) {
    throw new Error('Server configuration incomplete');
  }
  if (!config.client.apiFolder) {
    throw new Error('Client configuration incomplete');
  }
}

export function getServerPath(config, relativePath = '') {
  const root = config._workspaceRoot || workspaceRoot;
  return path.join(path.resolve(root, config.server.root), relativePath);
}

export function getClientPath(config, relativePath = '') {
  const root = config._workspaceRoot || workspaceRoot;
  return path.join(path.resolve(root, config.client.root), relativePath);
}

export function ensureDirectoryExists(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}
