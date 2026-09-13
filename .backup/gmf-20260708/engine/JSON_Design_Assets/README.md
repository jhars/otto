# JSON Design Assets Directory

This directory contains utility scripts, test files, example code, and generated design assets for the GMF (GraphQL MCP FullStack) code designer.

## Directory Structure

```
JSON_Design_Assets/
├── examples/          # Example export scripts demonstrating usage
├── test/             # Test scripts for development and debugging
└── output/           # Generated output files (JSON structures, etc.)
```

## Examples (`examples/`)

Example scripts that demonstrate how to use the code-to-Figma export functionality:

- **`export-to-figma.js`** - Interactive script for exporting React Native components to Figma
- **`export-myleagues.js`** - Example export of MyLeaguesHomeScreen component
- **`export-myleagues-full.js`** - Full export example with expanded components

**Usage:**
```bash
cd JSON_Design_Assets/examples
node export-to-figma.js
```

## Test Scripts (`test/`)

Development and testing scripts for validating functionality:

- **`test-myteams.js`** - Tests parsing and Figma generation for MyTeams screen
- **`test-league-row.js`** - Tests parsing and Figma generation for LeagueRow component
- **`test-export-myteams.js`** - Direct export test for MyTeams
- **`test-export-myteams-full.js`** - Full export test with populated data
- **`test-export-myteams-realistic.js`** - Realistic export with actual styles
- **`test-export-myteams-mobile.js`** - Mobile-specific export test

**Usage:**
```bash
cd JSON_Design_Assets/test
node test-myteams.js
```

## Output Files (`output/`)

Generated output files from test and example scripts:

- **`myteams-figma-structure.json`** - Generated Figma structure for MyTeams screen
- **`league-row-figma-structure.json`** - Generated Figma structure for LeagueRow component

These files contain the Figma-compatible JSON structures that can be imported into Figma or used as documentation.

## Notes

- All scripts use relative paths from their location in the `JSON_Design_Assets/` directory
- Paths are configured to work from the `JSON_Design_Assets/` subdirectories
- Output files are saved to `JSON_Design_Assets/output/` or `../../UIDesign/exports-react-native-to-figma/` depending on the script
- Test scripts require the main source code in `../../src/` to be available
