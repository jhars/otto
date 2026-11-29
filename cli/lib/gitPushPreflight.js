/**
 * gitPushPreflight.js — read-only inventory for /otto-git-push.
 *
 * Resolves per-app git repos (same as resolveGitTargets), summarizes branch/upstream/
 * dirty state, and maps deploy environments from Bitbucket Pipelines plus optional
 * project overrides at <project>/.otto/deploy-environments.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { collectAppDirs, resolveGitTargets } from './gitMode.js';

function git(args, cwd) {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
  } catch (e) {
    const err = new Error(e.stderr?.toString() || e.message);
    err.code = e.status;
    throw err;
  }
}

function gitOptional(args, cwd) {
  try {
    return git(args, cwd);
  } catch {
    return null;
  }
}

function readJsonIfExists(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

/** @param {object} config */
function collectAppsInPushOrder(config) {
  const ordered = [];
  const roleOrder = ['server', 'client', 'webApps'];
  if (config?.apps && typeof config.apps === 'object') {
    for (const role of roleOrder) {
      const list = config.apps[role];
      if (!Array.isArray(list)) continue;
      for (const app of list) {
        if (app?.dir) {
          ordered.push({
            name: app.name || path.basename(app.dir),
            role,
            dir: app.dir,
          });
        }
      }
    }
  }
  if (ordered.length === 0) {
    for (const dir of collectAppDirs(config)) {
      ordered.push({ name: path.basename(dir), role: null, dir });
    }
  }
  return ordered;
}

/**
 * Best-effort Bitbucket Pipelines branch → deployment names.
 * @param {string} repoDir
 * @returns {{ source: string, environments: Array<{ name: string, remote: string, branch: string, pipelineBranch: string, manual?: boolean, note?: string }> }}
 */
export function discoverDeployEnvironmentsFromCi(repoDir) {
  const ymlPath = path.join(repoDir, 'bitbucket-pipelines.yml');
  if (!fs.existsSync(ymlPath)) {
    return { source: 'none', environments: [] };
  }
  const text = fs.readFileSync(ymlPath, 'utf8');
  const lines = text.split('\n');
  let inBranches = false;
  let branchesIndent = 0;
  /** @type {Map<string, { deployments: Set<string>, manual: Set<string> }>} */
  const byPipelineBranch = new Map();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trimEnd();
    if (/^\s*branches:\s*$/.test(trimmed) && /pipelines:/.test(lines.slice(0, i).join('\n'))) {
      inBranches = true;
      branchesIndent = line.match(/^(\s*)/)[1].length;
      continue;
    }
    if (!inBranches) continue;
    const indent = line.match(/^(\s*)/)[1].length;
    if (line.trim() && indent <= branchesIndent && !/^\s*branches:/.test(trimmed)) {
      inBranches = false;
      continue;
    }
    const branchMatch = trimmed.match(/^(\S+):\s*$/);
    if (branchMatch && indent === branchesIndent + 2) {
      const pipelineBranch = branchMatch[1];
      if (!byPipelineBranch.has(pipelineBranch)) {
        byPipelineBranch.set(pipelineBranch, { deployments: new Set(), manual: new Set() });
      }
      const window = lines.slice(i, Math.min(i + 80, lines.length)).join('\n');
      for (const dep of window.matchAll(/deployment:\s*(\w+)/g)) {
        byPipelineBranch.get(pipelineBranch).deployments.add(dep[1]);
      }
      if (/trigger:\s*manual/.test(window)) {
        for (const dep of window.matchAll(/deployment:\s*(\w+)/g)) {
          byPipelineBranch.get(pipelineBranch).manual.add(dep[1]);
        }
      }
    }
  }

  const environments = [];
  for (const [pipelineBranch, meta] of byPipelineBranch) {
    if (meta.deployments.size === 0) {
      environments.push({
        name: pipelineBranch,
        remote: 'origin',
        branch: pipelineBranch,
        pipelineBranch,
        note: 'Pipeline runs on this branch (no deployment: label found)',
      });
      continue;
    }
    for (const name of meta.deployments) {
      environments.push({
        name,
        remote: 'origin',
        branch: pipelineBranch,
        pipelineBranch,
        manual: meta.manual.has(name),
        note: meta.manual.has(name) ? 'Manual pipeline trigger' : undefined,
      });
    }
  }
  return { source: 'bitbucket-pipelines.yml', environments };
}

