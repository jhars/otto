# Otto OttoLine architecture

Design spec for evolving **OttoLine** (`tools/ottoline/`) from a single-window terminal
TUI into a **standalone, multi-window agent console** whose user interface can be a
terminal, a native desktop app (Swift/macOS first), or a web terminal — all driven by one
**standardized JSON protocol**. The agent/engine logic stays in JavaScript; frontends are
thin clients that only render state and forward input.

This is a direction/design document (scope: specify first, build in phases). It defines the
boundaries, the wire protocol, the session model, and the OS/location-agnostic LLM runtime
model. The native-frontend requirements have their own companion spec,
`OTTO_OTTOLINE_NATIVE_UI.md`.

## Why this is tractable today

OttoLine already has the seam this design needs. The TUI never calls Cursor/Claude directly;
it consumes a normalized, already-JSON-shaped event stream from a router:

- `src/providers/types.ts` defines `StreamEvent`, `ControlState`, `ModelInfo`, `AgentContext`
  — all JSON-serializable, provider-neutral contracts.
- `src/providers/router.ts` (`AgentRouter.send() -> AsyncGenerator<StreamEvent>`) is the single
  control surface over providers.
- `src/app.tsx` (Ink) is a pure consumer of that stream.

The work is to **promote those in-process TypeScript objects to a wire protocol** and move the
router + providers + engine connection behind a headless core process. Nothing about the agent
behavior changes; the data simply crosses a documented boundary.

## Layers

```mermaid
flowchart TD
    subgraph core["ottoline-core  (Node / JS — the brain, headless)"]
        SM["Session manager<br/>(N compartmentalized sessions)"]
        RT["AgentRouter + runtime adapters<br/>(cursor / claude / local / remote)"]
        TL["Tool layer<br/>(file / shell / otto_* over MCP)"]
        EN["otto-engine MCP<br/>(role-scoped project context)"]
        SM --> RT --> TL --> EN
    end

    PROTO{{"OttoLine JSON protocol<br/>JSON-RPC 2.0 over NDJSON<br/>transport-agnostic (stdio / UDS / WebSocket+TLS)"}}
    core <--> PROTO

    PROTO <--> TUI["Terminal TUI<br/>(today's Ink app, refactored<br/>into a protocol client)"]
    PROTO <--> MAC["Native desktop app<br/>(Swift/SwiftUI — macOS first;<br/>same client contract on Win/Linux)"]
    PROTO <--> WEB["Web terminal<br/>(xterm.js / browser — later)"]
```

Three layers, one contract between them:

1. **`ottoline-core`** — a headless JavaScript process. Owns project discovery, config/secrets,
   the otto-engine MCP connection, the provider/runtime router, the tool layer, and **session
   management**. Speaks the JSON protocol; renders nothing.
2. **The OttoLine JSON protocol** — the standardized data-management contract. Every frontend and
   the core exchange only JSON messages defined here. This is the single source of truth for "how
   data goes in and out."
3. **Frontends** — thin clients: the terminal TUI (today), the native desktop app (next), a web
   terminal (later). A frontend holds no agent logic, no API keys talking to model vendors, and no
   project-mutation authority beyond protocol file operations.

## The headless core

`ottoline-core` is the only component that:

- Resolves the Otto project (`src/project.ts`) and connects to otto-engine (`src/agent-tools/mcpClient.ts`).
- Instantiates the `AgentRouter` and runtime adapters (`src/providers/*`).
- Executes **tool calls** (read/write/edit/list, shell when allowed, every `otto_*` tool) against
  the project, sandboxed to the project root. This is the "server process" that model tool-use is
  dispatched into — frontends never touch the filesystem or run shells directly.
- Manages **sessions** (below), each with isolated conversation state.
- Persists settings (`src/config.ts`).

The core can run three ways, with no protocol change:

