#!/usr/bin/env node
/**
 * Comprehensive Diagram Generator
 * 
 * Generates multiple visualization types:
 * 1. Treemap (Square) - File structure as nested rectangles
 * 2. Sunburst (Circular) - Radial hierarchy
 * 3. Tree (Dendrogram) - Hierarchical tree structure
 * 4. API Tree - GraphQL Query/Mutation endpoint visualization
 * 
 * Usage: node resources/scripts/generate-diagrams.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const gmfRoot = path.resolve(__dirname, '..');
const configPath = path.join(gmfRoot, 'gql-mcp-fullstack-code-designer.config.json');

let projectConfig = {};
try {
  projectConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
} catch (e) {
  console.warn('⚠️  Config not found, using defaults. Copy the template to create config.');
}

function resolveRoot() {
  let candidate = path.resolve(gmfRoot, '..');
  const maxLevels = 5;
  for (let i = 0; i < maxLevels; i++) {
    const parent = path.dirname(candidate);
    if (fs.existsSync(path.join(parent, '.git')) || fs.existsSync(path.join(parent, '.cursor'))) {
      candidate = parent;
    } else {
      break;
    }
  }
  return candidate;
}

const rootDir = process.env.GMF_WORKSPACE_ROOT ? path.resolve(process.env.GMF_WORKSPACE_ROOT) : resolveRoot();
const outputDir = path.join(rootDir, 'resources/VisualAppArchitectureDiagrams');
const serverRoot = path.resolve(rootDir, projectConfig.server?.root || 'server');
const serverDir = path.join(serverRoot, 'src');

// ============================================================================
// CONFIGURATION
// ============================================================================

const EXCLUDED = new Set([
  'node_modules', 'dist', 'build', '.git', '__tests__', '__mocks__',
  'tests', 'test', 'coverage', '.expo', 'android', 'ios', 'jest', 'e2e',
  'COMPONENT_TEMPLATES', '_COMPONENT_TEMPLATES',
]);

// Patterns to exclude (partial match)
const EXCLUDED_PATTERNS = ['test', '__tests__', 'Test', 'TEST'];

// Auto-generated and index files to exclude
const EXCLUDED_FILES = new Set([
  'index.ts', 'index.tsx', 'index.mts', 'index.js',
  'init-models.ts', 'init-models.js', 'init-models.d.ts',
  'graphql.tsx', 'types.ts', 'types.d.ts',
  'generated', 'codegen',
]);

const EXCLUDED_EXTENSIONS = new Set([
  '.test.ts', '.test.tsx', '.test.mts', '.spec.ts', '.spec.tsx', '.spec.mts',
  '.config.js', '.config.ts', '.md', '.lock', '.json', '.js', '.map',
  '.d.ts', // Type declaration files (auto-generated)
]);

const COLORS = {
  // Client colors
  views: '#FF6B6B',
  components: '#4ECDC4', 
  navigation: '#FFE66D',
  hooks: '#A8E6CF',
  API: '#7B68EE',
  contexts: '#DDA0DD',
  utils: '#45B7D1',
  assets: '#95E1D3',
  // Server colors
  graphql: '#FF6B6B',
  models: '#7B68EE',
  migrations: '#45B7D1',
  config: '#FFE66D',
  middleware: '#DDA0DD',
  services: '#A8E6CF',
  // GraphQL operation colors
  Query: '#4ECDC4',
  Mutation: '#FF6B6B',
  Subscription: '#FFE66D',
  Type: '#7B68EE',
  Input: '#45B7D1',
  Enum: '#DDA0DD',
  // Structure colors
  client: '#FF6B6B',
  server: '#7B68EE',
  default: '#6C757D',
};

const clientRoot = path.resolve(rootDir, projectConfig.client?.root || 'client');

const TARGETS = {
  client: {
    rootPath: path.join(clientRoot, 'src'),
    title: 'Client Architecture',
  },
  server: {
    rootPath: serverRoot,
    title: 'Server Architecture',
    includeOnly: ['src', 'database'],
  },
  overview: {
    rootPath: rootDir,
    title: 'Full Stack Architecture',
    includeOnly: ['client', 'server'],
  },
};

// ============================================================================
// FILE SYSTEM SCANNING
// ============================================================================

/**
 * Strip file extension from name for cleaner labels
 * Handles multiple/double extensions (e.g., file.tsx.tsx -> file)
 */
function stripExtension(filename) {
  let result = filename;
  // Keep stripping extensions until no more match
  let prevResult;
  do {
    prevResult = result;
    result = result
      .replace(/\.(tsx?|jsx?|mts|mjs|css|scss)$/, '')
      .replace(/\.(test|spec|styles|config)$/, '');
  } while (result !== prevResult);
  return result;
}

