#!/usr/bin/env node

import { GQLGeneratorServer } from './server.js';

/**
 * Main entry point for GQL Generator MCP Server
 */
async function main() {
  try {
    const server = new GQLGeneratorServer();
    await server.run();
  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  }
}

main();
