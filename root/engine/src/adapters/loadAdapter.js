import { pathToFileURL } from 'url';
import { validateAdapter, NullAdapter } from './AdapterContract.js';
import { synthesizeAdapter, canSynthesize } from './synthesizeAdapter.js';

/**
 * Dynamically load the active pattern's stack adapter.
 *
 * Resolution order:
 *   1. A curated pattern adapter (patterns/<id>/adapter/index.js) when activePattern resolves.
 *   2. A synthesized (virtual) adapter composed from detected tech + knowledge
 *      practices — used when no pattern is chosen but detection has signal. This is
 *      what makes otto work for arbitrary custom stacks with no hand-authored preset.
 *   3. A NullAdapter (never throws) so the engine always boots and reports gaps.
 *
 * @param {ReturnType<import('../config/loadConfig.js').loadConfig>} config
 * @returns {Promise<{ adapter: object, descriptor: object, source: string, warnings: string[] }>}
 */
export async function loadAdapter(config) {
  const warnings = [];
  const patternId = config.activePattern || 'unknown';

  if (!config.activePattern) {
    if (canSynthesize(config)) {
      const adapter = synthesizeAdapter(config, { ottoHome: config.ottoHome });
      warnings.push(
        'No curated pattern chosen; synthesized a virtual adapter from detected tech + knowledge practices. Set "activePattern" to pin a preset instead.'
      );
      return { adapter, descriptor: adapter.describe(), source: 'synthesized', warnings };
    }
    warnings.push(
      'No active pattern resolved and auto-detect found no tech signal. Using NullAdapter.'
    );
    const adapter = new NullAdapter('unresolved');
    return { adapter, descriptor: adapter.describe(), source: 'null', warnings };
  }

  if (!config.adapterEntry) {
    warnings.push(
      `Pattern "${patternId}" has no adapter at patterns/${patternId}/adapter/index.js. Using NullAdapter (pattern is a stub).`
    );
    const adapter = new NullAdapter(patternId);
    return { adapter, descriptor: adapter.describe(), source: 'null', warnings };
  }

  try {
    const mod = await import(pathToFileURL(config.adapterEntry).href);
    const { valid, errors, adapter } = validateAdapter(mod);
    if (!valid) {
      warnings.push(`Adapter for "${patternId}" failed validation: ${errors.join('; ')}. Using NullAdapter.`);
      const fallback = new NullAdapter(patternId);
      return { adapter: fallback, descriptor: fallback.describe(), source: 'null', warnings };
    }
    const descriptor = await adapter.describe();
    return { adapter, descriptor, source: config.adapterEntry, warnings };
  } catch (e) {
    warnings.push(`Failed to import adapter for "${patternId}": ${e.message}. Using NullAdapter.`);
    const fallback = new NullAdapter(patternId);
    return { adapter: fallback, descriptor: fallback.describe(), source: 'null', warnings };
  }
}
