/**
 * Local knowledge folders.
 *
 * Every otto project, when initialized or synced, gets:
 *
 *   otto.local/                      project-level information, commands, docs, KB
 *   server/otto.local.server/        same material, scoped to the server app type
 *   client/otto.local.client/        same material, scoped to the client app type
 *   webApps/otto.local.webApp/       same material, scoped to the webApp app type
 *
 * The app-type folders used to be named `<role>/otto.local/`. On sync, a legacy
 * folder is renamed to `otto.local.<app-type>` when the new folder is absent.
 * Existing files stay where they are; hand-edited READMEs are left untouched.
 * A README that still matches the pre-rename seed is refreshed.
 *
 * These folders are project-local and tracked with the repo (unlike `.otto/`
 * engine state). They are NEVER promoted to the otto root.
 *
 * Complements, and does not replace:
 * - `.otto/knowledge/` — engine-facing project KB via `/otto-local-kb`
 * - `.otto/commands/` — installable project-local slash commands via `/otto-local-tool`
 * - `otto.local/information/user-types/` — system-user type profiles via `/otto-user-type`
 *
 * Scaffolding is idempotent.
 */
import fs from 'fs';
import path from 'path';

/** Project-level folder name, planted at the otto project root. */
export const PROJECT_LOCAL_DIR = 'otto.local';

/**
 * Historical name of the folder inside each role slot.
 * Kept so sync can rename `server/otto.local` → `server/otto.local.server`, etc.
 */
export const LEGACY_ROLE_LOCAL_DIR = 'otto.local';

/** @deprecated Use PROJECT_LOCAL_DIR. Role slots no longer use this bare name. */
export const LOCAL_KNOWLEDGE_DIR = PROJECT_LOCAL_DIR;

/** Role slots that receive an app-type local-knowledge folder. */
export const LOCAL_KNOWLEDGE_ROLES = ['server', 'client', 'webApps'];

/**
 * App-type suffix in `<role>/otto.local.<suffix>/`.
 * The webApps slot uses the singular `webApp` suffix.
 */
export const LOCAL_KNOWLEDGE_APP_TYPE = {
  server: 'server',
  client: 'client',
  webApps: 'webApp',
};

/** Subfolders both the project folder and each app-type folder contain. */
export const LOCAL_CONTENT_AREAS = ['information', 'commands', 'docs', 'knowledge-base'];

/**
 * Published output of `/otto-meeting-notes`, `/otto-meeting-brief`, and
 * `/otto-meeting-tasks`. Same repo-relative path in every Otto project
 * (the directory that contains `otto.config.json`). Raw capture stays in
 * `.otto/meetings/`.
 */
export const MEETINGS_OUTPUT_REL = `${PROJECT_LOCAL_DIR}/information/meetings`;

const AREA_BLURB = {
  information: 'Facts, conventions, and notes for this scope.',
  commands: 'Command notes for this scope. Project-local slash commands stay in `.otto/commands/` (`/otto-local-tool`). Reference commands for a detected platform are generated into the matching app-type `commands/` folder.',
  docs: 'Documentation for this scope.',
  'knowledge-base': 'Curated knowledge topics for this scope.',
};

/** Folder name inside a role slot, e.g. `otto.local.webApp`. */
export function roleLocalDirName(role) {
  const appType = LOCAL_KNOWLEDGE_APP_TYPE[role];
  if (!appType) throw new Error(`Unknown local-knowledge role: ${role}`);
  return `${PROJECT_LOCAL_DIR}.${appType}`;
}

function roleBlurb(role) {
  switch (role) {
    case 'server':
      return 'backend / API services (the `server/` role slot)';
    case 'client':
      return 'front-of-house client apps — mobile/desktop (the `client/` role slot)';
    case 'webApps':
      return 'web applications — admin/management/portals (the `webApps/` role slot)';
    default:
      return `the \`${role}/\` role slot`;
  }
}

function sameText(a, b) {
  const norm = (s) => String(s).replace(/\r\n/g, '\n').trim();
  return norm(a) === norm(b);
}

/**
 * README text written into `<role>/otto.local/` before the app-type rename.
 * Used only to detect an untouched seed so it can be refreshed after rename.
 */
