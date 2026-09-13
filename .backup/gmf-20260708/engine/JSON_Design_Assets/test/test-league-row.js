import { parseRNComponent, parseStyleSheet } from '../../src/parsers/rnComponentParser.js';
import { generateFigmaFromComponent } from '../../src/figma/figmaCodeGenerator.js';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const componentPath = path.resolve(__dirname, '../../../client/laxFan/src/views/Leagues/_components/LeagueRow.tsx');

console.log('═══════════════════════════════════════════════════════');
console.log('   CODE-TO-FIGMA TEST: LeagueRow Component');
console.log('═══════════════════════════════════════════════════════\n');

// Step 1: Parse Component
console.log('📦 STEP 1: Parsing React Native Component\n');
console.log('File:', componentPath.split('/').slice(-4).join('/'));
console.log('');

const parsed = parseRNComponent(componentPath);

console.log('✅ Parsed Successfully!\n');
console.log('Component Details:');
console.log('  Name:', parsed.componentName);
console.log('  Props:', parsed.props.join(', '));
console.log('  File:', parsed.fileName);
console.log('');

console.log('Imports:');
console.log('  Styles:', parsed.imports.styles.map(s => s.specifiers.map(sp => sp.name).join(', ')).join(', '));
console.log('  Components:', parsed.imports.components[0]?.specifiers.slice(0, 3).map(s => s.name).join(', '), '...');
console.log('');

console.log('Style References Found:', parsed.styleReferences.length);
parsed.styleReferences.slice(0, 5).forEach(ref => {
  console.log('  -', ref);
});
if (parsed.styleReferences.length > 5) {
  console.log('  ... and', parsed.styleReferences.length - 5, 'more');
}
console.log('');

// Step 2: Parse Styles (create mock since GlobalStyles is dynamic)
console.log('═══════════════════════════════════════════════════════');
console.log('📦 STEP 2: Creating Mock StyleSheet');
console.log('═══════════════════════════════════════════════════════\n');

console.log('⚠️  Note: GlobalStyles is a dynamic function, creating mock styles...\n');

const mockStyles = {
  GlobalStyles: {
    listContainer: {
      backgroundColor: '#f5f5f5',
      padding: 12,
      marginVertical: 8,
      borderRadius: 8,
      shadowColor: '#000',
      shadowOpacity: 0.1,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 2 },
    },
    screenContainer: {
      flex: 1,
      backgroundColor: '#1a1a2e',
      padding: 16,
    },
  },
  ButtonStyles: {
    leagueListButton: {
      backgroundColor: '#16213e',
      padding: 16,
      borderRadius: 8,
      flexDirection: 'column',
      gap: 8,
    },
    leagueListSecondaryButtonText: {
      color: '#fff',
      fontSize: 18,
      fontWeight: 'bold',
    },
  },
};

console.log('Mock Styles Created:');
Object.keys(mockStyles).forEach(styleSheet => {
  console.log(`\n  ${styleSheet}:`);
  Object.keys(mockStyles[styleSheet]).forEach(style => {
    console.log(`    - ${style}`);
    const props = Object.keys(mockStyles[styleSheet][style]);
    console.log(`      (${props.slice(0, 3).join(', ')}${props.length > 3 ? ', ...' : ''})`);
  });
});
console.log('');

// Step 3: Generate Figma Structure
console.log('═══════════════════════════════════════════════════════');
console.log('📦 STEP 3: Generating Figma Node Structure');
console.log('═══════════════════════════════════════════════════════\n');

const figmaConfig = {
  figmaFileKey: 'mock-file-key-abc123',
  figmaPageId: 'mock-page-id',
  figmaApiToken: process.env.FIGMA_API_TOKEN || 'mock-token',
  defaultFontFamily: 'Inter',
  componentPrefix: 'RN_',
};

try {
  const result = await generateFigmaFromComponent(parsed, mockStyles, figmaConfig);
  
  console.log('✅ Figma Structure Generated!\n');
  console.log('Result:');
  console.log('  Success:', result.success);
  console.log('  Component:', result.componentName);
  console.log('  Nodes Created:', result.createdNodes?.length || 0);
  console.log('');
  
  if (result.nodeStructure) {
    console.log('═══════════════════════════════════════════════════════');
    console.log('📦 GENERATED FIGMA NODE STRUCTURE');
    console.log('═══════════════════════════════════════════════════════\n');
    
    const structure = result.nodeStructure;
    console.log('Root Frame:', structure.name);
    console.log('  Type:', structure.type);
    if (structure.fills) {
      const bgColor = structure.fills[0]?.color;
      if (bgColor) {
        const hex = rgbToHex(bgColor.r, bgColor.g, bgColor.b);
        console.log('  Background:', hex, `(opacity: ${bgColor.a})`);
      }
    }
    if (structure.layoutMode) {
      console.log('  Layout Mode:', structure.layoutMode);
      console.log('  Alignment:', structure.primaryAxisAlignItems);
    }
    if (structure.padding !== undefined || structure.paddingLeft !== undefined) {
      console.log('  Padding:', structure.padding || 
        `${structure.paddingTop}px ${structure.paddingRight}px ${structure.paddingBottom}px ${structure.paddingLeft}px`);
    }
    if (structure.cornerRadius) {
      console.log('  Border Radius:', structure.cornerRadius + 'px');
    }
    
    console.log('\n  Children:', structure.children?.length || 0, 'nodes');
    
    // Show first few children
    if (structure.children) {
      structure.children.slice(0, 3).forEach((child, i) => {
        console.log(`\n  Child ${i + 1}: ${child.name} (${child.type})`);
        if (child.fills && child.fills[0]?.color) {
          const hex = rgbToHex(child.fills[0].color.r, child.fills[0].color.g, child.fills[0].color.b);
          console.log(`    Background: ${hex}`);
        }
        if (child.layoutMode) {
          console.log(`    Layout: ${child.layoutMode}`);
        }
        if (child.characters) {
          console.log(`    Text: "${child.characters.substring(0, 50)}${child.characters.length > 50 ? '...' : ''}"`);
        }
        if (child.children) {
          console.log(`    Children: ${child.children.length} nodes`);
          
          // Show nested children
          child.children.slice(0, 2).forEach((nested, j) => {
            console.log(`      - ${nested.name} (${nested.type})`);
            if (nested.characters) {
              console.log(`        Text: "${nested.characters.substring(0, 40)}"`);
            }
          });
          if (child.children.length > 2) {
            console.log(`      ... and ${child.children.length - 2} more`);
          }
        }
      });
      
      if (structure.children.length > 3) {
        console.log(`\n  ... and ${structure.children.length - 3} more children`);
      }
    }
    
    // Save to file
    const outputPath = path.resolve(__dirname, '../output/league-row-figma-structure.json');
    fs.writeFileSync(outputPath, JSON.stringify(structure, null, 2));
    console.log('\n📄 Full structure saved to:', path.basename(outputPath));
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
console.log('✨ TEST COMPLETE');
console.log('═══════════════════════════════════════════════════════');

function rgbToHex(r, g, b) {
  const toHex = (n) => {
    const hex = Math.round(n * 255).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  };
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

