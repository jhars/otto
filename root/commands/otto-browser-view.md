---
description: {{DESCRIPTION}}
---

# otto-browser-view

**Active stack:** {{STACK_SUMMARY}}
**Pattern:** {{PATTERN}} (resolved from otto.config.json)

Read-only reference for the Otto app **currently open in the IDE browser**. The
deliverable is a visual and data snapshot in chat, taken from that browser's
developer tools. The page may be a local dev server or a remote staging or
production instance of an app in this project. Do not click, type, navigate,
submit, or change storage. Do not edit code unless the same prompt also asks for
a change.

## What the page can be
The open tab is some instance of an app being developed in this otto project:

- **local** — the dev server (`status.local` host and port in `otto.config.json`,
  or another localhost URL for that app).
- **staging** or **production** — a remote deployed instance. `status.remote.url`
  is the configured remote. A hostname that contains `staging`, `stage`, or `stg`
  is staging. A hostname that contains `prod`, or that matches the configured
  remote when that remote is the production URL, is production.
- If the URL matches neither configured endpoint and the hostname does not say
  which environment it is, label it **remote (environment not labeled)**. Do not
  call an unlabeled host production.

The Otto system dashboard (`otto dashboard`, default `http://localhost:4599`) is
not an application screen. If that is the only open tab, say so and stop.

## How to look
1. Call `otto_describe_stack` for every app (name, role slot, directory, tech).
   Read `otto.config.json` for each app's `status.local` and `status.remote` when
   the stack description does not include those endpoints.
2. Use the **IDE browser** (the browser tab inside the editor) and its developer
   tools. Do not switch to a separate system browser.
3. List open tabs. Prefer a tab the prompt names. Otherwise use the focused tab
   whose URL matches an app in this project. If several Otto app tabs are open,
   snapshot the focused match and name the others (URL and app only).
4. From developer tools, read only:
   - **Visual** — a screenshot of the current viewport, plus the accessibility
     tree or DOM summary of what is on screen (route, headings, layout regions,
     loading / empty / error).
   - **Data** — visible records, field values, selections, and counts; recent
     console errors and warnings; network requests that populated this view
     (method, URL, status, and a short shape of the response). Redact
     `Authorization` headers, cookies, tokens, passwords, and secrets. Do not
     dump large payloads.
5. If no IDE browser tab is open, say so and stop. Do not launch the app.

## Snapshot
Lead with the instance, then the screen, then the data.

- **URL and title.**
- **Environment:** local, staging, production, or remote (environment not labeled),
  and which configured endpoint it matched, if any.
- **App:** name, role slot, tech, and directory. If the URL matches no app, say
  it is not a known Otto app and still describe the view.
- **Screen:** route and the view name (page title or primary heading).
- **Visual:** what is on screen — layout, key regions, and loading, empty, or
  error state.
- **Data:** the records and values actually visible, plus the console and network
  facts from the step above. Do not invent fields that are not on screen or in
  those responses.

If the prompt asks a question, answer it from this snapshot. If the prompt only
invokes the command, the snapshot is the whole reply.

## MCP tools this command drives
{{TOOLS_LIST}}

## Context loaded for this command
{{DOCS_LIST}}

## Constraints
Apply `root/docs/OTTO_CONSTRAINTS.md`. This command only reads the IDE browser.
It must not navigate, submit forms, change storage, or call mutating endpoints.
