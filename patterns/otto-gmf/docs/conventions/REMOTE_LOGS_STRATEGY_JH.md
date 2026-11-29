# Remote Logs Strategy - Production Monitoring

## Overview

This document outlines a strategy for implementing persistent remote logging across the laxapp fullstack application. These logs provide production-level observability into how queries, mutations, and user actions behave in real-world conditions.

---

## /GMF Extension: Fullstack Debug Mode

### Concept

The `/gmf-debug` command activates a **fullstack debugging mode** that correlates logs across client and server to trace a user action from button press to database and back. This is specifically optimized for identifying bugs that span multiple layers of the stack.

### How It Works

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         /gmf-debug Flow                                  │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│   CLIENT (React Native)              SERVER (GraphQL/Sequelize)         │
│   ┌─────────────────────┐            ┌─────────────────────┐            │
│   │ 1. User Action      │            │                     │            │
│   │    (button press)   │───────────▶│ 3. Resolver Entry   │            │
│   │                     │  GraphQL   │    (args logged)    │            │
│   │ 2. Query/Mutation   │  Request   │                     │            │
│   │    dispatched       │            │ 4. DB Operations    │            │
│   │    (vars logged)    │            │    (queries logged) │            │
│   │                     │◀───────────│                     │            │
│   │ 6. Response         │  GraphQL   │ 5. Resolver Exit    │            │
│   │    received         │  Response  │    (result logged)  │            │
│   │    (data logged)    │            │                     │            │
│   └─────────────────────┘            └─────────────────────┘            │
│                                                                          │
│                              ▼                                           │
│                    ┌─────────────────────┐                              │
│                    │   NDJSON Log File   │                              │
│                    │   (.cursor/debug.log)│                              │
│                    │                     │                              │
│                    │  Correlated by:     │                              │
│                    │  - traceId          │                              │
│                    │  - hypothesisId     │                              │
│                    │  - timestamp        │                              │
│                    └─────────────────────┘                              │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### Fullstack Trace ID

The key to fullstack debugging is a **traceId** that travels from client to server and back:

```typescript
// Client: Generate traceId before GraphQL call
const traceId = `trace_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

// Pass traceId in GraphQL context/headers
const { data } = await client.mutate({
  mutation: ADD_PLAYER_TO_ROSTER,
  variables: { playerId, teamId, rosterSpot },
  context: {
    headers: { 'x-trace-id': traceId }
  }
});

// Server: Extract and include in all logs
const traceId = context.req.headers['x-trace-id'];
await remoteLog({ traceId, action: 'addPlayerToTeamRoster', ... });
```

### /gmf-debug Workflow

When debugging with `/gmf-debug`, the agent follows this systematic approach:

1. **Hypothesis Generation** - Generate 3-5 specific hypotheses about where the bug might be
2. **Instrumentation Injection** - Add targeted logging at:
   - Client: Before query/mutation dispatch
   - Client: After response received
   - Server: Resolver entry (with args)
   - Server: Database operation results
   - Server: Resolver exit (with result or error)
3. **User Reproduction** - User triggers the action
4. **Log Analysis** - Read NDJSON log file and correlate entries by traceId/timestamp
5. **Hypothesis Evaluation** - Mark each hypothesis as CONFIRMED/REJECTED/INCONCLUSIVE
6. **Fix with Evidence** - Only fix when log evidence provides 100% confidence
7. **Verification** - User reproduces, compare before/after logs

### Instrumentation Placement Strategy

#### Priority 1: Entry/Exit Points (Always Instrument)

```typescript
// Server resolver - ENTRY
async addPlayerToTeamRoster(_parent, args, { db }, _info) {
  // #region gmf-debug
  await gmfLog({ point: 'entry', resolver: 'addPlayerToTeamRoster', args });
  // #endregion
  
  try {
    const result = await doWork();
    
    // #region gmf-debug
    await gmfLog({ point: 'exit', resolver: 'addPlayerToTeamRoster', success: true, resultId: result.id });
    // #endregion
    
    return result;
  } catch (error) {
    // #region gmf-debug
    await gmfLog({ point: 'exit', resolver: 'addPlayerToTeamRoster', success: false, error: error.message });
    // #endregion
    throw error;
  }
}
```

#### Priority 2: Data Transformation Points

```typescript
// Before critical operation
await gmfLog({ point: 'pre_db', data: { playerId, teamId, rosterSpot } });

