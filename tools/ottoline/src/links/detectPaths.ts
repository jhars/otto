/**
 * Detect Otto-project file/folder references in agent/tool output so they can
 * be rendered as keyboard-selectable "open in Cursor" links.
 *
 * Only tokens that resolve to a real path inside the project root become links.
 */
import fs from 'node:fs';
import path from 'node:path';

export interface FileRef {
  /** The raw matched token (e.g. "src/app.tsx:42"). */
  raw: string;
  /** Absolute path on disk. */
  absPath: string;
  /** Project-relative path for display. */
  relPath: string;
  line?: number;
  col?: number;
  isDir: boolean;
}

// path-like token, optionally suffixed with :line or :line:col
const TOKEN = /(?:\.\/)?[\w./@-]+(?:\.[A-Za-z0-9]+)?(?::\d+(?::\d+)?)?/g;

/** Find unique file references in `text` that exist within `projectRoot`. */
export function detectFileRefs(text: string, projectRoot: string): FileRef[] {
  const seen = new Set<string>();
  const out: FileRef[] = [];
  const matches = text.match(TOKEN) ?? [];
  for (const token of matches) {
    const parsed = parseToken(token);
    if (!parsed) continue;
    const abs = path.resolve(projectRoot, parsed.p);
    const root = path.resolve(projectRoot);
    if (abs !== root && !abs.startsWith(root + path.sep)) continue;
    let stat: fs.Stats;
    try {
      stat = fs.statSync(abs);
    } catch {
      continue;
    }
    const rel = path.relative(root, abs) || '.';
    // Require at least one path separator or a file extension to avoid matching
    // bare words that happen to equal a filename.
    if (!rel.includes(path.sep) && !path.extname(rel)) continue;
    const key = `${abs}:${parsed.line ?? ''}:${parsed.col ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      raw: token,
      absPath: abs,
      relPath: rel,
      line: parsed.line,
      col: parsed.col,
      isDir: stat.isDirectory(),
    });
  }
  return out;
}

function parseToken(token: string): { p: string; line?: number; col?: number } | null {
  const m = token.match(/^(.*?)(?::(\d+))?(?::(\d+))?$/);
  if (!m) return null;
  const p = m[1];
  if (!p || p === '.' || p === '..') return null;
  return {
    p,
    line: m[2] ? Number(m[2]) : undefined,
    col: m[3] ? Number(m[3]) : undefined,
  };
}
