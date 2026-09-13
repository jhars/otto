/**
 * otto dashboard — launch the localhost system dashboard.
 *
 * Thin launcher over dashboard/server.js: starts the HTTP server and opens the
 * default browser to it (best-effort; prints the URL regardless).
 */
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { banner, ok, info, c } from '../lib/ui.js';

function openBrowser(url) {
  const platform = process.platform;
  const cmd = platform === 'darwin' ? 'open' : platform === 'win32' ? 'cmd' : 'xdg-open';
  const args = platform === 'win32' ? ['/c', 'start', '', url] : [url];
  try {
    const child = spawn(cmd, args, { stdio: 'ignore', detached: true });
    child.on('error', () => { /* ignore — URL is printed anyway */ });
    child.unref();
  } catch {
    /* ignore */
  }
}

export async function runDashboard(argv, { ottoHome }) {
  const serverUrl = pathToFileURL(path.join(ottoHome, 'dashboard', 'server.js')).href;
  const { startDashboard } = await import(serverUrl);

  banner('otto dashboard', 'localhost system dashboard');
  const { port, repoRoot } = startDashboard(argv);
  const url = `http://localhost:${port}`;

  ok(`serving ${c.bold(url)}`);
  info(`project: ${repoRoot}`);
  info('endpoints: /api/system  /api/status  /api/logs (SSE)  /api/transactions');
  info('press Ctrl+C to stop');

  if (!argv.includes('--no-open')) openBrowser(url);

  // Keep the process alive (the http server holds the event loop).
  return new Promise(() => {});
}
