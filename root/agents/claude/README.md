# Claude Code skills

Otto command procedures stay in `root/commands/` (and pattern, project-local, admin, and
app-pointer sources). `tools/resolve-commands.js` resolves that set into
`<repo>/.cursor/commands/<name>.md`. The same run installs Claude Code skills that
**link** to those files. The procedure is not copied into a second body.

The template in this folder is the only framework file for that install. Do not add one
skill per command under `root/commands/` or under this folder.

The script an agent is pointed at is `tools/claude-agent.js`. The process is
`root/docs/OTTO_CLAUDE_AGENT.md`.

## Where sync writes

`<repo>/.claude/skills/<name>/SKILL.md`

Claude Code in VS Code reads that directory. The skill directory name is the slash
command, so `/otto` runs `.claude/skills/otto/SKILL.md`. A file at
`.claude/commands/<name>.md` is the older form of the same mechanism. Otto installs
the skill form so each command can stay user-invoked.

`disable-model-invocation: true` keeps the description out of the always-on context.
The user types the slash command. Claude does not run it on its own.

Open the Otto project folder itself as the VS Code workspace, then start a new Claude
Code session (or run `/reload-skills` when that skills directory was created during
the current session). If the Claude Code panel was opened in a different folder,
point it at `tools/claude-agent.js` and then `/add-dir` the project path the script
prints. `permissions.additionalDirectories` grants file access only and does not
load these skills.

## Link rule

Each skill tells Claude to read and follow `.cursor/commands/<name>.md` before any
other step, and to stop if that file is missing so the user can run `/otto-sync`.
The rest of the user's message is `$ARGUMENTS`.

Front matter includes `metadata.otto-managed: claude-skill`. Sync overwrites those
files and deletes Otto-managed skill folders whose command is no longer installed.
A skill folder that contains anything besides the generated `SKILL.md` is left in
place. A file with no Otto marker is left alone.

## What gets a skill

The same set written to `.cursor/commands/`. In an application project that is
the registry, pattern commands, `<repo>/.otto/commands/`, application pointer
commands, and user-type commands (`/otto-usertype-<CallName> (<Kind>)` from
`otto.local/information/user-types/`). In the Otto toolkit repository the set
is only registry commands with `toolkit: true`, plus `otto.admin/commands/`.
Pattern commands such as `/otto-ios`, project-local `.otto/commands/`,
application pointers, and user-type commands are not installed there.
Project-local commands are installed into an application repo only. They are
never copied to `root/commands/`, `root/agents/claude/`, or the registry.

Claude Code accepts the directory name as typed, including a capital call name
(`otto-usertype-David` → `/otto-usertype-David`). The written form still includes
the kind: `/otto-usertype-David (Developer)`. A name Claude Code refuses (`<`,
`>`, a colon, or a control character) is skipped.

## Template tokens

`skill-template.md` uses:

- `{{COMMAND}}` — slash name in the body
- `{{SKILL_NAME}}` — YAML skill name (quoted when it is not lowercase letters, digits, and hyphens)
- `{{DESCRIPTION}}` — YAML-quoted description from the resolved command, at most 1024 characters
- `{{COMMAND_PATH}}` — `.cursor/commands/<name>.md`
