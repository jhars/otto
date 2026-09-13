---
description: General-purpose webApp maintenance (chores, organization, configuration)
---

# /gmf-webApp

General-purpose command for working with existing webApps in the `/webApps` folder.

## When to Use

Use this command for:

- Configuration changes
- Dependency updates
- Code organization and cleanup
- Cross-cutting refactoring
- Build/tooling updates
- Environment configuration

For specific tasks, consider these specialized commands:

- **New feature** → `/gmf-webApp-new-feature`
- **Update existing feature** → `/gmf-webApp-update-feature`
- **Debug issues** → `/gmf-debug-webApp`
- **Create new app** → `/gmf-webApp-createNewApplication`

## Workflow

### Step 1: Identify the Target WebApp

Ask the user:

1. **Which webApp?** (e.g., `<webapp-name>`, `league-admin`)
2. **What task?** (configuration, dependencies, cleanup, etc.)

### Step 2: Understand Current State

```bash
# List existing webApps
ls -la webApps/

# Check the specific webApp structure
ls -la webApps/<app-name>/
```

### Step 3: Execute Task

Common maintenance tasks:

#### Dependency Updates

```bash
cd webApps/<app-name>
npm outdated              # Check outdated packages
npm update                # Update within semver
npm install <pkg>@latest  # Update specific package
```

#### Configuration Changes

- `app.config.ts` - Expo configuration
- `codegen.ts` - GraphQL codegen settings
- `tsconfig.json` - TypeScript configuration
- `metro.config.js` - Metro bundler settings

#### Environment Setup

```bash
# Create/update environment file
cp .env.local.example .env.local
# Edit .env.local with correct API_URL
```

#### Code Organization

- Move components to appropriate folders
- Extract shared utilities
- Clean up unused imports
- Apply consistent naming conventions

### Step 4: Verify Changes

```bash
# Check TypeScript
cd webApps/<app-name> && npx tsc --noEmit

# Run the app
npm run web

# Regenerate types if GraphQL changed
npm run codegen
```

## Directory Structure Reference

```
webApps/<app-name>/
├── .SECRETS/           # Expo credentials (gitignored)
├── assets/             # Static assets
├── src/
│   ├── _generated/     # GraphQL codegen output
│   ├── _navigation/    # Navigation configuration
│   ├── _theme/         # Theming/styling
│   ├── API/            # GraphQL queries/mutations
│   └── <Feature>/      # Feature modules
│       ├── _views/
│       ├── _components/
│       └── _hooks/
├── App.tsx             # Main app entry
├── app.config.ts       # Expo config
├── codegen.ts          # GraphQL codegen config
├── package.json        # Dependencies
└── tsconfig.json       # TypeScript config
```

## Common Issues

### TypeScript Errors After Updates

```bash
# Clear TypeScript cache
rm -rf node_modules/.cache
npx tsc --noEmit
```

### Codegen Failures

```bash
# Ensure server is running
lsof -i :4000
# Regenerate
npm run codegen
```

### Metro Bundler Issues

```bash
# Clear Metro cache
npm run web -- --clear
```

## Related Commands

- `/gmf-webApp-createNewApplication` - Create a new webApp
- `/gmf-webApp-new-feature` - Add features to existing webApp
- `/gmf-webApp-update-feature` - Modify existing features
- `/gmf-debug-webApp` - Debug webApp issues
- `/gmf-fullstack` - For server-side changes

## Related Documentation

- [GMF WebApp Architecture](../docs/GMF_WEBAPP_ARCHITECTURE.md)
- [GMF Coding Vocabulary](../docs/GMF_CODING_VOCABULARY.md)