function legacyRoleReadme(role) {
  return `# otto.local — ${role}

Local knowledge base for **${roleBlurb(role)}**.

This folder holds **app-specific knowledge** that otto references when working in
the \`${role}/\` role slot: markdown documentation, helpful code examples, endpoint
and config notes, conventions, and gotchas particular to the app(s) in this slot.

## What to put here
- \`*.md\` documentation about how the app(s) in \`${role}/\` are structured.
- Code examples / snippets otto can copy patterns from.
- API endpoints, environment/config notes, and integration details.
- Conventions and gotchas specific to this tier.

## How otto uses it
- Auto-created and refreshed whenever this project is **initialized or synced**
  (\`otto init\`, \`otto install\`/\`otto sync\`, and stack detect/write).
- Surfaced to the agent via \`otto_describe_stack\` (\`localKnowledge\`) so otto knows
  to consult it before planning or writing code in this slot.

## Scope
- **Project-local only.** These notes live with this repo and are **never** promoted
  to the otto root or shared across projects.
- For repo-wide (cross-slot) project knowledge, use \`.otto/knowledge/\` via
  \`/otto-local-kb\` instead.
`;
}

function seedProjectReadme() {
  return `# otto.local — project

Project-level local knowledge for this otto project.

This folder holds **information, commands, docs, and a knowledge base** that
apply across the project (more than one app type, or the project as a whole).

## Layout
- \`information/\` — project facts, conventions, and cross-app notes
- \`information/user-types/\` — system-user type profiles (\`/otto-user-type\`). Each call name is a slash command \`/otto-usertype-<CallName> (<Kind>)\`, for example \`/otto-usertype-David (Developer)\`
- \`commands/\` — project-level command notes (installable slash commands stay in \`.otto/commands/\` via \`/otto-local-tool\`)
- \`docs/\` — project documentation
- \`knowledge-base/\` — curated project knowledge topics
- \`INDEX.md\` — index of project-level topics

## App-type folders
The same kinds of material, scoped to one app type in this project, live beside the apps:

- \`server/otto.local.server/\` — backend / API services
- \`client/otto.local.client/\` — front-of-house client apps (mobile/desktop)
- \`webApps/otto.local.webApp/\` — web applications (admin/management/portals)

## How otto uses it
- Auto-created whenever this project is **initialized or synced**
  (\`otto init\`, \`otto install\`/\`otto sync\`, and stack detect/write).
- Surfaced to the agent via \`otto_describe_stack\` (\`localKnowledge\`).

## Scope
- **Project-local only.** These notes live with this repo and are **never** promoted
  to the otto root or shared across projects.
- App-type notes belong in that slot's \`otto.local.<app-type>/\` folder.
- Engine-facing MCP interrelation notes stay in \`.otto/knowledge/\` via \`/otto-local-kb\`.
`;
}

function seedProjectIndex() {
  return `# otto.local — project · Topic Index

Curated index of project-level topics. Add a line when a file is added under
\`information/\`, \`commands/\`, \`docs/\`, or \`knowledge-base/\`.
`;
}

function commandsLayoutBullet(role) {
  if (role === 'server') {
    return '- `commands/` — command notes for this app type. Project-local slash commands stay in `.otto/commands/` (`/otto-local-tool`). When a server app depends on an `@strapi/*` package, `/otto-strapi-collection` and `/otto-strapi-entry` are generated into this folder.';
  }
  return '- `commands/` — command notes for this app type (installable slash commands stay in `.otto/commands/` via `/otto-local-tool`)';
}

function seedRoleReadme(role) {
  const dirName = roleLocalDirName(role);
  return `# ${dirName} — ${role}

Local knowledge for **${roleBlurb(role)}** in this project.

This folder holds the same kinds of material as the project-level \`otto.local/\`
folder — information, commands, docs, and a knowledge base — scoped to the
app(s) in the \`${role}/\` role slot.

## Layout
- \`information/\` — facts, conventions, and notes for this app type
${commandsLayoutBullet(role)}
- \`docs/\` — documentation for this app type
- \`knowledge-base/\` — curated knowledge topics for this app type
- \`INDEX.md\` — index of topics in this folder
- Topic \`*.md\` files already at this folder's root stay here

## How otto uses it
- Auto-created whenever this project is **initialized or synced**
  (\`otto init\`, \`otto install\`/\`otto sync\`, and stack detect/write).
- A legacy \`${role}/otto.local/\` folder is renamed to \`${role}/${dirName}/\` when the new folder does not already exist.
- Surfaced to the agent via \`otto_describe_stack\` (\`localKnowledge\`) so otto consults it before planning or writing code in this slot.

## Scope
- **Project-local and app-type-scoped.** These notes live with this repo and are **never** promoted to the otto root or shared across projects.
- Project-wide notes belong in the repo-root \`otto.local/\` folder.
- Engine-facing MCP interrelation notes stay in \`.otto/knowledge/\` via \`/otto-local-kb\`.
`;
}

