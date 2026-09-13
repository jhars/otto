# GMF Context Index

This index maps GMF commands to their relevant documentation, ensuring all changes pass through the "filter" of accumulated project knowledge.

**Last Updated:** January 7, 2026 (Reorganized GMF docs/scripts/commands into gql-mcp-fullstack-code-designer extension)

---

## How to Use This Index

When a `/gmf-*` command is invoked:

1. Read this index file first
2. Load **CRITICAL** priority docs into context before planning/executing
3. Reference **HIGH** priority docs for implementation details
4. Keep **REFERENCE** priority docs available for edge cases

---

## Command Mappings

### /gmf-plan

Use when planning new features or modifications. Requires comprehensive context.

| Priority  | Document                                    | Purpose                                                                                     |
| --------- | ------------------------------------------- | ------------------------------------------------------------------------------------------- |
| CRITICAL  | `LAX_DB_RELATIONSHIP_DIAGRAM.md`            | All model relationships, foreign keys, aliases - essential for understanding data structure |
| CRITICAL  | `gql-mcp-fullstack-code-designer/README.md` | GMF tool capabilities, available generators, workflow steps                                 |
| CRITICAL  | `REMOTE_LOGS_STRATEGY_JH.md`                | Established debugging patterns, resolver logging conventions                                |
| HIGH      | `<server-root>/README.md`                | Server setup, migration patterns, deployment process                                        |
| HIGH      | `<client-root>/README.md`                   | Client architecture, deployment, API URLs                                                   |
| HIGH      | `resources/docs/README.md`                  | Development setup, codegen workflow                                                         |
| REFERENCE | `PREFLIGHT_CHECK_LEARNINGS.md`              | Port configurations, process patterns                                                       |
| REFERENCE | `DATABASE_ADAPTERS.md`                      | Database connection patterns                                                                |

**Pre-Plan Checklist:**

- [ ] Check existing model relationships in LAX_DB_RELATIONSHIP_DIAGRAM.md
- [ ] Review established resolver patterns in REMOTE_LOGS_STRATEGY_JH.md
- [ ] Verify GMF tool capabilities match requirements
- [ ] Identify affected tables and their relationships
- [ ] Consider impact on existing data

---

### /gmf-migrate-approve

Use when approving database migrations. Requires strict relationship awareness.

| Priority  | Document                                      | Purpose                                                        |
| --------- | --------------------------------------------- | -------------------------------------------------------------- |
| CRITICAL  | `LAX_DB_RELATIONSHIP_DIAGRAM.md`              | Relationship constraints, foreign keys - prevent orphaned data |
| CRITICAL  | `SEQUELIZE_RELATIONSHIP_ALIAS_CONVENTIONS.md` | Verify alias casing in model associations                      |
| CRITICAL  | `PREFLIGHT_CHECK_LEARNINGS.md`                | Database state handling, port configs                          |
| CRITICAL  | `DATABASE_ADAPTERS.md`                        | Database adapter status detection                              |
| HIGH      | `<server-root>/README.md`                  | Migration commands, Sequelize patterns                         |
| REFERENCE | `gql-mcp-fullstack-code-designer/README.md`   | Migration generator details                                    |

**Pre-Migrate Checklist:**

- [ ] Verify migration respects existing foreign key relationships
- [ ] Check for cascading impacts on dependent tables (see relationship diagram)
- [ ] **Verify any new relationship aliases follow casing conventions (belongsTo=lowercase, hasMany=PascalCase or lowercase for core, hasOne=lowercase/camelCase)**
- [ ] Confirm rollback strategy (down migration works correctly)
- [ ] Verify column types match related tables (UUID vs Int foreign keys)
- [ ] Consider existing data migration if altering columns

---

### /gmf-debug

Use when debugging fullstack issues. Requires understanding of tracing patterns.

| Priority  | Document                                    | Purpose                                                                |
| --------- | ------------------------------------------- | ---------------------------------------------------------------------- |
| CRITICAL  | `REMOTE_LOGS_STRATEGY_JH.md`                | Fullstack debugging patterns, traceId correlation, hypothesis workflow |
| CRITICAL  | `PREFLIGHT_CHECK_LEARNINGS.md`              | Port configurations, process patterns, troubleshooting                 |
| HIGH      | `LAX_DB_RELATIONSHIP_DIAGRAM.md`            | Data flow understanding for query debugging                            |
| HIGH      | `gql-mcp-fullstack-code-designer/README.md` | Session state, error recovery tools                                    |
| REFERENCE | `CLIENT_DATA_CLEANERS_JH.md`                | Simulator/emulator cleanup                                             |
| REFERENCE | `DATABASE_ADAPTERS.md`                      | Database status detection, hung detection                              |

**Debug Workflow:**

1. Generate 3-5 specific hypotheses about the bug location
2. Add targeted logging using `// #region gmf-debug` markers
3. Include traceId for client-server correlation
4. Analyze logs to CONFIRM/REJECT each hypothesis
5. Fix only when evidence provides 100% confidence
6. Remove debug instrumentation using region markers

