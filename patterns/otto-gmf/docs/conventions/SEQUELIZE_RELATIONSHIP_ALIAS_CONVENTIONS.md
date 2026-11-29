# Sequelize Relationship Alias Conventions

## Overview

This document defines the **canonical naming conventions** for Sequelize model relationship aliases (`{as: 'aliasName'}`) in the laxapp codebase. These rules ensure consistency across all model definitions and should be followed when creating new relationships or modifying existing ones.

**Last Updated:** December 30, 2025

---

## The Core Rules

### Rule 1: `belongsTo` → **lowercase singular**

When a child model references its parent via `belongsTo`, the alias is always **lowercase** and **singular**.

```javascript
// ✅ CORRECT
DraftPicks.belongsTo(Drafts, { as: "draft", foreignKey: "draftId" });
Teams.belongsTo(Leagues, { as: "league", foreignKey: "leagueId" });
Statistics.belongsTo(Players, { as: "player", foreignKey: "playerId" });
Seasons.belongsTo(Leagues, { as: "league", foreignKey: "leagueId" });

// ❌ INCORRECT
DraftPicks.belongsTo(Drafts, { as: "Draft", foreignKey: "draftId" });    // PascalCase wrong
Teams.belongsTo(Leagues, { as: "Leagues", foreignKey: "leagueId" });    // Plural wrong
```

**Rationale:** From the child's perspective, it belongs to ONE parent entity. Use lowercase to distinguish from model names.

---

### Rule 2: `hasMany` → **PascalCase matching model name** (default)

When a parent model references its children via `hasMany`, the alias typically uses **PascalCase** matching the child model name.

```javascript
// ✅ CORRECT - Standard hasMany aliases
Leagues.hasMany(DraftPicks, { as: "DraftPicks", foreignKey: "leagueId" });
Leagues.hasMany(Seasons, { as: "Seasons", foreignKey: "leagueId" });
Leagues.hasMany(LeagueInvites, { as: "LeagueInvites", foreignKey: "leagueId" });
Players.hasMany(ActivePlayersForLeagues, { as: "ActivePlayersForLeagues", foreignKey: "playerId" });
Statistics.hasMany(StatLines, { as: "StatLines", foreignKey: "statisticsId" });

// ❌ INCORRECT
Leagues.hasMany(DraftPicks, { as: "draftpicks", foreignKey: "leagueId" });   // Not a core relationship
Leagues.hasMany(Seasons, { as: "seasons", foreignKey: "leagueId" });         // Use PascalCase
```

**Rationale:** PascalCase signals these are "secondary" or "lookup" relationships, distinct from core domain relationships.

---

### Rule 3: `hasMany` → **lowercase plural** (EXCEPTION: Core Domain Relationships)

For **core domain relationships** that form the primary structure of the data model, use **lowercase plural**.

```javascript
// ✅ CORRECT - Core domain relationships use lowercase
Leagues.hasMany(Teams, { as: "teams", foreignKey: "leagueId" });
Drafts.hasMany(DraftPicks, { as: "draftpicks", foreignKey: "draftId" });

// These are CORE relationships:
// - A league fundamentally HAS teams
// - A draft fundamentally HAS picks
```

**How to identify a "core" relationship:**
- It represents the **primary semantic meaning** of the parent entity
- It's frequently accessed in resolvers and queries
- It forms part of the essential data structure (not auxiliary data like notifications)

---

### Rule 4: `hasOne` → **lowercase singular** or **camelCase** with semantic meaning

For `hasOne` relationships, use lowercase with descriptive semantic meaning.

