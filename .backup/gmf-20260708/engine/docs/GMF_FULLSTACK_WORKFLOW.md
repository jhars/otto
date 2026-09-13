# GMF Full-Stack Workflow

This document defines the **complete process** for building a full-stack feature in the GMF architecture, from server query to client consumption.

---

## When to Use This Workflow

Use `/gmf-fullstack` when you need to:
- Add a new GraphQL query or mutation
- Create server-side resolver logic
- Sync types across server and client via codegen
- Create a client-side hook for React Native consumption

This workflow is for **query/resolver features** that don't require new database tables. For features requiring new tables, use `/gmf-new` instead.

---

## The 7-Step Process

```
┌─────────────────────────────────────────────────────────────────────┐
│  1. SERVER: Define Query Type   (queries.mts or mutations.mts)     │
├─────────────────────────────────────────────────────────────────────┤
│  2. SERVER: Implement Resolver  (resolvers.mts)                    │
├─────────────────────────────────────────────────────────────────────┤
│  3. SERVER: Run Codegen         (npm run codegen)                  │
├─────────────────────────────────────────────────────────────────────┤
│  4. CLIENT: Add Query           (queries.ts or mutations.ts)       │
├─────────────────────────────────────────────────────────────────────┤
│  5. CLIENT: Run Codegen         (npm run codegen)                  │
├─────────────────────────────────────────────────────────────────────┤
│  6. CLIENT: Create Hook         (hooks/useFeatureName.ts)          │
├─────────────────────────────────────────────────────────────────────┤
│  7. CLIENT: Use in Component    (import hook, wire up UI)          │
└─────────────────────────────────────────────────────────────────────┘
```

---

## File Locations

### Server Files
| Purpose | Location |
|---------|----------|
| Query types | `<server-root>/src/graphql/{Domain}/queries.mts` |
| Mutation types | `<server-root>/src/graphql/{Domain}/mutations.mts` |
| Resolvers | `<server-root>/src/graphql/{Domain}/resolvers.mts` |
| Custom types | `<server-root>/src/graphql/{Domain}/types.mts` |
| Generated types | `<server-root>/src/generated/graphql.ts` |
| Models | `<server-root>/src/models/{ModelName}.ts` |

### Client Files
| Purpose | Location |
|---------|----------|
| Queries | `<client-root>/src/API/queries.ts` |
| Mutations | `<client-root>/src/API/mutations.ts` |
| Subscriptions | `<client-root>/src/API/subscriptions.ts` |
| Hooks | `<client-root>/src/hooks/use{FeatureName}.ts` |
| Generated types | `<client-root>/src/generated/graphql.tsx` |

---

## Type Flow (Codegen)

```
Server Schema (queries.mts, types.mts)
         │
         ▼
Server Codegen: npm run codegen
         │
         ▼
server/src/generated/graphql.ts
         │
         │ (schema introspection via running server)
         ▼
Client Codegen: npm run codegen
         │
         ▼
client/src/generated/graphql.tsx
         │
         ▼
Client Hook imports generated types
```

**Critical**: Server must be running for client codegen to introspect the schema.

---

## Step-by-Step Details

### Step 1: Server - Define Query Type

**File**: `<server-root>/src/graphql/{Domain}/queries.mts`

```typescript
export const queries = `#graphql
  existingQuery(arg: Type!): ReturnType
  newQueryName(argName: ArgType!): [ReturnType]  # Add new query
`;
```

### Step 2: Server - Implement Resolver

**File**: `<server-root>/src/graphql/{Domain}/resolvers.mts`

```typescript
const queries = {
  // ... existing queries
  newQueryName: async (_root: any, args: { argName: ArgType }, { db }: any, _info: any) => {
    try {
      // Query logic here
      const result = await db.Model.findAll({ where: { ... } });
      return result;
    } catch (error) {
      console.error('Error in newQueryName:', error);
      throw error;
    }
  },
};
```

### Step 3: Server - Run Codegen

