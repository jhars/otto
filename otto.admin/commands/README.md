# otto.admin commands

Administrative slash commands for the Otto toolkit repository. Source of
truth for these commands. Each file is installed into `.cursor/commands/`.
Do not add these names to `root/docs/OTTO_COMMAND_REGISTRY.json`.

This folder is not the whole Cursor window. The window also installs
registry commands marked `toolkit: true`. Pattern commands such as
`/otto-ios` are not installed here.

| Command | File | Writes to |
| --- | --- | --- |
| `/otto-tooling` | `otto-tooling.md` | `root/` — a command or development tool, same as `/otto-tooling` in an external Otto project |
| `/otto-local-tool` | `otto-local-tool.md` | `otto.admin/commands/` — another command for this Otto project |
| `/otto-local-kb` | `otto-local-kb.md` | `otto.admin/docs/` or `otto.admin/knowledge/` |

`ADMIN_REGISTRY.json` is the machine-readable copy of this list. Update both
when `/otto-local-tool` adds a command.
