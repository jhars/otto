#!/usr/bin/env node
/**
 * Standalone entry (same as `otto git-push-preflight`).
 *
 *   node tools/git-push-preflight.js --config /path/to/otto.config.json
 *   node tools/git-push-preflight.js /path/to/project [--json]
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runGitPushPreflightCommand } from '../cli/commands/gitPushPreflight.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const args = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--config') {
    const cfg = argv[++i];
    args.push(path.dirname(path.resolve(cfg)));
  } else {
    args.push(argv[i]);
  }
}

const code = runGitPushPreflightCommand(args);
process.exit(code ?? 0);
