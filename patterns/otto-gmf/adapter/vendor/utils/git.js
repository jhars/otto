import { execSync } from 'child_process';
import path from 'path';

/**
 * Git utilities for branch management
 */

/**
 * Execute git command in a directory
 * @param {string} dir - Directory path
 * @param {string} command - Git command
 * @returns {string} Command output
 */
function execGit(dir, command) {
  try {
    return execSync(command, {
      cwd: dir,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe']
    }).trim();
  } catch (error) {
    throw new Error(`Git command failed: ${error.message}`);
  }
}

/**
 * Check if directory is a git repository
 * @param {string} dir - Directory path
 * @returns {boolean} True if git repo
 */
export function isGitRepo(dir) {
  try {
    execGit(dir, 'git rev-parse --git-dir');
    return true;
  } catch {
    return false;
  }
}

/**
 * Get current branch name
 * @param {string} dir - Directory path
 * @returns {string} Branch name
 */
export function getCurrentBranch(dir) {
  return execGit(dir, 'git rev-parse --abbrev-ref HEAD');
}

/**
 * Check if working directory is clean
 * @param {string} dir - Directory path
 * @returns {boolean} True if clean
 */
export function isWorkingDirectoryClean(dir) {
  try {
    const status = execGit(dir, 'git status --porcelain');
    return status.length === 0;
  } catch {
    return false;
  }
}

/**
 * Check if branch exists
 * @param {string} dir - Directory path
 * @param {string} branchName - Branch name to check
 * @returns {boolean} True if branch exists
 */
export function branchExists(dir, branchName) {
  try {
    execGit(dir, `git rev-parse --verify ${branchName}`);
    return true;
  } catch {
    return false;
  }
}

/**
 * Create a new branch
 * @param {string} dir - Directory path
 * @param {string} branchName - New branch name
 * @returns {boolean} Success
 */
export function createBranch(dir, branchName) {
  try {
    execGit(dir, `git checkout -b ${branchName}`);
    return true;
  } catch (error) {
    throw new Error(`Failed to create branch: ${error.message}`);
  }
}

/**
 * Check git status for both client and server
 * @param {Object} config - Config object with server and client paths
 * @returns {Object} Status of both repos
 */
export function checkRepoStatus(config) {
  const serverRoot = path.resolve(process.cwd(), config.server.root);
  const clientRoot = path.resolve(process.cwd(), config.client.root);

  const status = {
    server: {
      isRepo: false,
      currentBranch: null,
      isClean: false,
      isMain: false,
      path: serverRoot,
    },
    client: {
      isRepo: false,
      currentBranch: null,
      isClean: false,
      isMain: false,
      path: clientRoot,
    },
    canCreateBranches: false,
  };

  // Check server
  if (isGitRepo(serverRoot)) {
    status.server.isRepo = true;
    status.server.currentBranch = getCurrentBranch(serverRoot);
    status.server.isClean = isWorkingDirectoryClean(serverRoot);
    status.server.isMain = status.server.currentBranch === 'main' || status.server.currentBranch === 'master';
  }

  // Check client
  if (isGitRepo(clientRoot)) {
    status.client.isRepo = true;
    status.client.currentBranch = getCurrentBranch(clientRoot);
    status.client.isClean = isWorkingDirectoryClean(clientRoot);
    status.client.isMain = status.client.currentBranch === 'main' || status.client.currentBranch === 'master';
  }

  // Can create branches if both are on main and clean
  status.canCreateBranches = 
    status.server.isRepo && 
    status.client.isRepo && 
    status.server.isMain && 
    status.client.isMain && 
    status.server.isClean && 
    status.client.isClean;

  return status;
}

/**
 * Create branches in both repos
 * @param {Object} config - Config object
 * @param {string} baseName - Base branch name (will add -server and -client suffixes)
 * @returns {Object} Result with created branch names
 */
export function createFeatureBranches(config, baseName) {
  const serverRoot = path.resolve(process.cwd(), config.server.root);
  const clientRoot = path.resolve(process.cwd(), config.client.root);

  // Validate base name (alphanumeric, hyphens, underscores only)
  const sanitized = baseName.replace(/[^a-zA-Z0-9-_]/g, '-').toLowerCase();
  
  // Limit to reasonable length
  const maxLength = 50;
  const truncated = sanitized.substring(0, maxLength);

  const serverBranchName = `${truncated}-server`;
  const clientBranchName = `${truncated}-client`;

  const result = {
    success: false,
    server: {
      branchName: serverBranchName,
      created: false,
      error: null,
    },
    client: {
      branchName: clientBranchName,
      created: false,
      error: null,
    },
  };

  // Check if branches already exist
  if (branchExists(serverRoot, serverBranchName)) {
    result.server.error = 'Branch already exists';
  }
  if (branchExists(clientRoot, clientBranchName)) {
    result.client.error = 'Branch already exists';
  }

  if (result.server.error || result.client.error) {
    return result;
  }

  // Create server branch
  try {
    createBranch(serverRoot, serverBranchName);
    result.server.created = true;
  } catch (error) {
    result.server.error = error.message;
    return result; // Don't continue if server fails
  }

  // Create client branch
  try {
    createBranch(clientRoot, clientBranchName);
    result.client.created = true;
  } catch (error) {
    result.client.error = error.message;
    // Rollback server branch if client fails
    try {
      execGit(serverRoot, `git checkout ${getCurrentBranch(serverRoot)}`);
      execGit(serverRoot, `git branch -D ${serverBranchName}`);
      result.server.created = false;
    } catch (rollbackError) {
      result.server.error = `Created but failed to rollback: ${rollbackError.message}`;
    }
    return result;
  }

  result.success = true;
  return result;
}

