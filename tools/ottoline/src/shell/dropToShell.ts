/**
 * Drop to a real interactive $SHELL.
 *
 * The TUI suspends (Ink stops reading input / raw mode is released), the shell
 * takes over the TTY with inherited stdio, and when it exits we restore raw
 * mode so the TUI can resume. This gives full interactivity without emulating a
 * PTY inside the Ink render tree.
 */
import { spawn } from 'node:child_process';

export interface DropToShellHooks {
  /** Release the terminal (e.g. Ink's setRawMode(false)). */
  suspend: () => void;
  /** Re-acquire the terminal (e.g. Ink's setRawMode(true)). */
  resume: () => void;
}

export function dropToShell(cwd: string, hooks: DropToShellHooks): Promise<number> {
  return new Promise((resolve) => {
    const shell = process.env.SHELL || '/bin/zsh';
    try {
      hooks.suspend();
    } catch {
      /* noop */
    }

    // Give the terminal a clean line before the shell starts.
    try {
      process.stdout.write('\n[ottoline] dropped to shell — type `exit` to return.\n');
    } catch {
      /* noop */
    }

    const child = spawn(shell, ['-l'], { stdio: 'inherit', cwd });
    const finish = (code: number): void => {
      try {
        hooks.resume();
      } catch {
        /* noop */
      }
      resolve(code);
    };
    child.on('error', () => finish(1));
    child.on('close', (code) => finish(code ?? 0));
  });
}
