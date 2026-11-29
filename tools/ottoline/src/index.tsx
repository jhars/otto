#!/usr/bin/env node
/**
 * ottoline entry point.
 *
 * Resolves the Otto project (cwd or a passed directory), loads config/secrets,
 * connects to the otto-engine MCP server, wires the Cursor and Claude providers
 * behind one router, and renders the TUI.
 */
import process from 'node:process';
import React from 'react';
import { render } from 'ink';
import { App } from './app.js';
import { loadConfig, resolveControls, resolveAttachments } from './config.js';
import { findProjectRoot, resolveOttoEngineEntry } from './project.js';
import { inspectConnection } from './connection.js';
import { connectOttoEngine, type OttoEngineConnection } from './agent-tools/mcpClient.js';
import { ClaudeProvider } from './providers/claude.js';
import { CursorProvider } from './providers/cursor.js';
import { AgentRouter } from './providers/router.js';
import { startControlServer, stopControlServer } from './gui/control.js';
import { AttachmentManager, buildAdapters, startIngestServer, stopIngestServer } from './attachments/index.js';

const HELP = `ottoline — unified agent console (Cursor + Claude) with editor + shell

usage:
  ottoline [project-dir]        run inside an Otto project (default: cwd)
  ottoline --help               show this help
  ottoline --version            show version

environment:
  ANTHROPIC_API_KEY             enables the external Claude agent
  CURSOR_API_KEY                enables Cursor agents (@cursor/sdk)
  OTTO_HOME                     override otto repo location (engine lookup)

On startup the terminal prints a getting-started guide (:guide reprints it).
:connect opens this project in the Cursor app. When the status line says
"properly connected", launch the standalone window with npm run app:dev
from tools/ottoline (see GETTING_STARTED.md).

Keys/commands are listed with :help once running.`;

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  if (argv.includes('--help') || argv.includes('-h')) {
    process.stdout.write(HELP + '\n');
    return;
  }
  if (argv.includes('--version') || argv.includes('-v')) {
    process.stdout.write('ottoline 0.1.0\n');
    return;
  }

  const dirArg = argv.find((a) => !a.startsWith('-'));
  const project = findProjectRoot(dirArg ? dirArg : process.cwd());
  const config = loadConfig(project.root);
  const controls = resolveControls(config.settings);

  if (!process.stdin.isTTY) {
    process.stderr.write('ottoline requires an interactive terminal (TTY).\n');
    process.exitCode = 1;
    return;
  }

  // GUI control side-channel (dormant unless OTTOLINE_CTRL_SOCK is set by the
  // desktop shell). Lets the Electron window deliver ⌘/⌘⇧ chords off the TTY.
  startControlServer();
  process.on('exit', stopControlServer);

  // Connect to the otto-engine MCP server (best effort).
  const enginePath = resolveOttoEngineEntry(project.root);
  let engine: OttoEngineConnection | null = null;
  if (enginePath) {
    try {
      engine = await connectOttoEngine(enginePath, project.root);
    } catch {
      engine = null;
    }
  }

  const claude = new ClaudeProvider(config.anthropicApiKey, engine);
  const cursor = new CursorProvider(config.cursorApiKey, enginePath);
  const router = new AgentRouter([cursor, claude]);
  await router.loadModels(config.settings.defaultModelId, config.settings.preferredProvider);

  // Inbound attachments (Teams / Bitbucket / mock). Dormant unless a socket path
  // is configured/exported and not explicitly disabled — mirrors the control
  // socket, so normal use is unaffected. Secrets never come from the project.
  const attachmentsCfg = resolveAttachments(config.settings);
  const ingestPath = attachmentsCfg.socketPath ?? process.env.OTTOLINE_INGEST_SOCK;
  let attachments: AttachmentManager | undefined;
  if (ingestPath && attachmentsCfg.enabled !== false) {
    attachments = new AttachmentManager({
      adapters: buildAdapters(attachmentsCfg.sources),
      router,
      projectRoot: project.root,
      controls,
    });
    attachments.start();
    startIngestServer(ingestPath);
    process.on('exit', stopIngestServer);
  }

  const connection = inspectConnection({
    projectRoot: project.root,
    projectName: project.name,
    configured: project.configured,
    cursorApiKey: Boolean(config.cursorApiKey),
    engineConnected: Boolean(engine),
    mode: process.env.OTTOLINE_GUI === '1' ? 'desktop' : 'terminal',
  });

  const { waitUntilExit } = render(
    <App
      router={router}
      project={project}
      initialControls={controls}
      initialConnection={connection}
      attachments={attachments}
    />,
    { exitOnCtrlC: false },
  );

  await waitUntilExit();
  if (engine) await engine.close();
  attachments?.stop();
  stopIngestServer();
  stopControlServer();
}

main().catch((err) => {
  process.stderr.write(`ottoline: ${(err as Error).stack ?? err}\n`);
  process.exitCode = 1;
});
