#!/usr/bin/env node
/**
 * resolve-commands.js
 * -------------------
 * Merges the agnostic root command set with the active pattern's overrides + docs to
 * produce the final `otto-*.md` command files. Command names never encode the stack
 * (no -gmf); the active pattern is resolved from otto.config.json / --pattern.
 *
 * Resolution order for each command body:
 *   1. patterns/<pattern>/commands/<name>.md   (full pattern override, if present)
 *   2. root/commands/<name>.md                (hand-authored root override, if present)
 *   3. generated from the standard template    (from the registry entry)
 *
 * Then tokens are substituted with resolved pattern/stack/doc/tool context.
 *
 * Project-local commands (authored via /otto-local-tool) live in
 * <repo>/.otto/commands/*.md and are overlaid into --out AFTER the universal set.
 * They are never written to the otto root. A local name that collides with the
 * registry is skipped (local commands cannot shadow universal ones).
 *
 * Application pointer commands are generated last from the project's apps
 * (server/ client/ webApps/ folder names → `/<folder>`). They are not in the
 * registry and are refreshed whenever an app is added or commands are resolved.
 *
 * Usage:
 *   node tools/resolve-commands.js --pattern otto-gmf --out /tmp/out
 *   node tools/resolve-commands.js --config /path/to/otto.config.json --out <repo>/.cursor/commands
 *   node tools/resolve-commands.js --config /path/to/otto.config.json --print   (list only, no writes)
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { syncAppCommands } from '../root/engine/src/config/appCommands.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OTTO_HOME = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const args = { print: false };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--print') args.print = true;
    else if (a === '--pattern') args.pattern = argv[++i];
    else if (a === '--out') args.out = argv[++i];
    else if (a === '--config') args.config = argv[++i];
  }
  return args;
}

function readJSON(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function resolvePattern(args) {
  if (args.pattern) return args.pattern;
  if (args.config && fs.existsSync(args.config)) {
    try {
      const cfg = readJSON(args.config);
      if (cfg.activePattern || cfg.activeBranch) return cfg.activePattern || cfg.activeBranch;
      // No curated pattern, but detection has signal -> synthesized (virtual) pattern.
      if (hasDetectedTech(cfg)) return 'synthesized';
    } catch {
      /* ignore */
    }
  }
  return null;
}

/** True when otto.config.json carries at least one detected tech in a role slot. */
function hasDetectedTech(cfg) {
  const roles = cfg?.detected?.roles || {};
  return Object.values(roles).some((r) => r && (r.tech || (r.techs && r.techs.length)));
}

/**
 * Build a synthetic pattern.config-like object from a project's detected roles so
 * synthesized installs get a meaningful stack summary without a curated preset.
 */
function syntheticPatternConfig(args) {
  if (!args.config || !fs.existsSync(args.config)) return null;
  let cfg;
  try {
    cfg = readJSON(args.config);
  } catch {
    return null;
  }
  const stack = {};
  for (const [role, info] of Object.entries(cfg?.detected?.roles || {})) {
    const apps = Array.isArray(info?.apps) ? info.apps : [];
    if (apps.length > 1) {
      const parts = apps
        .map((a) => a.tech || (a.techs && a.techs[0]) || null)
        .filter(Boolean);
      if (parts.length) stack[role] = parts.join('+');
      continue;
    }
    const tech = info?.tech || (info?.techs && info.techs[0]) || null;
    if (tech) stack[role] = tech;
  }
  return { id: 'synthesized', displayName: 'Synthesized (virtual adapter)', stack, _synthesized: true };
}

function stackSummary(patternConfig) {
  if (!patternConfig) return 'unresolved (no active pattern)';
  const stack = patternConfig.stack || {};
  const parts = Object.entries(stack)
    .filter(([, v]) => v)
    .map(([role, tech]) => `${role}=${tech}`);
  const label = patternConfig.displayName || patternConfig.id;
  if (!parts.length) return `${label}`;
  return `${label} [${parts.join(', ')}]`;
}

function docsBlock(cmd, patternConfig) {
  const crit = (cmd.docs?.critical || []).map((d) => `- CRITICAL: root/docs/${d}`);
  const high = (cmd.docs?.high || []).map((d) => `- HIGH: root/docs/${d}`);
  const patternDocs = [];
  if (patternConfig?._synthesized) {
    patternDocs.push('- SYNTHESIZED: root/knowledge/ practices for the detected tech (via the virtual adapter)');
  } else if (patternConfig?.id) {
    patternDocs.push(`- PATTERN: patterns/${patternConfig.id}/docs/ (stack-specific knowledge for ${patternConfig.id})`);
  }
  const all = [...crit, ...high, ...patternDocs];
  return all.length ? all.join('\n') : '- (no specific docs; general context applies)';
}

