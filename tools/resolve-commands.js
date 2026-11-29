#!/usr/bin/env node
/**
 * resolve-commands.js
 * -------------------
 * Merges the agnostic root command set with the active pattern's overrides + docs to
 * produce the final `otto-*.md` command files. Agnostic command names do not encode
 * the stack (no -gmf); the active pattern is resolved from otto.config.json / --pattern.
 * A registry command with `requiresTech` is the exception: it names that platform
 * and is installed only when detection finds it (Strapi → server/otto.local.server/).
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
 * When the target repo is the Otto toolkit repository itself, the install is
 * the toolkit command set only. That repo is the framework install, not an
 * Otto application project. The set is registry commands with `toolkit: true`,
 * then otto.admin/commands/*.md (which may replace a same-named body). The
 * resolver does not install the rest of the registry, pattern-exclusive
 * commands, project-local `.otto/commands/`, application pointer commands, or
 * user-type commands. It deletes previously installed `.cursor/commands/`
 * files in that window that fall outside the set. Admin commands are never
 * written into an external project.
 *
 * Application pointer commands are generated last from the project's apps
 * (server/ client/ webApps/ folder names → `/<folder>`). They are not in the
 * registry and are refreshed whenever an app is added or commands are resolved.
 * User-type commands are generated in the same pass from
 * otto.local/information/user-types/<CallName>.md (`/otto-usertype-<CallName> (<Kind>)`). They are not in
 * the registry. The profile file is the source of truth. Neither is installed
 * into the toolkit repository.
 *
 * Stack reference commands (`requiresTech` in the registry, source in
 * root/commands/) are also installed in that pass, and only when the tech is
 * detected. Strapi's `/otto-strapi-collection` and `/otto-strapi-entry` are
 * written to server/otto.local.server/commands/ and to .cursor/commands/.
 * They are not part of the universal install and not installed into the
 * toolkit repository.
 *
 * When --out is <repo>/.cursor/commands, the same run installs Cline slash
 * commands that link to those files:
 *   <repo>/.clinerules/workflows/<name>.md  (VS Code Cline reads this)
 *   <repo>/.cline/workflows/<name>.md
 *   <repo>/.cline/skills/<name>/SKILL.md    (lowercase hyphen names only)
 * Templates live in root/agents/cline/.
 * The same run also installs Continue.dev prompts at
 * <repo>/.continue/prompts/<name>.md (template: root/agents/continue/).
 * The front-matter name is the slash command (/otto).
 * The same run also installs Claude Code skills at
 * <repo>/.claude/skills/<name>/SKILL.md (template: root/agents/claude/).
 * The directory name is the slash command (/otto). disable-model-invocation
 * is set so the user invokes it. tools/claude-agent.js is the pointer script.
 * The same run also installs GitHub Copilot prompts at
 * <repo>/.copilot/prompts/<name>.prompt.md plus the repo-wide pointer
 * <repo>/.copilot/instructions/otto.instructions.md (templates:
 * root/agents/copilot/), and registers those folders in
 * <repo>/.vscode/settings.json so Copilot discovers them (.github/ is left for
 * the GitHub service). The same run copies Otto helper scripts
 * (root/helpers/*) into <repo>/.otto/helpers/ so every harness can call them
 * by a stable repo-relative path.
 * Project-local commands are included in that repo only and are never copied
 * back to the otto root.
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
import { installAgentGitGuard } from './install-agent-git-guard.js';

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

/** Write an installed command. Unlink a symlink first so a `.cursor/commands` link
 * into `otto.admin/commands/` is not overwritten (that would destroy the source). */
