/**
 * Generic local dev tools for the Claude provider's tool-use loop.
 *
 * All file paths are resolved against (and confined to) the Otto project root.
 * `run_shell` is gated behind the `allowShell` control so an agent cannot run
 * arbitrary commands unless the user has explicitly enabled it (`:allow-shell`).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import type { AgentContext } from '../providers/types.js';

export interface DevToolDescriptor {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export const DEV_TOOLS: DevToolDescriptor[] = [
  {
    name: 'read_file',
    description: 'Read a UTF-8 text file inside the project. Returns its contents.',
    inputSchema: {
      type: 'object',
      properties: { path: { type: 'string', description: 'Path relative to the project root.' } },
      required: ['path'],
    },
  },
  {
    name: 'write_file',
    description: 'Create or overwrite a text file inside the project.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Path relative to the project root.' },
        content: { type: 'string', description: 'Full file contents to write.' },
      },
      required: ['path', 'content'],
    },
  },
  {
    name: 'edit_file',
    description:
      'Replace the first (or all) occurrence(s) of an exact string in a file. Fails if the old string is not found.',
    inputSchema: {
      type: 'object',
      properties: {
        path: { type: 'string', description: 'Path relative to the project root.' },
        old_string: { type: 'string', description: 'Exact text to replace.' },
        new_string: { type: 'string', description: 'Replacement text.' },
        replace_all: { type: 'boolean', description: 'Replace every occurrence (default false).' },
      },
      required: ['path', 'old_string', 'new_string'],
    },
  },
  {
    name: 'list_dir',
    description: 'List the entries of a directory inside the project.',
    inputSchema: {
      type: 'object',
      properties: { path: { type: 'string', description: 'Directory relative to the project root (default ".").' } },
    },
  },
  {
    name: 'run_shell',
    description:
      'Run a shell command in the project root. Disabled unless the user enabled shell access (:allow-shell).',
    inputSchema: {
      type: 'object',
      properties: { command: { type: 'string', description: 'The command line to execute.' } },
      required: ['command'],
    },
  },
];

export const DEV_TOOL_NAMES = new Set(DEV_TOOLS.map((t) => t.name));

/** Resolve a user-supplied path and confine it to the project root. */
function resolveInside(projectRoot: string, rel: string): string {
  const abs = path.resolve(projectRoot, rel || '.');
  const root = path.resolve(projectRoot);
  if (abs !== root && !abs.startsWith(root + path.sep)) {
    throw new Error(`path escapes the project root: ${rel}`);
  }
  return abs;
}

export interface DevToolResult {
  content: string;
  isError: boolean;
}

export async function runDevTool(
  name: string,
  input: Record<string, unknown>,
  ctx: AgentContext,
): Promise<DevToolResult> {
  try {
    switch (name) {
      case 'read_file': {
        const abs = resolveInside(ctx.projectRoot, String(input.path ?? ''));
        return { content: fs.readFileSync(abs, 'utf8'), isError: false };
      }
      case 'write_file': {
        const abs = resolveInside(ctx.projectRoot, String(input.path ?? ''));
        fs.mkdirSync(path.dirname(abs), { recursive: true });
        fs.writeFileSync(abs, String(input.content ?? ''));
        return { content: `wrote ${path.relative(ctx.projectRoot, abs)}`, isError: false };
      }
      case 'edit_file': {
        const abs = resolveInside(ctx.projectRoot, String(input.path ?? ''));
        const oldStr = String(input.old_string ?? '');
        const newStr = String(input.new_string ?? '');
        const replaceAll = input.replace_all === true;
        const before = fs.readFileSync(abs, 'utf8');
        if (!before.includes(oldStr)) {
          return { content: `old_string not found in ${input.path}`, isError: true };
        }
        const after = replaceAll ? before.split(oldStr).join(newStr) : before.replace(oldStr, newStr);
        fs.writeFileSync(abs, after);
        return { content: `edited ${path.relative(ctx.projectRoot, abs)}`, isError: false };
      }
      case 'list_dir': {
        const abs = resolveInside(ctx.projectRoot, String(input.path ?? '.'));
        const entries = fs.readdirSync(abs, { withFileTypes: true }).map((e) => (e.isDirectory() ? `${e.name}/` : e.name));
        return { content: entries.join('\n') || '(empty)', isError: false };
      }
      case 'run_shell': {
        if (!ctx.controls.allowShell) {
          return { content: 'shell is disabled; enable it with :allow-shell', isError: true };
        }
        const command = String(input.command ?? '');
        const result = await execShell(command, ctx.projectRoot, ctx.signal);
        return {
          content: `$ ${command}\n[exit ${result.code}]\n${result.output}`,
          isError: result.code !== 0,
        };
      }
      default:
        return { content: `unknown dev tool: ${name}`, isError: true };
    }
  } catch (err) {
    return { content: `error: ${(err as Error).message}`, isError: true };
  }
}

function execShell(
  command: string,
  cwd: string,
  signal?: AbortSignal,
): Promise<{ code: number; output: string }> {
  return new Promise((resolve) => {
    const shell = process.env.SHELL || '/bin/zsh';
    const child = spawn(shell, ['-lc', command], { cwd });
    let output = '';
    const onData = (d: Buffer): void => {
      output += d.toString('utf8');
      if (output.length > 100_000) output = output.slice(-100_000);
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    const onAbort = (): void => {
      try {
        child.kill('SIGTERM');
      } catch {
        /* noop */
      }
    };
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
    child.on('error', (e) => resolve({ code: 1, output: output + String(e) }));
    child.on('close', (code) => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve({ code: code ?? 0, output });
    });
  });
}
