/**
 * Figma REST node → stack-neutral Design IR.
 * Kinds are frame | text | shape | instance. No View/Text/div.
 */

const FRAME_TYPES = new Set(['FRAME', 'GROUP', 'COMPONENT', 'COMPONENT_SET', 'SECTION']);
const SHAPE_TYPES = new Set(['RECTANGLE', 'ELLIPSE', 'LINE', 'VECTOR', 'STAR', 'REGULAR_POLYGON', 'BOOLEAN_OPERATION']);

function kindFor(type) {
  if (type === 'TEXT') return 'text';
  if (type === 'INSTANCE') return 'instance';
  if (SHAPE_TYPES.has(type)) return 'shape';
  if (FRAME_TYPES.has(type)) return 'frame';
  return 'frame';
}

function hexByte(n) {
  const h = Math.max(0, Math.min(255, Math.round(n))).toString(16);
  return h.length === 1 ? `0${h}` : h;
}

function rgbaToHex(color, opacity = 1) {
  if (!color) return null;
  const r = (color.r ?? 0) * 255;
  const g = (color.g ?? 0) * 255;
  const b = (color.b ?? 0) * 255;
  const a = opacity == null ? 1 : opacity;
  const rgb = `#${hexByte(r)}${hexByte(g)}${hexByte(b)}`;
  if (a >= 0.999) return rgb;
  return `${rgb}${hexByte(a * 255)}`;
}

function solidHex(paints) {
  const fill = (paints || []).find((p) => p && p.visible !== false && p.type === 'SOLID' && p.color);
  if (!fill) return null;
  return rgbaToHex(fill.color, fill.opacity == null ? 1 : fill.opacity);
}

function mapAlign(value) {
  const table = {
    MIN: 'flex-start',
    CENTER: 'center',
    MAX: 'flex-end',
    SPACE_BETWEEN: 'space-between',
    STRETCH: 'stretch',
  };
  return table[value] || null;
}

function extractLayout(node) {
  const box = node.absoluteBoundingBox || {};
  const layout = {
    width: box.width || 0,
    height: box.height || 0,
  };
  if (node.layoutMode) {
    layout.direction = node.layoutMode === 'HORIZONTAL' ? 'row' : 'column';
    layout.padding = {
      top: node.paddingTop || 0,
      right: node.paddingRight || 0,
      bottom: node.paddingBottom || 0,
      left: node.paddingLeft || 0,
    };
    layout.gap = node.itemSpacing || 0;
    layout.mainAlign = mapAlign(node.primaryAxisAlignItems);
    layout.crossAlign = mapAlign(node.counterAxisAlignItems);
  }
  if (node.layoutGrow) layout.grow = node.layoutGrow;
  return layout;
}

function extractStyles(node) {
  const styles = {};
  const fill = solidHex(node.fills);
  if (node.type === 'TEXT') {
    if (fill) styles.color = fill;
    const s = node.style || {};
    if (s.fontSize) styles.fontSize = s.fontSize;
    if (s.fontFamily) styles.fontFamily = s.fontFamily;
    if (s.fontWeight) styles.fontWeight = s.fontWeight;
    if (s.lineHeightPx) styles.lineHeight = s.lineHeightPx;
    if (s.textAlignHorizontal) styles.textAlign = String(s.textAlignHorizontal).toLowerCase();
  } else if (fill) {
    styles.fill = fill;
  }
  const stroke = solidHex(node.strokes);
  if (stroke) {
    styles.stroke = stroke;
    styles.strokeWidth = node.strokeWeight || 1;
  }
  if (node.cornerRadius != null) styles.radius = node.cornerRadius;
  if (node.opacity != null && node.opacity !== 1) styles.opacity = node.opacity;
  return styles;
}

function walk(node) {
  const kind = kindFor(node.type);
  const parsed = {
    id: node.id || null,
    name: node.name || kind,
    kind,
    text: kind === 'text' ? (node.characters || '') : null,
    layout: extractLayout(node),
    styles: extractStyles(node),
    children: [],
  };
  if (Array.isArray(node.children)) {
    parsed.children = node.children
      .filter((child) => child && child.visible !== false)
      .map(walk);
  }
  return parsed;
}

/**
 * @param {object} payload Figma file (`document`) or nodes response entry (`document`)
 */
export function figmaToDesign(payload) {
  const doc = payload?.document || payload;
  if (!doc || !doc.type) throw new Error('Figma payload has no document node.');
  return walk(doc);
}

export function stripStyles(node) {
  return {
    ...node,
    styles: {},
    children: (node.children || []).map(stripStyles),
  };
}

export function guidedScaffold(name) {
  return {
    id: null,
    name: name || 'Screen',
    kind: 'frame',
    text: null,
    layout: { width: 390, height: 844, direction: 'column', padding: { top: 16, right: 16, bottom: 16, left: 16 }, gap: 12 },
    styles: {},
    children: [],
  };
}
