---
description: Debug the full GMF stack (database, server, client connectivity)
---

Help me diagnose issues with the GMF full-stack application.

## Diagnostic Steps

1. **Check Database Status**
   - Is PostgreSQL running?
   - Can we connect to the database?
   - Are there pending migrations?
   - Run: `npx sequelize-cli db:migrate:status`

2. **Check Server Status**
   - Is the GraphQL server running?
   - Check for port conflicts on 4000
   - Look for errors in server terminal output

3. **Check Client Status**
   - Is Expo/Metro running?
   - Check for TypeScript/build errors
   - Verify GraphQL codegen is up to date

4. **Common Issues**
   - Model/migration mismatch (column exists in model but not DB or vice versa)
   - GraphQL type mismatch (schema doesn't match resolvers)
   - Stale generated types (need to run codegen)

## Quick Commands

```bash
# Check migration status
cd <server-root> && npx sequelize-cli db:migrate:status

# Check if server port is in use
lsof -i :4000

# Check if client port is in use  
lsof -i :8081

# Regenerate GraphQL types
cd <server-root> && npm run codegen
cd <client-root> && npm run codegen
```

---

What issue are you experiencing? I'll help diagnose and fix it.
