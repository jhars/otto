/** Small HTML subset used by generated Angular templates and React markup. */

import { declToDesign } from './css.js';

const TAG_KIND = {
  div: 'frame',
  section: 'frame',
  button: 'frame',
  img: 'shape',
  span: 'text',
  p: 'text',
  h1: 'text',
  h2: 'text',
  h3: 'text',
};

function attrs(raw) {
  const out = {};
  const re = /([a-zA-Z_:][\w:.-]*)(?:\s*=\s*"([^"]*)"|\s*=\s*'([^']*)')?/g;
  let m = re.exec(raw || '');
  while (m) {
    out[m[1]] = m[2] != null ? m[2] : (m[3] != null ? m[3] : true);
    m = re.exec(raw);
  }
  return out;
}

function firstClass(value) {
  if (!value || value === true) return null;
  return String(value).split(/\s+/).filter(Boolean)[0] || null;
}

/**
 * Parse a fragment of div/span/button/img markup into a Design IR node.
 * `rules` is the map from parseStylesheet().
 */
export function htmlToDesign(html, rules = {}) {
  const tokens = [];
  const re = /<\/?([a-zA-Z][\w-]*)([^>]*?)(\/?)>|([^<]+)/g;
  let m = re.exec(html || '');
  while (m) {
    if (m[1]) {
      tokens.push({ close: html.slice(m.index, m.index + 2) === '</', tag: m[1].toLowerCase(), attrs: attrs(m[2]), self: Boolean(m[3]) });
    } else if (m[4] && m[4].trim()) {
      tokens.push({ text: m[4].trim() });
    }
    m = re.exec(html);
  }

  const root = { kind: 'frame', name: 'root', text: null, layout: {}, styles: {}, children: [], classId: null };
  const stack = [root];

  for (const tok of tokens) {
    const parent = stack[stack.length - 1];
    if (tok.text) {
      if (parent.kind === 'text' && !parent.text) parent.text = tok.text;
      else {
        parent.children.push({
          kind: 'text', name: 'text', text: tok.text, layout: {}, styles: {}, children: [], classId: null,
        });
      }
      continue;
    }
    if (tok.close) {
      if (stack.length > 1) stack.pop();
      continue;
    }
    const kind = TAG_KIND[tok.tag] || 'frame';
    const classId = firstClass(tok.attrs.class);
    const fromCss = declToDesign(classId ? rules[classId] : null);
    const node = {
      id: null,
      name: classId || tok.tag,
      kind,
      text: kind === 'text' ? '' : null,
      classId,
      layout: fromCss.layout,
      styles: fromCss.styles,
      children: [],
    };
    parent.children.push(node);
    if (!tok.self && tok.tag !== 'img') stack.push(node);
  }

  if (root.children.length === 1) return root.children[0];
  return root;
}

export function designToHtml(node, indent = 0) {
  const pad = '  '.repeat(indent);
  const cls = node.classId ? ` class="${node.classId}"` : '';
  if (node.kind === 'text') {
    const text = node.text || '';
    return `${pad}<span${cls}>${escapeHtml(text)}</span>`;
  }
  if (node.kind === 'shape') {
    return `${pad}<img${cls} alt="${escapeHtml(node.name || '')}" />`;
  }
  const kids = (node.children || []).map((c) => designToHtml(c, indent + 1)).join('\n');
  if (!kids) return `${pad}<div${cls}></div>`;
  return `${pad}<div${cls}>\n${kids}\n${pad}</div>`;
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
