import { parseRNComponent } from '../../src/parsers/rnComponentParser.js';
import { generateFigmaFromComponent } from '../../src/figma/figmaCodeGenerator.js';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const componentPath = path.resolve(__dirname, '../../../client/laxFan/src/views/MyTeams/_screens/MyTeams.tsx');

console.log('═══════════════════════════════════════════════════════');
console.log('   CODE-TO-FIGMA TEST: MyTeams Screen');
console.log('═══════════════════════════════════════════════════════\n');

// Step 1: Parse Component
console.log('📱 STEP 1: Parsing MyTeams Screen Component\n');
console.log('File:', componentPath.split('/').slice(-5).join('/'));
console.log('');

const parsed = parseRNComponent(componentPath);

console.log('✅ Parsed Successfully!\n');
console.log('Component Details:');
console.log('  Name:', parsed.componentName);
console.log('  Props:', parsed.props.length > 0 ? parsed.props.join(', ') : 'None (uses hooks)');
console.log('  File:', parsed.fileName);
console.log('');

console.log('📦 Imports:');
console.log('  Styles:', parsed.imports.styles.map(s => s.specifiers.map(sp => sp.name).join(', ')).join(', '));
console.log('  RN Components:', parsed.imports.components[0]?.specifiers.map(s => s.name).join(', '));
console.log('  Custom Components:', parsed.imports.other.filter(i => i.source.includes('TeamRow')).map(i => i.source).join(', '));
console.log('');

console.log('🎨 Style References Found:', parsed.styleReferences.length);
parsed.styleReferences.forEach(ref => {
  console.log('  -', ref);
});
console.log('');

console.log('🏗️  JSX Structure:');
console.log('  Root:', parsed.jsx.name);
console.log('  Children:', parsed.jsx.children?.length || 0);
if (parsed.jsx.children) {
  parsed.jsx.children.forEach((child, i) => {
    if (child.type === 'element') {
      console.log(`  └─ Child ${i + 1}: ${child.name}`);
      if (child.children && child.children.length > 0) {
        console.log(`     └─ Has ${child.children.length} nested children`);
      }
    }
  });
}
console.log('');

// Step 2: Create Mock Styles
console.log('═══════════════════════════════════════════════════════');
console.log('🎨 STEP 2: Creating Mock StyleSheet with Theme');
console.log('═══════════════════════════════════════════════════════\n');

console.log('⚠️  Note: GlobalStyles is a dynamic function, creating mock styles...\n');

// Mock styles for a "Blue/Dark" themed screen
const mockStyles = {
  GlobalStyles: {
    screenContainer: {
      flex: 1,
      backgroundColor: '#0f3460', // Dark blue
      padding: 20,
      paddingTop: 60,
    },
    listContainer: {
      backgroundColor: '#16213e', // Slightly lighter blue
      padding: 16,
      marginVertical: 8,
      borderRadius: 12,
      shadowColor: '#000',
      shadowOpacity: 0.2,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 3 },
    },
  },
};

console.log('Mock Theme: Dark Blue League Theme');
console.log('\nStyles Created:');
Object.keys(mockStyles).forEach(styleSheet => {
  console.log(`\n  ${styleSheet}:`);
  Object.keys(mockStyles[styleSheet]).forEach(style => {
    console.log(`    ✓ ${style}`);
    const styleObj = mockStyles[styleSheet][style];
    if (styleObj.backgroundColor) {
      console.log(`      backgroundColor: ${styleObj.backgroundColor}`);
    }
    if (styleObj.padding) {
      console.log(`      padding: ${styleObj.padding}px`);
    }
    if (styleObj.borderRadius) {
      console.log(`      borderRadius: ${styleObj.borderRadius}px`);
    }
  });
});
console.log('');

// Step 3: Generate Figma Structure
console.log('═══════════════════════════════════════════════════════');
console.log('🎨 STEP 3: Generating Figma Node Structure');
console.log('═══════════════════════════════════════════════════════\n');

const figmaConfig = {
  figmaFileKey: 'mock-file-key-myteams',
  figmaPageId: 'screens-page',
  figmaApiToken: process.env.FIGMA_API_TOKEN || 'mock-token',
  defaultFontFamily: 'Inter',
  componentPrefix: 'RN_Screen_',
};

