#!/usr/bin/env node
import { OttoEngineServer } from './server.js';

/** Entry point for the Otto agnostic MCP coding engine. */
async function main() {
  try {
    const server = new OttoEngineServer();
    await server.run();
  } catch (error) {
    console.error('[otto] fatal error:', error);
    process.exit(1);
  }
}

main();
