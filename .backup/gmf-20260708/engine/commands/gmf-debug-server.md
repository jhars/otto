---
description: Debug the GMF server (GraphQL API, database, migrations, resolvers)
---

Help me diagnose server-side issues in the GMF application.

## Server Diagnostics

### 1. Database Connectivity
- Check PostgreSQL is running
- Verify database connection in `database/sequelize.config.js`
- Test connection with a simple query

### 2. Migration Status
```bash
cd <server-root> && npx sequelize-cli db:migrate:status
```
- Look for "down" migrations that need to be applied
- Check for migration errors in logs

### 3. Model/Schema Sync
- Compare model definitions in `database/models/` with actual DB schema
- Check for column mismatches between model and migrations

### 4. GraphQL Schema
- Verify type definitions in `src/graphql/*/types.mts`
- Check resolver implementations match schema
- Run codegen to update generated types:
```bash
cd <server-root> && npm run codegen
```

### 5. Common Server Errors
- **Port 4000 in use**: Another process is using the GraphQL port
- **Database connection refused**: PostgreSQL not running or wrong credentials
- **Migration failed**: SQL syntax error or constraint violation
- **Resolver error**: Type mismatch or missing field in resolver

### 6. Server Logs
Check the terminal running the server for:
- Stack traces
- SQL errors
- GraphQL validation errors

---

What server issue are you experiencing? Describe the error or unexpected behavior.
