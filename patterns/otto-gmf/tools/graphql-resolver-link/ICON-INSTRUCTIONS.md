# Icon Instructions

The extension requires an icon file named `icon.png` in the root directory.

## Requirements
- Format: PNG
- Minimum size: 128x128 pixels
- Recommended size: 256x256 pixels
- Background: Transparent or solid color matching the GraphQL pink (#E535AB)

## Design Suggestions
1. **Simple GraphQL Logo**: The GraphQL logo (pink/magenta color)
2. **Link Symbol**: Add a small link/chain icon to represent "linking" resolvers
3. **Arrows**: Two-way arrows (⇄) to represent bidirectional navigation
4. **Colors**: Use GraphQL pink (#E535AB) as the primary color

## Quick Options

### Option 1: Use an online tool
- Go to https://www.canva.com or https://www.figma.com
- Create a 256x256 canvas
- Add GraphQL-related graphics (or text "GQL ⇄")
- Export as PNG and save as `icon.png`

### Option 2: Use a simple placeholder
For now, you can create a simple colored square:
- Use any image editor
- Create 256x256 PNG
- Fill with GraphQL pink (#E535AB)
- Add white text "GQL"

### Option 3: Remove icon temporarily
If you want to package without an icon:
1. Open `package.json`
2. Remove the line: `"icon": "icon.png",`
3. Package the extension

## Current Status
⚠️ No icon.png file exists yet. You must either:
1. Create an icon.png file (256x256 PNG)
2. Remove the "icon" field from package.json before packaging
