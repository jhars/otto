/** CSS ↔ Design IR style/layout. Shared by Angular and React webview profiles. */

function px(n) {
  if (n == null || n === '') return null;
  const num = typeof n === 'number' ? n : parseFloat(String(n).replace('px', ''));
  return Number.isFinite(num) ? num : null;
}

function padShorthand(pad) {
  if (!pad) return null;
  const t = pad.top || 0;
  const r = pad.right || 0;
  const b = pad.bottom || 0;
  const l = pad.left || 0;
  if (t === r && r === b && b === l) return `${t}px`;
  if (t === b && l === r) return `${t}px ${r}px`;
  return `${t}px ${r}px ${b}px ${l}px`;
}

export function cssForNode(node) {
  const layout = node.layout || {};
  const styles = node.styles || {};
  const lines = [];
  if (node.kind !== 'text' && (layout.direction || (node.children || []).length)) {
    lines.push('display: flex;');
    if (layout.direction) lines.push(`flex-direction: ${layout.direction};`);
  }
  if (layout.width) lines.push(`width: ${layout.width}px;`);
  if (layout.height) lines.push(`height: ${layout.height}px;`);
  const padding = padShorthand(layout.padding);
  if (padding && padding !== '0px') lines.push(`padding: ${padding};`);
  if (layout.gap) lines.push(`gap: ${layout.gap}px;`);
  if (layout.mainAlign) lines.push(`justify-content: ${layout.mainAlign};`);
  if (layout.crossAlign) lines.push(`align-items: ${layout.crossAlign};`);
  if (layout.grow) lines.push(`flex-grow: ${layout.grow};`);
  if (styles.fill && node.kind !== 'text') lines.push(`background: ${styles.fill};`);
  if (styles.color) lines.push(`color: ${styles.color};`);
  if (styles.radius != null) lines.push(`border-radius: ${styles.radius}px;`);
  if (styles.stroke) lines.push(`border: ${styles.strokeWidth || 1}px solid ${styles.stroke};`);
  if (styles.opacity != null && styles.opacity !== 1) lines.push(`opacity: ${styles.opacity};`);
  if (styles.fontSize) lines.push(`font-size: ${styles.fontSize}px;`);
  if (styles.fontWeight) lines.push(`font-weight: ${styles.fontWeight};`);
  if (styles.fontFamily) lines.push(`font-family: ${styles.fontFamily};`);
  if (styles.textAlign) lines.push(`text-align: ${styles.textAlign};`);
  if (styles.lineHeight) lines.push(`line-height: ${styles.lineHeight}px;`);
  return lines.join('\n  ');
}

export function stylesheet(tree) {
  const blocks = [];
  const walk = (node) => {
    const body = cssForNode(node);
    if (body && node.classId) blocks.push(`.${node.classId} {\n  ${body}\n}`);
    for (const child of node.children || []) walk(child);
  };
  walk(tree);
  return `${blocks.join('\n\n')}\n`;
}

function parsePadding(value) {
  const parts = String(value).trim().split(/\s+/).map((p) => px(p) || 0);
  if (parts.length === 1) return { top: parts[0], right: parts[0], bottom: parts[0], left: parts[0] };
  if (parts.length === 2) return { top: parts[0], right: parts[1], bottom: parts[0], left: parts[1] };
  if (parts.length === 3) return { top: parts[0], right: parts[1], bottom: parts[2], left: parts[1] };
  if (parts.length >= 4) return { top: parts[0], right: parts[1], bottom: parts[2], left: parts[3] };
  return null;
}

export function parseStylesheet(css) {
  const rules = {};
  const re = /\.([a-zA-Z0-9_-]+)\s*\{([^}]*)\}/g;
  let match = re.exec(css || '');
  while (match) {
    const decl = {};
    for (const part of match[2].split(';')) {
      const idx = part.indexOf(':');
      if (idx < 0) continue;
      const key = part.slice(0, idx).trim().toLowerCase();
      const value = part.slice(idx + 1).trim();
      if (key) decl[key] = value;
    }
    rules[match[1]] = decl;
    match = re.exec(css);
  }
  return rules;
}

export function declToDesign(decl = {}) {
  const layout = {};
  const styles = {};
  if (decl['flex-direction'] === 'row' || decl['flex-direction'] === 'column') {
    layout.direction = decl['flex-direction'];
  }
  const width = px(decl.width);
  const height = px(decl.height);
  if (width) layout.width = width;
  if (height) layout.height = height;
  if (decl.padding) layout.padding = parsePadding(decl.padding);
  const gap = px(decl.gap);
  if (gap) layout.gap = gap;
  if (decl['justify-content']) layout.mainAlign = decl['justify-content'];
  if (decl['align-items']) layout.crossAlign = decl['align-items'];
  const grow = px(decl['flex-grow']);
  if (grow) layout.grow = grow;
  if (decl.background || decl['background-color']) styles.fill = decl.background || decl['background-color'];
  if (decl.color) styles.color = decl.color;
  const radius = px(decl['border-radius']);
  if (radius) styles.radius = radius;
  if (decl.opacity) styles.opacity = Number(decl.opacity);
  const fontSize = px(decl['font-size']);
  if (fontSize) styles.fontSize = fontSize;
  if (decl['font-weight']) styles.fontWeight = decl['font-weight'];
  if (decl['font-family']) styles.fontFamily = decl['font-family'].replace(/['"]/g, '');
  if (decl['text-align']) styles.textAlign = decl['text-align'];
  const border = decl.border;
  if (border) {
    const bm = border.match(/([\d.]+)px\s+solid\s+(#[0-9a-fA-F]+|rgba?\([^)]+\))/);
    if (bm) {
      styles.strokeWidth = Number(bm[1]);
      styles.stroke = bm[2];
    }
  }
  return { layout, styles };
}
