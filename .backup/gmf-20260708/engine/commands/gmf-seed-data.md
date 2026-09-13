---
description: Create scripts to seed the database with test data for specific application states
---

Generate scripts that insert test data into the database to simulate specific application states for testing and development.

## When to Use

Use `/gmf-seed-data` when you need to:
- Create test leagues, teams, drafts, or other domain objects for testing
- Simulate specific application states (e.g., "league with all teams joined but no draft scheduled")
- Build repeatable test fixtures for manual QA or automated testing
- Set up demo data for presentations or screenshots

## Core Pattern: Resolver-Driven Data Generation

The key insight is that **resolver functions already encode the business logic** for how tables are interconnected. When building seed scripts:

1. **Read the relevant resolver(s)** to understand what gets created and in what order
2. **Identify the cascade of table inserts** that happen in a single operation
3. **Replicate that logic** in the seed script, tracking all created IDs
4. **Store created IDs in a manifest** for safe cleanup later

### Example: League Creation Flow

From analyzing `addLeague` and `setDraftTime` resolvers:

```
addLeague() creates:
├── League
├── Team (commissioner's team)
├── PLLRoster or NLLRoster
├── LeagueInvites (if emails provided)
└── NewLeagueCommissionerNotification

addTeam() creates (for each joining team):
├── Team
├── PLLRoster or NLLRoster
└── FullLeagueNotification (if last team)

setDraftTime() creates:
├── Season
├── TeamLetterMap (randomized draft order)
├── Draft
├── DraftPicks (empty rows)
└── DraftTimeNotifications (per team)
```

## Workflow

### Phase 1: Analyze Requirements

1. **Define the target state**: What application state do you need to simulate?
2. **Identify affected tables**: Which database tables need rows?
3. **Find the resolver(s)**: Which GraphQL mutations create this data normally?
4. **Map the creation order**: What's the FK-safe order for inserts?

### Phase 2: Design the Script Suite

Every seed data project should include:

| Script | Purpose |
|--------|---------|
| `seed-<domain>.js` | Creates test data, tracks IDs in manifest |
| `reset-<domain>.js` | Resets or deletes seeded data using manifest |
| `<domain>-manifest-helper.js` | Shared utilities for manifest read/write |
| `.<domain>-manifest.json` | Generated file tracking all created IDs (gitignored) |

### Phase 3: Implementation

1. **Create the manifest helper** with read/write utilities
2. **Create the seed script** that:
   - Validates prerequisites (required users exist, etc.)
   - Uses transactions for atomicity
   - Creates rows in FK-safe order
   - Tracks all created IDs in manifest
3. **Create the reset script** that:
   - Only operates on IDs in the manifest (safety)
   - Supports "reset" mode (clear state, keep structure)
   - Supports "delete" mode (full removal)
   - Updates manifest after operations

### Phase 4: Testing

1. Run seed script → verify data in database
2. Run reset script (reset mode) → verify state cleared
3. Run reset script (delete mode) → verify complete removal
4. Verify manifest is updated correctly

## Safety Requirements

### Manifest-Based Safety

**CRITICAL**: Reset/delete scripts must ONLY operate on data tracked in the manifest.

```javascript
// GOOD - Only delete manifest-tracked IDs
const manifestData = getLeagueFromManifest(leagueId);
if (!manifestData) {
  throw new Error('League not in manifest - refusing to delete');
}
await db.Team.destroy({ where: { id: manifestData.teamIds } });

// BAD - Deletes any matching data (dangerous!)
await db.Team.destroy({ where: { leagueId: leagueId } });
```

### User Safety

- **Real users**: Should already exist, script errors if missing
- **Fake users**: Created by script, tracked in manifest, deleted on cleanup
- **Never delete real users**: Only manifest-tracked fake users can be removed

## Script Location

All seed data scripts go in: `<server-root>/scripts/`

Naming convention:
- `seed-<domain>.js` or `seed-<domain>-<variant>.js`
- `reset-<domain>.js`
- `<domain>-manifest-helper.js`

## Example Implementation

See the test league seeding scripts as a reference implementation:

| File | Purpose |
|------|---------|
| [`test-seed-manifest-helper.js`](<server-root>/scripts/test-seed-manifest-helper.js) | Manifest utilities |
| [`seed-test-league.js`](<server-root>/scripts/seed-test-league.js) | League seeder with presets |
| [`reset-test-league.js`](<server-root>/scripts/reset-test-league.js) | Reset/delete with safety |

Documentation: [`TEST_DATA_SEEDING_SCRIPTS.md`](resources/docs/TEST_DATA_SEEDING_SCRIPTS.md)

## Questionnaire

When invoking this command, be prepared to answer:

1. **What application state do you need?**
   - Example: "League with 8 teams, all joined, draft scheduled for tomorrow"

2. **Which domain objects are involved?**
   - Example: Leagues, Teams, Rosters, Seasons, Drafts, DraftPicks

3. **Do you need specific users or can we create fake ones?**
   - Existing user emails to use
   - Fake user pattern (e.g., `test.user.N@example.com`)

4. **What variations/presets do you need?**
   - Example: 4-team, 6-team, 8-team; PLL vs NLL; public vs private

5. **What reset capabilities do you need?**
   - Reset mode (clear progress, keep structure)
   - Delete mode (complete removal)
   - Both

## Reference

- Database relationships: `resources/docs/LAX_DB_RELATIONSHIP_DIAGRAM.md`
- Resolver patterns: `<server-root>/src/graphql/*/resolvers.mts`
- Existing seed scripts: `<server-root>/scripts/seed-*.js`
