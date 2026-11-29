# Otto OttoLine native frontend

**Definition.** A *native OttoLine frontend* is a standalone desktop application that implements
the OttoLine JSON protocol (`OTTO_OTTOLINE_ARCHITECTURE.md`) as a **client only**. It renders
session state and forwards human input. It contains **no** agent logic, **no** model-vendor
calls, and **no** project-mutation authority beyond protocol file operations. Everything that
makes OttoLine "work" — model dispatch, tool execution, the otto-engine — lives in
`ottoline-core`. The frontend is a view over the protocol.

This is the companion to the architecture spec and the answer to: *exactly what the native
Swift frontend needs in order to build a dynamic UI consistent with OttoLine functionality.*
macOS/Swift is the first target, but every requirement here is OS-neutral: a Windows or Linux
client that implements the same contract is, by construction, the same application.

## 1. The client contract (necessary and sufficient)

To be a conformant OttoLine frontend, the app MUST:

1. **Establish a transport** to a core (spawn it over stdio by default; optionally attach to a
   Unix socket or a WebSocket+TLS endpoint for shared/remote cores).
2. **Handshake** with `core.describe` and render strictly from the returned `Capabilities`
   (available models, scopes, feature flags, protocol version). This is what makes the UI
   *dynamic* — it adapts to whatever the core advertises without a native rebuild.
3. **Open at least one session** (`session.open` with a `SessionScope`) and render that session's
   transcript, control state, and model.
4. **Consume `session.event` notifications** and apply them to local view state, ordered by `seq`.
5. **Send input** via the request methods (`session.prompt`, `session.cancel`,
   `session.setControls`, `session.selectModel`, `shell.run`, `file.open`, …).
6. **Never** call an LLM vendor, execute a tool/shell, or write project files itself — it issues
   protocol methods and lets the core do that work. This is the invariant that guarantees identical
   behavior across operating systems and across local/remote LLM runtimes.

If the app does only the above, it is consistent with OttoLine by definition.

## 2. Required UI surfaces (parity with the terminal TUI)

Each surface below mirrors an element of today's Ink TUI (`src/app.tsx`) and must be present for
functional parity. The native app may style them freely, but the information and behavior are fixed.

| Surface | Must render | Source event/state |
| --- | --- | --- |
| **Control bar** | model label, `effort`, `maxMode`, `streaming`, `allowShell`, project name, busy indicator | `Capabilities`, `ModelInfo`, `controls.changed`, `status` |
| **Transcript** | ordered `Entry` list for the active session | `entry.added`, `text`, `thinking`, `tool-*` |
| **Entry: user** | the submitted prompt | `entry.added` (kind `user`) |
| **Entry: agent** | streamed answer text + optional collapsed "thinking" | `text`, `thinking` |
| **Entry: tool** | running/ok/err state, tool name, summary | `tool-start`, `tool-end` |
| **Entry: shell** | command, output, exit code | `shell.run` + events |
| **Entry: notice / error** | informational / error text | `notice`, `error` |
| **Prompt input** | editable line(s) with cursor; submit; history recall | local; submit via `session.prompt` |
| **Model picker** | selectable merged model list | `models.list`; choose via `session.selectModel` |
| **Links panel** | detected open-in-editor `file:line` references, selectable | `links.updated`; open via `file.open` |
| **Status line** | last status string | `status`, response results |
| **Editor view** (optional parity) | full-buffer file editing | `file.open` + native editor |

## 3. Required keybindings (canonical UX contract)

These are the OttoLine interaction defaults; a conformant frontend honors them so the experience is
identical across terminal and native. (The terminal TUI already implements these.)

| Key | Behavior |
| --- | --- |
| Enter | Submit the prompt (`session.prompt`); `:`-prefixed = command, `!`-prefixed = `shell.run` |
| `exit` / `quit` (whole line) | Close the window/session and return to the OS (equivalent to `:quit`) |
| Ctrl+C | Clear the current prompt line when idle; cancel the running turn (`session.cancel`) when busy |
| Ctrl+K | Clear the transcript view and place a fresh empty prompt at the top |
| Esc | Cancel a running turn, else clear the prompt/selection |
| Up / Down | Prompt history recall |
| Tab / Ctrl+O | Select / open the next detected file link (`file.open`) |

The prompt's **friendly-editor** behaviors (auto-pairing of quotes/brackets, skip-over of a closing
char, empty-pair backspace, Home/End, literal paste) are a client concern — the native app
reimplements them locally (the pure model in `src/editing/textModel.ts` is the reference behavior).
Only the final submitted string crosses the protocol, which keeps the wire clean and latency low.

## 4. Multi-window = multi-session

Window/session mapping is 1:1 by default:

- Opening a window issues `session.open` with a `SessionScope` (`project`, or a specific
  `server`/`client`/`webApp` app). The window title comes from `SessionInfo.title`.
- A window renders **only** its session's events (filter `session.event` by `sessionId`).
- A **Connect** affordance issues `session.link { from, to, mode }` to bridge another session's
  context when needed, and `session.unlink` to sever it. Compartmentalization is the default;
  linking is explicit and visible.
- Scopes offered in the "new window" UI come from `Capabilities.scopes` (derived by the core from
  `otto.config.json` `apps`), so the window menu is dynamic.

## 5. Data models the native client must define

Mirror the protocol wire schemas as native value types. In Swift these are `Codable` structs; the
JSON is identical on any OS. The canonical shapes live in `OTTO_OTTOLINE_ARCHITECTURE.md`
(“Shared data types”). Minimum set:

- `Capabilities`, `ProjectInfo`
- `ModelInfo` (incl. `runtime: cloud|local|remote`)
- `SessionScope`, `SessionInfo`
- `ControlState`
- `Entry` (tagged by `kind`)
- `StreamEvent` / lifecycle `event` union (tagged by `type`)
- `FileRef` (`relPath`, `line?`)

Illustrative Swift decoding of the event union (non-normative):

```swift
enum ServerEvent: Decodable {
    case text(String)
    case thinking(String)
    case toolStart(id: String, name: String)
    case toolEnd(id: String, name: String, ok: Bool, summary: String?)
    case notice(String), error(String)
    case done(status: String)
    case entryAdded(Entry), status(state: String, detail: String?)
    case modelChanged(String), controlsChanged(ControlState), linksUpdated([FileRef])

    private enum K: String, CodingKey { case type, text, id, name, ok, summary, message, status, entry, state, detail, modelId, controls, links }
    init(from d: Decoder) throws {
        let c = try d.container(keyedBy: K.self)
        switch try c.decode(String.self, forKey: .type) {
        case "text":      self = .text(try c.decode(String.self, forKey: .text))
        case "thinking":  self = .thinking(try c.decode(String.self, forKey: .text))
        case "tool-start": self = .toolStart(id: try c.decode(String.self, forKey: .id), name: try c.decode(String.self, forKey: .name))
        // … remaining cases map 1:1 to the protocol event union …
        default: self = .notice("unknown event")
        }
    }
}
```

## 6. Technology notes (non-normative, macOS-first)

- **Views:** SwiftUI (AppKit where a native text/editor control is better). One window per session;
  a window owns a `Session` view-model that applies `ServerEvent`s to `@Published` state.
- **Transport client:** start with **stdio** — spawn `ottoline-core` via `Process`, frame NDJSON on
  stdin/stdout. Add `Network.framework` (TCP/TLS or `URLSessionWebSocketTask`) for shared/remote
  cores later. A small `ProtocolClient` actor handles request/response correlation by `id` and
  dispatches notifications to the right `Session`.
- **No terminal emulator required.** This is the full-native renderer (architecture option B);
  SwiftTerm/embedded-TUI is not used. The JSON protocol is the only dependency on the core.
- **Packaging:** a standard `.app` bundle. The core (Node) can be bundled alongside or discovered via
  `OTTO_HOME` (same resolution the `ottoline` bin uses, see `OTTO_CLI.md`).

## 7. Non-goals / prohibitions

A native OttoLine frontend MUST NOT:

- call Anthropic/Cursor/any model API directly, or hold those vendor keys for remote cores;
- execute shell commands or spawn processes other than the core transport;
- read or write project files except through `file.open` and the core's tool layer;
- embed stack- or OS-specific assumptions in rendering — it renders from `Capabilities` + events only.

These prohibitions are what keep every frontend (Swift/macOS, Windows, Linux, web) behaviorally
identical and let the LLM run anywhere (`cloud` / `local` multi-GB / `remote`) with no UI change.

## 8. Acceptance criteria (parity checklist)

The native frontend is "consistent with OttoLine" when, against the same core:

1. It handshakes (`core.describe`) and renders only advertised models/scopes/features.
2. It opens a session per window with a chosen scope and shows the correct compartmentalized context.
3. It renders every `Entry` kind and every `session.event` type correctly and in `seq` order.
4. It submits prompts, cancels turns, toggles all `ControlState` fields, switches models, runs
   `!`-shell, and opens `file:line` links — all via protocol methods.
5. It honors the canonical keybindings in §3 (including `exit`/`quit`, Ctrl+C, Ctrl+K).
6. It bridges and severs sessions via `session.link` / `session.unlink`.
7. Swapping the active model between a `cloud`, a `local`, and a `remote` runtime changes nothing in
   the UI code path.

See `OTTO_OTTOLINE_ARCHITECTURE.md` for the protocol, session model, and runtime model this spec
builds on.
