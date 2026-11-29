/**
 * otto-gmf design mapper — React Native only, client role slot.
 * Returns { fallThrough: true } for other roles so a web profile can run.
 * Style → Figma property hacks (layoutGrow, clipsContent, textAutoResize)
 * stay in the engine serializer. This file stops at Design IR.
 */
import fs from 'fs';
import path from 'path';
import { mapElementToFigmaType } from './vendor/utils/rnToFigmaMapper.js';

const RN_TAGS = new Set([
  'View', 'ScrollView', 'SafeAreaView', 'TouchableOpacity', 'TouchableHighlight',
  'TouchableWithoutFeedback', 'Pressable', 'Text', 'TextInput', 'Image', 'ImageBackground',
]);

function pascal(name) {
  const parts = String(name || 'Screen').replace(/[^a-zA-Z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'Screen';
  return parts.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('');
}

function styleKey(name, used) {
  const base = String(name || 'node').replace(/[^a-zA-Z0-9]+/g, '') || 'node';
  const key = /^[0-9]/.test(base) ? `n${base}` : base.charAt(0).toLowerCase() + base.slice(1);
  const count = (used.get(key) || 0) + 1;
  used.set(key, count);
  return count === 1 ? key : `${key}${count}`;
}

function rnStyle(node) {
  const layout = node.layout || {};
  const styles = node.styles || {};
  const out = {};
  if (layout.direction) out.flexDirection = layout.direction;
  if (layout.width) out.width = layout.width;
  if (layout.height) out.height = layout.height;
  if (layout.gap) out.gap = layout.gap;
  if (layout.grow) out.flex = layout.grow;
  if (layout.mainAlign) out.justifyContent = layout.mainAlign;
  if (layout.crossAlign) out.alignItems = layout.crossAlign;
  const pad = layout.padding;
  if (pad && (pad.top || pad.right || pad.bottom || pad.left)) {
    out.paddingTop = pad.top || 0;
    out.paddingRight = pad.right || 0;
    out.paddingBottom = pad.bottom || 0;
    out.paddingLeft = pad.left || 0;
  }
  if (styles.fill && node.kind !== 'text') out.backgroundColor = styles.fill;
  if (styles.color) out.color = styles.color;
  if (styles.radius != null) out.borderRadius = styles.radius;
  if (styles.stroke) {
    out.borderColor = styles.stroke;
    out.borderWidth = styles.strokeWidth || 1;
  }
  if (styles.opacity != null) out.opacity = styles.opacity;
  if (styles.fontSize) out.fontSize = styles.fontSize;
  if (styles.fontWeight) out.fontWeight = String(styles.fontWeight);
  if (styles.textAlign) out.textAlign = styles.textAlign;
  return out;
}

function escapeText(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\{/g, '&#123;');
}

function emitJsx(node, used, depth) {
  const key = styleKey(node.name, used);
  node._styleKey = key;
  const pad = '  '.repeat(depth);
  if (node.kind === 'text') {
    const label = escapeText(node.text || node.name || '');
    return `${pad}<Text style={styles.${key}}>${label}</Text>`;
  }
  const tag = node.kind === 'shape' ? 'View' : 'View';
  const kids = (node.children || []).map((c) => emitJsx(c, used, depth + 1)).join('\n');
  if (!kids) return `${pad}<${tag} style={styles.${key}} />`;
  return `${pad}<${tag} style={styles.${key}}>\n${kids}\n${pad}</${tag}>`;
}

function emitStyles(node, lines) {
  const key = node._styleKey;
  if (key) {
    const body = rnStyle(node);
    const props = Object.entries(body).map(([k, v]) => {
      const val = typeof v === 'string' ? `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'` : v;
      return `${k}: ${val}`;
    }).join(', ');
    lines.push(`  ${key}: { ${props} },`);
  }
  for (const child of node.children || []) emitStyles(child, lines);
}

export function gmfDesign(ctx, options = {}) {
  const role = options.role || ctx.ir?.feature?.role || 'client';
  if (role !== 'client') return { fallThrough: true };
  const tree = options.tree || ctx.ir?.design?.tree;
  if (!tree) {
    return { files: [], notes: ['No design tree on the session.'], followUps: ['otto_extract_design'] };
  }
  const mode = options.mode || 'full';
  const name = pascal(options.componentName || tree.name || 'Screen');
  const used = new Map();
  const copy = JSON.parse(JSON.stringify(tree));
  let jsx;
  let styleLines = [];
  if (mode === 'guided') {
    jsx = `    <View style={styles.root}>\n      <Text style={styles.title}>${name}</Text>\n    </View>`;
    styleLines = ['  root: { flex: 1 },', '  title: { fontSize: 18 },'];
  } else {
    jsx = emitJsx(copy, used, 2);
    emitStyles(copy, styleLines);
    if (mode === 'structure') {
      styleLines = styleLines.map((line) => line.replace(/\{[^}]*\}/, '{ }'));
    }
  }
  const contents = `import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export function ${name}() {
  return (
${jsx}
  );
}

const styles = StyleSheet.create({
${styleLines.join('\n')}
});
`;
  const clientAbs = ctx.roles?.client || path.join(ctx.config.repoRoot, 'client');
  const rel = path.relative(ctx.config.repoRoot, path.join(clientAbs, 'src', 'views', name, `${name}.tsx`));
  return {
    files: [{ path: rel.split(path.sep).join('/'), contents, status: 'create' }],
    notes: [
      `React Native component ${name} from the Design IR (mode: ${mode}).`,
      'Dry-run file plan. Write the file only after approval.',
    ],
    followUps: ['Match surrounding views in the client slot before writing.'],
  };
}

function kindFromTag(tag) {
  const figma = mapElementToFigmaType(tag);
  if (figma === 'TEXT') return 'text';
  if (tag === 'Image') return 'shape';
  return 'frame';
}

function num(value) {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const n = parseFloat(value);
    return Number.isFinite(n) ? n : value;
  }
  return value;
}

