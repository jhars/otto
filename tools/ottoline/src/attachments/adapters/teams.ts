/**
 * Microsoft Teams attachment adapter (normalizer — v1).
 *
 * Maps a Teams Bot Framework `message` Activity into an `AttachmentTurn`,
 * acting only when the message @mentions OttoLine. This mirrors Cursor's Slack
 * integration, where an `@cursor` mention starts an agent; here an `@otto`
 * mention in a Teams channel/thread starts an OttoLine turn against the
 * connected project.
 *
 * SCOPE (v1): normalizer only. The network receiver is intentionally not built
 * yet. A later phase adds the inbound side described in `receiverStub` below:
 * an Azure Bot messaging endpoint (Bot Framework) that verifies the JWT from
 * Entra ID, reads thread context via Microsoft Graph, maps the AAD user to an
 * identity, and forwards the Activity to the ingest socket as an
 * `AttachmentEvent { source: 'teams', raw: <activity> }`. Secrets (Bot App ID /
 * client secret, Graph scopes) come from env / user config, never the project.
 */
import type { AttachmentAdapter, AttachmentEvent, AttachmentTurn } from '../types.js';
import { detectMention } from './mention.js';

/** Minimal shape of the Bot Framework Activity fields we read. */
interface TeamsActivity {
  id?: string;
  text?: string;
  from?: { name?: string };
  conversation?: { id?: string };
}

export const teamsAdapter: AttachmentAdapter = {
  id: 'teams',
  label: 'Microsoft Teams',
  normalize(event: AttachmentEvent): AttachmentTurn | null {
    const activity = (event.raw as TeamsActivity | undefined) ?? {};
    const text = event.text ?? activity.text ?? '';
    const { mentioned, rest } = detectMention(text);
    if (!mentioned || !rest) return null;

    return {
      prompt: rest,
      contextPaths: event.refs ?? [],
      meta: {
        source: 'teams',
        actor: event.actor ?? activity.from?.name,
        threadId: activity.conversation?.id,
        eventId: event.id ?? activity.id,
      },
    };
  },
};

/**
 * Placeholder for the future inbound receiver (not wired in v1).
 *
 * Documented event: a Teams `message` Activity delivered to the bot's messaging
 * endpoint. The receiver would authenticate it, then push an
 * `AttachmentEvent { source: 'teams', id: activity.id, actor, text, raw }` to
 * the ingest socket for `teamsAdapter.normalize` to handle.
 */
export function receiverStub(): never {
  throw new Error('Teams inbound receiver is not implemented in v1 (normalizer only).');
}
