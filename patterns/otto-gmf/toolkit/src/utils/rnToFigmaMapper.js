/**
 * Map React Native styles to Figma properties
 * 
 * FLEXBOX → AUTO-LAYOUT MAPPING
 * ==============================
 * 
 * React Native uses CSS Flexbox, Figma uses Auto-Layout.
 * Here's the complete mapping:
 * 
 * LAYOUT DIRECTION:
 * - flexDirection: 'row' → layoutMode: 'HORIZONTAL'
 * - flexDirection: 'column' → layoutMode: 'VERTICAL'
 * - flexDirection: 'row-reverse' → layoutMode: 'HORIZONTAL' (items reversed)
 * - flexDirection: 'column-reverse' → layoutMode: 'VERTICAL' (items reversed)
 * 
 * PRIMARY AXIS (main axis):
 * - justifyContent: 'flex-start' → primaryAxisAlignItems: 'MIN'
 * - justifyContent: 'center' → primaryAxisAlignItems: 'CENTER'
 * - justifyContent: 'flex-end' → primaryAxisAlignItems: 'MAX'
 * - justifyContent: 'space-between' → primaryAxisAlignItems: 'SPACE_BETWEEN'
 * - justifyContent: 'space-around' → primaryAxisAlignItems: 'SPACE_BETWEEN' (approx)
 * - justifyContent: 'space-evenly' → primaryAxisAlignItems: 'SPACE_BETWEEN' (approx)
 * 
 * COUNTER AXIS (cross axis):
 * - alignItems: 'flex-start' → counterAxisAlignItems: 'MIN'
 * - alignItems: 'center' → counterAxisAlignItems: 'CENTER'
 * - alignItems: 'flex-end' → counterAxisAlignItems: 'MAX'
 * - alignItems: 'stretch' → counterAxisAlignItems: 'STRETCH'
 * - alignItems: 'baseline' → counterAxisAlignItems: 'MIN' (Figma limitation)
 * 
 * ITEM SIZING:
 * - flex: 1 → layoutGrow: 1, primaryAxisSizingMode: 'FIXED'
 * - flex: 0 → layoutGrow: 0, primaryAxisSizingMode: 'AUTO'
 * - flexGrow: N → layoutGrow: N
 * - flexShrink: N → (not directly supported in Figma)
 * - flexBasis: N → width/height depending on flexDirection
 * 
 * ITEM ALIGNMENT:
 * - alignSelf: 'auto' → layoutAlign: 'INHERIT'
 * - alignSelf: 'flex-start' → layoutAlign: 'MIN'
 * - alignSelf: 'center' → layoutAlign: 'CENTER'
 * - alignSelf: 'flex-end' → layoutAlign: 'MAX'
 * - alignSelf: 'stretch' → layoutAlign: 'STRETCH'
 * 
 * SPACING:
 * - gap: N → itemSpacing: N
 * - rowGap: N → itemSpacing: N
 * - columnGap: N → itemSpacing: N
 * - padding: N → paddingTop/Right/Bottom/Left: N
 * - paddingHorizontal: N → paddingLeft/Right: N
 * - paddingVertical: N → paddingTop/Bottom: N
 * 
 * LIMITATIONS:
 * - flexWrap: Not supported in Figma auto-layout
 * - position: 'absolute' → Uses constraints instead of auto-layout
 * - percentage values → Converted to fixed pixels (approximation)
 * - aspectRatio → Not directly mapped
 * 
 * For best results, use standard flex properties and avoid:
 * - Nested percentage sizing
 * - Complex flexWrap scenarios
 * - Mixed absolute/relative positioning
 */

/**
 * Map RN element type to Figma node type
 * @param {string} elementName - RN element name
 * @returns {string} Figma node type
 */
export function mapElementToFigmaType(elementName) {
  const mapping = {
    'View': 'FRAME',
    'ScrollView': 'FRAME',
    'SafeAreaView': 'FRAME',
    'TouchableOpacity': 'FRAME',
    'TouchableHighlight': 'FRAME',
    'TouchableWithoutFeedback': 'FRAME',
    'Pressable': 'FRAME',
    'Text': 'TEXT',
    'TextInput': 'TEXT',
    'Image': 'RECTANGLE', // Will need image fill
    'ImageBackground': 'FRAME',
  };

  return mapping[elementName] || 'FRAME';
}

