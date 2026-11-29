# Continue.dev prompts

Otto command procedures stay in `root/commands/` (and pattern, project-local, admin, and
app-pointer sources). `tools/resolve-commands.js` resolves that set into
`<repo>/.cursor/commands/<name>.md`. The same run installs Continue.dev prompts that
**link** to those files. The procedure is not copied into a second body.

The template in this folder is the only framework file for that install. Do not add one
prompt per command under `root/commands/`.

## Where sync writes

`<repo>/.continue/prompts/<name>.md`

Continue 2.0 reads `.continue/prompts` (`.md` and `.prompt`) and registers each file as
a slash command. The front-matter `name` is the command, so `/otto` runs
`.continue/prompts/otto.md`.

Open the Otto project folder itself as the VS Code workspace, then reload the window.

## Link rule

Each prompt tells Continue to read and follow `.cursor/commands/<name>.md` before any
other step, and to stop if that file is missing so the user can run `/otto-sync`.

Front matter includes `otto-managed: continue-prompt`. Sync overwrites those files and
deletes Otto-managed prompts whose command is no longer installed. A prompt with no
Otto marker is left alone.

## What gets a prompt

The same set written to `.cursor/commands/`. In an application project that is
the registry, pattern commands, `<repo>/.otto/commands/`, application pointer
commands, and user-type commands (`/otto-usertype-<CallName> (<Kind>)` from
`otto.local/information/user-types/`). In the Otto toolkit repository the set
is only registry commands with `toolkit: true`, plus `otto.admin/commands/`.
Pattern commands such as `/otto-ios`, project-local `.otto/commands/`,
application pointers, and user-type commands are not installed there.
Project-local commands are installed into an application repo only. They are
never copied to `root/commands/`, `root/agents/continue/`, or the registry.

## Template tokens

`prompt-template.md` uses:

- `{{COMMAND}}` — slash name in the body
- `{{PROMPT_NAME}}` — YAML-quoted front-matter `name`
- `{{DESCRIPTION}}` — YAML-quoted description from the resolved command, at most 1024 characters
- `{{COMMAND_PATH}}` — `.cursor/commands/<name>.md`
