---
description: Debug webApp issues using browser DevTools and GraphQL network tracing
---

# /gmf-debug-webApp

Debug issues in webApp code using browser DevTools, Apollo DevTools, and hypothesis workflow.

## When to Use

Use this command when you have:

- Runtime errors in a webApp
- GraphQL queries not returning expected data
- UI not displaying correctly
- Authentication/authorization issues
- Build or bundle errors
- Performance problems

## Debugging Workflow

### Step 1: Gather Information

Ask the user:

1. **Which webApp?** (e.g., `<webapp-name>`)
2. **What's the issue?** (error message, unexpected behavior, etc.)
3. **When does it occur?** (on load, on action, always, sometimes?)
4. **Any error messages?** (console, network, build errors?)

### Step 2: Form Hypothesis

Based on the symptoms, form a hypothesis about the issue:

| Symptom                             | Likely Cause                                   |
| ----------------------------------- | ---------------------------------------------- |
| "Cannot read property of undefined" | Missing null check or data not loaded          |
| "Network error"                     | Server not running or CORS issue               |
| "GraphQL error"                     | Query/resolver mismatch or auth issue          |
| "Loading forever"                   | Query skipping incorrectly or resolver hanging |
| "Data is stale"                     | Cache not updating or missing refetch          |
| "Type error in codegen"             | Schema mismatch, need to run codegen           |

### Step 3: Gather Evidence

**Browser DevTools:**

1. Open browser DevTools (F12 or Cmd+Opt+I)
2. Check Console for errors
3. Check Network tab for failed requests
4. Filter by "graphql" to see GraphQL operations

**Apollo DevTools (if installed):**

1. Open Apollo tab in DevTools
2. Check Queries for active queries
3. Check Cache for cached data
4. Inspect query variables and responses

**Terminal Output:**

```bash
# Check if server is running
lsof -i :4000

# Check if webApp is running
lsof -i :3000   # or whatever port

# Check for build errors in terminal where webApp is running
```

### Step 4: Common Debug Scenarios

#### Scenario: Data Not Loading

1. **Check Network Tab**
   - Is the GraphQL request being made?
   - What's the response status/body?

2. **Check Hook Skip Condition**

   ```typescript
   // Is the query skipping?
   const { loading, data } = useQuery(QUERY, {
     variables: { id: someId! },
     skip: !someId, // ← Is someId undefined/null?
   });
   ```

3. **Check Query Variables**
   - In Apollo DevTools, verify correct variables are sent

4. **Check Server Logs**
   - Look at server terminal for resolver errors

#### Scenario: GraphQL Error

1. **Read the Error Message**

   ```typescript
   if (error) {
     console.error("GraphQL Error:", error.message);
     console.error("Network Error:", error.networkError);
     console.error("GraphQL Errors:", error.graphQLErrors);
   }
   ```

2. **Common GraphQL Errors:**
   - `"Cannot return null for non-nullable field"` → Resolver returning null for required field
   - `"Variable X required"` → Missing required variable in query
   - `"Unknown type X"` → Need to run codegen

3. **Test Query in Playground**
   - Open `http://localhost:4000/graphql`
   - Run the query directly with test variables
   - Compare response to expected data

#### Scenario: Type Errors

1. **Run Codegen**

   ```bash
   cd webApps/<app-name> && npm run codegen
   ```

2. **Check Schema Match**
   - Server schema defines types
   - Client query requests fields
   - Generated types must match

3. **Clear Cache**
   ```bash
   rm -rf node_modules/.cache
   npx tsc --noEmit
   ```

#### Scenario: UI Not Updating

1. **Check Component Re-render**
   - Add console.log in component
   - Verify new data is received

2. **Check Apollo Cache**
   - In Apollo DevTools, verify cache updated
   - Try `refetch()` to force fresh data

3. **Check Key Props**
   - Lists need unique `key` props
   - Missing keys cause stale renders

#### Scenario: Authentication Issues

1. **Check Auth Headers**
   - Network tab → Request Headers
   - Verify Authorization header present

2. **Check Token**
   - Is token expired?
   - Is token being set in Apollo Client?

3. **Check Server Auth**
   - Does resolver require auth?
   - Are permissions correct?

### Step 5: Fix and Verify

1. Make the fix based on evidence
2. Reload the webApp
3. Verify the issue is resolved
4. Check for side effects

## Quick Debug Commands

```bash
# Check what's running on ports
lsof -i :4000  # GraphQL server
lsof -i :3000  # WebApp (varies)

# Restart webApp with clean cache
cd webApps/<app-name>
npm run web -- --clear

# Regenerate types
npm run codegen

# Check TypeScript errors
npx tsc --noEmit

# Check for console errors in node
node --trace-warnings $(npm bin)/expo start
```

## Debug Checklist

- [ ] Server is running on port 4000
- [ ] WebApp is running without build errors
- [ ] No console errors in browser
- [ ] Network requests succeed (200 status)
- [ ] GraphQL responses contain expected data
- [ ] Generated types are up to date
- [ ] No TypeScript errors
- [ ] Component receives and displays data

## Common Fixes

| Issue            | Fix                                            |
| ---------------- | ---------------------------------------------- |
| Query not firing | Check `skip` condition, ensure variables valid |
| Null data        | Add null checks, check resolver includes       |
| Type errors      | Run `npm run codegen` on server and client     |
| Cache issues     | Call `refetch()` or clear Apollo cache         |
| Build errors     | Clear node_modules/.cache, restart Metro       |
| CORS errors      | Check server CORS config, run on same origin   |

## Related Commands

- `/gmf-webApp` - General webApp maintenance
- `/gmf-webApp-update-feature` - Fix issues by updating features
- `/gmf-debug` - Debug server-side issues
- `/gmf-preflight-check` - Clean up environment

## Related Documentation

- [GMF WebApp Architecture](../docs/GMF_WEBAPP_ARCHITECTURE.md)
- [Remote Logs Strategy](../../docs/REMOTE_LOGS_STRATEGY_JH.md)
- [Preflight Check Learnings](../docs/PREFLIGHT_CHECK_LEARNINGS.md)
