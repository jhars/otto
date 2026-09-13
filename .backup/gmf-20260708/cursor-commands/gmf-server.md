---
description: Reference to the main GMF app on the server (server/laxAPI-05)
---

Reference to the main GMF app on the server. Use when you need to orient to server context or work in `server/laxAPI-05`.

## What This Command Is

`/gmf-server` is a **reference command** that loads server context and orients the agent to the main GMF server application. It does not specify new vs update—use for general server work or when the task will become clear through conversation.

## When to Use

- **Quick orientation** — "I'm working on the server" without specifying `/gmf-server-new` or `/gmf-server-update`
- **General server context** — Load server docs and understand the GraphQL API structure
- **Uncertain task type** — Start with server context, then proceed to `/gmf-server-new` or `/gmf-server-update` as needed

## When to Use a More Specific Command

- **Creating new code** → `/gmf-server-new` (tables, models, resolvers from scratch)
- **Modifying existing code** → `/gmf-server-update` (add columns, change resolvers)
- **Debugging server issues** → `/gmf-debug-server`

## Main Server App Location

```
server/laxAPI-05/
```

## Key Directories

- `server/laxAPI-05/src/graphql/` — GraphQL types, resolvers, schema
- `server/laxAPI-05/src/models/` — Sequelize models
- `server/laxAPI-05/database/migrations/` — Database migrations

## Workflow

1. Agent loads server context (README, DB diagrams, conventions)
2. User describes what they need
3. Agent proceeds with the task or suggests `/gmf-server-new` or `/gmf-server-update` if appropriate
