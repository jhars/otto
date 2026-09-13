#!/usr/bin/env node

import { parseRNComponent } from '../../src/parsers/rnComponentParser.js';
import { generateFigmaFromComponent } from '../../src/figma/figmaCodeGenerator.js';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

console.log('╔════════════════════════════════════════════════════════╗');
console.log('║    Direct Export Test: MyTeams to Figma               ║');
console.log('╚════════════════════════════════════════════════════════╝\n');

async function main() {
  // Configuration
  const componentPath = path.resolve(__dirname, '../../../client/laxFan/src/views/MyTeams/_screens/MyTeams.tsx');
  const componentName = 'MyTeamsList';
  const figmaFileKey = process.env.FIGMA_FILE_KEY || 'mock-file-key';
  const apiToken = process.env.FIGMA_API_TOKEN;

  console.log('📋 Configuration:');
  console.log(`  Component: ${componentName}`);
  console.log(`  File: ${componentPath.split('/src/')[1]}`);
  console.log(`  Figma File: ${figmaFileKey}`);
  console.log(`  API Token: ${apiToken ? '✅ SET' : '❌ NOT SET (mock mode)'}\n`);

  // Step 1: Parse
  console.log('═══════════════════════════════════════════════════════');
  console.log('🔍 Parsing Component');
  console.log('═══════════════════════════════════════════════════════\n');

  let parsed;
  try {
    parsed = parseRNComponent(componentPath);
    console.log('✅ Parsed successfully!\n');
    console.log('Component Details:');
    console.log(`  Name: ${parsed.componentName}`);
    console.log(`  Props: ${parsed.props.length || 0}`);
    console.log(`  Style refs: ${parsed.styleReferences.length}`);
    console.log(`  Has JSX: ${!!parsed.jsx}`);
    
    if (parsed.jsx) {
      console.log(`  Root element: ${parsed.jsx.name}`);
      console.log(`  Children: ${parsed.jsx.children?.length || 0}`);
    }
    console.log('');
  } catch (error) {
    console.error('❌ Parse error:', error.message);
    console.error(error.stack);
    process.exit(1);
  }

  // Step 2: Mock styles
  console.log('═══════════════════════════════════════════════════════');
  console.log('🎨 Loading Styles (Mock)');
  console.log('═══════════════════════════════════════════════════════\n');

  const mockStyles = {
    GlobalStyles: {
      screenContainer: {
        flex: 1,
        backgroundColor: '#0f3460',
        padding: 20,
        paddingTop: 60,
      },
      listContainer: {
        backgroundColor: '#16213e',
        padding: 16,
        marginVertical: 8,
        borderRadius: 12,
      },
    },
  };

  console.log('✅ Mock styles created\n');

  // Step 3: Generate Figma structure
  console.log('═══════════════════════════════════════════════════════');
  console.log('🎨 Generating Figma Structure');
  console.log('═══════════════════════════════════════════════════════\n');

  const figmaConfig = {
    figmaFileKey,
    figmaPageId: 'test-page',
    figmaApiToken: apiToken || 'mock-token',
    defaultFontFamily: 'Inter',
    componentPrefix: 'RN_',
  };

  let result;
  try {
    result = await generateFigmaFromComponent(parsed, mockStyles, figmaConfig);
    
    console.log('✅ Structure generated!\n');
    console.log('Result:');
    console.log(`  Success: ${result.success}`);
    console.log(`  Component: ${result.componentName}`);
    console.log(`  Nodes created: ${result.createdNodes?.length || 0}`);
    console.log(`  Has structure: ${!!result.nodeStructure}`);
    
    if (result.errors?.length > 0) {
      console.log('\n⚠️  Errors:');
      result.errors.forEach(err => console.log(`  - ${err}`));
    }
    console.log('');
  } catch (error) {
    console.error('❌ Generation error:', error.message);
    console.error(error.stack);
    process.exit(1);
  }

  // Step 4: Analyze structure
  if (result.nodeStructure) {
    console.log('═══════════════════════════════════════════════════════');
    console.log('📊 Structure Analysis');
    console.log('═══════════════════════════════════════════════════════\n');

    function analyzeNode(node, depth = 0) {
      const indent = '  '.repeat(depth);
      console.log(`${indent}${node.name || node.type} (${node.type})`);
      
      if (node.type === 'TEXT' && node.characters) {
        console.log(`${indent}  └─ Text: "${node.characters}"`);
      }
      
      if (node.fills && node.fills[0]?.color) {
        const c = node.fills[0].color;
        const hex = `#${Math.round(c.r*255).toString(16).padStart(2,'0')}${Math.round(c.g*255).toString(16).padStart(2,'0')}${Math.round(c.b*255).toString(16).padStart(2,'0')}`;
        console.log(`${indent}  └─ Color: ${hex}`);
      }
      
      if (node.children) {
        node.children.forEach(child => analyzeNode(child, depth + 1));
      }
    }

    analyzeNode(result.nodeStructure);
    console.log('');
  }

  // Step 5: Save
  console.log('═══════════════════════════════════════════════════════');
  console.log('💾 Saving Export');
  console.log('═══════════════════════════════════════════════════════\n');

  const outputDir = path.resolve(__dirname, '../../../UIDesign/exports-react-native-to-figma');
  const outputFile = path.join(outputDir, `${componentName}-export.json`);

  const exportData = {
    component: result.componentName,
    sourceFile: 'laxFan/src/views/MyTeams/_screens/MyTeams.tsx',
    exportDate: new Date().toISOString().split('T')[0],
    figmaFileKey,
    figmaStructure: result.nodeStructure,
    metadata: {
      totalNodes: countNodes(result.nodeStructure),
      hasApiToken: !!apiToken,
      mockMode: !apiToken,
    },
  };

  fs.writeFileSync(outputFile, JSON.stringify(exportData, null, 2));
  
  console.log(`✅ Saved to: ${path.relative(process.cwd(), outputFile)}\n`);

  // Summary
  console.log('═══════════════════════════════════════════════════════');
  console.log('✨ EXPORT COMPLETE');
  console.log('═══════════════════════════════════════════════════════\n');

  console.log('📝 Summary:');
  console.log(`  ✅ Component: ${componentName}`);
  console.log(`  ✅ Nodes: ${countNodes(result.nodeStructure)}`);
  console.log(`  ✅ Output: ${path.basename(outputFile)}`);
  console.log(`  ${apiToken ? '✅' : '⚠️ '} Mode: ${apiToken ? 'Real' : 'Mock'} export\n`);

  if (!apiToken) {
    console.log('💡 To do a real export:');
    console.log('  1. Get your Figma token from https://www.figma.com/settings');
    console.log('  2. Set: export FIGMA_API_TOKEN="your-token"');
    console.log('  3. Run this script again\n');
  }

  console.log('🎉 Done!\n');
}

function countNodes(node) {
  if (!node) return 0;
  let count = 1;
  if (node.children) {
    node.children.forEach(child => {
      count += countNodes(child);
    });
  }
  return count;
}

main().catch(error => {
  console.error('\n❌ Unexpected error:', error.message);
  console.error(error.stack);
  process.exit(1);
});

