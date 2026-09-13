/**
 * Layout Calculator - Reusable utilities for calculating dimensions
 * with proper padding accounting in nested auto-layout structures
 * 
 * KEY LESSON: In Figma, FILL mode doesn't always work reliably through
 * multiple levels of nested padding. Explicit widths are more predictable.
 */

/**
 * Calculate child width accounting for parent padding
 * @param {number} parentWidth - Parent container width
 * @param {number} parentPadding - Parent padding (applied to both sides)
 * @returns {number} Child width
 */
export function calculateChildWidth(parentWidth, parentPadding = 0) {
  return parentWidth - (parentPadding * 2);
}

/**
 * Calculate nested widths for a component hierarchy
 * @param {number} baseWidth - Starting width (usually screen width)
 * @param {Array<number>} paddingLevels - Array of padding values for each nesting level
 * @returns {Object} Width calculations for each level
 * 
 * @example
 * const widths = calculateNestedWidths(375, [5, 5]);
 * // Returns: { level0: 375, level1: 365, level2: 355 }
 * // Level 0: Screen (375px)
 * // Level 1: Container with 5px padding (365px)
 * // Level 2: Button with 5px padding (355px)
 */
export function calculateNestedWidths(baseWidth, paddingLevels = []) {
  const widths = { level0: baseWidth };
  let currentWidth = baseWidth;
  
  paddingLevels.forEach((padding, index) => {
    currentWidth = calculateChildWidth(currentWidth, padding);
    widths[`level${index + 1}`] = currentWidth;
  });
  
  return widths;
}

/**
 * Calculate horizontal margins (total space on left and right)
 * @param {number} screenWidth - Screen width
 * @param {number} contentWidth - Content width
 * @returns {Object} Margin breakdown
 */
export function calculateHorizontalMargins(screenWidth, contentWidth) {
  const totalMargin = screenWidth - contentWidth;
  const eachSide = totalMargin / 2;
  
  return {
    total: totalMargin,
    left: eachSide,
    right: eachSide,
  };
}

/**
 * Standard layout pattern for mobile list items
 * @param {number} screenWidth - Screen width (e.g., 375)
 * @param {Object} options - Layout options
 * @returns {Object} Calculated dimensions
 */
export function calculateListItemLayout(screenWidth, options = {}) {
  const {
    containerPadding = 5,    // Padding on list container
    itemPadding = 5,         // Padding on each item
    itemHeight = 60,         // Height of each item
    gap = 8,                 // Gap between items
  } = options;
  
  const widths = calculateNestedWidths(screenWidth, [containerPadding, itemPadding]);
  
  return {
    screen: {
      width: screenWidth,
    },
    container: {
      width: screenWidth,
      padding: containerPadding,
      contentWidth: widths.level1,
      gap: gap,
    },
    item: {
      width: widths.level1,
      padding: itemPadding,
      contentWidth: widths.level2,
      height: itemHeight,
    },
    button: {
      width: widths.level2,
      height: itemHeight,
    },
    margins: calculateHorizontalMargins(screenWidth, widths.level2),
  };
}

/**
 * Figma sizing mode helper
 * Determines the appropriate sizing mode based on layout requirements
 * 
 * @param {Object} options - Sizing options
 * @returns {Object} Figma sizing properties
 */
