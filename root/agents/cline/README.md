# Cline slash commands

Otto command procedures stay in `root/commands/` (and pattern, project-local, admin, and
app-pointer sources). `tools/resolve-commands.js` resolves that set into
`<repo>/.cursor/commands/<name>.md`. The same run installs Cline slash commands that
**link** to those files. The procedure is not copied into a second body.

Templates in this folder are the only framework files for that install. Do not add one
workflow per command under `root/commands/`.

## Where sync writes

| Path | Slash command |
| --- | --- |
| `<repo>/.clinerules/workflows/<name>.md` | `/<name>.md` in VS Code Cline (the folder that extension reads) |
| `<repo>/.cline/workflows/<name>.md` | same workflow for Cline versions that read `.cline/workflows` |
| `<repo>/.cline/skills/<name>/SKILL.md` | `/<name>` when the slug is a Cline skill name |

`<name>` is the installed command slug (`otto`, `otto-plan`, an app-folder pointer, and
so on). The skill `name` field matches the skill directory exactly. Cline skill names
must be lowercase letters, numbers, and hyphens, at most 64 characters. A slug that
fails that rule still gets a workflow file; the skill is skipped.

Open the Otto project folder itself as the VS Code workspace, then reload the window.
In current VS Code Cline, type the workflow as `/otto.md`.

## Terminal starting config

`auto-approval.json` is the Cline auto-approve object for a first setup. Reads and workspace edits are on. Safe commands are on. All commands, browser, MCP, and files outside the workspace are off. Max requests is 20. Notifications are on.

`terminal-safety.md` is installed to `<repo>/.clinerules/terminal-safety.md` on sync. Cline loads that file as a project rule. It cannot be a single `.clinerules` file, because workflows already live in `.clinerules/workflows/`.

## Link rule

Each stub tells Cline to read and follow `.cursor/commands/<name>.md` before any other
step, and to stop if that file is missing so the user can run `/otto-sync`.

Workflow front matter includes `otto-managed: cline-workflow`. Skill ownership is
`metadata.otto-managed: cline-skill`, because Cline rejects any other front-matter key.
Sync overwrites those files and deletes Otto-managed workflows and skill folders whose
command is no longer installed. A skill folder that contains anything besides the
generated `SKILL.md` is left in place. A file with no Otto marker is left alone.

## What gets a stub

The same set written to `.cursor/commands/`. In an application project that is
the registry, pattern commands, `<repo>/.otto/commands/`, application pointer
commands, and user-type commands (`/otto-usertype-<CallName> (<Kind>)` from
`otto.local/information/user-types/`). In the Otto toolkit repository the set
is only registry commands with `toolkit: true`, plus `otto.admin/commands/`.
Pattern commands such as `/otto-ios`, project-local `.otto/commands/`,
application pointers, and user-type commands are not installed there.
Project-local commands are installed into an application repo only. They are
never copied to `root/commands/`, `root/agents/cline/`, or the registry.

## Template tokens

`workflow-template.md` and `skill-template.md` use:

- `{{COMMAND}}` — slash name
- `{{SKILL_NAME}}` — YAML-quoted skill name (skill template only)
- `{{DESCRIPTION}}` — YAML-quoted description from the resolved command, at most 1024 characters
- `{{COMMAND_PATH}}` — `.cursor/commands/<name>.md`
