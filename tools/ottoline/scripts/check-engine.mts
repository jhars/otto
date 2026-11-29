/**
 * Self-check: connect to the otto-engine MCP server through ottoline's MCP
 * client and list the available tools. Uses a throwaway temp project dir so the
 * otto repo is never mutated. Run: `npx tsx scripts/check-engine.mts`.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resolveOttoEngineEntry } from '../src/project.js';
import { connectOttoEngine } from '../src/agent-tools/mcpClient.js';

const enginePath = resolveOttoEngineEntry(process.cwd());
if (!enginePath) {
  console.error('could not resolve otto-engine entry');
  process.exit(1);
}
console.log('engine:', enginePath);

const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ottoline-check-'));
console.log('temp project:', projectRoot);

const engine = await connectOttoEngine(enginePath, projectRoot);
console.log(`connected. ${engine.tools.length} tools:`);
for (const t of engine.tools) console.log('  -', t.name);

// Exercise one read-only tool.
try {
  const out = await engine.callTool('otto_describe_stack', {});
  console.log('otto_describe_stack ok,', out.length, 'chars');
} catch (e) {
  console.log('otto_describe_stack error:', (e as Error).message);
}

await engine.close();
fs.rmSync(projectRoot, { recursive: true, force: true });
console.log('OK');
process.exit(0);
