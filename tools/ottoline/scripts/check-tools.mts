/**
 * Self-check: generic dev tools + Anthropic tool bridge (no API key needed).
 * Run: `npx tsx scripts/check-tools.mts`.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runDevTool } from '../src/agent-tools/devTools.js';
import { buildToolBridge } from '../src/agent-tools/toAnthropicTools.js';
import type { AgentContext } from '../src/providers/types.js';

const projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ottoline-tools-'));
const ctx: AgentContext = {
  projectRoot,
  controls: { effort: 'medium', maxMode: false, streaming: true, allowShell: false, contextPaths: [] },
};

const w = await runDevTool('write_file', { path: 'src/hello.txt', content: 'hi "there" (x)\n' }, ctx);
console.log('write_file:', w);
const r = await runDevTool('read_file', { path: 'src/hello.txt' }, ctx);
console.log('read_file:', JSON.stringify(r.content));
const e = await runDevTool('edit_file', { path: 'src/hello.txt', old_string: 'there', new_string: 'world' }, ctx);
console.log('edit_file:', e);
const ls = await runDevTool('list_dir', { path: 'src' }, ctx);
console.log('list_dir:', ls.content);
const escape = await runDevTool('read_file', { path: '../../../etc/hosts' }, ctx);
console.log('escape blocked:', escape.isError, '-', escape.content.slice(0, 40));
const sh = await runDevTool('run_shell', { command: 'echo nope' }, ctx);
console.log('shell gated:', sh.isError, '-', sh.content);

const bridge = buildToolBridge(null);
console.log('bridge tools (dev only):', bridge.tools.map((t) => t.name).join(', '));

fs.rmSync(projectRoot, { recursive: true, force: true });
console.log('OK');