function scanDirectory(dirPath, depth = 0, maxDepth = 6, includeOnly = null) {
  if (depth > maxDepth) return null;
  
  const name = path.basename(dirPath);
  if (EXCLUDED.has(name) || name.startsWith('.')) return null;
  
  // Check for partial pattern matches (test, __tests__, etc.)
  for (const pattern of EXCLUDED_PATTERNS) {
    if (name.includes(pattern)) return null;
  }
  
  let stats;
  try {
    stats = fs.statSync(dirPath);
  } catch (e) {
    return null;
  }
  
  if (stats.isFile()) {
    // Check excluded file names
    if (EXCLUDED_FILES.has(name)) return null;
    
    // Check excluded extensions
    for (const ext of EXCLUDED_EXTENSIONS) {
      if (dirPath.endsWith(ext)) return null;
    }
    const ext = path.extname(name);
    const displayName = stripExtension(name);
    return { name: displayName, value: Math.max(stats.size, 100), type: 'file', ext };
  }
  
  if (stats.isDirectory()) {
    let items = fs.readdirSync(dirPath);
    if (depth === 0 && includeOnly) {
      items = items.filter(item => includeOnly.includes(item));
    }
    
    const children = [];
    for (const item of items) {
      const child = scanDirectory(path.join(dirPath, item), depth + 1, maxDepth, includeOnly);
      if (child) children.push(child);
    }
    
    if (children.length === 0) return null;
    
    // Sort children by value (size) descending for better layout
    children.sort((a, b) => (b.value || 0) - (a.value || 0));
    
    const value = children.reduce((sum, c) => sum + (c.value || 0), 0);
    return { name, children, value, type: 'directory' };
  }
  
  return null;
}

function getColor(name) {
  const lowerName = name.toLowerCase();
  for (const [key, color] of Object.entries(COLORS)) {
    if (lowerName.includes(key.toLowerCase())) return color;
  }
  return COLORS.default;
}

// ============================================================================
// 1. TREEMAP (SQUARE) - Improved Squarified Layout
// ============================================================================

function squarify(children, x, y, width, height) {
  if (!children || children.length === 0) return;
  
  const total = children.reduce((sum, c) => sum + (c.value || 1), 0);
  
  // Use squarified algorithm for better aspect ratios
  let remaining = [...children];
  let currentX = x, currentY = y;
  let remainingWidth = width, remainingHeight = height;
  
  while (remaining.length > 0) {
    const isWide = remainingWidth >= remainingHeight;
    const side = isWide ? remainingHeight : remainingWidth;
    
    // Find optimal row
    const row = [];
    let rowTotal = 0;
    const remainingTotal = remaining.reduce((s, c) => s + (c.value || 1), 0);
    
    for (const child of remaining) {
      const childValue = child.value || 1;
      const testTotal = rowTotal + childValue;
      const testRatio = worst(row.concat([child]), side, testTotal, remainingTotal, remainingWidth, remainingHeight);
      const currentRatio = row.length > 0 ? worst(row, side, rowTotal, remainingTotal, remainingWidth, remainingHeight) : Infinity;
      
      if (testRatio <= currentRatio || row.length === 0) {
        row.push(child);
        rowTotal = testTotal;
      } else {
        break;
      }
    }
    
    // Layout the row
    const rowRatio = rowTotal / remainingTotal;
    const rowSize = isWide ? remainingWidth * rowRatio : remainingHeight * rowRatio;
    
    let offset = 0;
    for (const child of row) {
      const childRatio = (child.value || 1) / rowTotal;
      const childSize = (isWide ? remainingHeight : remainingWidth) * childRatio;
      
      if (isWide) {
        child.x = currentX;
        child.y = currentY + offset;
        child.width = rowSize;
        child.height = childSize;
      } else {
        child.x = currentX + offset;
        child.y = currentY;
        child.width = childSize;
        child.height = rowSize;
      }
      
      offset += childSize;
      
      // Recursively layout children
      if (child.children) {
        squarify(child.children, child.x + 2, child.y + 2, child.width - 4, child.height - 4);
      }
    }
    
    // Update remaining area
    if (isWide) {
      currentX += rowSize;
      remainingWidth -= rowSize;
    } else {
      currentY += rowSize;
      remainingHeight -= rowSize;
    }
    
    remaining = remaining.slice(row.length);
  }
}

function worst(row, side, rowTotal, total, width, height) {
  if (row.length === 0) return Infinity;
  const s = side * rowTotal / total;
  let max = 0, min = Infinity;
  for (const r of row) {
    const v = (r.value || 1) / rowTotal * side;
    max = Math.max(max, v);
    min = Math.min(min, v);
  }
  return Math.max(s * s / (max * max), (min * min) / (s * s));
}

