---
description: Reorganize file/folder structure while maintaining import integrity
---

# GMF Reorganize

Use this command when reorganizing file/folder structure within `src/` directories.

## Scope

- **Client:** `<client-root>/src/`
- **Server:** `<server-root>/src/`

## Process

1. **Read Context:** Load `GMF_FILE_REORGANIZATION.md` for patterns and strategies
2. **Plan:** Document current → target structure mapping
3. **Move:** Relocate files (preserve git history)
4. **Update Imports:** Fix all `@/old-path/` references
5. **Validate:** TypeScript compiles, tests pass, app runs
6. **Cleanup:** Remove old folders, regenerate diagrams

## Key Documents

- `resources/docs/GMF_FILE_REORGANIZATION.md` - Complete guide
- `resources/docs/GMF_CONTEXT_INDEX.md` - Command mappings

## Post-Reorganization

After imports are fixed, regenerate architecture diagrams:

```bash
node resources/scripts/generate-diagrams.mjs
```

Only regenerate diagrams for the layer that changed (client or server).
