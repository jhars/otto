# GMF Command → Documentation Mapping

This document shows what documentation each `/gmf-*` command auto-loads through the hook system.

## Quick Reference Table

| Command                 | Docs Loaded | Priority      | Use For                                      |
| ----------------------- | ----------- | ------------- | -------------------------------------------- |
| `/gmf-plan`             | 6           | CRITICAL→HIGH | Planning new features or modifications       |
| `/gmf-build-plan`       | 3           | CRITICAL→HIGH | Execute a saved build plan                   |
| `/gmf-fullstack`        | 5           | CRITICAL→HIGH | Building full-stack features (server→client) |
| `/gmf-server`           | 4           | CRITICAL→HIGH | Reference to main GMF server app             |
| `/gmf-server-new`       | 4           | CRITICAL→HIGH | Creating new server code                     |
| `/gmf-server-update`    | 5           | CRITICAL→HIGH | Updating existing server code                |
| `/gmf-client-new`       | 4           | CRITICAL→HIGH | Creating new client code                     |
| `/gmf-client-ui-update` | 3           | CRITICAL→HIGH | Updating client UI                           |
| `/gmf-client-chore`     | 3           | HIGH          | Client maintenance tasks                     |
| `/gmf-debug`            | 4           | CRITICAL→HIGH | Debugging fullstack issues                   |
| `/gmf-design`           | 3           | CRITICAL→HIGH | Figma design workflows                       |
| `/gmf-preflight-check`  | 3           | CRITICAL→HIGH | Environment cleanup                          |
| `/gmf-migrate-approve`  | 4           | CRITICAL      | Approving migrations                         |
| `/gmf-KB`               | 4           | CRITICAL→HIGH | Add/update universal GMF Knowledge Base      |
| `/gmf-tooling`          | 3           | CRITICAL→HIGH | Working on GMF tool system                   |
| `/gmf-staging`          | 3           | CRITICAL→HIGH | Staging instance / AWS deployment context    |
| `/gmf-fullstack-chore`  | 3           | CRITICAL→HIGH | Minor cross-layer changes                    |

## Detailed Mapping

### /gmf-plan

**Purpose:** Enter plan mode for comprehensive feature planning

**CRITICAL Docs:**

- LAX_DB_RELATIONSHIP_DIAGRAM.md
- gql-mcp-fullstack-code-designer/README.md
- REMOTE_LOGS_STRATEGY_JH.md

**HIGH Docs:**

- server/laxAPI-05/README.md
- client/laxFan/README.md
- resources/docs/README.md

---

### /gmf-build-plan

**Purpose:** Execute a saved build plan from resources/active-build-plans/

**Accepts Argument:** filename or description to match against active build plans

**CRITICAL Docs:**

- resources/active-build-plans/README.md

**HIGH Docs:**

- gql-mcp-fullstack-code-designer/README.md
- resources/docs/README.md

---

### /gmf-fullstack

**Purpose:** Build or update a full-stack data-pipeline feature

**CRITICAL Docs:**

- GMF_FULLSTACK_WORKFLOW.md
- LAX_DB_RELATIONSHIP_DIAGRAM.md

**HIGH Docs:**

- GMF_STACK_EXAMPLE.md
- server/laxAPI-05/README.md
- client/laxFan/README.md

---

### /gmf-server-new

**Purpose:** Create new server-side code

**CRITICAL Docs:**

- LAX_DB_RELATIONSHIP_DIAGRAM.md
- SEQUELIZE_RELATIONSHIP_ALIAS_CONVENTIONS.md
- gql-mcp-fullstack-code-designer/README.md

**HIGH Docs:**

- server/laxAPI-05/README.md
- REMOTE_LOGS_STRATEGY_JH.md

---

### /gmf-server-update

**Purpose:** Update existing server code

**CRITICAL Docs:**

- LAX_DB_RELATIONSHIP_DIAGRAM.md
- SEQUELIZE_RELATIONSHIP_ALIAS_CONVENTIONS.md
- server/laxAPI-05/README.md

**HIGH Docs:**

- REMOTE_LOGS_STRATEGY_JH.md
- gql-mcp-fullstack-code-designer/README.md

---

### /gmf-server

**Purpose:** Reference to the main GMF app on the server (server/laxAPI-05)

**CRITICAL Docs:**

- server/laxAPI-05/README.md

**HIGH Docs:**

- LAX_DB_RELATIONSHIP_DIAGRAM.md
- SEQUELIZE_RELATIONSHIP_ALIAS_CONVENTIONS.md
- gql-mcp-fullstack-code-designer/README.md

---

### /gmf-client-new

**Purpose:** Create new client-side code

**CRITICAL Docs:**

- gql-mcp-fullstack-code-designer/README.md
- FIGMA_EXPORT_LEARNINGS.md

**HIGH Docs:**