try {
  const result = await generateFigmaFromComponent(parsed, mockStyles, figmaConfig);
  
  console.log('✅ Figma Structure Generated!\n');
  console.log('Generation Result:');
  console.log('  ✓ Success:', result.success);
  console.log('  ✓ Component:', result.componentName);
  console.log('  ✓ File Key:', result.figmaFileKey);
  console.log('  ✓ Nodes Created:', result.createdNodes?.length || 0);
  console.log('');
  
  if (result.nodeStructure) {
    console.log('═══════════════════════════════════════════════════════');
    console.log('📐 GENERATED FIGMA NODE STRUCTURE - DETAILED VIEW');
    console.log('═══════════════════════════════════════════════════════\n');
    
    const structure = result.nodeStructure;
    
    // Root Analysis
    console.log('🎯 ROOT FRAME: ' + structure.name);
    console.log('─'.repeat(55));
    console.log('Type:', structure.type);
    
    if (structure.fills && structure.fills[0]?.color) {
      const bgColor = structure.fills[0].color;
      const hex = rgbToHex(bgColor.r, bgColor.g, bgColor.b);
      console.log('Background Color:', hex, `(rgba: ${Math.round(bgColor.r*255)}, ${Math.round(bgColor.g*255)}, ${Math.round(bgColor.b*255)}, ${bgColor.a})`);
    }
    
    if (structure.width) console.log('Width:', structure.width + 'px');
    if (structure.height) console.log('Height:', structure.height + 'px');
    
    const padding = [];
    if (structure.padding !== undefined) {
      padding.push(`all: ${structure.padding}px`);
    } else {
      if (structure.paddingTop !== undefined) padding.push(`top: ${structure.paddingTop}px`);
      if (structure.paddingRight !== undefined) padding.push(`right: ${structure.paddingRight}px`);
      if (structure.paddingBottom !== undefined) padding.push(`bottom: ${structure.paddingBottom}px`);
      if (structure.paddingLeft !== undefined) padding.push(`left: ${structure.paddingLeft}px`);
    }
    if (padding.length > 0) {
      console.log('Padding:', padding.join(', '));
    }
    
    if (structure.layoutMode) {
      console.log('Layout Mode:', structure.layoutMode);
      if (structure.primaryAxisAlignItems) {
        console.log('Primary Alignment:', structure.primaryAxisAlignItems);
      }
      if (structure.counterAxisAlignItems) {
        console.log('Counter Alignment:', structure.counterAxisAlignItems);
      }
    }
    
    if (structure.cornerRadius) {
      console.log('Border Radius:', structure.cornerRadius + 'px');
    }
    
    if (structure.effects && structure.effects.length > 0) {
      console.log('\n🌟 Effects:');
      structure.effects.forEach(effect => {
        console.log(`  - ${effect.type}: radius ${effect.radius}px, offset (${effect.offset.x}, ${effect.offset.y})`);
      });
    }
    
    console.log('\n👶 Children:', structure.children?.length || 0, 'nodes');
    console.log('─'.repeat(55));
    
    // Analyze children
    if (structure.children && structure.children.length > 0) {
      structure.children.forEach((child, i) => {
        console.log(`\n[${i + 1}] ${child.name} (${child.type})`);
        console.log('    ├─ Properties:');
        
        if (child.type === 'TEXT') {
          if (child.characters) {
            const text = child.characters.length > 60 ? child.characters.substring(0, 60) + '...' : child.characters;
            console.log(`    │  └─ Text: "${text}"`);
          }
          if (child.fontSize) {
            console.log(`    │  └─ Font Size: ${child.fontSize}px`);
          }
          if (child.fontName) {
            console.log(`    │  └─ Font: ${child.fontName.family} ${child.fontName.style}`);
          }
          if (child.fills && child.fills[0]?.color) {
            const hex = rgbToHex(child.fills[0].color.r, child.fills[0].color.g, child.fills[0].color.b);
            console.log(`    │  └─ Color: ${hex}`);
          }
        } else {
          if (child.fills && child.fills[0]?.color) {
            const hex = rgbToHex(child.fills[0].color.r, child.fills[0].color.g, child.fills[0].color.b);
            console.log(`    │  └─ Background: ${hex}`);
          }
          if (child.layoutMode) {
            console.log(`    │  └─ Layout: ${child.layoutMode}`);
          }
          if (child.width || child.height) {
            console.log(`    │  └─ Size: ${child.width || 'auto'} × ${child.height || 'auto'}`);
          }
        }
        
        if (child.children && child.children.length > 0) {
          console.log(`    └─ Children: ${child.children.length} nested nodes`);
          
          // Show first 3 nested children
          child.children.slice(0, 3).forEach((nested, j) => {
            const prefix = j === child.children.length - 1 ? '       └─' : '       ├─';
            console.log(`${prefix} [${j + 1}] ${nested.name} (${nested.type})`);
            if (nested.characters) {
              const text = nested.characters.length > 40 ? nested.characters.substring(0, 40) + '...' : nested.characters;
              console.log(`       │    └─ "${text}"`);
            }
          });
          
          if (child.children.length > 3) {
            console.log(`       └─ ... and ${child.children.length - 3} more`);
          }
        }
      });
    }
    
    // Summary
    console.log('\n═══════════════════════════════════════════════════════');
    console.log('📊 STRUCTURE SUMMARY');
    console.log('═══════════════════════════════════════════════════════');
    
    const countNodes = (node) => {
      let count = 1;
      if (node.children) {
        node.children.forEach(child => {
          count += countNodes(child);
        });
      }
      return count;
    };
    
    const totalNodes = countNodes(structure);
    const textNodes = countTextNodes(structure);
    const frameNodes = totalNodes - textNodes;
    
    console.log(`\n  Total Nodes: ${totalNodes}`);
    console.log(`  ├─ Frames: ${frameNodes}`);
    console.log(`  └─ Text Layers: ${textNodes}`);
    console.log(`\n  Max Depth: ${getMaxDepth(structure)}`);
    console.log(`  Colors Used: ${getUniqueColors(structure).length}`);
    
    // Save to file
    const outputPath = path.resolve(__dirname, '../output/myteams-figma-structure.json');
    fs.writeFileSync(outputPath, JSON.stringify(structure, null, 2));
    console.log(`\n  📄 Full JSON saved to: ${path.basename(outputPath)}`);
  }
  
  if (result.errors && result.errors.length > 0) {
    console.log('\n⚠️  Errors:');
    result.errors.forEach(err => console.log('  -', err));
  }
  
} catch (error) {
  console.error('\n❌ Error generating Figma structure:', error.message);
  console.error(error.stack);
}

