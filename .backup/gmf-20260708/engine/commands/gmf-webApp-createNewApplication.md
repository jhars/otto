# /gmf-webApp-createNewApplication

Create a new React Native Web application in the `/webApps` folder with full GraphQL integration.

## When to Use

Use this command when you need to:
- Scaffold a new administrative or management web application
- Create a new tool that consumes the shared GraphQL API
- Set up a new Expo-based web application with Apollo Client

## Workflow

### Step 1: Gather Requirements

Ask the user for:
1. **App name** (kebab-case, e.g., `league-admin`, `stats-dashboard`)
2. **Purpose** (brief description of what the app will do)
3. **Expo credentials preference**:
   - Use existing credentials from <client-root> (recommended)
   - Create new Expo project with `eas init`

### Step 2: Run the Scaffold Script

Execute the create-webapp.sh script:

```bash
bash resources/gql-mcp-fullstack-code-designer/scripts/create-webapp.sh <app-name> [options]
```

**Options:**
- `--expo-init` - Run `eas init` to create new Expo project
- `--skip-install` - Skip npm install (for faster iteration)
- `--skip-codegen` - Skip codegen (if server not running)

### Step 3: Verify Creation

After scaffolding, verify:
1. Directory structure created at `webApps/<app-name>/`
2. All template files processed correctly
3. Dependencies installed (unless skipped)
4. App can start with `npm run web`

### Step 4: Post-Creation Configuration

Guide the user through:
1. **EAS credentials** - If not using existing, help configure `.SECRETS/EAS_PROJECT_CREDS.js`
2. **GraphQL setup** - Run codegen if server is available
3. **First query** - Help add a real query to `src/API/queries.ts`

## Generated File Structure

```
webApps/<app-name>/
├── .SECRETS/
│   └── EAS_PROJECT_CREDS.js    # Expo credentials
├── src/
│   ├── _generated/
│   │   └── graphql.tsx         # Codegen output (after running codegen)
│   └── API/
│       └── queries.ts          # GraphQL queries
├── assets/
│   └── .gitkeep
├── App.tsx                     # Main app with Apollo
├── app.config.ts               # Expo configuration
├── babel.config.js             # Babel config
├── codegen.ts                  # GraphQL codegen config
├── eas.json                    # EAS build profiles
├── index.ts                    # Entry point
├── metro.config.js             # Metro bundler config
├── package.json                # Dependencies
├── tsconfig.json               # TypeScript config
├── .env.local                  # Environment variables
├── .gitignore                  # Git ignores
└── README.md                   # App documentation
```

## Template Variables

The scaffold script replaces these variables in templates:

| Variable | Description | Example |
|----------|-------------|---------|
| `${APP_NAME}` | Kebab-case app name | `league-admin` |
| `${APP_NAME_PASCAL}` | PascalCase app name | `LeagueAdmin` |
| `${APP_DISPLAY_NAME}` | Title Case display name | `League Admin` |
| `${OWNER}` | Expo account owner | `jharlan` |
| `${EAS_PROJECT_ID}` | Expo EAS project ID | `b8227e2f-...` |
| `${APP_PORT}` | Dev server port | `3000`, `2999`, etc. |

## Port Assignment Convention

WebApps are assigned development ports automatically:
- **Base port:** 3000
- **Convention:** Decrement by 1 for each existing webApp

| # of webApps | New App Port |
|--------------|--------------|
| 0 | 3000 |
| 1 | 2999 |
| 2 | 2998 |
| 3 | 2997 |

This allows running multiple webApps simultaneously without port conflicts.

## Example Session

```
User: /gmf-webApp-createNewApplication

Agent: I'll help you create a new webApp. What would you like to name it?
       (Use kebab-case, e.g., 'league-admin', 'stats-dashboard')

User: league-admin

Agent: Great! And briefly, what will this app be used for?

User: Admin dashboard for managing leagues and viewing statistics

Agent: Do you want to:
       1. Use existing Expo credentials from <client-root> (recommended)
       2. Create a new Expo project with `eas init`

User: Use existing

Agent: Running scaffold script...
       [executes script]

       ✓ WebApp 'league-admin' created successfully!

       Next steps:
       1. cd webApps/league-admin
       2. npm run web
       3. npm run codegen (after starting the server)
```

## Troubleshooting

### npm install fails
- Check Node.js version (requires Node 18+)
- Clear npm cache: `npm cache clean --force`
- Delete node_modules and try again

### codegen fails
- Ensure GraphQL server is running at localhost:4000
- Check codegen.ts schema URL
- Verify src/API/queries.ts has valid GraphQL

### App won't start
- Check for TypeScript errors: `npm run typecheck`
- Verify .env.local exists with correct API URL
- Check metro.config.js is present

## Related Commands

- `/gmf-webApp-new-feature` - Add features to an existing webApp
- `/gmf-webApp-update-feature` - Update existing webApp features
- `/gmf-debug-webApp` - Debug webApp issues
- `/gmf-fullstack` - For server-side changes needed by the webApp

## Related Documentation

- [GMF WebApp Architecture](../docs/GMF_WEBAPP_ARCHITECTURE.md)
- [GMF Fullstack Workflow](../docs/GMF_FULLSTACK_WORKFLOW.md)
- [Centralized Type System](../docs/CENTRALIZED_TYPE_SYSTEM.md)
