---
description: Backup and restore the PostgreSQL database
---

Backup the `lax05` PostgreSQL database to a local file for safekeeping, testing, or disaster recovery.

## When to Use

Use `/gmf-database-backup` when you need to:
- **Before risky migrations**: Create a snapshot before running destructive or complex migrations
- **Before testing**: Save current state before manual data manipulation
- **Create dev snapshots**: Save known-good states for development/testing
- **Share database state**: Export for another developer or environment

---

## Quick Backup Commands

### Custom Format (Recommended)

Best for: Fast restores, selective table recovery, smaller file size (compressed)

```bash
pg_dump -U postgres -d lax05 -F c -f ~/dev/laxapp/lax05_$(date +%Y%m%d_%H%M%S).dump
```

### Plain SQL Format

Best for: Human-readable, version control, manual editing, cross-version compatibility

```bash
pg_dump -U postgres -d lax05 -F p -f ~/dev/laxapp/lax05_$(date +%Y%m%d_%H%M%S).sql
```

---

## Format Comparison

| Feature | Custom (.dump) | Plain SQL (.sql) |
|---------|----------------|------------------|
| File size | Smaller (compressed) | Larger (text) |
| Restore speed | Faster | Slower |
| Human-readable | No | Yes |
| Selective restore | Yes (tables/schemas) | Manual editing |
| Version control | Not practical | Works well |
| Cross-version | Same major version | More flexible |

**Recommendation**: Use `.dump` for routine backups, `.sql` when you need to inspect or edit.

---

## Restore Commands

### From Custom Format (.dump)

**Full restore (replaces all data):**
```bash
pg_restore -U postgres -d lax05 --clean --if-exists ~/dev/laxapp/lax05_YYYYMMDD_HHMMSS.dump
```

**Restore to a NEW database (safer for testing):**
```bash
createdb -U postgres lax05_restored
pg_restore -U postgres -d lax05_restored ~/dev/laxapp/lax05_YYYYMMDD_HHMMSS.dump
```

**Restore specific table only:**
```bash
pg_restore -U postgres -d lax05 --table="TableName" ~/dev/laxapp/lax05_YYYYMMDD_HHMMSS.dump
```

### From Plain SQL (.sql)

**Full restore:**
```bash
psql -U postgres -d lax05 -f ~/dev/laxapp/lax05_YYYYMMDD_HHMMSS.sql
```

**Restore to a NEW database:**
```bash
createdb -U postgres lax05_restored
psql -U postgres -d lax05_restored -f ~/dev/laxapp/lax05_YYYYMMDD_HHMMSS.sql
```

---

## Backup Management

### List Existing Backups

```bash
ls -lah ~/dev/laxapp/lax05_*.{dump,sql} 2>/dev/null
```

### Check Backup File Size

```bash
du -sh ~/dev/laxapp/lax05_*
```

### Delete Old Backups (keep last 5)

```bash
ls -t ~/dev/laxapp/lax05_*.dump 2>/dev/null | tail -n +6 | xargs rm -f
ls -t ~/dev/laxapp/lax05_*.sql 2>/dev/null | tail -n +6 | xargs rm -f
```

### Delete All Backups

```bash
rm -f ~/dev/laxapp/lax05_*.dump ~/dev/laxapp/lax05_*.sql
```

---

## Named Backups

For meaningful snapshots, use descriptive names:

```bash
# Before a specific migration
pg_dump -U postgres -d lax05 -F c -f ~/dev/laxapp/lax05_before_user_migration.dump

# Known good state
pg_dump -U postgres -d lax05 -F c -f ~/dev/laxapp/lax05_clean_state.dump

# With test data
pg_dump -U postgres -d lax05 -F c -f ~/dev/laxapp/lax05_with_draft_data.dump
```

---

## Troubleshooting

### "pg_dump: command not found"

PostgreSQL tools not in PATH. On macOS with Homebrew:
```bash
export PATH="/opt/homebrew/opt/postgresql@16/bin:$PATH"
```

### "connection refused"

PostgreSQL not running. Start it:
```bash
brew services start postgresql@16
```

### "permission denied"

Check you're using the correct user (`-U postgres`) or your database user.

### Restore fails with "already exists"

Use `--clean --if-exists` flags to drop objects before recreating:
```bash
pg_restore -U postgres -d lax05 --clean --if-exists backup.dump
```

---

## Related Commands

- `/gmf-database` - General database operations
- `/gmf-restart-db` - Restart PostgreSQL service
- `/gmf-migrate-approve` - Run database migrations

---

## Quick Reference

| Action | Command |
|--------|---------|
| Backup (fast) | `pg_dump -U postgres -d lax05 -F c -f ~/dev/laxapp/lax05_$(date +%Y%m%d_%H%M%S).dump` |
| Backup (readable) | `pg_dump -U postgres -d lax05 -F p -f ~/dev/laxapp/lax05_$(date +%Y%m%d_%H%M%S).sql` |
| Restore (.dump) | `pg_restore -U postgres -d lax05 --clean --if-exists <file>` |
| Restore (.sql) | `psql -U postgres -d lax05 -f <file>` |
| List backups | `ls -lah ~/dev/laxapp/lax05_*` |
