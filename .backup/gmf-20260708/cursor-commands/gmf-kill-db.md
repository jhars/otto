---
description: Stop/kill the database server (PostgreSQL/Postgres.app)
---

Use the `gql-kill-db` MCP tool to stop the database server.

This command:
1. **Checks current database status** - Detects if database is running
2. **Prompts for confirmation** - Unless `force: true` is passed
3. **Stops the database** - Uses the appropriate command for the configured adapter:
   - Postgres.app: `osascript -e 'tell application "Postgres" to quit'`
   - Homebrew: `brew services stop postgresql@17`
4. **Reports result** - Confirms database is stopped

Call `gql-kill-db` with optional parameters:
- `force: true` - Skip confirmation prompt and force stop

Related commands:
- `gql-start-db` - Start the database if not running
- `gql-restart-db` - Restart the database (useful for hung state)
- `gql-db-status` - Check database status without taking action

Use this when:
- You need to stop the database for maintenance
- Database needs a clean restart
- Before running database migrations that require exclusive access
