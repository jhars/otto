#!/usr/bin/env node
/**
 * ottoline — direct launcher for the OttoLine unified agent console.
 *
 * This is a thin shortcut for `otto ottoline [dir] [-- …flags]`: once the otto
 * bins are on your PATH (via `npm link` in this repo, or
 * tools/install-otto-cli.sh), you can type `ottoline` from any otto project
 * instead of `otto ottoline`. All arguments pass straight through.
 *
 *   ottoline            # launch OttoLine against the current project
 *   ottoline /path/repo # launch against a specific project
 *   ottoline --version  # pass flags through to ottoline
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runOttoline } from './commands/ottoline.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OTTO_HOME = path.resolve(__dirname, '..');

runOttoline(process.argv.slice(2), { ottoHome: OTTO_HOME })
  .then((code) => process.exit(code || 0))
  .catch((err) => {
    console.error(`\n  ottoline: ${err.stack || err.message}\n`);
    process.exit(1);
  });