function styleToDesign(style = {}) {
  const layout = {};
  const styles = {};
  if (style.flexDirection === 'row' || style.flexDirection === 'column') layout.direction = style.flexDirection;
  if (style.width != null) layout.width = num(style.width);
  if (style.height != null) layout.height = num(style.height);
  if (style.gap != null) layout.gap = num(style.gap);
  if (style.flex != null) layout.grow = num(style.flex);
  if (style.flexGrow != null) layout.grow = num(style.flexGrow);
  if (style.justifyContent) layout.mainAlign = style.justifyContent;
  if (style.alignItems) layout.crossAlign = style.alignItems;
  const pad = style.padding != null ? num(style.padding) : null;
  const ph = style.paddingHorizontal != null ? num(style.paddingHorizontal) : null;
  const pv = style.paddingVertical != null ? num(style.paddingVertical) : null;
  if (pad != null || ph != null || pv != null || style.paddingTop != null) {
    layout.padding = {
      top: num(style.paddingTop ?? pv ?? pad ?? 0),
      right: num(style.paddingRight ?? ph ?? pad ?? 0),
      bottom: num(style.paddingBottom ?? pv ?? pad ?? 0),
      left: num(style.paddingLeft ?? ph ?? pad ?? 0),
    };
  }
  if (style.backgroundColor) styles.fill = style.backgroundColor;
  if (style.color) styles.color = style.color;
  if (style.borderRadius != null) styles.radius = num(style.borderRadius);
  if (style.borderColor) styles.stroke = style.borderColor;
  if (style.borderWidth != null) styles.strokeWidth = num(style.borderWidth);
  if (style.opacity != null) styles.opacity = num(style.opacity);
  if (style.fontSize != null) styles.fontSize = num(style.fontSize);
  if (style.fontWeight != null) styles.fontWeight = style.fontWeight;
  if (style.textAlign) styles.textAlign = style.textAlign;
  return { layout, styles };
}

