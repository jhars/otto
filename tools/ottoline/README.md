# ottoline

A terminal-first **unified agent console** for Otto projects. One command line blends three surfaces:

- **AI agents** — Cursor agents (via `@cursor/sdk`) and an external **Claude** agent (your Anthropic API key), behind one identical control surface (model picker + effort / max-mode / streaming / context).
- **A text editor** — a built-in buffer with friendly auto-pairing of quotes/brackets, bracket matching, selection, and copy/cut/paste.
- **A shell** — one-off `!cmd` runs plus a drop-to-`$SHELL` mode.

File references in responses become **keyboard-selectable links that open the exact file:line in the running Cursor IDE**.

It lives inside the otto repo at `tools/ottoline/` and reaches the `otto-engine` MCP server by relative path, so both agents can call otto's `otto_*` tools inside your project.

## Getting started

Running `ottoline` in a terminal prints a getting-started guide (`:guide` reprints it). The same steps are in [`GETTING_STARTED.md`](GETTING_STARTED.md).

1. Connect the session to a Cursor project with `:connect` (or start it as `ottoline /path/to/project`, then `:connect`).
2. When the status line says **properly connected**, open the standalone window from this directory:

```bash
npm run app:dev
```

Pass the project you connected: `OTTOLINE_PROJECT=/path/to/project npm run app:dev`.

That window is a separate graphical app. Its title is `OttoLine — <project>` when the Cursor project connection is in place, and `OttoLine — not connected` when the window is up but the connection is not.

> **Design direction.** OttoLine is being evolved into a standalone, multi-window agent console
> (terminal + native desktop + web) driven by one standardized JSON protocol, with a headless
> JavaScript core and compartmentalized per-app sessions. See
> [`root/docs/OTTO_OTTOLINE_ARCHITECTURE.md`](../../root/docs/OTTO_OTTOLINE_ARCHITECTURE.md)
> (core + protocol + OS/location-agnostic LLM runtime model) and
> [`root/docs/OTTO_OTTOLINE_NATIVE_UI.md`](../../root/docs/OTTO_OTTOLINE_NATIVE_UI.md)
> (the native Swift frontend spec). The sections below describe today's terminal TUI.

## Install

```bash
cd /Users/newmac/dev/otto/tools/ottoline
npm install          # also builds dist/ via the prepare script
npm run build        # (if you skipped prepare)
npm link             # puts `ottoline` on your PATH
```

Then, from any Otto project:

```bash
ottoline             # runs against the current directory
ottoline /path/to/project
```

Or double-click `launcher/ottoline.command` in Finder.

## Keys / API

Set these in your shell or in `~/.config/ottoline/config.json` (see `.env.example`):

- `ANTHROPIC_API_KEY` — enables the Claude agent.
- `CURSOR_API_KEY` — enables Cursor agents.
- `OTTO_HOME` — optional override for the otto repo location (engine lookup).

Providers with no key are simply hidden from the model picker.

## Using it

The prompt is in **Agent mode** by default — type and press Enter to send to the selected model.

Commands (type on the prompt):

| Command | What it does |
| --- | --- |
| `:guide` | Getting started: connect a Cursor project, then open the desktop window |
| `:connect` | Pick a local Otto project (type to filter). Opens it in Cursor; in the desktop window it also switches the window to that project |
| `:connect <path>` | Connect a specific folder directly |
| `:help` | List all commands |
| `:model` | Open the unified model picker (Cursor + Claude) |
| `:edit <file>` | Open a file in the editor |
| `:sh` | Drop to an interactive `$SHELL` |
| `:allow-shell` | Toggle whether the Claude agent may run shell commands |
| `:effort low\|medium\|high` | Reasoning effort / Claude thinking budget |
| `:max` | Toggle large-context (Cursor max mode) |
| `:stream` | Toggle streaming output |
| `:context add <path>` / `:context clear` | Attach files/dirs to the turn |
| `:copy` | Copy the last response to the clipboard |
| `:links` | List detected open-in-Cursor links |
| `:shortcuts` (`:keys`) | List every keyboard shortcut for the command line (editing, selection, navigation) |
| `:clear` | Clear the transcript |
| `:quit` | Exit |