- **Spawned child** of a local frontend (stdio transport) — zero config, the default.
- **Local daemon** multiple local windows attach to (Unix domain socket).
- **Remote service** a frontend on another machine attaches to (WebSocket + TLS + token).

## Session model (compartmentalized per-app contexts)

A **session** is one isolated conversation with its own history, selected model, `ControlState`,
context paths, and a **scope** that binds it to part of the Otto project:

```jsonc
// SessionScope
{ "kind": "project" }                                  // whole project
{ "kind": "server",  "app": "api" }                    // server/api
{ "kind": "client",  "app": "mobile" }                 // client/mobile
{ "kind": "webApp",  "app": "admin" }                  // webApps/admin
```

Scope drives contextualization: a session's working directory, the otto-engine role slot it loads,
and the default context the model receives are all derived from the scope and the project's
`otto.config.json` `apps` map. This is how "a chat window for the admin webApp" differs from "a chat
window for the api server" — same core, different compartment.

**Connect when necessary** — sessions are isolated by default but can be bridged on demand via
`session.link` (e.g. let the `client/mobile` session read the `server/api` session's recent context
or hand a task across). Linking is explicit and revocable; nothing crosses compartments implicitly.

## Tube

A **tube** is a saved OttoLine session connected to an Otto-framework Cursor project. The session
is one end; the Cursor workspace for that project is the other. You communicate with that codebase
through the tube. `/ottoline` refers to the application. `/otto-tube` refers to one saved, connected
session: the prompt after the command names the tube and what to do through it. See
`OTTO_VOCABULARY.md`.

## The OttoLine JSON protocol

Transport-agnostic, framed as **newline-delimited JSON (NDJSON)** where each line is one
**JSON-RPC 2.0** message. JSON-RPC 2.0 is chosen because every OS and language has a client for it,
which is what lets a Swift/macOS, Windows, or Linux frontend talk to the same core unchanged.

### Message forms

```jsonc
// request (client -> core), expects a correlated response
{ "jsonrpc": "2.0", "id": 7, "method": "session.prompt", "params": { "sessionId": "s1", "text": "hi" } }

// success response (core -> client)
{ "jsonrpc": "2.0", "id": 7, "result": { "turnId": "t12" } }

// error response (core -> client)
{ "jsonrpc": "2.0", "id": 7, "error": { "code": -32010, "message": "no model selected" } }

// notification (either direction), no id, no response — used for the server-push event stream
{ "jsonrpc": "2.0", "method": "session.event", "params": { "sessionId": "s1", "seq": 42, "event": { "type": "text", "text": "..." } } }
```

### Methods (client -> core)

| Method | Params | Result | Notes |
| --- | --- | --- | --- |
| `core.describe` | `{}` | `Capabilities` | Handshake: project info, engine status, feature/capability flags, transports. Drives dynamic UIs. |
| `models.list` | `{}` | `ModelInfo[]` | Merged across all available runtime adapters. |
| `session.list` | `{}` | `SessionInfo[]` | All open sessions. |
| `session.open` | `{ scope, modelId?, controls? }` | `SessionInfo` | Opens a compartmentalized session. |
| `session.close` | `{ sessionId }` | `{ ok }` | |
| `session.history` | `{ sessionId, since? }` | `Entry[]` | Lets a late-joining window render existing transcript. |
| `session.selectModel` | `{ sessionId, modelId }` | `{ ok }` | |
| `session.setControls` | `{ sessionId, controls }` | `ControlState` | effort/max/stream/allowShell/contextPaths. |
| `session.context.add` | `{ sessionId, path }` | `ControlState` | |
| `session.context.clear` | `{ sessionId }` | `ControlState` | |
| `session.prompt` | `{ sessionId, text }` | `{ turnId }` | Starts a turn; output arrives as `session.event` notifications; resolves on `done`. |
| `session.cancel` | `{ sessionId }` | `{ ok }` | Aborts the running turn. |
| `session.link` | `{ from, to, mode }` | `{ linkId }` | Bridge contexts across sessions. |
| `session.unlink` | `{ linkId }` | `{ ok }` | |
| `shell.run` | `{ sessionId, command }` | `{ runId }` | One-off shell; gated by `controls.allowShell`; streams via events. |
| `file.open` | `{ path, line? }` | `{ ok, method }` | Open a file:line in the host editor (e.g. Cursor). |

