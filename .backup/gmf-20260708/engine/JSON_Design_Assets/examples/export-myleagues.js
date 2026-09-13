#!/usr/bin/env node

/**
 * Export MyLeaguesHomeScreen to Figma with proper mobile dimensions and real styles
 * This demonstrates the reusability of our system for any component!
 */

import { mapFrameStyle, mapTextStyle } from '../../src/utils/rnToFigmaMapper.js';
import { getDevicePreset } from '../../src/config/devicePresets.js';
import { getStandardListLayout } from '../../src/utils/layoutCalculator.js';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

console.log('╔════════════════════════════════════════════════════════╗');
console.log('║    Export: MyLeaguesHomeScreen                         ║');
console.log('╚════════════════════════════════════════════════════════╝\n');

async function main() {
  // Get device preset
  const device = getDevicePreset('iphone-12');
  const MOBILE_WIDTH = device.width;
  const MOBILE_HEIGHT = device.height;
  const SAFE_AREA_TOP = device.safeAreaTop;
  
  // Theme (using NCAA as example)
  const TARGET_LEAGUE = 'NCAA';
  const THEME_COLORS = {
    PLL: { bg: '#B38F00', header: '#aa943bff' },
    NLL: { bg: '#CC5500', header: '#a04809ff' },
    NCAA: { bg: '#009CDE', header: '#0a3d53ff' },
  };
  
  const themeColors = THEME_COLORS[TARGET_LEAGUE];
  
  // Button styles (from ButtonStyles.actionButton)
  const ACTION_BUTTON_COLOR = 'rgb(81, 87, 81)'; // Dark gray
  
  console.log(`📱 Configuration:`);
  console.log(`  Device: ${device.name}`);
  console.log(`  Size: ${MOBILE_WIDTH}×${MOBILE_HEIGHT}px`);
  console.log(`  Theme: ${TARGET_LEAGUE}`);
  console.log(`  Background: ${themeColors.bg}\n`);
  
  // Build Figma structure
  const figmaStructure = {
    name: 'MyLeaguesHomeScreen',
    type: 'FRAME',
    
    // Screen container
    ...mapFrameStyle({
      flex: 1,
      backgroundColor: themeColors.bg,
    }),
    
    width: MOBILE_WIDTH,
    height: MOBILE_HEIGHT,
    
    children: [
      // Title Text
      {
        name: 'TitleText',
        type: 'TEXT',
        characters: 'MyLeaguesHomeScreen',
        
        ...mapTextStyle({
          color: 'white',
          fontSize: 20,
        }),
        
        x: 20,
        y: SAFE_AREA_TOP,
      },
      
      // Buttons Container
      {
        name: 'ButtonsContainer',
        type: 'FRAME',
        
        ...mapFrameStyle({
          flexDirection: 'column',
          backgroundColor: themeColors.bg,
          gap: 5,
        }),
        
        width: MOBILE_WIDTH,
        x: 0,
        y: SAFE_AREA_TOP + 40,
        
        primaryAxisSizingMode: 'AUTO',
        counterAxisSizingMode: 'FIXED',
        
        children: [
          // Button 1: Find Leagues to Join
          {
            name: 'FindLeaguesButton',
            type: 'FRAME',
            
            ...mapFrameStyle({
              backgroundColor: ACTION_BUTTON_COLOR,
              height: 35,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 20,
            }),
            
            width: MOBILE_WIDTH - 10, // 5px margin on each side
            height: 35,
            
            primaryAxisSizingMode: 'FIXED',
            counterAxisSizingMode: 'FIXED',
            
            children: [{
              name: 'ButtonText',
              type: 'TEXT',
              characters: 'Find Leagues to Join',
              
              ...mapTextStyle({
                color: 'aliceblue',
                fontSize: 16,
                fontWeight: 'bold',
              }),
            }],
          },
          
          // Button 2: Create New League
          {
            name: 'CreateLeagueButton',
            type: 'FRAME',
            
            ...mapFrameStyle({
              backgroundColor: ACTION_BUTTON_COLOR,
              height: 35,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 20,
            }),
            
            width: MOBILE_WIDTH - 10,
            height: 35,
            
            primaryAxisSizingMode: 'FIXED',
            counterAxisSizingMode: 'FIXED',
            
            children: [{
              name: 'ButtonText',
              type: 'TEXT',
              characters: 'Create New League',
              
              ...mapTextStyle({
                color: 'aliceblue',
                fontSize: 16,
                fontWeight: 'bold',
              }),
            }],
          },
          
          // MyLeaguesList container placeholder
          {
            name: 'MyLeaguesListContainer',
            type: 'FRAME',
            
            ...mapFrameStyle({
              backgroundColor: themeColors.bg,
              padding: 20,
            }),
            
            width: MOBILE_WIDTH,
            
            primaryAxisSizingMode: 'AUTO',
            counterAxisSizingMode: 'FIXED',
            
            children: [{
              name: 'PlaceholderText',
              type: 'TEXT',
              characters: 'MyLeaguesList Component',
              
              ...mapTextStyle({
                color: 'white',
                fontSize: 14,
              }),
            }],
          },
        ],
      },
    ],
  };
  
  // Save export
  const outputDir = path.resolve(__dirname, '../../UIDesign/exports-react-native-to-figma');
  const outputFile = path.join(outputDir, 'MyLeaguesHomeScreen-MOBILE-export.json');
  
  const exportData = {
    component: 'MyLeaguesHomeScreen',
    sourceFile: 'laxFan/src/views/Leagues/_screens/MyLeaguesHomeScreen.tsx',
    exportDate: new Date().toISOString().split('T')[0],
    exportType: 'MOBILE_REALISTIC',
    targetLeague: TARGET_LEAGUE,
    figmaFileKey: process.env.FIGMA_FILE_KEY || 'mock-file-key',
    figmaStructure,
    metadata: {
      device: device.name,
      mobileWidth: MOBILE_WIDTH,
      mobileHeight: MOBILE_HEIGHT,
      totalNodes: countNodes(figmaStructure),
      maxDepth: getMaxDepth(figmaStructure),
      realColors: true,
      realDimensions: true,
      theme: TARGET_LEAGUE,
      colors: {
        background: themeColors.bg,
        actionButton: ACTION_BUTTON_COLOR,
      },
    },
  };
  
  fs.writeFileSync(outputFile, JSON.stringify(exportData, null, 2));
  
  console.log('═══════════════════════════════════════════════════════');
  console.log('✨ EXPORT COMPLETE');
  console.log('═══════════════════════════════════════════════════════\n');
  
  console.log('📊 What was generated:');
  console.log(`  ✅ Screen: ${MOBILE_WIDTH}×${MOBILE_HEIGHT}px`);
  console.log(`  ✅ Title: "MyLeaguesHomeScreen"`);
  console.log(`  ✅ 2 action buttons (35px height)`);
  console.log(`  ✅ Placeholder for MyLeaguesList`);
  console.log(`  ✅ Real NCAA colors: ${themeColors.bg}`);
  console.log(`  ✅ Real button color: ${ACTION_BUTTON_COLOR}`);
  console.log(`  ✅ Total nodes: ${countNodes(figmaStructure)}\n`);
  
  console.log(`📂 Saved to: ${path.basename(outputFile)}\n`);
  console.log('🎯 Ready to import to Figma!\n');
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