---

### /gmf-staging

Use when working with the staging instance of the application (AWS or other cloud host for the staging server).

| Priority | Document                                            | Purpose                                              |
| -------- | --------------------------------------------------- | ---------------------------------------------------- |
| CRITICAL | `<server-root>/README.md`                        | Server setup, deployment, migrations                 |
| HIGH     | `REMOTE_LOGS_STRATEGY_JH.md`                        | Debugging patterns when investigating staging issues |
| HIGH     | `webApps/<webapp-name>/POPULATE-STATS-STEPS.md` | Staging SSH tunnel, DB access, sync workflows        |

**When to Use:**

- Staging deployment work (deploy, configure, troubleshoot)
- Staging database access (migrations, seeds, queries via SSH tunnel)
- Staging-specific debugging
- Sync workflows (pushing data/files to staging server)
- Environment setup (DB\_\*\_STAGING vars, SSH tunnels, host references)

---

### /gmf-devOps

Use when deploying mobile clients (iOS/Android), server, or webApps to app stores or hosting environments.

| Priority  | Document                       | Purpose                                              |
| --------- | ------------------------------ | ---------------------------------------------------- |
| CRITICAL  | `<client-root>/README.md`     | Client deployment commands, EAS config, store submission |
| HIGH      | `<server-root>/README.md`  | Server deployment instructions                       |
| HIGH      | `REMOTE_LOGS_STRATEGY_JH.md`  | Debugging patterns for deployment issues             |
| REFERENCE | `resources/docs/README.md`    | Development setup reference                          |

**When to Use:**

- Building iOS/Android binaries (EAS Build, local Gradle/Xcode)
- Submitting to App Store (TestFlight) or Google Play Store
- Deploying webApps via EAS hosting
- Deploying server to AWS/cloud
- Troubleshooting failed builds or submissions
- Version bumping and release management

**Pre-Deploy Checklist:**

- [ ] All code changes committed and pushed
- [ ] Environment variables set correctly for target environment
- [ ] Version/build number incremented
- [ ] Server deployed first if API changes needed by new client version
- [ ] Signing certificates/provisioning profiles valid (iOS)
- [ ] Keystore and service account key available (Android)

---

### /gmf-KB

Use when adding or updating **universal** GMF Knowledge Base documentation (not app-specific feature work).

| Priority  | Document                         | Purpose                                              |
| --------- | -------------------------------- | ---------------------------------------------------- |
| CRITICAL  | `docs/kb/README.md`              | KB index; where new articles are registered          |
| CRITICAL  | `GMF_CODING_VOCABULARY.md`       | Terminology; extend when introducing new GMF terms   |
| CRITICAL  | `GMF_CONTEXT_INDEX.md`           | Wire new KB docs to `/gmf-*` auto-load lists         |
| HIGH      | `gql-mcp-fullstack-code-designer/README.md` | GMF architecture reference              |

**Behavior:** Runs the KB Question Wizard when content is incomplete, then writes or updates files under `docs/kb/` (and `docs/kb/toolkits/` for multi-step setup guides). Updates `docs/kb/README.md` index. Updates this index and `COMMAND_REGISTRY.json` when a KB article should auto-load for specific commands.

**Not for:** Changing command definitions or hooks — use `/gmf-tooling`. App/domain docs — use `resources/docs/`.

---

### /gmf-tooling

Use when modifying the GMF tool system itself.

| Priority  | Document                                    | Purpose                                        |
| --------- | ------------------------------------------- | ---------------------------------------------- |
| CRITICAL  | `gql-mcp-fullstack-code-designer/README.md` | Current tool architecture, MCP tools reference |
| CRITICAL  | `PREFLIGHT_CHECK_LEARNINGS.md`              | Existing preflight patterns                    |
| CRITICAL  | `DATABASE_ADAPTERS.md`                      | Database abstraction layer                     |
| HIGH      | `REMOTE_LOGS_STRATEGY_JH.md`                | GMF debug extension documentation              |
| HIGH      | `SCRAPER_DATA_NORMALIZATION.md`             | Data scraper normalization standards           |
| REFERENCE | `resources/docs/README.md`                  | Documentation structure                        |

**Pre-Tooling Checklist:**

- [ ] Understand existing GMF command behaviors
- [ ] Ensure consistency with established patterns
- [ ] Update documentation after changes
- [ ] Update this index if new commands are added

---

### /gmf-design (Figma Integration)

Use when working with Figma design-to-code or code-to-design workflows.

| Priority  | Document                                    | Purpose                                                  |
| --------- | ------------------------------------------- | -------------------------------------------------------- |
| CRITICAL  | `FIGMA_EXPORT_LEARNINGS.md`                 | Figma export patterns, lessons learned                   |
| CRITICAL  | `UIDesign/docs/README.md`                   | Complete design workflow documentation                   |
| HIGH      | `gql-mcp-fullstack-code-designer/README.md` | Figma tools reference (gql_set_figma, gql_extract_figma) |
| HIGH      | `<client-root>/README.md`                   | React Native component patterns                          |
| REFERENCE | `UIDesign/figma-plugin/README.md`           | Figma plugin installation                                |
| REFERENCE | `CLIENT_STYLE_RULES_TABLE.md`               | _If generating RN component with styles from Figma_      |

