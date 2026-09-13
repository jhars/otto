# Preflight Check Learnings and Configuration

This document captures learnings, configurations, and best practices for the GMF preflight check commands.

## Overview

The preflight check system ensures a clean development environment before starting work. It handles:
- Process cleanup (legacy/stale processes)
- Database status verification
- Test execution and analysis
- Snapshot test dependency tracking

## Port Configuration

### Server Ports
| Port | Primary Use | Notes |
|------|-------------|-------|
| 4000 | GraphQL server | Default from `process.env.PORT` |
| 3000 | Node.js fallback | Common alternative |
| 5000 | Node.js fallback | Flask default, sometimes used |
| 8000 | Node.js fallback | Common alternative |
| 9000 | Node.js fallback | Common alternative |

### Debugger Ports
| Port | Use | Notes |
|------|-----|-------|
| 9229 | Node.js `--inspect` | Default debugger port |
| 9230 | Debugger fallback | Auto-incremented if 9229 busy |
| 9231 | Debugger fallback | Auto-incremented if 9230 busy |

### Client Ports
| Port | Use | Notes |
|------|-----|-------|
| 8081 | Metro bundler | React Native/Expo default |
| 8080 | Metro fallback | If 8081 is busy |
| 8082 | Metro fallback | If 8080 is busy |
| 8083 | Metro fallback | If 8082 is busy |
| 7007 | Storybook WebSocket | Remote control for Detox |

### Database Ports
| Port | Use | Notes |
|------|-----|-------|
| 5432 | PostgreSQL | Standard port |
| 5433 | PostgreSQL alt | Rarely used |
| 5434 | PostgreSQL alt | Rarely used |

**Note:** Database ports are checked but NOT killed. The preflight only reports status.

## Process Patterns

### Server Processes
```bash
# TypeScript watch
tsc.*watch.*<server-process-name>

# GraphQL codegen watch
graphql-codegen.*watch.*<server-process-name>

# Nodemon
nodemon.*<server-process-name>

# Server app
node.*<server-process-name>.*app.mjs
```

### Client Processes
```bash
# Expo
expo start

# Metro
react-native.*metro
```

## Test Configuration

### Server Tests
```bash
cd <server-root> && npm test -- --json
```

### Client Tests (Excluding Snapshots)
```bash
cd <client-root> && npm test -- --json --testPathIgnorePatterns="snapshot"
```

### Why Exclude Snapshots?
- Snapshot tests take significantly longer to run
- They require a stable environment
- Changes to unrelated files can trigger false failures
- Better handled separately with the snapshot analysis

## Snapshot Analysis

The snapshot analysis feature:
1. Gets list of files changed since last commit
2. Finds all snapshot test files (files containing `toMatchSnapshot`)
3. Crawls dependencies for each test file (up to 10 levels deep)
4. Identifies which tests might be affected by the changes
5. Generates a markdown report

### Dependency Crawling
- Parses `import` and `require` statements
- Follows relative imports (`.` prefix)
- Follows alias imports (`@/` prefix)
- Handles multiple file extensions (.ts, .tsx, .js, .jsx)
- Handles index files

### Report Location
```
resources/docs/SNAPSHOT_TEST_ANALYSIS.md
```

## Debugger Configuration Safety

The preflight check analyzes `.vscode/launch.json` and `.vscode/tasks.json` to ensure:
- No tasks automatically stop the database
- No debugger configurations interfere with database

### Safe Patterns
The following patterns are considered safe (often commented out):
```javascript
// Comments are ignored
/* Block comments too */
```

### Flagged Patterns
These patterns in active (non-commented) code are flagged:
- `brew services stop postgresql`
- `pg_ctl stop`
- `tell application "Postgres" to quit`

## iOS Simulator Management

### List Running Simulators
```bash
xcrun simctl list devices | grep Booted
```

### Shutdown All Simulators
```bash
xcrun simctl shutdown all
```

## Xcode Derived Data

### Location
```
~/Library/Developer/Xcode/DerivedData/
```

### Clear Command
```bash
rm -rf ~/Library/Developer/Xcode/DerivedData/*
```

### When to Clear
- Build failures that don't make sense
- After major Xcode updates
- When switching between significantly different branches
- When disk space is low

## Troubleshooting

### "Port already in use"
Run the appropriate preflight command to clean up:
```bash
# Full cleanup
/gmf-preflight-check

# Client only
/gmf-preflight-check-client

# Server only
/gmf-preflight-check-server
```

### Database Won't Start
1. Check if Postgres.app is installed
2. Try opening Postgres.app manually
3. Check system logs: `log show --predicate 'processImagePath contains "Postgres"' --last 5m`

### Tests Timing Out
- Check if database is running
- Check if server is running (for integration tests)
- Increase Jest timeout in test config

### Snapshot Analysis Shows Many Affected Tests
This usually means:
- A shared component was modified
- A context provider was changed
- A helper function used by many components was updated

Consider running snapshot tests and updating if changes are intentional:
```bash
cd <client-root> && npm test -- -u
```

## Best Practices

1. **Run preflight before starting work** - Clean slate prevents weird issues
2. **Don't skip the database check** - Ensures connection before wasting time
3. **Review snapshot analysis** - Understand impact of your changes
4. **Use client/server variants** - Faster when you only need partial cleanup
5. **Check debugger config after editing launch.json** - Prevent accidental database interference
