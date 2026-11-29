// Figma Plugin: Import Otto Design
// Reads figmaStructure JSON (any stack) and creates Figma nodes

figma.showUI(__html__, { width: 400, height: 600 });

figma.ui.onmessage = async (msg) => {
  if (msg.type === 'import-json') {
    try {
      const jsonData = JSON.parse(msg.json);
      await importComponent(jsonData);
      figma.ui.postMessage({ type: 'success', message: 'Component imported successfully!' });
    } catch (error) {
      figma.ui.postMessage({ type: 'error', message: error.message });
    }
  } else if (msg.type === 'cancel') {
    figma.closePlugin();
  }
};

async function importComponent(data) {
  // Extract the component data
  const componentName = data.component || 'Imported Component';
  const structure = data.figmaStructure;
  
  if (!structure) {
    throw new Error('No figmaStructure found in JSON');
  }

  // Load all required fonts first
  await loadRequiredFonts(structure);

  // Create the component
  const nodes = await createNode(structure);
  
  // Select and zoom to the created nodes
  figma.currentPage.selection = [nodes];
  figma.viewport.scrollAndZoomIntoView([nodes]);
  
  figma.notify(`✅ Imported: ${componentName}`);
}

async function loadRequiredFonts(structure) {
  const fontsToLoad = new Set();
  
  // Recursively collect all fonts used
  function collectFonts(node) {
    if (node.fontName) {
      const fontKey = node.fontName.family + '|' + node.fontName.style;
      fontsToLoad.add(fontKey);
    }
    if (node.children) {
      node.children.forEach(function(child) {
        collectFonts(child);
      });
    }
  }
  
  collectFonts(structure);
  
  // Load each unique font
  for (const fontKey of fontsToLoad) {
    const parts = fontKey.split('|');
    const fontToLoad = { family: parts[0], style: parts[1] };
    
    try {
      await figma.loadFontAsync(fontToLoad);
    } catch (error) {
      console.warn('Could not load font:', fontToLoad.family, fontToLoad.style);
      // Try loading a fallback
      try {
        await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
      } catch (fallbackError) {
        console.warn('Could not load fallback font');
      }
    }
  }
}

async function createNode(nodeData) {
  // Extract properties without spread operator (Figma doesn't support it)
  const name = nodeData.name;
  const type = nodeData.type;
  const children = nodeData.children;

  let node;

  // Create node based on type
  switch (type) {
    case 'FRAME':
      node = figma.createFrame();
      node.name = name || 'Frame';
      break;
      
    case 'TEXT':
      node = figma.createText();
      node.name = name || 'Text';
      
      // Load font before setting text
      if (nodeData.fontName) {
        try {
          await figma.loadFontAsync({
            family: nodeData.fontName.family || 'Inter',
            style: nodeData.fontName.style || 'Regular'
          });
        } catch (e) {
          // Fallback to Inter Regular
          await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
        }
      } else {
        await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
      }
      
      // Set text content
      if (nodeData.characters) {
        node.characters = nodeData.characters;
      }
      break;
      
    case 'RECTANGLE':
      node = figma.createRectangle();
      node.name = name || 'Rectangle';
      break;
      
    default:
      // Default to frame for unknown types
      node = figma.createFrame();
      node.name = name || type;
  }

  // Apply common properties
  await applyProperties(node, nodeData);

  // Create children recursively
  if (children && children.length > 0 && 'appendChild' in node) {
    for (const childData of children) {
      const childNode = await createNode(childData);
      node.appendChild(childNode);
    }
  }

  return node;
}

