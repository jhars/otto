# Import Otto Design

Figma Desktop plugin. It pastes `figmaStructure` JSON written to `UIDesign/exports-to-figma/` and creates frames, text, and auto-layout.

The JSON is stack-neutral. React Native, Angular, and React webviews all export the same shape.

## Install

Figma Desktop → Plugins → Development → Import plugin from manifest… → this folder's `manifest.json`.

Otto copies this folder into a project's `UIDesign/figma-plugin/` on `otto install` when that manifest is not already there.

## Use

1. Run `otto_code_to_design` (or export from the agent) so a `*-export.json` file exists.
2. Plugins → Development → Import Otto Design.
3. Paste the JSON and import.

Figma's REST API cannot create nodes, and Otto does not read `.fig` files on disk. This plugin is the write path into a file you have open, cloud or local.
