---
description: Database operations - migrations, constraints, data inspection, and maintenance
---

Perform database operations including migrations, constraint updates, data inspection, record management, and maintenance tasks.

## When to Use

Use `/gmf-database` when you need to:
- **Migrations**: Create, run, or rollback schema migrations
- **Constraints**: Add, modify, or remove database constraints (foreign keys, unique, check)
- **Data Inspection**: Query tables, check record counts, validate data integrity
- **Record Management**: Delete, update, or reset specific records (with safety checks)
- **Maintenance**: Vacuum, analyze, check indexes, or troubleshoot issues

## Supported Database Types

This command is designed to be database-agnostic:

| Database Type | Current Status | Connection Method |
|---------------|----------------|-------------------|
| **PostgreSQL** | ✅ Active (lax05) | `psql -U postgres -d lax05` |
| **MySQL/MariaDB** | 🔮 Future | `mysql -u root -p` |
| **MongoDB** | 🔮 Future | `mongosh` |
| **SQLite** | 🔮 Future | `sqlite3 <file>` |

When adding support for new database types, update this section and the Quick Commands below.

---

## Operation Categories

### 1. Migrations

**Check Status:**
```bash
cd server/laxAPI-05 && npx sequelize-cli db:migrate:status
```

**Create New Migration:**
```bash
cd server/laxAPI-05 && npx sequelize-cli migration:generate --name <migration-name>
```

**Run Migrations:**
```bash
cd server/laxAPI-05 && npx sequelize-cli db:migrate
```

**Rollback Last Migration:**
```bash
cd server/laxAPI-05 && npx sequelize-cli db:migrate:undo
```

**Rollback All Migrations:**
```bash
cd server/laxAPI-05 && npx sequelize-cli db:migrate:undo:all
```

**Migration Best Practices:**
- Always include both `up` and `down` functions
- Test rollback before deploying
- Use transactions for multi-statement migrations
- Log migrations to `server/laxAPI-05/logs/migration-log.md`

---

### 2. Constraints

**List All Constraints (PostgreSQL):**
```sql
SELECT conname, contype, conrelid::regclass AS table_name
FROM pg_constraint 
WHERE connamespace = 'public'::regnamespace
ORDER BY conrelid::regclass::text, contype;
```

**Check Foreign Key Constraints:**
```sql
SELECT
    tc.constraint_name,
    tc.table_name,
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY';
```

**Add Foreign Key via Migration:**
```javascript
// In migration file
await queryInterface.addConstraint('ChildTable', {
  fields: ['parentId'],
  type: 'foreign key',
  name: 'fk_child_parent',
  references: {
    table: 'ParentTable',
    field: 'id'
  },
  onDelete: 'CASCADE',
  onUpdate: 'CASCADE'
});
```

**Remove Constraint via Migration:**
```javascript
await queryInterface.removeConstraint('ChildTable', 'fk_child_parent');
```

---

### 3. Data Inspection

**Quick Table Inspection:**
```sql
-- Row counts for all tables
SELECT schemaname, relname, n_live_tup 
FROM pg_stat_user_tables 
ORDER BY n_live_tup DESC;

-- Specific table structure
\d+ "TableName"

-- Sample records
SELECT * FROM "TableName" LIMIT 10;

-- Count with condition
SELECT COUNT(*) FROM "TableName" WHERE "columnName" = 'value';
```

**Check Data Integrity:**
```sql
-- Find orphaned records (missing FK reference)
SELECT c.* FROM "ChildTable" c
LEFT JOIN "ParentTable" p ON c."parentId" = p.id
WHERE p.id IS NULL;

-- Find duplicates
SELECT "columnName", COUNT(*) 
FROM "TableName" 
GROUP BY "columnName" 
HAVING COUNT(*) > 1;
```

**Active Application State:**
```sql
-- Active drafts
SELECT id, "leagueId", active, complete, "currentPickNumber" 
FROM "Drafts" WHERE active = true;

-- Recent leagues
SELECT id, title, "targetLeague", "teamCount", "createdAt" 
FROM "Leagues" ORDER BY "createdAt" DESC LIMIT 10;
```

---

### 4. Record Management

⚠️ **SAFETY FIRST**: Always use transactions and WHERE clauses when modifying data.

