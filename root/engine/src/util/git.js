import { execFileSync } from 'child_process';

/** Run a git command in cwd; return trimmed stdout or throw. */
function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
}

export function gitStatus(repoRoot) {
  try {
    const branch = git(['rev-parse', '--abbrev-ref', 'HEAD'], repoRoot);
    const porcelain = git(['status', '--porcelain'], repoRoot);
    const clean = porcelain.length === 0;
    return { isRepo: true, branch, clean, changes: porcelain ? porcelain.split('\n').length : 0 };
  } catch (e) {
    return { isRepo: false, branch: null, clean: null, error: e.message };
  }
}

/** Sanitize a branch name: alphanumerics, hyphen, underscore; max 50 chars. */
export function sanitizeBranchName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50);
}

export function createBranch(repoRoot, name) {
  const clean = sanitizeBranchName(name);
  if (!clean) throw new Error('Invalid branch name.');
  const status = gitStatus(repoRoot);
  if (!status.isRepo) throw new Error(`${repoRoot} is not a git repository.`);
  if (!status.clean) throw new Error('Working directory is not clean. Commit or stash first.');
  git(['checkout', '-b', clean], repoRoot);
  return { created: clean, from: status.branch };
}
