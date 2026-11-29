import fs from 'fs';
import path from 'path';

/**
 * Shared Figma connection files.
 *   <repo>/.otto/design-link.json  — URLs and local path, no secrets
 *   <repo>/.otto/figma.token        — personal access token, gitignored
 */

export function designDir(repoRoot) {
  return path.join(repoRoot, '.otto');
}

export function linkPath(repoRoot) {
  return path.join(designDir(repoRoot), 'design-link.json');
}

export function tokenPath(repoRoot) {
  return path.join(designDir(repoRoot), 'figma.token');
}

export function readDesignLink(repoRoot) {
  try {
    const raw = fs.readFileSync(linkPath(repoRoot), 'utf8');
    const data = JSON.parse(raw);
    return {
      cloud: data.cloud || null,
      local: data.local || null,
      lastTest: data.lastTest || null,
    };
  } catch {
    return { cloud: null, local: null, lastTest: null };
  }
}

export function writeDesignLink(repoRoot, partial) {
  const current = readDesignLink(repoRoot);
  const next = {
    cloud: partial.cloud !== undefined ? partial.cloud : current.cloud,
    local: partial.local !== undefined ? partial.local : current.local,
    lastTest: partial.lastTest !== undefined ? partial.lastTest : current.lastTest,
  };
  fs.mkdirSync(designDir(repoRoot), { recursive: true });
  fs.writeFileSync(linkPath(repoRoot), JSON.stringify(next, null, 2));
  return next;
}

export function readFigmaToken(repoRoot) {
  try {
    const fromFile = fs.readFileSync(tokenPath(repoRoot), 'utf8').trim();
    if (fromFile) return fromFile;
  } catch {
    /* missing file */
  }
  const fromEnv = (process.env.FIGMA_API_TOKEN || '').trim();
  return fromEnv || null;
}

export function tokenPresent(repoRoot) {
  return Boolean(readFigmaToken(repoRoot));
}

/** Persist a token. Empty input leaves the existing token in place. */
export function saveFigmaToken(repoRoot, token) {
  const value = String(token || '').trim();
  if (!value || value.includes('•')) return { saved: false, present: tokenPresent(repoRoot) };
  fs.mkdirSync(designDir(repoRoot), { recursive: true });
  fs.writeFileSync(tokenPath(repoRoot), `${value}\n`, { mode: 0o600 });
  return { saved: true, present: true };
}

export function maskedToken(repoRoot) {
  const token = readFigmaToken(repoRoot);
  if (!token) return null;
  const tail = token.slice(-4);
  return `••••${tail}`;
}