---

### /gmf-preflight-check

Use when cleaning up development environment.

| Priority  | Document                       | Purpose                                              |
| --------- | ------------------------------ | ---------------------------------------------------- |
| CRITICAL  | `PREFLIGHT_CHECK_LEARNINGS.md` | All port configs, process patterns, cleanup commands |
| CRITICAL  | `DATABASE_ADAPTERS.md`         | Database status detection, hung handling             |
| HIGH      | `CLIENT_DATA_CLEANERS_JH.md`   | iOS/Android simulator cleanup                        |
| REFERENCE | `resources/docs/README.md`     | Development setup reference                          |

---

### /gmf-fullstack

Use when building OR updating a full-stack query/mutation feature from server to client.

| Priority  | Document                         | Purpose                                           |
| --------- | -------------------------------- | ------------------------------------------------- |
| CRITICAL  | `GMF_FULLSTACK_WORKFLOW.md`      | 7-step creation process AND 4-step update process |
| CRITICAL  | `LAX_DB_RELATIONSHIP_DIAGRAM.md` | Understand data relationships for queries         |
| HIGH      | `GMF_STACK_EXAMPLE.md`           | Complete implementation example                   |
| HIGH      | `<server-root>/README.md`     | Server patterns, resolver conventions             |
| HIGH      | `<client-root>/README.md`        | Client hook patterns                              |
| REFERENCE | `CENTRALIZED_TYPE_SYSTEM.md`     | Type flow via codegen                             |
| REFERENCE | `CLIENT_STYLE_RULES_TABLE.md`    | _If creating RN component with styles_            |

**New Feature Checklist:**

- [ ] Server is running (required for codegen)
- [ ] Understand what data needs to be fetched/modified
- [ ] Present plan in plan mode before implementing
- [ ] Follow the 7-step process in order

**Update Feature Checklist:**

- [ ] Trace data flow: UI → component → hook → query → resolver
- [ ] Identify gap (missing includes, missing query fields, missing wiring)
- [ ] Reuse existing helpers if available (DRY principle)
- [ ] Follow the 4-step update process

---

### /gmf-fullstack-chore

Use when making minor cross-layer changes that need fullstack context but aren't full data-pipeline work.

| Priority  | Document                      | Purpose                                         |
| --------- | ----------------------------- | ----------------------------------------------- |
| CRITICAL  | `GMF_FULLSTACK_WORKFLOW.md`   | Understand the data-pipeline structure          |
| CRITICAL  | `GMF_CODING_VOCABULARY.md`    | Data-pipeline definition, when to use chore     |
| HIGH      | `<server-root>/README.md`  | Server patterns if server changes needed        |
| HIGH      | `<client-root>/README.md`     | Client patterns if client changes needed        |
| REFERENCE | `CENTRALIZED_TYPE_SYSTEM.md`  | Type flow via codegen                           |
| REFERENCE | `CLIENT_STYLE_RULES_TABLE.md` | _If creating/updating RN component with styles_ |

**When to Use:**

- Adding a field to an existing query (no new resolver logic)
- Renaming a field across server and client
- Fixing type mismatches between layers
- Updating enums/constants used in both layers
- Wiring existing data to components

**When to Use /gmf-fullstack Instead:**

- Building new data-pipelines (new queries with resolver logic)
- Adding new relationships/includes to resolvers
- Creating new hooks with full skip logic

---

### /gmf-client-new

Use when creating NEW client-side code (React Native components, screens, hooks, features).

| Priority  | Document                                    | Purpose                                        |
| --------- | ------------------------------------------- | ---------------------------------------------- |
| CRITICAL  | `gql-mcp-fullstack-code-designer/README.md` | GMF tool capabilities, gql_start_feature usage |
| CRITICAL  | `FIGMA_EXPORT_LEARNINGS.md`                 | Design extraction patterns for new components  |
| HIGH      | `CLIENT_STYLE_RULES_TABLE.md`               | _If creating RN component with styles_         |
| HIGH      | `<client-root>/README.md`                   | Client architecture, component patterns        |
| HIGH      | `UIDesign/docs/README.md`                   | Figma integration workflows                    |
| REFERENCE | `resources/docs/README.md`                  | Development setup, codegen workflow            |

**Pre-Build Checklist:**

- [ ] Determine code type (component, screen, hook, navigation, API)
- [ ] **Reference CLIENT_STYLE_RULES_TABLE.md for style file placement**
- [ ] Gather design specs or Figma URL if available
- [ ] Identify data requirements (GraphQL queries/mutations needed)
- [ ] Review existing similar components for patterns
- [ ] Present plan and wait for approval before generating

---

### /gmf-server-new

Use when creating NEW server-side code (database tables, models, GraphQL types/resolvers).