function generateTreemap(tree, title) {
  const width = 900, height = 700, padding = 3;
  
  // Clone tree and run layout
  const layoutTree = JSON.parse(JSON.stringify(tree));
  layoutTree.x = 0;
  layoutTree.y = 0;
  layoutTree.width = width;
  layoutTree.height = height;
  
  if (layoutTree.children) {
    squarify(layoutTree.children, padding, padding, width - padding * 2, height - padding * 2);
  }
  
  // Collect all nodes with positions
  const nodes = [];
  function collectNodes(node, depth = 0) {
    node.depth = depth;
    if (node.x !== undefined) nodes.push(node);
    if (node.children) node.children.forEach(c => collectNodes(c, depth + 1));
  }
  collectNodes(layoutTree);
  
  // Generate SVG rectangles
  const rects = nodes
    .filter(n => n.width > 2 && n.height > 2)
    .map(node => {
      const color = getColor(node.name);
      const opacity = node.type === 'directory' ? 0.85 : 0.65;
      const strokeWidth = node.depth <= 1 ? 2 : 1;
      
      // Determine if label should be vertical (narrow box) or horizontal
      const isNarrow = node.width < node.height * 0.6;
      const availableSpace = isNarrow ? node.height : node.width;
      const charWidth = 0.6;
      const maxFontSize = isNarrow
        ? Math.min(node.width * 0.8, 12)
        : Math.min(12, availableSpace / (node.name.length * charWidth));
      const fontSize = Math.max(6, Math.min(maxFontSize, 12));
      
      // Only show label if font size is readable and box has enough space
      const minDimension = Math.min(node.width, node.height);
      const showLabel = fontSize >= 6 && minDimension >= 12;
      
      const cx = node.x + node.width / 2;
      const cy = node.y + node.height / 2;
      
      // Generate label with rotation for narrow boxes
      let labelElement = '';
      if (showLabel) {
        if (isNarrow) {
          labelElement = `<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="middle" 
            fill="white" font-family="system-ui, sans-serif" font-size="${fontSize}" 
            font-weight="${node.type === 'directory' ? 600 : 400}"
            transform="rotate(90, ${cx}, ${cy})">${node.name}</text>`;
        } else {
          labelElement = `<text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="middle" 
            fill="white" font-family="system-ui, sans-serif" font-size="${fontSize}" 
            font-weight="${node.type === 'directory' ? 600 : 400}">${node.name}</text>`;
        }
      }
      
      return `
    <g class="node" data-name="${node.name}">
      <rect x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}"
        fill="${color}" fill-opacity="${opacity}" stroke="#0f0f23" stroke-width="${strokeWidth}" rx="4"/>
      ${labelElement}
    </g>`;
    }).join('\n');
  
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height + 50}" width="${width}" height="${height + 50}">
  <rect width="100%" height="100%" fill="#0f0f23"/>
  <text x="${width/2}" y="30" text-anchor="middle" fill="#e0e0e0" font-family="system-ui, sans-serif" font-size="18" font-weight="600">${title}</text>
  <g transform="translate(0, 45)">${rects}</g>
