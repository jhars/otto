---
description: Promote locally-learned stacks/practices into the canonical knowledge catalog and sync upstream
---

# otto-sync-kb

**Active stack:** unresolved (no active pattern)
**Pattern:** unresolved

Otto learns while it works. New tech stacks and per-framework **practices**
(`irTypeMap`, `layout`, `conventions`, `directives`, `mcpPrinciples`) are recorded
**locally** in `root/knowledge/catalog.local.json` first. This command reconciles
those local learnings with the canonical catalog and the remote **Otto root**
(`/otto-root`).

## When to run
- After the synthesized adapter worked against a new stack and you refined its practices.
- After you hand-added or edited an entry in `catalog.local.json`.
- Before sharing/pushing otto so teammates get the learned stacks.

## Steps
1. **Status (safe, read-only).** Show what would be promoted:
   ```bash
   node tools/sync-kb.js
   ```
2. **Promote** local overlay → canonical `catalog.json`, regenerate the markdown
   views, and clear the promoted entries from the overlay:
   ```bash
   node tools/sync-kb.js --promote
   ```
   (add `--keep-local` to leave the overlay intact)
3. **Push upstream** to the remote Otto root (`/otto-root`) publishes the framework git
   repo. Do not run it. Show this command for the user to run in their own
   terminal (constraint #16):
   ```bash
   node tools/sync-kb.js --push -m "kb: <what you learned>"
   ```

## What gets synced
- `root/knowledge/catalog.json` — canonical inventory + practices (source of truth)
- `root/knowledge/stacks/*.md`, `INDEX.md` — regenerated views
- `root/knowledge/catalog.local.json` — cleared of promoted entries

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md`. Never execute `--push` or any `git push`.
Show that command for the user's terminal. Keep detector `tech` ids, catalog `id`s,
and practices keys aligned so the synthesized adapter keeps resolving them.
