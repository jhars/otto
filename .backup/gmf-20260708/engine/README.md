# GQL Generator - MCP Server

**Version 2.0.0** - MCP-Native Full-Stack GraphQL Code Generator

An MCP (Model Context Protocol) server for Cursor that generates full-stack GraphQL applications with React Native clients and Node.js/Apollo servers. Features persistent session state, error recovery, Figma integration, and automatic code generation.

---

## Features

### 🚀 Full-Stack Code Generation
- **Database:** Sequelize migrations and models
- **Server:** GraphQL types, queries, mutations, and resolvers  
- **Client:** GraphQL operations and React Native components
- **Auto-Integration:** Updates entry points automatically

### 💾 Session State Management
- **Persistent Sessions:** Resume work across Cursor restarts
- **Automatic Snapshots:** State saved before each operation
- **Error Recovery:** Rollback to pre-error state instantly
- **Session History:** Access previous sessions and snapshots

### 🎨 Figma Integration
- **Design-to-Code:** Extract styles and layout from Figma
- **Code-to-Figma:** Reverse engineer React Native components to Figma structures
- **Multiple Modes:** Full extraction, structure only, or guided scaffolding
- **Native Components:** Generate React Native StyleSheets

### 🔄 GraphQL Codegen Integration
- **Type Safety:** Automatic TypeScript type generation
- **React Hooks:** Generated hooks for queries/mutations
- **Resolver Types:** Typed server-side resolvers

### 🛡️ Error Handling
- **Snapshot System:** Before every operation
- **Error Context:** Full error logs with recovery info
- **Auto-Recovery:** Restore last known good state
- **Error History:** Track and resolve issues

### 🌿 Git Branch Management
- **Automatic Status Checking:** Verifies git state when starting features
- **Synchronized Branches:** Create matching branches across client/server repos
- **Safety Validation:** Prevents branch creation on dirty working directories

---

## Quick Start

### 1. Installation

```bash
cd resources/gql-mcp-fullstack-code-designer
npm install
```

### 2. Configure Cursor

Add to `.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "gql-generator": {
      "command": "node",
      "args": ["resources/gql-mcp-fullstack-code-designer/src/index.js"],
      "env": {
        "FIGMA_API_TOKEN": "${FIGMA_API_TOKEN}"
      }
    }
  }
}
```

### 3. Set Figma Token (Optional)

```bash
export FIGMA_API_TOKEN="your-token-here"
```

### 4. Restart Cursor

The MCP server will automatically connect.

### 5. Use Cursor Shortcuts

In Cursor chat, use shortcuts:
- `@gmf` - Start the full-stack feature building workflow
- `@gmf-design` - Start the design-first workflow (Figma)

Or use natural language:
- "gmf" → AI will recognize and start the full-stack workflow
- "gmf -d" → AI will recognize and start the design workflow

---

## Usage Workflow

### Standard Feature Development

#### Step 1: Start a Feature

```typescript
// In Cursor, ask AI to use the tool:
"Use gql_start_feature to create a Task management feature"

// Provide description:
{
  description: "Create a Task feature with title, description, status tracking, and user assignment. Users can create, update, and delete tasks.",
  entityName: "Task" // Optional - auto-detected if not provided
}
```

**Note:** This automatically checks git status and will recommend creating branches if both repos are on main with clean working directories.

#### Step 2: (Optional) Create Feature Branches

If both repos are on main and clean:

```typescript
gql_create_branches({
  branchName: "task-management" // Will create task-management-server and task-management-client
})
```

To skip branch creation, proceed directly to Step 3.

#### Step 3: Set Action Type

```typescript
gql_set_action({
  action: "new_feature" // or "extend", "add_column", "figma_only"
})
```

#### Step 4: Build Schema

```typescript
// Add fields one by one:
gql_add_schema_field({
  name: "id",
  type: "ID (UUID)",
  nullable: false
})

gql_add_schema_field({
  name: "title",
  type: "String",
  nullable: false
})

gql_add_schema_field({
  name: "status",
  type: "Enum",
  enumValues: ["PENDING", "IN_PROGRESS", "DONE"],
  nullable: false
})

gql_add_schema_field({
  name: "userId",
  type: "Foreign Key (UUID)",
  references: { model: "Users", key: "id" },
  nullable: false
})

// Preview schema:
gql_preview_schema()

// Confirm when ready:
gql_confirm_schema({ confirm: true })
```