function toolsBlock(cmd) {
  const tools = cmd.drivesTools || [];
  if (!tools.length) return '- (no direct MCP tools; this is a context/workflow command)';
  return tools.map((t) => `- \`${t}\``).join('\n');
}

function generateBody(cmd, patternConfig) {
  const roleNote = cmd.roleAware
    ? '\n> Role-aware: run `otto_describe_stack` and load `OTTO_FOLDER_TAXONOMY.md` so code lands in the correct role slot for the active stack.\n'
    : '';
  return `---
description: ${cmd.description}
---

# ${cmd.name}

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)
${roleNote}
${cmd.description}

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## How to run
1. Confirm the active stack with \`otto_describe_stack\` (the MCP engine loads the {{PATTERN}} adapter).
2. Follow the agnostic workflow in \`root/docs/OTTO_WORKFLOWS.md\`; the adapter emits stack-specific code.
3. The engine returns a **dry-run file plan** by default — present it and get approval before writing.

## Constraints
Always apply \`root/docs/OTTO_CONSTRAINTS.md\` (never auto-commit, never auto-migrate, never edit generated files, respect role isolation, split shell previews into one copy-pasteable command per block). Honor any "not yet mapped" roles reported by the active adapter.
`;
}

function substitute(body, ctx) {
  return body
    .replaceAll('{{COMMAND}}', ctx.command)
    .replaceAll('{{PATTERN}}', ctx.pattern || 'unresolved')
    .replaceAll('{{STACK_SUMMARY}}', ctx.stackSummary)
    .replaceAll('{{DOCS_LIST}}', ctx.docsList)
    .replaceAll('{{TOOLS_LIST}}', ctx.toolsList)
    .replaceAll('{{DESCRIPTION}}', ctx.description);
}

function pickBody(cmd, pattern) {
  const patternOverride = pattern ? path.join(OTTO_HOME, 'patterns', pattern, 'commands', `${cmd.name}.md`) : null;
  const rootOverride = path.join(OTTO_HOME, 'root', 'commands', `${cmd.name}.md`);
  if (patternOverride && fs.existsSync(patternOverride)) return { source: 'pattern-override', body: fs.readFileSync(patternOverride, 'utf8') };
  if (fs.existsSync(rootOverride)) return { source: 'root-override', body: fs.readFileSync(rootOverride, 'utf8') };
  return { source: 'generated', body: null };
}

/** Repo that owns --config (otto.config.json) or --out (<repo>/.cursor/commands). */
function inferRepoRoot(args) {
  if (args.config) return path.dirname(path.resolve(args.config));
  if (args.out) {
    const out = path.resolve(args.out);
    if (path.basename(out) === 'commands' && path.basename(path.dirname(out)) === '.cursor') {
      return path.dirname(path.dirname(out));
    }
  }
  return null;
}

function frontmatterDescription(body) {
  const m = String(body).match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return '';
  const dm = m[1].match(/^description:\s*(.*)$/m);
  return dm ? dm[1].trim() : '';
}

/**
 * Project-local commands for THIS repo only. Source of truth:
 *   <repo>/.otto/commands/otto-*.md
 * Never read from / write to the otto root. Skip names that collide with the
 * universal registry so local commands cannot shadow or sync upstream.
 */
function loadLocalCommands(repoRoot, registryNames) {
  const dir = path.join(repoRoot, '.otto', 'commands');
  if (!fs.existsSync(dir)) return [];
  const loaded = [];
  for (const file of fs.readdirSync(dir).sort()) {
    if (!file.endsWith('.md')) continue;
    const name = file.replace(/\.md$/, '');
    if (!name.startsWith('otto-')) {
      console.error(`[resolve] skip local command "${file}": local otto commands must be named otto-*.md`);
      continue;
    }
    if (registryNames.has(name)) {
      console.error(`[resolve] skip local command "${name}": collides with root registry (local commands cannot override or sync to otto root)`);
      continue;
    }
    const body = fs.readFileSync(path.join(dir, file), 'utf8');
    loaded.push({
      name,
      description: frontmatterDescription(body) || `(project-local command)`,
      body,
    });
  }
  return loaded;
}

