# GMF Stack Example: Available Draft Player Pool Feature

This document walks through a complete full-stack feature implementation using the GMF architecture, from server to client.

> **Illustrative domain.** The entities below (`Draft`, `DraftPick`, `Player`, `Statistics`) are a sample domain used only to show the GMF server→client flow. They are not part of the `otto-gmf` stack. Your product's real models, enums, and tables live in your project's `otto.local` (see `OTTO_LOCAL_HANDOFF.md`).

---

## Overview

**Feature**: Create a query to fetch players available for drafting (not yet picked) based on `draftId`.

**Key Insight**: No database migrations needed - existing tables already support this logic.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                           CLIENT                                │
│  ┌─────────────────────────┐    ┌────────────────────────────┐  │
│  │ useAvailableDraftPlayer │───▶│ GET_AVAILABLE_DRAFT_PLAYER │  │
│  │ Pool (hook)             │    │ _POOL (query)              │  │
│  └─────────────────────────┘    └────────────────────────────┘  │
└────────────────────────────────────┬────────────────────────────┘
                                     │ GraphQL
                                     ▼
┌─────────────────────────────────────────────────────────────────┐
│                           SERVER                                │
│  ┌─────────────────────────┐    ┌────────────────────────────┐  │
│  │ availableDraftPlayerPool│───▶│ DraftPicks + Players       │  │
│  │ (resolver)              │    │ (database tables)          │  │
│  └─────────────────────────┘    └────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Query Logic

