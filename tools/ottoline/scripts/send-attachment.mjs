#!/usr/bin/env node
/**
 * send-attachment — dev CLI for the attachment ingest socket.
 *
 * Writes one `AttachmentEvent` as an NDJSON line to the OttoLine ingest socket,
 * so you can exercise the full inbound path (socket -> manager -> adapter ->
 * agent turn) without wiring a real provider.
 *
 * Prereq: start OttoLine with the ingest socket enabled, e.g.
 *   OTTOLINE_INGEST_SOCK=/tmp/ottoline-ingest.sock npm run dev
 *
 * Usage:
 *   node scripts/send-attachment.mjs --text "add a Todo model to the server"
 *   node scripts/send-attachment.mjs --source mock --text "..." --refs a.ts,b.ts
 *   node scripts/send-attachment.mjs --sock /tmp/x.sock --source teams --text "@otto fix login"
 *   node scripts/send-attachment.mjs --raw-file ./sample-teams.json --source teams
 *
 * Flags:
 *   --sock <path>    socket path (default: $OTTOLINE_INGEST_SOCK)
 *   --source <id>    attachment source (default: mock)
 *   --id <id>        event id (for dedupe tests)
 *   --kind <kind>    provider event kind
 *   --actor <name>   who triggered it
 *   --text <text>    message / comment text
 *   --refs a,b,c     comma-separated project-relative file paths
 *   --raw-file <p>   JSON file to attach as the event's `raw` payload
 */
import net from 'node:net';
import fs from 'node:fs';
import process from 'node:process';

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) {
        out[key] = true;
      } else {
        out[key] = next;
        i++;
      }
    }
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const sock = args.sock || process.env.OTTOLINE_INGEST_SOCK;

if (!sock) {
  console.error('send-attachment: no socket path (pass --sock or set OTTOLINE_INGEST_SOCK)');
  process.exit(1);
}

const event = { source: args.source || 'mock' };
if (args.id) event.id = String(args.id);
if (args.kind) event.kind = String(args.kind);
if (args.actor) event.actor = String(args.actor);
if (args.text) event.text = String(args.text);
if (args.refs) event.refs = String(args.refs).split(',').map((s) => s.trim()).filter(Boolean);
if (args['raw-file']) {
  try {
    event.raw = JSON.parse(fs.readFileSync(args['raw-file'], 'utf8'));
  } catch (e) {
    console.error(`send-attachment: could not read --raw-file: ${e.message}`);
    process.exit(1);
  }
}

const line = JSON.stringify(event) + '\n';
const client = net.createConnection(sock, () => {
  client.write(line, () => client.end());
});
client.on('error', (e) => {
  console.error(`send-attachment: ${e.message}`);
  console.error('(is OttoLine running with OTTOLINE_INGEST_SOCK set to this path?)');
  process.exit(1);
});
client.on('close', () => {
  console.log(`sent ${event.source} event -> ${sock}`);
  process.exit(0);
});
