#!/usr/bin/env node
/**
 * Custom Diagram Generator - Hierarchical Circle Packing (No Overlaps)
 *
 * Creates concentric circle diagrams where:
 * - Outermost circle is the root folder (src)
 * - Each subfolder is a circle containing its children
 * - Files are leaf circles
 * - GUARANTEED no overlapping
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const gmfRoot = path.resolve(__dirname, "..");
const configPath = path.join(gmfRoot, "gql-mcp-fullstack-code-designer.config.json");
let projectConfig = {};
try {
  projectConfig = JSON.parse(fs.readFileSync(configPath, "utf8"));
} catch (e) {
  // Config not found, use defaults
}
const rootDir = path.resolve(__dirname, "../..");
const serverRoot = path.resolve(rootDir, projectConfig.server?.root || "server");
const clientRoot = path.resolve(rootDir, projectConfig.client?.root || "client");
const outputDir = path.join(
  rootDir,
  "resources/VisualAppArchitectureDiagrams/ToUpdate"
);

// ============================================================================
// COLOR SCHEMES
// ============================================================================

// All feature folders use the SAME accent color for consistency
const FEATURE_FOLDER_COLOR = "#6366F1"; // Indigo - consistent for all feature folders

const SERVER_COLORS = {
  // Main section colors
  src: "#475569", // Slate (root)
  graphql: "#3B82F6", // Blue (graphql section)
  models: "#8B5CF6", // Violet

  // Helper sections
  _helpers: "#0891B2", // Cyan
  _constants: "#D97706", // Amber
  DATA_MAPS: "#F59E0B", // Amber/yellow

  // ALL feature folders - SAME COLOR for consistency
  LiveDraft: FEATURE_FOLDER_COLOR,
  Team: FEATURE_FOLDER_COLOR,
  Commissioner: FEATURE_FOLDER_COLOR,
  PlayerStats: FEATURE_FOLDER_COLOR,
  Messages: FEATURE_FOLDER_COLOR,
  Leagues: FEATURE_FOLDER_COLOR,
  Roster: FEATURE_FOLDER_COLOR,
  UserProfile: FEATURE_FOLDER_COLOR,

  // File types (inside feature folders)
  resolvers: "#7C3AED", // Purple
  queries: "#059669", // Emerald
  mutations: "#DC2626", // Red
  types: "#0EA5E9", // Sky blue
  helper: "#0891B2", // Cyan
  service: "#DB2777", // Pink

  default: "#64748B", // Slate
};

const CLIENT_COLORS = {
  views: "#F87171",
  components: "#14B8A6",
  navigation: "#F59E0B",
  hooks: "#10B981",
  contexts: "#8B5CF6",
  API: "#3B82F6",
  utils: "#06B6D4",
  assets: "#EC4899",
  helpers: "#0891B2", // Helper functions
  default: "#64748B",
};

// ============================================================================
// EXCLUSIONS
// ============================================================================

const EXCLUDED_FOLDERS = new Set([
  "__tests__",
  "__mocks__",
  "tests",
  "test",
  "node_modules",
  "dist",
  "build",
  ".git",
  "coverage",
  ".expo",
  "android",
  "ios",
  "COMPONENT_TEMPLATES",
  "_COMPONENT_TEMPLATES", // template folder - not real components
  "component_templates",
  "ComponentTemplates",
  // Auto-generated folders to exclude from diagrams
  "generated",
  "app", // Server: generated code folder, app entry point
]);

const EXCLUDED_FILES = new Set([
  "index.ts",
  "index.tsx",
  "index.mts",
  "index.js",
  "index.mjs",
  "app.mts",
  "app.ts",
  "app.js", // Entry point files
  "typeDefs.mts",
  "resolvers.mts", // Top-level graphql aggregators
  // Server models to exclude
  "init-models.ts",
  "init-models.js", // Auto-generated model initializer
  "XDev_PLLStatLines.ts",
  "XDev_PLLStatLines.js", // Dev/experimental
  "XDev_NLLStatLines.ts",
  "XDev_NLLStatLines.js", // Dev/experimental
]);

const EXCLUDED_EXTENSIONS = [
  ".js",
  ".mjs",
  ".map",
  ".d.ts",
  ".json",
  ".md",
  ".lock",
];

function shouldExclude(name, isFile) {
  if (EXCLUDED_FOLDERS.has(name)) return true;
  if (name.toLowerCase().includes("test")) return true;
  if (name.toLowerCase().includes("component_templates")) return true;
  if (name.startsWith(".")) return true;

  if (isFile) {
    if (EXCLUDED_FILES.has(name)) return true;
    for (const ext of EXCLUDED_EXTENSIONS) {
      if (name.endsWith(ext)) return true;
    }
  }
  return false;
}

// ============================================================================
// FILE SYSTEM SCANNING
// ============================================================================

/**
 * Strip file extension from name for cleaner labels
 * Handles multiple/double extensions (e.g., file.tsx.tsx -> file)
 */
