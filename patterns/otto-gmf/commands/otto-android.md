---
description: Android-specific tasks for the GMF React Native/Expo client
---

# otto-android (otto-gmf)

Pattern-specific command: Android builds/config for the GMF React Native/Expo client.
Only available when the active pattern is **otto-gmf** (RN client is mapped).

## Scope
- Android build config (Gradle, EAS Android profiles), emulator runs, native module setup.
- Lives in the `client` role slot. Follow sibling patterns before adding native config.

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md`. Never auto-commit; present native/config changes for approval.
