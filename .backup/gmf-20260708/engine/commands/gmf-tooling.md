---
description: Update the GMF tool system itself (meta-level tooling changes)
---

This command signals that we are making an update to the **GMF tool system ITSELF** - NOT the application.

## What GMF Tooling Mode Is For

- Adding new `/gmf-*` commands
- Improving how context is derived
- Adding questionnaires or question flows to existing commands (command behavior lives here; **content** for universal guides → `/gmf-KB`)
- Modifying underlying GMF behaviors/rules
- Enhancing debugging/planning workflows
- Updating memory rules or conventions

## What GMF Tooling Mode Is NOT For

- Making changes to the production application code
- Debugging app issues (use `/gmf-debug` instead)
- Building new features (use `/gmf-new` instead)
- Updating existing features (use `/gmf-update` instead)

## Key Principle

When in GMF tooling mode, focus ONLY on the tool system:
- `.cursor/commands/` - Command definitions
- `.cursor/rules/` - Rules and conventions
- Memories - Agent behavior rules
- Workflows - How commands interact

Do NOT make changes to application code while in this mode.

---

## Renaming Commands

To rename a GMF command (e.g., `/gmf-foo` → `/gmf-bar`), simply tell the agent:

> "Rename `/gmf-foo` to `/gmf-bar`"

The agent will handle all updates:
1. Create new command file with the new name
2. Copy all content from the old command
3. Update any internal references in other files
4. Update the associated memory (if one exists)
5. Delete the old command file

**Why this approach?** Building sync infrastructure for a rare operation adds unnecessary complexity. The AI agent can handle the multi-file updates reliably when needed.

---

## Related

- **Capture universal knowledge** (scrapers, patterns, checklists) → `/gmf-KB`
- **Sync commands after registry edits** → `/gmf-sync`

---

What update would you like to make to the GMF tooling system?
