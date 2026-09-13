# GMF Framework Specifications

**GMF (GraphQL Mobile Framework)** is a full-stack architecture and toolkit for building cross-platform mobile applications with AI-assisted development.

**Version**: 0.1.0 (In Development)  
**Last Updated**: January 2, 2026

---

## Table of Contents

1. [Overview](#overview)
2. [Core Architecture](#core-architecture)
3. [Database Layer: PostgreSQL + Sequelize](#database-layer-postgresql--sequelize)
4. [Future Database Support](#future-database-support)
5. [Technology Stack](#technology-stack)
6. [Centralized Type System](#centralized-type-system)
7. [Development Environment](#development-environment)
8. [Production Environment](#production-environment)
9. [Database Options](#database-options)
10. [Optional Add-ons](#optional-add-ons)
11. [Project Setup & Configuration](#project-setup--configuration)
12. [Future Roadmap](#future-roadmap)

---

## Overview

### What is GMF?

GMF is a **framework architecture** for building applications that:

- Use **GraphQL** as the communication layer between applications and the server
- Maintain **end-to-end type safety** from database to UI
- Support **three application tiers**: Mobile Client, WebApps, and GraphQL API Server
- Support **cross-platform deployment** (iOS, Android, Web)
- Enable **AI-assisted development** through structured conventions

### Design Philosophy

1. **Single Source of Truth** — Types are generated from the GraphQL schema, not manually maintained
2. **Convention Over Configuration** — Predictable file structures and naming patterns
3. **Pluggable Architecture** — Components (database, auth, etc.) can be swapped without rewriting core logic
4. **Human-Interactable Code** — Code should be readable, debuggable, and maintainable by humans
5. **Server-Side Data Transformation** — Transform, normalize, and compute data on the server rather than the client. The client receives clean, ready-to-use data. This principle ensures:
   - **Reduced client complexity** — No parsing, regex, or data manipulation in UI code
   - **Better performance** — Server computation is often faster and doesn't block the UI thread
   - **Type safety** — Computed values get proper types (e.g., `Int!` vs parsing a string)
   - **Single transformation point** — Logic lives in one place (resolver), not duplicated across platforms

---

## Core Architecture

### High-Level Overview

GMF has **three application tiers** — each with distinct responsibilities and communication rules:

```
┌─────────────────────────────────────────────────────────────────┐
│                         MOBILE CLIENT                            │
│     React Native / Expo (iOS, Android, Web)                     │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │  Components  │  Screens  │  Contexts  │  Hooks  │  Helpers  ││
│  └─────────────────────────────────────────────────────────────┘│
│                              │                                   │
│                    Apollo Client (GraphQL)                       │
│                    ┌─────────────────────┐                       │
│                    │  Generated Types    │ ◄── codegen           │
│                    └─────────────────────┘                       │
└──────────────────────────────┬──────────────────────────────────┘
                               │
                    HTTPS / WebSocket
                               │
┌──────────────────────────────┴──────────────────────────────────┐
│                          WEBAPPS                                 │
│    React / Expo Web (Admin, Management, Data Tools)             │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │  Screens  │  Services  │  Local Data (JSON)  │  Components  ││
│  └─────────────────────────────────────────────────────────────┘│
│           │  Apollo Client (GraphQL)    │  Local file I/O       │
│           │  (for DB access only)       │  (no server needed)   │
└───────────┼─────────────────────────────┼───────────────────────┘
            │                             │
            │  HTTPS / WebSocket          │  (self-contained)
            │                             │
┌───────────┴─────────────────────────────────────────────────────┐
│                         GRAPHQL API                              │
│           Node.js / TypeScript / Apollo Server                   │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │  Resolvers  │  Types  │  Models  │  Mutations  │  Queries   ││
│  └─────────────────────────────────────────────────────────────┘│
│                              │                                   │
│                    Sequelize ORM                                 │
│                    ┌─────────────────────┐                       │
│                    │  Generated Types    │ ◄── codegen           │
│                    └─────────────────────┘                       │
└──────────────────────────────┬──────────────────────────────────┘
                               │
                          SQL Queries
                               │
┌──────────────────────────────┴──────────────────────────────────┐
│                          DATABASE                                │
│                    PostgreSQL (default)                          │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │  Tables  │  Relationships  │  Migrations  │  Indexes        ││
│  └─────────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────┘
```

### Three Application Tiers

| Tier | Location | Purpose | Talks to Server? |
|------|----------|---------|------------------|
| **Mobile Client** | `<client-root>/` | End-user mobile app (fantasy players) | Yes — all data via GraphQL |
| **WebApps** | `webApps/*/` | Admin/management tools (operators) | Yes for DB access — local data stays local |
| **GraphQL API** | `<server-root>/` | Business logic + PostgreSQL access | N/A — is the server |

### Data Flow

1. **User Action** → Client or WebApp component triggers a GraphQL query/mutation
2. **Apollo Client** → Sends request to server, manages cache
3. **Apollo Server** → Routes to appropriate resolver
4. **Resolver** → Executes business logic, queries database via Sequelize
5. **Database** → Returns data
6. **Response** → Flows back through the stack with typed data at every layer

> **WebApp Exception:** WebApps may also operate on local data (JSON files, scraped data) without involving the server. See [Application Communication Boundaries](#application-communication-boundaries) for details.

### Application Communication Boundaries

Each application tier has strict rules about what it owns and how it communicates with other tiers.

#### Server (GraphQL API)

- **Owns:** PostgreSQL database access, business logic, Sequelize models, data integrity
- **Exposes:** GraphQL queries and mutations for DB operations
- **Must NOT:** Read or write files owned by WebApps or the Mobile Client. The server should never contain `fs.readFileSync`/`fs.writeFileSync` calls targeting files in `webApps/` or `client/` directories.

#### Mobile Client

- **Owns:** User-facing UI, navigation, mobile-specific state (AsyncStorage, device APIs)
- **Communicates via:** GraphQL queries/mutations to the server for ALL data needs
- **Must NOT:** Access the database directly or perform server-side business logic

#### WebApps

- **Owns:** Admin UI, local data files (JSON scraped data, reports), data transformation logic for local files
- **Communicates via:** GraphQL queries/mutations through an **isolated domain directory** on the server (`server/.../graphql/{AppName}/`) — only for PostgreSQL database access
- **Handles locally:** All operations on webApp-owned data (JSON files, scraped data, anomaly reports) — no server involvement needed
- **Must NOT:** Add new server endpoints (REST or GraphQL) for operations that only touch webApp-local files
- **Must NOT:** Use resolvers, mutations, or queries from other domain directories (e.g., a webApp must not call resolvers from `Commissioner/` or `Roster/`)

> **Yellow Flag Rule:** Any build plan proposing new server-side code for a webApp should be questioned: "Does this actually need PostgreSQL access, or can the webApp handle it locally?" See `GMF_WEBAPP_ARCHITECTURE.md → Application Communication Boundaries` for the full decision guide.

#### Anti-Patterns

| Anti-Pattern | Why It's Wrong | Correct Approach |
|--------------|---------------|------------------|
| Server resolver reads/writes `webApps/*/src/data/*.json` | Server should not touch webApp-owned files | WebApp reads/writes its own files client-side |
| REST endpoint to save webApp JSON data to disk | Unnecessary server dependency for local operations | WebApp handles its own file I/O |
| WebApp directly queries PostgreSQL | Bypasses GraphQL type safety and business logic | Use GraphQL queries/mutations |
| Server duplicates logic that exists in webApp services | Violates single-responsibility; creates maintenance burden | Keep logic in the tier that owns the data |

#### Decision Guide: "Should This Logic Live on the Server?"

Ask these questions:
1. **Does it need PostgreSQL access?** → Yes → Server (GraphQL resolver)
2. **Does it transform or annotate local JSON/scraped data?** → No server needed → WebApp service function
3. **Does it need data from the DB to make a decision about local data?** → Query DB via GraphQL, then transform locally in the WebApp
4. **Does it create, update, or delete database records?** → Yes → Server (GraphQL mutation)

---

## Database Layer: PostgreSQL + Sequelize

GMF uses **PostgreSQL** as its primary database and **Sequelize** as the ORM (Object-Relational Mapper). This combination provides a robust, type-safe data layer that integrates seamlessly with GraphQL.

> **Note**: PostgreSQL + Sequelize is the core database offering for GMF v0.1 and will likely be the only supported database integration when GMF is first released for other developers. Future database adapters (MySQL, NoSQL) are planned but not yet available.

### Why PostgreSQL + Sequelize?

| Aspect | Benefit |
|--------|---------|
| **Relational Integrity** | PostgreSQL's foreign key constraints ensure data consistency |
| **Complex Queries** | SQL handles complex joins, aggregations, and nested relationships efficiently |
| **Migration System** | Sequelize provides version-controlled database schema changes |
| **ORM Abstraction** | Models abstract raw SQL while still allowing raw queries when needed |
| **JSON Support** | PostgreSQL's native JSONB type supports flexible schema within relational structure |
| **Mature Ecosystem** | Both PostgreSQL and Sequelize have extensive documentation and community support |

### Data Flow: Database → GraphQL

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           DATABASE LAYER                                    │
│                                                                             │
│  ┌─────────────┐     ┌─────────────────┐     ┌─────────────────────────┐   │
│  │ PostgreSQL  │ ──► │ Sequelize ORM   │ ──► │ GraphQL Resolvers      │   │
│  │ Tables      │     │ Models          │     │                         │   │
│  └─────────────┘     └─────────────────┘     └─────────────────────────┘   │
│                               │                          │                  │
│                               │                          ▼                  │
│                               │              ┌─────────────────────────┐   │
│                               │              │ GraphQL Schema          │   │
│                               │              │ (types.mts, queries.mts)│   │
│                               │              └─────────────────────────┘   │
│                               │                          │                  │
│                               ▼                          ▼                  │
│                    ┌──────────────────────────────────────────────────┐    │
│                    │              codegen (server + client)           │    │
│                    │   Generates TypeScript types from both sources   │    │
│                    └──────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Sequelize Model Structure

Sequelize models define:
1. **Table columns** (fields, types, constraints)
2. **Relationships** (belongsTo, hasMany, hasOne)
3. **Hooks** (beforeCreate, afterUpdate, etc.)
4. **Scopes** (reusable query conditions)

**Example Model** (`<server-root>/src/models/Player.ts`):

```javascript
module.exports = (sequelize, DataTypes) => {
  const Player = sequelize.define('Player', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    firstName: DataTypes.STRING,
    lastName: DataTypes.STRING,
    position: DataTypes.ENUM('ATTACK', 'MIDFIELD', 'DEFENSE', 'GOALIE'),
    teamId: {
      type: DataTypes.UUID,
      references: { model: 'Teams', key: 'id' },
    },
  });

  Player.associate = (models) => {
    Player.belongsTo(models.Team, { as: 'team', foreignKey: 'teamId' });
    Player.hasOne(models.Statistics, { as: 'statistics', foreignKey: 'playerId' });
  };

  return Player;
};
```

### How Sequelize Maps to GraphQL

| Sequelize Concept | GraphQL Concept | Connection |
|-------------------|-----------------|------------|
| Model | Type | GraphQL types mirror model structure |
| `findAll()` | Query | Resolver uses Sequelize to fetch data |
| `create()` | Mutation | Resolver uses Sequelize to create records |
| `include` option | Nested fields | Resolves relationships in single query |
| Associations | Type relationships | belongsTo → parent type, hasMany → list type |

**Resolver Using Sequelize**:

```typescript
// <server-root>/src/graphql/Player/resolvers.mts
const queries = {
  players: async (_root, args, { db }) => {
    return await db.Player.findAll({
      where: args.teamId ? { teamId: args.teamId } : {},
      include: [
        { model: db.Team, as: 'team' },
        { model: db.Statistics, as: 'statistics' },
      ],
    });
  },
};
```

### Relationship Alias Conventions

Sequelize relationship aliases follow strict casing conventions (see `SEQUELIZE_RELATIONSHIP_ALIAS_CONVENTIONS.md`):

| Association Type | Alias Pattern | Example |
|-----------------|---------------|---------|
| `belongsTo` | lowercase singular | `{ as: "team" }`, `{ as: "player" }` |
| `hasMany` (standard) | PascalCase | `{ as: "DraftPicks" }`, `{ as: "Seasons" }` |
| `hasMany` (core domain) | lowercase plural | `{ as: "teams" }`, `{ as: "draftpicks" }` |
| `hasOne` | lowercase/camelCase | `{ as: "draft" }`, `{ as: "currentSeason" }` |

### Migrations

Sequelize migrations provide version-controlled database schema changes:

```bash
# Generate a new migration
npx sequelize-cli migration:generate --name add-jersey-number-to-players

# Run pending migrations (via GMF wrapper for audit logging)
bash resources/scripts/run-migration.sh

# Rollback last migration
npx sequelize-cli db:migrate:undo
```

**Migration files live in**: `<server-root>/database/migrations/`

**Key Migration Rules**:
- Always include both `up` and `down` functions
- Never auto-run migrations — present plan, wait for `/gmf-migrate-approve`
- Use the wrapper script for audit logging

### PostgreSQL-Specific Features Used

| Feature | Usage in GMF |
|---------|-------------|
| **UUID primary keys** | All models use UUIDs for distributed-friendly IDs |
| **ENUM types** | Positions, leagues, status fields |
| **JSONB columns** | Flexible metadata storage |
| **Foreign key constraints** | Enforced referential integrity |
| **Indexes** | Performance optimization on frequently queried columns |

---

## Future Database Support

### MySQL / MariaDB (Planned)

_This section is a placeholder for future MySQL/MariaDB support._

Sequelize supports MySQL out of the box, so basic integration will be straightforward:

```bash
# .env configuration for MySQL
DB_DIALECT="mysql"
DB_PORT=3306
```

**Open Questions for MySQL Support**:
- [ ] UUID handling (MySQL 8.0+ has native UUID, earlier versions need workarounds)
- [ ] ENUM implementation differences
- [ ] Migration compatibility testing
- [ ] Connection pooling configuration

---

### NoSQL / MongoDB (Planned)

_This section is a placeholder for future NoSQL support._

NoSQL integration would require a different ORM (Mongoose for MongoDB) and architectural considerations:

**Potential Approach**:
- Replace Sequelize with Mongoose for document modeling
- Schema design patterns for GraphQL + documents
- Handling relationships without foreign keys (embedded vs referenced)

**Open Questions for NoSQL Support**:
- [ ] Which NoSQL database(s) to support first (MongoDB, DynamoDB, etc.)
- [ ] Adapter abstraction layer design
- [ ] Migration strategy for schema-less databases
- [ ] Impact on GraphQL type generation

---

## Technology Stack

### Current Implementation

| Layer | Technology | Purpose |
|-------|------------|---------|
| **Mobile Client** | React Native + Expo | Cross-platform UI (iOS, Android, Web) |
| **WebApps** | React + Expo Web | Admin/management web tools |
| **State Management** | Apollo Client | GraphQL client, caching, state |
| **API Layer** | Apollo Server | GraphQL server, schema definition |
| **Server Runtime** | Node.js + TypeScript | Server-side logic |
| **ORM** | Sequelize | Database abstraction, migrations |
| **Database** | PostgreSQL | Relational data storage |
| **Type Generation** | GraphQL Codegen | End-to-end type safety |

### Package Manager

- **npm** — Primary package manager for both client and server
- Node.js version: 18+ recommended

---

## Centralized Type System

### The Problem

In a full-stack application, types can diverge between:
- Server-side database models
- GraphQL schema definitions
- Client-side type definitions

This creates **type drift** where the same entity (e.g., "Player") has subtly different shapes in different parts of the codebase.

### The GMF Solution

GMF uses **GraphQL Codegen** to automatically generate types from the GraphQL schema:

```
┌─────────────────┐
│  GraphQL Schema │  ◄── Single source of truth
│  (server)       │
└────────┬────────┘
         │
         ▼  graphql-codegen
┌─────────────────┐     ┌─────────────────┐
│ Server Types    │     │ Client Types    │
│ (generated)     │     │ (generated)     │
└─────────────────┘     └─────────────────┘
         │                       │
         ▼                       ▼
┌─────────────────┐     ┌─────────────────┐
│ Resolvers       │     │ Components      │
│ (use types)     │     │ (use types)     │
└─────────────────┘     └─────────────────┘
```

### Implementation

**Server** (`<server-root>/src/generated/graphql.ts`):
- Generated from schema `.mts` files
- Used by resolvers and models

**Client** (`<client-root>/src/generated/graphql.tsx`):
- Generated from server schema + client queries
- Includes query-specific types (exactly what you selected)

**Client Type Hub** (`<client-root>/src/API/types.ts`):
- Re-exports generated types
- Adds client-only extensions (e.g., `NOLEAGUE`, `Position.ALL`)
- Preserves backwards compatibility

### Client Extensions Pattern

Some types need client-only values that don't exist on the server:

```typescript
// Server enum (from codegen)
export enum TargetLeague {
  PLL = 'PLL',
  NLL = 'NLL',
  NCAA = 'NCAA',
}

// Client extension (in types.ts)
export type TargetLeague = GeneratedTargetLeague | 'NOLEAGUE';
export const TargetLeague = {
  ...GeneratedTargetLeagueEnum,
  NOLEAGUE: 'NOLEAGUE' as const,
} as const;
```

This pattern allows UI states (like "no selection") without polluting the server schema.

### Running Codegen

```bash
# Server
cd <server-root> && npm run codegen

# Client
cd <client-root> && npm run codegen
```

---

## Development Environment

### Architecture Diagram

```
┌──────────────────────────────────────────────────────────────────────────┐
│                        DEVELOPMENT MACHINE                                │
│                                                                          │
│  ┌────────────────┐    ┌────────────────┐    ┌────────────────┐         │
│  │  Expo Dev      │    │  Apollo Server │    │  PostgreSQL    │         │
│  │  (Metro)       │    │  (Node.js)     │    │  (Postgres.app)│         │
│  │  Port: 8081    │    │  Port: 4000    │    │  Port: 5432    │         │
│  └───────┬────────┘    └───────┬────────┘    └───────┬────────┘         │
│          │                     │                     │                   │
│          │   GraphQL           │      SQL            │                   │
│          └─────────────────────┼─────────────────────┘                   │
│                                │                                         │
│  ┌─────────────────────────────┴─────────────────────────────────────┐  │
│  │                    iOS Simulator / Android Emulator                │  │
│  │                         or Web Browser                             │  │
│  └───────────────────────────────────────────────────────────────────┘  │
│                                                                          │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │  VS Code / Cursor IDE                                              │  │
│  │  - GMF Commands (/gmf-*)                                           │  │
│  │  - Preflight Scripts                                               │  │
│  │  - Debug Configurations                                            │  │
│  └───────────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────────┘
```

### Key Ports

| Service | Port | Description |
|---------|------|-------------|
| Metro Bundler | 8081 | Expo/React Native dev server |
| Apollo Server | 4000 | GraphQL API endpoint |
| PostgreSQL | 5432 | Database |

### Startup Commands

```bash
# Start database (if using Postgres.app, start via GUI)

# Start server
cd <server-root> && npm run dev

# Start client
cd <client-root> && npm start
```

---

## Production Environment

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              PRODUCTION                                      │
│                                                                             │
│  ┌─────────────────┐                                                        │
│  │   App Stores    │                                                        │
│  │  (iOS/Android)  │                                                        │
│  └────────┬────────┘                                                        │
│           │  Download                                                        │
│           ▼                                                                  │
│  ┌─────────────────┐          ┌──────────────────┐    ┌──────────────────┐ │
│  │  Mobile Device  │ ──────── │  Cloud API       │ ── │  Cloud Database  │ │
│  │  (App Bundle)   │  HTTPS   │  (Heroku/AWS/etc)│    │  (RDS/etc)       │ │
│  └─────────────────┘          └──────────────────┘    └──────────────────┘ │
│                                        │                                    │
│                                        │ (optional)                         │
│                                        ▼                                    │
│                               ┌──────────────────┐                          │
│                               │  Auth Service    │                          │
│                               │  (AWS Cognito)   │                          │
│                               └──────────────────┘                          │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Current Production Stack

| Layer | Service | Notes |
|-------|---------|-------|
| **API Hosting** | Heroku | Node.js dyno |
| **Database** | Heroku Postgres | Managed PostgreSQL |
| **Client Builds** | Expo EAS | Cloud build service |
| **Auth** | AWS Cognito | User authentication |
| **Monitoring** | TBD | Logging and alerts |

---

## Database Options

### Core Database: PostgreSQL + Sequelize

GMF uses **PostgreSQL + Sequelize** as its core database layer. This is not merely a default choice — it's the foundational data layer that GMF is built upon.

> **For initial GMF releases**: PostgreSQL + Sequelize will be the only supported database integration. The architecture is designed to eventually support other databases, but PostgreSQL provides the robust relational foundation that GMF's GraphQL layer relies on.

| Database | ORM/Driver | Status |
|----------|------------|--------|
| **PostgreSQL** | Sequelize | ✅ **Core / Production Ready** |

**Why PostgreSQL is Core to GMF**:
- GraphQL's nested type system maps naturally to SQL relationships
- Sequelize's include system efficiently resolves GraphQL's nested field requests
- Foreign key constraints enforce data integrity that GraphQL types assume
- Migration system provides the schema versioning needed for team development
- Type codegen depends on consistent relational schema

See the [Database Layer: PostgreSQL + Sequelize](#database-layer-postgresql--sequelize) section for detailed implementation documentation.

### Future Support (Roadmap)

These database options are planned but not yet available:

| Database | ORM/Driver | Status | Notes |
|----------|------------|--------|-------|
| **MySQL/MariaDB** | Sequelize | 🔜 Planned | Similar to PostgreSQL; migration path documented |
| **SQLite** | Sequelize | 🔜 Planned | For offline/embedded scenarios |
| **MongoDB** | Mongoose | 🔜 Research | Requires different ORM and relationship patterns |
| **Firebase/Firestore** | Firebase SDK | 🔜 Research | Serverless option; significant architectural changes |

See the [Future Database Support](#future-database-support) section for placeholder documentation on planned integrations.

---

## Optional Add-ons

These features are optional extensions to the core GMF architecture. They can be added or removed without affecting the core functionality.

### Authentication Services

| Service | Description | Status |
|---------|-------------|--------|
| **AWS Cognito** | User pools, OAuth, MFA | ✅ Implemented |
| **Firebase Auth** | Google's auth service | 🔜 Planned |
| **Auth0** | Third-party identity | 🔜 Planned |
| **Custom JWT** | Self-hosted auth | 🔜 Planned |

### App Store Integration

| Platform | Feature | Status |
|----------|---------|--------|
| **iOS App Store** | Expo EAS Submit | ✅ Implemented |
| **Google Play Store** | Expo EAS Submit | ✅ Implemented |
| **In-App Purchases** | RevenueCat integration | 🔜 Planned |
| **Push Notifications** | Expo Push / Firebase | 🔜 Planned |

### Analytics & Monitoring

| Service | Purpose | Status |
|---------|---------|--------|
| **Error Tracking** | Sentry, Bugsnag | 🔜 Planned |
| **Analytics** | Mixpanel, Amplitude | 🔜 Planned |
| **Logging** | Custom remote logs | ✅ Implemented (see REMOTE_LOGS_STRATEGY_JH.md) |

### Real-time Features

| Feature | Technology | Status |
|---------|------------|--------|
| **GraphQL Subscriptions** | Apollo WebSockets | ✅ Implemented |
| **Live Updates** | Subscription resolvers | ✅ Implemented |

---

## Project Setup & Configuration

When setting up a new GMF application (or onboarding to an existing one), use this questionnaire to configure the development environment properly.

### Setup Questionnaire

Run `/gmf-setup` or manually review these questions when configuring a GMF project:

---

#### 1. Team Configuration

**Q: Are you developing solo or with a team?**

| Answer | Configuration Impact |
|--------|---------------------|
| **Solo** | Relaxed git hygiene, faster iteration, whitespace changes acceptable |
| **Team (2-5)** | Standard git hygiene, PR reviews recommended, protect git history |
| **Large Team (5+)** | Strict git hygiene, mandatory PR reviews, CI/CD pipeline |

---

#### 2. Whitespace & Formatting Protection

**Q: Should the project protect against whitespace-only git commits?**

| Answer | What Happens |
|--------|-------------|
| **Yes (Recommended for teams)** | Configure `.gitattributes`, pre-commit hooks filter whitespace-only changes |
| **No (Acceptable for solo)** | Allow formatting changes to accumulate; rely on periodic cleanup |

**Why this matters:**

When multiple developers work on the same codebase with different editor settings (Prettier, ESLint, trailing newlines), commits can become bloated with inconsequential whitespace changes. This:

- Makes PR reviews harder (real changes buried in formatting noise)
- Pollutes `git blame` history
- Creates merge conflicts that aren't meaningful

**How to enable protection:**

```bash
# Add to .gitattributes
* text=auto eol=lf

# Add pre-commit hook (in .husky/pre-commit or similar)
# This prevents commits that are whitespace-only
```

**Recommended Prettier/Editor settings for teams:**

```json
// .prettierrc (standardized across team)
{
  "endOfLine": "lf",
  "insertFinalNewline": true,
  "trailingComma": "all",
  "tabWidth": 2,
  "useTabs": false
}
```

---

#### 3. Database Selection

**Q: Which database will you use?**

| Option | Best For |
|--------|----------|
| **PostgreSQL** (default) | Production apps, complex queries, relationships |
| **SQLite** | Local development, testing, embedded apps |
| **MongoDB** | Document-based data, flexible schemas |
| **Firebase** | Serverless, real-time sync, rapid prototyping |

---

#### 4. Authentication Provider

**Q: How will users authenticate?**

| Option | Integration |
|--------|-------------|
| **AWS Cognito** (current) | Full user management, OAuth support |
| **Firebase Auth** | Quick setup, Google ecosystem |
| **Auth0** | Enterprise features, third-party identity |
| **Custom JWT** | Full control, self-hosted |
| **None (for now)** | Development mode, add later |

---

#### 5. Target Platforms

**Q: Which platforms will you target?**

| Platform | Configuration |
|----------|---------------|
| **iOS** | Requires macOS, Xcode, Apple Developer account |
| **Android** | Requires Android Studio, JDK |
| **Web** | Works out of the box with Expo |
| **All** | Full cross-platform (default GMF approach) |

---

#### 6. Development IDE

**Q: What IDE/editor will the team use?**

| Option | GMF Support |
|--------|-------------|
| **Cursor** | ✅ Full support (GMF commands, AI assistance) |
| **VS Code** | ✅ Full support (same as Cursor, minus AI) |
| **WebStorm** | ⚠️ Partial (no GMF commands, but good for RN) |
| **Other** | ⚠️ Manual configuration needed |

---

#### 7. CI/CD Pipeline

**Q: Do you need automated builds and deployments?**

| Answer | Recommended Setup |
|--------|-------------------|
| **Yes - App Stores** | Expo EAS Build + Submit |
| **Yes - Server Only** | Heroku/Railway auto-deploy from main |
| **Yes - Both** | Combined EAS + Heroku pipeline |
| **No (for now)** | Manual builds, add CI later |

---

### Quick Start Configuration

For **solo developers** getting started quickly:

```bash
# Minimal setup - just start coding
/gmf-start-client   # Start client
/gmf-preflight-check-server  # Verify server is ready
```

For **teams** setting up properly:

1. Agree on Prettier/ESLint config (check into repo)
2. Enable pre-commit hooks for linting
3. Configure whitespace protection
4. Set up PR review process
5. Document team conventions in `resources/docs/TEAM_CONVENTIONS.md`

---

## Future Roadmap

### Near Term (v0.2)

- [ ] Complete NoSQL database adapter (MongoDB)
- [ ] Standardize preflight/debug scripts
- [ ] Document all GMF commands

### Medium Term (v0.5)

- [ ] Flutter client option
- [ ] Go server option (gqlgen)
- [ ] Plugin system for add-ons

### Long Term (v1.0)

- [ ] CLI tool for project scaffolding (`npx create-gmf-app`)
- [ ] Template marketplace
- [ ] Native iOS (SwiftUI) and Android (Kotlin Compose) clients

---

## Related Documentation

| Document | Purpose |
|----------|---------|
| `GMF_CONTEXT_INDEX.md` | Maps GMF commands to relevant docs |
| `GMF_CODING_VOCABULARY.md` | Code quality terminology |
| `LAX_DB_RELATIONSHIP_DIAGRAM.md` | Database schema reference |
| `SEQUELIZE_RELATIONSHIP_ALIAS_CONVENTIONS.md` | ORM conventions |
| `REMOTE_LOGS_STRATEGY_JH.md` | Debugging patterns |

---

## Contributing

GMF is being developed alongside real-world applications. Learnings from production usage inform framework improvements.

To suggest improvements:
1. Use `/gmf-tooling` for framework-level changes
2. Document learnings in `resources/docs/`
3. Update this spec when architecture decisions are made