/**
 * Convert RN color to Figma color
 * @param {string} color - RN color string
 * @returns {Object} Figma color object {r, g, b, a}
 */
export function convertColor(color) {
  if (!color) return null;

  // Handle CSS4 space-separated rgba (e.g., "rgba(28 78 167 / 1.0)")
  if (typeof color === 'string' && color.includes('rgba') && color.includes('/')) {
    // Convert "rgba(28 78 167 / 1.0)" to "rgba(28, 78, 167, 1.0)"
    const normalized = color.replace(/rgba?\(([^)]+)\)/, (match, inner) => {
      const fixed = inner
        .replace(/\s+/g, ' ')  // Normalize spaces
        .replace(/\s*\/\s*/g, ', ')  // Replace " / " with ", "
        .replace(/\s+/g, ', ');  // Replace spaces with commas
      return `rgba(${fixed})`;
    });
    return convertColor(normalized); // Recurse with normalized format
  }

  // Handle hex colors
  if (color.startsWith('#')) {
    const hex = color.replace('#', '');
    let r, g, b, a = 1;

    if (hex.length === 3) {
      r = parseInt(hex[0] + hex[0], 16);
      g = parseInt(hex[1] + hex[1], 16);
      b = parseInt(hex[2] + hex[2], 16);
    } else if (hex.length === 6) {
      r = parseInt(hex.substring(0, 2), 16);
      g = parseInt(hex.substring(2, 4), 16);
      b = parseInt(hex.substring(4, 6), 16);
    } else if (hex.length === 8) {
      r = parseInt(hex.substring(0, 2), 16);
      g = parseInt(hex.substring(2, 4), 16);
      b = parseInt(hex.substring(4, 6), 16);
      a = parseInt(hex.substring(6, 8), 16) / 255;
    }

    return {
      r: r / 255,
      g: g / 255,
      b: b / 255,
      a: a,
    };
  }

  // Handle rgb/rgba
  if (color.startsWith('rgb')) {
    const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (match) {
      return {
        r: parseInt(match[1]) / 255,
        g: parseInt(match[2]) / 255,
        b: parseInt(match[3]) / 255,
        a: match[4] ? parseFloat(match[4]) : 1,
      };
    }
  }

  // Named colors (simplified)
  const namedColors = {
    'transparent': { r: 0, g: 0, b: 0, a: 0 },
    'black': { r: 0, g: 0, b: 0, a: 1 },
    'white': { r: 1, g: 1, b: 1, a: 1 },
    'red': { r: 1, g: 0, b: 0, a: 1 },
    'green': { r: 0, g: 1, b: 0, a: 1 },
    'blue': { r: 0, g: 0, b: 1, a: 1 },
  };

  return namedColors[color.toLowerCase()] || { r: 0, g: 0, b: 0, a: 1 };
}

/**
 * Map RN flexDirection to Figma layoutMode
 * @param {string} flexDirection - RN flexDirection
 * @returns {string} Figma layoutMode
 */
export function mapFlexDirection(flexDirection) {
  return flexDirection === 'row' ? 'HORIZONTAL' : 'VERTICAL';
}

/**
 * Map RN justifyContent to Figma primaryAxisAlignItems
 * @param {string} justifyContent - RN justifyContent
 * @returns {string} Figma primaryAxisAlignItems
 */
export function mapJustifyContent(justifyContent) {
  const mapping = {
    'flex-start': 'MIN',
    'center': 'CENTER',
    'flex-end': 'MAX',
    'space-between': 'SPACE_BETWEEN',
    'space-around': 'SPACE_BETWEEN', // Approximate
    'space-evenly': 'SPACE_BETWEEN', // Approximate
  };

  return mapping[justifyContent] || 'MIN';
}

