import type { IncomingMessage } from 'node:http';

const API_KEY = process.env.TERMINAL_SERVER_API_KEY || '';

export function authenticateRequest(req: IncomingMessage): boolean {
  if (!API_KEY) return true;

  const url = new URL(req.url || '/', `http://${req.headers.host}`);
  const keyFromQuery = url.searchParams.get('apiKey');
  if (keyFromQuery === API_KEY) return true;

  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader === `Bearer ${API_KEY}`) return true;

  const keyFromHeader = req.headers['x-api-key'];
  if (keyFromHeader === API_KEY) return true;

  return false;
}
