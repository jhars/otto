# otto.admin

Administrative Otto commands for **this repository** — the Otto toolkit project.
This folder is not part of an application project and is never installed into
one by `/otto-sync`.

Cursor reads the install copies in `.cursor/commands/`. The files in
`commands/` are the source of truth for the admin commands.

This repository is the Otto framework install, not an Otto application
project. Cursor in this folder only gets the toolkit command set (registry
commands with `"toolkit": true`, plus the files in `commands/`). `/otto-tooling`
belongs here. Pattern commands such as `/otto-ios` are installed into
application projects, not into this window.

## Commands

| Command | What the prompt should be | Where it writes |
| --- | --- | --- |
| `/otto-tooling` | A command or development tool to add to the Otto toolkit | `root/` (same outcome as `/otto-tooling` in an external Otto project) |
| `/otto-local-tool` | A command for this Otto project only | `otto.admin/commands/` |
| `/otto-local-kb` | A doc, or an explanation of a development concept | `otto.admin/docs/` or `otto.admin/knowledge/` |
| `/ottoline` | Refer to the standalone OttoLine application | `tools/ottoline/` (read-only orientation; change via `/otto-tooling`) |

## Layout

```
otto.admin/
├── commands/     # slash commands for this Cursor project (/otto-local-tool)
├── docs/         # documentation (/otto-local-kb)
└── knowledge/    # development concepts (/otto-local-kb)
```

Universal commands and tools that every Otto project should receive belong in
`root/`, authored here via `/otto-tooling`. Application projects keep their own
local commands in `<repo>/.otto/commands/` and their local knowledge base in
`<repo>/.otto/knowledge/`.