```bash
cd <server-root> && npm run codegen
```

**Prerequisite**: Server must be running (`npm run dev:fast`).

### Step 4: Client - Add Query

**File**: `<client-root>/src/API/queries.ts`

```typescript
export const GET_NEW_FEATURE = gql`
  query NewFeature($argName: ArgType!) {
    newQueryName(argName: $argName) {
      id
      field1
      field2
    }
  }
`;
```

### Step 5: Client - Run Codegen

```bash
cd <client-root> && npm run codegen
```

**Prerequisite**: Server must be running for schema introspection.

### Step 6: Client - Create Hook

**File**: `<client-root>/src/hooks/useNewFeature.ts`

```typescript
import { useQuery } from '@apollo/client';
import { GET_NEW_FEATURE } from '../API/queries';
import { NewFeatureQuery } from '../generated/graphql';

interface UseNewFeatureOptions {
  skip?: boolean;
  onCompleted?: (data: NewFeatureQuery) => void;
  onError?: (error: Error) => void;
}

export function useNewFeature(argName: string | null | undefined, options?: UseNewFeatureOptions) {
  const { loading, error, data, refetch } = useQuery<NewFeatureQuery>(GET_NEW_FEATURE, {
    variables: { argName: argName! },
    skip: !argName || options?.skip,
    fetchPolicy: 'cache-and-network',
    onCompleted: options?.onCompleted,
    onError: options?.onError,
  });

  return {
    loading,
    error,
    data,
    refetch,
    result: data?.newQueryName ?? [],
  };
}
```

### Step 7: Client - Use in Component

```typescript
import { useNewFeature } from '@/src/hooks/useNewFeature';

export default function MyScreen() {
  const { someId } = useContext(SomeContext);
  
  // Hook skips automatically when someId is null/undefined
  const { loading, error, result } = useNewFeature(someId);

  if (loading) return <ActivityIndicator />;
  if (error) return <Text>Error: {error.message}</Text>;

  return <FlatList data={result} ... />;
}
```

---

## Elegant Hook Pattern

The hook should:
1. **Accept nullable input** - `argName: string | null | undefined`
2. **Skip when null** - `skip: !argName` prevents queries until data is available
3. **Provide convenience accessor** - Return `result: data?.fieldName ?? []` for easy consumption
4. **Support optional callbacks** - `onCompleted`, `onError` for advanced use cases

This pattern allows components to call the hook immediately, and it will automatically wait for dependencies (like context values) to be available.

```typescript
// In component - no manual skip logic needed
const { draft } = useContext(DraftContext);
const { availablePlayers } = useAvailableDraftPlayerPool(draft?.draftId);
// Hook automatically skips until draft.draftId exists
```

---

## Checklist

Before starting:
- [ ] Server is running (`npm run dev:fast` or `npm run dev:full`)
- [ ] Database is running (PostgreSQL)

During implementation:
- [ ] Step 1: Query type added to `queries.mts`
- [ ] Step 2: Resolver implemented in `resolvers.mts`
- [ ] Step 3: Server codegen ran successfully
- [ ] Step 4: Client query added to `queries.ts`
- [ ] Step 5: Client codegen ran successfully
- [ ] Step 6: Hook created in `hooks/` folder
- [ ] Step 7: Hook used in component

After implementation:
- [ ] No TypeScript errors
- [ ] No linter warnings (run prettier if needed)
- [ ] Feature works in app

---

## Common Issues

### "Cannot query field X on type Query"
**Cause**: Server not rebuilt after adding query type.
**Fix**: Rebuild server with `npx tsc -p tsconfig.json`, then restart.

### "Cannot query field X on type Y"
**Cause**: Client query requests a field not exposed in GraphQL schema.
**Fix**: Check `types.mts` on server to see what fields are available.

### Client codegen fails to find new query
**Cause**: Server not running during client codegen.
**Fix**: Start server first, then run client codegen.

---

## Updating Existing Features

When a full-stack feature exists but is missing data (e.g., UI showing dashes instead of values), follow this streamlined update process:

