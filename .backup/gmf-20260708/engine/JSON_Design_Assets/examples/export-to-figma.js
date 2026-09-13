#!/usr/bin/env node

import { parseRNComponent, parseStyleSheet } from '../../src/parsers/rnComponentParser.js';
import { generateFigmaFromComponent } from '../../src/figma/figmaCodeGenerator.js';
import path from 'path';
import { fileURLToPath } from 'url';
import readline from 'readline';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(prompt) {
  return new Promise((resolve) => rl.question(prompt, resolve));
}

console.log('╔════════════════════════════════════════════════════════╗');
console.log('║    Export React Native Component to Figma             ║');
console.log('╚════════════════════════════════════════════════════════╝\n');

async function main() {
  // Step 1: Check for API token
  console.log('📋 STEP 1: Checking Figma API Token\n');
  
  const apiToken = process.env.FIGMA_API_TOKEN;
  
  if (!apiToken) {
    console.log('❌ FIGMA_API_TOKEN not found!\n');
    console.log('To get your token:');
    console.log('1. Go to: https://www.figma.com/settings');
    console.log('2. Scroll to "Personal Access Tokens"');
    console.log('3. Click "Create new token"');
    console.log('4. Copy the token\n');
    console.log('Then run:');
    console.log('  export FIGMA_API_TOKEN="your-token-here"\n');
    
    const continueAnyway = await question('Continue anyway with mock export? (y/n): ');
    if (continueAnyway.toLowerCase() !== 'y') {
      console.log('\n👋 Come back once you have your token!');
      rl.close();
      process.exit(0);
    }
    console.log('\n⚠️  Proceeding with mock export (no actual Figma nodes will be created)\n');
  } else {
    console.log('✅ FIGMA_API_TOKEN found!\n');
  }

  // Step 2: Get Figma file key
  console.log('📋 STEP 2: Figma File Information\n');
  
  let figmaFileKey = await question('Enter your Figma file key (from URL): ');
  figmaFileKey = figmaFileKey.trim();
  
  if (!figmaFileKey) {
    console.log('\n⚠️  No file key provided. Using mock file key.\n');
    figmaFileKey = 'mock-file-key';
  }
  
  const figmaPageId = await question('Enter page ID (optional, press Enter to skip): ');
  
  // Step 3: Select component
  console.log('\n📋 STEP 3: Select Component to Export\n');
  console.log('Available test components:');
  console.log('  1. MyTeams Screen (MyTeamsList)');
  console.log('  2. LeagueRow Component');
  console.log('  3. Custom path\n');
  
  const choice = await question('Choose (1-3): ');
  
  let componentPath;
  let componentName;
  
  switch (choice.trim()) {
    case '1':
      componentPath = path.resolve(__dirname, '../../../client/laxFan/src/views/MyTeams/_screens/MyTeams.tsx');
      componentName = 'MyTeamsList';
      break;
    case '2':
      componentPath = path.resolve(__dirname, '../../../client/laxFan/src/views/Leagues/_components/LeagueRow.tsx');
      componentName = 'LeagueRow';
      break;
    case '3':
      const customPath = await question('Enter component path (relative to client/laxFan): ');
      componentPath = path.resolve(__dirname, '../../../client/laxFan', customPath);
      componentName = path.basename(customPath, '.tsx');
      break;
    default:
      console.log('\n❌ Invalid choice. Using MyTeams as default.');
      componentPath = path.resolve(__dirname, '../../../client/laxFan/src/views/MyTeams/_screens/MyTeams.tsx');
      componentName = 'MyTeamsList';
  }
  
  console.log(`\n✅ Selected: ${componentName}`);
  console.log(`   Path: ${componentPath.replace(__dirname, '...')}\n`);
  
  // Verify file exists
  if (!fs.existsSync(componentPath)) {
    console.log(`❌ File not found: ${componentPath}`);
    rl.close();
    process.exit(1);
  }

  // Step 4: Parse component
  console.log('═══════════════════════════════════════════════════════');
  console.log('🔍 STEP 4: Parsing Component');
  console.log('═══════════════════════════════════════════════════════\n');
  
  let parsed;
  try {
    parsed = parseRNComponent(componentPath);
    console.log('✅ Component parsed successfully!\n');
    console.log('Details:');
    console.log(`  Component: ${parsed.componentName || 'Unknown'}`);
    console.log(`  Props: ${parsed.props.length > 0 ? parsed.props.join(', ') : 'None'}`);
    console.log(`  Style refs: ${parsed.styleReferences.length}`);
    console.log(`  JSX structure: ${parsed.jsx ? 'Found' : 'Not found'}`);
  } catch (error) {
    console.log(`❌ Error parsing component: ${error.message}`);
    console.log(error.stack);
    rl.close();
    process.exit(1);
  }

  // Step 5: Create mock styles
  console.log('\n═══════════════════════════════════════════════════════');
  console.log('🎨 STEP 5: Loading Styles');
  console.log('═══════════════════════════════════════════════════════\n');
  
  console.log('⚠️  Note: Using mock styles (GlobalStyles is dynamic)');
  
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
    ButtonStyles: {
      leagueListButton: {
        backgroundColor: '#16213e',
        padding: 16,
        borderRadius: 8,
        flexDirection: 'column',
      },
      leagueListSecondaryButtonText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
      },
    },
  };
  
  console.log('✅ Mock styles loaded\n');

  // Step 6: Generate Figma structure
  console.log('═══════════════════════════════════════════════════════');
  console.log('🎨 STEP 6: Generating Figma Structure');
  console.log('═══════════════════════════════════════════════════════\n');
  
  const figmaConfig = {
    figmaFileKey: figmaFileKey,
    figmaPageId: figmaPageId.trim() || 'default-page',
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
    console.log(`  Nodes: ${result.createdNodes?.length || 0}`);
    
    if (result.nodeStructure) {
      console.log(`  Structure: ${JSON.stringify(result.nodeStructure).length} characters`);
    }
    
    if (result.errors && result.errors.length > 0) {
      console.log('\n⚠️  Errors:');
      result.errors.forEach(err => console.log(`  - ${err}`));
    }
    
  } catch (error) {
    console.log(`❌ Error generating structure: ${error.message}`);
    console.log(error.stack);
    rl.close();
    process.exit(1);
  }

  // Step 7: Save results
  console.log('\n═══════════════════════════════════════════════════════');
  console.log('💾 STEP 7: Saving Results');
  console.log('═══════════════════════════════════════════════════════\n');
  
  const outputDir = path.resolve(__dirname, '../../../UIDesign/exports-react-native-to-figma');
  const outputFile = path.join(outputDir, `${componentName}-export.json`);
  
  const exportData = {
    component: result.componentName,
    sourceFile: `laxFan/src/views/${componentPath.split('/src/views/')[1]}`,
    exportDate: new Date().toISOString().split('T')[0],
    figmaFileKey: figmaFileKey,
    figmaPageId: figmaPageId.trim() || 'default-page',
    figmaStructure: result.nodeStructure,
    metadata: {
      totalNodes: countNodes(result.nodeStructure),
      hasApiToken: !!apiToken,
      exported: result.success,
    },
  };
  
  fs.writeFileSync(outputFile, JSON.stringify(exportData, null, 2));
  console.log(`✅ Saved to: ${path.relative(process.cwd(), outputFile)}\n`);

  // Step 8: Summary
  console.log('═══════════════════════════════════════════════════════');
  console.log('✨ EXPORT COMPLETE');
  console.log('═══════════════════════════════════════════════════════\n');
  
  if (apiToken) {
    console.log('📝 What happened:');
    console.log('  ✅ Component parsed');
    console.log('  ✅ Styles mapped');
    console.log('  ✅ Figma structure generated');
    console.log('  ⚠️  Figma API has limited write access');
    console.log('  💾 JSON structure saved\n');
    
    console.log('🔄 Next Steps:');
    console.log('  1. Review the JSON structure');
    console.log('  2. Create a Figma plugin to import the structure');
    console.log('  3. Or manually recreate in Figma using the JSON as reference\n');
    
    if (result.figmaUrl) {
      console.log(`🔗 Figma URL: ${result.figmaUrl}\n`);
    }
  } else {
    console.log('📝 Mock Export Complete:');
    console.log('  ✅ Component structure extracted');
    console.log('  ✅ JSON saved for reference');
    console.log('  ℹ️  No actual Figma nodes created (no API token)\n');
    
    console.log('🔄 To do a real export:');
    console.log('  1. Set FIGMA_API_TOKEN');
    console.log('  2. Run this script again\n');
  }
  
  console.log(`📄 View the output: ${outputFile}\n`);
  
  rl.close();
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
  rl.close();
  process.exit(1);
});

