/**
 * MCP client for the otto-engine stdio server.
 *
 * Spawns `node <ottoRoot>/root/engine/src/index.js` with `PROJECT_ROOT` set to
 * the Otto project, exactly like `.cursor/mcp.json` does (see
 * tools/otto-ensure-mcp.cjs), lists its tools, and lets callers invoke them.
 * Used by the Claude provider so Claude can call otto's `otto_*` tools; the
 * Cursor provider attaches the same server inline instead.
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

export interface McpToolDescriptor {
  name: string;
  description?: string;
  inputSchema: Record<string, unknown>;
}

export interface OttoEngineConnection {
  client: Client;
  tools: McpToolDescriptor[];
  callTool: (name: string, args: Record<string, unknown>) => Promise<string>;
  close: () => Promise<void>;
}

/** Connect to the otto-engine MCP server for a given project + engine entry. */
export async function connectOttoEngine(
  enginePath: string,
  projectRoot: string,
): Promise<OttoEngineConnection> {
  const transport = new StdioClientTransport({
    command: process.execPath, // the running node binary
    args: [enginePath],
    env: { ...process.env, PROJECT_ROOT: projectRoot } as Record<string, string>,
    cwd: projectRoot,
    stderr: 'ignore',
  });

  const client = new Client({ name: 'ottoline', version: '0.1.0' }, { capabilities: {} });
  await client.connect(transport);

  const listed = await client.listTools();
  const tools: McpToolDescriptor[] = (listed.tools ?? []).map((t) => ({
    name: t.name,
    description: t.description,
    inputSchema: (t.inputSchema as Record<string, unknown>) ?? { type: 'object', properties: {} },
  }));

  const callTool = async (name: string, args: Record<string, unknown>): Promise<string> => {
    const res = await client.callTool({ name, arguments: args });
    const content = (res.content as Array<{ type: string; text?: string }>) ?? [];
    const text = content
      .filter((c) => c.type === 'text' && typeof c.text === 'string')
      .map((c) => c.text)
      .join('\n');
    return text || JSON.stringify(res);
  };

  const close = async (): Promise<void> => {
    try {
      await client.close();
    } catch {
      /* noop */
    }
  };

  return { client, tools, callTool, close };
}