console.log('\n═══════════════════════════════════════════════════════');
console.log('✨ CODE-TO-FIGMA TEST COMPLETE');
console.log('═══════════════════════════════════════════════════════');
console.log('\n💡 Next Steps:');
console.log('  1. Review the generated JSON structure');
console.log('  2. Import into Figma using a plugin');
console.log('  3. Refine styles and layout in Figma');
console.log('  4. Use as design documentation\n');

// Helper functions
function rgbToHex(r, g, b) {
  const toHex = (n) => {
    const hex = Math.round(n * 255).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  };
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function countTextNodes(node) {
  let count = node.type === 'TEXT' ? 1 : 0;
  if (node.children) {
    node.children.forEach(child => {
      count += countTextNodes(child);
    });
  }
  return count;
}

function getMaxDepth(node, depth = 1) {
  if (!node.children || node.children.length === 0) {
    return depth;
  }
  const childDepths = node.children.map(child => getMaxDepth(child, depth + 1));
  return Math.max(...childDepths);
}

function getUniqueColors(node) {
  const colors = new Set();
  
  const extractColors = (n) => {
    if (n.fills) {
      n.fills.forEach(fill => {
        if (fill.color) {
          const hex = rgbToHex(fill.color.r, fill.color.g, fill.color.b);
          colors.add(hex);
        }
      });
    }
    if (n.children) {
      n.children.forEach(child => extractColors(child));
    }
  };
  
  extractColors(node);
  return Array.from(colors);
}

