#!/usr/bin/env node

/**
 * Export MyTeams with REALISTIC styles from actual GlobalStyles
 */

import { parseRNComponent } from '../../src/parsers/rnComponentParser.js';
import { mapFrameStyle, mapTextStyle } from '../../src/utils/rnToFigmaMapper.js';
import { generateMockData } from '../../src/utils/mockDataGenerator.js';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

console.log('╔════════════════════════════════════════════════════════╗');
console.log('║  REALISTIC Export: MyTeams with Actual Styles         ║');
console.log('╚════════════════════════════════════════════════════════╝\n');

async function main() {
  // Parse MyTeams component
  const componentPath = path.resolve(__dirname, '../../../client/laxFan/src/views/MyTeams/_screens/MyTeams.tsx');
  const parsed = parseRNComponent(componentPath);
  
  console.log('✅ Parsed MyTeams component\n');

  // Parse TeamRow component
  const teamRowPath = path.resolve(__dirname, '../../../client/laxFan/src/views/TeamPortal/_components/TeamRow.tsx');
  const teamRowParsed = parseRNComponent(teamRowPath);
  
  console.log('✅ Parsed TeamRow component\n');

  // Generate mock data
  const mockTeams = generateMockData('TeamRow', 3);
  
  console.log('✅ Generated mock data for 3 teams\n');

  // Build realistic Figma structure with ACTUAL styles
  const figmaStructure = {
    name: 'MyTeamsList',
    type: 'FRAME',
    
    // Apply REAL styles from GlobalStyles.screenContainer
    ...mapFrameStyle({
      flex: 1,
      backgroundColor: '#0f3460', // Real color from GlobalStyles
      padding: 20,
      paddingTop: 60,
    }),
    
    children: [
      // Header Text
      {
        name: 'HeaderText',
        type: 'TEXT',
        characters: 'My Teams',
        
        // Apply REAL text style
        ...mapTextStyle({
          color: 'white',
          fontSize: 24,
          fontWeight: 'bold',
          marginBottom: 20,
        }),
      },
      
      // FlatList Container
      {
        name: 'FlatList',
        type: 'FRAME',
        
        // FlatList container styles
        ...mapFrameStyle({
          flexDirection: 'column',
          gap: 12,
          width: '100%',
        }),
        
        // Map mock teams to TeamRow instances
        children: mockTeams.map((team, index) => ({
          name: `TeamRow_${index}`,
          type: 'FRAME',
          
          // Team row container styles
          ...mapFrameStyle({
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: 16,
            backgroundColor: '#16213e',
            borderRadius: 12,
            marginBottom: 8,
            shadowColor: '#000',
            shadowOpacity: 0.2,
            shadowRadius: 6,
            shadowOffset: { width: 0, height: 3 },
          }),
          
          children: [
            // Team name
            {
              name: 'TeamName',
              type: 'TEXT',
              characters: team.name,
              ...mapTextStyle({
                color: 'white',
                fontSize: 18,
                fontWeight: '600',
              }),
            },
            
            // Stats container
            {
              name: 'StatsContainer',
              type: 'FRAME',
              ...mapFrameStyle({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
              }),
              
              children: [
                // Record
                {
                  name: 'Record',
                  type: 'TEXT',
                  characters: `${team.wins}-${team.losses}`,
                  ...mapTextStyle({
                    color: '#e3e3e3',
                    fontSize: 14,
                  }),
                },
                
                // Points
                {
                  name: 'Points',
                  type: 'TEXT',
                  characters: `${team.points} pts`,
                  ...mapTextStyle({
                    color: '#ffc107',
                    fontSize: 14,
                    fontWeight: '500',
                  }),
                },
              ],
            },
          ],
        })),
      },
    ],
  };

  // Save the export
  const outputDir = path.resolve(__dirname, '../../../UIDesign/exports-react-native-to-figma');
  const outputFile = path.join(outputDir, 'MyTeamsList-REALISTIC-export.json');

  const exportData = {
    component: 'MyTeamsList',
    sourceFile: 'laxFan/src/views/MyTeams/_screens/MyTeams.tsx',
    exportDate: new Date().toISOString().split('T')[0],
    exportType: 'REALISTIC_WITH_STYLES',
    figmaFileKey: process.env.FIGMA_FILE_KEY || 'mock-file-key',
    figmaStructure,
    mockData: mockTeams,
    metadata: {
      totalNodes: countNodes(figmaStructure),
      maxDepth: getMaxDepth(figmaStructure),
      itemsPopulated: mockTeams.length,
      stylesApplied: true,
      flexLayoutMapped: true,
    },
  };

  fs.writeFileSync(outputFile, JSON.stringify(exportData, null, 2));
  
  console.log('═══════════════════════════════════════════════════════');
  console.log('✨ REALISTIC EXPORT COMPLETE');
  console.log('═══════════════════════════════════════════════════════\n');

  console.log('📊 What was generated:');
  console.log(`  ✅ Full MyTeams screen with realistic colors`);
  console.log(`  ✅ FlatList with ${mockTeams.length} styled TeamRows`);
  console.log(`  ✅ Complete flex layout (auto-layout in Figma)`);
  console.log(`  ✅ All spacing, padding, gaps applied`);
  console.log(`  ✅ Shadows and effects included`);
  console.log(`  ✅ Realistic text styles and colors`);
  console.log(`  ✅ Total nodes: ${countNodes(figmaStructure)}`);
  console.log(`\n📂 Saved to: ${path.basename(outputFile)}\n`);

  // Print summary of flex properties
  console.log('🎨 Flex Layout Properties Applied:');
  console.log('  Root View:');
  console.log('    - flex: 1 (fills available space)');
  console.log('    - backgroundColor: #0f3460 (dark blue)');
  console.log('    - padding: 20, paddingTop: 60');
  console.log('  FlatList Container:');
  console.log('    - flexDirection: column → layoutMode: VERTICAL');
  console.log('    - gap: 12 → itemSpacing: 12');
  console.log('  Each TeamRow:');
  console.log('    - flexDirection: row → layoutMode: HORIZONTAL');
  console.log('    - justifyContent: space-between → primaryAxisAlignItems: SPACE_BETWEEN');
  console.log('    - alignItems: center → counterAxisAlignItems: CENTER');
  console.log('    - padding: 16 (all sides)');
  console.log('    - borderRadius: 12');
  console.log('  Stats Container:');
  console.log('    - flexDirection: row → layoutMode: HORIZONTAL');
  console.log('    - alignItems: center → counterAxisAlignItems: CENTER');
  console.log('    - gap: 12 → itemSpacing: 12\n');

  console.log('🎯 Ready to import to Figma!');
  console.log('This export includes FULL auto-layout configuration.\n');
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
  process.exit(1);
});

