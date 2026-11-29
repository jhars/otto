/**
 * Attachment registry.
 *
 * Central list of available adapters and a helper to select the enabled ones
 * from config. Adding a provider is: write an adapter, register it here.
 */
import type { AttachmentAdapter, AttachmentSource } from './types.js';
import { mockAdapter } from './adapters/mock.js';
import { teamsAdapter } from './adapters/teams.js';
import { bitbucketAdapter } from './adapters/bitbucket.js';

export { AttachmentManager } from './manager.js';
export { startIngestServer, stopIngestServer, ingestBus } from './ingestSocket.js';
export type { AttachmentEvent, AttachmentTurn, AttachmentAdapter, AttachmentSource } from './types.js';

/** Every adapter OttoLine knows about, keyed by source id. */
export const ALL_ADAPTERS: Record<string, AttachmentAdapter> = {
  [mockAdapter.id]: mockAdapter,
  [teamsAdapter.id]: teamsAdapter,
  [bitbucketAdapter.id]: bitbucketAdapter,
};

/** Default enabled sources when config does not specify. */
export const DEFAULT_SOURCES: AttachmentSource[] = ['mock', 'teams', 'bitbucket'];

/** Resolve the enabled adapters from a list of source ids. */
export function buildAdapters(sources: readonly string[] = DEFAULT_SOURCES): AttachmentAdapter[] {
  const out: AttachmentAdapter[] = [];
  for (const id of sources) {
    const a = ALL_ADAPTERS[id];
    if (a) out.push(a);
  }
  return out;
}
