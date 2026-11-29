import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Resolve the workspace root by walking up from the GMF extension directory.
 * Looks for markers like .git, package.json, or .cursor/ to identify the project root.
 */
export function resolveWorkspaceRoot() {
  if (process.env.GMF_WORKSPACE_ROOT) {
    return path.resolve(process.env.GMF_WORKSPACE_ROOT);
  }
  
  let candidate = path.resolve(__dirname, '../..');
  const maxLevels = 5;
  for (let i = 0; i < maxLevels; i++) {
    const parent = path.dirname(candidate);
    if (
      fs.existsSync(path.join(parent, '.git')) ||
      fs.existsSync(path.join(parent, '.cursor')) ||
      fs.existsSync(path.join(parent, 'package.json'))
    ) {
      candidate = parent;
    } else {
      break;
    }
  }
  return candidate;
}

const workspaceRoot = resolveWorkspaceRoot();

dotenv.config({ path: path.join(workspaceRoot, '.env') });

/**
 * Load and validate the configuration file
 * @returns {Object} Configuration object
 */
export function loadConfig() {
  const configPath = path.join(__dirname, '../../gql-mcp-fullstack-code-designer.config.json');
  
  if (!fs.existsSync(configPath)) {
    throw new Error(`Configuration file not found at ${configPath}. Copy the template: cp gql-mcp-fullstack-code-designer.config.template.json gql-mcp-fullstack-code-designer.config.json`);
  }

  const configContent = fs.readFileSync(configPath, 'utf-8');
  const config = JSON.parse(configContent);

  // Replace environment variables in the config
  const processedConfig = replaceEnvVars(config);

  // Inject resolved workspace root
  processedConfig._workspaceRoot = workspaceRoot;

  // Derive server process name from server root if not explicitly set
  if (processedConfig.server && !processedConfig.server.processName) {
    processedConfig.server.processName = path.basename(processedConfig.server.root);
  }

  // Validate configuration
  validateConfig(processedConfig);

  return processedConfig;
}

/**
 * Get the resolved workspace root directory
 * @returns {string} Absolute path to workspace root
 */
export function getWorkspaceRoot() {
  return workspaceRoot;
}

/**
 * Replace ${ENV_VAR} placeholders with actual environment variables
 * @param {Object} obj - Object to process
 * @returns {Object} Processed object
 */
function replaceEnvVars(obj) {
  if (typeof obj === 'string') {
    const match = obj.match(/\$\{(.+?)\}/);
    if (match) {
      const envVar = match[1];
      return process.env[envVar] || '';
    }
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map(replaceEnvVars);
  }

  if (typeof obj === 'object' && obj !== null) {
    const result = {};
    for (const [key, value] of Object.entries(obj)) {
      result[key] = replaceEnvVars(value);
    }
    return result;
  }

  return obj;
}

/**
 * Validate the configuration structure
 * @param {Object} config - Configuration object
 */
function validateConfig(config) {
  const required = ['projectName', 'server', 'client'];
  
  for (const field of required) {
    if (!config[field]) {
      throw new Error(`Missing required configuration field: ${field}`);
    }
  }

  // Validate server paths
  if (!config.server.root || !config.server.graphqlModules) {
    throw new Error('Server configuration incomplete');
  }

  // Validate client paths
  if (!config.client.root || !config.client.apiFolder) {
    throw new Error('Client configuration incomplete');
  }
}

/**
 * Get absolute path for server directory
 * @param {Object} config - Configuration object
 * @param {string} relativePath - Relative path from server root
 * @returns {string} Absolute path
 */
export function getServerPath(config, relativePath = '') {
  const root = config._workspaceRoot || workspaceRoot;
  const baseDir = path.resolve(root, config.server.root);
  return path.join(baseDir, relativePath);
}

/**
 * Get absolute path for client directory
 * @param {Object} config - Configuration object
 * @param {string} relativePath - Relative path from client root
 * @returns {string} Absolute path
 */
export function getClientPath(config, relativePath = '') {
  const root = config._workspaceRoot || workspaceRoot;
  const baseDir = path.resolve(root, config.client.root);
  return path.join(baseDir, relativePath);
}

/**
 * Ensure directory exists, create if not
 * @param {string} dirPath - Directory path
 */
export function ensureDirectoryExists(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}
