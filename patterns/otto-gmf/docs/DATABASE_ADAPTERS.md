# Database Adapters Documentation

The GMF tool includes a universal database abstraction layer that supports multiple database types while maintaining backward compatibility with the existing PostgreSQL setup.

## Overview

The database adapter system allows the GMF preflight checks and database management tools to work with any relational database. By default, it's configured for PostgreSQL via Postgres.app (the macOS menu bar elephant icon app).

## Configuration

### Configuration File Location

```
resources/gql-mcp-fullstack-code-designer/config/database.config.json
```

### Configuration Schema

```json
{
  "database": {
    "type": "postgresql",
    "adapter": "postgres-app",
    "connection": {
      "host": "localhost",
      "port": 5432,
      "database": "${DB_NAME}",
      "user": "${DB_USER}",
      "password": "${DB_PASSWORD}"
    },
    "management": {
      "startCommand": "open -a Postgres",
      "stopCommand": "osascript -e 'tell application \"Postgres\" to quit'",
      "statusCommand": "pg_isready -h localhost -p 5432",
      "processCheck": "pgrep -x \"Postgres\"",
      "hungTimeout": 30000
    }
  }
}
```

### Environment Variable Substitution

The configuration supports environment variable substitution using `${VAR_NAME}` syntax. These are resolved at runtime from:
- Process environment variables
- `.env` files in the server directory

## Supported Adapters

### PostgreSQL - Postgres.app (Default)

**Adapter:** `postgres-app`

Postgres.app is the recommended PostgreSQL management tool for macOS. It provides:
- Menu bar elephant icon for easy status checking
- GUI for database management
- Automatic PostgreSQL server management

**Commands:**
| Action | Command |
|--------|---------|
| Start | `open -a Postgres` |
| Stop | `osascript -e 'tell application "Postgres" to quit'` |
| Status | `pg_isready -h localhost -p 5432` |
| Process Check | `pgrep -x "Postgres"` |

**Detection:**
- Install location: `/Applications/Postgres.app`
- Process name: `Postgres`

### PostgreSQL - Homebrew

**Adapter:** `homebrew`

For users who prefer Homebrew-managed PostgreSQL.

**Commands:**
| Action | Command |
|--------|---------|
| Start | `brew services start postgresql@17` |
| Stop | `brew services stop postgresql@17` |
| Status | `pg_isready -h localhost -p 5432` |
| Process Check | `pgrep -f "postgres"` |

### MySQL

**Adapter:** `mysql`

For projects using MySQL instead of PostgreSQL.

**Commands:**
| Action | Command |
|--------|---------|
| Start | `brew services start mysql` |
| Stop | `brew services stop mysql` |
| Status | `mysqladmin ping -h localhost` |
| Process Check | `pgrep -f "mysqld"` |

**Configuration:**
```json
{
  "database": {
    "type": "mysql",
    "adapter": "mysql",
    "connection": {
      "host": "localhost",
      "port": 3306,
      "database": "${DB_NAME}",
      "user": "${DB_USER}",
      "password": "${DB_PASSWORD}"
    }
  }
}
```

### SQLite

**Adapter:** `sqlite`

For file-based SQLite databases. No start/stop commands needed.

**Configuration:**
```json
{
  "database": {
    "type": "sqlite",
    "adapter": "sqlite",
    "connection": {
      "database": "./path/to/database.sqlite"
    }
  }
}
```

## Database State Detection

The adapter detects four possible database states:

| State | Detection | Meaning |
|-------|-----------|---------|
| `running` | Status command succeeds AND connection test passes | Database is healthy |
| `stopped` | Status command fails AND process not running | Database is not running |
| `hung` | Status command succeeds BUT connection times out | Database is unresponsive |
| `starting` | Process running BUT status not yet accepting | Database is initializing |

### Hung Detection

A database is considered "hung" when:
1. The status command (`pg_isready`) reports "accepting connections"
2. But an actual database query times out (default: 30 seconds)

This can happen when:
- Database has too many connections
- A long-running query is blocking
- Database is performing recovery

## Smart Prompting

The preflight check provides smart prompts based on database state:

### When Stopped
```
💾 Database Status (PostgreSQL via Postgres.app):
  ⚠️  Database is not running
  
  🔔 PROMPT: Would you like to start the database?
     [Y] Start Postgres.app
     [N] Skip - I'll start it manually
```

### When Hung
```
💾 Database Status (PostgreSQL via Postgres.app):
  ❌ Database appears hung (connection timeout)
  
  🔔 PROMPT: Would you like to restart the database?
     [Y] Restart Postgres.app
     [N] Skip - I'll handle it manually
```

### When Running
```
💾 Database Status (PostgreSQL via Postgres.app):
  ✅ Database is running and connected
  Database: <database-name>
  User: postgres
```

## MCP Tools

### gql-db-status
Check database status without taking action.

### gql-start-db
Start the database if not running.

### gql-restart-db
Restart the database (useful for hung state).

### gql-kill-db
Stop the database (requires confirmation or `force: true`).

## API Reference

### DatabaseAdapter Class

```javascript
import { DatabaseAdapter, createDatabaseAdapter } from './utils/databaseAdapter.js';

// Create adapter with auto-detection
const adapter = createDatabaseAdapter();

// Or with custom config
const adapter = new DatabaseAdapter({
  database: {
    type: 'postgresql',
    adapter: 'postgres-app',
    // ...
  }
});

// Get status
const status = await adapter.getStatus(); // 'running' | 'stopped' | 'hung' | 'starting'

// Get detailed status
const details = await adapter.getDetailedStatus();

// Get prompt info for smart prompting
const promptInfo = await adapter.getPromptInfo();

// Database operations
await adapter.start();
await adapter.stop();
await adapter.restart();

// Test connection
const result = await adapter.testConnection();
```

## Backward Compatibility

The database adapter maintains backward compatibility:

1. **Defaults to Postgres.app** if no configuration file exists
2. **Environment variables override config** for connection details
3. **Existing `.env` files** continue to work
4. **Config file is optional** - system works with sensible defaults
5. **Never overwrites existing config** - uses templates for new projects

## Adding New Adapters

To add a new database adapter:

1. Add configuration to `DEFAULT_CONFIGS` in `databaseAdapter.js`
2. Add connection test logic for the new database type
3. Update the template file with the new adapter option
4. Document in this file

Example for a new adapter:
```javascript
const DEFAULT_CONFIGS = {
  // ...existing adapters...
  'mariadb': {
    type: 'mysql',
    adapter: 'mariadb',
    connection: {
      host: 'localhost',
      port: 3306,
    },
    management: {
      startCommand: 'brew services start mariadb',
      stopCommand: 'brew services stop mariadb',
      statusCommand: 'mysqladmin ping -h localhost',
      processCheck: 'pgrep -f "mariadbd"',
      hungTimeout: 30000,
    },
  },
};
```

## Related Files

- `src/utils/databaseAdapter.js` - Core adapter implementation
- `src/tools/database.js` - Database MCP tools
- `src/tools/preflight.js` - Preflight check integration
- `config/database.config.json` - Active configuration
- `config/database.config.json.template` - Template for new projects
