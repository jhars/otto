---
description: Web-specific updates requiring GMF context (browser, responsive, PWA)
---

Web-specific update that requires GMF context understanding.

## Before Starting

1. Read `resources/docs/GMF_CONTEXT_INDEX.md` to load relevant context
2. Identify if this is a React Native Web issue or web-only concern

## Questionnaire

Ask the user:

1. **What type of web update?**
   - React Native Web compatibility
   - Browser-specific issues
   - Responsive design/layout
   - PWA configuration
   - Web bundling/build issues
   - Web deployment
   - Performance optimization
   - SEO considerations

2. **Which browsers need support?**
   - Chrome, Safari, Firefox, Edge
   - Mobile browsers
   - Specific version requirements

3. **Is this for development or production?**
   - Local development (`npx expo start --web`)
   - Production build (`npx expo export --platform web`)
   - Deployment target (Vercel, Netlify, etc.)

4. **Any error messages or console logs?**
   - Browser console errors
   - Build errors
   - Network errors

## Key Directories

- `<client-root>/` - Main app directory
- `<client-root>/app.config.ts` - Expo config (web settings)
- `<client-root>/metro.config.js` - Metro bundler config
- `<client-root>/babel.config.js` - Babel config (may affect web)

## Common Web Tasks

### Start Web Development Server
```bash
cd <client-root> && npx expo start --web
```

### Export for Production
```bash
cd <client-root> && npx expo export --platform web
```

### Check React Native Web Compatibility
Some React Native components need web-specific handling:
- Use `Platform.OS === 'web'` for conditional rendering
- Check for web-incompatible native modules

## Platform-Specific Code Pattern

```typescript
import { Platform } from 'react-native';

// Conditional styling
const styles = {
  container: {
    ...Platform.select({
      web: { cursor: 'pointer' },
      default: {},
    }),
  },
};

// Conditional component
{Platform.OS === 'web' ? <WebComponent /> : <NativeComponent />}
```

## Common Issues

1. **Native module not available** - Check for web alternatives or polyfills
2. **Styling differences** - Use Platform.select for web-specific styles
3. **Touch vs Mouse events** - Handle both interaction types
4. **Font loading** - Web requires different font loading approach
5. **Navigation differences** - Web uses URL-based navigation

## React Native Web Considerations

Components that may need attention on web:
- `ScrollView` - Check overflow behavior
- `FlatList` - May need virtualization adjustments
- `Modal` - Portal rendering differences
- `TextInput` - Input type, autocomplete attributes
- Gestures - Mouse vs touch handling

## Best Practices

- Test on multiple browsers during development
- Use responsive design tokens for different screen sizes
- Maintain feature parity with native when possible
- Consider progressive enhancement for web-only features
- Test with keyboard navigation for accessibility