/**
 * @param {string} projectDir
 * @param {string} appDir repo-relative
 */
function loadProjectDeployOverrides(projectDir, appDir) {
  const file = path.join(projectDir, '.otto', 'deploy-environments.json');
  const doc = readJsonIfExists(file);
  if (!doc) return null;
  const apps = doc.apps || doc;
  return apps[appDir] || null;
}

function mergeEnvironments(ci, override) {
  if (override?.environments?.length) {
    return {
      source: override.source || '.otto/deploy-environments.json',
      environments: override.environments.map((e) => ({
        remote: 'origin',
        ...e,
      })),
      note: override.note,
    };
  }
  if (ci.environments.length) return ci;
  if (override?.note) return { source: '.otto/deploy-environments.json', environments: [], note: override.note };
  return ci;
}

function unpushedCommits(repoDir, deployBranch) {
  const remoteRef = gitOptional(['rev-parse', '--verify', `origin/${deployBranch}`], repoDir);
  if (!remoteRef) {
    return { count: null, commits: [], error: `no origin/${deployBranch}` };
  }
  const raw = gitOptional(
    ['log', '--oneline', `origin/${deployBranch}..HEAD`],
    repoDir,
  );
  if (raw === null) return { count: 0, commits: [] };
  const commits = raw ? raw.split('\n').filter(Boolean) : [];
  return { count: commits.length, commits };
}

