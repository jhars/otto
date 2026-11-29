# Figma Export Learnings (v2.0)

Critical learnings from debugging React Native → Figma exports. These are now integrated into the GMF tool's export system.

## 🚨 Critical Rules

### 1. TEXT Nodes Must Have `textAutoResize`

**Problem:** Text nodes don't size correctly in auto-layout without this property.

**Solution:**
```javascript
{
  type: "TEXT",
  textAutoResize: "WIDTH_AND_HEIGHT",  // REQUIRED
  layoutAlign: "INHERIT",               // REQUIRED for auto-layout
  characters: "Hello World",
  fontName: { family: "Inter", style: "Regular" },
  fontSize: 14
}
```

**Implementation:** `mapTextStyle()` now always sets `textAutoResize` and `layoutAlign`.

### 2. Frames Need `clipsContent: false` (Default)

**Problem:** Content gets clipped unexpectedly during import.

**Solution:**
```javascript
{
  type: "FRAME",
  clipsContent: false,  // Default for debugging
  // Set to true ONLY for ScrollView or overflow containers
}
```

**Implementation:** `mapFrameStyle()` sets `clipsContent: false` by default, `true` only for overflow containers.

### 3. NEVER Use `layoutGrow` - Use Fixed Widths

**Problem:** `layoutGrow` (React Native's `flex`) is unreliable in Figma and causes layout issues.

**Solution:** Convert flex ratios to fixed pixel widths:

```javascript
// ❌ BAD: Using layoutGrow
{ layoutGrow: 1 }
{ layoutGrow: 3 }

// ✅ GOOD: Convert to fixed widths
function flexToFixedWidths(totalWidth, flexRatios) {
  const total = flexRatios.reduce((a, b) => a + b, 0);
  return flexRatios.map(f => Math.floor(totalWidth * f / total));
}

// Example: 393px container with flex [1, 3, 1, 2]
const widths = flexToFixedWidths(393, [1, 3, 1, 2]);
// → [56, 168, 56, 113] pixels
```

**Implementation:** `flexToFixedWidths()` helper function added to `rnToFigmaMapper.js`.

### 4. Set Dimensions BEFORE Layout Mode

**Problem:** Property order matters in Figma. Setting layoutMode before dimensions causes issues.

**Solution:** Always set width/height first, then layoutMode:

```javascript
{
  width: 393,      // ← Set FIRST
  height: 50,      // ← Set FIRST
  layoutMode: "HORIZONTAL",  // ← Then layout
  primaryAxisSizingMode: "FIXED",
  counterAxisSizingMode: "FIXED"
}
```

**Implementation:** `mapFrameStyle()` sets dimensions before layout properties.

### 5. Children Need `layoutAlign` in Auto-Layout Parents

**Problem:** Children don't align properly without explicit `layoutAlign`.

**Solution:**
```javascript
// For TEXT nodes
{
  layoutAlign: "INHERIT"  // Default for most cases
}

// For FRAME nodes in auto-layout
{
  layoutAlign: "INHERIT"  // Inherit parent alignment
  // OR
  layoutAlign: "STRETCH"  // Fill parent width
}
```

**Implementation:** `buildElementNode()` ensures all children have `layoutAlign` set.

### 6. Use Text-Based Icons Instead of Rectangles

**Problem:** Rectangle placeholders for icons look unprofessional.

**Solution:** Use Unicode symbols for tab bars and UI icons:

```javascript
// ✅ GOOD: Text-based icon
text('Icon', '☰').fontSize(20).fill(color)

// Common mappings:
'Roster': '☰', 'Matchup': '⚔', 'Home': '⌂', 'Players': '👥', 'League': '🏆'
```

**Implementation:** `createBottomTabs()` in generator uses Unicode symbols.

### 7. Typography Hierarchy

**Problem:** Text hierarchy unclear without proper font weights.

**Solution:** Use bold for important text, regular for secondary:

```javascript
// Important: bold
text('Name', playerName).bold()

// Secondary: regular weight, lighter color
text('Name', '(empty)').fill('#999999')
```

**Note:** Italic requires font variant. Use color/weight for emphasis instead.

### 8. Avoid Unprompted Assumptions - Follow User Specifications Exactly

**Problem:** Making "improvements" without being asked can introduce unwanted changes.

**Solution:** 
- ✅ Only add features/icons/styles that are explicitly requested
- ✅ If unsure, ask before adding decorative elements
- ✅ Stick to the exact specifications provided
- ✅ Document assumptions in comments if they must be made

**Example:**
```javascript
// ❌ BAD: Adding icons when not requested
tabs: [{ name: 'Roster', icon: '☰' }]  // User didn't ask for icons

// ✅ GOOD: Only add what's specified
tabs: [{ name: 'Roster' }]  // User's specification
// If icons needed, user will request them explicitly
```

**Implementation:** Always match user's exact requirements, don't "enhance" without permission.

### 9. Text Color Must Match Background Context

**Problem:** Text color should be readable against its background, not match theme colors.

**Solution:** Use appropriate contrast colors based on background:

```javascript
// Dark background (black) → white text
frame('TopNav').fill('black')
  .addChild(text('Label', 'LeagueA').fill('white'))  // ✅ White on black

// Light background → dark text  
frame('Content').fill('white')
  .addChild(text('Label', 'Text').fill('black'))  // ✅ Black on white

// ❌ BAD: Using theme color on dark background
text('Label', 'LeagueA').fill(theme.headerColor)  // Gold on black = poor contrast
```

**Implementation:** Always check background color and use appropriate text color for contrast.

## Integration Points

### Files Updated

1. **`src/utils/rnToFigmaMapper.js`**
   - `mapTextStyle()`: Always sets `textAutoResize` and `layoutAlign`
   - `mapFrameStyle()`: Sets `clipsContent`, dimensions before layout, `layoutAlign` on children
   - `flexToFixedWidths()`: New helper for converting flex ratios

2. **`src/figma/figmaCodeGenerator.js`**
   - `buildElementNode()`: Ensures all nodes have required properties
   - Validates TEXT nodes have `textAutoResize`
   - Validates FRAME nodes have `clipsContent`

### Usage in GMF Tool

When using `gql_generate_figma_from_code`, these improvements are automatically applied:

```javascript
gql_generate_figma_from_code({
  componentPaths: ["src/views/MyComponent.tsx"],
  figmaFileKey: "abc123",
  options: {
    defaultFontFamily: "Inter"
  }
})
```

The tool will:
1. Parse the React Native component
2. Extract styles
3. Apply v2.0 mappings (textAutoResize, clipsContent, layoutAlign)
4. Generate Figma-compatible JSON
5. Create nodes in Figma via API

## Testing

To verify exports work correctly:

1. Export a component using `gql_generate_figma_from_code`
2. Check the generated JSON has:
   - ✅ `textAutoResize` on all TEXT nodes
   - ✅ `clipsContent` on all FRAME nodes
   - ✅ `layoutAlign` on all children
   - ✅ Fixed widths instead of `layoutGrow` (where possible)

3. Import to Figma and verify:
   - Text sizes correctly
   - Layout aligns properly
   - No clipping issues
   - Columns have correct widths

## Visual Improvements (v2.1)

### Tab Bar Icons
- ✅ Changed from rectangles to Unicode symbols (☰, ⚔, ⌂, 👥, 🏆)
- ✅ Active tab uses bold icon + semiBold label
- ✅ Inactive tabs use regular weight
- ⚠️ **Note:** Icons were added as an improvement, but should only be added when explicitly requested

### Typography
- ✅ Player names are bold for emphasis
- ✅ Empty states use lighter color (#999999) instead of italic
- ✅ Active tab labels are semiBold
- ✅ Text colors match background context (white on dark, dark on light)

### Critical Fixes
- ✅ LeagueA text in top nav changed from theme color (gold) to white for proper contrast on black background

## See Also

- `UIDesign/docs/REACT-NATIVE-TO-FIGMA-SPEC.md` - Full specification (v2.0+)
- `UIDesign/tools/figma-export-generator.js` - Universal generator with v2.0+ learnings
- `UIDesign/tools/examples/export-roster-screen.js` - Example export with improvements





