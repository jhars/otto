/**
 * AttachmentManager — the ingest spine's dispatcher.
 *
 * It is the single subscriber to `ingestBus`. For each inbound
 * `AttachmentEvent` it: resolves the matching adapter by `source`, calls the
 * adapter's `normalize()` (dropping non-actionable events), dedupes by event
 * id, and runs the resulting `AttachmentTurn` through the agent — serialized so
 * only one attachment turn runs at a time.
 *
 * Execution has two paths:
 *   - TUI path: the App calls `attach(handler)` with a renderer-aware runner, so
 *     attachment turns appear in the transcript (tagged with their source).
 *   - Headless path: when no handler is attached (e.g. the console is running
 *     without the TUI mounted), the turn is driven directly via
 *     `AgentRouter.send` so it can still update the connected project.
 *
 * Inbound-only in v1: there is no report-back to the originating provider.
 */
import type { AgentRouter } from '../providers/router.js';
import type { ControlState } from '../providers/types.js';
import { ingestBus } from './ingestSocket.js';
import type { AttachmentAdapter, AttachmentEvent, AttachmentTurn } from './types.js';

/** A renderer-aware turn runner supplied by the App. */
export type AttachmentTurnHandler = (turn: AttachmentTurn) => Promise<void>;

export interface AttachmentManagerOptions {
  adapters: AttachmentAdapter[];
  router: AgentRouter;
  projectRoot: string;
  /** Controls used for the headless path (TUI path uses the live App controls). */
  controls: ControlState;
  /** Optional diagnostic logger; defaults to a no-op so the TUI stays clean. */
  logger?: (msg: string) => void;
}

export class AttachmentManager {
  private readonly adapters = new Map<string, AttachmentAdapter>();
  private readonly router: AgentRouter;
  private readonly projectRoot: string;
  private readonly controls: ControlState;
  private readonly log: (msg: string) => void;

  /** Events already handled, keyed by their id, to drop redeliveries. */
  private readonly seen = new Set<string>();
  /** Serial queue of normalized turns awaiting execution. */
  private readonly queue: AttachmentTurn[] = [];
  private draining = false;

  private handler: AttachmentTurnHandler | null = null;
  private readonly onEvent = (event: AttachmentEvent): void => this.ingest(event);

  constructor(opts: AttachmentManagerOptions) {
    this.router = opts.router;
    this.projectRoot = opts.projectRoot;
    this.controls = opts.controls;
    this.log = opts.logger ?? (() => {});
    for (const a of opts.adapters) this.adapters.set(a.id, a);
  }

  /** Begin listening for inbound events. Idempotent. */
  start(): void {
    ingestBus.off('event', this.onEvent);
    ingestBus.on('event', this.onEvent);
  }

  /** Stop listening and drop any attached handler. */
  stop(): void {
    ingestBus.off('event', this.onEvent);
    this.handler = null;
  }

  /** Register the TUI-aware turn runner (takes precedence over headless). */
  attach(handler: AttachmentTurnHandler): void {
    this.handler = handler;
  }

  /** Remove the TUI-aware runner (future turns fall back to headless). */
  detach(): void {
    this.handler = null;
  }

  /** Normalize + enqueue a single inbound event. */
  private ingest(event: AttachmentEvent): void {
    const adapter = this.adapters.get(event.source);
    if (!adapter) {
      this.log(`attachments: no adapter for source "${event.source}"`);
      return;
    }
    if (event.id) {
      if (this.seen.has(event.id)) return;
      this.seen.add(event.id);
    }
    let turn: AttachmentTurn | null;
    try {
      turn = adapter.normalize(event);
    } catch (e) {
      this.log(`attachments: ${adapter.id} normalize failed: ${(e as Error).message}`);
      return;
    }
    if (!turn) return; // not actionable (e.g. no mention)
    this.queue.push(turn);
    void this.drain();
  }

  /** Run queued turns one at a time. */
  private async drain(): Promise<void> {
    if (this.draining) return;
    this.draining = true;
    try {
      for (;;) {
        const turn = this.queue.shift();
        if (!turn) break;
        try {
          if (this.handler) await this.handler(turn);
          else await this.runHeadless(turn);
        } catch (e) {
          this.log(`attachments: turn failed: ${(e as Error).message}`);
        }
      }
    } finally {
      this.draining = false;
    }
  }

  /** Drive a turn directly through the router when no TUI handler is attached. */
  private async runHeadless(turn: AttachmentTurn): Promise<void> {
    const controls: ControlState = {
      ...this.controls,
      contextPaths: [...this.controls.contextPaths, ...turn.contextPaths],
    };
    const gen = this.router.send(turn.prompt, { projectRoot: this.projectRoot, controls });
    for await (const ev of gen) {
      if (ev.type === 'error') this.log(`attachments[${turn.meta.source}]: ${ev.message}`);
      if (ev.type === 'done') this.log(`attachments[${turn.meta.source}]: ${ev.status}`);
    }
  }
}
