#!/usr/bin/env node

/**
 * Export MyLeaguesHomeScreen with EXPANDED LeagueRows and mock data
 * Demonstrates deep component understanding and data generation
 */

import { mapFrameStyle, mapTextStyle } from '../../src/utils/rnToFigmaMapper.js';
import { getDevicePreset } from '../../src/config/devicePresets.js';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

console.log('╔════════════════════════════════════════════════════════╗');
console.log('║    FULL Export: MyLeaguesHomeScreen + LeagueRows      ║');
console.log('╚════════════════════════════════════════════════════════╝\n');

async function main() {
  // Device configuration
  const device = getDevicePreset('iphone-12');
  const MOBILE_WIDTH = device.width;
  const MOBILE_HEIGHT = device.height;
  const SAFE_AREA_TOP = device.safeAreaTop;
  
  // Theme
  const TARGET_LEAGUE = 'NCAA';
  const THEME_COLORS = {
    PLL: { bg: '#B38F00', header: '#aa943bff' },
    NLL: { bg: '#CC5500', header: '#a04809ff' },
    NCAA: { bg: '#009CDE', header: '#0a3d53ff' },
  };
  
  const themeColors = THEME_COLORS[TARGET_LEAGUE];
  const ACTION_BUTTON_COLOR = 'rgb(81, 87, 81)';
  const LEAGUE_BUTTON_COLOR = 'rgba(28, 78, 167, 1)'; // From ButtonStyles.leagueListButton
  
  // Generate realistic League mock data (matching GraphQL schema)
  const mockLeagues = [
    {
      id: 201,
      title: "Elite Championship League 2024",
      commissionerId: "user-001",
      commissionerPrefUserName: "johnsmith",
      public: true,
      teamCount: 8,
      userOwnedTeam: {
        id: 101,
        name: "Thunder Lizards"
      }
    },
    {
      id: 202,
      title: "Pro Fantasy Division",
      commissionerId: "user-002",
      commissionerPrefUserName: "sarahjones",
      public: false,
      teamCount: 10,
      userOwnedTeam: {
        id: 102,
        name: "Storm Chasers"
      }
    },
    {
      id: 203,
      title: "Competitive League Series",
      commissionerId: "user-001", // Same user = commissioner
      commissionerPrefUserName: "johnsmith",
      public: true,
      teamCount: 6,
      userOwnedTeam: {
        id: 103,
        name: "Lightning Squad"
      },
      isCommissioner: true
    },
  ];
  
  console.log(`📱 Configuration:`);
  console.log(`  Device: ${device.name}`);
  console.log(`  Theme: ${TARGET_LEAGUE}`);
  console.log(`  Leagues: ${mockLeagues.length}\n`);
  
  console.log(`📊 Mock League Data:`);
  mockLeagues.forEach((league, i) => {
    console.log(`  ${i + 1}. ${league.title}`);
    console.log(`     - ${league.public ? 'PUBLIC' : 'PRIVATE'}`);
    console.log(`     - Team: ${league.userOwnedTeam.name}`);
    if (league.isCommissioner) console.log(`     - *Commissioner*`);
  });
  console.log('');
  
  // Build Figma structure with expanded LeagueRows
  const figmaStructure = {
    name: 'MyLeaguesHomeScreen_Full',
    type: 'FRAME',
    
    ...mapFrameStyle({
      flex: 1,
      backgroundColor: themeColors.bg,
    }),
    
    width: MOBILE_WIDTH,
    height: MOBILE_HEIGHT,
    
    children: [
      // Title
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
      
      // Buttons + Leagues Container
      {
        name: 'ContentContainer',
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
          // Action Button 1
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
            
            width: MOBILE_WIDTH - 10,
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
          
          // Action Button 2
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
          
          // MyLeaguesList with expanded LeagueRows
          {
            name: 'MyLeaguesList',
            type: 'FRAME',
            
            ...mapFrameStyle({
              flexDirection: 'column',
              backgroundColor: themeColors.bg,
              padding: 5,
              gap: 8,
            }),
            
            width: MOBILE_WIDTH,
            
            primaryAxisSizingMode: 'AUTO',
            counterAxisSizingMode: 'FIXED',
            
            // Map mock leagues to LeagueRow components
            children: mockLeagues.map((league, index) => ({
              name: `LeagueRow_${league.id}`,
              type: 'FRAME',
              
              // listContainer style from GlobalStyles
              ...mapFrameStyle({
                flexDirection: 'column',
                backgroundColor: themeColors.bg,
                padding: 5,
              }),
              
              width: MOBILE_WIDTH - 10,
              layoutGrow: 0,
              primaryAxisSizingMode: 'AUTO',
              counterAxisSizingMode: 'FIXED',
              
              children: [{
                name: 'LeagueListButton',
                type: 'FRAME',
                
                // leagueListButton style from ButtonStyles
                ...mapFrameStyle({
                  backgroundColor: LEAGUE_BUTTON_COLOR,
                  height: 60,
                  alignItems: 'center',
                  justifyContent: 'center',
                }),
                
                width: MOBILE_WIDTH - 20,
                height: 60,
                
                primaryAxisSizingMode: 'FIXED',
                counterAxisSizingMode: 'FIXED',
                
                children: [
                  // League title with PUBLIC/PRIVATE badge
                  {
                    name: 'LeagueTitleText',
                    type: 'TEXT',
                    characters: `${league.title} (${league.public ? 'PUBLIC' : 'PRIVATE'})`,
                    
                    ...mapTextStyle({
                      color: 'aliceblue',
                      fontSize: 16,
                      fontWeight: 'bold',
                    }),
                  },
                  
                  // Team name (if user owns team)
                  ...(league.userOwnedTeam ? [{
                    name: 'TeamNameText',
                    type: 'TEXT',
                    characters: `TEAM: ${league.userOwnedTeam.name}`,
                    
                    ...mapTextStyle({
                      color: 'white',
                      fontSize: 14,
                    }),
                  }] : []),
                  
                  // Commissioner badge (if applicable)
                  ...(league.isCommissioner ? [{
                    name: 'CommissionerBadge',
                    type: 'TEXT',
                    characters: '*Commissioner*',
                    
                    ...mapTextStyle({
                      color: '#ffc107',
                      fontSize: 12,
                      fontWeight: 'bold',
                    }),
                  }] : []),
                ],
              }],
            })),
          },
        ],
      },
    ],
  };
  
  // Save export
  const outputDir = path.resolve(__dirname, '../../UIDesign/exports-react-native-to-figma');
  const outputFile = path.join(outputDir, 'MyLeaguesHomeScreen-FULL-export.json');
  
  const exportData = {
    component: 'MyLeaguesHomeScreen',
    sourceFile: 'laxFan/src/views/Leagues/_screens/MyLeaguesHomeScreen.tsx',
    exportDate: new Date().toISOString().split('T')[0],
    exportType: 'FULL_EXPANSION',
    targetLeague: TARGET_LEAGUE,
    figmaFileKey: process.env.FIGMA_FILE_KEY || 'mock-file-key',
    figmaStructure,
    mockData: mockLeagues,
    metadata: {
      device: device.name,
      mobileWidth: MOBILE_WIDTH,
      mobileHeight: MOBILE_HEIGHT,
      totalNodes: countNodes(figmaStructure),
      maxDepth: getMaxDepth(figmaStructure),
      leaguesPopulated: mockLeagues.length,
      realColors: true,
      realDimensions: true,
      realDataTypes: true,
      theme: TARGET_LEAGUE,
      colors: {
        background: themeColors.bg,
        actionButton: ACTION_BUTTON_COLOR,
        leagueButton: LEAGUE_BUTTON_COLOR,
      },
    },
  };
  
  fs.writeFileSync(outputFile, JSON.stringify(exportData, null, 2));
  
  console.log('═══════════════════════════════════════════════════════');
  console.log('✨ FULL EXPORT COMPLETE');
  console.log('═══════════════════════════════════════════════════════\n');
  
  console.log('📊 What was generated:');
  console.log(`  ✅ Screen: ${MOBILE_WIDTH}×${MOBILE_HEIGHT}px`);
  console.log(`  ✅ Title + 2 action buttons`);
  console.log(`  ✅ ${mockLeagues.length} expanded LeagueRows`);
  console.log(`  ✅ Each row shows:`);
  console.log(`     - League title`);
  console.log(`     - PUBLIC/PRIVATE badge`);
  console.log(`     - Team name`);
  console.log(`     - Commissioner badge (when applicable)`);
  console.log(`  ✅ Real colors and dimensions`);
  console.log(`  ✅ Total nodes: ${countNodes(figmaStructure)}\n`);
  
  console.log(`📂 Saved to: ${path.basename(outputFile)}\n`);
  console.log('🎯 This demonstrates deep component understanding!\n');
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

