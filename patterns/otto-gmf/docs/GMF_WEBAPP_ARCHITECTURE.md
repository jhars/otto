# GMF WebApp Architecture

This document defines the architecture and conventions for web applications in the `/webApps` folder—the third application layer of the LAX production project.

**Last Updated:** January 2026

---

## Overview

The `/webApps` folder contains **administrative and management web applications** that interact with live data through the shared GraphQL API. These are distinct from the mobile client (`/<client-root>`) and complement it by providing tools for:

- League administration and management
- Content moderation and oversight
- Analytics dashboards and reporting
- Data entry and bulk operations
- Commissioner tools and league settings
- Any web-based tooling that supports the mobile app ecosystem

---

## Project Structure

```
/production
├── client/
│   └── <client-name>/       # React Native mobile app (iOS/Android/Web via Expo)
├── server/
│   └── <server-name>/       # Node.js GraphQL API server
├── webApps/                  # Web application repository
│   ├── README.md            # WebApps overview and conventions
│   ├── {app-name}/          # Individual web application
│   │   ├── README.md        # App-specific documentation
│   │   ├── src/
│   │   │   ├── generated/   # GraphQL codegen output (web-specific)
│   │   │   ├── components/  # React components
│   │   │   ├── pages/       # Page components / routes
│   │   │   ├── hooks/       # Custom hooks including GraphQL hooks
│   │   │   ├── api/         # GraphQL queries, mutations, fragments
│   │   │   └── utils/       # Utilities and helpers
│   │   ├── codegen.ts       # GraphQL codegen config for this app
│   │   ├── package.json
│   │   └── ...
│   └── {another-app}/       # Another web application
└── resources/
    └── gql-mcp-fullstack-code-designer/
        └── docs/
            └── GMF_WEBAPP_ARCHITECTURE.md  # This file
```

---

## Application Communication Boundaries

> **This section defines the most important architectural rule for webApps.** Every code change touching a webApp must be evaluated against these boundaries.

WebApps are the **third application tier** in the GMF architecture, alongside the Mobile Client and GraphQL API Server. Each tier has strict ownership and communication rules (see also `GMF_FRAMEWORK_SPECS.md → Application Communication Boundaries`).

### Server Communication Rule: Isolated Domain Directory

**Every webApp communicates with the server through its own standalone domain directory.** This directory lives on the server at `<server-root>/src/graphql/{AppName}/` and contains ALL of that webApp's GraphQL resolvers, mutations, queries, and types.

```
<server-root>/src/graphql/
├── Commissioner/        # Mobile client domain
├── Leagues/             # Mobile client domain
├── Roster/              # Mobile client domain
├── AdminDashboardApp/   # ← WebApp domain (<webapp-name>)
│   ├── resolvers.mts
│   ├── mutations.mts
│   ├── queries.mts
│   ├── types.mts
│   └── _services/       # Server-side business logic for this domain
└── ...
```

**Rules:**
- A webApp **must never** use resolvers, mutations, or queries defined in another domain directory (e.g., a webApp should not call mobile-client resolvers from `Commissioner/` or `Roster/`)
- If a webApp needs DB data that is only available through another domain's resolver, create a new query **in the webApp's own domain directory** that fetches what it needs
- The domain directory is the **single point of contact** between a webApp and the database

### Yellow Flag: "Do I Really Need a New Server Mutation?"

> **When planning code for any webApp, any proposal to add a new query, mutation, or resolver on the server should raise a yellow flag.** Pause and ask: "Does this operation actually need PostgreSQL access, or can the webApp handle it locally?"

**Legitimate reasons to add server-side code (green light):**
- The operation reads from or writes to the PostgreSQL database
- The operation needs to enforce data integrity constraints that only the DB can guarantee
- The operation joins data across multiple database tables

**Signs you should NOT add server-side code (red flag):**
- The operation reads or writes files that live in the webApp's own `src/data/` directory
- The operation transforms or annotates local data (JSON, scraped data, reports)
- The DB information needed is already available from a prior GraphQL call — just use it client-side
- The resolver would use `fs.readFileSync` / `fs.writeFileSync` — that means the data is local, not in PostgreSQL

### What WebApps Own

