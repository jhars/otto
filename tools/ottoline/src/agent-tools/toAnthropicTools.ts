/**
 * Bridge the project's tool surface into the Anthropic tool-use format and
 * route `tool_use` calls to the right executor (local dev tools vs otto-engine
 * MCP tools).
 */
import type Anthropic from '@anthropic-ai/sdk';
import type { AgentContext } from '../providers/types.js';
import { DEV_TOOLS, DEV_TOOL_NAMES, runDevTool } from './devTools.js';
import type { OttoEngineConnection } from './mcpClient.js';

export interface ToolBridge {
  tools: Anthropic.Tool[];
  dispatch: (name: string, input: Record<string, unknown>, ctx: AgentContext) => Promise<{ content: string; isError: boolean }>;
}

/** Build the combined Anthropic tool list + dispatcher. */
export function buildToolBridge(engine: OttoEngineConnection | null): ToolBridge {
  const tools: Anthropic.Tool[] = [];

  for (const t of DEV_TOOLS) {
    tools.push({
      name: t.name,
      description: t.description,
      input_schema: t.inputSchema as Anthropic.Tool.InputSchema,
    });
  }

  const mcpNames = new Set<string>();
  if (engine) {
    for (const t of engine.tools) {
      mcpNames.add(t.name);
      tools.push({
        name: t.name,
        description: t.description ?? `otto-engine tool ${t.name}`,
        input_schema: (t.inputSchema as Anthropic.Tool.InputSchema) ?? { type: 'object' },
      });
    }
  }

  const dispatch = async (
    name: string,
    input: Record<string, unknown>,
    ctx: AgentContext,
  ): Promise<{ content: string; isError: boolean }> => {
    if (DEV_TOOL_NAMES.has(name)) {
      return runDevTool(name, input, ctx);
    }
    if (engine && mcpNames.has(name)) {
      try {
        const content = await engine.callTool(name, input);
        return { content, isError: false };
      } catch (err) {
        return { content: `otto-engine tool error: ${(err as Error).message}`, isError: true };
      }
    }
    return { content: `unknown tool: ${name}`, isError: true };
  };

  return { tools, dispatch };
}