function main() {
  const args = parseArgs(process.argv);
  const registry = readJSON(path.join(OTTO_HOME, 'root', 'docs', 'OTTO_COMMAND_REGISTRY.json'));
  const pattern = resolvePattern(args);

  let patternConfig = null;
  const synthesized = pattern === 'synthesized';
  if (synthesized) {
    patternConfig = syntheticPatternConfig(args);
    console.error('[resolve] no curated pattern; using synthesized (virtual) adapter derived from detected tech.');
  } else if (pattern) {
    const bcPath = path.join(OTTO_HOME, 'patterns', pattern, 'pattern.config.json');
    if (fs.existsSync(bcPath)) patternConfig = readJSON(bcPath);
    else console.error(`[resolve] warning: pattern "${pattern}" has no pattern.config.json`);
  } else {
    console.error('[resolve] warning: no active pattern resolved; stack tokens will be "unresolved".');
  }

  const summary = stackSummary(patternConfig);
  const outDir = args.out ? path.resolve(args.out) : null;
  if (outDir && !args.print) fs.mkdirSync(outDir, { recursive: true });

  // Include pattern-exclusive commands (files in the pattern's commands/ dir that are
  // not in the root registry). These are stack-specific commands a pattern adds.
  const commands = [...registry.commands];
  if (pattern) {
    const patternCmdDir = path.join(OTTO_HOME, 'patterns', pattern, 'commands');
    if (fs.existsSync(patternCmdDir)) {
      const known = new Set(commands.map((c) => c.name));
      for (const file of fs.readdirSync(patternCmdDir)) {
        if (!file.endsWith('.md')) continue;
        const name = file.replace(/\.md$/, '');
        if (!known.has(name)) {
          commands.push({ name, category: 'pattern', description: `(${pattern} pattern command)`, docs: {}, patternExclusive: true });
        }
      }
    }
  }

  const results = [];
  for (const cmd of commands) {
    const picked = pickBody(cmd, pattern);
    const rawBody = picked.body != null ? picked.body : generateBody(cmd, patternConfig);
    const ctx = {
      command: cmd.name,
      pattern,
      stackSummary: summary,
      docsList: docsBlock(cmd, patternConfig),
      toolsList: toolsBlock(cmd),
      description: cmd.description,
    };
    const finalBody = substitute(rawBody, ctx);
    results.push({ name: cmd.name, source: picked.source });
    if (outDir && !args.print) {
      fs.writeFileSync(path.join(outDir, `${cmd.name}.md`), finalBody);
    }
  }

  const repoRoot = inferRepoRoot(args);
  const registryNames = new Set(commands.map((c) => c.name));
  const localCommands = repoRoot ? loadLocalCommands(repoRoot, registryNames) : [];
  for (const local of localCommands) {
    const ctx = {
      command: local.name,
      pattern,
      stackSummary: summary,
      docsList: '- (project-local command; load this repo\'s `.otto/knowledge/` and otto.config.json)',
      toolsList: '- (no direct MCP tools unless the command body names them)',
      description: local.description,
    };
    const finalBody = substitute(local.body, ctx);
    results.push({ name: local.name, source: 'local-overlay', local: true });
    if (outDir && !args.print) {
      fs.writeFileSync(path.join(outDir, `${local.name}.md`), finalBody);
    }
  }

  const reserved = new Set(results.map((r) => r.name));
  let appCommands = { written: [], skipped: [], removed: [] };
  if (repoRoot) {
    const cfg = args.config && fs.existsSync(args.config) ? readJSON(args.config) : null;
    appCommands = syncAppCommands(repoRoot, {
      config: cfg || undefined,
      outDir: outDir || path.join(repoRoot, '.cursor', 'commands'),
      reservedNames: reserved,
      dryRun: args.print || !outDir,
    });
    for (const w of appCommands.written) {
      results.push({ name: w.name, source: 'app-command', app: true });
    }
    for (const s of appCommands.skipped) {
      console.error(`[resolve] skip app command "${s.name}": ${s.reason || 'unavailable'}`);
    }
  }

  console.error(`[resolve] pattern=${pattern || 'none'} commands=${results.length} local=${localCommands.length} apps=${appCommands.written.length} out=${outDir || '(print only)'}`);
  for (const r of results) console.error(`  ${r.name}  <- ${r.source}`);
  if (args.print) {
    console.log(JSON.stringify({ pattern, stack: summary, count: results.length, commands: results }, null, 2));
  }
}

main();