- **Local data files** — JSON scraped data, anomaly reports, player stats files in `src/data/`
- **Data transformation logic** — Pure functions that annotate, resolve, or transform local data (e.g., `resolvePlayerInPlayerStats`, `markAnomalyResolved`)
- **Admin UI and state** — React components, screens, in-memory state for managing data workflows

### When WebApps Talk to the Server

WebApps query GraphQL **only for PostgreSQL database access** via their own domain directory:
- Looking up players by name/ID
- Creating new Player or Statistics records
- Finding possible duplicates in the DB
- Updating player teams or jersey numbers
- Any operation that reads from or writes to the PostgreSQL database

### When WebApps Do NOT Talk to the Server

WebApps handle these operations **locally, without server involvement**:
- Reading/writing JSON files in `src/data/` (scraped data, anomaly reports, player stats)
- Resolving anomalies by annotating local data with DB player IDs (the DB info is already fetched via GraphQL)
- Marking anomalies as resolved (setting `resolved: true` on in-memory report data)
- Any transformation of webApp-owned data

### Anti-Patterns

| Anti-Pattern | Why It's Wrong | Correct Approach |
|--------------|---------------|------------------|
| Server resolver reads/writes `webApps/*/src/data/*.json` | Server should not touch webApp-owned files | WebApp reads/writes its own files client-side |
| Adding REST endpoint to save webApp JSON data | Unnecessary server dependency for local operations | WebApp handles its own file I/O |
| WebApp calling a resolver from `Commissioner/` or `Roster/` | Violates domain isolation — webApp must use its own domain directory | Create a query in the webApp's domain directory |
| Adding a new server mutation for data already available client-side | Unnecessary server roundtrip | Use data from prior GraphQL calls, transform locally |

---

## Key Differentiators: WebApps vs Mobile Client

| Aspect | `/<client-root>` | `/webApps/*` |
|--------|------------------|--------------|
| **Platform** | React Native (iOS/Android/Web via Expo) | React (web-only) |
| **Primary Purpose** | End-user mobile app for fantasy players | Admin/management tools for operators |
| **Styling** | React Native StyleSheet | CSS, Tailwind, CSS-in-JS, or similar |
| **Deployment** | EAS, App Store, Play Store | Standard web hosting (Vercel, Netlify, etc.) |
| **Authentication** | AWS Amplify Auth (user-facing) | May use same auth or admin-specific auth |
| **User Base** | Fantasy players (many users) | Administrators, commissioners (few users) |
| **Data Access** | Read-heavy, user-scoped data | Read/write, potentially broader data access |
| **Local Data** | None (all via GraphQL) | Owns JSON files, scraped data, reports |

---

## Technology Stack

### Recommended Stack for New WebApps

| Layer | Technology | Notes |
|-------|------------|-------|
| **Framework** | React 18+ | Standard React, not React Native |
| **Build Tool** | Vite | Fast, modern bundler (preferred over CRA) |
| **GraphQL Client** | Apollo Client | Same as mobile for consistency |
| **Type Generation** | GraphQL Codegen | Separate config per webApp |
| **Styling** | Tailwind CSS or CSS Modules | Team preference; avoid inline styles |
| **Routing** | React Router or TanStack Router | Standard SPA routing |
| **State Management** | Apollo Cache + React Context | Minimize additional state libraries |

### Alternative: Next.js

For webApps requiring SSR, SEO, or API routes:
- Next.js 14+ with App Router
- Apollo Client with SSR support
- Same GraphQL codegen patterns

---

## GraphQL Type Integration

WebApps consume the **same GraphQL schema** as the mobile client. Each webApp has its own codegen configuration to generate web-appropriate types.

### Codegen Configuration Pattern

Each webApp should have a `codegen.ts` file:

```typescript
// webApps/{app-name}/codegen.ts
import type { CodegenConfig } from '@graphql-codegen/cli';

const config: CodegenConfig = {
  schema: 'http://localhost:4000/graphql',
  documents: ['src/**/*.{ts,tsx}', 'src/api/**/*.graphql'],
  generates: {
    './src/generated/graphql.ts': {
      plugins: [
        'typescript',
        'typescript-operations',
        'typescript-react-apollo',
      ],
      config: {
        withHooks: true,
        withHOC: false,
        withComponent: false,
      },
    },
  },
};

export default config;
```

### Type Import Pattern

```typescript
// Import generated types and hooks
import {
  useGetLeagueQuery,
  League,
  User
} from '../generated/graphql';

// Use in components
const { data, loading, error } = useGetLeagueQuery({
  variables: { leagueId }
});
```