function writeCommandFile(outDir, name, body) {
  const dest = path.join(outDir, `${name}.md`);
  try {
    if (fs.lstatSync(dest).isSymbolicLink()) fs.unlinkSync(dest);
  } catch {
    /* destination does not exist yet */
  }
  fs.writeFileSync(dest, body);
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

/** The framework install that contains this resolver. Not an application project. */
function isToolkitRepo(repoRoot) {
  return Boolean(repoRoot) && path.resolve(repoRoot) === OTTO_HOME;
}

/**
 * Application projects receive the full registry. The toolkit repository
 * receives only commands marked `toolkit: true` (framework authoring,
 * orientation, and git). Pattern-exclusive files are added by the caller,
 * and only for application projects.
 */
function selectCommandsForInstall(commands, { toolkit = false } = {}) {
  const list = Array.isArray(commands) ? commands : [];
  if (!toolkit) return list.slice();
  return list.filter((cmd) => cmd && cmd.toolkit === true);
}

function frontmatterDescription(body) {
  const m = String(body).match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return '';
  const dm = m[1].match(/^description:\s*(.*)$/m);
  return dm ? dm[1].trim() : '';
}

const CLINE_DESC_MAX = 1024;
const CLINE_WORKFLOW_MARKER = 'otto-managed: cline-workflow';
const CLINE_SKILL_MARKER = 'otto-managed: cline-skill';
const CONTINUE_PROMPT_MARKER = 'otto-managed: continue-prompt';
const CLAUDE_SKILL_MARKER = 'otto-managed: claude-skill';
const CLINE_RULE_MARKER = 'otto-managed: cline-rule';
const COPILOT_PROMPT_MARKER = 'otto-managed: copilot-prompt';
const COPILOT_INSTRUCTIONS_MARKER = 'otto-managed: copilot-instructions';
const HELPER_MARKER = 'otto-managed: helper';
const COPILOT_PROMPT_EXT = '.prompt.md';

function yamlQuoted(value) {
  return JSON.stringify(String(value ?? ''));
}

function yamlSkillName(name) {
  return /^[a-z0-9-]+$/.test(name) ? name : yamlQuoted(name);
}

/**
 * Cline skill directory names: lowercase letters, numbers, and single hyphens,
 * 1–64 characters. Dots and capitals are rejected by the extension.
 */
function clineSkillSlug(name) {
  const slug = String(name || '').normalize('NFKC');
  if (slug.length < 1 || slug.length > 64) return null;
  if (slug !== slug.toLowerCase()) return null;
  if (slug.startsWith('-') || slug.endsWith('-') || slug.includes('--')) return null;
  for (const ch of slug) {
    if (ch !== '-' && !/[\p{L}\p{N}]/u.test(ch)) return null;
  }
  return slug;
}

/** Workflow folders Cline scans. `.clinerules/workflows` is what VS Code Cline reads. */
function clineWorkflowDirs(repoRoot) {
  const dirs = [];
  const rules = path.join(repoRoot, '.clinerules');
  try {
    if (fs.lstatSync(rules).isFile()) {
      console.error('[resolve] skip .clinerules/workflows: .clinerules is a file, not a directory');
    } else {
      dirs.push(path.join(rules, 'workflows'));
    }
  } catch {
    dirs.push(path.join(rules, 'workflows'));
  }
  dirs.push(path.join(repoRoot, '.cline', 'workflows'));
  return dirs;
}

function truncateDescription(text) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  if (s.length <= CLINE_DESC_MAX) return s;
  const cut = s.slice(0, CLINE_DESC_MAX);
  const space = cut.lastIndexOf(' ');
  return (space > 900 ? cut.slice(0, space) : cut).trim();
}

/** Description text from a resolved command file, unquoting JSON-style YAML. */
function readCommandDescription(body) {
  const raw = frontmatterDescription(body);
  if (!raw) return '';
  if (raw.startsWith('"') && raw.endsWith('"')) {
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  }
  return raw;
}

function safeCommandSlug(name) {
  if (!name || typeof name !== 'string') return null;
  if (name !== path.basename(name)) return null;
  if (name === '.' || name === '..') return null;
  return name;
}

/** Claude Code refuses skill directory names that contain these characters. */
function claudeCommandSlug(name) {
  const slug = safeCommandSlug(name);
  if (!slug) return null;
  for (const ch of slug) {
    const c = ch.codePointAt(0);
    if (c < 32 || ch === '<' || ch === '>' || ch === ':') return null;
  }
  return slug;
}

function readIfExists(p) {
  try {
    return fs.readFileSync(p, 'utf8');
  } catch {
    return null;
  }
}

function isSymlink(p) {
  try {
    return fs.lstatSync(p).isSymbolicLink();
  } catch {
    return false;
  }
}

/**
 * Write one Otto-managed Cline file. Leave a non-managed file in place.
 * A symlink is replaced only when its target is already Otto-managed, so the
 * write does not follow the link into another file.
 */
function writeManagedFile(dest, body, marker) {
  const existing = readIfExists(dest);
  if (existing != null && !existing.includes(marker)) return 'skip';
  if (isSymlink(dest)) {
    if (existing != null && existing.includes(marker)) fs.unlinkSync(dest);
    else return 'skip';
  }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, body);
  return 'wrote';
}