/**
 * Map RN alignItems to Figma counterAxisAlignItems
 * @param {string} alignItems - RN alignItems
 * @returns {string} Figma counterAxisAlignItems
 */
export function mapAlignItems(alignItems) {
  const mapping = {
    'flex-start': 'MIN',
    'center': 'CENTER',
    'flex-end': 'MAX',
    'stretch': 'STRETCH',
    'baseline': 'MIN', // Figma doesn't have baseline, use MIN
  };

  return mapping[alignItems] || 'MIN';
}

/**
 * Map RN alignSelf to Figma layoutAlign
 * @param {string} alignSelf - RN alignSelf
 * @returns {string} Figma layoutAlign
 */
export function mapAlignSelf(alignSelf) {
  const mapping = {
    'auto': 'INHERIT',
    'flex-start': 'MIN',
    'center': 'CENTER',
    'flex-end': 'MAX',
    'stretch': 'STRETCH',
    'baseline': 'MIN',
  };

  return mapping[alignSelf] || 'INHERIT';
}

/**
 * Map RN fontWeight to Figma font weight
 * @param {string|number} fontWeight - RN fontWeight
 * @returns {string} Figma font weight name
 */
export function mapFontWeight(fontWeight) {
  const mapping = {
    '100': 'Thin',
    '200': 'Extra Light',
    '300': 'Light',
    '400': 'Regular',
    '500': 'Medium',
    '600': 'Semi Bold',
    '700': 'Bold',
    '800': 'Extra Bold',
    '900': 'Black',
    'normal': 'Regular',
    'bold': 'Bold',
  };

  return mapping[String(fontWeight)] || 'Regular';
}

/**
 * Convert RN shadow to Figma effect
 * @param {Object} style - RN style object with shadow properties
 * @returns {Object} Figma shadow effect
 */
export function convertShadow(style) {
  if (!style.shadowColor && !style.shadowOpacity) {
    return null;
  }

  const color = convertColor(style.shadowColor || '#000');
  const opacity = style.shadowOpacity || 0;
  const offsetX = style.shadowOffset?.width || 0;
  const offsetY = style.shadowOffset?.height || 0;
  const radius = style.shadowRadius || 0;

  return {
    type: 'DROP_SHADOW',
    visible: true,
    color: {
      ...color,
      a: opacity,
    },
    offset: {
      x: offsetX,
      y: offsetY,
    },
    radius: radius,
    spread: 0,
    blendMode: 'NORMAL',
  };
}

/**
 * Map RN styles to Figma frame properties
 * 
 * CRITICAL LEARNINGS (v2.0):
 * 1. Set dimensions BEFORE layoutMode
 * 2. Use clipsContent: false (except scroll containers)
 * 3. Avoid layoutGrow - convert flex ratios to fixed widths
 * 4. Children need layoutAlign: "INHERIT"
 * 
 * @param {Object} rnStyle - RN style object
 * @returns {Object} Figma properties
 */