- CLIENT_STYLE_RULES_TABLE.md
- client/laxFan/README.md
- UIDesign/docs/README.md

---

### /gmf-client-ui-update

**Purpose:** Update existing client UI code

**CRITICAL Docs:**

- client/laxFan/README.md

**HIGH Docs:**

- CLIENT_STYLE_RULES_TABLE.md
- FIGMA_EXPORT_LEARNINGS.md
- gql-mcp-fullstack-code-designer/README.md

---

### /gmf-client-chore

**Purpose:** Client-side maintenance tasks

**HIGH Docs:**

- client/laxFan/README.md
- CLIENT_STYLE_RULES_TABLE.md
- resources/docs/README.md

---

### /gmf-debug

**Purpose:** Debug fullstack issues

**CRITICAL Docs:**

- REMOTE_LOGS_STRATEGY_JH.md
- PREFLIGHT_CHECK_LEARNINGS.md

**HIGH Docs:**

- LAX_DB_RELATIONSHIP_DIAGRAM.md
- gql-mcp-fullstack-code-designer/README.md

---

### /gmf-design

**Purpose:** Figma design-to-code or code-to-design workflows

**CRITICAL Docs:**

- FIGMA_EXPORT_LEARNINGS.md
- UIDesign/docs/README.md

**HIGH Docs:**

- gql-mcp-fullstack-code-designer/README.md
- client/laxFan/README.md

---

### /gmf-preflight-check

**Purpose:** Clean up development environment

**CRITICAL Docs:**

- PREFLIGHT_CHECK_LEARNINGS.md
- DATABASE_ADAPTERS.md

**HIGH Docs:**

- CLIENT_DATA_CLEANERS_JH.md

---

### /gmf-migrate-approve

**Purpose:** Approve and run database migrations

**CRITICAL Docs:**

- LAX_DB_RELATIONSHIP_DIAGRAM.md
- SEQUELIZE_RELATIONSHIP_ALIAS_CONVENTIONS.md
- PREFLIGHT_CHECK_LEARNINGS.md
- DATABASE_ADAPTERS.md

---

### /gmf-KB

**Purpose:** Add or update universal GMF Knowledge Base documentation

**CRITICAL Docs:**

- docs/kb/README.md
- GMF_CODING_VOCABULARY.md
- GMF_CONTEXT_INDEX.md

**HIGH Docs:**

- gql-mcp-fullstack-code-designer/README.md

---

### /gmf-tooling

**Purpose:** Work on the GMF tool system itself

**CRITICAL Docs:**

- gql-mcp-fullstack-code-designer/README.md
- PREFLIGHT_CHECK_LEARNINGS.md
- DATABASE_ADAPTERS.md

**HIGH Docs:**

- REMOTE_LOGS_STRATEGY_JH.md

---

### /gmf-staging

**Purpose:** Reference to the staging instance of the application (AWS or other cloud host)

**CRITICAL Docs:**

- server/laxAPI-05/README.md

**HIGH Docs:**

- REMOTE_LOGS_STRATEGY_JH.md
- webApps/stat-line-manager/POPULATE-STATS-STEPS.md

---

### /gmf-fullstack-chore

**Purpose:** Minor cross-layer changes

**CRITICAL Docs:**

- GMF_FULLSTACK_WORKFLOW.md
- GMF_CODING_VOCABULARY.md

**HIGH Docs:**

- server/laxAPI-05/README.md
- client/laxFan/README.md

---

## How the Hook Works

```
User Input: /gmf-fullstack
    ↓
Hook detects /gmf-* pattern
    ↓
Lookup command in GMF_COMMANDS.json
    ↓
Extract command mapping from GMF_CONTEXT_INDEX.md
    ↓
Find CRITICAL docs:
  • GMF_FULLSTACK_WORKFLOW.md
  • LAX_DB_RELATIONSHIP_DIAGRAM.md
    ↓
Find HIGH docs:
  • GMF_STACK_EXAMPLE.md
  • server/laxAPI-05/README.md
  • client/laxFan/README.md
    ↓
Load all 5 docs into context
    ↓
Ready for task execution
```

## Testing

To see what docs are loaded for any command:

```bash
# Test /gmf-fullstack
bash resources/gql-mcp-fullstack-code-designer/scripts/gmf-hook.sh "/gmf-fullstack"

# Test /gmf-server-new
bash resources/gql-mcp-fullstack-code-designer/scripts/gmf-hook.sh "/gmf-server-new"

# Test /gmf-client-new
bash resources/gql-mcp-fullstack-code-designer/scripts/gmf-hook.sh "/gmf-client-new"
```

## Doc File Locations

CRITICAL and HIGH priority docs are stored in:

- `resources/docs/` (app-specific)
- `resources/gql-mcp-fullstack-code-designer/docs/` (GMF tool docs)
- Root directories (README files)

The hook system automatically searches these locations.

---

See `QUICK_START.md` for integration instructions.