#### Step 5: (Optional) Figma Integration

```typescript
// Set Figma URL:
gql_set_figma({
  url: "https://www.figma.com/file/abc123/...?node-id=1%3A2"
})

// Extract design:
gql_extract_figma({
  mode: "full" // or "structure", "guided"
})
```

#### Step 6: Generate Code

```typescript
// Generate all files:
gql_generate_all({
  includeComponent: true // Include if Figma data exists
})

// Or generate specific parts:
gql_generate_partial({
  parts: ["migration", "model", "server_graphql"]
})
```

#### Step 7: Run Codegen

```typescript
gql_run_codegen({
  targets: ["server", "client"] // or just one
})
```

---

## MCP Tools Reference

### Session Management

| Tool | Description |
|------|-------------|
| `gql_get_session` | Get current state, history, and errors |
| `gql_restore_session` | Restore from snapshot (ID or "latest") |
| `gql_clear_session` | Clear session and start fresh |

### Git Management

| Tool | Description |
|------|-------------|
| `gql_check_git_status` | Check git status of both repos (branch, cleanliness) |
| `gql_create_branches` | Create feature branches with -server and -client suffixes |

### Feature Building

| Tool | Description |
|------|-------------|
| `gql_start_feature` | Begin with natural language description (auto-checks git) |
| `gql_set_action` | Set action type (new/extend/add_column/figma_only) |

### Schema Building

| Tool | Description |
|------|-------------|
| `gql_add_schema_field` | Add field with type, constraints, references |
| `gql_preview_schema` | Preview current schema |
| `gql_confirm_schema` | Lock schema for generation |

### Code Generation

| Tool | Description |
|------|-------------|
| `gql_generate_all` | Generate all files (full pipeline) |
| `gql_generate_partial` | Generate specific parts only |

### Figma Tools

| Tool | Description |
|------|-------------|
| `gql_set_figma` | Configure Figma URL |
| `gql_extract_figma` | Extract design data from Figma |
| `gql_parse_rn_components` | Parse React Native components for code-to-Figma |
| `gql_generate_figma_from_code` | Generate Figma structure from React Native code |
| `gql_sync_code_to_figma` | Batch convert components to Figma |

### Utilities

| Tool | Description |
|------|-------------|
| `gql_run_codegen` | Run @graphql-codegen for types |

---

## MCP Resources

Access context via URI:

| Resource | URI | Content |
|----------|-----|---------|
| Current Session | `gql://session/current` | Full session state |
| Schema Preview | `gql://session/schema` | Current schema |
| Generated Files | `gql://session/files` | File list with status |

---

## Git Branch Management

### Automatic Git Status Check

When you start a new feature with `gql_start_feature`, the system automatically:
- ✅ Checks if both client and server are git repositories
- ✅ Verifies current branch (main/master)
- ✅ Checks for uncommitted changes
- ✅ Recommends branch creation if conditions are met

### Creating Feature Branches

**Requirements:**
- Both repos must be on `main` or `master` branch
- Working directories must be clean (no uncommitted changes)

**Usage:**
```typescript
gql_create_branches({
  branchName: "my-feature" // Up to 50 chars, alphanumeric/hyphens/underscores
})
```

**Result:**
- Server: `my-feature-server`
- Client: `my-feature-client`

### Branch Naming Rules

- Only alphanumeric characters, hyphens (`-`), and underscores (`_`)
- Maximum 50 characters
- Automatically sanitized and lowercased
- Invalid characters replaced with hyphens

### What Happens

1. **Validation**: Checks git status of both repos
2. **Safety Checks**: Ensures branches don't already exist
3. **Creation**: Creates and checks out branches in both repos
4. **Rollback**: If client branch fails, server branch is automatically deleted
5. **Session**: Branch names saved to session for reference

### Skipping Branch Creation

You can skip branch creation and proceed directly with `gql_set_action` if:
- Already on a feature branch
- Working with uncommitted changes
- Don't want separate branches for this feature

---

## Field Types

### Available Types

