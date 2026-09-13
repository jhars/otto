---
description: Android-specific updates requiring GMF context (Gradle, native modules, builds)
---

Android-specific update that requires GMF context understanding.

## Before Starting

1. Read `resources/docs/GMF_CONTEXT_INDEX.md` to load relevant context
2. Identify if this is a native Android issue or React Native bridge issue

## Questionnaire

Ask the user:

1. **What type of Android update?**
   - Build/compilation issues (Gradle)
   - Native module configuration
   - Dependency conflicts
   - Android Studio/SDK settings
   - Signing/keystores
   - Play Store submission
   - Android-specific UI adjustments
   - Performance issues on Android
   - Emulator issues

2. **What Android version(s) affected?**
   - Minimum SDK version
   - Target SDK version
   - Specific device/version with issues

3. **Is the Expo/EAS build system involved?**
   - Local build (`npx expo run:android`)
   - EAS Build (`eas build --platform android`)
   - Prebuild issues (`npx expo prebuild`)

4. **Any error messages or logs?**
   - Gradle build errors
   - Runtime crashes
   - Logcat output

## Key Directories

- `<client-root>/android/` - Native Android project
- `<client-root>/android/build.gradle` - Root Gradle config
- `<client-root>/android/app/build.gradle` - App Gradle config
- `<client-root>/android/gradle.properties` - Gradle properties
- `<client-root>/app.config.ts` - Expo config (Android settings)
- `<client-root>/eas.json` - EAS Build configuration

## Common Android Tasks

### Clean Gradle Build
```bash
cd <client-root>/android && ./gradlew clean && cd ..
```

### Rebuild with Clean Prebuild
```bash
npx expo prebuild --clean --platform android
```

### Run on Emulator
```bash
cd <client-root> && npx expo run:android
```

### Run on Device
```bash
cd <client-root> && npx expo run:android --device
```

### List Available Emulators
```bash
/Users/newmac/Library/Android/sdk/emulator/emulator -list-avds
```

### Start Emulator Manually (with no audio if having issues)
```bash
/Users/newmac/Library/Android/sdk/emulator/emulator @<AVD_NAME> -no-audio -no-snapshot-load
```

### Check Connected Devices
```bash
adb devices
```

### View Logs
```bash
adb logcat *:E  # Errors only
adb logcat | grep -i "ReactNative"
```

## Common Issues

1. **Gradle build fails** - Check Java version (17 recommended), clean and rebuild
2. **SDK not found** - Check ANDROID_HOME, SDK paths in local.properties
3. **Emulator won't start** - Kill stale processes, wipe emulator data, try `-no-audio`
4. **APK install fails** - Check USB debugging, device authorization
5. **Dependency conflicts** - Check for duplicate packages, version mismatches

## Emulator Troubleshooting

If emulator hangs or crashes:
```bash
# Kill existing emulator
adb emu kill

# Restart ADB
adb kill-server && adb start-server

# Start emulator without snapshot (clean boot)
/Users/newmac/Library/Android/sdk/emulator/emulator @Medium_Phone_API_36.0 -no-audio -no-snapshot-load
```

## Best Practices

- Always read error messages carefully before making changes
- Check if issue is Expo-specific or native Android
- Maintain parity with iOS where possible
- Test on both emulator and physical device when relevant
- Keep Gradle dependencies up to date but stable
