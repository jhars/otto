# otto CLI

The `otto` command makes otto behave like a development framework from your terminal.
It dispatches to setup, dashboard, detection, and install subcommands.

## Installing the `otto` command

From this repo (`otto/`):

```bash
npm link                       # registers the `otto` bin globally
# or, if npm link isn't usable:
bash tools/install-otto-cli.sh # tries npm link, falls back to a PATH symlink
bash tools/install-otto-cli.sh --symlink --dir ~/.local/bin  # force a target dir
```

Verify: `otto help`.

## Subcommands

| Command | What it does |
| --- | --- |
| `otto init [dir] [--yes]` | Interactive project setup (see below). Terminal command. |
| `otto link <role> <path>` | Symlink a pre-existing folder into a role slot without moving code (see below). |
| `otto dashboard [dir] [--port N]` | Launch the localhost system dashboard (`OTTO_DASHBOARD.md`). |
| `otto detect [dir] [--write]` | Signature-based stack auto-detection (`OTTO_STACK_DETECTION.md`). |
| `otto install [dir] [pattern]` | Resolve + install otto commands + MCP wiring into a repo. |
| `otto create <dir> [--yes]` | Alias of `otto init`. |
| `otto help` | Usage. |

## `otto init` — project setup

A terminal command (not an AI chat command) that mirrors the classic setup flow,
adapted to the otto taxonomy + engine. It is deterministic for prompts and
scaffolding, but **engine/agent-assisted**: it runs stack detection to suggest a
pattern and emits `SETUP_PLAN.md` as a hand-off the Cursor agent continues from.

### Prompts
1. Project directory + name + description
2. **Tech Stack:** (CODE — morphable label for the code pattern)
   - Choose a pre-existing tech stack **CODE** (e.g. `GMF` — detection can suggest)
   - Create a new one (scaffolds `patterns/<id>` + stamps `code` / `aliases`)
   - None — start a new project without a stack
   - I will add project folders to the server/client/webapp directories and you can auto-detect
3. **Git mode** (`universal` / `per-app` / `linked`) — chosen once, up front, because it
   shapes the project structure. `linked` = the project is assembled from pre-existing
   repos, so the role prompts below ask for existing folders to link (`OTTO_GIT_MODES.md`).
4. Project type (fullstack / mobile+server / webapp / server+db) — skipped for auto-detect
5. Per role:
   - `universal` / `per-app`: **link a pre-existing folder** (enter a path) **or** scaffold a new one (enter a directory name).
   - `linked`: enter the path to the pre-existing repo to link (blank = skip that role).
   Linked folders are symlinked in — the original code and its `.git` stay put. Skipped for auto-detect (empty slots).
6. Database (type + name) — attached to the **primary app folder** (server, else
   webApp, else client). Every server, webApp, and client folder may also have
   its own database; detection records those on the app.

Local dashboard endpoints are **not** prompted; init writes fixed defaults into `apps.*.status`
(server `:4000` + `/health`, Expo `:8081`, Vite `:5173` / Angular `:4200`, Postgres `:5432`).
Edit `otto.config.json` to change them.

### Actions
1. Writes `otto.config.json` (roles, `git.mode`, `apps` + default status endpoints, `activePattern` / `stackCode` when chosen).
2. Runs `tools/otto-install.sh` when a CODE is chosen → resolves commands + ensures the `otto-engine` MCP server. For none / auto-detect: wires MCP only; install commands later.
3. Writes a `/<folder-name>` application pointer command for each app in `server/`, `client/`, and `webApps/`.
4. Writes `.cursor/hooks.json` with pattern `^/otto-.*` → the otto context injector.
5. Links any pre-existing folders in place (symlink) and scaffolds the remaining role folders from `patterns/<pattern>/templates` (or empty stubs / empty slots).
6. Applies the chosen git mode.
7. Emits `SETUP_PLAN.md` (agent hand-off summarizing stack + next steps).

### Non-interactive
Pass `--yes` (`-y`) to accept defaults. Any flag overrides its prompt:

```bash
otto init my-app --yes
otto init . --code GMF --type fullstack --git-mode per-app --yes
otto init . --stack-mode autodetect --yes
otto init api --type server --database postgresql --db-name shop_dev --yes
# linked: assemble a project from pre-existing repos (each keeps its own git)
otto init . --code GMF --type fullstack --git-mode linked \
  --link-server ~/dev/legacy-api --link-webapp ~/dev/admin --yes
```

Flags: `--name --description --pattern|--code|--stack --stack-mode --type --server
--client --webapp --link-server --link-client --link-webapp --database --db-name
--git-mode --skip-install --no-git --yes`.

`--stack-mode` values: `existing` | `create` | `none` | `autodetect`.
`--git-mode` values: `universal` | `per-app` | `linked`.

The `--link-<role>` flags point a role slot at a pre-existing folder instead of
scaffolding a new one; the slot name defaults to the target's basename (override
with `--server` / `--client` / `--webapp`):

```bash
otto init . --code GMF --link-server ~/dev/legacy-api --link-webapp ~/dev/admin --yes
```

## `otto link` — link a pre-existing folder into a role slot

For initial setup with **pre-existing repos**, `otto link` makes an existing folder
appear under a role slot **without moving or copying it**. It creates a filesystem
symlink (`server/<name>` → `/abs/path/to/repo`), so the original code and its `.git`
stay exactly where they are — no remotes or history to re-define.

```bash
otto link server ~/dev/legacy-api            # → server/legacy-api  (symlink)
otto link webapp ~/dev/admin --name admin    # → webApps/admin      (symlink)
otto link client ../mobile --project ./my-app --force
```

Roles: `server` | `client` | `webApps` (aliases: `webapp`, `web`). It:

1. Creates the symlink in the role slot (refuses to clobber a real directory; `--force`
   replaces an existing symlink).
2. Records the slot in `otto.config.json` under `roles.<role>` and as an `apps.<role>`
   entry with `link: { target, external: true }`.
3. Adds the linked dir to the root `.gitignore` so a universal root repo doesn't swallow it.
4. Refreshes application pointer commands so `/<folder-name>` targets the linked app.

Because a linked folder is a self-owned repo, otto never runs `git init` inside it and
never writes a `.gitignore` into it (see `OTTO_GIT_MODES.md`). Run `otto detect . --write`
afterward to (re)detect the stack across the now-populated role slots.

## How the CLI relates to the engine

The `otto` CLI is the **setup/ops** surface (terminal). The **MCP engine**
(`root/engine`) is the **build** surface (agent/chat) — `otto init` wires the engine
into a project so `/otto-*` chat commands drive stack-neutral tools that the active
adapter turns into concrete code.