function renderClineStub(template, command, description) {
  const commandPath = `.cursor/commands/${command}.md`;
  return template
    .replaceAll('{{COMMAND_PATH}}', commandPath)
    .replaceAll('{{SKILL_NAME}}', yamlSkillName(command))
    .replaceAll('{{PROMPT_NAME}}', yamlQuoted(command))
    .replaceAll('{{DESCRIPTION}}', yamlQuoted(description))
    .replaceAll('{{COMMAND}}', command);
}

function skillDirOnlyHasSkillMd(dir) {
  const entries = fs.readdirSync(dir);
  return entries.length === 1 && entries[0] === 'SKILL.md';
}

/**
 * Install Cline workflow + skill stubs that link at the resolved command
 * markdown. Prune Otto-managed stubs whose command is no longer installed.
 * Never deletes a skill folder that holds anything besides SKILL.md.
 */
function installClineSlashCommands(repoRoot, outDir, names) {
  const templateDir = path.join(OTTO_HOME, 'root', 'agents', 'cline');
  const workflowTemplate = fs.readFileSync(path.join(templateDir, 'workflow-template.md'), 'utf8');
  const skillTemplate = fs.readFileSync(path.join(templateDir, 'skill-template.md'), 'utf8');
  const workflowDirs = clineWorkflowDirs(repoRoot);
  const skillsDir = path.join(repoRoot, '.cline', 'skills');
  const keep = new Set();
  const skillKeep = new Set();
  const stats = { workflows: 0, skills: 0, skipped: 0, pruned: 0 };

  for (const name of names) {
    const slug = safeCommandSlug(name);
    if (!slug) {
      console.error(`[resolve] skip cline command "${name}": unsafe slug`);
      stats.skipped++;
      continue;
    }
    keep.add(slug);
    const commandBody = readIfExists(path.join(outDir, `${slug}.md`));
    const description = truncateDescription(
      (commandBody && readCommandDescription(commandBody)) || `Run the Otto command /${slug}.`,
    );
    const workflowBody = renderClineStub(workflowTemplate, slug, description);

    let wroteWorkflow = false;
    for (const dir of workflowDirs) {
      const result = writeManagedFile(
        path.join(dir, `${slug}.md`),
        workflowBody,
        CLINE_WORKFLOW_MARKER,
      );
      if (result === 'wrote') wroteWorkflow = true;
    }
    if (wroteWorkflow) stats.workflows++;
    else stats.skipped++;

    const skillSlug = clineSkillSlug(slug);
    if (!skillSlug) {
      console.error(`[resolve] skip cline skill "${slug}": Cline skill names are lowercase letters, numbers, and hyphens`);
      stats.skipped++;
      continue;
    }
    skillKeep.add(skillSlug);
    const skillResult = writeManagedFile(
      path.join(skillsDir, skillSlug, 'SKILL.md'),
      renderClineStub(skillTemplate, slug, description),
      CLINE_SKILL_MARKER,
    );
    if (skillResult === 'wrote') stats.skills++;
    else stats.skipped++;
  }

  for (const workflowsDir of workflowDirs) {
    if (!fs.existsSync(workflowsDir)) continue;
    for (const file of fs.readdirSync(workflowsDir)) {
      if (!file.endsWith('.md')) continue;
      const slug = file.slice(0, -3);
      if (keep.has(slug)) continue;
      const abs = path.join(workflowsDir, file);
      const body = readIfExists(abs);
      if (!body || !body.includes(CLINE_WORKFLOW_MARKER)) continue;
      fs.unlinkSync(abs);
      stats.pruned++;
      console.error(`[resolve] pruned cline workflow ${file}`);
    }
  }

  if (fs.existsSync(skillsDir)) {
    for (const entry of fs.readdirSync(skillsDir)) {
      if (skillKeep.has(entry)) continue;
      const dir = path.join(skillsDir, entry);
      let st;
      try {
        st = fs.lstatSync(dir);
      } catch {
        continue;
      }
      if (!st.isDirectory() || st.isSymbolicLink()) continue;
      const skillFile = path.join(dir, 'SKILL.md');
      const body = readIfExists(skillFile);
      if (!body || !body.includes(CLINE_SKILL_MARKER)) continue;
      if (!skillDirOnlyHasSkillMd(dir)) {
        console.error(`[resolve] skip prune cline skill "${entry}": folder has files besides SKILL.md`);
        continue;
      }
      fs.unlinkSync(skillFile);
      fs.rmdirSync(dir);
      stats.pruned++;
      console.error(`[resolve] pruned cline skill ${entry}`);
    }
  }

  return stats;
}