**Delete with Transaction (PostgreSQL):**
```sql
BEGIN;
DELETE FROM "TableName" WHERE id = 123;
-- Verify with SELECT before COMMIT
SELECT * FROM "TableName" WHERE id = 123;
COMMIT;  -- or ROLLBACK; if something went wrong
```

**Soft Delete Pattern:**
```sql
UPDATE "TableName" SET "deletedAt" = NOW() WHERE id = 123;
```

**Bulk Delete (with safety):**
```sql
-- First, verify what will be deleted
SELECT COUNT(*) FROM "TableName" WHERE "condition" = 'value';

-- Then delete with explicit transaction
BEGIN;
DELETE FROM "TableName" WHERE "condition" = 'value';
-- Check affected count before committing
COMMIT;
```

**Reset Sequence (after deletes):**
```sql
SELECT setval('"TableName_id_seq"', (SELECT MAX(id) FROM "TableName"));
```

---

### 5. Maintenance

**PostgreSQL Maintenance:**
```sql
-- Vacuum and analyze (reclaim space, update stats)
VACUUM ANALYZE "TableName";

-- Full vacuum (more aggressive, locks table)
VACUUM FULL "TableName";

-- Check table size
SELECT pg_size_pretty(pg_total_relation_size('"TableName"'));

-- Check index usage
SELECT indexrelname, idx_scan, idx_tup_read, idx_tup_fetch
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
ORDER BY idx_scan DESC;
```

**Connection Issues:**
```bash
# Check if PostgreSQL is running
pg_isready

# Check active connections
psql -U postgres -c "SELECT * FROM pg_stat_activity WHERE datname = 'lax05';"

# Kill stuck connections (use with caution)
psql -U postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'lax05' AND state = 'idle';"
```

---

## Quick Commands

### PostgreSQL (Current)
```bash
# Connect to database
psql -U postgres -d lax05

# Run single query
psql -U postgres -d lax05 -c "SELECT * FROM \"Leagues\" LIMIT 5;"

# Run SQL file
psql -U postgres -d lax05 -f script.sql

# Export query to CSV
psql -U postgres -d lax05 -c "\copy (SELECT * FROM \"Leagues\") TO 'leagues.csv' CSV HEADER"
```

### Sequelize CLI
```bash
# Migration status
cd server/laxAPI-05 && npx sequelize-cli db:migrate:status

# Run migrations
cd server/laxAPI-05 && npx sequelize-cli db:migrate

# Rollback
cd server/laxAPI-05 && npx sequelize-cli db:migrate:undo

# Create migration
cd server/laxAPI-05 && npx sequelize-cli migration:generate --name add-column-to-table
```

---

## Workflow by Task

### "I need to add a new column"
1. Create migration: `npx sequelize-cli migration:generate --name add-column-name-to-table`
2. Edit migration with `addColumn` and `removeColumn`
3. Update Sequelize model
4. Run migration: `npx sequelize-cli db:migrate`
5. Run codegen if GraphQL types affected

### "I need to check why data looks wrong"
1. Inspect the table: `SELECT * FROM "Table" WHERE id = X;`
2. Check related tables for FK integrity
3. Verify timestamps and state fields
4. Check for nulls in required fields

### "I need to delete test data"
1. Identify records to delete (use SELECT first)
2. Check for FK dependencies that will cascade
3. Use transaction: `BEGIN; DELETE ...; SELECT ...; COMMIT;`
4. Reset sequences if needed

### "A migration failed"
1. Check error message
2. If partially applied, fix data manually or rollback
3. Fix migration file
4. Re-run migration

---

## Safety Checklist

Before modifying production data:

- [ ] Have a backup or can recreate the data
- [ ] Tested on development database first
- [ ] Using explicit transactions
- [ ] Verified SELECT before DELETE/UPDATE
- [ ] Understand CASCADE implications
- [ ] Have rollback plan

---

## Related Commands

- `/gmf-migrate-approve` - Approve and run a planned migration
- `/gmf-seed-data` - Create test data scripts
- `/gmf-restart-db` - Restart PostgreSQL service
- `/gmf-debug` - Diagnose database connectivity issues

---

What database operation do you need help with?
