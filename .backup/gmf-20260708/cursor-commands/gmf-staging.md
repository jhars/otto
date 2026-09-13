---
description: Reference to the staging instance of the application (AWS/cloud hosting)
---

Reference to the **staging instance** of the application. Use when you need to orient to staging deployment context, work with the staging server, or discuss AWS or other cloud hosts used for hosting the staging environment.

## What This Command Is

`/gmf-staging` is a **reference command** that orients the agent to the staging deployment. It loads context about the staging server (typically AWS EC2, RDS, or other cloud infrastructure) and helps with tasks that target or affect the staging environment.

## When to Use

- **Staging deployment work** — Deploying, configuring, or troubleshooting the staging server
- **Staging database access** — Running migrations, seed scripts, or queries against staging (via SSH tunnel)
- **Staging-specific debugging** — Investigating issues that only occur on staging
- **Sync workflows** — Pushing data or files to the staging server (e.g. scraped data, config)
- **Environment setup** — Understanding staging env vars (`DB_*_STAGING`), SSH tunnels, host names

## When to Use a More Specific Command

- **Debugging staging issues** → `/gmf-debug` or `/gmf-debug-server` (with staging context)
- **Running migrations on staging** → `/gmf-migrate-approve` (with staging DB context)
- **General server development** → `/gmf-server` (local server context)

## Key Concepts

- **Staging typically runs on AWS** (EC2 for app server, RDS for database)
- **SSH tunnel** is usually required to reach the staging RDS (not publicly accessible)
- **Environment variables** — `DB_*_STAGING` and `NODE_ENV=staging` control staging vs local
- **`--staging` flag** — Many scripts accept `--staging` to target the staging database

## Relevant Documentation

- `<server-root>/README.md` — Server deployment, migrations
- `webApps/<webapp-name>/POPULATE-STATS-STEPS.md` — Staging SSH tunnel, DB access, sync workflows (for <webapp-name>)
- `resources/docs/REMOTE_LOGS_STRATEGY_JH.md` — Debugging patterns when investigating staging issues

## Workflow

1. Agent loads staging-relevant docs (server README, remote logs strategy)
2. User describes what they need (deploy, debug, seed, sync, etc.)
3. Agent proceeds with staging-specific context (tunnels, env vars, host references)