function seedRoleIndex(role) {
  const dirName = roleLocalDirName(role);
  return `# ${dirName} — ${role} · Topic Index

Curated index of app-type topics for the \`${role}/\` role slot.
`;
}

function seedAreaReadme(scopeLabel, area, blurb = AREA_BLURB[area]) {
  return `# ${area}

${blurb}

Scope: **${scopeLabel}**. Project-local; never promoted to the otto root.
`;
}

/** Previous commands-area seed, refreshed once when a folder still has it. */
function legacyCommandsAreaReadme(scopeLabel) {
  return seedAreaReadme(
    scopeLabel,
    'commands',
    'Command notes for this scope. Installable slash commands stay in `.otto/commands/` and are authored with `/otto-local-tool`.',
  );
}

function seedMeetingsReadme() {
  return `# meetings

Published output of \`/otto-meeting-notes\`, \`/otto-meeting-brief\`, and \`/otto-meeting-tasks\`.

Every Otto project uses this same path, next to \`otto.config.json\`:

\`otto.local/information/meetings/\`

| File | Written by |
| --- | --- |
| \`<id>-brief.md\` | \`/otto-meeting-notes\` (on stop) and \`/otto-meeting-brief\` |
| \`<id>-tasks.md\` | \`/otto-meeting-notes\` (on stop) and \`/otto-meeting-tasks\` |
| \`PLAN_<id>.md\` | \`/otto-meeting-notes\` (on stop) and \`/otto-meeting-tasks\` |

Raw capture (audio, frames, and the session workspace) stays in \`.otto/meetings/<id>/\` and is gitignored. This folder is the copy to open in the file explorer.

A \`file://\` link to this directory opens it in the system file explorer.
`;
}

/**
 * Create `otto.local/information/meetings/` at the project root.
 * Idempotent. Not created inside role-slot local-knowledge folders.
 */
function ensureMeetingsOutput(root, ctx) {
  const rel = MEETINGS_OUTPUT_REL;
  const dir = path.join(root, rel);
  const alreadyExisted = fs.existsSync(dir);
  if (alreadyExisted) ctx.existing.push(rel);
  else ctx.created.push(rel);
  if (ctx.dryRun) return;
  if (!alreadyExisted) fs.mkdirSync(dir, { recursive: true });
  const readmePath = path.join(dir, 'README.md');
  if (!fs.existsSync(readmePath)) {
    fs.writeFileSync(readmePath, seedMeetingsReadme());
  }
}

function relPosix(root, abs) {
  return path.relative(root, abs).split(path.sep).join('/');
}

/**
 * @param {string} root absolute repo root
 * @param {string} rel repo-relative directory
 * @param {{ dryRun: boolean, created: string[], existing: string[], renamed: {from: string, to: string}[], readmesRefreshed: string[], legacyRel?: string, readme: string, legacyReadme?: string, index: string, legacyIndexHeading?: string, nextIndexHeading?: string, scopeLabel: string }} ctx
 */