export function mapFrameStyle(rnStyle) {
  if (!rnStyle) return {};

  const figmaProps = {};

  // CRITICAL: Set clipsContent (default false for debugging)
  // Only set true for ScrollView or overflow containers
  if (rnStyle.overflow === 'hidden' || rnStyle.overflow === 'scroll') {
    figmaProps.clipsContent = true;
  } else {
    figmaProps.clipsContent = false;
  }

  // CRITICAL: Set dimensions FIRST (before layoutMode)
  if (rnStyle.width !== undefined && rnStyle.width !== 'auto') {
    const width = typeof rnStyle.width === 'string' 
      ? parseFloat(rnStyle.width) 
      : rnStyle.width;
    if (!isNaN(width)) {
      figmaProps.width = width;
    }
  }
  if (rnStyle.height !== undefined && rnStyle.height !== 'auto') {
    const height = typeof rnStyle.height === 'string'
      ? parseFloat(rnStyle.height)
      : rnStyle.height;
    if (!isNaN(height)) {
      figmaProps.height = height;
    }
  }

  // Background color
  if (rnStyle.backgroundColor) {
    const color = convertColor(rnStyle.backgroundColor);
    if (color && color.a !== 0) {
      figmaProps.fills = [{
        type: 'SOLID',
        color: { r: color.r, g: color.g, b: color.b },
        opacity: color.a !== undefined ? color.a : 1,
      }];
    } else {
      figmaProps.fills = [];
    }
  }

  // Min/Max dimensions
  if (rnStyle.minWidth !== undefined) {
    figmaProps.minWidth = parseFloat(rnStyle.minWidth);
  }
  if (rnStyle.minHeight !== undefined) {
    figmaProps.minHeight = parseFloat(rnStyle.minHeight);
  }
  if (rnStyle.maxWidth !== undefined) {
    figmaProps.maxWidth = parseFloat(rnStyle.maxWidth);
  }
  if (rnStyle.maxHeight !== undefined) {
    figmaProps.maxHeight = parseFloat(rnStyle.maxHeight);
  }

  // Border radius (all variants)
  if (rnStyle.borderRadius !== undefined) {
    figmaProps.cornerRadius = rnStyle.borderRadius;
  }
  if (rnStyle.borderTopLeftRadius !== undefined) {
    figmaProps.topLeftRadius = rnStyle.borderTopLeftRadius;
  }
  if (rnStyle.borderTopRightRadius !== undefined) {
    figmaProps.topRightRadius = rnStyle.borderTopRightRadius;
  }
  if (rnStyle.borderBottomLeftRadius !== undefined) {
    figmaProps.bottomLeftRadius = rnStyle.borderBottomLeftRadius;
  }
  if (rnStyle.borderBottomRightRadius !== undefined) {
    figmaProps.bottomRightRadius = rnStyle.borderBottomRightRadius;
  }

  // Opacity
  if (rnStyle.opacity !== undefined) {
    figmaProps.opacity = rnStyle.opacity;
  }

  // Border
  if (rnStyle.borderWidth || rnStyle.borderColor) {
    figmaProps.strokes = [{
      type: 'SOLID',
      color: convertColor(rnStyle.borderColor || '#000'),
    }];
    figmaProps.strokeWeight = rnStyle.borderWidth || 1;
  }

  // Shadow
  const shadow = convertShadow(rnStyle);
  if (shadow) {
    figmaProps.effects = [shadow];
  }

  // Position: absolute handling
  if (rnStyle.position === 'absolute') {
    // Figma doesn't have absolute positioning in auto-layout
    // We'll add constraints instead
    figmaProps.constraints = {
      horizontal: 'MIN',
      vertical: 'MIN',
    };
    
    // Set X/Y if specified
    if (rnStyle.left !== undefined) {
      figmaProps.x = parseFloat(rnStyle.left);
    }
    if (rnStyle.top !== undefined) {
      figmaProps.y = parseFloat(rnStyle.top);
    }
  }

  // Auto-layout (Figma's version of flexbox)
  // Enable auto-layout if ANY flex property is present
  const hasFlexProps = rnStyle.flexDirection || rnStyle.justifyContent || 
                       rnStyle.alignItems || rnStyle.flex !== undefined ||
                       rnStyle.gap !== undefined;
  
  if (hasFlexProps) {
    // Layout direction
    figmaProps.layoutMode = mapFlexDirection(rnStyle.flexDirection || 'column');
    
    // Primary axis (justifyContent in RN)
    if (rnStyle.justifyContent) {
      figmaProps.primaryAxisAlignItems = mapJustifyContent(rnStyle.justifyContent);
    } else {
      figmaProps.primaryAxisAlignItems = 'MIN'; // flex-start default
    }
    
    // Counter axis (alignItems in RN)
    if (rnStyle.alignItems) {
      figmaProps.counterAxisAlignItems = mapAlignItems(rnStyle.alignItems);
    } else {
      figmaProps.counterAxisAlignItems = 'MIN'; // flex-start default
    }

    // CRITICAL: Always set sizing modes explicitly
    figmaProps.primaryAxisSizingMode = 'FIXED';
    figmaProps.counterAxisSizingMode = 'FIXED';
    
    // CRITICAL LEARNING: Avoid layoutGrow - it's unreliable in Figma
    // Instead, we'll calculate fixed widths from flex ratios in the generator
    // For now, we still set it but the generator should convert to fixed widths
    if (rnStyle.flex !== undefined) {
      // Only use layoutGrow if we can't calculate fixed width
      // The generator should convert flex ratios to fixed pixel widths
      figmaProps.primaryAxisSizingMode = rnStyle.flex > 0 ? 'FIXED' : 'AUTO';
      // Note: layoutGrow is set but should be avoided - prefer fixed widths
      figmaProps.layoutGrow = rnStyle.flex;
    } else if (rnStyle.flexGrow !== undefined) {
      figmaProps.layoutGrow = rnStyle.flexGrow;
    }
    
    // Counter axis sizing
    if (rnStyle.alignSelf) {
      figmaProps.layoutAlign = mapAlignSelf(rnStyle.alignSelf);
    } else {
      // CRITICAL: Default children to INHERIT for proper alignment
      figmaProps.layoutAlign = 'INHERIT';
    }

    // Padding (all variants)
    if (rnStyle.padding !== undefined) {
      const p = parseFloat(rnStyle.padding);
      figmaProps.paddingLeft = p;
      figmaProps.paddingRight = p;
      figmaProps.paddingTop = p;
      figmaProps.paddingBottom = p;
    }
    if (rnStyle.paddingHorizontal !== undefined) {
      const ph = parseFloat(rnStyle.paddingHorizontal);
      figmaProps.paddingLeft = ph;
      figmaProps.paddingRight = ph;
    }
    if (rnStyle.paddingVertical !== undefined) {
      const pv = parseFloat(rnStyle.paddingVertical);
      figmaProps.paddingTop = pv;
      figmaProps.paddingBottom = pv;
    }
    if (rnStyle.paddingLeft !== undefined) {
      figmaProps.paddingLeft = parseFloat(rnStyle.paddingLeft);
    }
    if (rnStyle.paddingRight !== undefined) {
      figmaProps.paddingRight = parseFloat(rnStyle.paddingRight);
    }
    if (rnStyle.paddingTop !== undefined) {
      figmaProps.paddingTop = parseFloat(rnStyle.paddingTop);
    }
    if (rnStyle.paddingBottom !== undefined) {
      figmaProps.paddingBottom = parseFloat(rnStyle.paddingBottom);
    }

    // Gap between items (itemSpacing in Figma)
    if (rnStyle.gap !== undefined) {
      figmaProps.itemSpacing = parseFloat(rnStyle.gap);
    }
    
    // Row/column gap (if specified separately)
    if (rnStyle.rowGap !== undefined) {
      figmaProps.itemSpacing = parseFloat(rnStyle.rowGap);
    }
    if (rnStyle.columnGap !== undefined) {
      figmaProps.itemSpacing = parseFloat(rnStyle.columnGap);
    }
  }

  return figmaProps;
}

