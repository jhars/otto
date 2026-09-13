# Frozen GMF Snapshot — 2026-07-08

This is a **read-only safety snapshot** of the live GMF toolkit taken before building otto.
Do not edit files here; treat it as an archive to restore from if otto development goes wrong.

## Source (never modified by otto)
- Engine: `/Users/newmac/dev/laxapp/LaxFan-Platform/resources/gql-mcp-fullstack-code-designer`
- Commands: `/Users/newmac/dev/laxapp/LaxFan-Platform/.cursor/commands`
- MCP config: `/Users/newmac/dev/laxapp/LaxFan-Platform/.cursor/mcp.json`

## Contents
- `engine/` — the `gql-mcp-fullstack-code-designer` MCP engine (excludes `node_modules`, `.gql-generator` runtime, logs).
- `cursor-commands/` — the 56 live `gmf-*.md` command files.
- `mcp.json` — the live MCP server wiring.
- `COMMAND_DOC_MAPPING.md` — command→docs mapping reference.

## Restore
To restore the original GMF, copy `engine/` back to the source path above. The originals were
untouched during otto's creation, so restoration is only needed if the live project is later changed.