</svg>`;
}

// ============================================================================
// 2. SUNBURST (CIRCULAR)
// ============================================================================

function generateSunburst(tree, title) {
  const width = 800, height = 800;
  const centerX = width / 2, centerY = height / 2;
  const maxRadius = Math.min(width, height) / 2 - 40;
  
  // Calculate angles for each node
  function calculateAngles(node, startAngle = 0, endAngle = 2 * Math.PI, depth = 0) {
    node.startAngle = startAngle;
    node.endAngle = endAngle;
    node.depth = depth;
    
    if (!node.children) return;
    
    const total = node.children.reduce((sum, c) => sum + (c.value || 1), 0);
    let currentAngle = startAngle;
    
    for (const child of node.children) {
      const childAngle = (endAngle - startAngle) * ((child.value || 1) / total);
      calculateAngles(child, currentAngle, currentAngle + childAngle, depth + 1);
      currentAngle += childAngle;
    }
  }
  
  calculateAngles(tree);
  
  // Get max depth
  let maxDepth = 0;
  function getMaxDepth(node) {
    maxDepth = Math.max(maxDepth, node.depth);
    if (node.children) node.children.forEach(getMaxDepth);
  }
  getMaxDepth(tree);
  
  const ringWidth = maxRadius / (maxDepth + 1);
  
  // Collect all nodes
  const nodes = [];
  function collectNodes(node) {
    nodes.push(node);
    if (node.children) node.children.forEach(collectNodes);
  }
  collectNodes(tree);
  
  // Generate arcs
  const arcs = nodes.filter(n => n.depth > 0).map(node => {
    const innerRadius = node.depth * ringWidth;
    const outerRadius = (node.depth + 1) * ringWidth - 2;
    const color = getColor(node.name);
    
    // Calculate arc path
    const startX1 = centerX + innerRadius * Math.cos(node.startAngle - Math.PI/2);
    const startY1 = centerY + innerRadius * Math.sin(node.startAngle - Math.PI/2);
    const endX1 = centerX + innerRadius * Math.cos(node.endAngle - Math.PI/2);
    const endY1 = centerY + innerRadius * Math.sin(node.endAngle - Math.PI/2);
    const startX2 = centerX + outerRadius * Math.cos(node.startAngle - Math.PI/2);
    const startY2 = centerY + outerRadius * Math.sin(node.startAngle - Math.PI/2);
    const endX2 = centerX + outerRadius * Math.cos(node.endAngle - Math.PI/2);
    const endY2 = centerY + outerRadius * Math.sin(node.endAngle - Math.PI/2);
    
    const largeArc = node.endAngle - node.startAngle > Math.PI ? 1 : 0;
    
    const d = `M ${startX1} ${startY1} 
               A ${innerRadius} ${innerRadius} 0 ${largeArc} 1 ${endX1} ${endY1}
               L ${endX2} ${endY2}
               A ${outerRadius} ${outerRadius} 0 ${largeArc} 0 ${startX2} ${startY2}
               Z`;
    
    // Calculate label position
    const midAngle = (node.startAngle + node.endAngle) / 2 - Math.PI/2;
    const labelRadius = (innerRadius + outerRadius) / 2;
    const labelX = centerX + labelRadius * Math.cos(midAngle);
    const labelY = centerY + labelRadius * Math.sin(midAngle);
    const arcLength = (node.endAngle - node.startAngle) * labelRadius;
    const showLabel = arcLength > 30 && node.name.length < 15;
    const rotate = midAngle * 180 / Math.PI;
    const flipText = rotate > 90 || rotate < -90;
    
    return `
    <g class="arc">
      <path d="${d}" fill="${color}" fill-opacity="0.8" stroke="#0f0f23" stroke-width="1"/>
      ${showLabel ? `<text x="${labelX}" y="${labelY}" text-anchor="middle" dominant-baseline="middle"
        fill="white" font-family="system-ui, sans-serif" font-size="9" font-weight="500"
        transform="rotate(${flipText ? rotate + 180 : rotate}, ${labelX}, ${labelY})">${node.name}</text>` : ''}
    </g>`;
  }).join('\n');
  
  // Center circle with root name
  const centerCircle = `
    <circle cx="${centerX}" cy="${centerY}" r="${ringWidth - 5}" fill="#1a1a2e" stroke="#4ECDC4" stroke-width="2"/>
    <text x="${centerX}" y="${centerY}" text-anchor="middle" dominant-baseline="middle" 
      fill="#4ECDC4" font-family="system-ui, sans-serif" font-size="14" font-weight="600">${tree.name}</text>`;
  
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height + 50}" width="${width}" height="${height + 50}">
  <rect width="100%" height="100%" fill="#0f0f23"/>
  <text x="${width/2}" y="30" text-anchor="middle" fill="#e0e0e0" font-family="system-ui, sans-serif" font-size="18" font-weight="600">${title}</text>
  <g transform="translate(0, 25)">${arcs}${centerCircle}</g>
</svg>`;
}

// ============================================================================
// 3. TREE (DENDROGRAM)
// ============================================================================

