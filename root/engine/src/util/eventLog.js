/**
 * eventLog.js — append-only structured event log for otto.
 *
 * Writes newline-delimited JSON events to <repoRoot>/.otto/events.log so the
 * localhost dashboard (otto dashboard) can tail engine activity, errors, and
 * (later) data transactions. Best-effort and non-throwing: logging must never
 * break the engine.
 */
import fs from 'node:fs';
import path from 'node:path';

export const EVENTS_DIRNAME = '.otto';
export const EVENTS_FILENAME = 'events.log';

export function eventsLogPath(repoRoot) {
  return path.join(repoRoot, EVENTS_DIRNAME, EVENTS_FILENAME);
}

/**
 * Append one structured event. Returns the written record (or null on failure).
 * @param {string} repoRoot
 * @param {{ type:string, level?:string, message?:string, [k:string]:any }} event
 */
export function appendEvent(repoRoot, event) {
  try {
    if (!repoRoot) return null;
    const dir = path.join(repoRoot, EVENTS_DIRNAME);
    fs.mkdirSync(dir, { recursive: true });
    const record = {
      ts: new Date().toISOString(),
      level: event.level || 'info',
      type: event.type || 'event',
      ...event,
    };
    fs.appendFileSync(path.join(dir, EVENTS_FILENAME), JSON.stringify(record) + '\n');
    return record;
  } catch {
    return null; // never throw from logging
  }
}

/**
 * Read the last `limit` events (parsed). Malformed lines are skipped.
 * @param {string} repoRoot
 * @param {number} [limit=200]
 * @returns {Array<object>}
 */
export function readEvents(repoRoot, limit = 200) {
  try {
    const p = eventsLogPath(repoRoot);
    if (!fs.existsSync(p)) return [];
    const lines = fs.readFileSync(p, 'utf8').split('\n').filter(Boolean);
    const tail = lines.slice(-limit);
    const out = [];
    for (const line of tail) {
      try {
        out.push(JSON.parse(line));
      } catch {
        /* skip malformed */
      }
    }
    return out;
  } catch {
    return [];
  }
}

/**
 * Create a bound logger for a given repoRoot so callers can `log.event({...})`.
 */
export function createEventLogger(repoRoot) {
  return {
    repoRoot,
    event: (e) => appendEvent(repoRoot, e),
    error: (message, extra = {}) => appendEvent(repoRoot, { type: 'error', level: 'error', message, ...extra }),
    tool: (name, extra = {}) => appendEvent(repoRoot, { type: 'tool_call', level: 'info', message: name, tool: name, ...extra }),
  };
}