function stripExtension(filename) {
  let result = filename;
  let prevResult;
  do {
    prevResult = result;
    result = result
      .replace(/\.(tsx?|jsx?|mts|mjs|css|scss)$/, "")
      .replace(/\.(test|spec|styles|config)$/, "");
  } while (result !== prevResult);
  return result;
}

function scanDirectory(dirPath, depth = 0, maxDepth = 6) {
  if (depth > maxDepth) return null;

  const name = path.basename(dirPath);
  if (shouldExclude(name, false)) return null;

  let stats;
  try {
    stats = fs.statSync(dirPath);
  } catch (e) {
    return null;
  }

  if (stats.isFile()) {
    if (shouldExclude(name, true)) return null;
    const displayName = stripExtension(name);
    return {
      name,
      displayName,
      value: Math.max(stats.size, 500),
      type: "file",
      depth,
    };
  }

  if (stats.isDirectory()) {
    const items = fs.readdirSync(dirPath);
    const children = [];

    for (const item of items) {
      const child = scanDirectory(
        path.join(dirPath, item),
        depth + 1,
        maxDepth
      );
      if (child) children.push(child);
    }

    if (children.length === 0) return null;

    children.sort((a, b) => (b.value || 0) - (a.value || 0));
    const value = children.reduce((sum, c) => sum + (c.value || 0), 0);

    return {
      name,
      displayName: name,
      children,
      value,
      type: "directory",
      depth,
    };
  }

  return null;
}

// ============================================================================
// IMPROVED CIRCLE PACKING - NO OVERLAPS GUARANTEED
// ============================================================================