/**
 * Map RN text styles to Figma text properties
 * 
 * CRITICAL LEARNINGS (v2.0):
 * 1. textAutoResize: "WIDTH_AND_HEIGHT" is REQUIRED for proper sizing
 * 2. layoutAlign: "INHERIT" needed for proper alignment in auto-layout parents
 * 
 * @param {Object} rnStyle - RN style object
 * @param {string} defaultFontFamily - Default font family
 * @returns {Object} Figma text properties
 */
export function mapTextStyle(rnStyle, defaultFontFamily = 'Inter') {
  if (!rnStyle) {
    // CRITICAL: Even empty styles need these properties
    return {
      textAutoResize: 'WIDTH_AND_HEIGHT',
      layoutAlign: 'INHERIT',
    };
  }

  const figmaProps = {};

  // CRITICAL: textAutoResize is REQUIRED for proper text sizing in Figma
  // Use WIDTH_AND_HEIGHT for auto-sizing, HEIGHT for fixed-width columns
  if (rnStyle.width !== undefined) {
    figmaProps.textAutoResize = 'HEIGHT';
    figmaProps.width = parseFloat(rnStyle.width);
  } else {
    figmaProps.textAutoResize = 'WIDTH_AND_HEIGHT';
  }

  // CRITICAL: layoutAlign needed for proper alignment in auto-layout
  figmaProps.layoutAlign = 'INHERIT';

  // Text color
  if (rnStyle.color) {
    const color = convertColor(rnStyle.color);
    if (color) {
      figmaProps.fills = [{
        type: 'SOLID',
        color: { r: color.r, g: color.g, b: color.b },
        opacity: color.a !== undefined ? color.a : 1,
      }];
    }
  }

  // Font size
  if (rnStyle.fontSize !== undefined) {
    figmaProps.fontSize = rnStyle.fontSize;
  }

  // Font family and weight - CRITICAL: Must have both family AND style
  const fontWeight = mapFontWeight(rnStyle.fontWeight || 'normal');
  figmaProps.fontName = {
    family: defaultFontFamily,
    style: fontWeight,
  };

  // Line height
  if (rnStyle.lineHeight !== undefined) {
    figmaProps.lineHeight = {
      value: rnStyle.lineHeight,
      unit: 'PIXELS',
    };
  }

  // Letter spacing
  if (rnStyle.letterSpacing !== undefined) {
    figmaProps.letterSpacing = {
      value: rnStyle.letterSpacing,
      unit: 'PIXELS',
    };
  }

  // Text align
  if (rnStyle.textAlign) {
    const alignMapping = {
      'left': 'LEFT',
      'center': 'CENTER',
      'right': 'RIGHT',
      'justify': 'JUSTIFIED',
    };
    figmaProps.textAlignHorizontal = alignMapping[rnStyle.textAlign] || 'LEFT';
  }

  // Text decoration
  if (rnStyle.textDecorationLine) {
    if (rnStyle.textDecorationLine.includes('underline')) {
      figmaProps.textDecoration = 'UNDERLINE';
    } else if (rnStyle.textDecorationLine.includes('line-through')) {
      figmaProps.textDecoration = 'STRIKETHROUGH';
    }
  }

  // Opacity
  if (rnStyle.opacity !== undefined) {
    figmaProps.opacity = rnStyle.opacity;
  }

  return figmaProps;
}

