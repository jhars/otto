#!/usr/bin/env node

/**
 * GMF CLI - Global command for creating new GMF projects
 *
 * Usage:
 *   gmf create <app-name>          # Interactive project creation
 *   gmf create <app-name> --full   # Skip prompts, create full-stack with Todo sample app
 *   gmf create <app-name> --skip-install  # Skip npm install
 */

import { fileURLToPath } from 'url';
import path from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const args = process.argv.slice(2);
const command = args[0];

if (!command || command === '--help' || command === '-h') {
  console.log(`
  GMF (GraphQL Mobile Framework) CLI

  Usage:
    gmf create <app-name>              Create a new GMF project (interactive)
    gmf create <app-name> --full       Create full-stack project with Todo sample app
    gmf create <app-name> --skip-install   Skip npm install after scaffolding

  Options:
    --full            Skip prompts, scaffold full-stack (server + client + webApp)
    --skip-install    Don't run npm install in generated directories
    -h, --help        Show this help message

  Examples:
    gmf create my-app
    gmf create my-app --full
    gmf create my-app --full --skip-install
  `);
  process.exit(0);
}

if (command === 'create') {
  const appName = args[1];

  if (!appName) {
    console.error('\n  Error: Please provide an app name.\n');
    console.error('  Usage: gmf create <app-name>\n');
    process.exit(1);
  }

  if (/[^a-zA-Z0-9_-]/.test(appName)) {
    console.error('\n  Error: App name can only contain letters, numbers, hyphens, and underscores.\n');
    process.exit(1);
  }

  const flags = new Set(args.slice(2));
  const options = {
    appName,
    fullStack: flags.has('--full'),
    skipInstall: flags.has('--skip-install'),
    gmfRoot: path.resolve(__dirname, '..'),
  };

  const { createProject } = await import(path.join(__dirname, '..', 'cli', 'create.js'));
  await createProject(options);
} else {
  console.error(`\n  Unknown command: ${command}\n`);
  console.error('  Run "gmf --help" for available commands.\n');
  process.exit(1);
}
