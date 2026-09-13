# Scraper Data Normalization Standards

This document defines the data normalization standards for all web scrapers in the LAX application ecosystem.

## Overview

When scraping data from different lacrosse leagues (NLL, PLL, NCAA), we must normalize the data into a consistent format to enable cross-league comparison and unified data processing.

## Player Statistics Normalization

### Core Stat Fields

All player statistics scraped from any league website MUST be normalized to use these field names:

| Normalized Field | Description | Common Aliases |
|-----------------|-------------|----------------|
| `goals` | Goals scored | g |
| `assists` | Assists | a |
| `groundBalls` | Ground balls picked up | lb (loose balls), gb |
| `turnovers` | Turnovers committed | to |
| `causedTurnovers` | Turnovers caused | cto, ct |

### Player Identification

| Field | Description | Example |
|-------|-------------|---------|
| `jersey` | Player's jersey number | 1, 25, 99 |
| `playerName` | Player's full name as shown on league site | "Connor Fields" |
| `officialTargetLeagueID` | The player's official ID from the league's website | "1044399" (from NLL.com) |

### League-Specific ID Extraction

**NLL (National Lacrosse League)**
- Extract from player profile URL: `https://www.nll.com/players/1044399/cj-kirst/`
- ID is the numeric value in the URL path: `1044399`

**PLL (Premier Lacrosse League)**
- Extract from player profile URL pattern (TBD based on PLL.com structure)
- Document pattern when implementing PLL scraper

**NCAA**
- Extract from player profile URL pattern (TBD based on NCAA.com structure)
- Document pattern when implementing NCAA scraper

### Stats NOT Included

The following stats are league-specific and should NOT be included in the normalized output:

- `points` (calculated as goals + assists; can be computed if needed)
- `pim` (penalties in minutes; not consistent across leagues)
- `sog` (shots on goal; not consistently tracked)
- `blk` (blocks; definition varies by league)
- `faceoffWins` (only relevant for certain positions)
- `saves` (goalie-specific; handle separately)

## TypeScript Interface Standard

All scrapers MUST use this normalized interface for player stats:

```typescript
interface PlayerStat {
  jersey: number;
  playerName: string;
  officialTargetLeagueID?: string; // From league's official player ID
  goals: number;
  assists: number;
  groundBalls: number; // Normalized across all leagues
  turnovers: number; // Normalized across all leagues
  causedTurnovers: number; // Normalized across all leagues
  matchedWithLaxAppDB: boolean; // True if player matched with LAX App database
  playerId: number | null; // ID from Players table, null if not matched
}
```

### Match Status Fields

The `matchedWithLaxAppDB` and `playerId` fields indicate the database linkage status:

| matchedWithLaxAppDB | playerId | Meaning |
|---------------------|----------|---------|
| `true` | `259` | Player found in `Players` table with ID 259 |
| `false` | `null` | Player NOT found (needs database reconciliation) |

These fields are populated AFTER the initial scrape by a player matching process that compares scraped players against the database by:
1. Matching on name + jersey + team
2. Matching on full name + jersey
3. Matching on last name + jersey

**Example:**
```json
{
  "jersey": 5,
  "playerName": "Zack Kearney",
  "officialTargetLeagueID": "1035151",
  "goals": 0,
  "assists": 1,
  "groundBalls": 4,
  "turnovers": 0,
  "causedTurnovers": 1,
  "matchedWithLaxAppDB": true,
  "playerId": 259
}
```

## Implementation Examples

### NLL Scraper

See: `/webApps/<webapp-name>/scripts/player-stats-scraper.ts`

Mapping from NLL.com HTML table to normalized format:

```typescript
players.push({
  jersey: extractedJerseyNumber,
  playerName: extractedName,
  officialTargetLeagueID: extractedFromUrl, // From /players/{ID}/ URL
  goals: parseInt(cells[1]?.textContent || '0'),
  assists: parseInt(cells[2]?.textContent || '0'),
  groundBalls: parseInt(cells[6]?.textContent || '0'), // "LB" column
  turnovers: parseInt(cells[8]?.textContent || '0'), // "TO" column
  causedTurnovers: parseInt(cells[9]?.textContent || '0'), // "CTO" column
});
```

### PLL Scraper (Template)