function extractBalanced(source, openIndex) {
  let depth = 0;
  for (let i = openIndex; i < source.length; i++) {
    if (source[i] === '{') depth += 1;
    else if (source[i] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(openIndex + 1, i);
    }
  }
  return '';
}

function parseStyleObject(body) {
  const style = {};
  const re = /([A-Za-z_][\w]*)\s*:\s*('(?:\\'|[^'])*'|"(?:\\"|[^"])*"|-?\d+(?:\.\d+)?)/g;
  let m = re.exec(body);
  while (m) {
    let value = m[2];
    if (value.startsWith("'") || value.startsWith('"')) value = value.slice(1, -1);
    else value = Number(value);
    style[m[1]] = value;
    m = re.exec(body);
  }
  return style;
}

function parseStyleSheet(source) {
  const start = source.indexOf('StyleSheet.create(');
  if (start < 0) return {};
  const brace = source.indexOf('{', start);
  const body = extractBalanced(source, brace);
  const styles = {};
  const re = /([A-Za-z_][\w]*)\s*:\s*\{/g;
  let m = re.exec(body);
  while (m) {
    const inner = extractBalanced(body, m.index + m[0].length - 1);
    styles[m[1]] = parseStyleObject(inner);
    m = re.exec(body);
  }
  return styles;
}

function parseJsx(source, styles) {
  const tokens = [];
  const re = /<(\/?)([A-Z][A-Za-z0-9]*)([^>]*?)(\/?)>|([^<]+)/g;
  let m = re.exec(source);
  while (m) {
    if (m[2]) {
      if (!RN_TAGS.has(m[2]) && !m[1]) {
        m = re.exec(source);
        continue;
      }
      tokens.push({ close: Boolean(m[1]), tag: m[2], attrs: m[3] || '', self: Boolean(m[4]) });
    } else if (m[5] && m[5].trim() && !m[5].trim().startsWith('{')) {
      tokens.push({ text: m[5].trim() });
    }
    m = re.exec(source);
  }
  const root = { kind: 'frame', name: 'root', text: null, layout: {}, styles: {}, children: [] };
  const stack = [root];
  for (const tok of tokens) {
    const parent = stack[stack.length - 1];
    if (tok.text) {
      if (parent.kind === 'text' && !parent.text) parent.text = tok.text;
      continue;
    }
    if (tok.close) {
      if (stack.length > 1) stack.pop();
      continue;
    }
    const styleMatch = tok.attrs.match(/styles\.([A-Za-z_][\w]*)/);
    const looked = styleMatch ? styleToDesign(styles[styleMatch[1]] || {}) : { layout: {}, styles: {} };
    const node = {
      id: null,
      name: styleMatch ? styleMatch[1] : tok.tag,
      kind: kindFromTag(tok.tag),
      text: kindFromTag(tok.tag) === 'text' ? '' : null,
      layout: looked.layout,
      styles: looked.styles,
      children: [],
    };
    parent.children.push(node);
    if (!tok.self) stack.push(node);
  }
  if (root.children.length === 1) return root.children[0];
  return root;
}

export function gmfCodeToDesign(ctx, options = {}) {
  const role = options.role || 'client';
  if (role !== 'client') return { fallThrough: true };
  const components = [];
  const notes = [];
  const clientAbs = ctx.roles?.client || path.join(ctx.config.repoRoot, 'client');
  for (const rel of options.paths || []) {
    const candidates = [
      path.isAbsolute(rel) ? rel : null,
      path.join(ctx.config.repoRoot, rel),
      path.join(clientAbs, rel),
    ].filter(Boolean);
    const abs = candidates.find((p) => fs.existsSync(p));
    if (!abs) {
      notes.push(`File not found: ${rel}`);
      continue;
    }
    const source = fs.readFileSync(abs, 'utf8');
    const styles = parseStyleSheet(source);
    const tree = parseJsx(source, styles);
    const name = pascal(path.basename(abs).replace(/\.(tsx|jsx|js)$/, ''));
    components.push({ name, tree });
  }
  if (!components.length && !notes.length) {
    notes.push('No React Native components parsed.');
  }
  return { components, notes };
}