### Shared vs App-Specific Queries

- **Shared queries** (used by both mobile and webApps) live in the server schema
- **App-specific queries** can be defined in the webApp's `src/api/` folder
- All queries must resolve against the same server schema

---

## Authentication Patterns

### Option 1: Shared Authentication (Recommended for MVP)

Use the same AWS Amplify Auth as the mobile client:
- Same user pool, same tokens
- Admin users have elevated permissions via Cognito groups
- Simpler to maintain, unified user management

```typescript
// webApps/{app-name}/src/utils/auth.ts
import { Amplify } from 'aws-amplify';
import { fetchAuthSession } from 'aws-amplify/auth';

// Configure Amplify with same config as mobile
Amplify.configure(awsConfig);

// Get token for GraphQL requests
export async function getAuthToken() {
  const session = await fetchAuthSession();
  return session.tokens?.idToken?.toString();
}
```

### Option 2: Admin-Specific Authentication

For webApps requiring stricter admin access:
- Separate Cognito user pool for admins only
- Different authentication flow
- Additional security controls

---

## Data Access Patterns

### Admin Queries

WebApps often need broader data access than the mobile client. Define admin-specific resolvers:

```graphql
# Server schema additions for admin access
type Query {
  # User-facing (mobile + web)
  getLeague(leagueId: ID!): League

  # Admin-only (webApps)
  adminGetAllLeagues(limit: Int, offset: Int): [League!]!
  adminGetUsersByLeague(leagueId: ID!): [User!]!
}
```

### Permission Enforcement

Always enforce permissions at the resolver level, not just the client:

```typescript
// server resolver
adminGetAllLeagues: async (_, args, context) => {
  // Verify admin role
  if (!context.user?.groups?.includes('admins')) {
    throw new AuthenticationError('Admin access required');
  }
  // Return data
  return League.findAll({ limit: args.limit, offset: args.offset });
}
```

---

## Debugging WebApps in Cursor

WebApps are automatically configured for debugging in Cursor. The scaffold script adds debug configurations to `.vscode/launch.json` and tasks to `.vscode/tasks.json`.

### Debug Configurations

Open the "Run and Debug" panel (Cmd+Shift+D) to see:

1. **🟢 WebApp: {app-name}** - Launch the webapp with debugging
   - Automatically kills existing process on the port
   - Starts Metro bundler and opens browser
   - Attaches debugger for breakpoints

2. **🟢 WebApp + Server (Debug)** - Full-stack debugging
   - Starts both GraphQL server and webapp
   - Debug both server and client code simultaneously

### Available Tasks

Run tasks via "Terminal > Run Task..." (Cmd+Shift+P):

- **▶️ Start {app-name}** - Start the webapp
- **🔄 Restart {app-name}** - Kill and restart
- **WebApp: Kill {app-name}** - Stop the webapp
- **WebApp: Kill All Ports** - Stop all webapps (ports 3000-2990)
- **WebApp: Codegen Watch {app-name}** - Watch GraphQL queries and regenerate types

### Killing Webapp Processes

From command line:
```bash
# Kill all webapp ports
bash patterns/otto-gmf/scripts/kill-webapp-ports.sh

# Kill specific port
lsof -ti:3000 | xargs kill -9
```

### Setting Breakpoints

Set breakpoints in:
- `App.tsx` - Main app initialization
- `src/Screen*/_views/_screens/*.tsx` - Screen components
- `src/_navigation/DrawerNavigator.tsx` - Navigation logic

The debugger will pause at breakpoints and allow variable inspection, stepping through code, and expression evaluation.

---

## Styling Conventions

Unlike the mobile client (React Native StyleSheet), webApps use standard web styling.

### Recommended: Tailwind CSS

```tsx
// webApps/{app-name}/src/components/LeagueCard.tsx
export function LeagueCard({ league }: { league: League }) {
  return (
    <div className="rounded-lg border border-gray-200 p-4 shadow-sm hover:shadow-md transition-shadow">
      <h3 className="text-lg font-semibold text-gray-900">{league.name}</h3>
      <p className="text-sm text-gray-500">{league.memberCount} members</p>
    </div>
  );
}
```

### Alternative: CSS Modules

