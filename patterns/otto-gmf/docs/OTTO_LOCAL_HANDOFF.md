# otto-gmf → otto.local handoff

The `otto-gmf` pattern is the stack-neutral GMF toolkit: GraphQL + React Native/Expo
+ Node/Apollo + Postgres/Sequelize. It must stay free of any one product's tables,
leagues, or folder names. This file is the single inventory of **product-specific**
concepts that were discovered while extracting the toolkit from the original LaxFan
build. None of these become `otto-gmf` stack law.

When a GMF application project needs this material, it goes in that project's
**project-local** store, authored with `/otto.local` and never promoted to the Otto
root:

- `otto.local/` — project-wide product rules (`docs/`, `information/`, `knowledge-base/`)
- `server/otto.local.server/` — API and scraper behavior
- `client/otto.local.client/` — mobile client behavior
- `webApps/otto.local.webApp/` — web application behavior

This is the only file in `patterns/otto-gmf/` that is allowed to name the lacrosse
domain, and it names it solely to document where each concept belongs in a project.

## Source of truth

The original files still live in the LaxFan-Platform repo. This pass does not edit,
move, or delete them. When a fresh GMF app repo is created, copy the items below into
that repo's `otto.local` folders (see
[Fresh repo handoff](../../../.cursor/plans/cut_laxfan_to_framework_021a2f0d.plan.md)).

## Whole documents → otto.local

Each of these is entirely product/league specific. Copy the whole file into the named
local folder; do not add it to `patterns/otto-gmf/docs/`.

| Source doc (LaxFan `resources/docs/` unless noted) | Target local folder |
| --- | --- |
| `SCRAPER_DATA_NORMALIZATION.md` (NLL, PLL, NCAA stat mapping) | `server/otto.local.server/docs/` |
| `NLL_SCRAPING_SYSTEM.md` | `server/otto.local.server/docs/` |
| `LAX_DB_RELATIONSHIP_DIAGRAM.md` | `server/otto.local.server/docs/` |
| `STAT_LINE_MANAGER_OVERVIEW.md` | `webApps/otto.local.webApp/docs/` |
| `STAT_LINE_MANAGER_DATA_SOURCES.md` | `webApps/otto.local.webApp/docs/` |
| `LAXFAN_STYLE_MAP.md` | `client/otto.local.client/docs/` |
| `DRAFT_RACE_CONDITION_TESTS.md` | `server/otto.local.server/docs/` |
| `PRODUCTION_LAUNCH_RUNBOOK.md` | `otto.local/docs/` |
| `CLIENT_DATA_CLEANERS_JH.md` | `client/otto.local.client/docs/` |
| `SNAPSHOT_TEST_ANALYSIS.md` | `webApps/otto.local.webApp/docs/` |

`SCRAPER_DATA_NORMALIZATION.md` previously lived in `patterns/otto-gmf/docs/`. It is
removed from the pattern in this pass because every field, league, and example in it is
lacrosse-specific. Its home is `server/otto.local.server/docs/`.

## Concepts extracted from otherwise-generic pattern docs

These pattern docs stay in `patterns/otto-gmf/docs/`, but their league/table examples
were replaced with neutral (todo-app) examples. The product-specific detail belongs in
`otto.local`.

| Concept (from pattern doc) | What is product-specific | Target local folder |
| --- | --- | --- |
| `GMF_WEBAPP_ARCHITECTURE.md` build learnings | `StatLine` / `FantasyStatLine` models, `statLineType` GAME/WEEK/SEASON, weighted fantasy points, pre-season negative `weekNumber`, `FANTASY_POINTS` constants | `webApps/otto.local.webApp/docs/` |
| `GMF_STACK_EXAMPLE.md` worked example | `Draft` / `DraftPicks` / `Players`, `targetLeague` = PLL/NLL/NCAA draft pool query | `server/otto.local.server/docs/` |
| `GMF_FRAMEWORK_SPECS.md` enum sample | `TargetLeague` enum values PLL/NLL/NCAA and the `NOLEAGUE` client extension | `client/otto.local.client/docs/` |
| `GMF_CODING_VOCABULARY.md` examples | `PLLRoster` union/type guard, `Players`/`Teams`/`StatLines`/`Statistics` models, `gmf-sql` model list | `server/otto.local.server/docs/` |
| `GMF_CONTEXT_INDEX.md` FK alias sample | `attack1_PLLRosters` multi-FK alias | `server/otto.local.server/docs/` |
| `MODEL_GENERATION_WORKFLOW.md` examples | `FantasyStatLines` / `StatLines` table names | `server/otto.local.server/docs/` |

## Scripts and configs with product paths

These assume LaxFan role folders (`client/laxFan`, `server/laxAPI-05`,
`server/laxScraper-01`, `webApps/stat-line-manager`) or league keys. The generic env
generator may move into the pattern only if it reads role paths and key names from
`otto.config.json`; the league/season keys stay local.

| Item (LaxFan) | Product-specific detail | Target local folder |
| --- | --- | --- |
| `resources/scripts/generate-env.js` + `UNIFIED_ENV_CONFIG.md` | hardcoded `client/laxFan`, `server/laxAPI-05`; `CURRENT_SEASON_PLL` / `CURRENT_SEASON_NLL`, `LAST_SEASON_*` | `otto.local/docs/` + project `scripts/` |
| `scripts/switch-env.js` | four named apps, `api.laxfanapp.com`, RDS prod targets | `otto.local/information/` |
| `scripts/deploy-*.sh`, `scripts/sync-scoring-rules.sh` | product deploy + scoring rules | keep in project `scripts/`; note in `otto.local/docs/` |
| `generate-custom-diagrams.mjs` | `XDev_PLLStatLines`, `XDev_NLLStatLines` excludes | `server/otto.local.server/information/` |
| `env.config.yaml` | league/season values | project root (product config) |
| `resources/VisualAppArchitectureDiagrams/`, `resources/Saved Build Plans/` | product artifacts | keep in project |

## Commands that are this app only

| Command (LaxFan `.cursor/commands/`) | Why local | Target |
| --- | --- | --- |
| `run-ios-dev.md` | absolute path to `client/laxFan` | `.otto/commands/` rewritten to role paths |
| `gendev-debug.md` | product debug shortcut | `.otto/commands/` |
| LaxFan parts of `gmf-env.md`, `gmf-deploy.md` | product hosts/leagues | `otto.local/docs/` |

## Not copied anywhere

`node_modules`, `.gql-generator/` session snapshots, and the filled
`gql-mcp-fullstack-code-designer.config.json` (LaxFan paths) are build/runtime state,
not knowledge. Leave them behind.
