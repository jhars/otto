---
description: Debug the GMF client (React Native, Expo, Apollo, GraphQL queries)
---

Help me diagnose client-side issues in the GMF application.

## Client Diagnostics

### 1. Metro/Expo Status
- Is Metro bundler running?
- Check for TypeScript compilation errors
- Look for red screen errors on device/simulator

### 2. GraphQL Connection
- Verify Apollo Client is configured correctly in `src/API/`
- Check the GraphQL endpoint URL matches server
- Test queries in Apollo DevTools or GraphQL Playground

### 3. Generated Types
```bash
cd <client-root> && npm run codegen
```
- Ensure `src/generated/` is up to date
- Check that queries/mutations match server schema

### 4. Common Client Errors

**Network Errors:**
- "Network request failed" - Server not running or wrong URL
- "Failed to fetch" - CORS issue or server unreachable

**Type Errors:**
- Generated types out of sync with server schema
- Run codegen after any server schema changes

**Build Errors:**
- Clear Metro cache: `npx expo start --clear`
- Delete `node_modules` and reinstall
- Check for circular dependencies

### 5. React Native Specific
- iOS Simulator: Check Xcode logs
- Android Emulator: Check adb logcat
- Physical device: Check network connectivity

### 6. Apollo Cache Issues
- Stale data after mutations
- Missing cache updates
- Try: `client.resetStore()` or `refetchQueries`

---

What client issue are you experiencing? Describe the error, screen, or unexpected behavior.
