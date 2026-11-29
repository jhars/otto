# GitHub Copilot prompts

Otto command procedures stay in `root/commands/` (and pattern, project-local, admin, and
app-pointer sources). `tools/resolve-commands.js` resolves that set into
`<repo>/.cursor/commands/<name>.md`. The same run installs GitHub Copilot prompt files
that **link** to those files. The procedure is not copied into a second body.

The templates in this folder are the only framework files for that install. Do not add
one prompt per command under `root/commands/`.

## Why `.copilot/` and not `.github/`

Copilot's default locations are `.github/prompts/` and the single repo-wide
`.github/copilot-instructions.md`. Otto keeps `.github/` reserved for the GitHub remote
service and installs under `.copilot/` instead. Copilot does not scan arbitrary folders,
so the install also registers the custom folders in `<repo>/.vscode/settings.json`:

```jsonc
{
  "chat.promptFilesLocations":       { ".copilot/prompts": true },
  "chat.instructionsFilesLocations": { ".copilot/instructions": true }
}
```

Because the single always-on `.github/copilot-instructions.md` cannot be relocated, the
repo-wide pointer is installed as a scoped instructions file with `applyTo: "**"` at
`.copilot/instructions/otto.instructions.md` — same always-applied effect, from inside
`.copilot/`.

## Where sync writes

- `<repo>/.copilot/prompts/<name>.prompt.md` — one per resolved command. Copilot uses the
  file name (without `.prompt.md`) as the slash command, so `/otto` runs
  `.copilot/prompts/otto.prompt.md`.
- `<repo>/.copilot/instructions/otto.instructions.md` — the toolkit pointer, applied to
  every file.
- `<repo>/.vscode/settings.json` — the two location keys above, merged.

Open the Otto project folder itself as the VS Code workspace, then reload the window.

## Settings merge is conservative

Sync creates `.vscode/settings.json` when it is absent, and merges the two location keys
into a strict-JSON file while preserving every other key. If `settings.json` contains
comments (JSONC) or does not parse, sync does **not** rewrite it — it prints the two keys
to add by hand, so a hand-tuned settings file is never clobbered.

## Link rule

Each prompt tells Copilot to read and follow `.cursor/commands/<name>.md` before any
other step, and to stop if that file is missing so the user can run `/otto-sync`.

Prompt bodies carry `otto-managed: copilot-prompt` and the instructions file carries
`otto-managed: copilot-instructions`. Sync overwrites those files and deletes
Otto-managed prompts whose command is no longer installed. A file with no Otto marker is
left alone.

## What gets a prompt

The same set written to `.cursor/commands/` (registry, pattern, project-local,
application-pointer, and user-type commands in an application project; `toolkit: true`
plus `otto.admin/commands/` in the toolkit repository).

## Template tokens

`prompt-template.md` uses:

- `{{COMMAND}}` — slash name in the body
- `{{DESCRIPTION}}` — description from the resolved command, at most 1024 characters
- `{{COMMAND_PATH}}` — `.cursor/commands/<name>.md`

`instructions-template.md` is static (no tokens).