function generateTree(tree, title) {
  const width = 1200, nodeHeight = 22, padding = 40;
  
  // Calculate positions
  let y = 0;
  function layoutTree(node, depth = 0) {
    node.depth = depth;
    node.x = depth * 180 + padding;
    
    if (!node.children || node.children.length === 0) {
      node.y = y;
      y += nodeHeight;
      return;
    }
    
    for (const child of node.children) {
      layoutTree(child, depth + 1);
    }
    
    // Center parent between first and last child
    node.y = (node.children[0].y + node.children[node.children.length - 1].y) / 2;
  }
  
  layoutTree(tree);
  const height = y + padding * 2;
  
  // Collect nodes and links
  const nodes = [], links = [];
  function collect(node) {
    nodes.push(node);
    if (node.children) {
      for (const child of node.children) {
        links.push({ source: node, target: child });
        collect(child);
      }
    }
  }
  collect(tree);
  
  // Generate links (curved)
  const linkPaths = links.map(link => {
    const midX = (link.source.x + link.target.x) / 2;
    return `<path d="M ${link.source.x + 80} ${link.source.y + padding} 
                     C ${midX} ${link.source.y + padding}, 
                       ${midX} ${link.target.y + padding}, 
                       ${link.target.x} ${link.target.y + padding}"
      fill="none" stroke="#4a4a6a" stroke-width="1.5" stroke-opacity="0.6"/>`;
  }).join('\n');
  
  // Generate nodes
  const nodeElements = nodes.map(node => {
    const color = getColor(node.name);
    const isDir = node.type === 'directory';
    const rectWidth = Math.min(160, node.name.length * 8 + 20);
    
    return `
    <g class="tree-node" transform="translate(${node.x}, ${node.y + padding})">
      <rect x="0" y="-10" width="${rectWidth}" height="20" rx="4"
        fill="${color}" fill-opacity="${isDir ? 0.9 : 0.7}" stroke="#0f0f23" stroke-width="1"/>
      <text x="8" y="4" fill="white" font-family="system-ui, sans-serif" 
        font-size="11" font-weight="${isDir ? 600 : 400}">${node.name}</text>
    </g>`;
  }).join('\n');
  
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height + 50}" width="${width}" height="${height + 50}">
  <rect width="100%" height="100%" fill="#0f0f23"/>
  <text x="${width/2}" y="30" text-anchor="middle" fill="#e0e0e0" font-family="system-ui, sans-serif" font-size="18" font-weight="600">${title}</text>
  <g transform="translate(0, 20)">${linkPaths}${nodeElements}</g>
