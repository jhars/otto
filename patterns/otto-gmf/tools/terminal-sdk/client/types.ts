import type { PermissionLevel } from './protocol';

export type TerminalStatus = 'disconnected' | 'connecting' | 'connected' | 'running' | 'error';

export type TerminalEnv = 'local' | 'staging' | 'prod';

export interface TerminalConfig {
  serverUrl: string;
  context?: string;
  apiKey?: string;
  reconnect?: boolean;
  reconnectInterval?: number;
  maxReconnectAttempts?: number;
}

export interface TerminalCapabilities {
  permissionLevel: PermissionLevel;
  availableSteps?: string[];
  allowedPatterns?: string[];
  sandboxRoots?: string[];
  environments: string[];
}

export interface TerminalOutputLine {
  text: string;
  stream: 'stdout' | 'stderr' | 'system';
  timestamp: number;
}
