/**
 * Mock attachment adapter.
 *
 * The simplest possible adapter: it passes an event's `text` straight through
 * as the prompt and treats `refs` as context paths. Used to prove the whole
 * ingest path end-to-end (socket -> manager -> router -> project) without any
 * provider wiring. Drive it with `scripts/send-attachment.mjs`.
 */
import type { AttachmentAdapter, AttachmentEvent, AttachmentTurn } from '../types.js';

export const mockAdapter: AttachmentAdapter = {
  id: 'mock',
  label: 'Mock',
  normalize(event: AttachmentEvent): AttachmentTurn | null {
    const prompt = (event.text ?? '').trim();
    if (!prompt) return null;
    return {
      prompt,
      contextPaths: event.refs ?? [],
      meta: {
        source: 'mock',
        actor: event.actor,
        eventId: event.id,
      },
    };
  },
};