/**
 * Merge multiple style objects
 * @param {Array} styles - Array of style objects
 * @returns {Object} Merged style object
 */
export function mergeStyles(styles) {
  if (!Array.isArray(styles)) {
    return styles || {};
  }

  return styles.reduce((merged, style) => {
    if (style && typeof style === 'object') {
      return { ...merged, ...style };
    }
    return merged;
  }, {});
}

/**
 * Convert flex ratios to fixed pixel widths
 * 
 * CRITICAL LEARNING (v2.0): layoutGrow is unreliable in Figma.
 * Always convert flex ratios to fixed pixel widths for accurate rendering.
 * 
 * @param {number} totalWidth - Total container width in pixels
 * @param {Array<number>} flexRatios - Array of flex values (e.g., [1, 3, 1, 2])
 * @param {number} gap - Optional gap between items (default: 0)
 * @returns {Array<number>} Array of fixed pixel widths
 * 
 * @example
 * // Container width 393px, flex ratios [1, 3, 1, 2]
 * const widths = flexToFixedWidths(393, [1, 3, 1, 2]);
 * // Returns: [56, 168, 56, 113]
 */
export function flexToFixedWidths(totalWidth, flexRatios, gap = 0) {
  if (!Array.isArray(flexRatios) || flexRatios.length === 0) {
    return [];
  }

  const totalFlex = flexRatios.reduce((sum, flex) => sum + flex, 0);
  if (totalFlex === 0) {
    // If all flex values are 0, distribute evenly
    const evenWidth = Math.floor(totalWidth / flexRatios.length);
    return flexRatios.map(() => evenWidth);
  }

  const totalGap = gap * (flexRatios.length - 1);
  const availableWidth = totalWidth - totalGap;

  return flexRatios.map(flex => {
    return Math.floor(availableWidth * flex / totalFlex);
  });
}
