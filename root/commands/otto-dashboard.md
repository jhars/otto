---
description: TERMINAL command — run `otto dashboard` to launch the localhost system dashboard
---

# otto-dashboard

> ⌨️ **This is a terminal command, not an AI chat command.** Run it in your shell:
>
> ```bash
> otto dashboard                 # serves http://localhost:4599
> otto dashboard --port 5000     # custom port
> otto dashboard /path/to/repo   # point at a specific project
> ```

**Active stack:** {{STACK_SUMMARY}}

Launches a dependency-light localhost dashboard that describes the whole otto system:

- A **system chart** of every app in each role slot (not just the first), with
  purpose, relationships, any app-local database, plus local/remote status.
- A **logs panel** that live-tails engine events + errors from `.otto/events.log` (SSE).
- A **transactions panel** (data-transaction feed) — placeholder for now.

## Endpoints (served by `dashboard/server.js`)
- `GET /api/system` — apps/databases from `otto.config.json` + adapter `describe()`
- `GET /api/status` — probes local ports (TCP) + remote URLs (HTTP) → on/off/connected
- `GET /api/logs` — Server-Sent Events stream of `.otto/events.log`
- `GET /api/transactions` — placeholder feed

## If the user types `/otto-dashboard` in chat
Explain it runs in the terminal and show the commands above.

## Context loaded for this command
{{DOCS_LIST}}
