#!/usr/bin/env node
/**
 * Generate Square Treemap Diagrams for Client and Server
 *
 * Creates SVG treemap visualizations of the folder structure.
 *
 * Usage: node resources/scripts/generate-treemap-diagram.mjs
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const gmfRoot = path.resolve(__dirname, "..");
const configFilePath = path.join(gmfRoot, "gql-mcp-fullstack-code-designer.config.json");

let projectCfg = {};
try {
  projectCfg = JSON.parse(fs.readFileSync(configFilePath, "utf8"));
} catch (e) { /* config not found, use defaults */ }

function resolveProjectRoot() {
  let candidate = path.resolve(gmfRoot, "..");
  for (let i = 0; i < 5; i++) {
    const parent = path.dirname(candidate);
    if (fs.existsSync(path.join(parent, ".git")) || fs.existsSync(path.join(parent, ".cursor"))) {
      candidate = parent;
    } else break;
  }
  return candidate;
}

const rootDir = process.env.GMF_WORKSPACE_ROOT ? path.resolve(process.env.GMF_WORKSPACE_ROOT) : resolveProjectRoot();
const outputDir = path.join(
  rootDir,
  "resources/VisualAppArchitectureDiagrams/ToUpdate"
);

// File type colors (consistent across client/server)
const FILE_TYPE_COLORS = {
  tsx: "#61DAFB", // React components - React blue
  ts: "#3178C6", // TypeScript - TS blue
  mts: "#3178C6", // TypeScript modules - TS blue
  jsx: "#61DAFB", // JSX - React blue
  js: "#F7DF1E", // JavaScript - JS yellow
  mjs: "#F7DF1E", // JavaScript modules - JS yellow
  css: "#264DE4", // CSS - CSS blue
  scss: "#CC6699", // SCSS - Sass pink
  other: "#6C757D", // Other files - gray
};

// Configuration
const clientRootResolved = path.resolve(rootDir, projectCfg.client?.root || "client");
const serverRootResolved = path.resolve(rootDir, projectCfg.server?.root || "server");

const CONFIGS = {
  client: {
    rootPath: path.join(clientRootResolved, "src"),
    outputFile: "client-treemap.svg",
    title: "Client Architecture",
    folderColors: {
      views: "#FF6B6B",
      components: "#4ECDC4",
      navigation: "#FFE66D",
      hooks: "#A8E6CF",
      API: "#7B68EE",
      contexts: "#DDA0DD",
      utils: "#45B7D1",
      assets: "#95E1D3",
      default: "#6C757D",
    },
  },
  server: {
    rootPath: path.join(serverRootResolved, "src"),
    outputFile: "server-treemap.svg",
    title: "Server Architecture",
    folderColors: {
      graphql: "#FF6B6B",
      models: "#7B68EE",
      config: "#FFE66D",
      utils: "#4ECDC4",
      middleware: "#DDA0DD",
      services: "#A8E6CF",
      types: "#45B7D1",
      default: "#6C757D",
    },
  },
  overview: {
    rootPath: rootDir,
    outputFile: "overview-treemap.svg",
    title: "Full Stack Architecture",
    folderColors: {
      client: "#FF6B6B",
      server: "#7B68EE",
      src: "#4ECDC4",
      graphql: "#45B7D1",
      views: "#DDA0DD",
      models: "#A8E6CF",
      navigation: "#FFE66D",
      default: "#6C757D",
    },
    includeOnly: ["client", "server"],
  },
};

// Exclusions
const EXCLUDED = new Set([
  "node_modules",
  "dist",
  "build",
  ".git",
  "__tests__",
  "__mocks__",
  "mocks",
  "mock",
  "tests",
  "test",
  "coverage",
  ".expo",
  "android",
  "ios",
  "jest",
  "e2e",
  "generated", // exclude generated folders
  "_COMPONENT_TEMPLATES", // template folder - not real components
  "COMPONENT_TEMPLATES",
]);

const EXCLUDED_EXTENSIONS = new Set([
  ".test.ts",
  ".test.tsx",
  ".test.mts",
  ".spec.ts",
  ".spec.tsx",
  ".spec.mts",
  ".config.js",
  ".config.ts",
  ".md",
  ".lock",
  ".json",
  ".snap",
]);

// Files to completely exclude (auto-generated, index files, resolvers, non-functional)
const EXCLUDED_FILES = new Set([
  "graphql.tsx",
  "index.ts",
  "index.tsx",
  "index.js",
  "index.mts",
  "init-models.ts", // auto-generated model init
]);

// File patterns to exclude (resolvers, mocks, etc.)
const EXCLUDED_PATTERNS = [
  /resolver\.mts$/i,
  /resolvers\.mts$/i,
  /\.d\.ts$/, // type declaration files
  /\.map$/, // source maps
  /\.snap$/, // snapshots
  /mock/i, // any file with "mock" in the name (case-insensitive)
];

/**
 * Strip file extension from name
 * Handles multiple/double extensions (e.g., file.tsx.tsx -> file)
 */