// After critical operation
const result = await db.ActivePlayersForLeague.create({ ... });
await gmfLog({ point: 'post_db', data: { createdId: result.id, success: !!result } });
```

#### Priority 3: Conditional Branch Points

```typescript
switch (team.targetLeague) {
  case 'LeagueA':
    await gmfLog({ point: 'branch', branch: 'LeagueA', teamId: team.id });
    // LeagueA logic
    break;
  case 'LeagueB':
    await gmfLog({ point: 'branch', branch: 'LeagueB', teamId: team.id });
    // LeagueB logic
    break;
}
```

### GMF Debug Log Schema

```typescript
interface GMFDebugLogEntry {
  // Correlation
  traceId: string;           // Ties client + server logs together
  hypothesisId: string;      // Which hypothesis this log tests (A, B, C, etc.)
  
  // Location
  source: 'client' | 'server';
  location: string;          // e.g., 'Roster/resolvers.mts:42'
  point: 'entry' | 'exit' | 'pre_db' | 'post_db' | 'branch' | 'error';
  
  // Context
  resolver?: string;
  action?: string;
  args?: Record<string, any>;
  
  // Outcome
  success?: boolean;
  error?: string;
  data?: Record<string, any>;
  
  // Timing
  timestamp: number;
  durationMs?: number;
}
```

### Example: Debugging a Roster Mutation

**Problem:** "Swap player" mutation fails silently

**Hypotheses:**
- A: `dropPlayer.id` is undefined on client
- B: `ActivePlayersForLeague.destroy()` fails silently
- C: `updateRosterSpot()` throws but error is swallowed
- D: Transaction rollback occurs but isn't logged

**Instrumentation:**

```typescript
// Client (RosterScreen.tsx)
// #region gmf-debug (Hypothesis A)
await gmfLog({ hypothesisId: 'A', point: 'entry', action: 'swapPlayers', 
  data: { addPlayerId: addPlayer?.id, dropPlayerId: dropPlayer?.id } });
// #endregion

// Server (Roster/resolvers.mts)
swapPlayers: async (_parent, args, { db }, _info) => {
  // #region gmf-debug (Hypothesis A,B)
  await gmfLog({ hypothesisId: 'A,B', point: 'entry', resolver: 'swapPlayers',
    args: { addPlayerId: args.addPlayer?.id, dropPlayerId: args.dropPlayer?.id } });
  // #endregion
  
  try {
    return await db.sequelize.transaction(async () => {
      const destroyResult = await db.ActivePlayersForLeague.destroy({ ... });
      
      // #region gmf-debug (Hypothesis B)
      await gmfLog({ hypothesisId: 'B', point: 'post_db', action: 'destroy',
        data: { rowsDeleted: destroyResult } });
      // #endregion
      
      const updateResult = await updateRosterSpot(db, ...);
      
      // #region gmf-debug (Hypothesis C)
      await gmfLog({ hypothesisId: 'C', point: 'post_db', action: 'updateRosterSpot',
        data: { resultId: updateResult?.id } });
      // #endregion
      
      return updateResult;
    });
  } catch (error) {
    // #region gmf-debug (Hypothesis C,D)
    await gmfLog({ hypothesisId: 'C,D', point: 'error', resolver: 'swapPlayers',
      error: error.message, errorType: error.constructor.name });
    // #endregion
    throw error;
  }
}
```

**Log Output (NDJSON):**

```json
{"hypothesisId":"A","point":"entry","source":"client","action":"swapPlayers","data":{"addPlayerId":16,"dropPlayerId":92},"timestamp":1735500000000}
{"hypothesisId":"A,B","point":"entry","source":"server","resolver":"swapPlayers","args":{"addPlayerId":16,"dropPlayerId":92},"timestamp":1735500000050}
{"hypothesisId":"B","point":"post_db","source":"server","action":"destroy","data":{"rowsDeleted":1},"timestamp":1735500000100}
{"hypothesisId":"C,D","point":"error","source":"server","resolver":"swapPlayers","error":"notNull Violation: ActivePlayersForLeagues.id cannot be null","timestamp":1735500000150}
```

**Analysis:**
- Hypothesis A: REJECTED - IDs are defined
- Hypothesis B: REJECTED - destroy succeeded (rowsDeleted: 1)
- Hypothesis C: CONFIRMED - error occurred after updateRosterSpot
- Hypothesis D: INCONCLUSIVE - need to check transaction behavior

### GMF Debug Utility Functions

```typescript
// Shared utility for both client and server
// server/src/utils/gmfDebug.ts
// client/src/utils/gmfDebug.ts

