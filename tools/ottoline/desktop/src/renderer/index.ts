/**
 * Renderer: an xterm.js terminal wired to the PTY in the main process.
 *
 * Normal keys/typing flow straight to the PTY. ⌘ shortcuts are owned by the
 * app Menu / chord leader in main; the edit actions that need the on-screen
 * xterm selection (copy/cut) arrive here via `onMenu`. Paste is handled inside
 * the TUI itself, so it is not wired here.
 */
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import type { OttolineApi } from '../preload/index.js';

declare global {
  interface Window {
    ottoline: OttolineApi;
  }
}

const term = new Terminal({
  fontFamily: 'Menlo, Monaco, "Courier New", monospace',
  fontSize: 13,
  cursorBlink: true,
  allowProposedApi: true,
  macOptionIsMeta: true,
  theme: { background: '#1e1e1e' },
});
const fit = new FitAddon();
term.loadAddon(fit);

const el = document.getElementById('terminal')!;
term.open(el);

function sync(): void {
  try {
    fit.fit();
    window.ottoline.pty.resize(term.cols, term.rows);
  } catch {
    /* fit can throw before layout settles */
  }
}

// PTY <-> terminal.
window.ottoline.pty.onData((data) => term.write(data));
term.onData((data) => window.ottoline.pty.write(data));

// Copy/Cut depend on the on-screen xterm selection, so they are handled here
// against the system clipboard. (Paste is owned by the TUI via the control
// socket — see src/main/index.ts — so it never needs to round-trip the PTY.)
window.ottoline.onMenu(async (action) => {
  if (action === 'copy' || action === 'cut') {
    const sel = term.getSelection();
    if (sel) {
      await window.ottoline.clipboard.write(sel);
      if (action === 'cut') term.clearSelection();
    }
  }
});

// Keep the PTY sized to the window.
new ResizeObserver(sync).observe(el);
window.addEventListener('resize', sync);

sync();
term.focus();