Inline:

- `!<cmd>` — run a one-off shell command.
- `Tab` / `Ctrl+O` — select / open a detected file link in Cursor (Enter also opens when the prompt is empty).
- `Esc` — drop a highlight, cancel a running turn, or clear the prompt.

### Command-line editing & selection

The prompt behaves like a familiar single-line text editor. Run `:shortcuts` any time for the full list.

- **Move:** `←` / `→` move by character; `Ctrl+A` / `Ctrl+E` jump to line start / end; `↑` / `↓` walk prompt history.
- **Highlight:** `Shift+←` / `Shift+→` grow the selection by character; `Shift+Ctrl+A` / `Shift+Ctrl+E` select to the line start / end; in the desktop window `⌘⇧←` / `⌘⇧→` also select to the line start / end; `Ctrl+L` highlights the whole current line.
- **Act on a highlight:** typing or pasting replaces it; `Backspace` / `Delete` remove it; `Ctrl+C` copies it (and clears the line when nothing is selected); `Ctrl+X` cuts it.
- **Esc** drops the highlight first, then clears the line on a second press.

### Editor mode

- Auto-pairs `"` `'` `` ` `` `()` `{}` `[]`; typing a closing char skips over an existing one; backspace deletes empty pairs.
- `Ctrl+S` save · `Ctrl+W` save & exit · `Esc` exit (double-Esc discards unsaved).
- `Ctrl+Space` set mark, then move to select · `Ctrl+C`/`Ctrl+X` copy/cut selection · `Ctrl+Y` paste.
- **Case transforms** (Sublime-style chord): `Ctrl+K` then `U` upper-cases the selection, `Ctrl+K` then `L` lower-cases it. (Terminals can't receive `⌘`, so this is the terminal equivalent of `⌘K ⌘U` / `⌘K ⌘L`.)
- `Ctrl+K` then `Ctrl+K` cuts the current line (the `Ctrl+K` chord leader replaces the old single-key cut-line).
- Paste is inserted literally (no auto-pairing); bracketed-paste is handled.

## Desktop shell — free use of ⌘ / ⌘⇧

A hosted terminal never forwards the ⌘ key to a program (the emulator/OS own it, and the TTY byte model has no ⌘ encoding). After the terminal session says **properly connected**, run ottoline inside the **desktop shell** in [`desktop/`](desktop/): an Electron window that runs the exact same TUI inside `xterm.js` + `node-pty`, so the window owns real key events. ⌘ chords are delivered to the TUI over a dedicated **control socket** (not the TTY), so typing/output stay clean. The window title confirms the connection (`OttoLine — <project>` or `OttoLine — not connected`). See [`GETTING_STARTED.md`](GETTING_STARTED.md).

```bash
cd /Users/newmac/dev/otto/tools/ottoline
npm run app:install   # installs desktop deps + rebuilds node-pty for Electron's ABI
npm run app:dev       # builds the TUI, then launches the Electron window
```

> `node-pty` is a native module and must match Electron's ABI. `app:install` runs `@electron/rebuild` for it; if you install `desktop/` manually, run `npm run rebuild` there afterward.

Desktop shortcuts (owned by the app, so the terminal never swallows them):

| Shortcut | Action |
| --- | --- |
| `⌘⇧U` | UPPERCASE the editor selection |
| `⌘⇧L` | lowercase the editor selection |
| `⌘K` then `U` / `L` | same case transforms (Sublime-style chord) |
| `⌘S` | save the file in the editor |
| `⌘C` / `⌘X` | copy the terminal selection to the clipboard |
| `⌘V` | paste the clipboard (as a bracketed paste) |
| `⌘⇧C` | copy the last agent response (agent mode) |
| `⌘⇧K` | clear the transcript (agent mode) |
| `⌘⇧←` | highlight from the caret to the start of the command line |
| `⌘⇧→` | highlight from the caret to the end of the command line |

The control channel is dormant for plain `ottoline` in a normal terminal (it only activates when the desktop shell sets `OTTOLINE_CTRL_SOCK`), so terminal use is unchanged. Adding a new ⌘ shortcut is a one-liner on each side: a menu/`sendVkey` entry in [`desktop/src/main/index.ts`](desktop/src/main/index.ts) and a `controlBus` case in the editor/app.

## How the agents integrate

- **Cursor** runs locally against your project `cwd` via `@cursor/sdk` (`Agent.create` / `agent.send`), streaming into the shared transcript. The otto-engine is attached as an inline MCP server. Models come from `Cursor.models.list()`.
- **Claude** runs through the Anthropic Messages API with a custom tool-use loop: it can `read_file` / `write_file` / `edit_file` / `list_dir` (confined to the project root), `run_shell` (only when `:allow-shell` is on), and call every `otto_*` tool over MCP.

Both are selectable from the same picker; the router dispatches each turn to whichever provider owns the chosen model.

## Attachments (experimental, inbound)

OttoLine can take input from external apps — **Microsoft Teams**, **Atlassian Bitbucket** — and turn it into an agent turn against the connected project, the same way Cursor Cloud Agents accept `@cursor` from Slack / GitHub. The difference: the event is delivered straight into a local OttoLine turn (the "tube"), not a cloud dispatcher.

**This is inbound-only in v1.** An external message that `@`-mentions OttoLine (`@otto` / `@ottoline`) becomes a prompt (plus any referenced files as context) and runs through the exact same `router.send` path as keyboard input, tagged in the transcript with a source badge like `[teams]`.

How it flows:

```
external event → ingest socket (NDJSON) → adapter.normalize() → agent turn → connected project
```

- **Ingest socket.** A dormant Unix-domain socket, modeled on the desktop control socket: it does nothing unless a path is set, so normal use is unaffected. Enable it by exporting `OTTOLINE_INGEST_SOCK` (or set `settings.attachments.socketPath` in `.otto/ottoline.json`). Each line written to it is one JSON `AttachmentEvent`.
- **Adapters.** One normalizer per source in [`src/attachments/adapters/`](src/attachments/adapters/): `mock` (pass-through, for testing), `teams` (Bot Framework `message` Activity), `bitbucket` (`pullrequest:comment_created` payload). Teams/Bitbucket are **normalizers only** here — the real webhook receivers + OAuth/identity live in a later phase (see the `receiverStub` notes in each adapter).

Config (non-secret) in `.otto/ottoline.json`:

```json
{ "settings": { "attachments": { "socketPath": "/tmp/ottoline-ingest.sock", "sources": ["mock", "teams", "bitbucket"] } } }
```

Provider credentials (future Teams Bot App secret, Bitbucket OAuth secret) follow API-key rules — env or `~/.config/ottoline/config.json`, **never** the project.

Try it end-to-end with the dev CLI:

```bash
OTTOLINE_INGEST_SOCK=/tmp/ottoline-ingest.sock npm run dev
```

```bash
node scripts/send-attachment.mjs --sock /tmp/ottoline-ingest.sock --text "add a Todo model to the server"
```

Simulate a Teams mention (dropped unless it mentions OttoLine):

```bash
node scripts/send-attachment.mjs --sock /tmp/ottoline-ingest.sock --source teams --actor "Jane" --text "@otto scaffold a Todo feature"
```

## Development

```bash
npm run dev          # run from source with tsx
npm run typecheck    # tsc --noEmit
npm run selfcheck    # engine MCP + dev tools + text-model/link checks (no API key needed)
npm run build        # bundle to dist/ with tsup
```

## Notes / limits

- The Cursor SDK is in public beta; model lists and parameters may evolve.
- There is no public API to remote-control Cursor's in-IDE chat panel; integration is programmatic via the SDK. Open-in-Cursor links use the `cursor` CLI (`cursor --goto`) with a `cursor://file/...` fallback.
- Clickable OSC 8 terminal hyperlinks are intentionally not used (the keyboard-selectable links work in every terminal).
- Requires an interactive TTY and Node >= 18.