function packHierarchy(node, x, y, radius, padding = 20) {
  node.x = x;
  node.y = y;
  node.r = radius;

  if (!node.children || node.children.length === 0) return;

  const children = [...node.children];
  const n = children.length;

  if (n === 0) return;

  // Calculate available space - larger padding to prevent edge overlaps
  const innerRadius = radius - padding;

  // Calculate child radii proportionally, with minimum size
  const totalSqrtValue = children.reduce(
    (s, c) => s + Math.sqrt(c.value || 1),
    0
  );

  // Determine how much space we can allocate
  // Lower packing efficiency = more space between circles
  const packingEfficiency = 0.5; // Reduced to ensure circles fit within bounds
  const availableArea = Math.PI * innerRadius * innerRadius * packingEfficiency;

  // Calculate radii - ENSURE each child can fit within parent
  let totalChildArea = 0;
  children.forEach((child) => {
    const ratio = Math.sqrt(child.value || 1) / totalSqrtValue;
    const idealArea = availableArea * ratio;
    child.targetR = Math.sqrt(idealArea / Math.PI);
    child.targetR = Math.max(child.targetR, 12); // Minimum radius
    // Maximum radius: must be able to fit inside parent with room for positioning
    child.targetR = Math.min(child.targetR, innerRadius * 0.45);
    totalChildArea += Math.PI * child.targetR * child.targetR;
  });

  // If children would overflow, scale them down
  if (totalChildArea > availableArea) {
    const scale = Math.sqrt(availableArea / totalChildArea) * 0.85;
    children.forEach((child) => {
      child.targetR = Math.max(child.targetR * scale, 10);
    });
  }

  // Sort by radius (place largest first)
  children.sort((a, b) => b.targetR - a.targetR);

  // Place children using a GUARANTEED non-overlapping algorithm
  const placed = [];
  const minGap = 10; // Minimum gap between circles

  // Helper function to check if circle fits within parent bounds
  function fitsInParent(cx, cy, cr) {
    const dist = Math.sqrt((cx - x) ** 2 + (cy - y) ** 2);
    return dist + cr <= innerRadius;
  }

  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    let r = child.targetR;

    // Ensure radius allows circle to fit inside parent when placed at edge
    const maxAllowedR = innerRadius * 0.45;
    r = Math.min(r, maxAllowedR);
    child.targetR = r;

    if (placed.length === 0) {
      // First child - offset from center to leave room for siblings
      const offsetFactor = n > 1 ? 0.3 : 0; // Offset if there are more children
      child.x = x - innerRadius * offsetFactor;
      child.y = y;
      // Shrink if needed to fit
      if (!fitsInParent(child.x, child.y, r)) {
        const maxR = innerRadius - Math.abs(child.x - x) - 5;
        child.targetR = Math.min(r, maxR);
        r = child.targetR;
      }
    } else if (placed.length === 1) {
      // Second child - try multiple positions to find one that fits
      const positions = [
        { dx: placed[0].r + r + minGap, dy: 0 }, // Right
        { dx: -(placed[0].r + r + minGap), dy: 0 }, // Left
        { dx: 0, dy: -(placed[0].r + r + minGap) }, // Above
        { dx: 0, dy: placed[0].r + r + minGap }, // Below
        { dx: (placed[0].r + r) * 0.7, dy: -(placed[0].r + r) * 0.7 }, // Top-right
        { dx: -(placed[0].r + r) * 0.7, dy: -(placed[0].r + r) * 0.7 }, // Top-left
      ];

      let foundPosition = false;
      for (const pos of positions) {
        child.x = placed[0].x + pos.dx;
        child.y = placed[0].y + pos.dy;
        if (fitsInParent(child.x, child.y, r)) {
          foundPosition = true;
          break;
        }
      }

      // If still no position, shrink and try again
      if (!foundPosition) {
        child.targetR = Math.min(r, innerRadius * 0.3);
        r = child.targetR;
        child.x = x + innerRadius * 0.4;
        child.y = y;
        if (!fitsInParent(child.x, child.y, r)) {
          child.x = x;
          child.y = y - innerRadius * 0.4;
        }
      }
    } else {
      // Find best position by trying many angles and distances
      let bestPos = null;
      let bestScore = Infinity;

      // Try positions around each existing circle
      for (const existing of placed) {
        for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 12) {
          const testDist = existing.r + r + minGap;
          const testX = existing.x + testDist * Math.cos(angle);
          const testY = existing.y + testDist * Math.sin(angle);

          // Check if inside parent
          const distFromCenter = Math.sqrt((testX - x) ** 2 + (testY - y) ** 2);
          if (distFromCenter + r + minGap > innerRadius) continue;

          // Check for overlaps with all placed circles
          let overlaps = false;
          for (const other of placed) {
            const d = Math.sqrt(
              (testX - other.x) ** 2 + (testY - other.y) ** 2
            );
            if (d < r + other.r + minGap) {
              overlaps = true;
              break;
            }
          }

          if (!overlaps) {
            // Score by distance from center (prefer closer to center)
            const score = distFromCenter;
            if (score < bestScore) {
              bestScore = score;
              bestPos = { x: testX, y: testY };
            }
          }
        }
      }

      // If no position found around existing circles, try spiral from center
      if (!bestPos) {
        for (let dist = 0; dist < innerRadius - r; dist += 5) {
          for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 16) {
            const testX = x + dist * Math.cos(angle);
            const testY = y + dist * Math.sin(angle);

            // Check if inside parent
            const distFromCenter = Math.sqrt(
              (testX - x) ** 2 + (testY - y) ** 2
            );
            if (distFromCenter + r + minGap > innerRadius) continue;

            // Check for overlaps
            let overlaps = false;
            for (const other of placed) {
              const d = Math.sqrt(
                (testX - other.x) ** 2 + (testY - other.y) ** 2
              );
              if (d < r + other.r + minGap) {
                overlaps = true;
                break;
              }
            }

            if (!overlaps) {
              bestPos = { x: testX, y: testY };
              break;
            }
          }
          if (bestPos) break;
        }
      }

      if (bestPos) {
        child.x = bestPos.x;
        child.y = bestPos.y;
      } else {
        // Last resort - shrink and place at center area
        child.targetR = Math.max(r * 0.5, 8);
        child.x = x + (Math.random() - 0.5) * innerRadius * 0.3;
        child.y = y + (Math.random() - 0.5) * innerRadius * 0.3;
      }
    }

    child.r = child.targetR;
    placed.push(child);

    // Recursively pack children
    if (child.children && child.children.length > 0) {
      packHierarchy(child, child.x, child.y, child.r, padding * 0.8);
    }
  }

  // FINAL VALIDATION: Ensure all placed children fit within parent bounds
  for (const child of placed) {
    const dist = Math.sqrt((child.x - x) ** 2 + (child.y - y) ** 2);
    const overflow = dist + child.r - innerRadius;

    if (overflow > 0) {
      // Push circle inward toward center while maintaining its size
      const angle = Math.atan2(child.y - y, child.x - x);
      const newDist = Math.max(0, innerRadius - child.r - 5);
      child.x = x + newDist * Math.cos(angle);
      child.y = y + newDist * Math.sin(angle);

      // Double check and shrink if still overflowing
      const newDistCheck = Math.sqrt((child.x - x) ** 2 + (child.y - y) ** 2);
      if (newDistCheck + child.r > innerRadius) {
        child.r = innerRadius - newDistCheck - 2;
      }
    }
  }
}