</svg>`;
}

// ============================================================================
// 4. BUBBLE PACK (Circle Packing) - Full Labels
// ============================================================================

function generateBubblePack(tree, title) {
  const width = 1200, height = 900;
  
  // Calculate hierarchy values
  function calcValue(node) {
    if (!node.children) {
      node.value = node.value || 100;
      return node.value;
    }
    node.value = node.children.reduce((sum, c) => sum + calcValue(c), 0);
    return node.value;
  }
  calcValue(tree);
  
  // Flatten tree to get all leaf nodes and directories
  const allNodes = [];
  function flatten(node, depth = 0, parentX = 0, parentY = 0) {
    node.depth = depth;
    allNodes.push(node);
    if (node.children) {
      node.children.forEach(c => flatten(c, depth + 1, parentX, parentY));
    }
  }
  flatten(tree);
  
  // Separate directories and files
  const directories = allNodes.filter(n => n.type === 'directory' && n.depth <= 2);
  const files = allNodes.filter(n => n.type === 'file');
  
  // Group files by their parent directory (depth 1 or 2)
  const filesByDir = {};
  function getParentDir(node) {
    // Find parent directory name from path or use root
    return node.parentName || 'root';
  }
  
  // Assign parent names during flatten
  function assignParents(node, parentName = 'root') {
    node.parentName = parentName;
    if (node.children) {
      node.children.forEach(c => assignParents(c, node.name));
    }
  }
  assignParents(tree);
  
  // Re-flatten with parent info
  allNodes.length = 0;
  flatten(tree);
  
  // Layout: Group directories in a grid, files within each directory
  const topDirs = allNodes.filter(n => n.type === 'directory' && n.depth === 1);
  const gridCols = Math.ceil(Math.sqrt(topDirs.length));
  const gridRows = Math.ceil(topDirs.length / gridCols);
  const cellWidth = (width - 100) / gridCols;
  const cellHeight = (height - 100) / gridRows;
  
  // Position top-level directories in grid
  topDirs.forEach((dir, i) => {
    const col = i % gridCols;
    const row = Math.floor(i / gridCols);
    dir.x = 80 + col * cellWidth + cellWidth / 2;
    dir.y = 80 + row * cellHeight + cellHeight / 2;
    dir.r = Math.min(cellWidth, cellHeight) / 2 - 20;
  });
  
  // Position files within their parent directories
  allNodes.filter(n => n.type === 'file').forEach(file => {
    const parent = topDirs.find(d => d.name === file.parentName) || 
                   allNodes.find(d => d.name === file.parentName && d.type === 'directory');
    if (parent && parent.x !== undefined) {
      // Distribute files in a circle around parent center
      const siblings = allNodes.filter(n => n.parentName === file.parentName && n.type === 'file');
      const idx = siblings.indexOf(file);
      const total = siblings.length;
      const angle = (idx / total) * 2 * Math.PI - Math.PI / 2;
      const distanceFromCenter = parent.r * 0.5;
      file.x = parent.x + distanceFromCenter * Math.cos(angle);
      file.y = parent.y + distanceFromCenter * Math.sin(angle);
      file.r = Math.min(25, Math.max(12, Math.sqrt(file.value || 100) / 3));
    } else {
      // Fallback position
      file.x = width / 2;
      file.y = height / 2;
      file.r = 15;
    }
  });
  
  // Position sub-directories
  allNodes.filter(n => n.type === 'directory' && n.depth === 2).forEach(subDir => {
    const parent = topDirs.find(d => d.name === subDir.parentName);
    if (parent && parent.x !== undefined) {
      const siblings = allNodes.filter(n => n.parentName === subDir.parentName && n.type === 'directory' && n.depth === 2);
      const idx = siblings.indexOf(subDir);
      const total = siblings.length;
      const angle = (idx / total) * 2 * Math.PI - Math.PI / 2;
      subDir.x = parent.x + parent.r * 0.6 * Math.cos(angle);
      subDir.y = parent.y + parent.r * 0.6 * Math.sin(angle);
      subDir.r = parent.r * 0.3;
    }
  });
  
  // Generate SVG - directories as background circles, files as labeled circles
  const dirCircles = topDirs.map(node => {
    const color = getColor(node.name);
    return `
    <g class="dir-bubble">
      <circle cx="${node.x}" cy="${node.y}" r="${node.r}" 
        fill="${color}" fill-opacity="0.1" stroke="${color}" stroke-width="2" stroke-opacity="0.4"/>
      <text x="${node.x}" y="${node.y - node.r - 8}" text-anchor="middle" 
        fill="${color}" font-family="system-ui, sans-serif" font-size="14" font-weight="700">${node.name}</text>
    </g>`;
  }).join('\n');
  
  const fileCircles = allNodes.filter(n => n.type === 'file' && n.x !== undefined).map(node => {
    const color = getColor(node.name);
    const fontSize = Math.min(10, Math.max(6, node.r * 0.4));
    
    return `
    <g class="file-bubble" data-name="${node.name}">
      <circle cx="${node.x}" cy="${node.y}" r="${node.r}" 
        fill="${color}" fill-opacity="0.8" stroke="white" stroke-width="1"/>
      <text x="${node.x}" y="${node.y}" text-anchor="middle" dominant-baseline="middle" 
        fill="white" font-family="system-ui, sans-serif" font-size="${fontSize}" font-weight="500"
        stroke="#00000033" stroke-width="0.5">${node.name}</text>
    </g>`;
  }).join('\n');
  
  // Color legend
  const legendColors = [
    { label: 'TypeScript', color: '#0060ac' },
    { label: 'Views', color: '#FF6B6B' },
    { label: 'Components', color: '#4ECDC4' },
    { label: 'Hooks', color: '#A8E6CF' },
  ];
  
  const legend = legendColors.map((item, i) => `
    <g transform="translate(${width - 120}, ${height - 100 + i * 20})">
      <circle r="8" fill="${item.color}" fill-opacity="0.8"/>
      <text x="16" y="4" font-size="11" fill="#4b5563" font-family="system-ui, sans-serif">${item.label}</text>
    </g>`).join('');
  
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  <rect width="100%" height="100%" fill="#fafafa"/>
  <text x="${width/2}" y="30" text-anchor="middle" fill="#1f2937" font-family="system-ui, sans-serif" font-size="18" font-weight="600">${title}</text>
  ${dirCircles}
  ${fileCircles}
  ${legend}
</svg>`;
}

// ============================================================================
// 5. API TREE (GraphQL Query/Mutation Endpoints)
// ============================================================================

function parseGraphQLOperations() {
  const graphqlDir = path.join(serverDir, 'graphql');
  const operations = { queries: [], mutations: [], types: [] };
  
  if (!fs.existsSync(graphqlDir)) return operations;
  
  const domains = fs.readdirSync(graphqlDir).filter(d => {
    const p = path.join(graphqlDir, d);
    return fs.statSync(p).isDirectory() && !d.startsWith('_');
  });
  
  for (const domain of domains) {
    // Parse queries
    const queriesPath = path.join(graphqlDir, domain, 'queries.mts');
    if (fs.existsSync(queriesPath)) {
      const content = fs.readFileSync(queriesPath, 'utf8');
      const matches = content.matchAll(/(\w+)(?:\([^)]*\))?\s*:\s*([^\n]+)/g);
      for (const match of matches) {
        if (!match[1].startsWith('#')) {
          operations.queries.push({
            name: match[1],
            returnType: match[2].trim().replace(/!/g, '').replace(/[\[\]]/g, ''),
            domain,
          });
        }
      }
    }
    
    // Parse mutations
    const mutationsPath = path.join(graphqlDir, domain, 'mutations.mts');
    if (fs.existsSync(mutationsPath)) {
      const content = fs.readFileSync(mutationsPath, 'utf8');
      const matches = content.matchAll(/(\w+)(?:\([^)]*\))?\s*:\s*([^\n]+)/g);
      for (const match of matches) {
        if (!match[1].startsWith('#')) {
          operations.mutations.push({
            name: match[1],
            returnType: match[2].trim().replace(/!/g, '').replace(/[\[\]]/g, ''),
            domain,
          });
        }
      }
    }
    
    // Parse types
    const typesPath = path.join(graphqlDir, domain, 'types.mts');
    if (fs.existsSync(typesPath)) {
      const content = fs.readFileSync(typesPath, 'utf8');
      const typeMatches = content.matchAll(/type\s+(\w+)\s*\{/g);
      for (const match of typeMatches) {
        operations.types.push({ name: match[1], domain });
      }
    }
  }
  
  return operations;
}