```tsx
// webApps/{app-name}/src/components/LeagueCard.tsx
import styles from './LeagueCard.module.css';

export function LeagueCard({ league }: { league: League }) {
  return (
    <div className={styles.card}>
      <h3 className={styles.title}>{league.name}</h3>
      <p className={styles.subtitle}>{league.memberCount} members</p>
    </div>
  );
}
```

---

## Creating a New WebApp

### Recommended: Use the GMF Scaffold Script

The fastest way to create a new webApp is using the GMF scaffold script:

```bash
# From /production
bash patterns/otto-gmf/scripts/create-webapp.sh <app-name> [options]
```

**Options:**
- `--expo-init` - Run `eas init` to create a new Expo project
- `--skip-install` - Skip npm install step
- `--skip-codegen` - Skip initial codegen (useful if server not running)

**Port Assignment:**
WebApps are assigned ports starting at 3000 and decrementing for each existing app:
- 1st webApp → port 3000
- 2nd webApp → port 2999
- 3rd webApp → port 2998
- etc.

This allows running multiple webApps simultaneously without port conflicts.

**Example:**
```bash
# Create a new webApp called "todo-admin"
bash patterns/otto-gmf/scripts/create-webapp.sh todo-admin

# Create with new Expo project
bash patterns/otto-gmf/scripts/create-webapp.sh todo-admin --expo-init
```

### What the Scaffold Script Creates

The scaffold script automatically sets up:
1. Complete React Native Web project structure with Expo
2. Apollo Client configuration
3. GraphQL codegen setup
4. Drawer navigation with 3 placeholder screens
5. **Debug configuration in `.vscode/launch.json` and `.vscode/tasks.json`**
6. Environment configuration with `.env.local`
7. TypeScript configuration with source maps

```
webApps/<app-name>/
├── .SECRETS/
│   └── EAS_PROJECT_CREDS.js    # Expo credentials (auto-discovered or prompted)
├── src/
│   ├── _generated/             # GraphQL codegen output (after running codegen)
│   │   └── graphql.tsx
│   ├── _navigation/            # Navigation setup
│   │   ├── index.ts
│   │   └── DrawerNavigator.tsx
│   ├── Screen1/                # Placeholder screen (GMF-style folder structure)
│   │   ├── index.ts
│   │   └── _views/
│   │       ├── _screens/
│   │       │   └── Screen1Screen.tsx
│   │       └── _styles/
│   │           └── Screen1Styles.ts
│   ├── Screen2/                # (similar structure)
│   ├── Screen3/                # (similar structure)
│   └── API/
│       └── queries.ts          # Sample GraphQL queries
├── assets/
│   └── .gitkeep                # Placeholder for icons
├── App.tsx                     # Main app with Apollo Client configured
├── app.config.ts               # Expo configuration
├── babel.config.js             # Babel config for Expo
├── codegen.ts                  # GraphQL codegen configuration
├── eas.json                    # EAS build profiles
├── index.ts                    # Entry point with registerRootComponent
├── metro.config.js             # Metro bundler configuration
├── package.json                # Minimal dependencies for RN Web + Apollo
├── tsconfig.json               # TypeScript configuration
├── .env.local                  # Environment variables
├── .gitignore                  # Git ignores
└── README.md                   # App-specific documentation
```

### Post-Scaffold Steps

1. **Configure Expo credentials** (if not auto-discovered):
   ```bash
   cd webApps/<app-name>
   eas init
   # Or manually edit .SECRETS/EAS_PROJECT_CREDS.js
   ```

2. **Start the development server**:
   ```bash
   npm run web
   ```

3. **Generate GraphQL types** (requires server running):
   ```bash
   npm run codegen
   ```

4. **Add your queries** to `src/API/queries.ts`

### EAS Credentials Discovery

The scaffold script automatically searches for existing Expo credentials:

1. First checks `<client-root>/.SECRETS/EAS_PROJECT_CREDS.js`
2. Then checks other `webApps/*/.SECRETS/EAS_PROJECT_CREDS.js`
3. If found, extracts the `OWNER` for new apps
4. If not found, prompts for `eas init` or manual configuration

### Manual Setup (Alternative)

If you prefer manual setup or need a different stack:

#### Step 1: Scaffold the Application

```bash
# From /production
cd webApps
npm create vite@latest {app-name} -- --template react-ts
cd {app-name}
npm install
```