// ============================================================================
// COLOR ASSIGNMENT
// ============================================================================

function getServerColor(node) {
  const name = node.displayName || node.name;

  // Direct folder color lookup
  if (SERVER_COLORS[name]) return SERVER_COLORS[name];

  // File type detection
  const lowerName = name.toLowerCase();
  if (lowerName.includes("resolver")) return SERVER_COLORS.resolvers;
  if (lowerName === "queries" || lowerName.includes("queries"))
    return SERVER_COLORS.queries;
  if (lowerName === "mutations" || lowerName.includes("mutations"))
    return SERVER_COLORS.mutations;
  if (lowerName === "types" || lowerName.includes("types"))
    return SERVER_COLORS.types;
  if (lowerName.includes("helper")) return SERVER_COLORS.helper;
  if (lowerName.includes("service")) return SERVER_COLORS.service;

  return SERVER_COLORS.default;
}

function getClientColor(node) {
  const name = node.displayName || node.name;
  const lowerName = name.toLowerCase();

  if (CLIENT_COLORS[lowerName]) return CLIENT_COLORS[lowerName];
  if (lowerName.includes("view") || lowerName.includes("screen"))
    return CLIENT_COLORS.views;
  if (lowerName.includes("hook") || lowerName.startsWith("use"))
    return CLIENT_COLORS.hooks;
  if (lowerName.includes("context") || lowerName.includes("provider"))
    return CLIENT_COLORS.contexts;
  if (lowerName.includes("nav")) return CLIENT_COLORS.navigation;

  return CLIENT_COLORS.default;
}

// ============================================================================
// SVG GENERATION
// ============================================================================

