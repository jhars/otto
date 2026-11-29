# Getting started (terminal mode)

OttoLine still starts as a terminal application. When you run it, the first screen is a short copy of this guide. `:guide` prints that screen again.

The standalone graphical window is a separate step. You connect a Cursor project first. When the terminal says **properly connected**, `npm run app:dev` opens that window outside the terminal.

## 1. Run the terminal app

From the project you want OttoLine to use:

```bash
cd /path/to/your/project
ottoline
```

Or point it at a project from anywhere:

```bash
ottoline /path/to/your/project
```

The session binds to that directory. It walks upward until it finds `otto.config.json` and uses that folder as the project. The first screen shows the project name and path it actually bound.

You need an interactive terminal and Node 18 or newer.

## 2. Connect to a Cursor project

Connecting means two things at once:

- The **Cursor application** has this project open.
- OttoLine has a **Cursor agent key**, so it can run Cursor agents in that project.

### Cursor application

In Cursor, open the Command Palette and run **Shell Command: Install 'cursor' command in PATH**.

Then, at the OttoLine prompt:

```text
:connect
```

OttoLine lists every Otto project on this machine (every folder with an `otto.config.json`). This session's project comes first. Type to filter by name or path, move with ↑/↓, and press Enter. Esc cancels.

- Choosing this session's project opens it in Cursor and completes the connection.
- In the **desktop window**, choosing another project opens it in Cursor and switches the window to it. The console restarts on that project, and the title changes to `OttoLine — <project>`.
- In a **terminal**, choosing another project opens it in Cursor. The session stays on its own project and prints the command to relaunch on the other one.

The scan covers `~/dev`, `~/Developer`, `~/Projects`, `~/projects`, `~/code`, `~/Code`, `~/src`, `~/repos`, `~/workspace`, `~/Documents`, and `~/Desktop`, four folders deep. It skips hidden folders and `node_modules`. To search other places, set `OTTOLINE_PROJECT_ROOTS` to a colon-separated list of folders before launching.

`:connect uni` opens the picker already filtered to `uni`. A real path connects that folder directly:

```text
:connect /path/to/other/project
```

In a terminal session, bind a new session to another project with:

```bash
ottoline /path/to/other/project
```

Then run `:connect` again in that session.

From a normal shell, the same open is `otto open /path/to/your/project`.

### Cursor agent key

Create a key at <https://cursor.com/dashboard/integrations>.

```bash
export CURSOR_API_KEY=your_key
```

Or store it in `~/.config/ottoline/config.json`. Keys stay out of the project:

```json
{
  "apiKeys": {
    "cursor": "your_key"
  }
}
```

Quit OttoLine and start it again after you set the key or install the shell command. A running session keeps the environment it started with.

`ANTHROPIC_API_KEY` is optional. It adds the Claude agent. It is not part of the Cursor project connection.

## 3. Properly connected

The terminal says **properly connected** when all of these are true:

1. The project directory exists.
2. The Cursor application can be reached (`cursor` on your PATH, or Cursor.app on macOS).
3. `CURSOR_API_KEY` is set.
4. `:connect` opened this session's project in Cursor.

Until then the first screen stays on **Getting started · terminal mode** and the status line says to run `:connect`. Fix the row it marks (Cursor, key, or a failed open) and run `:connect` again.

`:guide` reprints the screen. Ctrl+K clears it.

## 4. Launch the standalone window

When the terminal says properly connected, open a **second** terminal. The first one can keep running. From the OttoLine package (the in-app guide prints this path for your install):

```bash
cd /path/to/otto/tools/ottoline
npm run app:install
OTTOLINE_PROJECT=/path/to/your/project npm run app:dev
```

- `npm run app:install` is the first time only. It installs the desktop dependencies and rebuilds `node-pty` for Electron.
- `npm run app:dev` builds the terminal UI, then opens an Electron window **outside** the terminal.
- `OTTOLINE_PROJECT` must be the same directory you connected. If you leave it unset, the window uses the Otto repo that contains `tools/ottoline`.

Run that command from a terminal so the window inherits your `PATH` (so `cursor` resolves) and your API keys.

`:quit` or `exit` leaves the terminal session. The desktop window is its own process.

## 5. Confirm the graphical window

`npm run app:dev` is the graphical interface prepared for OttoLine today: its own window, the same console inside it, and macOS shortcuts (⌘) that a hosted terminal does not deliver. The later native Swift client is specified in `root/docs/OTTO_OTTOLINE_NATIVE_UI.md`. It is not this window.

Check the window against this table:

| What you see | Meaning |
| --- | --- |
| Title `OttoLine — <project>` | The window is up and the session is properly connected: project directory, Cursor application reachable, agent key set. |
| First line `Desktop window · properly connected` | The same confirmation, inside the window. |
| Title `OttoLine — not connected` | The graphical window is running, and the Cursor project connection is incomplete. The first screen lists the missing piece (Cursor application, agent key, or project directory). |

A window titled `OttoLine — <project>` is ready for a prompt. `:help` lists commands. File links in replies still open in the Cursor application (`Tab` to select, Ctrl+O to open).

To move this window to a different Otto project, type `:connect` in it and choose the project. You do not need to relaunch.

If the title is `OttoLine — not connected`, fix whatever the first screen lists as missing (the Cursor shell command or the agent key), then launch `npm run app:dev` again. Restarting is needed because the window reads the key and `PATH` only when it starts.
