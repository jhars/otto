/**
 * GUI control side-channel.
 *
 * When ottoline runs inside the Electron desktop shell, the window owns real
 * keyboard events (so it can bind ⌘/⌘⇧ chords that a terminal would swallow).
 * Those chords are delivered here over a Unix domain socket — NOT by injecting
 * fake bytes into the TTY — so normal typing/output on stdin stays clean and
 * there is no risk of Ink mis-parsing synthetic key bytes.
 *
 * Protocol: newline-delimited JSON, one message per line:
 *   { "type": "vkey", "action": "uppercase" }
 *
 * The same socket carries requests back to the desktop shell:
 *   { "type": "switch-project", "dir": "/abs/path" }
 *
 * The server is dormant unless `OTTOLINE_CTRL_SOCK` is set (plain terminal use
 * is completely unaffected). Received actions are re-emitted on `controlBus`,
 * which the editor/app subscribe to.
 */
import net from 'node:net';
import fs from 'node:fs';
import { EventEmitter } from 'node:events';

/** Known GUI actions. Kept open (string) so new shortcuts are one-liners. */
export type ControlAction =
  | 'uppercase'
  | 'lowercase'
  | 'save'
  | 'cut-line'
  | 'paste'
  | 'copy-last'
  | 'clear'
  | 'select-to-line-start'
  | 'select-to-line-end'
  | (string & {});

export interface ControlMessage {
  type: 'vkey';
  action: ControlAction;
}

/**
 * Shared bus. Emits:
 *   - `vkey`           with (action: string)
 *   - `vkey:<action>`  with (msg: ControlMessage)
 */
export const controlBus = new EventEmitter();
controlBus.setMaxListeners(0); // editor + app subscribe/unsubscribe freely

export interface ShellRequest {
  type: 'switch-project';
  dir: string;
}

let server: net.Server | null = null;
const clients = new Set<net.Socket>();

/** True when the desktop shell is attached and can receive requests. */
export function shellAttached(): boolean {
  return clients.size > 0;
}

/** Send a request to the desktop shell. Returns false when no shell is attached. */
export function sendToShell(msg: ShellRequest): boolean {
  if (!clients.size) return false;
  const line = JSON.stringify(msg) + '\n';
  for (const c of clients) {
    try {
      c.write(line);
    } catch {
      /* socket closing */
    }
  }
  return true;
}

/** Remove a stale socket file if present. */
function unlinkQuietly(p: string): void {
  try {
    if (fs.existsSync(p)) fs.unlinkSync(p);
  } catch {
    /* ignore */
  }
}

/**
 * Start the control server on `sockPath` (defaults to `OTTOLINE_CTRL_SOCK`).
 * Returns null (and does nothing) when no socket path is configured.
 */
export function startControlServer(sockPath?: string): net.Server | null {
  const p = sockPath ?? process.env.OTTOLINE_CTRL_SOCK;
  if (!p) return null;
  if (server) return server;

  unlinkQuietly(p);
  server = net.createServer((socket) => {
    clients.add(socket);
    socket.on('close', () => clients.delete(socket));
    socket.setEncoding('utf8');
    let buf = '';
    socket.on('data', (chunk: string) => {
      buf += chunk;
      let nl: number;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line) continue;
        try {
          const msg = JSON.parse(line) as ControlMessage;
          if (msg && msg.type === 'vkey' && typeof msg.action === 'string') {
            controlBus.emit('vkey', msg.action);
            controlBus.emit(`vkey:${msg.action}`, msg);
          }
        } catch {
          /* ignore malformed frames */
        }
      }
    });
    socket.on('error', () => {
      /* client went away */
    });
  });
  server.on('error', () => {
    /* never crash the TUI because of the control channel */
    server = null;
  });
  try {
    server.listen(p);
  } catch {
    server = null;
  }
  return server;
}

/** Stop the control server and remove its socket file. */
export function stopControlServer(): void {
  if (server) {
    try {
      server.close();
    } catch {
      /* ignore */
    }
    server = null;
  }
  const p = process.env.OTTOLINE_CTRL_SOCK;
  if (p) unlinkQuietly(p);
}
