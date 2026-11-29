/**
 * One-off shell command runner for the `!cmd` mode. Captures combined
 * stdout/stderr and the exit code; output lands in the transcript.
 */
import { spawn } from 'node:child_process';

export interface ShellRunResult {
  command: string;
  code: number;
  output: string;
}

export function runCommand(command: string, cwd: string, signal?: AbortSignal): Promise<ShellRunResult> {
  return new Promise((resolve) => {
    const shell = process.env.SHELL || '/bin/zsh';
    const child = spawn(shell, ['-lc', command], { cwd });
    let output = '';
    const onData = (d: Buffer): void => {
      output += d.toString('utf8');
      if (output.length > 200_000) output = output.slice(-200_000);
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);

    const onAbort = (): void => {
      try {
        child.kill('SIGTERM');
      } catch {
        /* noop */
      }
    };
    if (signal) signal.addEventListener('abort', onAbort, { once: true });

    child.on('error', (e) => resolve({ command, code: 1, output: output + String(e) }));
    child.on('close', (code) => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve({ command, code: code ?? 0, output });
    });
  });
}
