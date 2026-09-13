#!/usr/bin/env node
/**
 * otto-hook.js — pattern-aware context injector.
 *
 * Given an otto command (e.g. "/otto-fullstack"), resolve the active pattern from the
 * project's otto.config.json and print the list of docs that should be loaded into
 * context: the command's root docs (from the registry) plus the active pattern's docs.
 *
 * Usage:
 *   node otto-hook.js "/otto-fullstack"            (auto-find otto.config.json from cwd)
 *   node otto-hook.js "/otto-fullstack" <repoRoot>
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OTTO_HOME = process.env.OTTO_HOME || path.resolve(__dirname, '..', '..');

function findConfig(start) {
  let dir = path.resolve(start || process.cwd());
  const root = path.parse(dir).root;
  while (true) {
    const c = path.join(dir, 'otto.config.json');
    if (fs.existsSync(c)) return c;
    if (dir === root) return null;
    dir = path.dirname(dir);
  }
}

function main() {
  const rawCmd = (process.argv[2] || '').replace(/^\//, '').trim();
  const repoRoot = process.argv[3] || process.cwd();
  if (!rawCmd) {
    console.error('usage: otto-hook.js "/otto-<command>" [repoRoot]');
    process.exit(1);
  }

  const registry = JSON.parse(fs.readFileSync(path.join(OTTO_HOME, 'root', 'docs', 'OTTO_COMMAND_REGISTRY.json'), 'utf8'));
  const cmd = registry.commands.find((c) => c.name === rawCmd);
  if (!cmd) {
    console.log(JSON.stringify({ command: rawCmd, found: false, message: 'Unknown otto command.' }, null, 2));
    return;
  }

  const configPath = findConfig(repoRoot);
  let activePattern = null;
  if (configPath) {
    try {
      const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      activePattern = cfg.activePattern || cfg.activeBranch || null;
    } catch {
      /* ignore */
    }
  }

  const rootDocs = [
    ...(cmd.docs?.critical || []).map((d) => ({ priority: 'CRITICAL', path: `root/docs/${d}` })),
    ...(cmd.docs?.high || []).map((d) => ({ priority: 'HIGH', path: `root/docs/${d}` })),
  ];

  const patternDocs = [];
  if (activePattern) {
    const bdir = path.join(OTTO_HOME, 'patterns', activePattern, 'docs');
    if (fs.existsSync(bdir)) {
      patternDocs.push({ priority: 'PATTERN', path: `patterns/${activePattern}/docs/` });
    }
  }

  const out = {
    command: cmd.name,
    found: true,
    activePattern,
    roleAware: !!cmd.roleAware,
    drivesTools: cmd.drivesTools || [],
    docsToLoad: [...rootDocs, ...patternDocs],
    note: cmd.roleAware ? 'Also call otto_describe_stack to resolve the concrete stack + role slots.' : undefined,
  };
  console.log(JSON.stringify(out, null, 2));
}

main();