| Priority  | Document                                      | Purpose                                         |
| --------- | --------------------------------------------- | ----------------------------------------------- |
| CRITICAL  | `LAX_DB_RELATIONSHIP_DIAGRAM.md`              | Existing schema, foreign keys, relationships    |
| CRITICAL  | `SEQUELIZE_RELATIONSHIP_ALIAS_CONVENTIONS.md` | Alias casing rules for belongsTo/hasMany/hasOne |
| CRITICAL  | `gql-mcp-fullstack-code-designer/README.md`   | GMF tool capabilities, schema building workflow |
| HIGH      | `<server-root>/README.md`                  | Server setup, migration patterns                |
| HIGH      | `REMOTE_LOGS_STRATEGY_JH.md`                  | Resolver logging conventions                    |
| REFERENCE | `resources/docs/README.md`                    | Development setup, codegen workflow             |

**Pre-Build Checklist:**

- [ ] Determine code type (new table/model, new resolver, new query/mutation)
- [ ] Define fields with types and constraints
- [ ] Check foreign key references against LAX_DB_RELATIONSHIP_DIAGRAM.md
- [ ] **Verify relationship alias casing per SEQUELIZE_RELATIONSHIP_ALIAS_CONVENTIONS.md**
- [ ] Determine if hasMany relationships are "core domain" (lowercase) or standard (PascalCase)
- [ ] Present migration plan - NEVER auto-run migrations
- [ ] Wait for /gmf-migrate-approve before executing migrations

---

### /gmf-client-ui-update

Use when UPDATING existing client UI code in <client-root>.

| Priority  | Document                                    | Purpose                                |
| --------- | ------------------------------------------- | -------------------------------------- |
| CRITICAL  | `<client-root>/README.md`                   | Client architecture understanding      |
| HIGH      | `CLIENT_STYLE_RULES_TABLE.md`               | _If updating RN component with styles_ |
| HIGH      | `FIGMA_EXPORT_LEARNINGS.md`                 | Design extraction for visual updates   |
| HIGH      | `gql-mcp-fullstack-code-designer/README.md` | Codegen workflow for type updates      |
| REFERENCE | `UIDesign/docs/README.md`                   | Figma integration if needed            |

**Pre-Update Checklist:**

- [ ] Identify component(s) to update
- [ ] Read existing component code first
- [ ] **Check style imports against CLIENT_STYLE_RULES_TABLE.md for code smells**
- [ ] Check for Figma designs if updating visuals
- [ ] Identify data dependencies (queries, hooks) that might need updates
- [ ] Present change summary with before/after impact
- [ ] Run codegen if GraphQL types changed

---

### /gmf-client-chore

Use when performing client-side maintenance tasks in <client-root>.

| Priority  | Document                                    | Purpose                               |
| --------- | ------------------------------------------- | ------------------------------------- |
| HIGH      | `<client-root>/README.md`                   | Client architecture understanding     |
| HIGH      | `CLIENT_STYLE_RULES_TABLE.md`               | _If working with RN component styles_ |
| HIGH      | `resources/docs/README.md`                  | Development setup, codegen workflow   |
| REFERENCE | `gql-mcp-fullstack-code-designer/README.md` | Codegen workflow for type updates     |

**Pre-Chore Checklist:**

- [ ] Identify scope (single file, component, or client-wide)
- [ ] Understand impact on runtime behavior
- [ ] Plan changes and list affected files
- [ ] Run type-check/linting after changes
- [ ] Run codegen if GraphQL types changed

---

### /gmf-reorganize

Use when reorganizing file/folder structure while maintaining import path integrity.

| Priority  | Document                     | Purpose                                             |
| --------- | ---------------------------- | --------------------------------------------------- |
| CRITICAL  | `GMF_FILE_REORGANIZATION.md` | Complete reorganization patterns, import strategies |
| CRITICAL  | `<client-root>/README.md`    | Current client structure understanding              |
| HIGH      | `GMF_CODING_VOCABULARY.md`   | Architectural elegance principles                   |
| REFERENCE | `resources/docs/README.md`   | Development setup                                   |

**Pre-Reorganization Checklist:**

- [ ] Document current folder structure
- [ ] Design target folder structure with clear rationale
- [ ] Create path mapping (old → new) for all affected files
- [ ] Ensure clean git state (commit or stash changes)
- [ ] Run tests to establish baseline
- [ ] Communicate with team if applicable

**Reorganization Phases:**

1. **Plan** - Map old paths to new paths
2. **Move** - Relocate files (preserve git history)
3. **Update Imports** - Systematic find-and-replace
4. **Validate** - TypeScript compiles, tests pass, app runs
5. **Cleanup** - Remove old folders, update docs

**Post-Reorganization Checklist:**

- [ ] All old path references (`@/old-path/`) updated
- [ ] TypeScript compiles without errors (`npx tsc --noEmit`)
- [ ] All tests pass
- [ ] App runs correctly
- [ ] Documentation updated
- [ ] Git history preserved for moved files

---

### /gmf-server-update

Use when UPDATING existing server-side code in <server-root>.