```typescript
// TODO: Document PLL-specific extraction when implementing
players.push({
  jersey: extractedJerseyNumber,
  playerName: extractedName,
  officialTargetLeagueID: extractedFromPllUrl,
  goals: extractGoals(),
  assists: extractAssists(),
  groundBalls: extractGroundBalls(), // Map from PLL's terminology
  turnovers: extractTurnovers(),
  causedTurnovers: extractCausedTurnovers(),
});
```

### NCAA Scraper (Template)

```typescript
// TODO: Document NCAA-specific extraction when implementing
players.push({
  jersey: extractedJerseyNumber,
  playerName: extractedName,
  officialTargetLeagueID: extractedFromNcaaUrl,
  goals: extractGoals(),
  assists: extractAssists(),
  groundBalls: extractGroundBalls(), // Map from NCAA's terminology
  turnovers: extractTurnovers(),
  causedTurnovers: extractCausedTurnovers(),
});
```

## Unmatched Players File

Players that cannot be matched with the LAX App database are extracted to a separate file for manual review and database reconciliation:

**File:** `unmatched-players.json`

```json
{
  "extractedAt": "2026-01-26T21:03:21.933Z",
  "totalUnmatchedPlayers": 38,
  "players": [
    {
      "jersey": 1,
      "playerName": "CJ Kirst",
      "officialTargetLeagueID": "1044399",
      "gameDate": "2025-11-28",
      "team": "Oshawa FireWolves",
      "teamType": "home"
    }
  ]
}
```

This file helps identify:
- New players who need to be added to the database
- Players with name variations that need reconciliation
- Trade/roster moves where a player's team assignment changed

## Output File Format

All scraper output files should follow this structure:

```json
{
  "scrapedAt": "2026-01-26T20:45:14.724Z",
  "totalGames": 46,
  "gamesProcessed": 5,
  "gameStats": [
    {
      "gameDate": "2025-11-28",
      "homeTeam": "Team Name",
      "awayTeam": "Team Name",
      "homeTeamId": "uuid",
      "awayTeamId": "uuid",
      "homeScore": 8,
      "awayScore": 7,
      "gameUrl": "https://...",
      "homePlayerStats": [
        {
          "jersey": 1,
          "playerName": "Player Name",
          "officialTargetLeagueID": "1044399",
          "goals": 2,
          "assists": 2,
          "groundBalls": 5,
          "turnovers": 2,
          "causedTurnovers": 1
        }
      ],
      "awayPlayerStats": [...]
    }
  ],
  "unmatchedPlayers": [...]
}
```

## Normalization Workflow

When implementing a new scraper:

1. **Research the source website** - Identify where stats are displayed
2. **Map league-specific terminology** - Document what each league calls the stats
3. **Extract using league-specific logic** - Get the raw data
4. **Transform to normalized format** - Apply the standard field names IMMEDIATELY
5. **Output normalized JSON** - Never output league-specific field names

## Testing Normalization

After implementing a scraper, verify:

1. All field names match the standard interface
2. `officialTargetLeagueID` is correctly extracted
3. No league-specific field names appear in output
4. Numeric values are parsed correctly (not strings)
5. Output JSON validates against the standard structure

## Migration of Existing Data

If you have existing scraped data with non-normalized field names:

1. Create a backup: `{filename}.backup.json`
2. Use a transformation script (see `/webApps/<webapp-name>/scripts/normalize-player-stats.ts`)
3. Verify the output before deleting the backup

## Rationale

**Why normalize at scrape-time instead of during insertion?**

1. **Single source of truth** - The JSON file is the canonical format
2. **Easier debugging** - Inspect files without translating field names
3. **Future-proof** - New scrapers automatically integrate with existing data
4. **Reduced complexity** - No need to maintain mapping logic in multiple places

**Why these specific stats?**

These five stats (goals, assists, groundBalls, turnovers, causedTurnovers) are:
- Tracked consistently across all major lacrosse leagues
- Meaningful for player performance evaluation
- Core to the LAX app's fantasy league scoring system

## Related Documentation

- [GMF Framework Specs](./GMF_FRAMEWORK_SPECS.md)
- [GMF Coding Vocabulary](./GMF_CODING_VOCABULARY.md)
- [Database Adapters](./DATABASE_ADAPTERS.md)

## Version History

| Date | Version | Changes |
|------|---------|---------|
| 2026-01-26 | 1.0 | Initial documentation of normalization standards |
