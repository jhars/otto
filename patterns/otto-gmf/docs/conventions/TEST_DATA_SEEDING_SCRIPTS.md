# Test Data Seeding Scripts

Documentation for the test league seeding and reset scripts.

**Created:** January 6, 2026

---

## Overview

These scripts allow you to seed test leagues with full teams, seasons, drafts (no draft time set), and safely reset or delete them. All created data is tracked in a manifest file to ensure reset/delete operations only affect seeded data - never real user data.

---

## Files Created

| File | Location | Purpose |
|------|----------|---------|
| `test-seed-manifest-helper.js` | `server/scripts/` | Manifest read/write utilities |
| `seed-test-league.js` | `server/scripts/` | Single league seeder |
| `reset-test-league.js` | `server/scripts/` | Reset/delete with safety checks |
| `.test-seed-manifest.json` | `server/scripts/` | Generated manifest file (gitignored) |

---

## Usage

### Seed a Single Test League

```bash
cd server

# Using a preset
node scripts/seed-test-league.js --preset=4teamLeagueAPrivate

# Using manual options
node scripts/seed-test-league.js --teamCount=4 --targetLeague=LeagueA --public=false

# Short flags
node scripts/seed-test-league.js -t 4 -l LeagueA -p false
```

### Available Presets

| Preset | Teams | League | Public |
|--------|-------|--------|--------|
| `4teamLeagueAPrivate` | 4 | LeagueA | No |
| `4teamLeagueAPublic` | 4 | LeagueA | Yes |
| `4teamLeagueBPrivate` | 4 | LeagueB | No |
| `4teamLeagueBPublic` | 4 | LeagueB | Yes |
| `6teamLeagueAPrivate` | 6 | LeagueA | No |
| `6teamLeagueAPublic` | 6 | LeagueA | Yes |
| `6teamLeagueBPrivate` | 6 | LeagueB | No |
| `6teamLeagueBPublic` | 6 | LeagueB | Yes |
| `8teamLeagueAPrivate` | 8 | LeagueA | No |
| `8teamLeagueAPublic` | 8 | LeagueA | Yes |
| `8teamLeagueBPrivate` | 8 | LeagueB | No |
| `8teamLeagueBPublic` | 8 | LeagueB | Yes |

### Reset a League (Clears Draft Progress)

```bash
node scripts/reset-test-league.js --leagueId=<ID> --mode=reset
```

**What gets reset:**
- DraftPicks: `playerId`, `rosterSpot`, `updatedAt` → null
- Draft: `complete`=false, `active`=false, `currentPickNumber`=0, `activeDraftRound`=0
- LeagueARoster/LeagueBRoster: All player ID columns → null

**What stays intact:**
- League, Teams, Season, TeamLetterMap, Draft row (structure only)

### Delete a League (Complete Removal)

```bash
node scripts/reset-test-league.js --leagueId=<ID> --mode=delete
```

**Deletes in order (respecting FK constraints):**
1. DraftPicks
2. Draft
3. TeamLetterMap
4. Season
5. LeagueARosters / LeagueBRosters
6. DraftTimeNotifications
7. FullLeagueNotifications
8. NewLeagueCommissionerNotifications
9. LeagueInvites
10. Teams
11. League

---

## What Gets Created When Seeding

When you run `seed-test-league.js`, it creates:

```
League
├── Teams (4, 6, or 8 depending on teamCount)
│   └── LeagueARoster or LeagueBRoster (one per team)
├── Season
│   ├── TeamLetterMap (randomized draft order)
│   └── Draft (no draftStartTime)
│       └── DraftPicks (empty rows, ready for draft)
```

### Team Owners

The script uses these emails for team owners:

| Team # | Email | Notes |
|--------|-------|-------|
| 1 | jonharlan.io@gmail.com | Commissioner |
| 2 | laxfan.test@gmail.com | |
| 3 | jjharlan06@gmail.com | |
| 4 | jharlan@udel.edu | |
| 5 | jharlan.dev@gmail.com | |
| 6 | jharlan.eca@gmail.com | |
| 7 | team.seven@owner.com | Fake user (created if missing) |
| 8 | team.eight@owner.com | Fake user (created if missing) |

---

## Safety Features

### Manifest Tracking

All seeded data IDs are tracked in `.test-seed-manifest.json`. This ensures:

1. **Reset/delete only affects seeded data** - If a league ID is not in the manifest, the script refuses to operate on it
2. **No accidental deletion of real data** - Real user-created leagues are protected
3. **Audit trail** - You can see what was seeded and when

### Example Manifest

```json
{
  "createdAt": "2026-01-06T23:25:31.464Z",
  "lastUpdatedAt": "2026-01-06T23:25:31.464Z",
  "fakeUsersCreated": [],
  "leagues": [
    {
      "leagueId": 144,
      "title": "4teamLeagueAPrivate",
      "teamIds": [286, 287, 288, 289],
      "rosterIds": { "pll": ["uuid1", "uuid2", "uuid3", "uuid4"], "nll": [] },
      "seasonId": "uuid-season",
      "teamLetterMapId": "uuid-tlm",
      "draftId": "uuid-draft",
      "draftPickIds": ["dp1", "dp2", "..."],
      "seededAt": "2026-01-06T23:25:31.464Z"
    }
  ]
}
```

---

## Troubleshooting

### "Dialect needs to be explicitly supplied" Error

The scripts need access to the `.env` file. Make sure you're running from the server directory:

```bash
cd server
node scripts/seed-test-league.js --preset=4teamLeagueAPrivate
```

### "Required user not found" Error

The script expects real users (teams 1-6) to exist in the database. Fake users (teams 7-8) will be created automatically.

### "League ID is NOT in the manifest" Error

This is a safety feature. You can only reset/delete leagues that were created by the seed script. Real user-created leagues are protected.

---

## Database Tables Affected

| Table | Seed | Reset | Delete |
|-------|------|-------|--------|
| Leagues | ✅ Create | - | ✅ Delete |
| Teams | ✅ Create | - | ✅ Delete |
| LeagueARosters | ✅ Create | ✅ Clear players | ✅ Delete |
| LeagueBRosters | ✅ Create | ✅ Clear players | ✅ Delete |
| Seasons | ✅ Create | - | ✅ Delete |
| TeamLetterMaps | ✅ Create | - | ✅ Delete |
| Drafts | ✅ Create | ✅ Reset state | ✅ Delete |
| DraftPicks | ✅ Create | ✅ Clear picks | ✅ Delete |
| Users (fake only) | ✅ Create if missing | - | ✅ Delete |
| DraftTimeNotifications | - | - | ✅ Delete |
| FullLeagueNotifications | - | - | ✅ Delete |
| NewLeagueCommissionerNotifications | - | - | ✅ Delete |
| LeagueInvites | - | - | ✅ Delete |

---

## Future Enhancements

- [ ] `seed-all-test-leagues.js` - Seed all 12 league configurations at once
- [ ] `reset-all-test-leagues.js` - Batch reset/delete all seeded leagues