export function getFigmaSizingMode(options = {}) {
  const {
    direction = 'vertical',      // 'vertical' or 'horizontal'
    widthStrategy = 'fixed',      // 'fixed', 'hug', 'fill'
    heightStrategy = 'fixed',     // 'fixed', 'hug', 'fill'
    width = null,
    height = null,
  } = options;
  
  const props = {
    layoutMode: direction === 'vertical' ? 'VERTICAL' : 'HORIZONTAL',
  };
  
  // Map strategies to Figma modes
  const strategyMap = {
    'fixed': 'FIXED',
    'hug': 'AUTO',
    'fill': 'FILL',
  };
  
  // Primary axis (height for vertical, width for horizontal)
  if (direction === 'vertical') {
    props.primaryAxisSizingMode = strategyMap[heightStrategy];
    props.counterAxisSizingMode = strategyMap[widthStrategy];
    if (height !== null && heightStrategy === 'fixed') {
      props.height = height;
    }
    if (width !== null && widthStrategy === 'fixed') {
      props.width = width;
    }
  } else {
    props.primaryAxisSizingMode = strategyMap[widthStrategy];
    props.counterAxisSizingMode = strategyMap[heightStrategy];
    if (width !== null && widthStrategy === 'fixed') {
      props.width = width;
    }
    if (height !== null && heightStrategy === 'fixed') {
      props.height = height;
    }
  }
  
  return props;
}

/**
 * Apply padding to all sides
 * @param {number} value - Padding value
 * @returns {Object} Padding properties for Figma
 */
export function applyPadding(value) {
  return {
    paddingLeft: value,
    paddingRight: value,
    paddingTop: value,
    paddingBottom: value,
  };
}

/**
 * Standard pattern: Container with list items
 * Returns complete Figma properties for container and items
 * 
 * @param {Object} options - Layout options
 * @returns {Object} Complete Figma properties
 * 
 * @example
 * const layout = getStandardListLayout({
 *   screenWidth: 375,
 *   containerPadding: 5,
 *   itemPadding: 5,
 *   itemHeight: 60
 * });
 * 
 * // Use in export:
 * {
 *   ...layout.container,
 *   children: items.map(item => ({
 *     ...layout.item,
 *     children: [...]
 *   }))
 * }
 */
export function getStandardListLayout(options = {}) {
  const layout = calculateListItemLayout(options.screenWidth || 375, options);
  
  return {
    container: {
      width: layout.container.width,
      ...applyPadding(layout.container.padding),
      ...getFigmaSizingMode({
        direction: 'vertical',
        widthStrategy: 'fixed',
        heightStrategy: 'hug',
        width: layout.container.width,
      }),
      itemSpacing: layout.container.gap,
    },
    
    item: {
      width: layout.item.width,
      ...applyPadding(layout.item.padding),
      ...getFigmaSizingMode({
        direction: 'vertical',
        widthStrategy: 'fixed',
        heightStrategy: 'hug',
        width: layout.item.width,
      }),
      layoutGrow: 0,
    },
    
    button: {
      width: layout.button.width,
      height: layout.button.height,
      ...getFigmaSizingMode({
        direction: 'vertical',
        widthStrategy: 'fixed',
        heightStrategy: 'fixed',
        width: layout.button.width,
        height: layout.button.height,
      }),
    },
    
    calculations: layout,
  };
}

/**
 * Debug helper: Print layout calculations
 * @param {Object} layout - Layout from calculateListItemLayout
 */
export function debugLayout(layout) {
  console.log('\n📐 Layout Calculations:');
  console.log('─────────────────────────────────────');
  console.log(`Screen width: ${layout.screen.width}px`);
  console.log(`\nContainer:`);
  console.log(`  Width: ${layout.container.width}px`);
  console.log(`  Padding: ${layout.container.padding}px each side`);
  console.log(`  Content width: ${layout.container.contentWidth}px`);
  console.log(`  Gap between items: ${layout.container.gap}px`);
  console.log(`\nItem:`);
  console.log(`  Width: ${layout.item.width}px`);
  console.log(`  Padding: ${layout.item.padding}px each side`);
  console.log(`  Content width: ${layout.item.contentWidth}px`);
  console.log(`  Height: ${layout.item.height}px`);
  console.log(`\nButton:`);
  console.log(`  Width: ${layout.button.width}px`);
  console.log(`  Height: ${layout.button.height}px`);
  console.log(`\nMargins:`);
  console.log(`  Total: ${layout.margins.total}px`);
  console.log(`  Each side: ${layout.margins.left}px`);
  console.log('─────────────────────────────────────\n');
}

