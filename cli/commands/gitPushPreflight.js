import path from 'node:path';
import { runGitPushPreflight } from '../lib/gitPushPreflight.js';

/**
 * @param {string[]} argv
 * @param {{ ottoHome?: string }} _ctx
 */
export function runGitPushPreflightCommand(argv) {
  let projectDir = process.cwd();
  let json = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') json = true;
    else if (a === '--help' || a === '-h') {
      console.log(`
  otto git-push-preflight [project-dir] [--json]

  Read-only report for /otto-git-push: which app repos exist, branch/upstream,
  dirty paths, and deploy branch mappings (Bitbucket Pipelines + optional
  .otto/deploy-environments.json).
`);
      return 0;
    } else if (!a.startsWith('-')) {
      projectDir = path.resolve(a);
    }
  }

  try {
    const out = runGitPushPreflight(projectDir, { json });
    console.log(typeof out === 'string' ? out : JSON.stringify(out, null, 2));
    return 0;
  } catch (e) {
    console.error(`git-push-preflight: ${e.message}`);
    return 1;
  }
}
