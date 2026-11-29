/**
 * Figma REST read client. Uses global fetch (Node 18+). No write endpoints:
 * creating nodes is the desktop plugin's job.
 */

const API = 'https://api.figma.com';

export function parseFigmaUrl(url) {
  const raw = String(url || '').trim();
  const fileMatch = raw.match(/figma\.com\/(?:file|design|proto)\/([^/?#]+)/);
  if (!fileMatch) {
    throw new Error('Invalid Figma URL. Expected a figma.com/file or figma.com/design link.');
  }
  const nodeMatch = raw.match(/[?&]node-id=([^&#]+)/);
  let nodeId = nodeMatch ? decodeURIComponent(nodeMatch[1]) : null;
  if (nodeId && !nodeId.includes(':')) nodeId = nodeId.replace(/-/g, ':');
  return { fileKey: fileMatch[1], nodeId };
}

async function figmaGet(pathname, token) {
  if (!token) throw new Error('Figma API token is missing.');
  const res = await fetch(`${API}${pathname}`, {
    headers: { 'X-Figma-Token': token },
  });
  const text = await res.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = { raw: text }; }
  if (!res.ok) {
    const msg = body?.err || body?.message || res.statusText || 'Figma request failed';
    const error = new Error(`Figma API ${res.status}: ${msg}`);
    error.status = res.status;
    throw error;
  }
  return body;
}

export function getMe(token) {
  return figmaGet('/v1/me', token);
}

export function getFile(fileKey, token) {
  return figmaGet(`/v1/files/${encodeURIComponent(fileKey)}`, token);
}

/** Lightweight metadata fetch used by the dashboard Test button. */
export function getFileMeta(fileKey, token) {
  return figmaGet(`/v1/files/${encodeURIComponent(fileKey)}?depth=1`, token);
}

export async function getNode(fileKey, nodeId, token) {
  const ids = encodeURIComponent(nodeId);
  const body = await figmaGet(`/v1/files/${encodeURIComponent(fileKey)}/nodes?ids=${ids}`, token);
  const nodes = body?.nodes || {};
  const hit = nodes[nodeId] || Object.values(nodes)[0];
  if (!hit || !hit.document) {
    throw new Error(`Figma node ${nodeId} was not in the file response.`);
  }
  return hit;
}