function stripExtension(filename) {
  let result = filename;
  // Keep stripping extensions until no more match
  let prevResult;
  do {
    prevResult = result;
    result = result
      .replace(/\.(tsx?|jsx?|mts|mjs|css|scss)$/, "")
      .replace(/\.(test|spec|styles|config)$/, "");
  } while (result !== prevResult);
  return result;
}

/**
 * Get file extension for color coding
 */
function getExtension(filename) {
  const match = filename.match(/\.(tsx?|jsx?|mts|mjs|css|scss)$/);
  return match ? match[1] : "other";
}

/**
 * Scan directory and build tree structure
 */
function scanDirectory(dirPath, depth = 0, maxDepth = 5, includeOnly = null) {
  if (depth > maxDepth) return null;

  const name = path.basename(dirPath);
  if (EXCLUDED.has(name) || name.startsWith(".")) return null;

  // At depth 0, filter to only included directories if specified
  if (depth === 0 && includeOnly) {
    // This is handled in the directory reading below
  }

  let stats;
  try {
    stats = fs.statSync(dirPath);
  } catch (e) {
    return null;
  }

  if (stats.isFile()) {
    // Check excluded extensions
    for (const ext of EXCLUDED_EXTENSIONS) {
      if (dirPath.endsWith(ext)) return null;
    }

    // Check excluded files (case-insensitive)
    if (EXCLUDED_FILES.has(name.toLowerCase())) return null;

    // Check excluded patterns
    for (const pattern of EXCLUDED_PATTERNS) {
      if (pattern.test(name)) return null;
    }

    // Strip file extension for display
    const displayName = stripExtension(name);

    return {
      name: displayName,
      value: stats.size,
      type: "file",
      extension: getExtension(name), // Keep extension for color coding
    };
  }

  if (stats.isDirectory()) {
    const children = [];
    let items = fs.readdirSync(dirPath);

    // At root level, filter to only included directories if specified
    if (depth === 0 && includeOnly) {
      items = items.filter((item) => includeOnly.includes(item));
    }

    for (const item of items) {
      const child = scanDirectory(
        path.join(dirPath, item),
        depth + 1,
        maxDepth,
        includeOnly
      );
      if (child) children.push(child);
    }

    if (children.length === 0) return null;

    // Calculate total size
    const value = children.reduce((sum, c) => sum + (c.value || 0), 0);

    return {
      name,
      children,
      value,
      type: "directory",
    };
  }

  return null;
}

/**
 * Simple treemap layout algorithm
 */
function treemapLayout(node, x, y, width, height, depth = 0) {
  node.x = x;
  node.y = y;
  node.width = width;
  node.height = height;
  node.depth = depth;

  if (!node.children || node.children.length === 0) return;

  const totalValue = node.children.reduce((sum, c) => sum + (c.value || 1), 0);

  // Squarified treemap - simple slice-and-dice approach
  let currentX = x;
  let currentY = y;
  const isHorizontal = width >= height;

  for (const child of node.children) {
    const ratio = (child.value || 1) / totalValue;

    if (isHorizontal) {
      const childWidth = width * ratio;
      treemapLayout(child, currentX, y, childWidth, height, depth + 1);
      currentX += childWidth;
    } else {
      const childHeight = height * ratio;
      treemapLayout(child, x, currentY, width, childHeight, depth + 1);
      currentY += childHeight;
    }
  }
}

/**
 * Get color for a node based on its type and name
 */
function getColor(node, folderColorMap) {
  // For files, use file type color based on extension
  if (node.type === "file" && node.extension) {
    return FILE_TYPE_COLORS[node.extension] || FILE_TYPE_COLORS.other;
  }

  // For directories, use folder color
  const lowerName = node.name.toLowerCase();
  for (const [key, color] of Object.entries(folderColorMap)) {
    if (lowerName.includes(key.toLowerCase())) {
      return color;
    }
  }
  return folderColorMap.default;
}

/**
 * Generate SVG from treemap data
 */
