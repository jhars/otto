---
description: Build or update a full-stack query/mutation feature (server resolver + client hook)
---

Build or update a full-stack feature from server to client using the GMF workflow.

## When to Use

Use `/gmf-fullstack` when you need to:
- **NEW**: Add a new GraphQL query or mutation with server resolver + client hook
- **UPDATE**: Add missing data to an existing query (e.g., UI showing dashes)
- Sync types via codegen
- Wire up components to use query data

This is for **query/resolver features** that don't require new database tables. For new tables, use `/gmf-new`.

## Workflow

### Phase 1: Planning

1. **Ask the user**: "What query/mutation do you need? Describe what data it should fetch or what action it should perform."

2. **Present a plan** using plan mode with:
   - Query/mutation name and signature
   - Input arguments and return type
   - Resolver logic summary
   - Files to be modified/created
   - Whether migrations are needed (usually no)

3. **Wait for approval** before proceeding.

### Phase 2: Implementation (The 7 Steps)

Execute in order:

1. **Server: Add Query Type**
   - File: `<server-root>/src/graphql/{Domain}/queries.mts`
   - Add GraphQL query definition

2. **Server: Add Resolver**
   - File: `<server-root>/src/graphql/{Domain}/resolvers.mts`
   - Implement resolver logic with proper error handling

3. **Server: Run Codegen**
   ```bash
   cd <server-root> && npm run codegen
   ```
   - If server not running, rebuild with `npx tsc -p tsconfig.json` and start with `npm run dev:fast`

4. **Client: Add Query**
   - File: `<client-root>/src/API/queries.ts`
   - Add gql query with appropriate fields

5. **Client: Run Codegen**
   ```bash
   cd <client-root> && npm run codegen
   ```
   - Requires server to be running for schema introspection

6. **Client: Create Hook**
   - File: `<client-root>/src/hooks/use{FeatureName}.ts`
   - Follow the elegant hook pattern:
     ```typescript
     export function useFeatureName(arg: string | null | undefined, options?) {
       const { loading, error, data, refetch } = useQuery(QUERY, {
         variables: { arg: arg! },
         skip: !arg || options?.skip,  // Auto-skip when arg is null
         ...
       });
       return { loading, error, data, refetch, result: data?.fieldName ?? [] };
     }
     ```

7. **Client: Wire Up Component** (if requested)
   - Import hook in target component
   - Use with context values: `useFeatureName(someContext?.id)`

### Phase 3: Verification

- Run linter/prettier on modified files
- Confirm no TypeScript errors
- Optionally test in app

## Key Patterns

### Server-Side Data Transformation
**Transform data on the server, not the client.** If the client would need to parse, compute, or normalize data, do it in the resolver instead.

**Bad** (client does work):
```typescript
// Client parsing weekKey to get week number
const weekNumber = weekKey.match(/week(\d+)/)?.[1] ?? 0;
```

**Good** (server provides ready-to-use data):
```typescript
// Server resolver returns computed value directly
return { fantasyWeekNumber: weekData.fantasyWeekNumber, ... };
// Client just uses it
<Text>Week {item.fantasyWeekNumber}</Text>
```

Benefits:
- Less client code, fewer bugs
- Proper types (`Int!` vs string parsing)
- Logic in one place, not duplicated across iOS/Android/Web

### Elegant Hook Pattern
The hook should:
- Accept nullable input (`arg: string | null | undefined`)
- Auto-skip when null (`skip: !arg`)
- Provide convenience accessor (`result: data?.field ?? []`)
- Support optional callbacks (`onCompleted`, `onError`)

### Type Flow
```
Server Schema → Server Codegen → Client Codegen → Client Hook
```

---

## Updating Existing Features (4-Step Process)

When data is missing in the UI, use the streamlined update workflow:

### Step 1: Trace the Data Flow
Trace backwards from UI to find the gap:
- Component → Hook → Query → Resolver → Database
- Identify: Is the data missing at the resolver (no include)? Query (not requested)? Component (not wired)?

### Step 2: Update Server Resolver
Add Sequelize `include` to fetch related data:
```typescript
include: [
  {
    model: db.Statistics,
    as: 'statistics',
    include: statLineData(db, targetLeague), // Reuse existing helpers!
  },
]
```
**Key**: Look for existing helpers before writing new include logic (DRY principle).

### Step 3: Update Client Query
Add the new nested fields, then run codegen on both server and client.

### Step 4: Wire Up Component
Use query-derived types for proper typing:
```typescript
type AvailablePlayer = NonNullable<NonNullable<QueryType['fieldName']>[number]>;
```

---

## Reference Documentation

Full workflow details: `resources/docs/GMF_FULLSTACK_WORKFLOW.md`
Example implementation: `resources/docs/GMF_STACK_EXAMPLE.md`
