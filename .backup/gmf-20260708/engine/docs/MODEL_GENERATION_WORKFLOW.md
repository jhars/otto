# Model Generation Workflow

## Overview

This document describes the automated workflow for generating TypeScript Sequelize models from the PostgreSQL database schema.

## The Problem This Solves

When you create or modify database tables via migrations, you need to:
1. Generate TypeScript model files that match the database schema
2. Compile those TypeScript files to JavaScript
3. Generate source maps for IDE "go to definition" functionality

Previously, this was a 2-3 step manual process. Now it's automated with a single command.

---

## The Solution: `generate-models.sh`

**Location**: `resources/gql-mcp-fullstack-code-designer/scripts/generate-models.sh`

This script automates the complete model generation workflow.

### What It Does

1. **Reads Database Schema** - Uses `sequelize-auto` to introspect the PostgreSQL database
2. **Generates TypeScript Models** - Creates `.ts` files in `src/models/` that match the database structure
3. **Compiles to JavaScript** - Generates `.js` and `.js.map` files for IDE navigation
4. **Provides Feedback** - Shows colored, formatted output with progress indicators

### Output Files

For each model, three files are generated:

```
src/models/
├── ModelName.ts       # TypeScript model (source code)
├── ModelName.js       # Compiled JavaScript (for IDE)
└── ModelName.js.map   # Source map (for "go to definition")
```

---

## Usage

### Basic Usage

```bash
# Navigate to project root first
cd <project-root>

# Generate a specific table model (recommended)
bash resources/gql-mcp-fullstack-code-designer/scripts/generate-models.sh --table FantasyStatLines

# Generate all models from database
bash resources/gql-mcp-fullstack-code-designer/scripts/generate-models.sh --all

# Show help
bash resources/gql-mcp-fullstack-code-designer/scripts/generate-models.sh --help
```

### Command Options

| Option | Alias | Description | Example |
|--------|-------|-------------|---------|
| `--table <name>` | `-t` | Generate model for a specific table only | `--table StatLines` |
| `--all` | `-a` | Generate models for all tables | `--all` |
| `--help` | `-h` | Show help message | `--help` |

---

## When to Use This

### ✅ Use After Migrations

Run this script after any migration that affects table structure:

```bash
# 1. Run the migration
bash resources/gql-mcp-fullstack-code-designer/scripts/run-migration.sh

# 2. Regenerate the affected model
bash resources/gql-mcp-fullstack-code-designer/scripts/generate-models.sh --table YourTableName
```

**Common scenarios:**
- ✅ Creating a new table
- ✅ Adding/removing columns
- ✅ Changing column types
- ✅ Adding/removing constraints (may affect TypeScript types)

### ✅ Use When IDE Navigation Breaks

If clicking on model types in your IDE doesn't jump to the definition:

```bash
# Regenerate the specific model
bash resources/gql-mcp-fullstack-code-designer/scripts/generate-models.sh --table ModelName
```

This recreates the `.js` and `.map` files needed for IDE navigation.

### ✅ Use When Syncing With Database

If you manually changed the database schema (outside of migrations):

```bash
# Regenerate all models to sync with current database state
bash resources/gql-mcp-fullstack-code-designer/scripts/generate-models.sh --all
```

### ❌ Don't Use For

- **Data-only migrations** - If the migration only modifies data (INSERT, UPDATE, DELETE), models don't need regeneration
- **Index changes** - Adding/removing indexes usually doesn't affect the model
- **Constraint changes** - Unless the constraint affects nullability or relationships

---

## Integration with Migration Workflow

The migration script (`run-migration.sh`) now includes a helpful reminder:

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  Migration Complete ✅
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

💡 Next Steps:

  If this migration modified table structure, regenerate models:
  bash resources/gql-mcp-fullstack-code-designer/scripts/generate-models.sh --table <TableName>

  Or regenerate all models:
  bash resources/gql-mcp-fullstack-code-designer/scripts/generate-models.sh --all
```

**This is a reminder, not automatic** - you decide whether model regeneration is needed.

---

## Example Workflows

### Workflow 1: Adding a New Table

```bash
# 1. Create migration
cd <server-root>
npx sequelize-cli migration:generate --name create-fantasy-stat-lines

# 2. Edit the migration file (add table definition)
# ... edit database/migrations/YYYYMMDDHHMMSS-create-fantasy-stat-lines.js

# 3. Run the migration
bash resources/gql-mcp-fullstack-code-designer/scripts/run-migration.sh

# 4. Generate the model
bash resources/gql-mcp-fullstack-code-designer/scripts/generate-models.sh --table FantasyStatLines

# 5. Update init-models.ts to register the new model
# ... edit src/models/init-models.ts
```

### Workflow 2: Adding a Column to Existing Table

```bash
# 1. Create migration
npx sequelize-cli migration:generate --name add-statLineType-to-statlines