```javascript
// ✅ CORRECT - Simple hasOne
Leagues.hasOne(Drafts, { as: "draft", foreignKey: "leagueId" });
Players.hasOne(Statistics, { as: "statistics", foreignKey: "playerId" });
Teams.hasOne(PllRosters, { as: "pllRoster", foreignKey: "teamId" });
Teams.hasOne(NllRosters, { as: "nllRoster", foreignKey: "teamId" });

// ✅ CORRECT - Semantic camelCase for specific instances
Leagues.hasOne(Seasons, { as: "currentSeason", foreignKey: "leagueId" });
Seasons.hasOne(Drafts, { as: "draft", foreignKey: "seasonId" });
Seasons.hasOne(TeamLetterMaps, { as: "teamLetterMap", foreignKey: "seasonId" });
Statistics.hasOne(StatLines, { as: "statLineLastSeason", foreignKey: "statisticsId" });

// ❌ INCORRECT
Leagues.hasOne(Drafts, { as: "Draft", foreignKey: "leagueId" });           // No PascalCase
Players.hasOne(Statistics, { as: "Statistics", foreignKey: "playerId" }); // No PascalCase
```

**Rationale:** `hasOne` returns a single entity, so singular naming makes semantic sense. CamelCase allows for descriptive qualifiers (e.g., `currentSeason` vs `allSeasons`).

---

### Rule 5: Multiple Foreign Keys → **prefix_PascalCase**

When multiple foreign keys reference the same model (e.g., roster positions), use a **prefix** followed by **underscore** and **PascalCase model name**.

```javascript
// ✅ CORRECT - Multiple FK pattern
Players.hasMany(NllRosters, { as: "LeagueBRosters", foreignKey: "bench1ID" });         // Primary/first
Players.hasMany(NllRosters, { as: "bench2_LeagueBRosters", foreignKey: "bench2ID" });  // Additional
Players.hasMany(NllRosters, { as: "defense1_LeagueBRosters", foreignKey: "defense1ID" });
Players.hasMany(NllRosters, { as: "goalie_LeagueBRosters", foreignKey: "goalieID" });

Players.hasMany(PllRosters, { as: "LeagueARosters", foreignKey: "lsmID" });           // Primary/first
Players.hasMany(PllRosters, { as: "attack1_LeagueARosters", foreignKey: "attack1ID" });
Players.hasMany(PllRosters, { as: "midfield2_LeagueARosters", foreignKey: "midfield2ID" });

Teams.hasMany(TeamLetterMaps, { as: "TeamLetterMaps", foreignKey: "teamA" });     // Primary
Teams.hasMany(TeamLetterMaps, { as: "teamB_TeamLetterMaps", foreignKey: "teamB" });
Teams.hasMany(TeamLetterMaps, { as: "teamC_TeamLetterMaps", foreignKey: "teamC" });
```

**Pattern:** `{positionName}_{ModelName}` (e.g., `attack1_LeagueARosters`, `teamB_TeamLetterMaps`)

**Rationale:** The prefix disambiguates which foreign key is being used while maintaining connection to the model name.

---

### Rule 6: `belongsTo` with Multiple FKs → **descriptive lowercase** or **prefix_Model**

For multiple `belongsTo` on same model:

```javascript
// ✅ CORRECT - Positional belongsTo
NllRosters.belongsTo(Players, { as: "bench1", foreignKey: "bench1ID" });
NllRosters.belongsTo(Players, { as: "bench2", foreignKey: "bench2ID" });
NllRosters.belongsTo(Players, { as: "goalie", foreignKey: "goalieID" });
PllRosters.belongsTo(Players, { as: "attack1", foreignKey: "attack1ID" });

// ✅ CORRECT - Descriptive with suffix
TeamLetterMaps.belongsTo(Teams, { as: "teamA_Team", foreignKey: "teamA" });
TeamLetterMaps.belongsTo(Teams, { as: "teamB_Team", foreignKey: "teamB" });
```

---

## Quick Reference Table

| Relationship Type | Casing Convention | Example |
|-------------------|-------------------|---------|
| `belongsTo` (single FK) | lowercase singular | `{ as: "league" }` |
| `belongsTo` (multiple FK) | lowercase positional or prefix_Model | `{ as: "bench1" }` or `{ as: "teamA_Team" }` |
| `hasMany` (standard) | PascalCase | `{ as: "DraftPicks" }` |
| `hasMany` (core domain) | lowercase plural | `{ as: "teams" }` |
| `hasMany` (multiple FK) | prefix_PascalCase | `{ as: "attack1_LeagueARosters" }` |
| `hasOne` (simple) | lowercase singular | `{ as: "draft" }` |
| `hasOne` (semantic) | camelCase | `{ as: "currentSeason" }` |