function inspectRepo(repoDir) {
  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD'], repoDir);
  const porcelain = gitOptional(['status', '--porcelain'], repoDir) || '';
  const dirty = porcelain.length > 0;
  const changedPaths = dirty ? porcelain.split('\n').filter(Boolean) : [];
  const upstream = gitOptional(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'], repoDir);
  let aheadBehind = null;
  if (upstream) {
    const counts = gitOptional(['rev-list', '--left-right', '--count', `${upstream}...HEAD`], repoDir);
    if (counts) {
      const [behind, ahead] = counts.split(/\s+/).map(Number);
      aheadBehind = { upstream, ahead, behind };
    }
  }
  const upstreamUnpushed = upstream
    ? unpushedCommitsViaUpstream(repoDir)
    : { count: null, commits: [] };

  return {
    branch,
    upstream: upstream || null,
    aheadBehind,
    dirty,
    changedPaths,
    upstreamUnpushed,
  };
}

function unpushedCommitsViaUpstream(repoDir) {
  const raw = gitOptional(['log', '--oneline', '@{u}..HEAD'], repoDir);
  const commits = raw ? raw.split('\n').filter(Boolean) : [];
  return { count: commits.length, commits };
}

/**
 * @param {string} projectDir absolute path to otto project (contains otto.config.json)
 * @param {object} [opts]
 * @param {boolean} [opts.json]
 */
export function runGitPushPreflight(projectDir, opts = {}) {
  const configPath = path.join(projectDir, 'otto.config.json');
  if (!fs.existsSync(configPath)) {
    throw new Error(`No otto.config.json at ${projectDir}`);
  }
  const config = readJsonIfExists(configPath);
  const gitMode = config?.git?.mode || 'universal';
  const { mode, targets } = resolveGitTargets(config, projectDir);
  const apps = collectAppsInPushOrder(config);
  const targetSet = new Set(targets.map((t) => path.resolve(t)));

  /** @type {object[]} */
  const reportApps = [];

  for (const app of apps) {
    const absDir = path.resolve(projectDir, app.dir);
    const hasGit = fs.existsSync(path.join(absDir, '.git'));
    const inTargets = targetSet.has(absDir);
    if (!hasGit) {
      reportApps.push({
        ...app,
        absDir,
        isGitRepo: false,
        pushTarget: false,
        message: 'Not a git repository',
      });
      continue;
    }

    const gitState = inspectRepo(absDir);
    const ci = discoverDeployEnvironmentsFromCi(absDir);
    const override = loadProjectDeployOverrides(projectDir, app.dir);
    const deploy = mergeEnvironments(ci, override);

    const environments = deploy.environments.map((env) => {
      const unpushed = unpushedCommits(absDir, env.branch);
      const pushWouldUse =
        gitState.branch === env.branch
          ? `git -C "${absDir}" push ${env.remote} ${env.branch}`
          : `git -C "${absDir}" push ${env.remote} HEAD:${env.branch}`;
      return { ...env, unpushed, pushWouldUse };
    });

    const needsAttention =
      gitState.dirty ||
      gitState.upstreamUnpushed.count > 0 ||
      environments.some((e) => e.unpushed.count > 0);

    reportApps.push({
      ...app,
      absDir,
      isGitRepo: true,
      pushTarget: inTargets,
      git: gitState,
      deploy: {
        source: deploy.source,
        note: deploy.note,
        environments,
      },
      needsAttention,
    });
  }

  const pushableRepos = reportApps.filter((a) => a.isGitRepo && a.pushTarget);
  const attention = reportApps.filter((a) => a.needsAttention);

  const result = {
    projectDir,
    gitMode: mode,
    configuredMode: gitMode,
    pushApplies: mode === 'per-app' || mode === 'linked' || pushableRepos.some((r) => r.isGitRepo),
    nextCommand: '/otto-git-push',
    cliCommand: `otto git-push-preflight ${projectDir}`,
    apps: reportApps,
    summary: {
      appCount: apps.length,
      gitRepoCount: reportApps.filter((a) => a.isGitRepo).length,
      pushTargetCount: pushableRepos.length,
      needsAttentionCount: attention.length,
    },
  };

  if (opts.json) return result;
  return formatTextReport(result);
}

function formatTextReport(result) {
  const lines = [];
  lines.push(`Git push preflight — ${result.projectDir}`);
  lines.push(`git.mode: ${result.configuredMode} (resolve: ${result.gitMode})`);
  lines.push(`Next step in chat: ${result.nextCommand}`);
  lines.push(`Refresh this report: ${result.cliCommand}`);
  lines.push('');

  if (!result.pushApplies) {
    lines.push('Push workflow applies to separately managed app repos only.');
    lines.push('This project uses a single root repo — use /otto-git-commit and /otto-deploy instead.');
    return lines.join('\n');
  }

  lines.push(
    `Apps: ${result.summary.appCount} · git repos: ${result.summary.gitRepoCount} · push targets: ${result.summary.pushTargetCount} · need attention: ${result.summary.needsAttentionCount}`,
  );
  lines.push('');

  for (const app of result.apps) {
    lines.push(`── ${app.name} (${app.dir})`);
    if (!app.isGitRepo) {
      lines.push(`   ${app.message}`);
      lines.push('');
      continue;
    }
    const g = app.git;
    lines.push(`   branch: ${g.branch}${g.upstream ? ` · upstream: ${g.upstream}` : ' · no upstream'}`);
    if (g.aheadBehind) {
      lines.push(`   vs upstream: ahead ${g.aheadBehind.ahead}, behind ${g.aheadBehind.behind}`);
    }
    lines.push(`   working tree: ${g.dirty ? `dirty (${g.changedPaths.length} paths)` : 'clean'}`);
    if (g.dirty && g.changedPaths.length) {
      const show = g.changedPaths.slice(0, 15);
      for (const p of show) lines.push(`     ${p}`);
      if (g.changedPaths.length > 15) {
        lines.push(`     … +${g.changedPaths.length - 15} more`);
      }
    }
    if (g.upstreamUnpushed.count > 0) {
      lines.push(`   unpushed to upstream (${g.upstreamUnpushed.count}):`);
      for (const c of g.upstreamUnpushed.commits.slice(0, 8)) lines.push(`     ${c}`);
    }

    if (app.deploy.environments.length === 0) {
      lines.push(`   deploy environments: none (${app.deploy.source})`);
      if (app.deploy.note) lines.push(`   note: ${app.deploy.note}`);
    } else {
      lines.push(`   deploy environments (${app.deploy.source}):`);
      for (const env of app.deploy.environments) {
        const manual = env.manual ? ', manual pipeline' : '';
        const cnt =
          env.unpushed.count === null
            ? env.unpushed.error
            : `${env.unpushed.count} commit(s) on HEAD not on origin/${env.branch}`;
        lines.push(`     ${env.name} — ${env.remote} ${env.branch}${manual}: ${cnt}`);
        if (env.unpushed.commits?.length) {
          for (const c of env.unpushed.commits.slice(0, 5)) lines.push(`       ${c}`);
        }
      }
    }
    if (app.needsAttention) lines.push('   ⚠ needs attention before/at push');
    lines.push('');
  }

  return lines.join('\n');
}
