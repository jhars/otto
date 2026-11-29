/**
 * Attachment ingest side-channel.
 *
 * A dormant-by-default Unix domain socket that external attachment receivers
 * (Teams / Bitbucket webhook bridges, or the dev `send-attachment` CLI) write
 * newline-delimited JSON `AttachmentEvent`s to. Each parsed event is re-emitted
 * on `ingestBus`, which the `AttachmentManager` subscribes to.
 *
 * This is deliberately modeled on `src/gui/control.ts` (the desktop ⌘-chord
 * control socket): it is completely inert unless `OTTOLINE_INGEST_SOCK` is set,
 * so normal terminal/desktop use is unaffected, and it never crashes the TUI.
 *
 * Protocol: one JSON object per line, each an `AttachmentEvent`:
 *   { "source": "mock", "text": "add a Todo model", "refs": ["server/db.ts"] }
 */
import net from 'node:net';
import fs from 'node:fs';
import { EventEmitter } from 'node:events';
import type { AttachmentEvent } from './types.js';

/**
 * Shared bus. Emits:
 *   - `event`           with (event: AttachmentEvent)
 *   - `event:<source>`  with (event: AttachmentEvent)
 */
export const ingestBus = new EventEmitter();
ingestBus.setMaxListeners(0);

let server: net.Server | null = null;
let activePath: string | null = null;

/** Remove a stale socket file if present. */
function unlinkQuietly(p: string): void {
  try {
    if (fs.existsSync(p)) fs.unlinkSync(p);
  } catch {
    /* ignore */
  }
}

function isAttachmentEvent(v: unknown): v is AttachmentEvent {
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof (v as { source?: unknown }).source === 'string'
  );
}

/**
 * Start the ingest server on `sockPath` (defaults to `OTTOLINE_INGEST_SOCK`).
 * Returns null (and does nothing) when no socket path is configured.
 */
export function startIngestServer(sockPath?: string): net.Server | null {
  const p = sockPath ?? process.env.OTTOLINE_INGEST_SOCK;
  if (!p) return null;
  if (server) return server;

  unlinkQuietly(p);
  server = net.createServer((socket) => {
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
          const parsed = JSON.parse(line) as unknown;
          if (isAttachmentEvent(parsed)) {
            ingestBus.emit('event', parsed);
            ingestBus.emit(`event:${parsed.source}`, parsed);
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
    /* never crash the TUI because of the ingest channel */
    server = null;
  });
  try {
    server.listen(p);
    activePath = p;
  } catch {
    server = null;
  }
  return server;
}

/** Stop the ingest server and remove its socket file. */
export function stopIngestServer(): void {
  if (server) {
    try {
      server.close();
    } catch {
      /* ignore */
    }
    server = null;
  }
  const p = activePath ?? process.env.OTTOLINE_INGEST_SOCK;
  if (p) unlinkQuietly(p);
  activePath = null;
}