| Priority  | Document                                      | Purpose                                           |
| --------- | --------------------------------------------- | ------------------------------------------------- |
| CRITICAL  | `LAX_DB_RELATIONSHIP_DIAGRAM.md`              | Schema relationships for change impact            |
| CRITICAL  | `SEQUELIZE_RELATIONSHIP_ALIAS_CONVENTIONS.md` | Alias casing rules for new/modified relationships |
| CRITICAL  | `<server-root>/README.md`                  | Server patterns, migration process                |
| HIGH      | `REMOTE_LOGS_STRATEGY_JH.md`                  | Resolver logging conventions                      |
| HIGH      | `gql-mcp-fullstack-code-designer/README.md`   | Codegen workflow                                  |
| REFERENCE | `resources/docs/README.md`                    | Development setup                                 |

**Pre-Update Checklist:**

- [ ] Identify what needs updating (resolver, model, types, adding columns)
- [ ] Read existing code to understand current implementation
- [ ] If schema changes needed, check relationship impacts in diagram
- [ ] **If adding relationships, verify alias casing per SEQUELIZE_RELATIONSHIP_ALIAS_CONVENTIONS.md**
- [ ] For column additions, create migration but NEVER auto-run
- [ ] Present detailed change plan
- [ ] Wait for /gmf-migrate-approve before running migrations
- [ ] Run codegen after GraphQL schema changes

---

### /gmf-webApp-createNewApplication

Use when creating a NEW web application in the `/webApps` folder.

| Priority  | Document                     | Purpose                                              |
| --------- | ---------------------------- | ---------------------------------------------------- |
| CRITICAL  | `GMF_WEBAPP_ARCHITECTURE.md` | WebApp conventions, setup patterns, folder structure |
| CRITICAL  | `GMF_FRAMEWORK_SPECS.md`     | Tech stack, architecture principles                  |
| HIGH      | `CENTRALIZED_TYPE_SYSTEM.md` | Type integration via codegen                         |
| HIGH      | `<server-root>/README.md` | API understanding, GraphQL schema reference          |
| REFERENCE | `resources/docs/README.md`   | Development setup, codegen workflow                  |

**Pre-Create Checklist:**

- [ ] Define application purpose and scope
- [ ] Choose React framework (Vite recommended, or Next.js for SSR)
- [ ] Plan authentication approach (shared with mobile or admin-specific?)
- [ ] Identify initial GraphQL queries needed
- [ ] Present scaffolding plan before generating

---

### /gmf-webApp-new-feature

Use when creating NEW feature code within an existing webApp.

| Priority  | Document                         | Purpose                                                              |
| --------- | -------------------------------- | -------------------------------------------------------------------- |
| CRITICAL  | `GMF_WEBAPP_ARCHITECTURE.md`     | WebApp conventions, **communication boundaries**, component patterns |
| CRITICAL  | `GMF_FULLSTACK_WORKFLOW.md`      | Data pipeline patterns (same as mobile)                              |
| HIGH      | `CENTRALIZED_TYPE_SYSTEM.md`     | Type generation for web                                              |
| HIGH      | `GMF_CODING_VOCABULARY.md`       | Code quality terminology                                             |
| HIGH      | `SCRAPER_DATA_NORMALIZATION.md`  | _If building data scrapers or processing scraped data_               |
| REFERENCE | `LAX_DB_RELATIONSHIP_DIAGRAM.md` | Data relationships if querying new entities                          |

**Pre-Build Checklist:**

- [ ] Identify which webApp to extend
- [ ] Determine code type (component, page, hook, utility)
- [ ] Identify data requirements (GraphQL queries/mutations)
- [ ] **Yellow flag check:** If the plan requires new server-side code, ask: "Does this need DB access, or can the webApp handle it locally?" (see `GMF_WEBAPP_ARCHITECTURE.md → Application Communication Boundaries`)
- [ ] If server changes ARE needed, ensure they go in the webApp's own domain directory (`server/.../graphql/{AppName}/`)
- [ ] Run codegen before starting if schema changed
- [ ] If building a scraper, follow SCRAPER_DATA_NORMALIZATION.md standards

---

### /gmf-webApp-update-feature

Use when UPDATING existing feature code within a webApp.

| Priority  | Document                        | Purpose                                           |
| --------- | ------------------------------- | ------------------------------------------------- |
| CRITICAL  | `GMF_WEBAPP_ARCHITECTURE.md`    | WebApp conventions, **communication boundaries**  |
| HIGH      | `GMF_FULLSTACK_WORKFLOW.md`     | Data pipeline patterns                            |
| HIGH      | `GMF_CODING_VOCABULARY.md`      | Code quality terminology                          |
| HIGH      | `SCRAPER_DATA_NORMALIZATION.md` | _If updating scrapers or scraper data processing_ |
| REFERENCE | `CENTRALIZED_TYPE_SYSTEM.md`    | Type updates if schema changed                    |

**Pre-Update Checklist:**

