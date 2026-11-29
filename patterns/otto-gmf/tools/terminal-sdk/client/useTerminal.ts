import { useState, useEffect, useRef, useCallback } from 'react';
import { TerminalClient } from './TerminalClient';
import type { TerminalConfig, TerminalStatus, TerminalCapabilities, TerminalOutputLine } from './types';

export interface UseTerminalReturn {
  status: TerminalStatus;
  capabilities: TerminalCapabilities | null;
  output: TerminalOutputLine[];
  run: (stepId: string, env: 'local' | 'staging' | 'prod', params?: Record<string, string>) => void;
  exec: (command: string, cwd?: string) => void;
  kill: () => void;
  clear: () => void;
  connect: () => void;
  disconnect: () => void;
  resize: (cols: number, rows: number) => void;
  lastExitCode: number | null;
}

export function useTerminal(config: TerminalConfig): UseTerminalReturn {
  const [status, setStatus] = useState<TerminalStatus>('disconnected');
  const [capabilities, setCapabilities] = useState<TerminalCapabilities | null>(null);
  const [output, setOutput] = useState<TerminalOutputLine[]>([]);
  const [lastExitCode, setLastExitCode] = useState<number | null>(null);
  const clientRef = useRef<TerminalClient | null>(null);

  useEffect(() => {
    const client = new TerminalClient(config);
    clientRef.current = client;

    const unsubs = [
      client.on('status', setStatus),
      client.on('capabilities', setCapabilities),
      client.on('output', ({ data, stream }) => {
        setOutput(prev => [...prev, { text: data, stream, timestamp: Date.now() }]);
      }),
      client.on('started', ({ stepId, pid }) => {
        setLastExitCode(null);
        setOutput(prev => [
          ...prev,
          { text: `[Process started: pid ${pid}${stepId ? `, step: ${stepId}` : ''}]\n`, stream: 'system', timestamp: Date.now() },
        ]);
      }),
      client.on('exit', ({ code, signal }) => {
        setLastExitCode(code);
        const msg = signal
          ? `[Process exited with signal ${signal}]\n`
          : `[Process exited with code ${code}]\n`;
        setOutput(prev => [...prev, { text: msg, stream: 'system', timestamp: Date.now() }]);
      }),
      client.on('rejected', ({ reason }) => {
        setOutput(prev => [
          ...prev,
          { text: `[Rejected: ${reason}]\n`, stream: 'stderr', timestamp: Date.now() },
        ]);
      }),
      client.on('error', (message) => {
        setOutput(prev => [
          ...prev,
          { text: `[Error: ${message}]\n`, stream: 'stderr', timestamp: Date.now() },
        ]);
      }),
    ];

    client.connect();

    return () => {
      unsubs.forEach(unsub => unsub());
      client.disconnect();
      clientRef.current = null;
    };
  }, [config.serverUrl, config.context, config.apiKey]);

  const run = useCallback((stepId: string, env: 'local' | 'staging' | 'prod', params?: Record<string, string>) => {
    clientRef.current?.run(stepId, env, params);
  }, []);

  const exec = useCallback((command: string, cwd?: string) => {
    clientRef.current?.exec(command, cwd);
  }, []);

  const kill = useCallback(() => {
    clientRef.current?.kill();
  }, []);

  const clear = useCallback(() => {
    setOutput([]);
    setLastExitCode(null);
  }, []);

  const connect = useCallback(() => {
    clientRef.current?.connect();
  }, []);

  const disconnect = useCallback(() => {
    clientRef.current?.disconnect();
  }, []);

  const resize = useCallback((cols: number, rows: number) => {
    clientRef.current?.resize(cols, rows);
  }, []);

  return { status, capabilities, output, run, exec, kill, clear, connect, disconnect, resize, lastExitCode };
}