/**
 * Install Continue.dev prompt files that link at the resolved command markdown.
 * Continue 2.0 reads `<repo>/.continue/prompts` and uses front-matter `name` as
 * the slash command. Prune only Otto-managed prompts that are no longer installed.
 */
function installContinuePrompts(repoRoot, outDir, names) {
  const template = fs.readFileSync(
    path.join(OTTO_HOME, 'root', 'agents', 'continue', 'prompt-template.md'),
    'utf8',
  );
  const promptsDir = path.join(repoRoot, '.continue', 'prompts');
  const keep = new Set();
  const stats = { prompts: 0, skipped: 0, pruned: 0 };

  for (const name of names) {
    const slug = safeCommandSlug(name);
    if (!slug) {
      console.error(`[resolve] skip continue prompt "${name}": unsafe slug`);
      stats.skipped++;
      continue;
    }
    keep.add(slug);
    const commandBody = readIfExists(path.join(outDir, `${slug}.md`));
    const description = truncateDescription(
      (commandBody && readCommandDescription(commandBody)) || `Run the Otto command /${slug}.`,
    );
    const result = writeManagedFile(
      path.join(promptsDir, `${slug}.md`),
      renderClineStub(template, slug, description),
      CONTINUE_PROMPT_MARKER,
    );
    if (result === 'wrote') stats.prompts++;
    else stats.skipped++;
  }

  if (fs.existsSync(promptsDir)) {
    for (const file of fs.readdirSync(promptsDir)) {
      if (!file.endsWith('.md')) continue;
      const slug = file.slice(0, -3);
      if (keep.has(slug)) continue;
      const abs = path.join(promptsDir, file);
      let st;
      try {
        st = fs.lstatSync(abs);
      } catch {
        continue;
      }
      if (!st.isFile() && !st.isSymbolicLink()) continue;
      const body = readIfExists(abs);
      if (!body || !body.includes(CONTINUE_PROMPT_MARKER)) continue;
      fs.unlinkSync(abs);
      stats.pruned++;
      console.error(`[resolve] pruned continue prompt ${file}`);
    }
  }

  return stats;
}

/**
 * Install Claude Code skills that link at the resolved command markdown.
 * The VS Code Claude Code agent reads `<repo>/.claude/skills/<name>/SKILL.md`
 * and uses the directory name as the slash command. Prune only Otto-managed
 * skill folders that are no longer installed and contain only SKILL.md.
 */
function installClaudeSkills(repoRoot, outDir, names) {
  const template = fs.readFileSync(
    path.join(OTTO_HOME, 'root', 'agents', 'claude', 'skill-template.md'),
    'utf8',
  );
  const skillsDir = path.join(repoRoot, '.claude', 'skills');
  const keep = new Set();
  const stats = { skills: 0, skipped: 0, pruned: 0 };

  for (const name of names) {
    const slug = claudeCommandSlug(name);
    if (!slug) {
      console.error(`[resolve] skip claude skill "${name}": unsafe slug`);
      stats.skipped++;
      continue;
    }
    keep.add(slug);
    const commandBody = readIfExists(path.join(outDir, `${slug}.md`));
    const description = truncateDescription(
      (commandBody && readCommandDescription(commandBody)) || `Run the Otto command /${slug}.`,
    );
    const result = writeManagedFile(
      path.join(skillsDir, slug, 'SKILL.md'),
      renderClineStub(template, slug, description),
      CLAUDE_SKILL_MARKER,
    );
    if (result === 'wrote') stats.skills++;
    else stats.skipped++;
  }

  if (fs.existsSync(skillsDir)) {
    for (const entry of fs.readdirSync(skillsDir)) {
      if (keep.has(entry)) continue;
      const dir = path.join(skillsDir, entry);
      let st;
      try {
        st = fs.lstatSync(dir);
      } catch {
        continue;
      }
      if (!st.isDirectory() || st.isSymbolicLink()) continue;
      const skillFile = path.join(dir, 'SKILL.md');
      const body = readIfExists(skillFile);
      if (!body || !body.includes(CLAUDE_SKILL_MARKER)) continue;
      if (!skillDirOnlyHasSkillMd(dir)) {
        console.error(`[resolve] skip prune claude skill "${entry}": folder has files besides SKILL.md`);
        continue;
      }
      fs.unlinkSync(skillFile);
      fs.rmdirSync(dir);
      stats.pruned++;
      console.error(`[resolve] pruned claude skill ${entry}`);
    }
  }

  return stats;
}