function generateSVG(tree, config) {
  const width = 800;
  const height = 800;
  const padding = 2;
  const legendWidth = 180;

  // Run layout
  treemapLayout(tree, 0, 0, width, height);

  // Collect all nodes
  const nodes = [];
  function collectNodes(node) {
    nodes.push(node);
    if (node.children) {
      node.children.forEach(collectNodes);
    }
  }
  collectNodes(tree);

  // Generate rectangles
  const rects = nodes
    .filter((n) => n.width > 3 && n.height > 3)
    .map((node) => {
      const color = getColor(node, config.folderColors);
      const opacity = node.type === "directory" ? 0.85 : 0.7;
      const strokeWidth = node.depth === 1 ? 2 : 1;

      // Calculate label parameters
      const isNarrow = node.width < node.height * 0.6; // Use vertical text for narrow boxes
      const availableSpace = isNarrow ? node.height : node.width;
      const charWidth = 0.6; // Approximate character width ratio
      const maxFontSize = isNarrow
        ? Math.min(node.width * 0.8, 12) // Limited by box width for vertical text
        : Math.min(14, availableSpace / (node.name.length * charWidth));
      const fontSize = Math.max(5, Math.min(maxFontSize, 14)); // Clamp between 5 and 14

      // Only show label if font size is readable (>= 5px) and box has enough space
      const minDimension = Math.min(node.width, node.height);
      const showLabel = fontSize >= 5 && minDimension >= 8;

      // Center coordinates
      const cx = node.x + node.width / 2;
      const cy = node.y + node.height / 2;

      // Generate label with rotation for narrow boxes
      const labelElement = showLabel
        ? isNarrow
          ? `
      <text
        x="${cx}"
        y="${cy}"
        text-anchor="middle"
        dominant-baseline="middle"
        fill="white"
        font-family="Outfit, sans-serif"
        font-size="${fontSize}"
        font-weight="${node.type === "directory" ? 600 : 400}"
        transform="rotate(90, ${cx}, ${cy})"
      >${node.name}</text>
      `
          : `
      <text
        x="${cx}"
        y="${cy}"
        text-anchor="middle"
        dominant-baseline="middle"
        fill="white"
        font-family="Outfit, sans-serif"
        font-size="${fontSize}"
        font-weight="${node.type === "directory" ? 600 : 400}"
      >${node.name}</text>
      `
        : "";

      return `
    <g>
      <rect
        x="${node.x + padding}"
        y="${node.y + padding}"
        width="${Math.max(0, node.width - padding * 2)}"
        height="${Math.max(0, node.height - padding * 2)}"
        fill="${color}"
        fill-opacity="${opacity}"
        stroke="#1a1a2e"
        stroke-width="${strokeWidth}"
        rx="3"
      />
      ${labelElement}
    </g>`;
    })
    .join("\n");

  // Generate file type legend
  const fileTypeLegend = Object.entries(FILE_TYPE_COLORS)
    .filter(([key]) => key !== "other")
    .map(([key, color], i) => {
      const label =
        {
          tsx: ".tsx (React)",
          ts: ".ts (TypeScript)",
          mts: ".mts (TS Module)",
          jsx: ".jsx (React)",
          js: ".js (JavaScript)",
          mjs: ".mjs (JS Module)",
          css: ".css (Styles)",
          scss: ".scss (Sass)",
        }[key] || key;

      return `
    <g transform="translate(${width + 20}, ${40 + i * 22})">
      <rect width="14" height="14" fill="${color}" rx="2"/>
      <text x="20" y="11" fill="#e0e0e0" font-family="Outfit, sans-serif" font-size="11">${label}</text>
    </g>`;
    })
    .join("\n");

  // Generate folder legend
  const folderLegend = Object.entries(config.folderColors)
    .filter(([key]) => key !== "default")
    .map(
      ([key, color], i) => `
    <g transform="translate(${width + 20}, ${250 + i * 22})">
      <rect width="14" height="14" fill="${color}" rx="2"/>
      <text x="20" y="11" fill="#e0e0e0" font-family="Outfit, sans-serif" font-size="11">${key}/</text>
    </g>
  `
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width + legendWidth} ${
    height + 60
  }" width="${width + legendWidth}" height="${height + 60}">
  <defs>
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;600&amp;display=swap');
    </style>
  </defs>
  
  <!-- Background -->
  <rect width="100%" height="100%" fill="#0f0f23"/>
  
  <!-- Title -->
  <text x="${
    width / 2
  }" y="30" text-anchor="middle" fill="#e0e0e0" font-family="Outfit, sans-serif" font-size="20" font-weight="600">
    ${config.title}
  </text>
  
  <!-- Treemap -->
  <g transform="translate(0, 50)">
    ${rects}
  </g>
  
  <!-- File Type Legend -->
  <g transform="translate(0, 50)">
    <text x="${
      width + 20
    }" y="20" fill="#e0e0e0" font-family="Outfit, sans-serif" font-size="13" font-weight="600">File Types</text>
    ${fileTypeLegend}
  </g>
  
  <!-- Folder Legend -->
  <g transform="translate(0, 50)">
    <text x="${
      width + 20
    }" y="230" fill="#e0e0e0" font-family="Outfit, sans-serif" font-size="13" font-weight="600">Folders</text>
    ${folderLegend}
  </g>
</svg>`;
}

/**
 * Main execution
 */
function main() {
  console.log("🗂️  Generating treemap diagrams...\n");

  // Ensure output directory exists
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  for (const [name, config] of Object.entries(CONFIGS)) {
    console.log(`📊 Processing ${name}...`);

    if (!fs.existsSync(config.rootPath)) {
      console.log(`   ⚠️  Path not found: ${config.rootPath}`);
      continue;
    }

    const tree = scanDirectory(config.rootPath, 0, 5, config.includeOnly);
    if (!tree) {
      console.log(`   ⚠️  No files found in ${config.rootPath}`);
      continue;
    }

    const svg = generateSVG(tree, config);
    const outputPath = path.join(outputDir, config.outputFile);

    fs.writeFileSync(outputPath, svg);
    console.log(`   ✅ ${config.outputFile}`);
  }

  console.log("\n✨ Treemap diagrams generated!");
  console.log(`   Output: ${outputDir}`);
}

main();