function ensureKnowledgeDir(root, rel, ctx) {
  const dir = path.join(root, rel);
  const legacyAbs = ctx.legacyRel ? path.join(root, ctx.legacyRel) : null;

  let renamedHere = false;
  if (legacyAbs && fs.existsSync(legacyAbs)) {
    const legacyStat = fs.statSync(legacyAbs);
    if (!legacyStat.isDirectory()) {
      console.error(`[otto] legacy local-knowledge path is not a directory, left in place: ${ctx.legacyRel}`);
    } else if (!fs.existsSync(dir)) {
      ctx.renamed.push({ from: ctx.legacyRel, to: rel });
      renamedHere = true;
      if (!ctx.dryRun) fs.renameSync(legacyAbs, dir);
    } else {
      console.error(`[otto] both ${ctx.legacyRel} and ${rel} exist; left the legacy folder in place`);
    }
  }

  const alreadyExisted = renamedHere || fs.existsSync(dir);
  if (alreadyExisted) ctx.existing.push(rel);
  else ctx.created.push(rel);

  if (ctx.dryRun) return;

  if (!alreadyExisted) fs.mkdirSync(dir, { recursive: true });

  const readmePath = path.join(dir, 'README.md');
  if (!fs.existsSync(readmePath)) {
    fs.writeFileSync(readmePath, ctx.readme);
  } else if (ctx.legacyReadme) {
    const current = fs.readFileSync(readmePath, 'utf8');
    if (sameText(current, ctx.legacyReadme)) {
      fs.writeFileSync(readmePath, ctx.readme);
      ctx.readmesRefreshed.push(relPosix(root, readmePath));
    }
  }

  const indexPath = path.join(dir, 'INDEX.md');
  if (!fs.existsSync(indexPath)) {
    fs.writeFileSync(indexPath, ctx.index);
  } else if (ctx.legacyIndexHeading && ctx.nextIndexHeading) {
    const current = fs.readFileSync(indexPath, 'utf8');
    if (current.startsWith(ctx.legacyIndexHeading)) {
      fs.writeFileSync(indexPath, ctx.nextIndexHeading + current.slice(ctx.legacyIndexHeading.length));
      ctx.readmesRefreshed.push(relPosix(root, indexPath));
    }
  }

  for (const area of LOCAL_CONTENT_AREAS) {
    const areaDir = path.join(dir, area);
    if (!fs.existsSync(areaDir)) fs.mkdirSync(areaDir, { recursive: true });
    const areaReadme = path.join(areaDir, 'README.md');
    const seeded = seedAreaReadme(ctx.scopeLabel, area);
    if (!fs.existsSync(areaReadme)) {
      fs.writeFileSync(areaReadme, seeded);
    } else if (area === 'commands') {
      const current = fs.readFileSync(areaReadme, 'utf8');
      if (sameText(current, legacyCommandsAreaReadme(ctx.scopeLabel))) {
        fs.writeFileSync(areaReadme, seeded);
        ctx.readmesRefreshed.push(relPosix(root, areaReadme));
      }
    }
  }

  if (ctx.readmeLineReplace && fs.existsSync(path.join(dir, 'README.md'))) {
    const readmePath = path.join(dir, 'README.md');
    const current = fs.readFileSync(readmePath, 'utf8');
    if (current.includes(ctx.readmeLineReplace.from) && !current.includes(ctx.readmeLineReplace.to)) {
      fs.writeFileSync(readmePath, current.replace(ctx.readmeLineReplace.from, ctx.readmeLineReplace.to));
      ctx.readmesRefreshed.push(relPosix(root, readmePath));
    }
  }
}

/**
 * Create (idempotently) the project-level `otto.local/` folder and the
 * app-type `otto.local.<app-type>/` folder inside each role slot.
 * Renames a legacy `<role>/otto.local/` folder when the new name is free.
 *
 * @param {string} repoRoot
 * @param {{ dryRun?: boolean }} [opts]
 * @returns {{ created: string[], existing: string[], renamed: {from: string, to: string}[], readmesRefreshed: string[], dirs: string[] }}
 *          Paths are repo-relative (POSIX separators).
 */
export function scaffoldLocalKnowledge(repoRoot, opts = {}) {
  const root = path.resolve(repoRoot);
  const dryRun = opts.dryRun === true;
  const ctx = {
    dryRun,
    created: [],
    existing: [],
    renamed: [],
    readmesRefreshed: [],
  };

  ensureKnowledgeDir(root, PROJECT_LOCAL_DIR, {
    ...ctx,
    readme: seedProjectReadme(),
    index: seedProjectIndex(),
    scopeLabel: 'project (repo-root otto.local)',
  });

  for (const role of LOCAL_KNOWLEDGE_ROLES) {
    const dirName = roleLocalDirName(role);
    const rel = `${role}/${dirName}`;
    const readmeLineReplace = role === 'server'
      ? {
        from: '- `commands/` — command notes for this app type (installable slash commands stay in `.otto/commands/` via `/otto-local-tool`)',
        to: commandsLayoutBullet('server'),
      }
      : null;
    ensureKnowledgeDir(root, rel, {
      ...ctx,
      legacyRel: `${role}/${LEGACY_ROLE_LOCAL_DIR}`,
      readme: seedRoleReadme(role),
      legacyReadme: legacyRoleReadme(role),
      readmeLineReplace,
      index: seedRoleIndex(role),
      legacyIndexHeading: `# otto.local — ${role} · Topic Index`,
      nextIndexHeading: `# ${dirName} — ${role} · Topic Index`,
      scopeLabel: `${role} (${dirName})`,
    });
  }

  ensureMeetingsOutput(root, ctx);

  return {
    created: ctx.created,
    existing: ctx.existing,
    renamed: ctx.renamed,
    readmesRefreshed: ctx.readmesRefreshed,
    dirs: localKnowledgeDirs(),
  };
}

/**
 * Repo-relative paths of the project-level and app-type local-knowledge
 * folders (no filesystem writes). Used by `otto_describe_stack`.
 */
export function localKnowledgeDirs() {
  return [
    PROJECT_LOCAL_DIR,
    ...LOCAL_KNOWLEDGE_ROLES.map((role) => `${role}/${roleLocalDirName(role)}`),
  ];
}
