/**
 * ClaudeProvider — an external Claude agent backed by the Anthropic Messages
 * API with a custom tool-use loop. It streams text, runs generic dev tools and
 * otto-engine MCP tools, and keeps multi-turn conversation state so it behaves
 * like a real development agent inside the Otto project.
 */
import Anthropic from '@anthropic-ai/sdk';
import type { AgentContext, AgentProvider, Effort, ModelInfo, StreamEvent } from './types.js';
import type { OttoEngineConnection } from '../agent-tools/mcpClient.js';
import { buildToolBridge, type ToolBridge } from '../agent-tools/toAnthropicTools.js';

const FALLBACK_MODELS: Array<{ id: string; label: string }> = [
  { id: 'claude-3-5-sonnet-latest', label: 'claude-3-5-sonnet-latest' },
  { id: 'claude-3-5-haiku-latest', label: 'claude-3-5-haiku-latest' },
];

interface ThinkingPlan {
  thinking?: { type: 'enabled'; budget_tokens: number };
  maxTokens: number;
}

function planForEffort(effort: Effort, maxMode: boolean): ThinkingPlan {
  const bump = maxMode ? 2 : 1;
  switch (effort) {
    case 'low':
      return { maxTokens: 4096 * bump };
    case 'high':
      return { thinking: { type: 'enabled', budget_tokens: 12000 }, maxTokens: 16384 * bump };
    case 'medium':
    default:
      return { thinking: { type: 'enabled', budget_tokens: 4000 }, maxTokens: 8192 * bump };
  }
}

function systemPrompt(projectRoot: string): string {
  return [
    'You are ottoline\'s Claude development agent working inside an Otto project.',
    `The project root is: ${projectRoot}`,
    'You can read, write, and edit files and (when enabled) run shell commands via the provided tools,',
    'and you can call otto-engine tools (names starting with "otto_") to inspect the stack and generate code.',
    'Prefer small, verifiable edits. When you reference a file, cite it as a project-relative path with an',
    'optional :line suffix (e.g. src/app.tsx:42) so the console can turn it into an open-in-Cursor link.',
    'Keep responses concise.',
  ].join('\n');
}

export class ClaudeProvider implements AgentProvider {
  readonly id = 'claude' as const;
  readonly label = 'Claude';
  readonly available: boolean;
  readonly unavailableReason?: string;

  private client: Anthropic | null = null;
  private modelId = FALLBACK_MODELS[0].id;
  private history: Anthropic.MessageParam[] = [];
  private bridge: ToolBridge;

  constructor(apiKey: string | undefined, engine: OttoEngineConnection | null) {
    this.available = Boolean(apiKey);
    this.unavailableReason = apiKey ? undefined : 'ANTHROPIC_API_KEY not set';
    if (apiKey) this.client = new Anthropic({ apiKey });
    this.bridge = buildToolBridge(engine);
  }

  setModel(id: string): void {
    this.modelId = id;
  }

  async listModels(): Promise<ModelInfo[]> {
    const toInfo = (id: string, label: string): ModelInfo => ({
      providerId: this.id,
      id,
      label: `Claude: ${label}`,
    });
    if (!this.client) return FALLBACK_MODELS.map((m) => toInfo(m.id, m.label));
    try {
      const out: ModelInfo[] = [];
      for await (const m of this.client.models.list({ limit: 100 })) {
        const display = (m as { display_name?: string }).display_name ?? m.id;
        out.push(toInfo(m.id, display));
      }
      return out.length ? out : FALLBACK_MODELS.map((m) => toInfo(m.id, m.label));
    } catch {
      return FALLBACK_MODELS.map((m) => toInfo(m.id, m.label));
    }
  }

  async *send(prompt: string, ctx: AgentContext): AsyncGenerator<StreamEvent> {
    if (!this.client) {
      yield { type: 'error', message: this.unavailableReason ?? 'Claude unavailable' };
      yield { type: 'done', status: 'error' };
      return;
    }

    let userContent = prompt;
    if (ctx.controls.contextPaths.length) {
      userContent += `\n\n[attached context: ${ctx.controls.contextPaths.join(', ')}]`;
    }
    this.history.push({ role: 'user', content: userContent });

    const plan = planForEffort(ctx.controls.effort, ctx.controls.maxMode);

    try {
      // Agentic loop: keep sending until the model stops asking for tools.
      for (let turn = 0; turn < 50; turn += 1) {
        if (ctx.signal?.aborted) {
          yield { type: 'done', status: 'cancelled' };
          return;
        }

        const stream = this.client.messages.stream(
          {
            model: this.modelId,
            max_tokens: plan.maxTokens,
            system: systemPrompt(ctx.projectRoot),
            messages: this.history,
            tools: this.bridge.tools,
            ...(plan.thinking ? { thinking: plan.thinking } : {}),
          },
          { signal: ctx.signal },
        );

        let buffered = '';
        for await (const event of stream) {
          if (event.type === 'content_block_delta') {
            if (event.delta.type === 'text_delta') {
              if (ctx.controls.streaming) yield { type: 'text', text: event.delta.text };
              else buffered += event.delta.text;
            } else if (event.delta.type === 'thinking_delta') {
              yield { type: 'thinking', text: event.delta.thinking };
            }
          }
        }
        if (!ctx.controls.streaming && buffered) yield { type: 'text', text: buffered };

        const final = await stream.finalMessage();
        this.history.push({ role: 'assistant', content: final.content });

        if (final.stop_reason !== 'tool_use') {
          yield { type: 'done', status: 'finished' };
          return;
        }

        // Execute every tool_use block and feed the results back.
        const toolResults: Anthropic.ToolResultBlockParam[] = [];
        for (const block of final.content) {
          if (block.type !== 'tool_use') continue;
          const input = (block.input as Record<string, unknown>) ?? {};
          yield { type: 'tool-start', id: block.id, name: block.name, input };
          const result = await this.bridge.dispatch(block.name, input, ctx);
          yield {
            type: 'tool-end',
            id: block.id,
            name: block.name,
            ok: !result.isError,
            summary: firstLine(result.content),
          };
          toolResults.push({
            type: 'tool_result',
            tool_use_id: block.id,
            content: result.content.slice(0, 20000),
            is_error: result.isError,
          });
        }
        this.history.push({ role: 'user', content: toolResults });
      }
      yield { type: 'notice', text: 'tool loop reached its limit' };
      yield { type: 'done', status: 'finished' };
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
    /* Anthropic client needs no explicit teardown. */
  }
}

function firstLine(s: string): string {
  const line = s.split('\n', 1)[0] ?? '';
  return line.length > 120 ? line.slice(0, 117) + '...' : line;
}
