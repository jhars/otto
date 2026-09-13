---
description: (Future) Interactive setup wizard for bootstrapping a new GMF fullstack application
---

> ⚠️ **STATUS: PLANNED** — This command is a placeholder for future functionality. Currently, it documents the setup questionnaire that will eventually be automated.

## What is GMF?

**GMF (GraphQL Mobile Framework)** is a **fullstack framework** for building **cross-platform mobile applications**.

**GMF is for you if:**
- You want a complete client + server solution
- You're building for iOS, Android, and/or Web
- You want end-to-end type safety with GraphQL
- You want AI-assisted development workflows

**GMF is NOT for you if:**
- You only need a backend API (use Express/Fastify/NestJS instead)
- You only need a web frontend (use Next.js/Remix instead)
- You're building a native-only iOS or Android app (use SwiftUI/Kotlin directly)

---

## Future Vision

When fully implemented, this command will be **one of the first commands you run** after installing Cursor to:

1. Install all required tooling (Node.js, npm packages, Expo CLI, etc.)
2. Configure your IDE with GMF-optimized settings
3. Walk through the setup questionnaire interactively
4. Generate project configuration files based on your answers
5. Set up git hooks, linting, and formatting standards

---

## Current Usage

For now, use this as a **reference questionnaire** when manually setting up a GMF project.

## Setup Questionnaire

Walk the user through these questions, documenting their answers:

### 1. Team Configuration

**Ask:** "Are you developing solo or with a team?"

| Answer | Impact |
|--------|--------|
| **Solo** | Relaxed git hygiene, whitespace changes acceptable |
| **Team (2-5)** | Standard git hygiene, PR reviews recommended |
| **Large Team (5+)** | Strict git hygiene, mandatory PR reviews, CI/CD pipeline |

---

### 2. Whitespace & Formatting Protection

**Ask:** "Should the project protect against whitespace-only git commits?"

Explain: *When multiple developers use different editor settings, commits can become bloated with formatting noise. This makes PR reviews harder and pollutes git blame. Solo developers can skip this; teams should enable it.*

| Answer | Action |
|--------|--------|
| **Yes** | Configure `.gitattributes`, standardize Prettier, add pre-commit hooks |
| **No** | Skip; allow formatting changes to accumulate |

If **Yes**, provide configuration:

```bash
# .gitattributes
* text=auto eol=lf

# .prettierrc (team standard)
{
  "endOfLine": "lf",
  "insertFinalNewline": true,
  "trailingComma": "all",
  "tabWidth": 2,
  "useTabs": false
}
```

---

### 3. Database Selection

**Ask:** "Which database will you use?"

| Option | Best For |
|--------|----------|
| **PostgreSQL** (default) | Production apps, complex queries |
| **SQLite** | Local dev, testing, embedded |
| **MongoDB** | Document-based, flexible schemas |
| **Firebase** | Serverless, real-time sync |

---

### 4. Authentication Provider

**Ask:** "How will users authenticate?"

| Option | Notes |
|--------|-------|
| **AWS Cognito** | Full user management, OAuth, MFA |
| **Firebase Auth** | Quick setup, Google ecosystem |
| **Auth0** | Enterprise, third-party identity |
| **Custom JWT** | Full control, self-hosted |
| **None (for now)** | Add later during development |

---

### 5. Target Platforms

**Ask:** "Which platforms will you target?"

| Platform | Requirements |
|----------|--------------|
| **iOS** | macOS, Xcode, Apple Developer account |
| **Android** | Android Studio, JDK |
| **Web** | Works out of the box |
| **All** | Full cross-platform (GMF default) |

---

### 6. Development IDE

**Ask:** "What IDE will the team use?"

| Option | GMF Support |
|--------|-------------|
| **Cursor** | ✅ Full (GMF commands + AI) |
| **VS Code** | ✅ Full (GMF commands) |
| **WebStorm** | ⚠️ Partial |
| **Other** | ⚠️ Manual setup |

---

### 7. CI/CD Pipeline

**Ask:** "Do you need automated builds and deployments?"

| Answer | Recommendation |
|--------|----------------|
| **Yes - App Stores** | Expo EAS Build + Submit |
| **Yes - Server** | Heroku/Railway auto-deploy |
| **Yes - Both** | Combined EAS + Heroku pipeline |
| **No** | Manual builds, add CI later |

---

## After Questionnaire

Based on answers, generate:

1. **Configuration files** (if team mode selected)
2. **Documentation** of choices in `resources/docs/PROJECT_CONFIG.md`
3. **Recommended next steps** for the developer

## Reference Documentation

See `resources/docs/GMF_FRAMEWORK_SPECS.md` → "Project Setup & Configuration" for full details.
