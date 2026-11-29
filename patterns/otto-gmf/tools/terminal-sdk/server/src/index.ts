import 'dotenv/config';
import { createServer } from 'node:http';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { loadConfigs, getConfig, getDefaultConfig, listContexts, resolveWorkingDir } from './commandRegistry.js';
import { validateMessage } from './permissions.js';
import { executeCommand, killProcess, cleanupAll } from './localExecutor.js';
import { authenticateRequest } from './auth.js';
import type { ClientMessage, CapabilitiesResponse } from './protocol.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = parseInt(process.env.TERMINAL_SERVER_PORT || '3100', 10);
const BASE_DIR = process.env.TERMINAL_BASE_DIR || resolve(__dirname, '../../../../');
const CONFIG_DIR = process.env.TERMINAL_CONFIG_DIR || resolve(__dirname, '../../configs');

loadConfigs(CONFIG_DIR);

const httpServer = createServer((_req, res) => {
  if (_req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', contexts: listContexts() }));
    return;
  }
  res.writeHead(404);
  res.end('Not found');
});

const wss = new WebSocketServer({ server: httpServer });

wss.on('connection', (ws: WebSocket, req) => {
  if (!authenticateRequest(req)) {
    ws.send(JSON.stringify({ type: 'error', message: 'Authentication failed' }));
    ws.close(4001, 'Unauthorized');
    return;
  }

  const url = new URL(req.url || '/', `http://${req.headers.host}`);
  const contextName = url.searchParams.get('context') || '';
  const config = contextName ? getConfig(contextName) : getDefaultConfig();

  if (!config) {
    ws.send(JSON.stringify({ type: 'error', message: `Unknown context: "${contextName}". Available: ${listContexts().join(', ')}` }));
    ws.close(4002, 'Unknown context');
    return;
  }

  console.log(`[server] Client connected (context: ${config.context})`);

  ws.on('message', (raw: Buffer) => {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      ws.send(JSON.stringify({ type: 'error', message: 'Invalid JSON' }));
      return;
    }

    if (msg.type === 'capabilities') {
      const response: CapabilitiesResponse = {
        type: 'capabilities',
        permissionLevel: config.permissionLevel,
        environments: config.environments,
        ...(config.steps && { availableSteps: Object.keys(config.steps) }),
        ...(config.allowedPatterns && { allowedPatterns: config.allowedPatterns }),
        ...(config.sandboxRoots && { sandboxRoots: config.sandboxRoots }),
      };
      ws.send(JSON.stringify(response));
      return;
    }

    if (msg.type === 'kill') {
      const killed = killProcess(ws);
      if (!killed) {
        ws.send(JSON.stringify({ type: 'error', message: 'No running process to kill' }));
      }
      return;
    }

    const result = validateMessage(msg, config, msg.type === 'run' ? msg.params : undefined);
    if (!result.allowed) {
      ws.send(JSON.stringify({
        type: 'rejected',
        reason: result.reason,
        ...(msg.type === 'exec' && { command: msg.command }),
      }));
      return;
    }

    if (result.resolvedCommand && result.resolvedCwd) {
      const absoluteCwd = resolveWorkingDir(result.resolvedCwd, BASE_DIR);
      console.log(`[server] Executing: ${result.resolvedCommand} (cwd: ${absoluteCwd})`);
      executeCommand(ws, result.resolvedCommand, absoluteCwd, msg.type === 'run' ? msg.stepId : undefined);
    }
  });

  ws.on('close', () => {
    killProcess(ws);
    console.log(`[server] Client disconnected (context: ${config.context})`);
  });

  ws.on('error', (err) => {
    console.error(`[server] WebSocket error:`, err.message);
    killProcess(ws);
  });
});

httpServer.listen(PORT, () => {
  console.log(`\n  Terminal Server running on ws://localhost:${PORT}`);
  console.log(`  Base directory: ${BASE_DIR}`);
  console.log(`  Config directory: ${CONFIG_DIR}`);
  console.log(`  Loaded contexts: ${listContexts().join(', ') || '(none)'}`);
  console.log(`  Health check: http://localhost:${PORT}/health\n`);
});

process.on('SIGTERM', () => {
  console.log('[server] SIGTERM received, shutting down...');
  cleanupAll();
  wss.close();
  httpServer.close();
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('[server] SIGINT received, shutting down...');
  cleanupAll();
  wss.close();
  httpServer.close();
  process.exit(0);
});