### The 4-Step Update Process

```
┌─────────────────────────────────────────────────────────────────────┐
│  1. TRACE: Identify the data gap (UI → component → hook → query    │
│            → resolver → database)                                   │
├─────────────────────────────────────────────────────────────────────┤
│  2. SERVER: Update resolver to include missing related data        │
├─────────────────────────────────────────────────────────────────────┤
│  3. CLIENT: Update query to request the new fields                 │
├─────────────────────────────────────────────────────────────────────┤
│  4. CLIENT: Wire up component to use the new data                  │
└─────────────────────────────────────────────────────────────────────┘
```

### Step 1: Trace the Data Flow

When data is missing in the UI, trace backwards:
- **Component** → What props are being passed? (e.g., `stats={{}}`)
- **Hook** → What does the query return?
- **Query** → What fields are requested?
- **Resolver** → What includes are configured?
- **Model** → What relationships exist?

This pinpoints exactly where the gap is.

### Step 2: Update Resolver with Includes

**Pattern**: Use Sequelize `include` to fetch related data:

```typescript
// Before: Missing statistics
const players = await db.Player.findAll({
  where: { ... }
});

// After: Include Statistics with nested statLineLastSeason
const players = await db.Player.findAll({
  where: { ... },
  include: [
    {
      model: db.Statistics,
      as: 'statistics',
      include: statLineData(db, targetLeague), // Reuse existing helper!
    },
  ],
});
```

**Key Pattern**: Look for existing helpers before writing new include logic. The `statLineData` helper was already used elsewhere in the codebase.

### Step 3: Update Client Query

Add the new nested fields to the GraphQL query:

```typescript
// Before
export const GET_AVAILABLE_DRAFT_PLAYER_POOL = gql`
  query AvailableDraftPlayerPool($draftId: ID!) {
    availableDraftPlayerPool(draftId: $draftId) {
      id
      firstName
      lastName
    }
  }
`;

// After: Added statistics with nested statLineLastSeason
export const GET_AVAILABLE_DRAFT_PLAYER_POOL = gql`
  query AvailableDraftPlayerPool($draftId: ID!) {
    availableDraftPlayerPool(draftId: $draftId) {
      id
      firstName
      lastName
      statistics {
        statLineLastSeason {
          goals
          assists
          points
        }
      }
    }
  }
`;
```

Then run codegen on both server and client.

### Step 4: Wire Up Component

Update the component to use the new data:

```typescript
// Use query-derived type for proper typing
type AvailablePlayer = NonNullable<
  NonNullable<AvailableDraftPlayerPoolQuery['availableDraftPlayerPool']>[number]
>;

// Wire up the stats
<PlayerCard
  stats={{
    points: item.statistics?.statLineLastSeason?.points ?? undefined,
    goals: item.statistics?.statLineLastSeason?.goals ?? undefined,
    assists: item.statistics?.statLineLastSeason?.assists ?? undefined,
  }}
/>
```

### Query-Derived Types for Array Elements

When working with query results that are arrays, extract the element type:

```typescript
// The query returns: { availableDraftPlayerPool: Array<Player | null> | null }

// Extract the non-null element type:
type AvailablePlayer = NonNullable<
  NonNullable<QueryType['fieldName']>[number]
>;

// This gives you the actual shape returned by the query,
// not the full schema type which may have more fields
```

This is essential because GraphQL queries return partial types matching only the requested fields.

### Update Checklist

- [ ] Traced data flow to identify the gap
- [ ] Updated resolver with `include` (reused existing helpers if available)
- [ ] Updated client query with new fields
- [ ] Ran server codegen (`npm run codegen`)
- [ ] Ran client codegen (`npm run codegen`)
- [ ] Created query-derived type if needed
- [ ] Wired up component to use new data
- [ ] Ran prettier on modified files

---

## Example: Available Draft Player Pool

See the complete implementation example in `resources/docs/GMF_STACK_EXAMPLE.md`.