/**
 * Install the starting Cline terminal-safety rule. Cline reads markdown files
 * directly in `.clinerules/` (workflows stay in the subdirectory). A single
 * `.clinerules` file cannot coexist with that directory.
 */
function installClineTerminalRule(repoRoot) {
  const src = path.join(OTTO_HOME, 'root', 'agents', 'cline', 'terminal-safety.md');
  const body = fs.readFileSync(src, 'utf8');
  const rulesRoot = path.join(repoRoot, '.clinerules');
  try {
    if (fs.lstatSync(rulesRoot).isFile()) {
      console.error('[resolve] skip terminal safety rule: .clinerules is a file, not a directory');
      return 'skip';
    }
  } catch {
    /* directory does not exist yet */
  }
  return writeManagedFile(path.join(rulesRoot, 'terminal-safety.md'), body, CLINE_RULE_MARKER);
}

/**
 * Register the `.copilot/` custom folders in <repo>/.vscode/settings.json so
 * GitHub Copilot discovers Otto's prompt and instruction files (Copilot does not
 * scan arbitrary folders). Creates settings.json when absent; merges the two
 * location keys into a strict-JSON file while preserving every other key. If the
 * file has comments (JSONC) or does not parse, leave it untouched and print the
 * keys to add by hand, so a hand-tuned settings file is never clobbered.
 */
function mergeVscodeSettings(repoRoot) {
  const dest = path.join(repoRoot, '.vscode', 'settings.json');
  const want = {
    'chat.promptFilesLocations': { '.copilot/prompts': true },
    'chat.instructionsFilesLocations': { '.copilot/instructions': true },
  };
  const existing = readIfExists(dest);
  if (existing == null) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, JSON.stringify(want, null, 2) + '\n');
    return 'created';
  }
  let parsed;
  try {
    parsed = JSON.parse(existing);
  } catch {
    if (existing.includes('.copilot/prompts') && existing.includes('.copilot/instructions')) {
      return 'present-jsonc';
    }
    console.error('[resolve] .vscode/settings.json is JSONC or unparseable; add these keys by hand to enable .copilot/ for Copilot:');
    console.error('  "chat.promptFilesLocations": { ".copilot/prompts": true },');
    console.error('  "chat.instructionsFilesLocations": { ".copilot/instructions": true }');
    return 'skip-jsonc';
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    console.error('[resolve] .vscode/settings.json is not a JSON object; leaving it unchanged');
    return 'skip-nonobject';
  }
  let changed = false;
  for (const [key, folders] of Object.entries(want)) {
    let cur = parsed[key];
    if (!cur || typeof cur !== 'object' || Array.isArray(cur)) {
      cur = {};
      parsed[key] = cur;
    }
    for (const [folder, enabled] of Object.entries(folders)) {
      if (cur[folder] !== enabled) {
        cur[folder] = enabled;
        changed = true;
      }
    }
  }
  if (changed) fs.writeFileSync(dest, JSON.stringify(parsed, null, 2) + '\n');
  return changed ? 'merged' : 'unchanged';
}

/**
 * Install GitHub Copilot prompt files that link at the resolved command markdown,
 * under `<repo>/.copilot/prompts/<name>.prompt.md` (the file name is the slash
 * command). Also install the repo-wide `.copilot/instructions/otto.instructions.md`
 * pointer and register the folders in .vscode/settings.json. Prune only
 * Otto-managed prompts that are no longer installed. Templates: root/agents/copilot/.
 */
