/**
 * Attachment ingest contracts (inbound v1).
 *
 * An "attachment" is an external input source (Microsoft Teams, Atlassian
 * Bitbucket, ...) wired directly into the OttoLine "tube" — the connected Otto
 * project. It mirrors how Cursor Cloud Agents accept `@cursor` from Slack /
 * GitHub, but the event is delivered straight into a local OttoLine turn via
 * `AgentRouter.send` instead of a cloud dispatcher.
 *
 * The pipeline is: raw provider event -> `AttachmentEvent` (on the wire) ->
 * adapter `normalize()` -> `AttachmentTurn` -> an agent turn against the
 * project. These types are intentionally provider-neutral and JSON-serializable
 * so any receiver (socket, future HTTP webhook) can emit them unchanged.
 */

/** Known attachment sources. Kept open (string) so adding one is a one-liner. */
export type AttachmentSource = 'mock' | 'teams' | 'bitbucket' | (string & {});

/**
 * Raw inbound event as it arrives on the ingest channel. `raw` carries the
 * provider's original payload so an adapter can extract whatever it needs; the
 * top-level fields are a best-effort common shape a producer may pre-fill.
 */
export interface AttachmentEvent {
  /** Which adapter should handle this event. */
  source: AttachmentSource;
  /** Stable event id, used to dedupe redelivered events. Optional. */
  id?: string;
  /** Provider event kind (e.g. "message", "pullrequest:comment_created"). */
  kind?: string;
  /** Who triggered it (display name / handle), for transcript attribution. */
  actor?: string;
  /** Human text of the message/comment, when the producer already has it. */
  text?: string;
  /** Project-relative file paths referenced by the event, if any. */
  refs?: string[];
  /** The provider's original payload, for adapters that parse it themselves. */
  raw?: unknown;
}

/** Metadata preserved from the originating event through the turn. */
export interface AttachmentTurnMeta {
  source: AttachmentSource;
  /** Who triggered it, for transcript attribution. */
  actor?: string;
  /** Provider thread/conversation id (useful later for report-back). */
  threadId?: string;
  /** Original event id, when present. */
  eventId?: string;
}

/**
 * A normalized, ready-to-run turn. `prompt` is the agent instruction; the
 * manager merges `contextPaths` into the turn's `ControlState.contextPaths`.
 */
export interface AttachmentTurn {
  prompt: string;
  contextPaths: string[];
  meta: AttachmentTurnMeta;
}

/**
 * One per provider — the unit analogous to a Slack OAuth app / GitHub App in
 * the Cursor model. `normalize` returns `null` to drop an event that is not
 * actionable (e.g. a message that does not mention OttoLine).
 */
export interface AttachmentAdapter {
  /** Matches `AttachmentEvent.source`. */
  readonly id: AttachmentSource;
  /** Human label for logs / transcript. */
  readonly label: string;
  normalize(event: AttachmentEvent): AttachmentTurn | null;
}