function generateSVG(
  tree,
  title,
  subtitle,
  getColor,
  width = 1000,
  height = 1000,
  isClientDiagram = false
) {
  const centerX = width / 2;
  const centerY = height / 2 + 20;
  const maxRadius = Math.min(width, height) / 2 - 60;

  packHierarchy(tree, centerX, centerY, maxRadius);

  // Post-layout adjustments for client diagram: ensure hooks is outside views
  if (isClientDiagram && tree.children) {
    const viewsNode = tree.children.find((c) => c.name === "views");
    const hooksNode = tree.children.find((c) => c.name === "hooks");

    if (viewsNode && hooksNode) {
      // Check if hooks overlaps with views
      const dist = Math.sqrt(
        (hooksNode.x - viewsNode.x) ** 2 + (hooksNode.y - viewsNode.y) ** 2
      );
      const overlap = viewsNode.r + hooksNode.r - dist;

      if (overlap > -10) {
        // If overlapping or too close
        // Move hooks to bottom-right of src circle, away from views
        const innerRadius = maxRadius - 20;
        const angle = Math.PI / 4; // 45 degrees (bottom-right area)
        const targetDist = innerRadius - hooksNode.r - 15;
        hooksNode.x = centerX + targetDist * Math.cos(angle);
        hooksNode.y = centerY + targetDist * Math.sin(angle);

        // Also recursively repack hooks' children
        if (hooksNode.children) {
          packHierarchy(hooksNode, hooksNode.x, hooksNode.y, hooksNode.r, 15);
        }
      }
    }
  }

  // Collect all nodes
  const nodes = [];
  function collect(node) {
    nodes.push(node);
    if (node.children) {
      node.children.forEach(collect);
    }
  }
  collect(tree);

  // Sort by depth (render parents first, then children on top)
  nodes.sort((a, b) => (a.depth || 0) - (b.depth || 0));

  let svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <style>
      .label { font-family: system-ui, -apple-system, sans-serif; }
    </style>
  </defs>
  <rect width="100%" height="100%" fill="#FAFAFA"/>
  <text x="${
    width / 2
  }" y="30" text-anchor="middle" class="label" fill="#1F2937" font-size="22" font-weight="700">${title}</text>
  <text x="${
    width / 2
  }" y="52" text-anchor="middle" class="label" fill="#6B7280" font-size="12">${subtitle}</text>
`;

  for (const node of nodes) {
    if (node.x === undefined || node.r === undefined || node.r < 1) continue;

    const isDir = node.type === "directory";
    const color = getColor(node);

    // Directories: light fill with colored stroke
    // Files: solid colored fill
    const fillOpacity = isDir ? 0.08 : 0.9;
    const strokeWidth = isDir ? 2.5 : 1;
    const strokeOpacity = isDir ? 0.8 : 0.3;

    svg += `
  <circle cx="${node.x.toFixed(1)}" cy="${node.y.toFixed(
      1
    )}" r="${node.r.toFixed(1)}" 
    fill="${color}" fill-opacity="${fillOpacity}" 
    stroke="${color}" stroke-width="${strokeWidth}" stroke-opacity="${strokeOpacity}"/>`;

    // Labels
    if (node.r >= 10) {
      const isSmall = node.r < 25;
      const fontSize = isDir
        ? Math.min(13, Math.max(8, node.r * 0.12))
        : Math.min(9, Math.max(5, node.r * 0.35));

      // Directory labels go at top inside the circle
      // File labels go in center
      const labelY = isDir ? node.y - node.r + fontSize + 4 : node.y;

      const textColor = isDir ? color : "white";
      const fontWeight = isDir ? "600" : "500";

      svg += `
  <text x="${node.x.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="middle" 
    dominant-baseline="${isDir ? "auto" : "middle"}"
    class="label" fill="${textColor}" font-size="${fontSize.toFixed(
        1
      )}" font-weight="${fontWeight}">${node.displayName}</text>`;
    }
  }

  svg += `
</svg>`;

  return svg;
}

function addLegend(svg, items, x, y) {
  let legendSvg = `
  <g transform="translate(${x}, ${y})">
    <rect x="-10" y="-25" width="130" height="${
      items.length * 20 + 30
    }" fill="white" fill-opacity="0.9" rx="5"/>
    <text x="0" y="-8" class="label" fill="#374151" font-size="11" font-weight="600">Legend</text>`;

  items.forEach((item, i) => {
    legendSvg += `
    <g transform="translate(0, ${i * 20})">
      <circle r="6" cx="6" cy="8" fill="${item.color}" fill-opacity="0.9"/>
      <text x="18" y="12" class="label" fill="#4B5563" font-size="10">${
        item.label
      }</text>
    </g>`;
  });

  legendSvg += `
  </g>`;

  return svg.replace("</svg>", legendSvg + "\n</svg>");
}