---

## Decision Tree for New Relationships

```
Creating a new relationship?
│
├─ belongsTo?
│   ├─ Single FK → lowercase singular: { as: "parentName" }
│   └─ Multiple FKs → lowercase positional: { as: "position" } or { as: "fkName_Parent" }
│
├─ hasMany?
│   ├─ Is this a CORE domain relationship?
│   │   ├─ YES → lowercase plural: { as: "childrenName" }
│   │   └─ NO → PascalCase: { as: "ChildModel" }
│   └─ Multiple FKs? → prefix_PascalCase: { as: "fkName_ChildModel" }
│
└─ hasOne?
    ├─ Simple/direct → lowercase singular: { as: "childName" }
    └─ Specific instance → camelCase semantic: { as: "currentChild" }
```

---

## What Makes a "Core Domain" Relationship?

Use lowercase plural for `hasMany` when ALL of the following apply:

1. **Primary structure** - Forms the essential hierarchy (League → Teams, Draft → Picks)
2. **Frequently queried** - Commonly included in GraphQL resolvers
3. **Semantic expectation** - Users naturally think "a league has teams"
4. **Not auxiliary** - Not notifications, logs, or metadata

**Examples of CORE relationships (lowercase):**
- `Leagues.hasMany(Teams, { as: "teams" })` ← A league's teams
- `Drafts.hasMany(DraftPicks, { as: "draftpicks" })` ← A draft's picks

**Examples of NON-CORE relationships (PascalCase):**
- `Leagues.hasMany(LeagueInvites, { as: "LeagueInvites" })` ← Auxiliary
- `Leagues.hasMany(DraftTimeNotifications, { as: "DraftTimeNotifications" })` ← Notification

---

## GMF Tool Integration

When the GMF tool generates new relationships, it MUST follow these conventions:

1. **During schema generation (`/gmf-server-new`):**
   - Ask if the relationship is "core domain" to determine hasMany casing
   - Apply Rule 5 pattern for multi-FK scenarios
   - Default to PascalCase for hasMany if unsure

2. **During migration review (`/gmf-migrate-approve`):**
   - Verify alias names conform to these conventions
   - Flag any violations before migration approval

3. **During code generation:**
   - Resolver includes must use exact alias names
   - GraphQL type fields should match alias semantics

---

## Migration Checklist

When adding or modifying relationships:

- [ ] `belongsTo` alias is lowercase singular
- [ ] `hasMany` alias is PascalCase (or lowercase plural if core domain)
- [ ] `hasOne` alias is lowercase/camelCase with semantic meaning
- [ ] Multiple FK aliases use `prefix_ModelName` pattern
- [ ] Corresponding `belongsTo`/`hasMany` pairs have complementary aliases
- [ ] Update `LAX_DB_RELATIONSHIP_DIAGRAM.md` with new relationships

---

## Common Mistakes to Avoid

| ❌ Wrong | ✅ Correct | Why |
|---------|-----------|-----|
| `belongsTo({ as: "League" })` | `belongsTo({ as: "league" })` | belongsTo uses lowercase |
| `belongsTo({ as: "leagues" })` | `belongsTo({ as: "league" })` | belongsTo is singular |
| `hasMany({ as: "team" })` | `hasMany({ as: "teams" })` or `{ as: "Teams" }` | hasMany is plural |
| `hasOne({ as: "Statistics" })` | `hasOne({ as: "statistics" })` | hasOne uses lowercase |
| `hasMany({ as: "nllrosters" })` | `hasMany({ as: "LeagueBRosters" })` | Non-core uses PascalCase |

---

## Document Maintenance

This document should be updated when:
- New relationship patterns emerge
- Existing conventions are refined
- Edge cases are discovered and resolved






