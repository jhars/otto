# otto Dashboard

A dependency-light localhost dashboard that describes the whole otto system for a
project: every app + database (local and remote), their live status, engine logs
and errors, and a data-transactions placeholder.

> Data-first: the current focus is surfacing real data with graphical placeholders.
> Visual/layout polish is intentionally deferred.

## Launch

```bash
otto dashboard                 # serves http://localhost:4599
otto dashboard --port 5000     # custom port
otto dashboard /path/to/repo   # point at a specific project
otto dashboard --no-open       # don't auto-open the browser
```

Or directly: `node dashboard/server.js [repoRoot] [--port N]`
(env: `OTTO_DASHBOARD_PORT`).

## What it shows

Three tabs:

- **System** — a grid of cards, one per app (every folder in each slot, not
  just the first), showing stack-app role, tech, purpose, relationships, any
  app-local database, directory, and configured local/remote endpoints, each
  with an on/off/connected dot. Engine logs (SSE of `<repo>/.otto/events.log`)
  and the data-transactions placeholder sit on this tab.
- **Architecture Diagram** — graphical view of the **same**
  `networkArchitecture` written when the tech stack is defined (`otto detect`
  / `otto init`): prose summary, SVG of the cataloged Mermaid flowchart
  (apps, request edges, local DBs), example API requests, and the Mermaid
  source. It does not invent a second architecture model.
- **Figma** — the connection the agent uses. Cloud token + file URL, and a
  local design-file name/path (the file open in Figma Desktop). Shows whether
  design→code and code→design are automatic for `client` and `webApps`.

## Endpoints (`dashboard/server.js`)

| Route | Returns |
| --- | --- |
| `GET /api/system` | Apps from `otto.config.json` (`apps` merged with `detected.roles.*.apps` so every folder appears), enriched with stack-app role, purpose, relationships, app-local databases, and tech; plus `networkArchitecture` (summary, example requests, Mermaid). |
| `GET /api/status` | Probes each app: **TCP connect** for `status.local` (host/port), **HTTP GET** for `status.remote` (url + healthPath). Returns `on` / `connected` / `off` / `unknown`. |
| `GET /api/logs` | **Server-Sent Events**: replays recent history from `.otto/events.log`, then streams new lines as they are appended. |
| `GET /api/transactions` | Placeholder JSON feed (`placeholder: true`, empty `transactions`). |
| `GET /api/design` | Figma link status. Token is reported as present/masked only. Includes plugin install, recent `UIDesign/` files, and mapper tier per role. |
| `POST /api/design/cloud` | Save a file URL and, if sent, the access token. |
| `POST /api/design/local` | Save the local design-file label and path. |
| `POST /api/design/test` | Check the token against `api.figma.com/v1/me` and, when a URL is saved, fetch file metadata. The response never includes the token. |

## Where the data comes from

- **Apps + endpoints:** `otto init` writes fixed local defaults into `otto.config.json`
  under `apps.<role>[] = { name, dir, kind, status: { local?, remote? } }`
  (server `:4000`, Expo `:8081`, Vite `:5173` / Angular `:4200`, Postgres `:5432`).
  Edit the config to change hosts/ports or add remotes.
- **Status:** live probes at request time (nothing is cached server-side).
- **Logs:** the engine writes structured events via
  `root/engine/src/util/eventLog.js` → `.otto/events.log` (newline-delimited JSON).
- **Figma:** `<repo>/.otto/design-link.json` holds the cloud URL and the local
  file pointer (no secrets). The token is `<repo>/.otto/figma.token` (gitignored)
  or `FIGMA_API_TOKEN`. MCP tools read those files, so a link saved here is the
  link Cursor uses. `.fig` binaries are not parsed.

## Status semantics

| State | Meaning |
| --- | --- |
| `on` | Local TCP port accepted a connection. |
| `connected` | Remote HTTP health check responded (< 500). |
| `off` | Configured endpoint did not respond. |
| `unknown` | No endpoint configured for that app. |

## Notes / future work

- Real data-transaction capture (currently a placeholder).
- Historical status timelines.
- Auth/remote hosting (the dashboard is localhost-only by design).
