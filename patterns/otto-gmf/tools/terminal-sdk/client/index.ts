export { TerminalClient } from './TerminalClient';
export { useTerminal } from './useTerminal';
export type { UseTerminalReturn } from './useTerminal';
export { TerminalView } from './TerminalView.web';
export { TerminalToolbar } from './TerminalToolbar';

export type {
  TerminalConfig,
  TerminalStatus,
  TerminalCapabilities,
  TerminalOutputLine,
  TerminalEnv,
} from './types';

export type {
  PermissionLevel,
  ClientMessage,
  ServerMessage,
  RunMessage,
  ExecMessage,
  OutputMessage,
  StartedMessage,
  ExitMessage,
  RejectedMessage,
  ErrorMessage,
  CapabilitiesResponse,
} from './protocol';