function installCopilotPrompts(repoRoot, outDir, names) {
  const templateDir = path.join(OTTO_HOME, 'root', 'agents', 'copilot');
  const template = fs.readFileSync(path.join(templateDir, 'prompt-template.md'), 'utf8');
  const promptsDir = path.join(repoRoot, '.copilot', 'prompts');
  const keep = new Set();
  const stats = { prompts: 0, skipped: 0, pruned: 0, instructions: 'skip', settings: 'skip' };

  for (const name of names) {
    const slug = safeCommandSlug(name);
    if (!slug) {
      console.error(`[resolve] skip copilot prompt "${name}": unsafe slug`);
      stats.skipped++;
      continue;
    }
    keep.add(slug);
    const commandBody = readIfExists(path.join(outDir, `${slug}.md`));
    const description = truncateDescription(
      (commandBody && readCommandDescription(commandBody)) || `Run the Otto command /${slug}.`,
    );
    const result = writeManagedFile(
      path.join(promptsDir, `${slug}${COPILOT_PROMPT_EXT}`),
      renderClineStub(template, slug, description),
      COPILOT_PROMPT_MARKER,
    );
    if (result === 'wrote') stats.prompts++;
    else stats.skipped++;
  }

  const instructionsBody = fs.readFileSync(path.join(templateDir, 'instructions-template.md'), 'utf8');
  stats.instructions = writeManagedFile(
    path.join(repoRoot, '.copilot', 'instructions', 'otto.instructions.md'),
    instructionsBody,
    COPILOT_INSTRUCTIONS_MARKER,
  );

  stats.settings = mergeVscodeSettings(repoRoot);

  if (fs.existsSync(promptsDir)) {
    for (const file of fs.readdirSync(promptsDir)) {
      if (!file.endsWith(COPILOT_PROMPT_EXT)) continue;
      const slug = file.slice(0, -COPILOT_PROMPT_EXT.length);
      if (keep.has(slug)) continue;
      const abs = path.join(promptsDir, file);
      let st;
      try {
        st = fs.lstatSync(abs);
      } catch {
        continue;
      }
      if (!st.isFile() && !st.isSymbolicLink()) continue;
      const body = readIfExists(abs);
      if (!body || !body.includes(COPILOT_PROMPT_MARKER)) continue;
      fs.unlinkSync(abs);
      stats.pruned++;
      console.error(`[resolve] pruned copilot prompt ${file}`);
    }
  }

  return stats;
}

/**
 * Copy Otto helper scripts (root/helpers/) into <repo>/.otto/helpers/ so every
 * agent harness can call them by a stable repo-relative path. Helpers carry the
 * `otto-managed: helper` marker, so a developer-edited copy is left alone.
 */
