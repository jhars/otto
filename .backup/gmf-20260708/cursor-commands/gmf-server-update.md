---
description: Update EXISTING server-side code (add columns, modify resolvers/queries/mutations)
---

Updating EXISTING server-side code in <server-root>.

## Before Starting

1. Read `resources/docs/GMF_CONTEXT_INDEX.md` to load relevant context
2. Read `resources/docs/LAX_DB_RELATIONSHIP_DIAGRAM.md` to understand relationships

## Questionnaire

Ask the user:

1. **What needs updating?**
   - Add column(s) to existing table
   - Modify existing resolver logic
   - Add new query/mutation to existing type
   - Update GraphQL type definitions
   - Fix bugs in resolvers

2. **Which entity/table?**

3. **What are the specific changes?**

4. **Are there relationship impacts?** (foreign keys, cascading)

## Workflow

1. **Read the existing code first** - understand current implementation
2. Check relationship impacts in `LAX_DB_RELATIONSHIP_DIAGRAM.md`
3. For adding columns:
   - Use `gql_set_action({ action: "add_column" })`
   - Use `gql_add_schema_field({ ... })` for new fields
   - Creates ADD COLUMN migration (not CREATE TABLE)
4. Present a detailed change plan:
   - Migration changes (if any)
   - Model updates
   - Resolver modifications
   - GraphQL type updates
5. **NEVER auto-run migrations** - show the plan and wait
6. User must invoke `/gmf-migrate-approve` for schema changes
7. Run codegen after GraphQL schema changes

## Post-Update Steps

If GraphQL schema was modified:
```bash
cd <server-root> && npm run codegen
cd <client-root> && npm run codegen
```

## Key Files to Reference

- `<server-root>/database/models/` - model definitions
- `<server-root>/database/migrations/` - migration history
- `<server-root>/src/graphql/` - resolvers and types
- `resources/docs/LAX_DB_RELATIONSHIP_DIAGRAM.md` - relationships

## Migration Safety

⚠️ **CRITICAL**: Never auto-run database migrations
- Always present the migration plan first
- Check for impacts on existing data
- Wait for explicit `/gmf-migrate-approve` command
- Use `bash resources/scripts/run-migration.sh` when approved

## Best Practices

- Read existing code thoroughly before modifying
- Maintain existing patterns and conventions
- Consider backwards compatibility for API changes
- Don't refactor unless explicitly asked
