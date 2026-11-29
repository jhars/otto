---
description: TERMINAL command — run `otto open` to open this otto project in a Cursor IDE window
---

# otto-open

> ⌨️ **This is a terminal command, not an AI chat command.** Run it in your shell:
>
> ```bash
> otto open                 # open the current otto project in a new Cursor window
> otto open /path/to/repo   # open a specific project
> otto open --reuse         # reuse the current window instead of opening a new one
> ```

**Active stack:** {{STACK_SUMMARY}}

Opens the current otto project in a Cursor IDE window directly from the terminal.

## What it does
- Resolves the **project root** by walking up for `otto.config.json` (falls back to the
  given/current directory when none is found).
- Prefers the `cursor` shell command (`cursor <repoRoot>`); passes `--reuse-window`
  when `--reuse` / `-r` is given.
- Falls back to the OS app launcher when the `cursor` CLI isn't installed
  (`open -a Cursor` on macOS, `start cursor` on Windows, `xdg-open` on Linux).

## Prerequisite
Install the `cursor` shell command for the smoothest experience:
Cursor → Command Palette → **"Install 'cursor' command"**. Without it, `otto open`
still tries to launch the Cursor app via the OS.

## If the user types `/otto-open` in chat
Explain it runs in the terminal and show the commands above.

## Context loaded for this command
{{DOCS_LIST}}
