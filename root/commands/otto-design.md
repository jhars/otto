---
description: Design-to-code or code-to-design with Figma, for any stack that has a mapper
---

# otto-design

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

Move a screen between Figma and the role slot that draws it. The engine speaks a
stack-neutral Design IR. The active adapter or a design profile turns that IR
into source, and the other way around.

## Ask first
1. Direction: **import** (Figma → code, the main path), **export** (code → Figma), or **describe-to-build** (guided scaffold, no fetched styles).
2. Role slot: `client` or `webApps`.
3. Component name.
4. Figma URL, if they have one. If they already saved it on the dashboard Figma tab (`otto dashboard`, http://localhost:4599), call `otto_set_design` with no url.

## Import (design → code)
1. `otto_set_design({ url?, role, componentName })`.
2. `otto_extract_design({ mode })` — `full` (layout + color + type), `structure` (hierarchy only), or `guided` (named scaffold).
3. `otto_design_to_code({ role, componentName, mode })` returns a **dry-run file plan**. Present it. Write files only after approval.

## Export (code → design)
1. `otto_code_to_design({ role, paths })` writes `UIDesign/exports-to-figma/<Name>-export.json`.
2. Tell the user to open Figma Desktop → Plugins → Development → **Import Otto Design**, and paste that JSON. The REST API cannot create nodes.

## What is automatic
- **otto-gmf client:** React Native component + StyleSheet, both directions.
- **Angular** (`webApps`): standalone `*.component.ts` / `.html` / `.scss` or `.css`. Layout, color, and type only — not Angular Material, routing, or services.
- **React webview** (`react-vite`, or a Tauri/Electron app whose `package.json` depends on `react`): `src/components/<Name>.tsx` plus a CSS file.
- **Tauri / Electron:** files go in the webview `src/`, never `src-tauri/`. No Rust, window chrome, menus, or native controls.
- **Anything else** (Flutter, .NET MAUI, native iOS/Android, unknown): extract still fills `ir.design.tree`. Say the stack is not yet mapped and author the UI from that tree next to sibling files.

## MCP tools this command drives
{{TOOLS_LIST}}

## Docs
{{DOCS_LIST}}