#### Step 2: Install Dependencies

```bash
npm install @apollo/client graphql
npm install -D @graphql-codegen/cli @graphql-codegen/typescript \
  @graphql-codegen/typescript-operations @graphql-codegen/typescript-react-apollo
```

#### Step 3: Configure Apollo Client

```typescript
// webApps/{app-name}/src/apollo-client.ts
import { ApolloClient, InMemoryCache, createHttpLink } from '@apollo/client';
import { setContext } from '@apollo/client/link/context';
import { getAuthToken } from './utils/auth';

const httpLink = createHttpLink({
  uri: import.meta.env.VITE_GRAPHQL_URL || 'http://localhost:4000/graphql',
});

const authLink = setContext(async (_, { headers }) => {
  const token = await getAuthToken();
  return {
    headers: {
      ...headers,
      authorization: token ? `Bearer ${token}` : '',
    },
  };
});

export const client = new ApolloClient({
  link: authLink.concat(httpLink),
  cache: new InMemoryCache(),
});
```

#### Step 4: Set Up Codegen

Create `codegen.ts` (see example above), then add script to `package.json`:

```json
{
  "scripts": {
    "codegen": "graphql-codegen --config codegen.ts",
    "codegen:watch": "graphql-codegen --config codegen.ts --watch"
  }
}
```

#### Step 5: Create App README

Each webApp should have its own README documenting:
- Purpose and scope
- Setup instructions
- Available pages/features
- Environment variables required
- Deployment process

---

## GMF Commands for WebApps

| Command | Purpose |
|---------|---------|
| `/gmf-webApp-createNewApplication` | Scaffold a new webApp with full setup |
| `/gmf-webApp-new-feature` | Create new features in an existing webApp |
| `/gmf-webApp-update-feature` | Update existing webApp features |
| `/gmf-webApp` | General maintenance, chores, organization |
| `/gmf-debug-webApp` | Debug webApp issues with hypothesis workflow |

---

## Debugging WebApps

### Tools

1. **Browser DevTools** - Network tab for GraphQL requests, Console for errors
2. **Apollo DevTools** - Browser extension for inspecting cache and queries
3. **React DevTools** - Component inspection and profiling
4. **Server Logs** - TraceId correlation (same as mobile debugging)

### Hypothesis Workflow

Same as mobile debugging (see `REMOTE_LOGS_STRATEGY_JH.md`):

1. Generate 3-5 specific hypotheses
2. Add targeted logging with `// #region gmf-debug` markers
3. Include traceId for client-server correlation
4. Analyze evidence to confirm/reject hypotheses
5. Fix with confidence, remove debug code

### Common WebApp Issues

| Symptom | Likely Cause | Debug Approach |
|---------|--------------|----------------|
| Data not loading | Auth token missing/expired | Check Network tab, verify auth flow |
| Type errors after schema change | Codegen out of date | Run `npm run codegen` |
| Stale data displayed | Apollo cache policy | Check fetch policy, try `no-cache` |
| CORS errors | Server config | Verify server CORS settings for webApp origin |

---

## Environment Variables

Each webApp should use environment variables for configuration:

```bash
# webApps/{app-name}/.env.local
VITE_GRAPHQL_URL=http://localhost:4000/graphql
VITE_AUTH_REGION=us-east-1
VITE_AUTH_USER_POOL_ID=us-east-1_xxxxx
VITE_AUTH_USER_POOL_WEB_CLIENT_ID=xxxxx
```

**Note:** Never commit `.env.local` files. Use `.env.example` as a template.

---

## Deployment

### Recommended: Vercel or Netlify

```bash
# Build for production
npm run build

# Preview locally
npm run preview
```

Configure your hosting provider to:
1. Build command: `npm run build`
2. Output directory: `dist`
3. Environment variables: Set production GraphQL URL and auth config

### Expo Web Hosting (EAS Update)

Expo provides built-in web hosting through EAS (Expo Application Services). This is the easiest deployment option for webApps.

**Prerequisites:**
1. EAS CLI installed: `npm install -g eas-cli`
2. Expo account (free): https://expo.dev/signup
3. Project configured with `eas.json` and credentials in `.SECRETS/EAS_PROJECT_CREDS.js`