1. **Input**: `draftId: ID!`
2. **Lookup** the `Draft` to get its `targetLeague` (an app-defined enum; the concrete values live in the app's `otto.local`)
3. **Find** all `DraftPicks` for this draft where `playerId IS NOT NULL` (already drafted)
4. **Return** all `Players` where:
   - `targetLeague` matches the draft's target league
   - `id NOT IN (drafted player IDs)`

---

## Implementation Steps

### Step 1: Server - Add Query Type Definition

**File**: `<server-root>/src/graphql/LiveDraft/queries.mts`

Add new query to the GraphQL schema:

```graphql
availableDraftPlayerPool(draftId: ID!): [Player]
```

**Full file after change**:

```typescript
export const queries = `#graphql
  getDraftSchedules(userId: String!): [DraftStatus]
  getDraftByLeagueId(leagueId: Int): Draft
  availableDraftPlayerPool(draftId: ID!): [Player]
`;
```

---

### Step 2: Server - Add Resolver

**File**: `<server-root>/src/graphql/LiveDraft/resolvers.mts`

Add to the `queries` object:

```typescript
availableDraftPlayerPool: async (_root: any, args: { draftId: string }, { db }: any, _info: any) => {
  try {
    // 1. Get the draft to determine targetLeague
    const draft = await db.Draft.findByPk(args.draftId);
    if (!draft) {
      throw new Error(`Draft with id ${args.draftId} not found`);
    }

    // 2. Find all players already drafted in this draft
    const draftedPicks = await db.DraftPick.findAll({
      where: {
        draftId: args.draftId,
        playerId: { [Op.ne]: null }
      },
      attributes: ['playerId'],
    });
    const draftedPlayerIds = draftedPicks.map((p: any) => p.playerId);

    // 3. Return all players for this league NOT in the drafted list
    const availablePlayers = await db.Player.findAll({
      where: {
        targetLeague: draft.targetLeague,
        id: { [Op.notIn]: draftedPlayerIds.length > 0 ? draftedPlayerIds : [0] },
      },
    });

    return availablePlayers;
  } catch (error) {
    console.error('Error fetching available draft player pool:', error);
    throw error;
  }
},
```

---

### Step 3: Run Server Codegen

Generate TypeScript types from the GraphQL schema:

```bash
cd <server-root> && npm run codegen
```

This updates `<server-root>/src/generated/graphql.ts` with the new query type.

---

### Step 4: Client - Add Query

**File**: `<client-root>/src/API/queries.ts`

Add the new GraphQL query:

```typescript
export const GET_AVAILABLE_DRAFT_PLAYER_POOL = gql`
  query AvailableDraftPlayerPool($draftId: ID!) {
    availableDraftPlayerPool(draftId: $draftId) {
      id
      firstName
      lastName
      position
      jersey
      team
      targetLeague
    }
  }
`;
```

---

### Step 5: Run Client Codegen

Sync types from server schema to client:

```bash
cd <client-root> && npm run codegen
```

This generates `AvailableDraftPlayerPoolQuery` type in `<client-root>/src/generated/graphql.tsx`.

---

### Step 6: Client - Create Hook

**File**: `<client-root>/src/hooks/useAvailableDraftPlayerPool.ts` (new file)

```typescript
import { useQuery } from "@apollo/client";
import { GET_AVAILABLE_DRAFT_PLAYER_POOL } from "../API/queries";
import { AvailableDraftPlayerPoolQuery } from "../generated/graphql";

interface UseAvailableDraftPlayerPoolOptions {
  skip?: boolean;
  onCompleted?: (data: AvailableDraftPlayerPoolQuery) => void;
  onError?: (error: Error) => void;
}

/**
 * Hook to fetch players available for drafting (not yet picked).
 * @param draftId - The ID of the draft
 * @param options - Optional query options
 */
export function useAvailableDraftPlayerPool(
  draftId: string | null | undefined,
  options?: UseAvailableDraftPlayerPoolOptions
) {
  const { loading, error, data, refetch } =
    useQuery<AvailableDraftPlayerPoolQuery>(GET_AVAILABLE_DRAFT_PLAYER_POOL, {
      variables: { draftId: draftId! },
      skip: !draftId || options?.skip,
      fetchPolicy: "cache-and-network",
      onCompleted: options?.onCompleted,
      onError: options?.onError,
    });

  return {
    loading,
    error,
    data,
    refetch,
    availablePlayers: data?.availableDraftPlayerPool ?? [],
  };
}
```

---

## Files Modified/Created Summary

| Action | File                                                     | Description               |
| ------ | -------------------------------------------------------- | ------------------------- |
| Modify | `<server-root>/src/graphql/LiveDraft/queries.mts`     | Add query type definition |
| Modify | `<server-root>/src/graphql/LiveDraft/resolvers.mts`   | Add resolver logic        |
| Modify | `<client-root>/src/API/queries.ts`                       | Add client-side query     |
| Create | `<client-root>/src/hooks/useAvailableDraftPlayerPool.ts` | Create hook               |

---

## Why No Migrations?

The existing `DraftPicks` table already tracks which players have been drafted via the `playerId` column:

- When `playerId IS NULL` → the pick slot is empty (not yet used)
- When `playerId` has a value → that player has been drafted

This allows us to query for available players without any schema changes.

---

## Type Flow (Codegen)

```
Server Schema (queries.mts, types.mts)
         │
         ▼
Server Codegen (npm run codegen)
         │
         ▼
server/src/generated/graphql.ts
         │
         │ (schema introspection via running server)
         ▼
Client Codegen (npm run codegen)
         │
         ▼
client/src/generated/graphql.tsx
         │
         ▼
Client Hook (useAvailableDraftPlayerPool.ts)
```

---

## Usage Example

```typescript
// In DraftScreen.tsx or similar
import { useAvailableDraftPlayerPool } from "@/src/hooks/useAvailableDraftPlayerPool";

export default function DraftScreen({ draftId }: { draftId: string }) {
  const { loading, error, availablePlayers, refetch } =
    useAvailableDraftPlayerPool(draftId);

  if (loading) return <ActivityIndicator />;
  if (error) return <Text>Error: {error.message}</Text>;

  return (
    <FlatList
      data={availablePlayers}
      renderItem={({ item }) => (
        <PlayerCard player={item} onDraft={() => handleDraft(item.id)} />
      )}
    />
  );
}
```

---

## GMF Pattern Summary

1. **Define schema** on server (queries.mts, types.mts)
2. **Implement resolver** on server (resolvers.mts)
3. **Run server codegen** to generate server types
4. **Add query** on client (queries.ts)
5. **Run client codegen** to sync types
6. **Create hook** on client for clean API consumption
7. **Use hook** in React Native components

---

## Addendum: Updating the Feature to Include Statistics

After the initial implementation, the player cards showed dashes for stats. Here's how we traced and fixed it:

### Problem

Stats columns (points, goals, assists) showing dashes instead of values.

### Trace

```
UI (PlayerCard stats={{}}) → Component → Hook → Query → Resolver
                                                          ↑ GAP!
                                                Resolver not including Statistics
```

### Fix: Update Resolver

**File**: `<server-root>/src/graphql/LiveDraft/resolvers.mts`

```typescript
import { statLineData } from '../_helpers/statLineHelpers.mts';  // Reuse existing helper

// Updated query with include
const availablePlayers = await db.Player.findAll({
  where: { ... },
  include: [
    {
      model: db.Statistics,
      as: 'statistics',
      include: statLineData(db, draft.targetLeague),
    },
  ],
});
```

### Fix: Update Client Query

**File**: `<client-root>/src/API/queries.ts`

```typescript
export const GET_AVAILABLE_DRAFT_PLAYER_POOL = gql`
  query AvailableDraftPlayerPool($draftId: ID!) {
    availableDraftPlayerPool(draftId: $draftId) {
      id
      firstName
      lastName
      position
      jersey
      team
      statistics {
        id
        playerId
        season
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

### Fix: Wire Up Component

**File**: `<client-root>/src/views/Draft/_screens/DraftScreen.tsx`

```typescript
// Query-derived type for proper typing
type AvailablePlayer = NonNullable<
  NonNullable<AvailableDraftPlayerPoolQuery["availableDraftPlayerPool"]>[number]
>;

// In renderPlayer:
<PlayerCard
  stats={{
    points: item.statistics?.statLineLastSeason?.points ?? undefined,
    goals: item.statistics?.statLineLastSeason?.goals ?? undefined,
    assists: item.statistics?.statLineLastSeason?.assists ?? undefined,
  }}
/>;
```

### Key Learnings

1. **Trace backwards** from UI to find the gap
2. **Reuse existing helpers** (statLineData was already used in PlayerStats domain)
3. **Run codegen on both sides** after schema changes
4. **Use query-derived types** when full schema types don't match query shape
