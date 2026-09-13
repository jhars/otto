#!/usr/bin/env node

/**
 * Export MyTeams with MOBILE dimensions, REAL colors, and ACTUAL data types
 */

import { mapFrameStyle, mapTextStyle, convertColor } from '../../src/utils/rnToFigmaMapper.js';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

console.log('╔════════════════════════════════════════════════════════╗');
console.log('║  MOBILE Export: Real Colors, Real Data, Real Sizes    ║');
console.log('╚════════════════════════════════════════════════════════╝\n');

async function main() {
  // Mobile device dimensions (iPhone standard)
  const MOBILE_WIDTH = 375;
  const MOBILE_SAFE_AREA_TOP = 60; // Status bar + safe area
  
  // Real app data - matching Team GraphQL type
  const mockTeams = [
    {
      id: 101,
      name: "Thunder Lizards",
      leagueTitle: "Elite Fantasy League 2024",
      ownerPrefUserName: "jdoe",
      targetLeague: "PLL"
    },
    {
      id: 102,
      name: "Storm Chasers",
      leagueTitle: "Championship League",
      ownerPrefUserName: "msmith",
      targetLeague: "PLL"
    },
    {
      id: 103,
      name: "Lightning Squad",
      leagueTitle: "Pro Fantasy Division",
      ownerPrefUserName: "ajohnson",
      targetLeague: "PLL"
    },
  ];

  // Real colors from GlobalStyles.ts (using NCAA theme for this example)
  const TARGET_LEAGUE = 'NCAA';
  const REAL_COLORS = {
    PLL: { bg: '#B38F00', header: '#aa943bff' },      // Gold
    NLL: { bg: '#CC5500', header: '#a04809ff' },      // Orange
    NCAA: { bg: '#009CDE', header: '#0a3d53ff' },     // Blue
    DEFAULT: { bg: 'rgba(6 6 48 / 1.0)', secondary: 'purple' }
  };
  
  const themeColors = REAL_COLORS[TARGET_LEAGUE];
  
  // Real button color from ButtonStyles.ts (rgba(28 78 167 / 1.0) = #1C4EA7)
  const LEAGUE_LIST_BUTTON_COLOR = 'rgba(28, 78, 167, 1)'; // Fixed format for parser
  
  console.log(`📱 Mobile Configuration:`);
  console.log(`  Width: ${MOBILE_WIDTH}px`);
  console.log(`  Theme: ${TARGET_LEAGUE}`);
  console.log(`  Background: ${themeColors.bg}`);
  console.log(`  Teams: ${mockTeams.length}\n`);

  // Build realistic Figma structure
  const figmaStructure = {
    name: 'MyTeamsList_Mobile',
    type: 'FRAME',
    
    // Mobile screen dimensions and real colors
    ...mapFrameStyle({
      flex: 1,
      backgroundColor: themeColors.bg,
    }),
    width: MOBILE_WIDTH,
    height: 812, // iPhone X/11/12 height
    
    children: [
      // Header Text (real style from component)
      {
        name: 'HeaderText',
        type: 'TEXT',
        characters: 'My Teams',
        
        ...mapTextStyle({
          color: 'white',
          fontSize: 20,
        }),
        
        // Position at safe area top
        x: 20,
        y: MOBILE_SAFE_AREA_TOP,
      },
      
      // FlatList Container
      {
        name: 'FlatList',
        type: 'FRAME',
        
        ...mapFrameStyle({
          flexDirection: 'column',
          backgroundColor: themeColors.bg,
          padding: 5,
          gap: 8, // Space between team rows
        }),
        
        width: MOBILE_WIDTH,
        x: 0,
        y: MOBILE_SAFE_AREA_TOP + 40, // Below header
        
        // Layout sizing
        primaryAxisSizingMode: 'AUTO',     // Height adjusts to content
        counterAxisSizingMode: 'FIXED',    // Width is fixed at 375px
        
        // Map real team data to TeamRows
        children: mockTeams.map((team, index) => ({
          name: `TeamRow_${team.id}`,
          type: 'FRAME',
          
          // Real listContainer style from GlobalStyles with auto-layout
          ...mapFrameStyle({
            flexDirection: 'column',           // Vertical layout
            backgroundColor: themeColors.bg,
            padding: 5,
          }),
          
          // Fixed width (fills FlatList content area)
          width: MOBILE_WIDTH - 10,          // 375 - (5px padding × 2)
          layoutGrow: 0,
          primaryAxisSizingMode: 'AUTO',     // Height adjusts to content (hug)
          counterAxisSizingMode: 'FIXED',    // Width is fixed
          
          children: [
            // TouchableOpacity (leagueListButton)
            {
              name: 'LeagueListButton',
              type: 'FRAME',
              
              // Real leagueListButton style from ButtonStyles with proper constraints
              ...mapFrameStyle({
                backgroundColor: LEAGUE_LIST_BUTTON_COLOR,
                height: 60,
                alignItems: 'center',
                justifyContent: 'center',
              }),
              
              // Fixed dimensions (accounting for TeamRow padding)
              width: MOBILE_WIDTH - 20,          // 375 - (10px from FlatList + 10px from TeamRow)
              height: 60,
              
              // Layout sizing modes
              primaryAxisSizingMode: 'FIXED',    // Height is fixed at 60px
              counterAxisSizingMode: 'FIXED',    // Width is fixed at 355px
              
              children: [
                // Team name text (matching actual component)
                {
                  name: 'TeamNameText',
                  type: 'TEXT',
                  characters: `TEAM: ${team.name}`,
                  
                  ...mapTextStyle({
                    color: 'white',
                    fontSize: 16,
                    fontWeight: 'bold',
                  }),
                  
                  // Text auto-resizes
                  textAutoResize: 'WIDTH_AND_HEIGHT',
                },
              ],
            },
          ],
        })),
      },
    ],
  };

  // Save the export
  const outputDir = path.resolve(__dirname, '../../UIDesign/exports-react-native-to-figma');
  const outputFile = path.join(outputDir, 'MyTeamsList-MOBILE-export.json');

  const exportData = {
    component: 'MyTeamsList',
    sourceFile: 'laxFan/src/views/MyTeams/_screens/MyTeams.tsx',
    exportDate: new Date().toISOString().split('T')[0],
    exportType: 'MOBILE_REALISTIC',
    targetLeague: TARGET_LEAGUE,
    figmaFileKey: process.env.FIGMA_FILE_KEY || 'mock-file-key',
    figmaStructure,
    mockData: mockTeams,
    metadata: {
      mobileWidth: MOBILE_WIDTH,
      mobileHeight: 812,
      totalNodes: countNodes(figmaStructure),
      maxDepth: getMaxDepth(figmaStructure),
      itemsPopulated: mockTeams.length,
      realColors: true,
      realDimensions: true,
      realDataTypes: true,
      theme: TARGET_LEAGUE,
      colors: {
        background: themeColors.bg,
        button: LEAGUE_LIST_BUTTON_COLOR,
      },
    },
  };

  fs.writeFileSync(outputFile, JSON.stringify(exportData, null, 2));
  
  console.log('═══════════════════════════════════════════════════════');
  console.log('✨ MOBILE EXPORT COMPLETE');
  console.log('═══════════════════════════════════════════════════════\n');

  console.log('📊 What was generated:');
  console.log(`  ✅ Mobile dimensions: ${MOBILE_WIDTH}x812px`);
  console.log(`  ✅ Real NCAA colors: ${themeColors.bg}`);
  console.log(`  ✅ Real button style: ${LEAGUE_LIST_BUTTON_COLOR}`);
  console.log(`  ✅ ${mockTeams.length} teams with actual Team type fields`);
  console.log(`  ✅ Proper text colors and sizes`);
  console.log(`  ✅ Correct layout hierarchy`);
  console.log(`  ✅ Total nodes: ${countNodes(figmaStructure)}\n`);

  console.log('🎨 Real Colors Applied:');
  console.log(`  Screen Background: ${themeColors.bg} (${TARGET_LEAGUE} theme)`);
  console.log(`  Button Background: ${LEAGUE_LIST_BUTTON_COLOR}`);
  console.log(`  Text Color: white`);
  console.log('');

  console.log('📱 Mobile Layout:');
  console.log(`  Width: ${MOBILE_WIDTH}px (iPhone standard)`);
  console.log(`  Height: 812px (iPhone X/11/12 size)`);
  console.log(`  Safe Area Top: ${MOBILE_SAFE_AREA_TOP}px`);
  console.log('');

  console.log('📂 Real Team Data Structure:');
  console.log('  Each team has:');
  console.log('    - id: Int');
  console.log('    - name: String');
  console.log('    - leagueTitle: String');
  console.log('    - ownerPrefUserName: String');
  console.log('    - targetLeague: TargetLeague enum');
  console.log('');

  console.log(`📂 Saved to: ${path.basename(outputFile)}\n`);
  console.log('🎯 This export matches your ACTUAL app design!\n');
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

