/** Display names used by design profiles. No framework types. */

export function pascal(name) {
  const parts = String(name || 'Screen')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return 'Screen';
  return parts.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('');
}

export function kebab(name) {
  return pascal(name)
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase();
}

export function classToken(name) {
  const k = kebab(name).replace(/[^a-z0-9-]/g, '');
  return k || 'node';
}

/** Copy the tree and assign a unique classId to every node. */
export function withClassIds(node) {
  const copy = JSON.parse(JSON.stringify(node));
  const used = new Map();
  const walk = (n) => {
    const base = classToken(n.name || n.kind || 'node');
    const count = (used.get(base) || 0) + 1;
    used.set(base, count);
    n.classId = count === 1 ? base : `${base}-${count}`;
    for (const child of n.children || []) walk(child);
  };
  walk(copy);
  return copy;
}
