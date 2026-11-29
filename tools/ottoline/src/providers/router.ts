/**
 * Agent router — one control surface over multiple providers.
 *
 * Holds the Cursor and Claude providers, merges their model lists into a single
 * picker, tracks the selected model, and dispatches each turn to whichever
 * provider owns the selected model. This is what makes Claude appear as "just
 * another agent" beside the Cursor agents.
 */
import type { AgentContext, AgentProvider, ModelInfo, ProviderId, StreamEvent } from './types.js';

export class AgentRouter {
  private providers: Map<ProviderId, AgentProvider> = new Map();
  private models: ModelInfo[] = [];
  private selected: ModelInfo | null = null;

  constructor(providers: AgentProvider[]) {
    for (const p of providers) this.providers.set(p.id, p);
  }

  /** Load and merge all provider model lists; pick a sensible default. */
  async loadModels(preferredId?: string, preferredProvider?: ProviderId): Promise<ModelInfo[]> {
    const lists = await Promise.all(
      [...this.providers.values()].map(async (p) => {
        if (!p.available) return [] as ModelInfo[];
        try {
          return await p.listModels();
        } catch {
          return [] as ModelInfo[];
        }
      }),
    );
    this.models = lists.flat();

    const byPreferred = preferredId ? this.models.find((m) => m.id === preferredId) : undefined;
    const byProvider = preferredProvider
      ? this.models.find((m) => m.providerId === preferredProvider && m.id.toLowerCase().includes('sonnet')) ??
        this.models.find((m) => m.providerId === preferredProvider)
      : undefined;
    const bySonnet = this.models.find((m) => m.id.toLowerCase().includes('sonnet'));
    const firstAvailable = this.models[0] ?? null;
    this.select((byPreferred ?? byProvider ?? bySonnet ?? firstAvailable)?.id);
    return this.models;
  }

  listModels(): ModelInfo[] {
    return this.models;
  }

  selectedModel(): ModelInfo | null {
    return this.selected;
  }

  /** Select a model by id and tell its provider. */
  select(id: string | undefined): void {
    if (!id) return;
    const model = this.models.find((m) => m.id === id);
    if (!model) return;
    this.selected = model;
    this.providers.get(model.providerId)?.setModel(model.id);
  }

  currentProvider(): AgentProvider | null {
    if (!this.selected) return null;
    return this.providers.get(this.selected.providerId) ?? null;
  }

  availableProviders(): AgentProvider[] {
    return [...this.providers.values()];
  }

  async *send(prompt: string, ctx: AgentContext): AsyncGenerator<StreamEvent> {
    const provider = this.currentProvider();
    if (!provider) {
      yield { type: 'error', message: 'no agent/model selected (set an API key, then :model)' };
      yield { type: 'done', status: 'error' };
      return;
    }
    yield* provider.send(prompt, ctx);
  }

  async dispose(): Promise<void> {
    await Promise.all([...this.providers.values()].map((p) => p.dispose()));
  }
}
