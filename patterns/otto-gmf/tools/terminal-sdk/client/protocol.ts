// Shared protocol types — kept in sync with server/src/protocol.ts

export type PermissionLevel = 'stepId' | 'allowlisted' | 'sandboxed' | 'unrestricted';

// ─── Client → Server ───────────────────────────────────────────────────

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

// ─── Server → Client ───────────────────────────────────────────────────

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
