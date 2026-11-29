import { spawn, type ChildProcess } from 'node:child_process';
import type { WebSocket } from 'ws';
import type { OutputMessage, StartedMessage, ExitMessage, ErrorMessage } from './protocol.js';

const activeProcesses = new Map<WebSocket, ChildProcess>();

function send(ws: WebSocket, msg: OutputMessage | StartedMessage | ExitMessage | ErrorMessage): void {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

export function executeCommand(
  ws: WebSocket,
  command: string,
  cwd: string,
  stepId?: string,
): void {
  if (activeProcesses.has(ws)) {
    send(ws, { type: 'error', message: 'A command is already running. Send "kill" first.' });
    return;
  }

  const shell = process.env.SHELL || '/bin/bash';
  const child = spawn(shell, ['-c', command], {
    cwd,
    env: { ...process.env, FORCE_COLOR: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  if (!child.pid) {
    send(ws, { type: 'error', message: `Failed to spawn process for command: ${command}` });
    return;
  }

  activeProcesses.set(ws, child);
  send(ws, { type: 'started', stepId, command, pid: child.pid });

  child.stdout?.on('data', (data: Buffer) => {
    send(ws, { type: 'output', data: data.toString(), stream: 'stdout' });
  });

  child.stderr?.on('data', (data: Buffer) => {
    send(ws, { type: 'output', data: data.toString(), stream: 'stderr' });
  });

  child.on('close', (code, signal) => {
    activeProcesses.delete(ws);
    send(ws, { type: 'exit', code: code ?? 1, signal: signal ?? undefined });
  });

  child.on('error', (err) => {
    activeProcesses.delete(ws);
    send(ws, { type: 'error', message: `Process error: ${err.message}` });
  });
}

export function killProcess(ws: WebSocket): boolean {
  const child = activeProcesses.get(ws);
  if (!child) return false;

  child.kill('SIGTERM');
  setTimeout(() => {
    if (!child.killed) {
      child.kill('SIGKILL');
    }
  }, 5000);

  return true;
}

export function cleanupAll(): void {
  for (const [ws, child] of activeProcesses) {
    child.kill('SIGKILL');
    activeProcesses.delete(ws);
  }
}
