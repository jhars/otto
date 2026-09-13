---
description: Deploy mobile clients (iOS/Android), server, or webApps to app stores or hosting
---

Deployment and release operations for any layer of the application. Use when you need to build, submit, or deploy the iOS app, Android app, server, or webApps to their respective stores or hosting environments.

## What This Command Is

`/gmf-devOps` is a **deployment command** that orients the agent to build, submit, and release workflows. It covers all deployment targets: iOS App Store, Google Play Store, EAS hosting for webApps, and server deployment to AWS/cloud.

## Questionnaire

Ask the user:

1. **What are you deploying?**
   - iOS mobile app (App Store / TestFlight)
   - Android mobile app (Google Play Store)
   - Both mobile platforms
   - Server (AWS EC2 / cloud hosting)
   - WebApp (EAS hosting / static deploy)

2. **What environment?**
   - Development (internal testing)
   - Preview / Staging
   - Production

3. **What stage of the deployment process?**
   - Building (creating the binary/bundle)
   - Submitting (uploading to store/hosting)
   - Full release (build + submit + publish)
   - Troubleshooting a failed build/submission

4. **Any blockers or context?**
   - Previous build errors
   - Version bumping needed
   - Certificate/signing issues
   - Environment variable changes needed

## Key Directories & Files

### Mobile (iOS + Android)
- `<client-root>/eas.json` — EAS Build/Submit configuration (profiles: development, preview, production)
- `<client-root>/app.config.ts` — Expo config (version, bundle IDs, native settings)
- `<client-root>/package.json` — Build scripts (`build:ios:*`, `build:android:*`)
- `<client-root>/ios/` — Native iOS project (Xcode workspace, Podfile)
- `<client-root>/android/` — Native Android project (Gradle configs)

### Server
- `<server-root>/` — GraphQL server
- `<server-root>/package.json` — Server scripts
- `<server-root>/README.md` — Deployment instructions

### WebApps
- `webApps/<webapp-name>/eas.json` — WebApp EAS config
- `webApps/<webapp-name>/package.json` — WebApp build scripts

## Common Deployment Commands

### iOS

```bash
# Build for production
cd <client-root> && eas build --platform ios --profile production

# Submit to App Store / TestFlight
cd <client-root> && eas submit --platform ios

# Build + Submit together
cd <client-root> && eas build --platform ios --profile production --auto-submit
```

### Android

```bash
# Build for production (AAB)
cd <client-root> && eas build --platform android --profile production

# Local AAB build (via Gradle)
cd <client-root>/android && ./gradlew bundleRelease

# Submit to Google Play
cd <client-root> && eas submit --platform android
```

### WebApp Deploy

```bash
# Build and deploy webApp
cd <client-root> && npx expo export --platform web
cd <client-root> && eas deploy
```

### Server Deploy

```bash
# Deployment to staging/production depends on cloud provider setup
# Refer to <server-root>/README.md for specific instructions
```

## Pre-Deploy Checklist

- [ ] All code changes committed and pushed
- [ ] Environment variables set correctly for target environment
- [ ] Version/build number incremented (EAS `autoIncrement` handles this for production)
- [ ] Server is deployed first if API changes are needed by new client version
- [ ] Test on local build before submitting to stores
- [ ] Check signing certificates and provisioning profiles are valid (iOS)
- [ ] Check keystore and service account key are available (Android)

## When to Use a More Specific Command

- **iOS native build issues** → `/gmf-ios` (Xcode, CocoaPods, signing)
- **Android native build issues** → `/gmf-android` (Gradle, SDK, keystores)
- **Staging server work** → `/gmf-staging` (SSH tunnels, staging DB)
- **Server development** → `/gmf-server` (local server context)

## Common Issues

| Symptom | Likely Cause | Fix |
|---------|-------------|-----|
| EAS build fails | Dependency mismatch or native config | Check `eas build` logs, run `npx expo prebuild --clean` |
| iOS signing error | Expired cert or wrong profile | Renew in Apple Developer portal, update EAS credentials |
| Android submit fails | Service account key missing | Verify `serviceAccountKeyPath` in `eas.json` |
| Version conflict | Build number not incremented | Use `autoIncrement: true` in production profile |
| OTA update not applying | Wrong channel | Verify `channel` matches in `eas.json` profile |

## Workflow

1. Agent loads deployment-relevant docs (client README, server README)
2. User describes what they're deploying and to which environment
3. Agent walks through the appropriate build/submit/deploy process
4. Agent verifies pre-deploy checklist items
5. Agent runs or guides the deployment commands