- [ ] Read existing code before modifying
- [ ] Identify impact on other components
- [ ] **Yellow flag check:** If the update requires new server-side code, ask: "Does this need DB access, or can the webApp handle it locally?"
- [ ] If server changes ARE needed, ensure they go in the webApp's own domain directory
- [ ] Check if GraphQL schema changes needed
- [ ] Run codegen if types are out of date
- [ ] Present change summary before implementing
- [ ] If updating a scraper, verify compliance with SCRAPER_DATA_NORMALIZATION.md

---

### /gmf-webApp

Use for general-purpose webApp work (maintenance, chores, organization, configuration).

| Priority  | Document                     | Purpose                  |
| --------- | ---------------------------- | ------------------------ |
| HIGH      | `GMF_WEBAPP_ARCHITECTURE.md` | WebApp conventions       |
| HIGH      | `GMF_CODING_VOCABULARY.md`   | Code quality terminology |
| HIGH      | `resources/docs/README.md`   | Development setup        |
| REFERENCE | `CENTRALIZED_TYPE_SYSTEM.md` | Type updates if needed   |

**When to Use:**

- Dependency updates
- Code organization/cleanup
- Cross-cutting changes within a webApp
- Configuration updates
- Refactoring without feature changes

---

### /gmf-debug-webApp

Use when debugging issues in webApp code.

| Priority  | Document                         | Purpose                                     |
| --------- | -------------------------------- | ------------------------------------------- |
| CRITICAL  | `REMOTE_LOGS_STRATEGY_JH.md`     | Debugging patterns, traceId correlation     |
| CRITICAL  | `GMF_WEBAPP_ARCHITECTURE.md`     | WebApp debugging section, common issues     |
| CRITICAL  | `PREFLIGHT_CHECK_LEARNINGS.md`   | Port configs, process troubleshooting       |
| HIGH      | `LAX_DB_RELATIONSHIP_DIAGRAM.md` | Data flow understanding for query debugging |
| REFERENCE | `DATABASE_ADAPTERS.md`           | Database status detection                   |

**Debug Workflow (WebApp-Specific):**

1. Generate 3-5 specific hypotheses about the bug
2. Use browser DevTools (Network tab, Console) + Apollo DevTools
3. Add targeted logging with `// #region gmf-debug` markers
4. Include traceId for client-server correlation
5. Analyze logs to CONFIRM/REJECT each hypothesis
6. Fix only when evidence provides 100% confidence
7. Remove debug instrumentation using region markers

**Common WebApp Issues:**

| Symptom                         | Likely Cause               | Debug Approach                                |
| ------------------------------- | -------------------------- | --------------------------------------------- |
| Data not loading                | Auth token missing/expired | Check Network tab, verify auth flow           |
| Type errors after schema change | Codegen out of date        | Run `npm run codegen`                         |
| Stale data displayed            | Apollo cache policy        | Check fetch policy, try `no-cache`            |
| CORS errors                     | Server config              | Verify server CORS settings for webApp origin |

---

### /gmf-context

Use to view the current documentation index state and understand what context is available.

**Behavior:** Displays this index file contents, showing:

1. Complete documentation inventory with purposes
2. Which documents are relevant for each GMF command
3. Key constraints that always apply
4. Index maintenance status

This is a read-only command that helps understand the knowledge base before invoking other GMF commands.

---

### /gmf-inprocess

Use to inject new context into a **currently running or recently completed process** that should change how the work is being done.

This is a **lightweight utility command** — it does not require loading specific documentation. Instead, it operates on the current process context and integrates user-provided information.

**When to Use:**

- Injecting new requirements mid-task that change implementation
- Correcting assumptions the agent made that need adjustment
- Adding constraints you forgot to mention initially
- Redirecting the approach based on new information
- Providing clarifying context that affects data processing

**Agent Behavior:**

1. **Pause current work** if actively in progress
2. **Acknowledge the new information** explicitly
3. **Assess impact** on current/recent task:
   - What already-completed work is affected?
   - What planned work needs adjustment?
   - Are there cascading implications?
4. **Propose adjustments** or corrections to the plan
5. **Resume work** with the new context integrated

**Key Principle:** Information provided with `/gmf-inprocess` takes **priority over prior assumptions**. The agent should NOT continue blindly with the original plan and should NOT require the user to re-explain the entire task.

**Example Usage:**

```
/gmf-inprocess Actually, that field should be nullable — we have legacy records without it
```

```
/gmf-inprocess Stop — I realized we need to filter out soft-deleted records in that query
```

```
/gmf-inprocess The design changed: use the secondary color for that component instead
```

**Interaction with Other Commands:**

- Can be used during any `/gmf-*` workflow to modify behavior
- Works with the todo list system — may result in updated/cancelled/new todos
- Does not replace the original command — augments the current process

---

## Documentation Inventory

### Core Documentation (resources/docs/)