const GMF_DEBUG_ENDPOINT = process.env.GMF_DEBUG_ENDPOINT || 'http://127.0.0.1:7242/ingest';

export async function gmfLog(entry: Partial<GMFDebugLogEntry>): Promise<void> {
  const fullEntry = {
    ...entry,
    timestamp: Date.now(),
    source: typeof window !== 'undefined' ? 'client' : 'server',
  };
  
  try {
    await fetch(GMF_DEBUG_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fullEntry),
    });
  } catch {
    // Silent fail during debug - don't break the app
  }
}
```

### Cleanup: Removing Debug Instrumentation

All GMF debug code uses `// #region gmf-debug` markers for easy identification and removal:

```bash
# Find all debug instrumentation
grep -r "#region gmf-debug" server/ client/

# Verify removal
grep -c "#region gmf-debug" server/**/*.mts client/**/*.tsx
```

---

## Goals

1. **Visibility** - Understand how the app behaves in production
2. **Debugging** - Quickly identify and diagnose production issues
3. **Performance** - Track query/mutation timing and bottlenecks
4. **Usage Patterns** - Understand which features are used and how
5. **Error Tracking** - Capture and aggregate errors with context

---

## Log Categories

### 1. GraphQL Resolver Logs (Server)

**Purpose:** Track query/mutation execution, timing, and errors on the server.

**Key Locations:**

| Resolver File | What to Log |
|--------------|-------------|
| `Leagues/resolvers.mts` | League queries by user, league creation/updates |
| `Team/resolvers.mts` | Team lookups, team creation, team removal |
| `Roster/resolvers.mts` | Add/drop/swap/move player operations |
| `PlayerStats/resolvers.mts` | Player queries with filters, stat updates |
| `LiveDraft/resolvers.mts` | Draft operations, pick submissions |
| `User/resolvers.mts` | User authentication, profile updates |

**Example - Roster Mutation Logging:**

```typescript
// In Roster/resolvers.mts - addPlayerToTeamRoster
const mutations = {
  addPlayerToTeamRoster: async (_parent, args, { db }, _info) => {
    const startTime = Date.now();
    const logContext = {
      action: 'addPlayerToTeamRoster',
      playerId: args.playerId,
      teamId: args.teamId,
      leagueId: args.leagueId,
      rosterSpot: args.rosterSpot,
      targetLeague: args.targetLeague,
    };
    
    try {
      // ... mutation logic ...
      
      await remoteLog({
        level: 'info',
        category: 'roster_mutation',
        ...logContext,
        success: true,
        durationMs: Date.now() - startTime,
      });
      
      return result;
    } catch (error) {
      await remoteLog({
        level: 'error',
        category: 'roster_mutation',
        ...logContext,
        success: false,
        error: error.message,
        durationMs: Date.now() - startTime,
      });
      throw error;
    }
  },
};
```

### 2. Database Operation Logs (Server)

**Purpose:** Track slow queries, failed transactions, connection issues.

**Key Locations:**

| Area | What to Log |
|------|-------------|
| Transaction blocks | Start/commit/rollback events |
| Complex queries | Queries with multiple includes/joins |
| Bulk operations | Mass updates or deletes |

