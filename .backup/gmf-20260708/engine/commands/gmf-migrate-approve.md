---
description: Approve and run a previously planned database migration
---

This command approves and executes database migration(s) that were previously presented in a `/gmf-server-update` or `/gmf-server-new` plan.

## Prerequisites

Before running this command:
1. A migration plan must have been presented (from `/gmf-server-update` or `/gmf-server-new`)
2. You have reviewed the migration details and impact analysis
3. You understand what database changes will be made

## Workflow

1. **Create the migration file** (if not already created)
   - Generate the migration with the appropriate timestamp
   - Place in `<server-root>/database/migrations/`

2. **Execute the migration** using the wrapper script:
   ```bash
   bash resources/scripts/run-migration.sh
   ```

3. **Log the migration** to the audit log at `<server-root>/logs/migration-log.md`

4. **Verify success** by checking migration status

## Safety Notes

⚠️ This command should ONLY be run after reviewing a migration plan.

The wrapper script:
- Logs all migrations to an audit file
- Provides a rollback reference
- Tracks when migrations were applied

## After Migration

If the migration modified GraphQL schema, run codegen in both the server and client directories:
```bash
cd <server-root> && npm run codegen
cd <client-root> && npm run codegen
```

(Replace `<server-root>` and `<client-root>` with the actual paths from your GMF config.)

## Rollback

If you need to undo the migration:
```bash
cd <server-root> && npx sequelize-cli db:migrate:undo
```