| Document                                      | Primary Topics                                                                                                      | GMF Commands                                                                              |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `LAX_DB_RELATIONSHIP_DIAGRAM.md`              | Database schema, model relationships, aliases                                                                       | /gmf-plan, /gmf-migrate-approve, /gmf-debug, /gmf-server-new, /gmf-server-update          |
| `SEQUELIZE_RELATIONSHIP_ALIAS_CONVENTIONS.md` | Relationship alias casing rules, belongsTo/hasMany/hasOne conventions                                               | /gmf-server-new, /gmf-server-update, /gmf-migrate-approve                                 |
| `REMOTE_LOGS_STRATEGY_JH.md`                  | Fullstack debugging, traceId, logging patterns                                                                      | /gmf-debug, /gmf-plan, /gmf-server-new, /gmf-server-update, /gmf-devOps                   |
| `PREFLIGHT_CHECK_LEARNINGS.md`                | Ports, processes, cleanup, troubleshooting                                                                          | /gmf-debug, /gmf-preflight-check                                                          |
| `DATABASE_ADAPTERS.md`                        | Database connection, adapters, status detection                                                                     | /gmf-migrate-approve, /gmf-preflight-check                                                |
| `FIGMA_EXPORT_LEARNINGS.md`                   | Figma integration patterns                                                                                          | /gmf-design, /gmf-client-new, /gmf-client-ui-update                                       |
| `CLIENT_DATA_CLEANERS_JH.md`                  | Simulator/emulator cleanup                                                                                          | /gmf-preflight-check                                                                      |
| `GMF_CODING_VOCABULARY.md`                    | Code quality terminology (code smell, code design pattern, elegant solution, data-pipeline, architectural elegance) | All commands — pattern recognition is a core GMF capability                               |
| `GMF_FRAMEWORK_SPECS.md`                      | Full-stack architecture, tech stack, PostgreSQL + Sequelize database layer, database options, add-ons roadmap       | /gmf-plan, /gmf-tooling, /gmf-server-new, /gmf-migrate-approve, All commands              |
| `CENTRALIZED_TYPE_SYSTEM.md`                  | Type codegen configuration, centralized vs client-only vs server-only types                                         | /gmf-client-new, /gmf-server-new, /gmf-client-chore, /gmf-fullstack, /gmf-fullstack-chore |
| `GMF_FULLSTACK_WORKFLOW.md`                   | Complete 7-step server-to-client feature workflow                                                                   | /gmf-fullstack, /gmf-fullstack-chore, /gmf-plan                                           |
| `GMF_STACK_EXAMPLE.md`                        | Detailed example of full-stack query implementation                                                                 | /gmf-fullstack, /gmf-plan                                                                 |
| `GMF_FILE_REORGANIZATION.md`                  | File/folder reorganization patterns, import path strategies, migration phases                                       | /gmf-reorganize, /gmf-client-chore, /gmf-plan                                             |
| `GMF_WEBAPP_ARCHITECTURE.md`                  | WebApp layer conventions, setup patterns, React web apps for admin/management                                       | /gmf-webApp-\*, /gmf-debug-webApp                                                         |
| `CLIENT_STYLE_ORGANIZATION.md`                | StyleSheet organization, domain-level centralization, navigation styles                                             | /gmf-client-chore, /gmf-client-new, /gmf-reorganize                                       |
| `CLIENT_STYLE_RULES_TABLE.md`                 | Style placement rules for RN components (conditional: only when creating/updating styled components)                | Any command creating/updating RN components with styles                                   |
| `GMF_STYLE_ARCHITECTURE.md`                   | Universal GMF style system patterns, token hierarchy, import conventions                                            | /gmf-client-new, /gmf-client-chore, /gmf-design, /gmf-reorganize                          |
| `STYLE_MAP.md`                                | Project-specific style file inventory, token usage quick reference                                                   | /gmf-client-new, /gmf-client-chore, /gmf-client-ui-update                                 |
| `SCRAPER_DATA_NORMALIZATION.md`               | Web scraper data normalization standards, cross-league stat mapping, TypeScript interfaces                          | /gmf-tooling, /gmf-webApp-new-feature, /gmf-webApp-update-feature                         |
| `IDE_SETTINGS_REFERENCE.md`                   | Cursor/VSCode configuration                                                                                         | Reference only                                                                            |
| `SNAPSHOT_TEST_ANALYSIS.md`                   | Test dependency tracking                                                                                            | /gmf-debug                                                                                |

### README Files

| Document                                    | Primary Topics                         | GMF Commands                                                         |
| ------------------------------------------- | -------------------------------------- | -------------------------------------------------------------------- |
| `<server-root>/README.md`                | Server setup, deployment, migrations   | /gmf-plan, /gmf-migrate-approve, /gmf-server-new, /gmf-server-update, /gmf-devOps |
| `<client-root>/README.md`                   | Client architecture, deployment        | /gmf-plan, /gmf-design, /gmf-client-new, /gmf-client-ui-update, /gmf-devOps       |
| `gql-mcp-fullstack-code-designer/README.md` | All GMF tools, workflows, capabilities | All commands                                                         |
| `resources/docs/README.md`                  | Development setup, codegen             | /gmf-plan, /gmf-client-new, /gmf-server-new                          |
| `UIDesign/docs/README.md`                   | Design workflows                       | /gmf-design, /gmf-client-new                                         |

