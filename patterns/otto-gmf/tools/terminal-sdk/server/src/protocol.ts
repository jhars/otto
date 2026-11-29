// ─── Permission Levels ──────────────────────────────────────────────────

export type PermissionLevel = 'stepId' | 'allowlisted' | 'sandboxed' | 'unrestricted';

// ─── Client → Server Messages ──────────────────────────────────────────

export interface RunMessage {
  type: 'run';
  stepId: string;
  env: 'local' | 'staging' | 'prod';
  params?: Record<string, string>;
}

export interface ExecMessage {
  type: 'exec';
  command: string;
  cwd?: string;
}

export interface InputMessage {
  type: 'input';
  data: string;
}

export interface KillMessage {
  type: 'kill';
}

export interface ResizeMessage {
  type: 'resize';
  cols: number;
  rows: number;
}

export interface CapabilitiesRequest {
  type: 'capabilities';
}

export type ClientMessage =
  | RunMessage
  | ExecMessage
  | InputMessage
  | KillMessage
  | ResizeMessage
  | CapabilitiesRequest;

// ─── Server → Client Messages ──────────────────────────────────────────

export interface OutputMessage {
  type: 'output';
  data: string;
  stream: 'stdout' | 'stderr';
}

export interface StartedMessage {
  type: 'started';
  stepId?: string;
  command?: string;
  pid: number;
}

export interface ExitMessage {
  type: 'exit';
  code: number;
  signal?: string;
}

export interface RejectedMessage {
  type: 'rejected';
  reason: string;
  command?: string;
}

export interface ErrorMessage {
  type: 'error';
  message: string;
}

export interface CapabilitiesResponse {
  type: 'capabilities';
  permissionLevel: PermissionLevel;
  availableSteps?: string[];
  allowedPatterns?: string[];
  sandboxRoots?: string[];
  environments: string[];
}

export type ServerMessage =
  | OutputMessage
  | StartedMessage
  | ExitMessage
  | RejectedMessage
  | ErrorMessage
  | CapabilitiesResponse;

// ─── Context Config (loaded from JSON) ─────────────────────────────────

export interface StepConfig {
  command: string;
  cwd: string;
  description: string;
  environments: string[];
  stagingCommand?: string;
  params: string[];
  showCommand?: boolean;
}

export interface ContextConfig {
  context: string;
  permissionLevel: PermissionLevel;
  environments: string[];
  steps?: Record<string, StepConfig>;
  allowedPatterns?: string[];
  blockedPatterns?: string[];
  allowedCwds?: string[];
  sandboxRoots?: string[];
  blockedCommands?: string[];
  blockedPaths?: string[];
  maxSessionDuration?: number;
  idleTimeout?: number;
  shell?: string;
  initialCwd?: string;
  environmentVariables?: Record<string, string>;
}
