---
description: Execute a saved build plan from resources/active-build-plans/
---

Execute a previously saved build plan from `resources/active-build-plans/`. Reads the plan file, implements all steps, then offers to archive the completed plan.

## Arguments

`/gmf-build-plan [filename/description]`

- **filename**: Exact filename (e.g., `PLAN_draft_context_refactor.md`) or partial match
- **description**: Keywords to search against plan filenames and content

## When to Use

Use `/gmf-build-plan` when:

- Resuming work on a previously saved plan
- Starting implementation of an agreed-upon plan from a prior session
- The user says "run the plan" or "implement the saved plan"

## Workflow

### 1. Find the plan

- List files in `resources/active-build-plans/`
- Match the argument against filenames (exact or partial)
- If no argument provided or no match found, list available plans and ask the user to choose

### 2. Read and display the plan

- Read the matching plan file
- Display a summary of what will be implemented:
  - Title/Goal
  - Number of steps
  - Key dependencies or prerequisites

### 3. Confirm before executing

- Ask the user: "Ready to implement this plan? (y/n)"
- Wait for confirmation before proceeding

### 4. Execute the plan

- Work through each step in the plan sequentially
- Use appropriate `/gmf-*` subcommands as needed (e.g., `/gmf-server-new`, `/gmf-client-ui-update`)
- Provide progress updates after completing each major step

### 5. Offer to archive

After successful completion:

- Ask: "Build plan complete! Would you like to archive this plan? (y/n)"
- If yes:
  - Move the file from `resources/active-build-plans/` to `resources/archived-build-plans/`
  - Optionally append a completion timestamp to the file
- If no:
  - Leave the plan in `active-build-plans/` for future reference

## Examples

**User:** `/gmf-build-plan draft_context`

**Agent:** Finds `PLAN_draft_context_refactor.md`, displays summary, asks for confirmation, then implements each step.

---

**User:** `/gmf-build-plan`

**Agent:** Lists available plans:
```
Available build plans:
1. PLAN_draft_context_refactor.md
2. PLAN_stats_management_phase2.md
3. PLAN_player_pool_pagination.md

Which plan would you like to run?
```

---

**User:** `/gmf-build-plan PLAN_stats_management_phase2.md`

**Agent:** Exact match found, proceeds with execution.

## Related

- **Create/save plans** → `/gmf-plan`, `/gmf-save-plan`
- **Active plans location** → `resources/active-build-plans/`
- **Archived plans location** → `resources/archived-build-plans/`
- **Sync GMF commands** → `/gmf-sync`
