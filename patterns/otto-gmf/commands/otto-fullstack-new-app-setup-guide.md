---
description: Guide for setting up a brand-new GMF full-stack application
---

# otto-fullstack-new-app-setup-guide (otto-gmf)

Pattern-specific command: end-to-end setup for a new GMF full-stack app (GraphQL server +
React Native/Expo client + Postgres/Sequelize). Only available under **otto-gmf**.

## Steps
1. Create the repo taxonomy: `client/`, `server/`, `webApps/`, and an `otto.config.json` with `activePattern: otto-gmf`.
2. Scaffold the server (Apollo + Sequelize) and client (Expo) from `patterns/otto-gmf/templates/`.
3. Install otto commands + MCP wiring: `tools/otto-install.sh <repo>`.
4. Verify with `otto-context`, then build the first feature with `otto-fullstack`.

## Context
Load `patterns/otto-gmf/docs/GMF_FULLSTACK_WORKFLOW.md` and `GMF_STACK_EXAMPLE.md`.

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md`.
