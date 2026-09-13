---
description: Add or update universal GMF Knowledge Base (GMFKB) documentation
---

Capture **foundational, reusable knowledge** for GMF-based applications — patterns, constraints, setup guides, and toolkits that apply across projects or domains, not one-off feature work.

## What Belongs in the GMFKB

| In GMFKB (`docs/kb/`) | Not GMFKB (use another path/command) |
| --------------------- | ------------------------------------ |
| Universal scraper setup (proxy, rate limits, log hygiene) | App-specific scraper selectors / league logic → `resources/docs/` + `/gmf-webApp-*` |
| GMF command behaviors, agent workflows | Changing commands/registry → `/gmf-tooling` |
| Cross-layer conventions (auth, env, codegen) | Active feature implementation → `/gmf-fullstack`, `/gmf-plan` |
| Reusable checklists and bootstrapping wizards | One-time build plans → `/gmf-save-plan` |
| Terminology and coding standards | Already in `GMF_CODING_VOCABULARY.md` — extend there or link from KB |

**Rule of thumb:** If another GMF project (or another scraper in the same repo) would benefit from the same doc unchanged, it belongs in the GMFKB.

## Storage Layout

```
resources/gql-mcp-fullstack-code-designer/docs/kb/
├── README.md              # Index of KB articles (update when adding entries)
├── <topic-slug>.md        # One article per topic
└── toolkits/              # Multi-step setup guides (optional subfolder)
    └── <toolkit-slug>.md
```

**Filename pattern:** lowercase, hyphens — e.g. `web-scraper-bootstrap.md`, `toolkits/web-scraper-universal-setup.md`

**Do not** put app-specific business rules here; use `resources/docs/` for LaxFan-domain knowledge.

---

## Workflow

### 1. Receive content

The user invokes `/gmf-KB` with prose, notes, a paste, or a request like *"document universal web scraper setup."*

If content is missing or vague, run the **Question Wizard** (below) before writing.

### 2. Classify the entry

| Type | Folder | Example |
| ---- | ------ | ------- |
| **Article** | `docs/kb/` | "How GMF loads command context" |
| **Toolkit** | `docs/kb/toolkits/` | "Bootstrap a new web scraper service" |
| **Vocabulary** | `docs/GMF_CODING_VOCABULARY.md` | New term used across commands |
| **Command doc map** | `docs/GMF_CONTEXT_INDEX.md` | New doc should auto-load for `/gmf-*` |

### 3. Question Wizard (ask before writing)

Ask only what you need; skip questions the user already answered.

1. **Topic title** — Short name for the KB article (e.g. "Universal web scraper bootstrap").
2. **Scope** — Confirm: universal/foundational (GMFKB) vs app-specific (`resources/docs/`). If app-specific, stop and redirect to the right `/gmf-*` command.
3. **Category** — One of: `patterns` | `constraints` | `setup-guide` | `toolkit` | `debugging` | `security` | `data-pipeline` | `other`.
4. **Audience** — Who uses this? (agent-only, human dev, both)
5. **Related commands** — Which `/gmf-*` commands should load or reference this doc? (updates `GMF_CONTEXT_INDEX.md` if non-empty)
6. **Prerequisites** — Env, packages, or other KB articles required first.
7. **Core content** — Bullet the facts, steps, or constraints to capture; ask for gaps.
8. **Examples** — File paths, config snippets, or commands to include (redact secrets).
9. **Anti-patterns** — What should agents *not* do?
10. **Maintenance** — Owner/trigger for updates (e.g. "when adding a new scraper").

### 4. Write or update the file

Each KB article should include:

```markdown
# <Title>

> **GMFKB** · Category: <category> · Last updated: <YYYY-MM-DD>

## Summary
One paragraph: what this is and when to use it.

## Applies to
- GMF layers / apps (e.g. webApps scrapers, server workers)
- Out of scope (explicit)

## Prerequisites
…

## Procedure / Reference
Numbered steps or tables as appropriate.

## Examples
…

## Anti-patterns
…

## Related
- `/gmf-*` commands
- Other KB paths
```

### 5. Update the index

- Add or update a row in `docs/kb/README.md` (title, path, category, related commands).
- If the doc should auto-load for specific commands, add it to those entries in `COMMAND_REGISTRY.json` and `GMF_CONTEXT_INDEX.md`.

### 6. Confirm

Tell the user:
- File path(s) created or updated
- Whether `GMF_CONTEXT_INDEX` / registry were updated
- Suggested next step (e.g. run `/gmf-sync` if registry changed)

---

## Relationship to Other Commands

| Command | Role |
| ------- | ---- |
| **`/gmf-KB`** | Write universal knowledge into `docs/kb/` |
| **`/gmf-context`** | Read-only inventory of what context exists |
| **`/gmf-tooling`** | Change GMF commands, hooks, registry, agent rules |
| **`/gmf-save-plan`** | Persist a one-time implementation plan |
| **`/gmf-sync`** | Propagate command/registry changes to `.cursor/commands/` |

After registry or command file changes from a KB-related tooling update, run:

```bash
bash resources/gql-mcp-fullstack-code-designer/scripts/sync-commands.sh
```

---

## Example Invocations

**User:** `/gmf-KB` + paste of scraper proxy/rate-limit conventions  
**Agent:** Runs wizard if needed → writes `docs/kb/toolkits/web-scraper-universal-setup.md` → updates `docs/kb/README.md`.

**User:** "Add to KB: never commit without user approval"  
**Agent:** Points to existing Key Constraints / vocabulary; only duplicates into KB if a dedicated operational checklist is warranted.

---

What knowledge should we add to the GMFKB?