# 2. Edit migration file
# ... add column definition

# 3. Run migration
bash resources/gql-mcp-fullstack-code-designer/scripts/run-migration.sh

# 4. Regenerate the model (overwrites existing)
bash resources/gql-mcp-fullstack-code-designer/scripts/generate-models.sh --table StatLines

# 5. The .ts file is updated with the new column!
```

### Workflow 3: Fixing Broken IDE Navigation

```bash
# IDE can't find model definitions?
bash resources/gql-mcp-fullstack-code-designer/scripts/generate-models.sh --table StatLines

# This regenerates the .js and .map files
```

---

## Technical Details

### Under the Hood

The script executes two main operations:

**Step 1: TypeScript Generation**
```bash
npm run models:generate:table -- -t TableName
```

This runs:
```bash
sequelize-auto -h localhost -d lax05 -u postgres \
  -p 5432 -e postgres -l ts \
  -o ./src/models --caseModel p --caseProp o \
  -t TableName
```

**Step 2: TypeScript Compilation**
```bash
npx tsc src/models/TableName.ts \
  --outDir src/models \
  --sourceMap \
  --declaration false \
  --target ES2020 \
  --module esnext \
  --moduleResolution node \
  --esModuleInterop true \
  --skipLibCheck true
```

### Configuration

Model generation settings are in `<server-root>/package.json`:

```json
{
  "scripts": {
    "models:generate": "sequelize-auto ... -o ./src/models ...",
    "models:generate:table": "sequelize-auto ... -o ./src/models ... -t"
  }
}
```

Database connection settings are in `<server-root>/database/sequelize.config.js`.

### Why Two-Step Process?

1. **sequelize-auto** - Reads database, generates TypeScript
2. **tsc** - Compiles TypeScript to JavaScript with source maps

The `.ts` file is the source of truth, but `.js` and `.map` files are needed for IDE features like:
- Click to definition
- Hover type information
- IntelliSense/autocomplete

---

## Troubleshooting

### Script Says "Table Not Found"

**Problem**: `sequelize-auto` can't find the table in the database.

**Solution**: Make sure you ran the migration first:
```bash
bash resources/gql-mcp-fullstack-code-designer/scripts/run-migration.sh
```

Then verify the table exists:
```bash
psql -d lax05 -c "\dt"
```

### Compilation Warnings

**Problem**: TypeScript compilation shows warnings about missing properties.

**Solution**: This is normal! The warnings appear because:
- Models reference other models that haven't been compiled yet
- `createdAt` and `updatedAt` are added by Sequelize automatically

The `.js` and `.map` files are still generated correctly. You can ignore these warnings.

### IDE Still Can't Find Definitions

**Problem**: After regenerating, IDE still can't navigate to model definitions.

**Solutions**:
1. **Restart your IDE** (Cursor/VSCode)
2. **Reload the TypeScript server** in IDE
3. **Check file exists**: `ls -la src/models/ModelName.*`
4. **Regenerate all models**: `bash ... --all`

### Permission Denied

**Problem**: Script says "Permission denied"

**Solution**: Make the script executable:
```bash
chmod +x resources/gql-mcp-fullstack-code-designer/scripts/generate-models.sh
```

---

## Best Practices

### ✅ DO

- **Regenerate specific tables** when possible (faster)
- **Review the generated .ts file** before using it
- **Update `init-models.ts`** after generating new models
- **Run after table structure changes** in migrations
- **Keep models in sync** with database schema

### ❌ DON'T

- **Don't manually edit generated .ts files** - they'll be overwritten next time
  - If you need custom logic, extend the model in a separate file
- **Don't run `--all` unnecessarily** - it's slower and overwrites all models
- **Don't skip this step** after structure migrations - models will be out of sync
- **Don't commit out-of-sync models** - always regenerate after migrations

---

## Related Documentation

- **Migration Workflow**: See `resources/gql-mcp-fullstack-code-designer/commands/gmf-migrate-approve.md`
- **Sequelize Conventions**: See `resources/gql-mcp-fullstack-code-designer/docs/SEQUELIZE_RELATIONSHIP_ALIAS_CONVENTIONS.md`
- **Database Diagrams**: See `resources/docs/LAX_DB_RELATIONSHIP_DIAGRAM.md`

---

## Quick Reference

```bash
# Most common use case: Regenerate one model after migration
bash resources/gql-mcp-fullstack-code-designer/scripts/generate-models.sh --table TableName

# Full regeneration (use sparingly)
bash resources/gql-mcp-fullstack-code-designer/scripts/generate-models.sh --all

# Help
bash resources/gql-mcp-fullstack-code-designer/scripts/generate-models.sh --help
```

---

**Last Updated**: January 20, 2026
**Script Version**: 1.0
**Maintainer**: GMF Tool System
