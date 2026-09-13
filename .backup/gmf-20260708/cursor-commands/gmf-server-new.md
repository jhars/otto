---
description: Create NEW server-side code (database tables, models, GraphQL types/resolvers)
---

Creating NEW server-side code in <server-root>.

## Before Starting

1. Read `resources/docs/GMF_CONTEXT_INDEX.md` to load relevant context
2. Read `resources/docs/LAX_DB_RELATIONSHIP_DIAGRAM.md` to understand existing schema

## Questionnaire

Ask the user:

1. **What type of server code?**
   - New table/model (creates migration, model, and GraphQL types)
   - New resolver only (adds to existing type)
   - New query/mutation (extends existing functionality)

2. **What is the entity/table name?**

3. **What fields are needed?** (name, type, nullable, references)

4. **Does it have relationships to existing tables?** (foreign keys)

5. **What queries/mutations should it support?** (CRUD, custom)

## Workflow

1. Gather requirements from questionnaire
2. Check foreign key references against `LAX_DB_RELATIONSHIP_DIAGRAM.md`
3. Use the GMF MCP tools:
   - `gql_start_feature({ description: "...", entityName: "..." })`
   - `gql_set_action({ action: "new_feature" })`
   - `gql_add_schema_field({ ... })` for each field
   - `gql_preview_schema()` to review
   - `gql_confirm_schema({ confirm: true })`
4. Present a detailed plan including:
   - Migration file (CREATE TABLE with columns)
   - Model file (Sequelize model definition)
   - GraphQL types/queries/mutations/resolvers
   - Relationships and foreign keys
5. **NEVER auto-run migrations** - show the plan and wait
6. User must invoke `/gmf-migrate-approve` to run migrations

## Key Files to Reference

- `<server-root>/database/models/` - existing model patterns
- `<server-root>/database/migrations/` - migration patterns
- `<server-root>/src/graphql/` - resolver patterns
- `resources/docs/LAX_DB_RELATIONSHIP_DIAGRAM.md` - all relationships

## Migration Safety

⚠️ **CRITICAL**: Never auto-run database migrations
- Always present the migration plan first
- Wait for explicit `/gmf-migrate-approve` command
- Use `bash resources/scripts/run-migration.sh` when approved