function generateAPITree() {
  const ops = parseGraphQLOperations();
  const width = 1400, padding = 50;
  const colWidth = 400;
  
  // Group by domain
  const queryDomains = {};
  const mutationDomains = {};
  
  for (const q of ops.queries) {
    if (!queryDomains[q.domain]) queryDomains[q.domain] = [];
    queryDomains[q.domain].push(q);
  }
  
  for (const m of ops.mutations) {
    if (!mutationDomains[m.domain]) mutationDomains[m.domain] = [];
    mutationDomains[m.domain].push(m);
  }
  
  // Calculate height
  const maxQueries = Object.values(queryDomains).reduce((sum, arr) => sum + arr.length + 1, 0);
  const maxMutations = Object.values(mutationDomains).reduce((sum, arr) => sum + arr.length + 1, 0);
  const height = Math.max(maxQueries, maxMutations) * 24 + 150;
  
  // Generate Query column
  let yQ = 80;
  let querySvg = `<text x="${padding + colWidth/2}" y="60" text-anchor="middle" fill="${COLORS.Query}" 
    font-family="system-ui, sans-serif" font-size="16" font-weight="700">QUERIES</text>`;
  
  for (const [domain, queries] of Object.entries(queryDomains)) {
    querySvg += `<text x="${padding + 10}" y="${yQ}" fill="#a0a0a0" font-family="system-ui, sans-serif" 
      font-size="11" font-weight="600">${domain.toUpperCase()}</text>`;
    yQ += 20;
    
    for (const q of queries) {
      querySvg += `
        <g transform="translate(${padding + 20}, ${yQ})">
          <rect x="0" y="-12" width="${Math.min(350, q.name.length * 7 + 20)}" height="18" rx="3"
            fill="${COLORS.Query}" fill-opacity="0.2" stroke="${COLORS.Query}" stroke-width="1"/>
          <text x="8" y="2" fill="#e0e0e0" font-family="monospace" font-size="10">${q.name}</text>
          <text x="${Math.min(350, q.name.length * 7 + 30)}" y="2" fill="#7B68EE" font-family="monospace" font-size="9">→ ${q.returnType}</text>
        </g>`;
      yQ += 22;
    }
    yQ += 10;
  }
  
  // Generate Mutation column
  let yM = 80;
  let mutationSvg = `<text x="${padding + colWidth + colWidth/2}" y="60" text-anchor="middle" fill="${COLORS.Mutation}" 
    font-family="system-ui, sans-serif" font-size="16" font-weight="700">MUTATIONS</text>`;
  
  for (const [domain, mutations] of Object.entries(mutationDomains)) {
    mutationSvg += `<text x="${padding + colWidth + 10}" y="${yM}" fill="#a0a0a0" font-family="system-ui, sans-serif" 
      font-size="11" font-weight="600">${domain.toUpperCase()}</text>`;
    yM += 20;
    
    for (const m of mutations) {
      mutationSvg += `
        <g transform="translate(${padding + colWidth + 20}, ${yM})">
          <rect x="0" y="-12" width="${Math.min(350, m.name.length * 7 + 20)}" height="18" rx="3"
            fill="${COLORS.Mutation}" fill-opacity="0.2" stroke="${COLORS.Mutation}" stroke-width="1"/>
          <text x="8" y="2" fill="#e0e0e0" font-family="monospace" font-size="10">${m.name}</text>
          <text x="${Math.min(350, m.name.length * 7 + 30)}" y="2" fill="#7B68EE" font-family="monospace" font-size="9">→ ${m.returnType}</text>
        </g>`;
      yM += 22;
    }
    yM += 10;
  }
  
  // Generate Types column
  let yT = 80;
  const typeDomains = {};
  for (const t of ops.types) {
    if (!typeDomains[t.domain]) typeDomains[t.domain] = [];
    typeDomains[t.domain].push(t);
  }
  
  let typesSvg = `<text x="${padding + colWidth * 2 + colWidth/2}" y="60" text-anchor="middle" fill="${COLORS.Type}" 
    font-family="system-ui, sans-serif" font-size="16" font-weight="700">TYPES</text>`;
  
  for (const [domain, types] of Object.entries(typeDomains)) {
    typesSvg += `<text x="${padding + colWidth * 2 + 10}" y="${yT}" fill="#a0a0a0" font-family="system-ui, sans-serif" 
      font-size="11" font-weight="600">${domain.toUpperCase()}</text>`;
    yT += 20;
    
    for (const t of types) {
      typesSvg += `
        <g transform="translate(${padding + colWidth * 2 + 20}, ${yT})">
          <rect x="0" y="-12" width="${Math.min(200, t.name.length * 8 + 16)}" height="18" rx="3"
            fill="${COLORS.Type}" fill-opacity="0.3" stroke="${COLORS.Type}" stroke-width="1"/>
          <text x="8" y="2" fill="#e0e0e0" font-family="monospace" font-size="10">${t.name}</text>
        </g>`;
      yT += 22;
    }
    yT += 10;
  }
  
  const finalHeight = Math.max(yQ, yM, yT) + 50;
  
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${finalHeight}" width="${width}" height="${finalHeight}">
  <rect width="100%" height="100%" fill="#0f0f23"/>
  <text x="${width/2}" y="30" text-anchor="middle" fill="#e0e0e0" font-family="system-ui, sans-serif" font-size="20" font-weight="600">
    GraphQL API Endpoints
  </text>
  
  <!-- Column dividers -->
  <line x1="${padding + colWidth - 10}" y1="50" x2="${padding + colWidth - 10}" y2="${finalHeight - 20}" stroke="#2a2a4a" stroke-width="1"/>
  <line x1="${padding + colWidth * 2 - 10}" y1="50" x2="${padding + colWidth * 2 - 10}" y2="${finalHeight - 20}" stroke="#2a2a4a" stroke-width="1"/>
  
  ${querySvg}
  ${mutationSvg}
  ${typesSvg}
</svg>`;
}

// ============================================================================
// MAIN EXECUTION
// ============================================================================

function main() {
  console.log('📊 Comprehensive Diagram Generator\n');
  console.log('=' .repeat(50));
  
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  
  // Generate all diagram types for each target
  for (const [name, config] of Object.entries(TARGETS)) {
    console.log(`\n📁 ${name.toUpperCase()}`);
    
    if (!fs.existsSync(config.rootPath)) {
      console.log(`   ⚠️  Path not found: ${config.rootPath}`);
      continue;
    }
    
    const tree = scanDirectory(config.rootPath, 0, 5, config.includeOnly);
    if (!tree) {
      console.log(`   ⚠️  No files found`);
      continue;
    }
    
    // 1. Treemap
    const treemap = generateTreemap(tree, `${config.title} - Treemap`);
    fs.writeFileSync(path.join(outputDir, `${name}-treemap.svg`), treemap);
    console.log(`   ✅ ${name}-treemap.svg`);
    
    // 2. Sunburst
    const sunburst = generateSunburst(tree, `${config.title} - Sunburst`);
    fs.writeFileSync(path.join(outputDir, `${name}-sunburst.svg`), sunburst);
    console.log(`   ✅ ${name}-sunburst.svg`);
    
    // 3. Tree (only for client and server, overview would be too large)
    if (name !== 'overview') {
      const treeD = generateTree(tree, `${config.title} - Tree`);
      fs.writeFileSync(path.join(outputDir, `${name}-tree.svg`), treeD);
      console.log(`   ✅ ${name}-tree.svg`);
    }
    
    // 4. Bubble Pack (circle packing with full labels)
    const bubble = generateBubblePack(tree, `${config.title} - Bubble Pack`);
    fs.writeFileSync(path.join(outputDir, `${name}-bubble.svg`), bubble);
    console.log(`   ✅ ${name}-bubble.svg`);
  }
  
  // 4. API Tree (GraphQL endpoints)
  console.log(`\n🔌 API ENDPOINTS`);
  const apiTree = generateAPITree();
  fs.writeFileSync(path.join(outputDir, 'api-endpoints.svg'), apiTree);
  console.log(`   ✅ api-endpoints.svg`);
  
  console.log('\n' + '='.repeat(50));
  console.log('✨ All diagrams generated!');
  console.log(`📁 Output: ${outputDir}`);
}

main();