**Example - Transaction Logging:**

```typescript
return await db.sequelize.transaction(async (t) => {
  await remoteLog({
    level: 'debug',
    category: 'db_transaction',
    action: 'transaction_start',
    resolver: 'movePlayers',
  });
  
  // ... transaction logic ...
  
  await remoteLog({
    level: 'info',
    category: 'db_transaction',
    action: 'transaction_commit',
    resolver: 'movePlayers',
    durationMs: Date.now() - startTime,
  });
});
```

### 3. Client-Side Action Logs (React Native)

**Purpose:** Track user interactions, screen navigation, and client-side errors.

**Key Locations:**

| Component/Hook | What to Log |
|---------------|-------------|
| `navIndex.tsx` | Screen navigation, drawer opens |
| `useDraftSchedules.ts` | Draft data fetch attempts |
| `useLeagueById.ts` | League detail fetches |
| `useTeamById.ts` | Team detail fetches |
| Screen components | Button presses, form submissions |

**Example - Hook Logging:**

```typescript
// In useDraftSchedules.ts
export function useDraftSchedules(userId: string | undefined) {
  const { data, loading, error } = useQuery(GET_DRAFT_SCHEDULES, {
    variables: { userId },
    skip: !userId,
    onCompleted: (data) => {
      remoteLog({
        level: 'info',
        category: 'client_query',
        action: 'draft_schedules_loaded',
        userId,
        draftsCount: data?.getDraftSchedules?.length ?? 0,
      });
    },
    onError: (error) => {
      remoteLog({
        level: 'error',
        category: 'client_query',
        action: 'draft_schedules_failed',
        userId,
        error: error.message,
      });
    },
  });
  
  return { data, loading, error };
}
```

### 4. Authentication & Session Logs

**Purpose:** Track login attempts, session management, and auth failures.

**Key Locations:**

| Area | What to Log |
|------|-------------|
| `UserContext.tsx` | User session state changes |
| `findOrCreateCurrentUser` | New user creation, returning user login |
| Protected routes | Unauthorized access attempts |

### 5. Critical Business Logic Logs

**Purpose:** Track high-value operations that affect data integrity.

**Priority Operations:**

| Operation | Priority | Why |
|-----------|----------|-----|
| Draft pick submission | HIGH | Irreversible, time-sensitive |
| League creation | HIGH | Sets up cascading data |
| Player add/drop | HIGH | Affects multiple users in league |
| Commissioner actions | HIGH | Admin-level changes |
| Team removal | HIGH | Cascading deletes |

---

## Log Schema

### Standard Log Entry

```typescript
interface RemoteLogEntry {
  // Required
  timestamp: string;          // ISO 8601 format
  level: 'debug' | 'info' | 'warn' | 'error';
  category: string;           // e.g., 'roster_mutation', 'client_query'
  action: string;             // e.g., 'addPlayerToTeamRoster'
  
  // Context (include when available)
  userId?: string;
  teamId?: number;
  leagueId?: number;
  targetLeague?: 'LeagueA' | 'LeagueB';
  
  // Outcome
  success?: boolean;
  durationMs?: number;
  error?: string;
  
  // Environment
  env: 'development' | 'staging' | 'production';
  source: 'server' | 'client';
  version?: string;           // App version
}
```

---

## Implementation Approach

### Phase 1: Core Infrastructure

1. **Create logging utility module**
   - `server/src/utils/remoteLogger.ts`
   - `client/src/utils/remoteLogger.ts`

2. **Configure remote endpoint**
   - Use environment variables for endpoint URL
   - Implement batching to reduce network calls
   - Add retry logic for failed sends

### Phase 2: Critical Path Logging

Add logs to these high-priority areas first:

1. All roster mutations (add, drop, swap, move)
2. Draft operations (picks, scheduling)
3. League creation and team management
4. Authentication events

### Phase 3: Observability Expansion

1. Add timing metrics to all GraphQL resolvers
2. Implement client-side error boundary logging
3. Add navigation tracking
4. Performance metrics (query times, render times)

