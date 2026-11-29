# Centralized Type System Configuration

This document details the type system architecture in the GMF framework, specifically how types flow from the GraphQL schema to both server and client codebases.

**Last Updated**: December 31, 2025

---

## Table of Contents

1. [Overview](#overview)
2. [Type Flow Diagram](#type-flow-diagram)
3. [Codegen Configuration](#codegen-configuration)
4. [Centralized Types (Schema-Derived)](#centralized-types-schema-derived)
5. [Client-Only Types](#client-only-types)
6. [Server-Only Types](#server-only-types)
7. [Client Extensions Pattern](#client-extensions-pattern)
8. [File Reference](#file-reference)

---

## Overview

The GMF type system follows a **single source of truth** principle:

1. **GraphQL Schema** defines the API contract
2. **GraphQL Codegen** generates TypeScript types from the schema
3. **Server** uses generated types in resolvers
4. **Client** uses generated types + query-specific types

This eliminates type drift and ensures compile-time safety across the full stack.

---

## Type Flow Diagram

```
                    ┌─────────────────────────────────┐
                    │       GraphQL Schema            │
                    │   (server/src/graphql/**/*.mts) │
                    │                                 │
                    │   type Player {                 │
                    │     id: ID!                     │
                    │     firstName: String!          │
                    │     lastName: String!           │
                    │     ...                         │
                    │   }                             │
                    └────────────┬────────────────────┘
                                 │
                    ┌────────────┴────────────────────┐
                    │       GraphQL Codegen           │
                    │   npm run codegen (both sides)  │
                    └────────────┬────────────────────┘
                                 │
          ┌──────────────────────┴──────────────────────┐
          │                                             │
          ▼                                             ▼
┌─────────────────────────┐               ┌─────────────────────────┐
│   SERVER TYPES          │               │   CLIENT TYPES          │
│   generated/graphql.ts  │               │   generated/graphql.tsx │
│                         │               │                         │
│ • Schema types          │               │ • Schema types          │
│ • Resolver types        │               │ • Query result types    │
│ • Input types           │               │ • Mutation result types │
│ • Context types         │               │ • Fragment types        │
└────────────┬────────────┘               └────────────┬────────────┘
             │                                         │
             ▼                                         ▼
┌─────────────────────────┐               ┌─────────────────────────┐
│   Server Code           │               │   Client Type Hub       │
│   (resolvers, models)   │               │   src/API/types.ts      │
│                         │               │                         │
│   Uses generated types  │               │ • Re-exports generated  │
│   directly              │               │ • Adds client extensions│
│                         │               │ • Keeps client-only     │
└─────────────────────────┘               └────────────┬────────────┘
                                                       │
                                                       ▼
                                          ┌─────────────────────────┐
                                          │   Client Code           │
                                          │   (components, hooks)   │
                                          │                         │
                                          │   Imports from types.ts │
                                          └─────────────────────────┘
```

---

## Codegen Configuration

### Server Codegen

**File**: `server/codegen.ts`

```typescript
// Generates: server/src/generated/graphql.ts
{
  generates: {
    './src/generated/graphql.ts': {
      plugins: [
        'typescript',
        'typescript-resolvers'
      ]
    }
  }
}
```

**Run**: `cd server && npm run codegen`

### Client Codegen

**File**: `client/codegen.ts`

```typescript
// Generates: client/src/generated/graphql.tsx
{
  schema: 'http://localhost:4000/graphql',  // Points to running server
  documents: 'src/**/*.{ts,tsx}',           // Scans for queries/mutations
  generates: {
    './src/generated/graphql.tsx': {
      plugins: [
        'typescript',
        'typescript-operations',
        'typescript-react-apollo'
      ]
    }
  }
}
```

**Run**: `cd client && npm run codegen`

**Note**: Server must be running for client codegen to fetch schema.

---

## Centralized Types (Schema-Derived)

These types are defined in the GraphQL schema and generated for both server and client. They represent the shared contract between frontend and backend.

### Enums

| Type                   | Schema Location       | Description                            |
| ---------------------- | --------------------- | -------------------------------------- |
| `TargetLeague`         | `LiveDraft/types.mts` | LeagueA, LeagueB, NCAA                         |
| `Position`             | `Players/types.mts`   | Player positions (G, D, M, A, etc.)    |
| `RosterSpot`           | `Roster/types.mts`    | Roster slot identifiers                |
| `RosterPositionFilter` | `Players/types.mts`   | Filter categories for roster positions |
| `InvitationStatus`     | `Messages/types.mts`  | PENDING, ACCEPTED, REJECTED            |
| `PlayerSortField`      | `Players/types.mts`   | Sortable player stat fields            |
| `SortingOrder`         | `Players/types.mts`   | ASC, DESC                              |

### Core Entity Types

| Type               | Schema Location         | Description                      |
| ------------------ | ----------------------- | -------------------------------- |
| `Player`           | `Players/types.mts`     | Player entity with stats         |
| `Team`             | `Team/types.mts`        | Team entity with owner info      |
| `League`           | `League/types.mts`      | League entity with teams         |
| `Draft`            | `LiveDraft/types.mts`   | Draft configuration              |
| `DraftPick`        | `LiveDraft/types.mts`   | Individual draft pick            |
| `ActiveDraftState` | `LiveDraft/types.mts`   | Live draft state (subscriptions) |
| `Season`           | `Season/types.mts`      | Season entity                    |
| `Statistics`       | `PlayerStats/types.mts` | Player statistics                |
| `StatLine`         | `PlayerStats/types.mts` | Individual stat line             |
| `Message`          | `Messages/types.mts`    | User inbox message               |

### Roster Types (Union)

| Type         | Schema Location    | Description                                 |
| ------------ | ------------------ | ------------------------------------------- |
| `Roster`     | `Roster/types.mts` | Union: LeagueARoster \| LeagueBRoster \| NCAARoster |
| `LeagueARoster`  | `Roster/types.mts` | LeagueA-specific roster structure               |
| `LeagueBRoster`  | `Roster/types.mts` | LeagueB-specific roster structure               |
| `NCAARoster` | `Roster/types.mts` | NCAA-specific roster structure              |

### Input Types

| Type          | Schema Location     | Description                |
| ------------- | ------------------- | -------------------------- |
| `PlayerInput` | `Players/types.mts` | Input for player mutations |
| `PlayerSort`  | `Players/types.mts` | Sorting configuration      |

### Response Types

| Type                        | Schema Location       | Description       |
| --------------------------- | --------------------- | ----------------- |
| `DraftPickResponse`         | `LiveDraft/types.mts` | Mutation response |
| `MovePlayersResponse`       | `Roster/types.mts`    | Mutation response |
| `AssignPlayerResponse`      | `Roster/types.mts`    | Mutation response |
| `SetDraftStartTimeResponse` | `LiveDraft/types.mts` | Mutation response |

---

## Client-Only Types

These types exist **only on the client** and have no server equivalent. They are defined in `client/src/API/types.ts`.

### Client State/UI Types

| Type             | Purpose                                   |
| ---------------- | ----------------------------------------- |
| `CurrentUser`    | Authenticated user context (from Cognito) |
| `CurrentMessage` | Currently displayed message in UI         |
| `RosterAction`   | UI state: MOVE or ADD/DROP mode           |
| `SortColumnName` | UI sorting column selection               |
| `QueryType`      | Client query categorization               |
| `FlexQuery`      | Flexible query structure for filters      |
| `MessageType`    | Message classification enum               |

### Request Helper Types

| Type                      | Purpose                           |
| ------------------------- | --------------------------------- |
| `DropPlayerRequestObject` | Structured data for drop mutation |
| `SwapPlayerObject`        | Combined add/drop request         |
| `SwapAddPlayerObject`     | Add portion of swap               |
| `SwapDropPlayerObject`    | Drop portion of swap              |

### Client Extensions (Extending Generated Types)

| Extension      | Base Type               | Added Value  | Reason                      |
| -------------- | ----------------------- | ------------ | --------------------------- |
| `TargetLeague` | `GeneratedTargetLeague` | `'NOLEAGUE'` | UI "no selection" state     |
| `Position`     | `GeneratedPosition`     | `'ALL'`      | Filter "show all" option    |
| `RosterSpot`   | `GeneratedRosterSpot`   | `'NONE'`     | Filter "no selection" state |

### Legacy/Deprecated Types

These exist for backwards compatibility and should be migrated away from:

| Type                                    | Replacement                  |
| --------------------------------------- | ---------------------------- |
| `PlayerData`                            | Use query-specific types     |
| `Players`                               | Use query-specific types     |
| `LeagueById`                            | Use `LeagueByIdQuery`        |
| `TeamById`                              | Use `TeamByIdQuery`          |
| `LeaguesData`                           | Use query-specific types     |
| `PublicLeaguesData`                     | Use query-specific types     |
| `TeamsData`                             | Use query-specific types     |
| `RosterData`                            | Use `Roster` directly        |
| `AddPlayerToTeamRosterMutationResponse` | Use generated mutation types |

---

## Server-Only Types

These types exist **only on the server** and are not exposed to clients.

### Database Model Types

Located in `server/src/models/`:

| Type                   | File            | Description                |
| ---------------------- | --------------- | -------------------------- |
| `PlayersAttributes`    | `Players.ts`    | Sequelize model attributes |
| `TeamsAttributes`      | `Teams.ts`      | Sequelize model attributes |
| `LeaguesAttributes`    | `Leagues.ts`    | Sequelize model attributes |
| `DraftPicksAttributes` | `DraftPicks.ts` | Sequelize model attributes |
| `StatisticsAttributes` | `Statistics.ts` | Sequelize model attributes |
| `*CreationAttributes`  | Various         | Sequelize creation types   |

### Resolver Context Types

| Type                   | Location  | Description                            |
| ---------------------- | --------- | -------------------------------------- |
| `Context`              | Generated | Apollo resolver context with db access |
| `ResolversTypes`       | Generated | All resolver return types              |
| `ResolversParentTypes` | Generated | Parent type mapping                    |

### Internal Service Types

| Type                       | Purpose                          |
| -------------------------- | -------------------------------- |
| Database connection config | Environment-specific DB settings |
| Migration metadata         | Sequelize migration tracking     |
| Logging configuration      | Server-side logging setup        |

---

## Client Extensions Pattern

When a client needs values that don't exist on the server (like UI states), use the **extension pattern**:

### Implementation

```typescript
// 1. Import generated enum
import { TargetLeague as GeneratedTargetLeague } from "../generated/graphql";

// 2. Create extended type (union with literal)
export type TargetLeague = GeneratedTargetLeague | "NOLEAGUE";

// 3. Create extended const object (for runtime use)
export const TargetLeague = {
  ...GeneratedTargetLeague,
  NOLEAGUE: "NOLEAGUE" as const,
} as const;
```

### Usage

```typescript
// Type annotations work with extended type
const league: TargetLeague = "NOLEAGUE"; // ✅ Valid
const league: TargetLeague = "LeagueA"; // ✅ Valid

// Runtime comparisons work
if (league === TargetLeague.NOLEAGUE) {
} // ✅ Valid
if (league === TargetLeague.LeagueA) {
} // ✅ Valid
```

### When to Use

Use client extensions when:

- UI needs a "none/all/empty" state
- Filter controls need an "any" option
- Client state doesn't map to server data

Do NOT use client extensions when:

- The value should be persisted to database
- The server needs to understand the value
- It represents actual business data

---

## File Reference

### Source of Truth

| File                                    | Role                                           |
| --------------------------------------- | ---------------------------------------------- |
| `server/src/graphql/**/*.mts` | Schema definitions (types, queries, mutations) |

### Generated Files (Do Not Edit)

| File                                        | Generated From   | Contains                         |
| ------------------------------------------- | ---------------- | -------------------------------- |
| `server/src/generated/graphql.ts` | Schema           | Server types, resolver types     |
| `client/src/generated/graphql.tsx`   | Schema + Queries | Client types, hooks, query types |

### Client Type Hub

| File                             | Role                                                                   |
| -------------------------------- | ---------------------------------------------------------------------- |
| `client/src/API/types.ts` | Re-exports generated types, adds extensions, defines client-only types |

### Import Convention

```typescript
// ✅ CORRECT: Import from types.ts (goes through the hub)
import { Player, Team, TargetLeague } from "@/src/API/types";

// ❌ AVOID: Direct import from generated (bypasses extensions)
import { Player } from "@/src/generated/graphql";

// ✅ EXCEPTION: Query-specific types come from generated
import { RosterQuery, TeamByIdQuery } from "@/src/generated/graphql";
```

---

## Maintenance

### When Schema Changes

1. Update schema files in `server/src/graphql/`
2. Run `npm run codegen` on server
3. Run `npm run codegen` on client
4. Check for TypeScript errors
5. Update `types.ts` if new types need extensions

### When Adding Client-Only Types

1. Add to `client/src/API/types.ts`
2. Document in this file under "Client-Only Types"
3. Add JSDoc comments explaining purpose

### When Deprecating Types

1. Add `@deprecated` JSDoc tag with replacement
2. Document in this file under "Legacy/Deprecated"
3. Migrate usages incrementally
