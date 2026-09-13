---
description: iOS-specific updates requiring GMF context (Xcode, native modules, builds)
---

iOS-specific update that requires GMF context understanding.

## Before Starting

1. Read `resources/docs/GMF_CONTEXT_INDEX.md` to load relevant context
2. Identify if this is a native iOS issue or React Native bridge issue

## Questionnaire

Ask the user:

1. **What type of iOS update?**
   - Build/compilation issues
   - Native module configuration
   - CocoaPods/dependency issues
   - Xcode project settings
   - Signing/provisioning
   - App Store submission
   - iOS-specific UI adjustments
   - Performance issues on iOS

2. **What iOS version(s) affected?**
   - Minimum deployment target
   - Specific version with issues

3. **Is the Expo/EAS build system involved?**
   - Local build (`npx expo run:ios`)
   - EAS Build (`eas build --platform ios`)
   - Prebuild issues (`npx expo prebuild`)

4. **Any error messages or logs?**
   - Xcode build errors
   - Runtime crashes
   - Console logs

## Key Directories

- `<client-root>/ios/` - Native iOS project
- `<client-root>/ios/Podfile` - CocoaPods dependencies
- `<client-root>/ios/<project-name>.xcworkspace` - Xcode workspace
- `<client-root>/app.config.ts` - Expo config (iOS settings)
- `<client-root>/eas.json` - EAS Build configuration

## Common iOS Tasks

### Rebuild Native Dependencies
```bash
cd <client-root>/ios && pod install --repo-update && cd ..
```

### Clean Build
```bash
cd <client-root>/ios && xcodebuild clean && cd ..
npx expo prebuild --clean --platform ios
```

### Run on Simulator
```bash
cd <client-root> && npx expo run:ios
```

### Run on Device
```bash
cd <client-root> && npx expo run:ios --device
```

## Common Issues

1. **Pod install fails** - Check Ruby version, CocoaPods version
2. **Signing errors** - Check team ID, provisioning profiles in Xcode
3. **Build failures after upgrade** - Clean and rebuild pods
4. **Simulator not found** - Check Xcode installation, run `xcode-select -p`

## Best Practices

- Always read error messages carefully before making changes
- Check if issue is Expo-specific or native iOS
- Maintain parity with Android where possible
- Test on both simulator and physical device when relevant