**First-time setup:**
```bash
cd webApps/<app-name>

# Login to Expo
eas login

# Initialize project (if not already done)
eas init

# This creates/updates .SECRETS/EAS_PROJECT_CREDS.js with:
# - EAS_PROJECT_ID
# - PROJECT_SLUG
# - OWNER
```

**Deploy to Expo web hosting:**
```bash
# Build and deploy web version
npx expo export --platform web

# Or use EAS Update for OTA updates
eas update --pattern production --message "Deploy v1.0"
```

**Access your deployed app:**
- URL format: `https://<owner>.expo.dev/@<owner>/<slug>`
- Or configure a custom domain in Expo dashboard

**Environment variables for production:**
Set these in your Expo project settings or `.env.production`:
```bash
EXPO_PUBLIC_API_URL=https://your-production-api.com/graphql
```

### CI/CD Considerations

- Run codegen before build to ensure types are current
- Run type-check (`tsc --noEmit`) in CI
- Consider separate deployments for staging/production

---

## Learnings from the first production webApp build

These patterns and fixes were discovered while building the first production webApp and are now incorporated into the default template. The examples below use a neutral records-with-lock-flow domain; your product's real models live in your project's `otto.local`.

### Lock Flow Architecture

Three-tier locking pattern: individual player game stats → bulk "Lock All" per game → "Lock Entire Week" aggregation. Each tier gates the next. The week lock button opens a pre-flight modal showing per-game readiness before confirming.

### Record Type Discriminator

A `recordType` enum ('DETAIL' | 'PERIOD' | 'ROLLUP') discriminates records. An entity gets one DETAIL record per event, one PERIOD (aggregated) per period, one ROLLUP per cycle.

### Derived Columns Store Computed Values

Columns store computed/weighted values (e.g., `weighted = raw × factor`), not raw counts. Calculated once at lock time, never recalculated.

### Batch Operation Pattern (`isBatchOperation`)

When doing batch mutations (e.g., lock all players in a game), pass `isBatchOperation = true` to skip per-item UI updates (overlay, alerts, refetches). Do a single refetch + summary alert at the end.

### Pre-flight Database Checks

Before irreversible operations (like week lock), run a server-side pre-flight query to validate data integrity (check for duplicates, verify completeness) before showing the confirmation modal.

### Deliberately Omitted Sequelize Association

A child table can carry a `parentId` column with no `belongsTo` in init-models. When the association is intentionally omitted, query the parent separately and join in resolver code — don't use `include`.

### lockedStatusMap Pattern

Client-side `Map<id, LockedStatus>` tracks lock state without requiring server round-trips per render. Updated optimistically on lock success, full-refetched after batch operations.

### Out-of-range Enum Values

Some records fall outside the supported enum range (e.g., an index enum that only supports `'1'`–`'10'`). Decide explicitly whether out-of-range inputs produce no derived record or a separate handling path — don't let them silently drop.

### Shared Constants Consolidation

Shared weighting/config constants must be kept in sync between client (`src/utils/<name>-constants.ts`) and server (`_constants/<name>.mts`). Never inline — always import from the canonical source.

### Dashboard-Style Drawer with Toggle

The default template includes a permanent sidebar that can be toggled via hamburger menu:

```tsx
// DrawerNavigator.tsx pattern
import React, { createContext, useContext, useState } from 'react';

// Context for drawer visibility
type DrawerContextType = {
  isDrawerVisible: boolean;
  toggleDrawer: () => void;
};

const DrawerContext = createContext<DrawerContextType>({
  isDrawerVisible: true,
  toggleDrawer: () => {},
});

export const useDrawerToggle = () => useContext(DrawerContext);

// In DrawerNavigator component:
const [isDrawerVisible, setIsDrawerVisible] = useState(true);

<Drawer.Navigator
  screenOptions={{
    drawerType: isDrawerVisible ? 'permanent' : 'front',
    // ... other options
  }}
/>
```

### Color Theme (Dark Dashboard)

The default webApp uses this color palette:

| Element | Color | Usage |
|---------|-------|-------|
| Background | `#1a1a2e` | Main content area, drawer background |
| Cards/Header | `#16213e` | Card backgrounds, header bar |
| Accent | `#4ade80` | Active items, success indicators, borders |
| Text Primary | `#ffffff` | Headings, important text |
| Text Secondary | `#888888` | Labels, inactive items |
| Error | `#ef4444` | Error indicators |

### Common Errors and Fixes

