/**
 * Design IR → Figma plugin JSON (`figmaStructure`).
 * Import rules learned from LaxApp live here, not in stack mappers:
 * textAutoResize + layoutAlign on text, clipsContent false by default,
 * width/height before layoutMode, flex grow becomes fixed pixels (no layoutGrow).
 */

function hexToPaint(hex) {
  if (!hex || typeof hex !== 'string') return null;
  const h = hex.trim().replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  if (full.length < 6) return null;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const a = full.length >= 8 ? parseInt(full.slice(6, 8), 16) / 255 : 1;
  if ([r, g, b].some((n) => Number.isNaN(n))) return null;
  return { type: 'SOLID', color: { r, g, b, a } };
}

function fontStyle(weight) {
  const w = String(weight ?? '').toLowerCase();
  const n = Number(weight);
  if (w === 'bold' || w === '700' || n >= 600) return 'Bold';
  if (w === 'medium' || w === '500' || n >= 500) return 'Medium';
  return 'Regular';
}

function textAlign(value) {
  const v = String(value || '').toLowerCase();
  if (v === 'center') return 'CENTER';
  if (v === 'right' || v === 'end') return 'RIGHT';
  if (v === 'justify') return 'JUSTIFIED';
  return 'LEFT';
}

const MAIN = {
  'flex-start': 'MIN',
  center: 'CENTER',
  'flex-end': 'MAX',
  'space-between': 'SPACE_BETWEEN',
};
const CROSS = {
  'flex-start': 'MIN',
  center: 'CENTER',
  'flex-end': 'MAX',
  stretch: 'STRETCH',
};

export function flexToFixedWidths(totalWidth, flexRatios) {
  const ratios = flexRatios.map((n) => (n > 0 ? n : 0));
  const total = ratios.reduce((a, b) => a + b, 0);
  const width = Math.max(0, Math.round(totalWidth || 0));
  if (!total || !width) return ratios.map(() => 0);
  const widths = ratios.map((f) => (f > 0 ? Math.floor(width * (f / total)) : 0));
  const drift = width - widths.reduce((a, b) => a + b, 0);
  for (let i = widths.length - 1; i >= 0; i--) {
    if (ratios[i] > 0) {
      widths[i] += drift;
      break;
    }
  }
  return widths;
}

function contentMainSize(node) {
  const layout = node.layout || {};
  const pad = layout.padding || {};
  const horizontal = layout.direction === 'row';
  const size = horizontal ? (layout.width || 0) : (layout.height || 0);
  const inset = horizontal
    ? (pad.left || 0) + (pad.right || 0)
    : (pad.top || 0) + (pad.bottom || 0);
  return Math.max(0, size - inset);
}

function toNode(node, force) {
  const layout = node.layout || {};
  const styles = node.styles || {};
  const width = (force && force.width) || layout.width || (node.kind === 'text' ? 100 : 100);
  const height = (force && force.height) || layout.height || (node.kind === 'text' ? 24 : 40);

  if (node.kind === 'text') {
    const paint = hexToPaint(styles.color || '#111111');
    const out = {
      name: node.name || 'Text',
      type: 'TEXT',
      width,
      height,
      characters: node.text || node.name || '',
      textAutoResize: 'WIDTH_AND_HEIGHT',
      layoutAlign: 'INHERIT',
      fontSize: styles.fontSize || 14,
      fontName: { family: styles.fontFamily || 'Inter', style: fontStyle(styles.fontWeight) },
      textAlignHorizontal: textAlign(styles.textAlign),
    };
    if (paint) out.fills = [paint];
    return out;
  }

  const type = node.kind === 'shape' ? 'RECTANGLE' : 'FRAME';
  const out = {
    name: node.name || (type === 'RECTANGLE' ? 'Shape' : 'Frame'),
    type,
    width,
    height,
    clipsContent: false,
  };
  const fill = hexToPaint(styles.fill);
  out.fills = fill ? [fill] : [];
  if (styles.radius != null) out.cornerRadius = styles.radius;
  const stroke = hexToPaint(styles.stroke);
  if (stroke) {
    out.strokes = [stroke];
    out.strokeWeight = styles.strokeWidth || 1;
  }
  if (styles.opacity != null && styles.opacity !== 1) out.opacity = styles.opacity;

  if (type === 'FRAME' && layout.direction) {
    out.layoutMode = layout.direction === 'row' ? 'HORIZONTAL' : 'VERTICAL';
    out.primaryAxisSizingMode = 'FIXED';
    out.counterAxisSizingMode = 'FIXED';
    const pad = layout.padding || {};
    out.paddingTop = pad.top || 0;
    out.paddingRight = pad.right || 0;
    out.paddingBottom = pad.bottom || 0;
    out.paddingLeft = pad.left || 0;
    if (layout.gap) out.itemSpacing = layout.gap;
    if (layout.mainAlign && MAIN[layout.mainAlign]) out.primaryAxisAlignItems = MAIN[layout.mainAlign];
    if (layout.crossAlign && CROSS[layout.crossAlign]) out.counterAxisAlignItems = CROSS[layout.crossAlign];
  }

  const children = node.children || [];
  if (children.length && type === 'FRAME') {
    const grows = children.map((c) => (c.layout && c.layout.grow) || 0);
    const growSizes = grows.some((g) => g > 0)
      ? flexToFixedWidths(
        contentMainSize({ layout: { ...layout, width: out.width, height: out.height } }),
        grows.map((g) => (g > 0 ? g : 0)),
      )
      : null;
    out.children = children.map((child, i) => {
      const forced = growSizes && grows[i] > 0
        ? (layout.direction === 'row' ? { width: growSizes[i] } : { height: growSizes[i] })
        : null;
      const built = toNode(child, forced);
      if (!built.layoutAlign) built.layoutAlign = 'INHERIT';
      return built;
    });
  }
  return out;
}

export function toFigmaStructure(tree) {
  if (!tree) throw new Error('No design tree to serialize.');
  return toNode(tree, null);
}

export function exportDocument(name, tree) {
  return {
    component: name || tree.name || 'Component',
    source: 'otto',
    figmaStructure: toFigmaStructure(tree),
  };
}
