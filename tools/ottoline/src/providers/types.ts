/**
 * Shared agent-provider contract.
 *
 * Both the Cursor provider (@cursor/sdk) and the Claude provider (Anthropic +
 * tool-use loop) implement this, so the TUI renders them identically behind one
 * control surface. A turn is sent via `send(...)`, which yields a normalized
 * stream of `StreamEvent`s.
 */

export type ProviderId = 'cursor' | 'claude';

export type Effort = 'low' | 'medium' | 'high';

/** Normalized, provider-neutral performance/context controls. */
export interface ControlState {
  /** Reasoning effort (Cursor) / extended-thinking budget (Claude). */
  effort: Effort;
  /** Larger-context mode (Cursor "max mode"). */
  maxMode: boolean;
  /** Stream partial text as it arrives. */
  streaming: boolean;
  /** Allow the Claude dev agent to run shell commands. */
  allowShell: boolean;
  /** Extra files/dirs attached to the turn as context. */
  contextPaths: string[];
}

/** One entry in the unified model picker. */
export interface ModelInfo {
  providerId: ProviderId;
  /** Provider-native model id (e.g. "composer-2.5", "claude-sonnet-..."). */
  id: string;
  /** Display label, e.g. "Cursor: composer-2.5". */
  label: string;
  description?: string;
  /** Provider-specific parameter metadata (Cursor ModelListItem.parameters). */
  parameters?: unknown;
}

export interface AgentContext {
  projectRoot: string;
  controls: ControlState;
  signal?: AbortSignal;
}

export type StreamEvent =
  | { type: 'text'; text: string }
  | { type: 'thinking'; text: string }
  | { type: 'tool-start'; id: string; name: string; input?: unknown }
  | { type: 'tool-end'; id: string; name: string; ok: boolean; summary?: string }
  | { type: 'notice'; text: string }
  | { type: 'error'; message: string }
  | { type: 'done'; status: 'finished' | 'error' | 'cancelled' };

export interface AgentProvider {
  readonly id: ProviderId;
  readonly label: string;
  /** Whether the provider is usable (API key present, etc.). */
  readonly available: boolean;
  /** Reason the provider is unavailable, when `available` is false. */
  readonly unavailableReason?: string;
  listModels(): Promise<ModelInfo[]>;
  /** Select the active model id for subsequent sends. */
  setModel(id: string): void;
  /** Send a turn and stream normalized events. Keeps conversation state. */
  send(prompt: string, ctx: AgentContext): AsyncGenerator<StreamEvent>;
  dispose(): Promise<void>;
}
