# Claude Code agent in VS Code

The slash commands installed for Cline and Continue.dev are the same set the
Claude Code agent in VS Code runs. Procedures stay in `.cursor/commands/<name>.md`.
Claude receives a skill that links to that file. It does not get a second copy of
the procedure.

Contract and template: `root/agents/claude/`. Installer: `tools/resolve-commands.js`,
which `/otto-sync` already runs. Pointer script: `tools/claude-agent.js`.

## What the agent can invoke

After the script runs, the Claude Code panel lists one slash command per resolved
Otto command. The skill directory name is the command:

| Installed file | Slash command |
| --- | --- |
| `<repo>/.claude/skills/otto-plan/SKILL.md` | `/otto-plan` |
| `<repo>/.claude/skills/otto/SKILL.md` | `/otto` |
| `<repo>/.claude/skills/otto-usertype-David/SKILL.md` | `/otto-usertype-David` |

The text after the command is the prompt (`/otto-plan add a profile photo`). The
skill passes that text through and then follows `.cursor/commands/<name>.md`.

`disable-model-invocation: true` is set on every generated skill. The commands
show in the `/` menu. Claude does not run them unless you invoke them, and their
descriptions stay out of the always-on context.

An application project receives the registry, the active pattern, project-local
commands, application pointer commands, and user-type commands. The Otto toolkit
repository receives only registry commands marked `toolkit: true`, plus
`otto.admin/commands/`. Project-local commands are never copied into
`root/agents/claude/` or this doc.

## Point the agent at the script

The script refreshes the same install `/otto-sync` writes, then prints the
absolute project path on stdout. Status text goes to stderr, so the path is the
only line on stdout.

From the Otto framework root (`ottoHome`), one command:

```bash
node tools/claude-agent.js --repo <repo>
```

`<repo>` is the Otto project whose slash commands you want. For this toolkit
checkout, `<repo>` is the checkout that contains `root/` and `tools/`.

Then, in the Claude Code panel in VS Code:

1. Open `<repo>` as the workspace, or start the panel in that folder. The skills
   under `<repo>/.claude/skills/` load with the session.
2. When the panel is already open in a different folder, type `/add-dir` and
   pass the path the script printed. That loads `<repo>/.claude/skills/`.
   A `permissions.additionalDirectories` entry does not load skills.
3. When `.claude/skills/` was created during the current session, type
   `/reload-skills`. A session that starts after the directory exists loads the
   skills on its own. Claude Code watches that directory for later edits.
4. Type `/` and run a command, for example `/otto-framework`.

You can also name `tools/claude-agent.js` in the Claude Code panel and tell the
agent to run it. The script is the pointer. The skills it writes are the slash
commands.

## What sync writes

`/otto-sync` and `tools/claude-agent.js` both run `tools/resolve-commands.js`.
When `--out` is `<repo>/.cursor/commands`, that run writes:

- `.cursor/commands/<name>.md` — the procedure
- `.clinerules/workflows/<name>.md` and `.cline/` — Cline
- `.continue/prompts/<name>.md` — Continue.dev
- `.claude/skills/<name>/SKILL.md` — Claude Code

Sync overwrites an Otto-managed skill and deletes one whose command is gone. A
skill folder with any file besides the generated `SKILL.md` is left in place. A
skill with no `otto-managed: claude-skill` marker is left alone.

## If a command is missing from the menu

- The workspace root Claude Code is using is not `<repo>`. Multi-root windows
  load skills from the active root. Open `<repo>`, or `/add-dir` that path.
- The session started before `.claude/skills/` existed. Run `/reload-skills`.
- The name contains `<`, `>`, a colon, or a control character. Resolve skips
  that slug and prints the reason on stderr.
- The procedure file is missing. The skill stops and tells you to run
  `/otto-sync`.