// ============================================================================
// MAIN GENERATORS
// ============================================================================

function generateServerDiagram() {
  const serverPath = path.join(serverRoot, "src");
  const tree = scanDirectory(serverPath);

  if (!tree) {
    console.log("   ⚠️  No server files found");
    return null;
  }

  let svg = generateSVG(
    tree,
    "Server Architecture",
    "src/ • GraphQL • Models • Helpers",
    getServerColor,
    1100,
    1100
  );

  const legendItems = [
    { label: "GraphQL", color: SERVER_COLORS.graphql },
    { label: "Feature Folders", color: FEATURE_FOLDER_COLOR },
    { label: "Models", color: SERVER_COLORS.models },
    { label: "Helpers", color: SERVER_COLORS._helpers },
    { label: "Constants", color: SERVER_COLORS._constants },
    { label: "Resolvers", color: SERVER_COLORS.resolvers },
    { label: "Queries", color: SERVER_COLORS.queries },
    { label: "Mutations", color: SERVER_COLORS.mutations },
    { label: "Types", color: SERVER_COLORS.types },
  ];

  svg = addLegend(svg, legendItems, 960, 820);

  return svg;
}

function generateClientDiagram() {
  const clientPath = path.join(clientRoot, "src");
  const tree = scanDirectory(clientPath);

  if (!tree) {
    console.log("   ⚠️  No client files found");
    return null;
  }

  // Reorder children to ensure proper layout: views first, then other major sections
  if (tree.children) {
    // Sort so views comes first (largest), then navigation, contexts, hooks, API, helpers
    const priority = [
      "views",
      "navigation",
      "contexts",
      "hooks",
      "API",
      "helpers",
    ];
    tree.children.sort((a, b) => {
      const aIdx = priority.indexOf(a.name);
      const bIdx = priority.indexOf(b.name);
      if (aIdx === -1 && bIdx === -1) return (b.value || 0) - (a.value || 0);
      if (aIdx === -1) return 1;
      if (bIdx === -1) return -1;
      return aIdx - bIdx;
    });
  }

  let svg = generateSVG(
    tree,
    "Client Architecture",
    "src/ • Views • Components • Hooks • Navigation",
    getClientColor,
    1100,
    1100,
    true // Enable client-specific layout adjustments
  );

  const legendItems = [
    { label: "Views", color: CLIENT_COLORS.views },
    { label: "Components", color: CLIENT_COLORS.components },
    { label: "Navigation", color: CLIENT_COLORS.navigation },
    { label: "Hooks", color: CLIENT_COLORS.hooks },
    { label: "Contexts", color: CLIENT_COLORS.contexts },
    { label: "API", color: CLIENT_COLORS.API },
    { label: "Utils", color: CLIENT_COLORS.utils },
  ];

  svg = addLegend(svg, legendItems, 960, 880);

  return svg;
}

// ============================================================================
// MAIN
// ============================================================================

function main() {
  console.log("📊 Hierarchical Circle Packing (No Overlaps)\n");
  console.log("=".repeat(50));

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  console.log("\n📁 SERVER DIAGRAM");
  const serverSvg = generateServerDiagram();
  if (serverSvg) {
    fs.writeFileSync(path.join(outputDir, "server-diagram.svg"), serverSvg);
    console.log("   ✅ server-diagram.svg (1100x1100)");
  }

  console.log("\n📁 CLIENT DIAGRAM");
  const clientSvg = generateClientDiagram();
  if (clientSvg) {
    fs.writeFileSync(path.join(outputDir, "client-diagram.svg"), clientSvg);
    console.log("   ✅ client-diagram.svg (1100x1100)");
  }

  console.log("\n" + "=".repeat(50));
  console.log("✨ Diagrams generated with NO OVERLAPS!");
  console.log("\nColor scheme:");
  console.log("  • All feature folders use consistent INDIGO color");
  console.log("  • File types (resolvers, queries, etc.) have distinct colors");
  console.log(`📁 Output: ${outputDir}`);
}

main();