async function applyProperties(node, properties) {
  // For TEXT nodes, load font FIRST before applying any properties
  if (node.type === 'TEXT' && properties.fontName) {
    try {
      await figma.loadFontAsync({
        family: properties.fontName.family || 'Inter',
        style: properties.fontName.style || 'Regular'
      });
    } catch (e) {
      console.warn('Could not load font, using fallback:', e);
      try {
        await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
      } catch (fallbackError) {
        console.warn('Could not load fallback font');
      }
    }
  }
  
  // Fills (background color for frames, text color for text nodes)
  if (properties.fills && Array.isArray(properties.fills)) {
    try {
      // Check if node supports fills (frames, shapes, and text do)
      if ('fills' in node) {
        node.fills = properties.fills.map(function(fill) {
          var fillObj = {
            type: fill.type || 'SOLID',
            visible: fill.visible !== false
          };
          
          // Color should only have r, g, b (not a)
          if (fill.color) {
            fillObj.color = {
              r: fill.color.r !== undefined ? fill.color.r : 1,
              g: fill.color.g !== undefined ? fill.color.g : 1,
              b: fill.color.b !== undefined ? fill.color.b : 1
            };
          } else {
            fillObj.color = { r: 1, g: 1, b: 1 };
          }
          
          // Opacity goes on the fill object, not the color
          if (fill.opacity !== undefined) {
            fillObj.opacity = fill.opacity;
          } else if (fill.color && fill.color.a !== undefined) {
            fillObj.opacity = fill.color.a;
          } else {
            fillObj.opacity = 1;
          }
          
          return fillObj;
        });
      }
    } catch (e) {
      console.warn('Could not apply fills:', e.message);
    }
  }

  // Dimensions - set both at once to avoid resize conflicts
  if ('resize' in node) {
    var newWidth = node.width;
    var newHeight = node.height;
    var shouldResize = false;
    
    if (properties.width && properties.width !== 'auto') {
      newWidth = parseFloat(properties.width);
      shouldResize = true;
    }
    
    if (properties.height && properties.height !== 'auto') {
      newHeight = parseFloat(properties.height);
      shouldResize = true;
    }
    
    if (shouldResize) {
      try {
        node.resize(newWidth, newHeight);
      } catch (e) {
        console.warn('Could not resize node:', e.message);
      }
    }
  }
  
  // Min/Max dimensions
  if (properties.minWidth !== undefined && 'minWidth' in node) {
    node.minWidth = parseFloat(properties.minWidth);
  }
  if (properties.maxWidth !== undefined && 'maxWidth' in node) {
    node.maxWidth = parseFloat(properties.maxWidth);
  }
  if (properties.minHeight !== undefined && 'minHeight' in node) {
    node.minHeight = parseFloat(properties.minHeight);
  }
  if (properties.maxHeight !== undefined && 'maxHeight' in node) {
    node.maxHeight = parseFloat(properties.maxHeight);
  }

  // Position (x, y coordinates)
  if (properties.x !== undefined && 'x' in node) {
    node.x = parseFloat(properties.x);
  }
  if (properties.y !== undefined && 'y' in node) {
    node.y = parseFloat(properties.y);
  }

  // Corner radius
  if (properties.cornerRadius !== undefined && 'cornerRadius' in node) {
    node.cornerRadius = parseFloat(properties.cornerRadius);
  }
  
  // Individual corner radii
  if (properties.topLeftRadius !== undefined && 'topLeftRadius' in node) {
    node.topLeftRadius = parseFloat(properties.topLeftRadius);
  }
  if (properties.topRightRadius !== undefined && 'topRightRadius' in node) {
    node.topRightRadius = parseFloat(properties.topRightRadius);
  }
  if (properties.bottomLeftRadius !== undefined && 'bottomLeftRadius' in node) {
    node.bottomLeftRadius = parseFloat(properties.bottomLeftRadius);
  }
  if (properties.bottomRightRadius !== undefined && 'bottomRightRadius' in node) {
    node.bottomRightRadius = parseFloat(properties.bottomRightRadius);
  }

  // Opacity
  if (properties.opacity !== undefined) {
    node.opacity = parseFloat(properties.opacity);
  }

  if (properties.clipsContent !== undefined && 'clipsContent' in node) {
    node.clipsContent = properties.clipsContent;
  }

  if (properties.layoutAlign && 'layoutAlign' in node) {
    node.layoutAlign = properties.layoutAlign;
  }

  if (node.type === 'TEXT' && properties.textAutoResize) {
    node.textAutoResize = properties.textAutoResize;
  }

  // Strokes (borders)
  if (properties.strokes && Array.isArray(properties.strokes)) {
    try {
      node.strokes = properties.strokes;
      if (properties.strokeWeight !== undefined) {
        node.strokeWeight = parseFloat(properties.strokeWeight);
      }
    } catch (e) {
      console.warn('Could not apply strokes:', e);
    }
  }

  // Auto-layout for frames
  if (properties.layoutMode && 'layoutMode' in node) {
    try {
      node.layoutMode = properties.layoutMode;
      
      if (properties.primaryAxisAlignItems) {
        node.primaryAxisAlignItems = properties.primaryAxisAlignItems;
      }
      
      if (properties.counterAxisAlignItems) {
        node.counterAxisAlignItems = properties.counterAxisAlignItems;
      }
      
      // Layout sizing mode (how frame sizes itself)
      if (properties.primaryAxisSizingMode) {
        node.primaryAxisSizingMode = properties.primaryAxisSizingMode;
      }
      if (properties.counterAxisSizingMode) {
        node.counterAxisSizingMode = properties.counterAxisSizingMode;
      }
      
      // Layout grow (flex grow equivalent)
      if (properties.layoutGrow !== undefined) {
        node.layoutGrow = parseFloat(properties.layoutGrow);
      }
      
      // Layout align (align-self equivalent)
      if (properties.layoutAlign) {
        node.layoutAlign = properties.layoutAlign;
      }
      
      // Padding
      if (properties.paddingLeft !== undefined) {
        node.paddingLeft = parseFloat(properties.paddingLeft);
      }
      if (properties.paddingRight !== undefined) {
        node.paddingRight = parseFloat(properties.paddingRight);
      }
      if (properties.paddingTop !== undefined) {
        node.paddingTop = parseFloat(properties.paddingTop);
      }
      if (properties.paddingBottom !== undefined) {
        node.paddingBottom = parseFloat(properties.paddingBottom);
      }
      
      // Item spacing (gap between children)
      if (properties.itemSpacing !== undefined) {
        node.itemSpacing = parseFloat(properties.itemSpacing);
      }
    } catch (e) {
      console.warn('Could not apply auto-layout:', e.message);
    }
  }

  // Text properties (font already loaded at top of function)
  if (node.type === 'TEXT') {
    // Set font name (already loaded)
    if (properties.fontName) {
      try {
        node.fontName = {
          family: properties.fontName.family || 'Inter',
          style: properties.fontName.style || 'Regular'
        };
      } catch (e) {
        console.warn('Could not set font name:', e);
      }
    }
    
    if (properties.fontSize !== undefined && properties.fontSize !== null) {
      try {
        node.fontSize = parseFloat(properties.fontSize);
      } catch (e) {
        console.warn('Could not set font size:', e);
      }
    }
    
    if (properties.textAlignHorizontal) {
      node.textAlignHorizontal = properties.textAlignHorizontal;
    }
    
    if (properties.textDecoration) {
      node.textDecoration = properties.textDecoration;
    }
    
    if (properties.lineHeight) {
      if (properties.lineHeight.unit === 'PIXELS') {
        node.lineHeight = { value: properties.lineHeight.value, unit: 'PIXELS' };
      } else {
        node.lineHeight = { value: properties.lineHeight.value, unit: 'PERCENT' };
      }
    }
    
    if (properties.letterSpacing) {
      node.letterSpacing = properties.letterSpacing;
    }
  }

  // Effects (shadows, etc.)
  if (properties.effects && Array.isArray(properties.effects)) {
    try {
      node.effects = properties.effects.map(function(effect) {
        return {
          type: effect.type,
          visible: effect.visible !== false,
          color: effect.color || { r: 0, g: 0, b: 0, a: 0.25 },
          offset: effect.offset || { x: 0, y: 0 },
          radius: effect.radius || 0,
          spread: effect.spread || 0,
          blendMode: effect.blendMode || 'NORMAL'
        };
      });
    } catch (e) {
      console.warn('Could not apply effects:', e);
    }
  }
}