---

## Remote Logging Utility (Example Implementation)

### Server-Side (TypeScript)

```typescript
// server/src/utils/remoteLogger.ts

const REMOTE_LOG_ENDPOINT = process.env.REMOTE_LOG_ENDPOINT;
const LOG_BATCH_SIZE = 10;
const LOG_FLUSH_INTERVAL_MS = 5000;

let logBuffer: RemoteLogEntry[] = [];

interface RemoteLogEntry {
  timestamp: string;
  level: 'debug' | 'info' | 'warn' | 'error';
  category: string;
  action: string;
  [key: string]: any;
}

export async function remoteLog(entry: Omit<RemoteLogEntry, 'timestamp' | 'env' | 'source'>): Promise<void> {
  const fullEntry: RemoteLogEntry = {
    ...entry,
    timestamp: new Date().toISOString(),
    env: process.env.NODE_ENV || 'development',
    source: 'server',
  };
  
  logBuffer.push(fullEntry);
  
  if (logBuffer.length >= LOG_BATCH_SIZE) {
    await flushLogs();
  }
}

async function flushLogs(): Promise<void> {
  if (logBuffer.length === 0 || !REMOTE_LOG_ENDPOINT) return;
  
  const logsToSend = [...logBuffer];
  logBuffer = [];
  
  try {
    await fetch(REMOTE_LOG_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ logs: logsToSend }),
    });
  } catch (error) {
    // Fallback to console in case of network failure
    console.error('[RemoteLog] Failed to send logs:', error);
    // Optionally re-queue logs
  }
}

// Flush remaining logs periodically
setInterval(flushLogs, LOG_FLUSH_INTERVAL_MS);
```

### Client-Side (React Native)

```typescript
// client/src/utils/remoteLogger.ts

import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const REMOTE_LOG_ENDPOINT = Constants.expoConfig?.extra?.remoteLogEndpoint;

export async function remoteLog(entry: {
  level: 'debug' | 'info' | 'warn' | 'error';
  category: string;
  action: string;
  [key: string]: any;
}): Promise<void> {
  const fullEntry = {
    ...entry,
    timestamp: new Date().toISOString(),
    env: __DEV__ ? 'development' : 'production',
    source: 'client',
    version: Constants.expoConfig?.version,
  };
  
  try {
    if (REMOTE_LOG_ENDPOINT) {
      await fetch(REMOTE_LOG_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fullEntry),
      });
    }
  } catch (error) {
    // Silent fail - don't disrupt user experience
    if (__DEV__) {
      console.log('[RemoteLog]', fullEntry);
    }
  }
}
```

---

## Log Levels Guide

| Level | When to Use | Example |
|-------|-------------|---------|
| `debug` | Detailed flow tracing (dev/staging only) | Transaction start/end |
| `info` | Normal operations worth tracking | Player added to roster |
| `warn` | Unexpected but handled situations | User tried invalid action |
| `error` | Failures that need attention | Database connection failed |

---

## Recommended Remote Log Services

| Service | Pros | Cons |
|---------|------|------|
| **Datadog** | Full APM, mobile SDK | Cost at scale |
| **Logtail** | Simple, good free tier | Less features |
| **Axiom** | Generous free tier, fast | Newer service |
| **AWS CloudWatch** | If already on AWS | Complex setup |
| **Custom Endpoint** | Full control | Must build/maintain |

---

## Privacy Considerations

**DO NOT LOG:**
- Passwords or tokens
- Full email addresses (mask: `j***@gmail.com`)
- Personal identifying information
- Payment details

**ALWAYS LOG:**
- User ID (UUID is fine)
- Action taken
- Timestamp
- Success/failure status

---

## Next Steps

1. [ ] Choose remote logging service
2. [ ] Create `remoteLogger.ts` utility modules
3. [ ] Add environment variables for endpoints
4. [ ] Implement Phase 2 logging (critical paths)
5. [ ] Set up log dashboard/alerts
6. [ ] Document log categories for team

---

## Date

December 29, 2025