---

## Key Constraints (Always Apply)

These constraints from project memory should ALWAYS be considered:

1. **Never auto-run database operations** - Show detailed summary first, wait for explicit approval
2. **Documentation locations**:
   - GMF-specific docs → `resources/gql-mcp-fullstack-code-designer/docs/`
   - App-specific docs → `resources/docs/`
3. **Migrations via wrapper script** - Use `bash resources/gql-mcp-fullstack-code-designer/scripts/run-migration.sh` for audit logging
4. **Relationship alias casing conventions** - Always follow SEQUELIZE_RELATIONSHIP_ALIAS_CONVENTIONS.md:
   - `belongsTo` → lowercase singular (`{ as: "league" }`)
   - `hasMany` → PascalCase (`{ as: "DraftPicks" }`) OR lowercase plural for core domain (`{ as: "teams" }`)
   - `hasOne` → lowercase singular or camelCase semantic (`{ as: "draft" }`, `{ as: "currentSeason" }`)
   - Multiple FKs → `prefix_ModelName` pattern (`{ as: "attack1_PLLRosters" }`)
5. **Coding vocabulary** - Understand and apply terms from GMF_CODING_VOCABULARY.md:
   - **Code Smell**: Surface indication of deeper problems; should be refactored
   - **Code Design Pattern**: Reusable solutions to recurring problems; recognize and follow existing patterns in the codebase
   - **Elegant Solution**: Clear, simple, type-safe, maintainable code that leverages language/framework features
   - **Unelegant Suggestion**: Solutions that work but introduce complexity, bypass type safety, or create technical debt
   - **Data-Pipeline**: The complete path from database → ORM → resolver → schema → codegen → query → hook → component
   - **Architectural Elegance**: System-level clarity, consistent patterns, and maintainable structure
   - When user calls something "unelegant" or identifies a "code smell", re-evaluate to find a more elegant approach
   - **Pattern Consistency**: Before implementing new code, scan existing code to identify and follow established patterns
6. **Centralized Type System** - Types flow from GraphQL schema through codegen (see CENTRALIZED_TYPE_SYSTEM.md):
   - Schema-derived types are generated, not manually defined
   - Client imports from `src/API/types.ts` (the type hub), not directly from `generated/graphql.tsx`
   - Client-only values (like `NOLEAGUE`, `Position.ALL`) use the extension pattern
   - Never manually edit `src/generated/graphql.tsx` — run codegen instead
7. **Team Development: Whitespace Protection** - For team environments (see GMF_FRAMEWORK_SPECS.md → Project Setup & Configuration):
   - Configure consistent Prettier/ESLint settings across the team
   - Enable pre-commit hooks to prevent whitespace-only commits
   - Standardize `endOfLine: "lf"` and `insertFinalNewline: true`
   - Solo developers may skip this; teams should enforce it to protect git history
8. **Git Commit Approval Requirement** - The GMF agent must NEVER make git commits to any pattern in the project without explicit user approval:
   - No commits to the current working pattern without explicit permission
   - No commits to ANY pattern (including feature patterns) without explicit permission
   - Background processes on separate patterns are acceptable ONLY if they are part of a cleanup process (e.g., GitHub Actions that auto-commit generated files)
   - Always ask for approval before staging, committing, or pushing changes
   - This applies to all `/gmf-*` commands and any agent-driven workflows
9. **WebApp Server Communication Isolation** - Every webApp communicates with the server through its own **isolated domain directory** (`server/.../graphql/{AppName}/`):
   - WebApps must NEVER use resolvers, mutations, or queries from another domain directory (e.g., `Commissioner/`, `Roster/`)
   - Any plan to add new server-side code for a webApp should raise a **yellow flag**: "Does this actually need DB access, or can the webApp handle it locally?"
   - If the operation only reads/writes files in the webApp's `src/data/` directory, it does NOT belong on the server
   - See `GMF_WEBAPP_ARCHITECTURE.md → Application Communication Boundaries` for full rules
10. **Main Pattern Sacred Protection** - The `main` pattern requires EXTRAORDINARY explicit approval:

- NEVER commit directly to main under any circumstances without explicit, unambiguous user approval
- NEVER configure automated processes (GitHub Actions, scripts, hooks) to commit to main
- All automated/background commits MUST target feature patterns only, never main
- Before ANY main pattern operation, state clearly: "This will affect the MAIN pattern. Do you approve?"
- If unclear whether an operation affects main, ASK before proceeding
- Main pattern commits should only occur through deliberate, user-initiated merge/PR workflows

---

## Adding New Documentation

When creating new documentation:

1. **GMF-specific docs** → Place in `resources/gql-mcp-fullstack-code-designer/docs/`
2. **App-specific docs** → Place in `resources/docs/`
3. Add entry to appropriate section in this index
4. Specify which GMF commands should reference it
5. Include a "Purpose" summary

---

## Index Maintenance

Update this index when:

- New documentation is added
- New GMF commands are created
- Existing documentation is reorganized
- New learnings warrant inclusion