### Notifications (core -> client): the event stream

The core pushes `session.event` notifications carrying a monotonic `seq` and an `event`. The event
union is the existing `StreamEvent` plus session-lifecycle events, so late-joining or multi-window
clients can fully reconstruct state:

```jsonc
// agent stream (promoted verbatim from src/providers/types.ts StreamEvent)
{ "type": "text", "text": "…" }
{ "type": "thinking", "text": "…" }
{ "type": "tool-start", "id": "tool1", "name": "edit_file", "input": { } }
{ "type": "tool-end", "id": "tool1", "name": "edit_file", "ok": true, "summary": "…" }
{ "type": "notice", "text": "…" }
{ "type": "error", "message": "…" }
{ "type": "done", "status": "finished" }          // finished | error | cancelled

// lifecycle (new — makes the stream self-describing for any frontend)
{ "type": "entry.added", "entry": { } }           // user / shell entry committed to transcript
{ "type": "status", "state": "busy", "detail": "thinking…" }   // busy | ready
{ "type": "model.changed", "modelId": "…" }
{ "type": "controls.changed", "controls": { } }
{ "type": "links.updated", "links": [ ] }         // detected open-in-editor file:line refs
```

### Shared data types (canonical JSON)

These are the wire schemas every frontend models (as Swift `Codable` structs, TypeScript types, etc.).
`ControlState`, `ModelInfo`, and the `StreamEvent` union are promoted directly from
`src/providers/types.ts`; the rest are new envelope types.

```jsonc
// ControlState
{ "effort": "low|medium|high", "maxMode": false, "streaming": true, "allowShell": false, "contextPaths": [] }

// ModelInfo
{ "providerId": "cursor|claude|local|remote", "id": "…", "label": "…", "description": "…", "runtime": "cloud|local|remote" }

// SessionInfo
{ "sessionId": "s1", "scope": { "kind": "server", "app": "api" }, "modelId": "…", "controls": { }, "busy": false, "title": "api" }

// Entry (transcript item; mirrors app.tsx EntryView kinds)
{ "id": 12, "kind": "user|agent|tool|notice|error|shell", "...": "kind-specific fields" }

// Capabilities (core.describe result)
{
  "protocolVersion": "1.0",
  "project": { "root": "…", "name": "…", "configured": true, "activePattern": "otto-gmf" },
  "engine": { "connected": true },
  "transports": ["stdio", "uds", "ws"],
  "features": { "multiSession": true, "link": true, "shell": true, "editor": true, "localRuntime": true },
  "scopes": [ { "kind": "server", "app": "api" }, { "kind": "webApp", "app": "admin" } ]
}
```

The `Capabilities` handshake is what makes frontends **dynamic**: a client renders only the models,
scopes, and features the core advertises, so adding a runtime adapter or a tool needs no frontend
rebuild.

## LLM runtime model — OS- and location-agnostic

Where the model executes is a property of the **selected model's runtime adapter in the core**, not
something a frontend knows or encodes. Every runtime implements the existing `AgentProvider` contract,
so the protocol is identical regardless of execution site:

| `runtime` | Where the model runs | Example |
| --- | --- | --- |
| `cloud` | Vendor API | Cursor (`@cursor/sdk`), Anthropic Claude |
| `local` | This machine, multi-GB weights on local hardware | OpenAI-compatible local server (Ollama / llama.cpp / LM Studio) at `localhost` |
| `remote` | Another machine | the same local-style runtime reached over the network |

