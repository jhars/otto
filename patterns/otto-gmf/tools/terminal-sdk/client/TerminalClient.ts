import type { ClientMessage, ServerMessage, CapabilitiesResponse } from './protocol';
import type { TerminalConfig, TerminalStatus, TerminalCapabilities } from './types';

type EventMap = {
  status: TerminalStatus;
  output: { data: string; stream: 'stdout' | 'stderr' };
  started: { stepId?: string; command?: string; pid: number };
  exit: { code: number; signal?: string };
  rejected: { reason: string; command?: string };
  error: string;
  capabilities: TerminalCapabilities;
};

type EventHandler<K extends keyof EventMap> = (payload: EventMap[K]) => void;

export class TerminalClient {
  private ws: WebSocket | null = null;
  private config: Required<TerminalConfig>;
  private _status: TerminalStatus = 'disconnected';
  private _capabilities: TerminalCapabilities | null = null;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private listeners = new Map<string, Set<Function>>();

  constructor(config: TerminalConfig) {
    this.config = {
      serverUrl: config.serverUrl,
      context: config.context || '',
      apiKey: config.apiKey || '',
      reconnect: config.reconnect ?? true,
      reconnectInterval: config.reconnectInterval ?? 3000,
      maxReconnectAttempts: config.maxReconnectAttempts ?? 10,
    };
  }

  get status(): TerminalStatus { return this._status; }
  get capabilities(): TerminalCapabilities | null { return this._capabilities; }

  on<K extends keyof EventMap>(event: K, handler: EventHandler<K>): () => void {
    const key = event as string;
    if (!this.listeners.has(key)) this.listeners.set(key, new Set());
    this.listeners.get(key)!.add(handler);
    return () => { this.listeners.get(key)?.delete(handler); };
  }

  private emit<K extends keyof EventMap>(event: K, payload: EventMap[K]): void {
    const handlers = this.listeners.get(event as string);
    if (handlers) {
      for (const handler of handlers) {
        (handler as EventHandler<K>)(payload);
      }
    }
  }

  connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.setStatus('connecting');

    const params = new URLSearchParams();
    if (this.config.context) params.set('context', this.config.context);
    if (this.config.apiKey) params.set('apiKey', this.config.apiKey);

    const separator = this.config.serverUrl.includes('?') ? '&' : '?';
    const url = `${this.config.serverUrl}${separator}${params.toString()}`;

    this.ws = new WebSocket(url);

    this.ws.onopen = () => {
      this.reconnectAttempts = 0;
      this.setStatus('connected');
      this.send({ type: 'capabilities' });
    };

    this.ws.onmessage = (event) => {
      let msg: ServerMessage;
      try {
        msg = JSON.parse(event.data as string);
      } catch {
        return;
      }
      this.handleMessage(msg);
    };

    this.ws.onclose = () => {
      this.ws = null;
      if (this._status !== 'disconnected') {
        this.setStatus('disconnected');
        this.maybeReconnect();
      }
    };

    this.ws.onerror = () => {
      // onclose will fire after onerror
    };
  }

  disconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.reconnectAttempts = this.config.maxReconnectAttempts;
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.setStatus('disconnected');
  }

  send(msg: ClientMessage): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.emit('error', 'Not connected to terminal server');
      return;
    }
    this.ws.send(JSON.stringify(msg));
  }

  run(stepId: string, env: 'local' | 'staging' | 'prod', params?: Record<string, string>): void {
    this.send({ type: 'run', stepId, env, params });
  }

  exec(command: string, cwd?: string): void {
    this.send({ type: 'exec', command, cwd });
  }

  kill(): void {
    this.send({ type: 'kill' });
  }

  resize(cols: number, rows: number): void {
    this.send({ type: 'resize', cols, rows });
  }

  private handleMessage(msg: ServerMessage): void {
    switch (msg.type) {
      case 'output':
        this.emit('output', { data: msg.data, stream: msg.stream });
        break;
      case 'started':
        this.setStatus('running');
        this.emit('started', { stepId: msg.stepId, command: msg.command, pid: msg.pid });
        break;
      case 'exit':
        this.setStatus('connected');
        this.emit('exit', { code: msg.code, signal: msg.signal });
        break;
      case 'rejected':
        this.emit('rejected', { reason: msg.reason, command: msg.command });
        break;
      case 'error':
        this.emit('error', msg.message);
        break;
      case 'capabilities':
        this._capabilities = {
          permissionLevel: msg.permissionLevel,
          environments: msg.environments,
          availableSteps: msg.availableSteps,
          allowedPatterns: msg.allowedPatterns,
          sandboxRoots: msg.sandboxRoots,
        };
        this.emit('capabilities', this._capabilities);
        break;
    }
  }

  private setStatus(status: TerminalStatus): void {
    if (this._status !== status) {
      this._status = status;
      this.emit('status', status);
    }
  }

  private maybeReconnect(): void {
    if (!this.config.reconnect) return;
    if (this.reconnectAttempts >= this.config.maxReconnectAttempts) return;

    this.reconnectAttempts++;
    const delay = this.config.reconnectInterval * Math.min(this.reconnectAttempts, 5);
    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, delay);
  }
}
