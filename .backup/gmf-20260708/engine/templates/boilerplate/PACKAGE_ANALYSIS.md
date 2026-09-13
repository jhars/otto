# GMF Boilerplate Package Analysis

This document explains the package selection for each GMF application type. Packages are categorized as **Core** (required for the framework to function), **Optional** (useful but not required), or **Ignored** (project-specific to the reference implementation).

---

## Client App (React Native + Expo + Apollo)

### Core Dependencies
| Package | Purpose |
|---------|---------|
| `@apollo/client` | GraphQL client — the GMF data pipeline |
| `@expo/vector-icons` | Icon library for cross-platform UI |
| `@react-navigation/bottom-tabs` | Tab-based navigation |
| `@react-navigation/native` | Navigation foundation |
| `@react-navigation/native-stack` | Stack navigation (primary) |
| `expo` | Expo SDK — build and runtime framework |
| `expo-constants` | Access to app manifest constants |
| `expo-dev-client` | Development builds |
| `expo-font` | Custom font loading |
| `expo-linking` | Deep linking support |
| `expo-router` | File-based routing |
| `expo-splash-screen` | Splash screen management |
| `expo-status-bar` | Status bar control |
| `expo-system-ui` | System UI configuration |
| `graphql` | GraphQL core library |
| `graphql-ws` | GraphQL subscriptions over WebSocket |
| `react` / `react-dom` | React core |
| `react-native` | React Native framework |
| `react-native-gesture-handler` | Gesture system (required by navigation) |
| `react-native-reanimated` | Animation library (required by navigation) |
| `react-native-screens` | Native screen containers (required by navigation) |
| `react-native-web` | Web platform support |

### Core DevDependencies
| Package | Purpose |
|---------|---------|
| `@babel/core` | Babel transpiler |
| `@graphql-codegen/*` | Type-safe GraphQL code generation |
| `@parcel/watcher` | File watching for codegen |
| `@react-native-async-storage/async-storage` | Persistent storage (Apollo cache) |
| `@testing-library/*` | Component testing utilities |
| `babel-plugin-module-resolver` | Path alias support (`@/`) |
| `concurrently` | Run codegen + metro simultaneously |
| `eslint` / `eslint-config-expo` / `prettier` | Code quality |
| `jest` / `jest-expo` / `ts-jest` | Testing framework |
| `react-native-safe-area-context` | Safe area insets |
| `typescript` | TypeScript compiler |

### Optional Dependencies
| Package | When to Add |
|---------|------------|
| `@gorhom/bottom-sheet` | Need bottom sheet UI |
| `@react-native-community/datetimepicker` | Need native date/time pickers |
| `@react-native-community/netinfo` | Need network connectivity detection |
| `@react-native-picker/picker` | Need dropdown/picker components |
| `@react-navigation/drawer` | Need drawer navigation |
| `@react-navigation/stack` | Need JS-based stack (vs native-stack) |
| `expo-updates` | Need OTA updates in production |
| `react-native-svg` | Need SVG rendering |
| `detox` | Need E2E testing |
| `storybook` / `@storybook/*` | Need component development environment |

### Optional — Auth (AWS Cognito Example)
| Package | When to Add |
|---------|------------|
| `aws-amplify` | Using AWS Cognito for authentication |
| `@aws-amplify/react-native` | Cognito React Native integration |
| `@aws-amplify/ui-react-native` | Pre-built Cognito UI components |
| `wait-on` | Script helper for Amplify env switching |

### Ignored (Project-Specific)
| Package | Why Excluded |
|---------|-------------|
| `react-native-launch-arguments` | Detox testing specific |
| `react-native-devsettings` | Dev-only utility |
| `react-native-get-random-values` | UUID polyfill (add if needed) |

---

## Server App (Node.js + Express + Apollo Server + Sequelize)

### Core Dependencies
| Package | Purpose |
|---------|---------|
| `@apollo/server` | GraphQL server |
| `@graphql-tools/schema` | Schema building utilities |
| `body-parser` | Request body parsing |
| `cors` | Cross-origin resource sharing |
| `dotenv` | Environment variable loading |
| `express` | HTTP server framework |
| `extensionless` | ESM import resolution |
| `graphql` | GraphQL core library |
| `graphql-subscriptions` | PubSub for subscriptions |
| `graphql-ws` | WebSocket transport for subscriptions |
| `pg` / `pg-hstore` | PostgreSQL driver |
| `sequelize` / `sequelize-cli` | ORM and migration tooling |
| `uuid` | UUID generation |
| `ws` | WebSocket server |