#### Metro Bundler "Unable to resolve module" Error

**Symptom:** 500 Internal Server Error, "Unable to resolve module invariant" or similar

**Fix:**
```bash
# Full clean reinstall
rm -rf node_modules .expo package-lock.json
npm install
npx expo start --web --clear
```

#### Client Codegen Fails - "Cannot query field X on type Query"

**Symptom:** `npm run codegen` fails with schema errors

**Root Cause:** GraphQL server not running, or schema not updated

**Fix:**
1. Ensure server is running on localhost:4000
2. If server schema changed, restart server
3. Run codegen again: `npm run codegen`

#### init-models.ts Gets Overwritten

**Symptom:** Server models broken after running `models:generate --table`

**Root Cause:** Running with `--table` flag only generates that table's model

**Fix:**
```bash
# Regenerate ALL models (no --table flag)
cd <server-root>
npm run models:generate
```

### Required Dependencies

The template includes these critical dependencies that are often forgotten:

- `@react-navigation/native-stack` - For nested stack navigation within drawer screens
- `invariant` - Required by Metro bundler for proper module resolution

### Default Screen2: Schema Visualizer (Functional Schema)

New webApps start with an **empty schema placeholder** on Screen2. This is intentional:

1. **Domain-agnostic** - Default apps should NOT assume any specific backend schema (e.g., a particular sport, a storefront, a user system, etc.)
2. **Self-documenting** - Shows a "Getting Started" guide with steps to add GraphQL operations
3. **Progressive refinement** - As the app adds queries/mutations, update Screen2 to show only what's ACTUALLY invoked

**Functional Schema Principle:**
The Schema Visualizer should only display operations that are **actually invoked** by the webapp - not the entire server schema. This keeps Screen2 as living documentation of what THIS specific app does.

**When to Update Screen2:**
1. Add queries/mutations to `src/API/queries.ts`
2. Run `npm run codegen` to generate types
3. Update `APP_SCHEMA` in `Screen2Screen.tsx` to reflect only what this app uses
4. Remove the "GettingStarted" placeholder

**Important:** Do NOT populate Screen2 with schema data from other apps or the full server schema. Each webapp's Schema Visualizer should reflect only its own functional operations. A webapp for "Sesame Street Characters" should not display finance-related types.

### Screen Folder Structure

Each screen follows the GMF client pattern:

```
src/
├── ScreenName/
│   ├── index.ts                    # Export: export { ScreenNameScreen } from './_views/_screens/ScreenNameScreen';
│   ├── _views/
│   │   ├── _screens/
│   │   │   └── ScreenNameScreen.tsx
│   │   └── _styles/
│   │       └── ScreenNameStyles.ts
│   └── _components/                # Optional: screen-specific components
│       └── ComponentName.tsx
```

---

## Key Constraints (WebApps-Specific)

1. **Never edit generated files** - Run codegen instead
2. **Isolated domain directory** - Each webApp's server communication goes through its own domain directory in `server/.../graphql/{AppName}/`. Never use resolvers from other domains.
3. **Server for DB, local for local data** - Use GraphQL for PostgreSQL access; handle webApp-owned files (JSON, scraped data) locally without server involvement
4. **Yellow flag on new server code** - Any plan to add a new query/mutation/resolver on the server for a webApp should be questioned: "Does this actually need DB access, or can the webApp handle it locally?"
5. **Permission enforcement at resolver level** - Don't rely on client-side checks
6. **Separate codegen per webApp** - Don't share generated files between apps
7. **Document environment requirements** - Each webApp README must list required env vars
8. **Git commit approval required** - Same GMF constraint applies to webApps code

---

## Future Considerations

- **Shared component library** between webApps (if multiple apps emerge)
- **Monorepo tooling** (Turborepo, Nx) if webApps grow significantly
- **Real-time subscriptions** via GraphQL subscriptions for live dashboards
- **Offline support** if admin tools need to work without connectivity

---

## Related Documentation

- `GMF_FULLSTACK_WORKFLOW.md` - Data pipeline patterns (same for webApps)
- `GMF_CODING_VOCABULARY.md` - Code quality terminology
- `CENTRALIZED_TYPE_SYSTEM.md` - Type generation patterns
- `REMOTE_LOGS_STRATEGY_JH.md` - Debugging with traceId
- `<server-root>/README.md` - GraphQL API server