function installHelpers(repoRoot) {
  const srcDir = path.join(OTTO_HOME, 'root', 'helpers');
  const stats = { installed: 0, skipped: 0 };
  if (!fs.existsSync(srcDir)) return stats;
  const destDir = path.join(repoRoot, '.otto', 'helpers');
  for (const file of fs.readdirSync(srcDir)) {
    const from = path.join(srcDir, file);
    let st;
    try {
      st = fs.statSync(from);
    } catch {
      continue;
    }
    if (!st.isFile()) continue;
    const body = fs.readFileSync(from, 'utf8');
    const result = writeManagedFile(path.join(destDir, file), body, HELPER_MARKER);
    if (result === 'wrote') stats.installed++;
    else stats.skipped++;
  }
  return stats;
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

/**
 * Administrative commands for the Otto toolkit repository only
 * (otto.admin/commands/*.md). Applied when --config/--out resolves to this
 * repo, after the universal set, so the admin variants of otto-tooling,
 * otto-local-tool, and otto-local-kb stay installed here. Never read when
 * resolving commands for an external project.
 */
function loadAdminCommands(repoRoot) {
  if (!repoRoot || path.resolve(repoRoot) !== OTTO_HOME) return [];
  const dir = path.join(OTTO_HOME, 'otto.admin', 'commands');
  if (!fs.existsSync(dir)) return [];
  const loaded = [];
  for (const file of fs.readdirSync(dir).sort()) {
    if (!file.endsWith('.md') || file === 'README.md' || file === 'INDEX.md') continue;
    const name = file.replace(/\.md$/, '');
    const body = fs.readFileSync(path.join(dir, file), 'utf8');
    loaded.push({
      name,
      description: frontmatterDescription(body) || '(otto admin command)',
      body,
    });
  }
  return loaded;
}

/** Remove installed command files that are no longer in the toolkit set. */
function pruneCursorCommands(outDir, keepNames) {
  const keep = new Set(keepNames);
  if (!keep.size) {
    console.error('[resolve] skip pruning .cursor/commands: keep set is empty');
    return 0;
  }
  let pruned = 0;
  for (const file of fs.readdirSync(outDir)) {
    if (!file.endsWith('.md')) continue;
    const name = file.slice(0, -3);
    if (keep.has(name)) continue;
    const abs = path.join(outDir, file);
    let st;
    try {
      st = fs.lstatSync(abs);
    } catch {
      continue;
    }
    if (!st.isFile() && !st.isSymbolicLink()) continue;
    fs.unlinkSync(abs);
    pruned++;
    console.error(`[resolve] pruned cursor command ${file}`);
  }
  return pruned;
}

function main() {
  const args = parseArgs(process.argv);
  const registry = readJSON(path.join(OTTO_HOME, 'root', 'docs', 'OTTO_COMMAND_REGISTRY.json'));
  const repoRoot = inferRepoRoot(args);
  const toolkit = isToolkitRepo(repoRoot);
  let pattern = resolvePattern(args);
  if (toolkit) {
    if (pattern) {
      console.error(`[resolve] toolkit repo: ignoring pattern "${pattern}"; this install is not an application project.`);
    }
    pattern = null;
    console.error('[resolve] toolkit repo: installing the framework command set only.');
  }

  let patternConfig = null;
  const synthesized = pattern === 'synthesized';
  if (synthesized) {
    patternConfig = syntheticPatternConfig(args);
    console.error('[resolve] no curated pattern; using synthesized (virtual) adapter derived from detected tech.');
  } else if (pattern) {
    const bcPath = path.join(OTTO_HOME, 'patterns', pattern, 'pattern.config.json');
    if (fs.existsSync(bcPath)) patternConfig = readJSON(bcPath);
    else console.error(`[resolve] warning: pattern "${pattern}" has no pattern.config.json`);
  } else if (!toolkit) {
    console.error('[resolve] warning: no active pattern resolved; stack tokens will be "unresolved".');
  }

  const summary = stackSummary(patternConfig);
  const outDir = args.out ? path.resolve(args.out) : null;
  if (outDir && !args.print) fs.mkdirSync(outDir, { recursive: true });

  // Include pattern-exclusive commands (files in the pattern's commands/ dir that are
  // not in the root registry). These are stack-specific commands a pattern adds.
  // The toolkit repository never receives them.
  const selected = selectCommandsForInstall(registry.commands, { toolkit });
  // requiresTech commands install only when that platform is detected, into
  // the app-type folder (Strapi → server/otto.local.server/commands/).
  const commands = selected.filter((cmd) => !Array.isArray(cmd?.requiresTech) || cmd.requiresTech.length === 0);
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
      writeCommandFile(outDir, cmd.name, finalBody);
    }
  }

  const registryNames = new Set([
    ...selected.map((c) => c.name),
    ...commands.map((c) => c.name),
  ]);
  const localCommands = repoRoot && !toolkit ? loadLocalCommands(repoRoot, registryNames) : [];
  if (toolkit) {
    console.error('[resolve] toolkit repo: skipping project-local commands, application pointers, and user-type commands.');
  }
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
      writeCommandFile(outDir, local.name, finalBody);
    }
  }

  const adminCommands = repoRoot ? loadAdminCommands(repoRoot) : [];
  for (const admin of adminCommands) {
    const ctx = {
      command: admin.name,
      pattern,
      stackSummary: summary,
      docsList: '- (Otto toolkit admin command; see otto.admin/)',
      toolsList: '- (no direct MCP tools unless the command body names them)',
      description: admin.description,
    };
    const finalBody = substitute(admin.body, ctx);
    const existing = results.find((r) => r.name === admin.name);
    if (existing) existing.source = 'otto-admin';
    else results.push({ name: admin.name, source: 'otto-admin' });
    if (outDir && !args.print) {
      writeCommandFile(outDir, admin.name, finalBody);
    }
  }

  const reserved = new Set(results.map((r) => r.name));
  let appCommands = { written: [], skipped: [], removed: [], stackReferences: { written: [], removed: [] } };
  if (repoRoot && !toolkit) {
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
    for (const w of appCommands.userTypes?.written || []) {
      results.push({ name: w.name, source: 'user-type-command', userType: true });
    }
    for (const s of appCommands.userTypes?.skipped || []) {
      console.error(`[resolve] skip user-type command "${s.callName}": ${s.reason || 'unavailable'}`);
    }
    for (const w of appCommands.stackReferences?.written || []) {
      results.push({ name: w.name, source: 'stack-reference' });
    }
    for (const name of appCommands.stackReferences?.removed || []) {
      console.error(`[resolve] removed stack reference ${name}`);
    }
  }

  let prunedCursor = 0;
  if (
    toolkit &&
    repoRoot &&
    outDir &&
    !args.print &&
    path.resolve(outDir) === path.resolve(repoRoot, '.cursor', 'commands')
  ) {
    prunedCursor = pruneCursorCommands(outDir, results.map((r) => r.name));
  }

  if (
    repoRoot &&
    outDir &&
    !args.print &&
    path.resolve(outDir) === path.resolve(repoRoot, '.cursor', 'commands')
  ) {
    try {
      const cline = installClineSlashCommands(repoRoot, outDir, results.map((r) => r.name));
      console.error(
        `[resolve] cline workflows=${cline.workflows} skills=${cline.skills} skipped=${cline.skipped} pruned=${cline.pruned}`,
      );
    } catch (err) {
      console.error(`[resolve] cline slash commands failed: ${err.message}`);
    }
    try {
      const continuePrompts = installContinuePrompts(repoRoot, outDir, results.map((r) => r.name));
      console.error(
        `[resolve] continue prompts=${continuePrompts.prompts} skipped=${continuePrompts.skipped} pruned=${continuePrompts.pruned}`,
      );
    } catch (err) {
      console.error(`[resolve] continue prompts failed: ${err.message}`);
    }
    try {
      const claude = installClaudeSkills(repoRoot, outDir, results.map((r) => r.name));
      console.error(
        `[resolve] claude skills=${claude.skills} skipped=${claude.skipped} pruned=${claude.pruned}`,
      );
    } catch (err) {
      console.error(`[resolve] claude skills failed: ${err.message}`);
    }
    try {
      const copilot = installCopilotPrompts(repoRoot, outDir, results.map((r) => r.name));
      console.error(
        `[resolve] copilot prompts=${copilot.prompts} skipped=${copilot.skipped} pruned=${copilot.pruned} instructions=${copilot.instructions} settings=${copilot.settings}`,
      );
    } catch (err) {
      console.error(`[resolve] copilot prompts failed: ${err.message}`);
    }
    try {
      const helpers = installHelpers(repoRoot);
      console.error(`[resolve] helpers installed=${helpers.installed} skipped=${helpers.skipped}`);
    } catch (err) {
      console.error(`[resolve] helpers failed: ${err.message}`);
    }
    try {
      const rule = installClineTerminalRule(repoRoot);
      console.error(`[resolve] cline terminal rule ${rule}`);
    } catch (err) {
      console.error(`[resolve] cline terminal rule failed: ${err.message}`);
    }
  }

  if (repoRoot && outDir && !args.print) {
    try {
      const guard = installAgentGitGuard(repoRoot, OTTO_HOME);
      console.error(`[resolve] agent git guard -> ${guard.ruleDst}`);
    } catch (err) {
      console.error(`[resolve] agent git guard failed: ${err.message}`);
    }
  }

  if (repoRoot && outDir && !args.print) {
    const pluginSrc = path.join(OTTO_HOME, 'root', 'design', 'figma-plugin');
    const pluginDst = path.join(repoRoot, 'UIDesign', 'figma-plugin');
    if (fs.existsSync(path.join(pluginSrc, 'manifest.json')) && !fs.existsSync(path.join(pluginDst, 'manifest.json'))) {
      fs.mkdirSync(pluginDst, { recursive: true });
      for (const name of fs.readdirSync(pluginSrc)) {
        const from = path.join(pluginSrc, name);
        if (fs.statSync(from).isFile()) fs.copyFileSync(from, path.join(pluginDst, name));
      }
      console.error(`[resolve] installed Figma plugin at ${pluginDst}`);
    }
  }

  console.error(`[resolve] pattern=${pattern || 'none'} toolkit=${toolkit ? 'yes' : 'no'} commands=${results.length} local=${localCommands.length} admin=${adminCommands.length} apps=${appCommands.written.length} userTypes=${appCommands.userTypes?.written?.length || 0} stackRefs=${appCommands.stackReferences?.written?.length || 0} prunedCursor=${prunedCursor} out=${outDir || '(print only)'}`);
  for (const r of results) console.error(`  ${r.name}  <- ${r.source}`);
  if (args.print) {
    console.log(JSON.stringify({ pattern, stack: summary, count: results.length, commands: results }, null, 2));
  }
}

main();