### Core DevDependencies
| Package | Purpose |
|---------|---------|
| `@graphql-codegen/*` | Type-safe resolver code generation |
| `@parcel/watcher` | File watching for codegen |
| `@types/*` | TypeScript type definitions |
| `concurrently` | Run codegen + tsc + nodemon simultaneously |
| `jest` / `ts-jest` | Testing framework |
| `nodemon` | Auto-restart on file changes |
| `prettier` / `eslint-plugin-prettier` | Code formatting |
| `ts-node` | TypeScript execution |
| `typescript` | TypeScript compiler |

### Optional Dependencies
| Package | When to Add |
|---------|------------|
| `@apollo/server-plugin-response-cache` | Need response caching |
| `node-cron` | Need scheduled tasks |
| `sequelize-auto` | Need to reverse-engineer models from DB |
| `graphql-eslint` | Need GraphQL schema linting |

### Optional — Auth (AWS Cognito Example)
| Package | When to Add |
|---------|------------|
| `aws-jwt-verify` | Using AWS Cognito — verifies JWT tokens from Cognito |

### Ignored (Project-Specific)
| Package | Why Excluded |
|---------|-------------|
| `puppeteer` / `puppeteer-extra` / `puppeteer-extra-plugin-stealth` | Web scraping (domain-specific) |

---

## WebApp (Expo Web + Apollo + React Navigation)

WebApps are admin/management tools that run in the browser. They share the server's GraphQL API but have a lighter dependency set than the mobile client.

### Core Dependencies
| Package | Purpose |
|---------|---------|
| `@apollo/client` | GraphQL client |
| `@expo/metro-runtime` | Metro bundler runtime for web |
| `@react-navigation/native` | Navigation foundation |
| `@react-navigation/native-stack` | Stack navigation |
| `expo` | Expo SDK |
| `expo-status-bar` | Status bar |
| `graphql` | GraphQL core |
| `react` / `react-dom` | React core |
| `react-native` | React Native (renders to web via react-native-web) |
| `react-native-gesture-handler` | Gesture system |
| `react-native-safe-area-context` | Safe area insets |
| `react-native-screens` | Screen containers |
| `react-native-web` | Web rendering target |

### Core DevDependencies
| Package | Purpose |
|---------|---------|
| `@babel/core` | Babel transpiler |
| `@graphql-codegen/*` | Type-safe GraphQL code generation |
| `@types/node` / `@types/react` | TypeScript types |
| `dotenv` | Environment variables for scripts |
| `tsx` | TypeScript execution for scripts |
| `typescript` | TypeScript compiler |

### Optional Dependencies
| Package | When to Add |
|---------|------------|
| `@react-navigation/drawer` | Need drawer navigation |
| `invariant` | Runtime assertion utility |

### Ignored (Project-Specific)
| Package | Why Excluded |
|---------|-------------|
| `pg` / `sequelize` | Direct DB access from webApp scripts |
| `puppeteer` / `puppeteer-extra` / `puppeteer-extra-plugin-stealth` | Web scraping |

---

## Version Pinning Strategy

- **Expo SDK packages** use `~` (tilde) — stay within the same SDK release
- **React / React Native** are pinned to exact versions — Expo manages compatibility
- **GraphQL ecosystem** uses `^` (caret) — allow minor updates
- **TypeScript / tooling** uses `^` — allow minor updates
- **All other packages** use `^` — standard semver range

## Adding Auth

GMF ships with **AWS Cognito** as the reference auth implementation (optional boilerplate). You can swap it for any provider during project setup:

| Provider | Client Package | Server Package | GMF Status |
|----------|---------------|----------------|------------|
| **AWS Cognito** | `aws-amplify`, `@aws-amplify/react-native` | `aws-jwt-verify` | **Reference example** (optional boilerplate) |
| Firebase | `@react-native-firebase/auth` | `firebase-admin` | Supported, add manually |
| Auth0 | `react-native-auth0` | `express-oauth2-jwt-bearer` | Supported, add manually |
| Supabase | `@supabase/supabase-js` | `@supabase/supabase-js` | Supported, add manually |
| Custom JWT | `jwt-decode` | `jsonwebtoken` | Supported, add manually |

When using Cognito, the `gmf-init.sh` script can optionally install the Cognito packages in both client and server. The setup questionnaire (`/gmf-fullstack-new-app-setup-guide`) will ask which auth provider to use.
