/**
 * Atlassian Bitbucket attachment adapter (normalizer — v1).
 *
 * Maps a Bitbucket Cloud `pullrequest:comment_created` webhook payload into an
 * `AttachmentTurn`, acting only when the comment @mentions OttoLine. This
 * mirrors Cursor's GitHub integration, where `@cursor` on a PR/issue starts an
 * agent; here `@otto` on a Bitbucket PR comment starts an OttoLine turn, with
 * the PR title/branch folded into the prompt so the agent has context.
 *
 * SCOPE (v1): normalizer only. The network receiver is intentionally not built
 * yet. A later phase adds the inbound side described in `receiverStub` below:
 * a Bitbucket Connect/Forge app (or raw repo webhook) whose endpoint verifies
 * the delivery, maps the Bitbucket user to an identity, and forwards the
 * payload to the ingest socket as `AttachmentEvent { source: 'bitbucket',
 * raw: <payload> }`. OAuth consumer secrets live in env / user config, never
 * the project.
 */
import type { AttachmentAdapter, AttachmentEvent, AttachmentTurn } from '../types.js';
import { detectMention } from './mention.js';

/** Minimal shape of the webhook payload fields we read. */
interface BitbucketCommentPayload {
  comment?: { content?: { raw?: string }; user?: { display_name?: string } };
  pullrequest?: {
    id?: number;
    title?: string;
    source?: { branch?: { name?: string } };
  };
  repository?: { full_name?: string };
  actor?: { display_name?: string };
}

export const bitbucketAdapter: AttachmentAdapter = {
  id: 'bitbucket',
  label: 'Atlassian Bitbucket',
  normalize(event: AttachmentEvent): AttachmentTurn | null {
    const payload = (event.raw as BitbucketCommentPayload | undefined) ?? {};
    const commentText = event.text ?? payload.comment?.content?.raw ?? '';
    const { mentioned, rest } = detectMention(commentText);
    if (!mentioned || !rest) return null;

    const pr = payload.pullrequest;
    const branch = pr?.source?.branch?.name;
    const repo = payload.repository?.full_name;

    // Fold PR context into the prompt so the agent knows where the request came from.
    const contextBits: string[] = [];
    if (repo) contextBits.push(`repo ${repo}`);
    if (pr?.id != null) contextBits.push(`PR #${pr.id}${pr.title ? ` "${pr.title}"` : ''}`);
    if (branch) contextBits.push(`branch ${branch}`);
    const header = contextBits.length ? `[Bitbucket ${contextBits.join(', ')}]\n` : '';

    return {
      prompt: `${header}${rest}`,
      contextPaths: event.refs ?? [],
      meta: {
        source: 'bitbucket',
        actor: event.actor ?? payload.actor?.display_name ?? payload.comment?.user?.display_name,
        threadId: pr?.id != null ? String(pr.id) : undefined,
        eventId: event.id,
      },
    };
  },
};

/**
 * Placeholder for the future inbound receiver (not wired in v1).
 *
 * Documented events to subscribe to: `pullrequest:created`,
 * `pullrequest:updated`, `pullrequest:comment_created`. The receiver would
 * verify the delivery and push an `AttachmentEvent { source: 'bitbucket', id,
 * actor, text, raw }` to the ingest socket for `bitbucketAdapter.normalize`.
 */
export function receiverStub(): never {
  throw new Error('Bitbucket inbound receiver is not implemented in v1 (normalizer only).');
}
