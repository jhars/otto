#!/usr/bin/env node

import { parseRNComponent, parseStyleSheet } from '../../src/parsers/rnComponentParser.js';
import { generateFigmaFromComponent } from '../../src/figma/figmaCodeGenerator.js';
import { expandComponentWithData } from '../../src/utils/componentExpander.js';
import { generateMockData } from '../../src/utils/mockDataGenerator.js';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

console.log('╔════════════════════════════════════════════════════════╗');
console.log('║    FULL Export: MyTeams with Populated Data           ║');
console.log('╚════════════════════════════════════════════════════════╝\n');

async function main() {
  const componentPath = path.resolve(__dirname, '../../../client/laxFan/src/views/MyTeams/_screens/MyTeams.tsx');
  const componentName = 'MyTeamsList';
  const figmaFileKey = process.env.FIGMA_FILE_KEY || 'mock-file-key';
  const apiToken = process.env.FIGMA_API_TOKEN;

  console.log('📋 Configuration:');
  console.log(`  Component: ${componentName}`);
  console.log(`  Mode: FULL EXPANSION with mock data`);
  console.log(`  API Token: ${apiToken ? '✅ SET' : '⚠️  Mock mode'}\n`);

  // Step 1: Parse main component
  console.log('═══════════════════════════════════════════════════════');
  console.log('🔍 Step 1: Parsing MyTeams Screen');
  console.log('═══════════════════════════════════════════════════════\n');

  const parsed = parseRNComponent(componentPath);
  console.log(`✅ Parsed: ${parsed.componentName}`);
  console.log(`   Root: ${parsed.jsx?.name}`);
  console.log(`   Children: ${parsed.jsx?.children?.length || 0}\n`);

  // Step 2: Parse TeamRow component (child component)
  console.log('═══════════════════════════════════════════════════════');
  console.log('🔍 Step 2: Parsing TeamRow Child Component');
  console.log('═══════════════════════════════════════════════════════\n');

  const teamRowPath = path.resolve(__dirname, '../../../client/laxFan/src/views/TeamPortal/_components/TeamRow.tsx');
  
  let teamRowParsed = null;
  let teamRowStyles = {};
  
  if (fs.existsSync(teamRowPath)) {
    try {
      teamRowParsed = parseRNComponent(teamRowPath);
      const teamRowStyleData = parseStyleSheet(teamRowPath, teamRowParsed.imports?.styles || []);
      teamRowStyles = teamRowStyleData.styles;
      
      console.log(`✅ Parsed TeamRow component`);
      console.log(`   Name: ${teamRowParsed.componentName}`);
      console.log(`   Root: ${teamRowParsed.jsx?.name}`);
      console.log(`   Styles: ${Object.keys(teamRowStyles).length} StyleSheets\n`);
    } catch (error) {
      console.log(`⚠️  Could not parse TeamRow: ${error.message}\n`);
    }
  } else {
    console.log(`⚠️  TeamRow file not found at expected location\n`);
  }

  // Step 3: Generate mock data
  console.log('═══════════════════════════════════════════════════════');
  console.log('🎲 Step 3: Generating Mock Team Data');
  console.log('═══════════════════════════════════════════════════════\n');

  const mockTeams = generateMockData('TeamRow', 3);
  
  console.log('Generated 3 mock teams:');
  mockTeams.forEach((team, i) => {
    console.log(`  ${i + 1}. ${team.name} (${team.wins}-${team.losses}, ${team.points} pts)`);
  });
  console.log('');

  // Step 4: Build expanded JSX with populated FlatList
  console.log('═══════════════════════════════════════════════════════');
  console.log('🏗️  Step 4: Expanding FlatList with Real Data');
  console.log('═══════════════════════════════════════════════════════\n');

  const expandedJsx = JSON.parse(JSON.stringify(parsed.jsx)); // Deep clone
  
  // Find FlatList and populate
  const flatListNode = findElementInJsx(expandedJsx, 'FlatList');
  
  if (flatListNode && teamRowParsed) {
    console.log('✅ Found FlatList - populating with TeamRow instances...\n');
    
    flatListNode.children = mockTeams.map((teamData, index) => {
      // Clone TeamRow JSX for each item
      const teamRowInstance = JSON.parse(JSON.stringify(teamRowParsed.jsx));
      
      // Populate with actual data
      populateTextContent(teamRowInstance, teamData, index);
      
      return teamRowInstance;
    });
    
    console.log(`✅ Created ${flatListNode.children.length} TeamRow instances\n`);
  } else {
    console.log('⚠️  Creating placeholder items (TeamRow not found)\n');
    
    if (flatListNode) {
      flatListNode.children = mockTeams.map((team, i) => ({
        type: 'element',
        name: 'View',
        props: {
          style: {
            padding: 16,
            marginBottom: 8,
            backgroundColor: '#ffffff',
            borderRadius: 8,
          },
        },
        children: [
          {
            type: 'element',
            name: 'Text',
            props: {
              style: { fontSize: 16, fontWeight: 'bold', color: '#000' },
            },
            children: [{ type: 'text', value: team.name }],
          },
          {
            type: 'element',
            name: 'Text',
            props: {
              style: { fontSize: 14, color: '#666' },
            },
            children: [{ type: 'text', value: `Record: ${team.wins}-${team.losses} | Points: ${team.points}` }],
          },
        ],
      }));
    }
  }

  // Step 5: Create comprehensive mock styles
  console.log('═══════════════════════════════════════════════════════');
  console.log('🎨 Step 5: Applying Comprehensive Styles');
  console.log('═══════════════════════════════════════════════════════\n');

  const comprehensiveStyles = {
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
        shadowColor: '#000',
        shadowOpacity: 0.2,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 3 },
      },
    },
    ...teamRowStyles,
  };

  console.log('Styles available:');
  Object.keys(comprehensiveStyles).forEach(sheet => {
    console.log(`  - ${sheet}: ${Object.keys(comprehensiveStyles[sheet]).length} styles`);
  });
  console.log('');

  // Step 6: Generate Figma structure
  console.log('═══════════════════════════════════════════════════════');
  console.log('🎨 Step 6: Generating Complete Figma Structure');
  console.log('═══════════════════════════════════════════════════════\n');

  const figmaConfig = {
    figmaFileKey,
    figmaPageId: 'components-page',
    figmaApiToken: apiToken || 'mock-token',
    defaultFontFamily: 'Inter',
    componentPrefix: 'RN_',
  };

  const expandedComponent = {
    ...parsed,
    jsx: expandedJsx,
  };

  const result = await generateFigmaFromComponent(expandedComponent, comprehensiveStyles, figmaConfig);

  console.log('✅ Figma structure generated!\n');
  console.log(`  Total nodes: ${countNodes(result.nodeStructure)}`);
  console.log(`  Depth: ${getMaxDepth(result.nodeStructure)} levels\n`);

  // Step 7: Save
  console.log('═══════════════════════════════════════════════════════');
  console.log('💾 Step 7: Saving Full Export');
  console.log('═══════════════════════════════════════════════════════\n');

  const outputDir = path.resolve(__dirname, '../../../UIDesign/exports-react-native-to-figma');
  const outputFile = path.join(outputDir, `${componentName}-FULL-export.json`);

  const exportData = {
    component: result.componentName,
    sourceFile: 'laxFan/src/views/MyTeams/_screens/MyTeams.tsx',
    exportDate: new Date().toISOString().split('T')[0],
    exportType: 'FULL_EXPANSION',
    figmaFileKey,
    figmaStructure: result.nodeStructure,
    mockData: mockTeams,
    metadata: {
      totalNodes: countNodes(result.nodeStructure),
      maxDepth: getMaxDepth(result.nodeStructure),
      hasApiToken: !!apiToken,
      mockMode: !apiToken,
      itemsPopulated: mockTeams.length,
      childComponent: teamRowParsed ? 'TeamRow (expanded)' : 'Placeholder',
    },
  };

  fs.writeFileSync(outputFile, JSON.stringify(exportData, null, 2));
  
  console.log(`✅ Saved to: ${path.basename(outputFile)}\n`);

  // Summary
  console.log('═══════════════════════════════════════════════════════');
  console.log('✨ FULL EXPORT COMPLETE');
  console.log('═══════════════════════════════════════════════════════\n');

  console.log('📊 What was generated:');
  console.log(`  ✅ MyTeams screen with header`);
  console.log(`  ✅ FlatList with ${mockTeams.length} populated items`);
  console.log(`  ✅ ${teamRowParsed ? 'Real TeamRow components' : 'Placeholder items'}`);
  console.log(`  ✅ All styles applied`);
  console.log(`  ✅ Total nodes: ${countNodes(result.nodeStructure)}`);
  console.log(`  ✅ Mock team data included\n`);

  console.log('📂 Files:');
  console.log(`  - ${path.basename(outputFile)}`);
  console.log(`\n🎯 Ready to import to Figma!\n`);
}

// Helper functions
function findElementInJsx(jsx, name) {
  if (!jsx) return null;
  if (jsx.type === 'element' && jsx.name === name) return jsx;
  if (jsx.children) {
    for (const child of jsx.children) {
      const found = findElementInJsx(child, name);
      if (found) return found;
    }
  }
  return null;
}

function populateTextContent(jsx, data, index) {
  if (!jsx) return;
  
  if (jsx.children) {
    jsx.children.forEach((child, i) => {
      if (child.type === 'text' && child.value.includes('expression')) {
        // Replace generic {expression} with actual data
        if (data.name) {
          child.value = data.name;
        } else if (data.title) {
          child.value = data.title;
        }
      } else if (child.type === 'element') {
        populateTextContent(child, data, index);
      }
    });
  }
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

function getMaxDepth(node, depth = 1) {
  if (!node || !node.children || node.children.length === 0) {
    return depth;
  }
  const childDepths = node.children.map(child => getMaxDepth(child, depth + 1));
  return Math.max(...childDepths);
}

main().catch(error => {
  console.error('\n❌ Error:', error.message);
  console.error(error.stack);
  process.exit(1);
});

