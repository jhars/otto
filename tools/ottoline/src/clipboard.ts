/**
 * Clipboard + bracketed-paste helpers (macOS).
 *
 * Copy/paste goes through the system clipboard via `pbcopy` / `pbpaste`.
 * Bracketed-paste mode lets the prompt/editor receive a multi-line paste as a
 * single block (and suppress auto-pairing inside it) instead of interpreting
 * each pasted newline as a submit.
 */
import { spawn } from 'node:child_process';

/** Copy text to the macOS system clipboard. Resolves even if pbcopy is absent. */
export function copyToClipboard(text: string): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const child = spawn('pbcopy');
      child.on('error', () => resolve(false));
      child.on('close', (code) => resolve(code === 0));
      child.stdin.end(text);
    } catch {
      resolve(false);
    }
  });
}

/** Read text from the macOS system clipboard (empty string on failure). */
export function readClipboard(): Promise<string> {
  return new Promise((resolve) => {
    try {
      const child = spawn('pbpaste');
      let out = '';
      child.on('error', () => resolve(''));
      child.stdout.on('data', (d) => {
        out += d.toString('utf8');
      });
      child.on('close', () => resolve(out));
    } catch {
      resolve('');
    }
  });
}

/** Bracketed-paste control sequences. */
export const BRACKETED_PASTE_ON = '\u001b[?2004h';
export const BRACKETED_PASTE_OFF = '\u001b[?2004l';
export const PASTE_START = '\u001b[200~';
export const PASTE_END = '\u001b[201~';

export function enableBracketedPaste(stream: NodeJS.WriteStream = process.stdout): void {
  try {
    stream.write(BRACKETED_PASTE_ON);
  } catch {
    /* noop */
  }
}

export function disableBracketedPaste(stream: NodeJS.WriteStream = process.stdout): void {
  try {
    stream.write(BRACKETED_PASTE_OFF);
  } catch {
    /* noop */
  }
}

/**
 * Classify a raw stdin chunk coming from Ink's `useInput`.
 *
 * Terminal paste in bracketed-paste mode is wrapped in PASTE_START / PASTE_END.
 * Even without the markers, any multi-character chunk that is not a known
 * escape sequence is treated as a paste so auto-pairing is skipped for it.
 */
export function classifyInputChunk(raw: string): { isPaste: boolean; text: string } {
  if (raw.startsWith(PASTE_START)) {
    const text = raw.slice(PASTE_START.length).replace(PASTE_END, '');
    return { isPaste: true, text };
  }
  // Multi-char, non-escape input is almost always a paste.
  const isEscape = raw.startsWith('\u001b');
  if (!isEscape && raw.length > 1) {
    return { isPaste: true, text: raw };
  }
  return { isPaste: false, text: raw };
}
