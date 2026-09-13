import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

import { loadConfigAsync } from './config/loadConfig.js';
import { loadAdapter } from './adapters/loadAdapter.js';
import { SessionManager } from './session/SessionManager.js';
import { getToolDefinitions, routeTool } from './tools/index.js';
import { createEventLogger } from './util/eventLog.js';

/**
 * OttoEngineServer — a language-agnostic MCP coding engine.
 *
 * On boot it resolves otto.config.json, selects the active pattern, loads that
 * pattern's stack adapter, and exposes a stack-neutral tool surface. Commands
 * drive the tools; the adapter turns the resulting IR into concrete code.
 */
export class OttoEngineServer {
  constructor() {
    this.server = new Server(
      { name: 'otto-engine', version: '0.1.0' },
      { capabilities: { tools: {}, resources: {} } }
    );
    this.logger = {
      info: (m) => console.error(`[otto] ${m}`),
      warn: (m) => console.error(`[otto:warn] ${m}`),
      error: (m) => console.error(`[otto:error] ${m}`),
    };
  }

  async init() {
    // loadConfigAsync auto-detects the stack and writes/merges otto.config.json
    // when the config is missing or activePattern/roles are unset. Existing user-
    // declared fields are preserved (see writeConfig.js merge policy).
    this.config = await loadConfigAsync();
    const { adapter, descriptor, source, warnings } = await loadAdapter(this.config);
    this.adapter = adapter;
    this.descriptor = descriptor;
    this.session = new SessionManager(this.config);

    // Structured event log for the dashboard (.otto/events.log). Best-effort.
    this.events = createEventLogger(this.config.repoRoot);

    this.logger.info(
      `pattern=${this.config.activePattern || 'none'} (${this.config.patternSource}) code=${this.config.stackCode || 'n/a'} adapter=${source} repo=${this.config.repoRoot}`
    );
    for (const w of this.config.warnings || []) this.logger.warn(w);
    for (const w of warnings) this.logger.warn(w);

    this.events.event({
      type: 'engine_boot',
      message: `engine booted (pattern=${this.config.activePattern || 'none'}, adapter=${source})`,
      activePattern: this.config.activePattern || null,
      stackCode: this.config.stackCode || null,
      adapterSource: source,
    });

    this.setupHandlers();
  }

  setupHandlers() {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: getToolDefinitions(),
    }));

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;
      const context = {
        config: this.config,
        session: this.session,
        adapter: this.adapter,
        descriptor: this.descriptor,
        logger: this.logger,
      };
      const startedAt = Date.now();
      try {
        const result = await routeTool(name, args, context);
        this.events?.event({ type: 'tool_call', tool: name, message: name, ms: Date.now() - startedAt });
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      } catch (error) {
        if (this.session?.currentSession) {
          this.session.handleError(error, this.session.currentSession.currentStep);
        }
        this.events?.error(`${name}: ${error.message}`, { tool: name, ms: Date.now() - startedAt });
        return {
          content: [{ type: 'text', text: JSON.stringify({ success: false, error: error.message }, null, 2) }],
          isError: true,
        };
      }
    });

    this.server.setRequestHandler(ListResourcesRequestSchema, async () => ({
      resources: [
        {
          uri: 'otto://session/current',
          name: 'Current Session',
          description: 'Current feature session and framework-neutral IR',
          mimeType: 'application/json',
        },
        {
          uri: 'otto://stack/active',
          name: 'Active Stack',
          description: 'Active pattern and adapter stack mapping',
          mimeType: 'application/json',
        },
      ],
    }));

    this.server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
      const { uri } = request.params;
      let content;
      switch (uri) {
        case 'otto://session/current': {
          const s = this.session.currentSession;
          content = s ? { ...s, ir: s.ir.toJSON() } : { active: false };
          break;
        }
        case 'otto://stack/active':
          content = {
            activePattern: this.config.activePattern,
            activePatternLabel: this.config.activePatternLabel,
            stackCode: this.config.stackCode,
            patternSource: this.config.patternSource,
            roles: this.config.roles,
            rolePatterns: this.config.rolePatterns,
            constraints: this.config.constraints,
            detected: this.config.detected,
            adapter: await this.adapter.describe(),
          };
          break;
        default:
          throw new Error(`Unknown resource: ${uri}`);
      }
      return { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(content, null, 2) }] };
    });
  }

  async run() {
    await this.init();
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    this.logger.info('otto engine MCP server running on stdio');
  }
}