Because the client always sends `session.prompt` and always receives the same `session.event`
stream, you can **run any LLM from any OS** and keep one UI design: a Swift/macOS client, a
Windows client, or a Linux client are interchangeable, and swapping a cloud model for a local
multi-GB model (or a remote one) changes only core configuration.

### Canonical data flow (human input → output)

```mermaid
sequenceDiagram
    participant U as Human (any OS)
    participant F as Frontend (client)
    participant C as ottoline-core (JS)
    participant R as Runtime adapter (cloud/local/remote LLM)
    participant E as Tool layer + otto-engine (server/project)

    U->>F: types prompt locally
    F->>C: session.prompt { sessionId, text }    (JSON protocol)
    C->>R: dispatch turn to selected model
    R-->>C: streamed tokens + tool-use requests
    C->>E: execute tool calls (read/write/edit/shell/otto_*) in the project
    E-->>C: tool results
    C-->>R: tool results fed back to the model
    C-->>F: session.event notifications (text / tool / done)
    F-->>U: renders the expected output
```

The frontend captures input locally and renders output; the **core** owns model dispatch and the
**server/engine process** owns tool execution against the project. That separation is fixed no
matter where the LLM physically runs.

## Transports

- **stdio (default):** core is a child process; NDJSON over stdin/stdout. Local, zero-config, used by
  the terminal TUI and a locally-spawned native app.
- **Unix domain socket:** one long-lived local core, many attached windows (shared sessions).
- **WebSocket + TLS (+ bearer token):** remote clients and remote runtimes. The same JSON frames.

## Security

- Local stdio/UDS inherit OS user permissions.
- Remote requires TLS and a token; the core enforces the project-root sandbox for all file/shell
  tools (as the Claude provider already does), and `shell.run` stays gated by `controls.allowShell`.
- Frontends never hold model-vendor API keys for the `cloud` runtimes directly in the remote case —
  the core does. (Local-only stdio deployments may keep today's env-var behavior.)

## Phased roadmap

1. **Core + protocol v1 (JS only, no visible change).** Extract `ottoline-core` from `app.tsx` /
   `index.tsx`; define protocol v1 over stdio; refactor the Ink TUI into a protocol client. Single
   session. Promote `types.ts` schemas to wire types.
2. **Multi-session.** Session manager with per-app compartmentalized scopes + `session.link`. TUI
   gains window/tab switching.
3. **Transports + runtimes.** Add UDS and WebSocket+TLS; add `local` and `remote` runtime adapters
   behind the existing `AgentProvider` contract.
4. **Native desktop app.** Build the Swift/macOS frontend per `OTTO_OTTOLINE_NATIVE_UI.md`
   (full native SwiftUI renderer over the protocol — option B), multi-window = multi-session.
5. **Web terminal.** Browser frontend over WebSocket, same contract.

## Mapping to the current code

| Today (`tools/ottoline/src`) | Becomes |
| --- | --- |
| `providers/types.ts` (`StreamEvent`, `ControlState`, `ModelInfo`) | protocol wire schemas (shared source of truth) |
| `providers/router.ts` (`AgentRouter`) | lives in core, made session-aware |
| `providers/claude.ts`, `providers/cursor.ts` | runtime adapters; add `local`, `remote` |
| `agent-tools/*`, `shell/*` | the core's tool layer (dispatched by model tool-use) |
| `project.ts`, `config.ts`, `agent-tools/mcpClient.ts` | core services |
| `app.tsx`, `editor/*`, `links/*`, `clipboard.ts` | terminal frontend (one protocol client) |
| `index.tsx` | spawns/attaches core, selects transport, mounts a frontend |

See `OTTO_OTTOLINE_NATIVE_UI.md` for the native frontend's required surfaces, keybindings, data
models, and parity checklist, and `OTTO_CLI.md` for how `otto ottoline` / the `ottoline` bin launch it.
