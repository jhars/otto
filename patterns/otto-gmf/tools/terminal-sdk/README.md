# Terminal SDK

Reusable terminal/shell integration for GMF applications. Provides a WebSocket-based
terminal server and client SDK that works in React Web and React Native.

## Quick Start (Local Dev)

### 1. Start the terminal server

```bash
cd patterns/otto-gmf/tools/terminal-sdk/server
npm install    # first time only
npm start      # starts on ws://localhost:3100
```

### 2. Sync client SDK to your app

```bash
bash patterns/otto-gmf/tools/terminal-sdk/scripts/sync-to-app.sh webApps/todo-admin
```

### 3. Install client dependencies

```bash
cd webApps/todo-admin
npm install xterm xterm-addon-fit
```

### 4. Use in a component

```tsx
import { useTerminal, TerminalView, TerminalToolbar } from '../_sdk/terminal';

function MyTerminalScreen() {
  const terminal = useTerminal({
    serverUrl: 'ws://localhost:3100',
    context: 'pipeline-runner',
  });

  return (
    <>
      <TerminalToolbar
        status={terminal.status}
        env="local"
        onEnvChange={() => {}}
        onRun={() => terminal.run('my-step', 'local')}
        onKill={terminal.kill}
        onClear={terminal.clear}
      />
      <TerminalView
        output={terminal.output}
        status={terminal.status}
        onResize={terminal.resize}
      />
    </>
  );
}
```

## Architecture

The server and client in this folder are the architecture: a WebSocket server on port 3100 and a client SDK synced into a webApp or client role. Per-app command allowlists stay in that app, not in the pattern.

## Directory Structure

```
patterns/otto-gmf/tools/terminal-sdk/
├── server/             # WebSocket terminal server (Node.js)
│   ├── src/
│   │   ├── index.ts          # Server entry point
│   │   ├── protocol.ts       # Message type definitions
│   │   ├── permissions.ts    # Permission level enforcement
│   │   ├── commandRegistry.ts # Config loading
│   │   ├── localExecutor.ts  # Child process execution
│   │   └── auth.ts           # API key validation
│   └── package.json
├── client/             # Client SDK (synced into consuming apps)
│   ├── protocol.ts           # Message types (mirrors server)
│   ├── types.ts              # Public config types
│   ├── TerminalClient.ts     # WebSocket client class
│   ├── useTerminal.ts        # React hook
│   ├── TerminalView.web.tsx  # xterm.js web component
│   ├── TerminalToolbar.tsx   # Toolbar (env picker, run/stop)
│   └── index.ts              # Barrel export
├── configs/            # Per-app command allowlists
│   └── example-app.json
└── scripts/
    └── sync-to-app.sh  # Distribution script
```

## Adding a New App Context

1. Create `patterns/otto-gmf/tools/terminal-sdk/configs/<app-name>.json` (copy `example-app.json`)
2. Define your steps/commands
3. Run `bash patterns/otto-gmf/tools/terminal-sdk/scripts/sync-to-app.sh <app-path>`
4. Import and use `useTerminal` + `TerminalView` in your app

## Permission Levels

| Level | Name | Description |
|-------|------|-------------|
| 1 | `stepId` | Client sends step IDs, server maps to predefined commands |
| 2 | `allowlisted` | Client sends commands matching glob patterns |
| 3 | `sandboxed` | Interactive PTY constrained to specific directories |
| 4 | `unrestricted` | Full shell access (local dev only, refused in production) |
