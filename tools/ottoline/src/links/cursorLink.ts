/**
 * Open a file/folder in the running Cursor IDE.
 *
 * Preferred: the `cursor` CLI (`cursor --goto <abs>:<line>:<col>`), which jumps
 * the existing Cursor window to the exact location. Fallback: the `cursor://`
 * URL scheme via macOS `open`. Works in every terminal (no clickable-link
 * support required).
 */
import { spawn } from 'node:child_process';
import type { FileRef } from './detectPaths.js';

export interface OpenResult {
  ok: boolean;
  method: 'cursor-cli' | 'open-uri' | 'none';
  detail?: string;
}

export async function openInCursor(ref: FileRef): Promise<OpenResult> {
  const target = ref.line ? `${ref.absPath}:${ref.line}${ref.col ? `:${ref.col}` : ''}` : ref.absPath;

  // 1) cursor CLI
  const viaCli = await trySpawn('cursor', ref.isDir ? [ref.absPath] : ['--goto', target]);
  if (viaCli.ok) return { ok: true, method: 'cursor-cli' };

  // 2) cursor:// URL scheme
  const uri = buildCursorUri(ref);
  const viaOpen = await trySpawn('open', [uri]);
  if (viaOpen.ok) return { ok: true, method: 'open-uri', detail: uri };

  return { ok: false, method: 'none', detail: viaCli.detail || viaOpen.detail };
}

export function buildCursorUri(ref: FileRef): string {
  // cursor://file/<absolute-path>[:line[:col]]
  let uri = `cursor://file${ref.absPath}`;
  if (ref.line) uri += `:${ref.line}${ref.col ? `:${ref.col}` : ''}`;
  return uri;
}

function trySpawn(command: string, args: string[]): Promise<{ ok: boolean; detail?: string }> {
  return new Promise((resolve) => {
    try {
      const child = spawn(command, args, { stdio: 'ignore', detached: false });
      child.on('error', (e) => resolve({ ok: false, detail: (e as NodeJS.ErrnoException).code || String(e) }));
      child.on('close', (code) => resolve({ ok: code === 0, detail: code === 0 ? undefined : `exit ${code}` }));
    } catch (e) {
      resolve({ ok: false, detail: String(e) });
    }
  });
}
