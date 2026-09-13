#!/usr/bin/env node
/**
 * otto-ensure-mcp.cjs — ensure the "otto-engine" MCP server is registered in a
 * repo's .cursor/mcp.json. Written as .cjs so it is always CommonJS regardless
 * of any parent package.json "type": "module" (e.g. otto's root package.json).
 *
 * Usage: node otto-ensure-mcp.cjs <mcpPath> <engineIndex>
 */
const fs = require('fs');

const [, , mcpPath, engineIndex] = process.argv;
if (!mcpPath || !engineIndex) {
  console.error('usage: otto-ensure-mcp.cjs <mcpPath> <engineIndex>');
  process.exit(1);
}

let json = { mcpServers: {} };
if (fs.existsSync(mcpPath)) {
  try {
    json = JSON.parse(fs.readFileSync(mcpPath, 'utf8'));
  } catch {
    /* start fresh on malformed json */
  }
}
json.mcpServers = json.mcpServers || {};
json.mcpServers['otto-engine'] = {
  command: 'node',
  args: [engineIndex],
  env: { PROJECT_ROOT: '.' },
};
fs.writeFileSync(mcpPath, JSON.stringify(json, null, 2));
console.log('  \u2713 ensured MCP server otto-engine in ' + mcpPath);
