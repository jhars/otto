/**
 * CursorProvider — runs Cursor agents via @cursor/sdk against the Otto project
 * (local runtime), streaming into the same transcript as Claude. The
 * otto-engine MCP server is attached inline so Cursor agents can call otto's
 * tools, and `Cursor.models.list()` feeds the unified model picker.
 */
import { Agent, Cursor } from '@cursor/sdk';
import type {
  McpServerConfig,
  ModelListItem,
  ModelParameterValue,
  ModelSelection,
  SDKAgent,
  SDKMessage,
} from '@cursor/sdk';
import type { AgentContext, AgentProvider, ControlState, ModelInfo, StreamEvent } from './types.js';

function cleanEnv(env: NodeJS.ProcessEnv): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(env)) if (typeof v === 'string') out[k] = v;
  return out;
}

export class CursorProvider implements AgentProvider {
  readonly id = 'cursor' as const;
  readonly label = 'Cursor';
  readonly available: boolean;
  readonly unavailableReason?: string;

  private apiKey?: string;
  private enginePath: string | null;
  private modelId = 'auto';
  private agent: SDKAgent | null = null;
  private modelsCache = new Map<string, ModelListItem>();

  constructor(apiKey: string | undefined, enginePath: string | null) {
    this.available = Boolean(apiKey);
    this.unavailableReason = apiKey ? undefined : 'CURSOR_API_KEY not set';
    this.apiKey = apiKey;
    this.enginePath = enginePath;
  }

  setModel(id: string): void {
    this.modelId = id;
  }

  async listModels(): Promise<ModelInfo[]> {
    if (!this.apiKey) return [];
    try {
      const models = await Cursor.models.list({ apiKey: this.apiKey });
      const out: ModelInfo[] = [];
      for (const m of models) {
        this.modelsCache.set(m.id, m);
        out.push({
          providerId: this.id,
          id: m.id,
          label: `Cursor: ${m.displayName || m.id}`,
          description: m.description,
          parameters: m.parameters,
        });
      }
      return out;
    } catch (err) {
      return [
        {
          providerId: this.id,
          id: 'auto',
          label: 'Cursor: auto',
          description: `(model list unavailable: ${(err as Error).message})`,
        },
      ];
    }
  }

  /** Map normalized controls onto the selected model's native parameters. */
  private buildModelSelection(controls: ControlState): ModelSelection {
    const meta = this.modelsCache.get(this.modelId);
    const params: ModelParameterValue[] = [];
    if (meta?.parameters) {
      for (const def of meta.parameters) {
        const key = `${def.id} ${def.displayName ?? ''}`.toLowerCase();
        if (/reason|effort|think/.test(key)) {
          const match = pickValue(def.values.map((v) => v.value), controls.effort);
          if (match) params.push({ id: def.id, value: match });
        } else if (/max|context/.test(key) && controls.maxMode) {
          const on = pickValue(def.values.map((v) => v.value), 'on');
          if (on) params.push({ id: def.id, value: on });
        }
      }
    }
    return params.length ? { id: this.modelId, params } : { id: this.modelId };
  }

  private mcpServers(projectRoot: string): Record<string, McpServerConfig> | undefined {
    if (!this.enginePath) return undefined;
    return {
      'otto-engine': {
        type: 'stdio',
        command: process.execPath,
        args: [this.enginePath],
        env: { ...cleanEnv(process.env), PROJECT_ROOT: projectRoot },
        cwd: projectRoot,
      },
    };
  }

  private async ensureAgent(ctx: AgentContext): Promise<SDKAgent> {
    if (this.agent) return this.agent;
    this.agent = await Agent.create({
      apiKey: this.apiKey,
      model: this.buildModelSelection(ctx.controls),
      local: { cwd: ctx.projectRoot },
      mcpServers: this.mcpServers(ctx.projectRoot),
    });
    return this.agent;
  }

  async *send(prompt: string, ctx: AgentContext): AsyncGenerator<StreamEvent> {
    if (!this.apiKey) {
      yield { type: 'error', message: this.unavailableReason ?? 'Cursor unavailable' };
      yield { type: 'done', status: 'error' };
      return;
    }

    try {
      const agent = await this.ensureAgent(ctx);
      const run = await agent.send(prompt, {
        model: this.buildModelSelection(ctx.controls),
        mcpServers: this.mcpServers(ctx.projectRoot),
      });

      const onAbort = (): void => {
        if (run.supports('cancel')) void run.cancel();
      };
      if (ctx.signal) ctx.signal.addEventListener('abort', onAbort, { once: true });

      try {
        for await (const msg of run.stream()) {
          yield* mapMessage(msg);
        }
        const result = await run.wait();
        yield { type: 'done', status: result.status === 'finished' ? 'finished' : result.status === 'cancelled' ? 'cancelled' : 'error' };
        if (result.status === 'error' && result.error) {
          yield { type: 'error', message: result.error.message };
        }
      } finally {
        if (ctx.signal) ctx.signal.removeEventListener('abort', onAbort);
      }
    } catch (err) {
      if (ctx.signal?.aborted) {
        yield { type: 'done', status: 'cancelled' };
        return;
      }
      yield { type: 'error', message: (err as Error).message };
      yield { type: 'done', status: 'error' };
    }
  }

  async dispose(): Promise<void> {
    try {
      this.agent?.close();
    } catch {
      /* noop */
    }
  }
}

function pickValue(values: string[], want: string): string | undefined {
  const lower = values.map((v) => v.toLowerCase());
  const idx = lower.findIndex((v) => v === want.toLowerCase() || v.includes(want.toLowerCase()));
  if (idx >= 0) return values[idx];
  return undefined;
}

/** Translate a Cursor SDKMessage into normalized stream events. */
function* mapMessage(msg: SDKMessage): Generator<StreamEvent> {
  switch (msg.type) {
    case 'assistant': {
      for (const block of msg.message.content) {
        if (block.type === 'text' && block.text) yield { type: 'text', text: block.text };
      }
      break;
    }
    case 'thinking': {
      if (msg.text) yield { type: 'thinking', text: msg.text };
      break;
    }
    case 'tool_call': {
      if (msg.status === 'running') {
        yield { type: 'tool-start', id: msg.call_id, name: msg.name, input: msg.args };
      } else {
        yield {
          type: 'tool-end',
          id: msg.call_id,
          name: msg.name,
          ok: msg.status === 'completed',
          summary: typeof msg.result === 'string' ? msg.result.split('\n', 1)[0] : undefined,
        };
      }
      break;
    }
    case 'status': {
      if (msg.status === 'ERROR' && msg.message) yield { type: 'error', message: msg.message };
      break;
    }
    default:
      break;
  }
}