| Type | Description | Use Case |
|------|-------------|----------|
| `ID (UUID)` | UUID primary key | Auto-generated IDs |
| `ID (Int Auto)` | Auto-increment integer | Sequential IDs |
| `String` | Text field | Names, titles, descriptions |
| `Int` | Integer number | Counts, quantities |
| `Float` | Decimal number | Prices, percentages |
| `Boolean` | True/false | Flags, toggles |
| `Date` | DateTime | Timestamps |
| `Enum` | Fixed set of values | Status, category, type |
| `Foreign Key (UUID)` | Reference to UUID ID | User references |
| `Foreign Key (Int)` | Reference to Int ID | Legacy references |

---

## Figma Integration

### Design-to-Code (Figma → React Native)

#### Getting Your Figma API Token

1. Go to [Figma Settings](https://www.figma.com/settings)
2. Scroll to **Personal Access Tokens**
3. Click **Generate new token**
4. Name it: `gmf-code-designer`
5. Copy the token (starts with `figd_`)
6. Set as environment variable: `export FIGMA_API_TOKEN="your-token"`

#### Using Figma Integration

**Step 1: Set Figma URL**
```typescript
gql_set_figma({
  url: "https://www.figma.com/file/abc123/Design?node-id=1:2"
})
```

**Step 2: Extract Design**
```typescript
gql_extract_figma({
  mode: "full" // Options: "full", "structure", "guided"
})
```

**Modes:**
- `full` - Complete extraction with colors, typography, spacing, and layout
- `structure` - Component hierarchy only, you add styles manually
- `guided` - Skeleton component with placeholder styles

**Step 3: Generate Component**
The extracted Figma data will be used when generating the React Native component.

### Code-to-Figma (React Native → Figma)

Reverse engineer existing React Native components to generate Figma-compatible structures.

#### Parse Components

```typescript
gql_parse_rn_components({
  componentPaths: ["src/views/TeamPortal/_components/PlayerRow.tsx"],
  includeStyles: true
})
```

#### Generate Figma Structure

```typescript
gql_generate_figma_from_code({
  componentPaths: ["src/views/TeamPortal/_components/PlayerRow.tsx"],
  figmaFileKey: "abc123...",
  options: {
    defaultFontFamily: "Inter",
    componentPrefix: "RN_"
  }
})
```

#### Batch Convert

```typescript
gql_sync_code_to_figma({
  componentPattern: "src/views/TeamPortal/**/*.tsx",
  figmaFileKey: "abc123...",
  excludePatterns: [
    "**/*.test.tsx",
    "**/*.stories.tsx",
    "**/__tests__/**"
  ]
})
```

**Note:** The Figma REST API has limited write capabilities. The tool generates complete Figma-compatible JSON structures that can be:
- Used as documentation
- Imported via a Figma plugin
- Used as reference for manual creation

---

## Error Recovery

### Automatic Snapshots

The system automatically creates snapshots before:
- Schema modifications
- Code generation
- Figma extraction

### Recovering from Errors

1. **Check Error:**
   ```typescript
   gql_get_session()
   // Look at lastError field
   ```

2. **Restore State:**
   ```typescript
   gql_restore_session({ 
     snapshotId: "latest" // or specific ID
   })
   ```

3. **Continue:**
   The system marks the error as resolved and restores to the pre-error state.

---

## Session State Structure

```json
{
  "id": "uuid",
  "status": "active|paused|completed|error",
  "currentStep": "describe|schema|figma|generate|codegen",
  "feature": {
    "name": "Task",
    "entityName": "Task",
    "action": "new_feature"
  },
  "schema": {
    "tableName": "Tasks",
    "fields": [...],
    "confirmed": true
  },
  "generatedFiles": [...],
  "lastError": null,
  "git": {
    "serverBranch": "task-management-server",
    "clientBranch": "task-management-client"
  }
}
```

---

## Generated Files

### Server Files
```
<server-root>/
├── database/
│   ├── migrations/
│   │   └── {timestamp}-create-tasks.js
│   └── models/
│       └── task.js
└── src/
    └── graphql/
        └── Task/
            ├── types.mts
            ├── queries.mts
            ├── mutations.mts
            ├── resolvers.mts
            └── index.mts
```

### Client Files
```
<client-root>/
└── src/
    ├── API/
    │   ├── queries.ts (appended)
    │   └── mutations.ts (appended)
    └── views/
        └── Task.tsx (if Figma data provided)
```

---

## Configuration

Edit `gql-mcp-fullstack-code-designer.config.json`:

```json
{
  "projectName": "your-project",
  "server": {
    "root": "../../server/your-server",
    "graphqlModules": "src/graphql",
    "migrations": "database/migrations",
    "models": "src/models",
    "typeDefs": "src/graphql/typeDefs.mts",
    "resolvers": "src/graphql/resolvers.mts"
  },
  "client": {
    "root": "../../client/your-client",
    "apiFolder": "src/API",
    "components": "src/views",
    "generated": "src/generated"
  },
  "figma": {
    "apiToken": "${FIGMA_API_TOKEN}"
  }
}
```

---

## Security

### Protecting Sensitive Information

The following files contain sensitive data and are **excluded from git**:
- `gql-mcp-fullstack-code-designer.config.json` (contains Figma API token)
- `.env` files
- `*-token.json` files
- `*-secret.json` files

### Initial Setup

1. Copy template:
   ```bash
   cp gql-mcp-fullstack-code-designer.config.template.json gql-mcp-fullstack-code-designer.config.json
   ```

2. Add your Figma token to the config file or use environment variables

3. Verify protection:
   ```bash
   git status gql-mcp-fullstack-code-designer.config.json
   # Should show: "Untracked" or not appear
   ```

### Best Practice: Environment Variables

Instead of storing in config file, use environment variables:

```bash
# .env (also gitignored)
FIGMA_API_TOKEN=figd_your_token_here
```

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Cursor + MCP                         │
├─────────────────────────────────────────────────────────┤
│  GQL Generator MCP Server (stdio transport)            │
│  ┌─────────────────────────────────────────────────┐   │
│  │  Tools (18)    Resources (3)    State Mgmt     │   │
│  │  - Session     - Current        - SessionMgr   │   │
│  │  - Feature     - Schema         - Snapshots    │   │
│  │  - Schema      - Files          - ErrorRecov   │   │
│  │  - Generate                                     │   │
│  │  - Codegen                                      │   │
│  │  - Figma                                        │   │
│  │  - Git                                          │   │
│  └─────────────────────────────────────────────────┘   │
│                       │                                 │
│           ┌───────────┴───────────┐                    │
│           ▼                       ▼                    │
│   <server-root>         <client-root>              │
│   └── database/            └── src/                   │
│   └── src/                     └── API/               │
│                                └── views/             │
└─────────────────────────────────────────────────────────┘
```

---

## Troubleshooting

### MCP Server Not Connecting
1. Restart Cursor after editing `mcp.json`
2. Check node path: `which node`
3. Verify path in mcp.json matches project structure
4. Check Cursor logs for MCP errors

### Codegen Failing
1. Ensure server is running (`npm run dev`)
2. Check server URL in server/client `codegen.ts`
3. Verify GraphQL introspection is enabled
4. Run manually: `npm run codegen` in server/client

### Figma Tools Not Working
1. Set `FIGMA_API_TOKEN` environment variable
2. Verify token at https://www.figma.com/developers
3. Check file permissions in Figma
4. Validate URL format

### Generation Errors
1. Use `gql_get_session` to see error details
2. Check `lastError.snapshotId` for recovery point
3. Use `gql_restore_session` to rollback
4. Review `.gql-generator/errors/` for logs

### Git Branch Creation Failing
1. Ensure both repos are on `main` or `master`
2. Commit or stash uncommitted changes
3. Check if branch names already exist
4. Verify git repositories are properly initialized

---

## Development

### Project Structure

```
src/
├── index.js           # MCP server entry point
├── server.js          # Server class with handlers
├── state/            # Session state management
│   ├── SessionManager.js
│   ├── StateSnapshot.js
│   └── ErrorRecovery.js
├── tools/            # MCP tool implementations
│   ├── session.js
│   ├── feature.js
│   ├── schema.js
│   ├── generation.js
│   ├── codegen.js
│   ├── figma.js
│   ├── git.js
│   └── codeToFigma.js
├── resources/        # MCP resource handlers
│   ├── currentSession.js
│   ├── schemaPreview.js
│   └── generatedFiles.js
├── generators/       # Code generators
├── figma/           # Figma API integration
├── parsers/         # Component parsers (code-to-Figma)
└── utils/           # Utilities
```

---

## License

MIT

---

## Support

For issues or questions:
1. Check this README
2. Review `.gql-generator/errors/` for logs
3. Use `gql_get_session` to inspect state
