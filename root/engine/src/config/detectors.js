/**
 * detectors.js — pattern-agnostic tech signature registry.
 *
 * This is the single source of truth for *what tech* an app in a role slot is.
 * Detection is intentionally decoupled from pattern/stack identity (e.g. GMF):
 * a signature describes a technology, never a pattern. Detection is purely descriptive
 * and never assigns a pattern — patterns are curated presets used only when building a
 * new app from the ground up. What detection finds is cataloged in root/knowledge.
 *
 * Signature shape (scored by scoreSignature):
 *   {
 *     tech:     "tauri",          // stable tech id (matches pattern.stack values when a pattern supports it)
 *     platform: "desktop",        // optional: client-role classification (desktop | mobile)
 *     files:    ["src-tauri/tauri.conf.json"],  // presence-based evidence (robust; no file read needed)
 *     deps:     ["@tauri-apps/api"],            // package.json dependency evidence (needs a readable package.json)
 *     depPrefixes: ["@strapi/"],  // optional: any dependency whose name starts with the prefix
 *     anyOf:    true,             // default true: any file/dep hit scores; false: all must match
 *     match:    "any"             // "any" | "all" | "dep-and-file" | "package-or-unreadable-file"
 *   }
 *
 * File markers are preferred over deps: `fs.existsSync` works even when a package.json
 * cannot be read (e.g. permission-restricted or VM-shared app folders), whereas dep
 * matching requires reading package.json.
 *
 * Consequence for VM-hosted roles: an app whose code is on the host but builds inside
 * a VM can EPERM a non-FDA reader (its folder is gated behind macOS Full Disk Access
 * while the guest runs), yet it still detects by its file markers (e.g. tauri via
 * src-tauri/tauri.conf.json). With Full Disk Access the host also reads the lockfiles
 * and Rust toolchain; only the residual VM-runtime facts are deferred to a shared-folder
 * probe manifest. See root/docs/OTTO_EXTERNAL_BUILD_ENVIRONMENTS.md and root/knowledge/probe/.
 *
 * The `client` role is deliberately broad: it is any *non-web-browser* application —
 * a desktop app (Windows / macOS / Linux) or a mobile/tablet app (iOS / Android),
 * regardless of the framework used to build it. Web browser apps belong in `webApps`.
 */

/** @typedef {{ tech: string, platform?: 'desktop'|'mobile', files?: string[], deps?: string[], depPrefixes?: string[], platformFiles?: string[], anyOf?: boolean, match?: 'any'|'all'|'dep-and-file'|'package-or-unreadable-file' }} TechSignature */

/**
 * Official Strapi npm scope. A dependency under this prefix is the Strapi
 * platform. Generic paths such as `config/database.js` or `src/api` are not.
 */
export const STRAPI_PACKAGE_PREFIX = '@strapi/';

/**
 * Files that the Strapi CLI scaffolds and that other stacks do not.
 * They count only when `package.json` cannot be read. A readable package.json
 * without an `@strapi/*` dependency is not the Strapi platform.
 */
export const STRAPI_PLATFORM_FILES = [
  '.strapi-updater.json',
  'src/admin/app.example.js',
  'src/admin/app.example.jsx',
  'src/admin/app.example.ts',
  'src/admin/app.example.tsx',
  'src/admin/vite.config.example.js',
  'src/admin/vite.config.example.ts',
];

/**
 * Database signatures scored against ANY app folder (server, webApps, or client).
 * An otto project may have a shared data role, but each app can also own a
 * database that lives inside that app's project folder.
 */
export const DATABASE_DETECTORS = [
  {
    tech: 'postgres-sequelize',
    files: ['.sequelizerc'],
    deps: ['sequelize', 'sequelize-cli', 'pg'],
    anyOf: true,
  },
  {
    tech: 'prisma',
    files: ['prisma/schema.prisma', 'schema.prisma'],
    deps: ['prisma', '@prisma/client'],
    anyOf: true,
  },
  {
    tech: 'drizzle',
    files: ['drizzle.config.ts', 'drizzle.config.js'],
    deps: ['drizzle-orm'],
    anyOf: true,
  },
  {
    tech: 'typeorm',
    files: ['ormconfig.json', 'ormconfig.ts', 'data-source.ts'],
    deps: ['typeorm'],
    anyOf: true,
  },
  {
    tech: 'knex',
    files: ['knexfile.js', 'knexfile.ts'],
    deps: ['knex'],
    anyOf: true,
  },
  {
    tech: 'mongoose',
    deps: ['mongoose'],
    anyOf: true,
  },
  {
    tech: 'sqlite',
    files: ['database.sqlite', 'data.sqlite', 'prisma/dev.db'],
    deps: ['better-sqlite3', 'sqlite3'],
    anyOf: true,
  },
  {
    // Laravel Eloquent — only meaningful when the app is (or includes) Laravel.
    tech: 'laravel-eloquent',
    files: ['config/database.php', 'database/migrations'],
    anyOf: true,
  },
  {
    // Strapi's own data layer. A database config file counts only together
    // with the Strapi platform (an @strapi/* package, or a Strapi-only file
    // when package.json cannot be read). config/database.js alone is not it.
    tech: 'strapi-db',
    files: ['config/database.js', 'config/database.ts'],
    deps: ['@strapi/strapi'],
    depPrefixes: [STRAPI_PACKAGE_PREFIX],
    platformFiles: STRAPI_PLATFORM_FILES,
    match: 'dep-and-file',
  },
];

/**
 * Default purpose copy when a folder has no package.json/README description.
 * Keyed by tech id; fall back to ROLE_PURPOSE_DEFAULTS by role.
 */
export const TECH_PURPOSE_HINTS = {
  'node-apollo-graphql': 'GraphQL API server that exposes the project data contract to clients and web apps.',
  'postgres-sequelize': 'PostgreSQL data layer (Sequelize models + migrations) for its owning app.',
  strapi: 'Headless CMS / content API serving structured content to other apps in the project.',
  laravel: 'Full-stack PHP web application (Blade UI + Eloquent data) served from a single origin.',
  nextjs: 'Next.js web application in the browser role slot.',
  'react-vite': 'React + Vite browser application (admin, portal, or marketing surface).',
  angular: 'Angular browser application in the webApps role slot.',
  tauri: 'Desktop client (Tauri) — a non-browser front-of-house app.',
  electron: 'Desktop client (Electron) — a non-browser front-of-house app.',
  flutter: 'Mobile/tablet client (Flutter).',
  'dotnet-maui': 'Cross-platform client (.NET MAUI).',
  'react-native-expo': 'Mobile client (React Native / Expo).',
  capacitor: 'Hybrid mobile client (Capacitor).',
  ionic: 'Hybrid mobile client (Ionic).',
  'native-ios': 'Native iOS client.',
  'native-android': 'Native Android client.',
};

export const ROLE_PURPOSE_DEFAULTS = {
  server: 'Backend/API service. Provides data and business logic to client and web applications in this otto project.',
  client: 'Non-browser client (desktop or mobile). Consumes one or more server APIs in this otto project.',
  webApps: 'Browser web application (admin, portal, or site). Typically consumes a server API, unless it is a self-contained monolith.',
};

/** @type {Record<string, TechSignature[]>} */
export const ROLE_DETECTORS = {
  // client = non-web-browser apps (desktop + mobile/tablet), framework-agnostic.
  client: [
    {
      tech: 'tauri',
      platform: 'desktop',
      files: ['src-tauri/tauri.conf.json', 'src-tauri/Cargo.toml', 'src-tauri'],
      deps: ['@tauri-apps/api', '@tauri-apps/cli', 'tauri'],
      anyOf: true,
    },
    {
      tech: 'electron',
      platform: 'desktop',
      files: ['electron-builder.yml', 'electron-builder.json', 'electron.vite.config.ts'],
      deps: ['electron', 'electron-builder', '@electron-forge/cli'],
      anyOf: true,
    },
    {
      tech: 'flutter',
      platform: 'mobile',
      files: ['pubspec.yaml', 'lib/main.dart'],
      anyOf: true,
    },
    {
      tech: 'dotnet-maui',
      platform: 'mobile',
      files: ['MauiProgram.cs', 'Platforms/Windows'],
      anyOf: true,
    },
    {
      tech: 'react-native-expo',
      platform: 'mobile',
      files: ['app.json', 'app.config.js', 'app.config.ts', 'metro.config.js'],
      deps: ['react-native', 'expo', 'expo-router', '@react-navigation/native'],
      anyOf: true,
    },
    {
      tech: 'capacitor',
      platform: 'mobile',
      files: ['capacitor.config.ts', 'capacitor.config.js', 'capacitor.config.json'],
      deps: ['@capacitor/core', '@capacitor/cli'],
      anyOf: true,
    },
    {
      tech: 'ionic',
      platform: 'mobile',
      files: ['ionic.config.json'],
      deps: ['@ionic/angular', '@ionic/react', '@ionic/vue'],
      anyOf: true,
    },
    {
      tech: 'native-ios',
      platform: 'mobile',
      files: ['Podfile', 'ios/Podfile'],
      anyOf: true,
    },
    {
      tech: 'native-android',
      platform: 'mobile',
      files: ['settings.gradle', 'settings.gradle.kts', 'app/src/main/AndroidManifest.xml'],
      anyOf: true,
    },
  ],

  // server = backend / API services.
  server: [
    {
      tech: 'node-apollo-graphql',
      files: ['src/graphql', 'src/graphql/typeDefs.mts', 'src/graphql/resolvers.mts'],
      deps: ['@apollo/server', 'apollo-server', 'apollo-server-express', 'graphql'],
      anyOf: true,
    },
    {
      // Tightened: a bare `database/migrations` folder is too generic (Strapi, Rails,
      // etc. have one); require a real Sequelize marker.
      tech: 'postgres-sequelize',
      files: ['.sequelizerc'],
      deps: ['sequelize', 'sequelize-cli', 'pg'],
      anyOf: true,
    },
    {
      // Explicit Strapi platform. A readable package.json matches only when it
      // depends on @strapi/*. Strapi-only files are the fallback for an
      // unreadable package.json — not config/database.js or src/api.
      tech: 'strapi',
      files: STRAPI_PLATFORM_FILES,
      deps: ['@strapi/strapi'],
      depPrefixes: [STRAPI_PACKAGE_PREFIX],
      match: 'package-or-unreadable-file',
    },
  ],

  // webApps = web-browser applications (admin/portals/dashboards).
  webApps: [
    {
      // Laravel: full-stack PHP MVC monolith (server-rendered Blade client + Eloquent).
      // Strong multi-file signature so a Laravel app — which also ships a vite.config.js
      // + package.json for its asset pipeline — outscores the generic react-vite marker.
      // Note: `deps` come from package.json only; the PHP `laravel/framework` dep lives in
      // composer.json, so recognition relies on the file markers (artisan, config/app.php, …).
      tech: 'laravel',
      files: ['artisan', 'composer.json', 'config/app.php', 'bootstrap/app.php', 'routes/web.php'],
      deps: ['laravel-vite-plugin'],
      anyOf: true,
    },
    {
      tech: 'nextjs',
      files: ['next.config.js', 'next.config.ts', 'next.config.mjs'],
      deps: ['next'],
      anyOf: true,
    },
    {
      // React-specific: a bare vite.config.js / `vite` dep is generic Vite (Vue, Svelte,
      // and Laravel asset pipelines all ship one), so match on the React plugin instead of
      // a generic Vite marker to avoid false positives on non-React Vite apps.
      tech: 'react-vite',
      deps: ['@vitejs/plugin-react', '@vitejs/plugin-react-swc'],
      anyOf: true,
    },
    {
      tech: 'angular',
      files: ['angular.json', 'src/main.ts', 'src/app/app.module.ts', 'src/app/app.config.ts'],
      deps: ['@angular/core', '@angular/common', '@angular/router', '@angular/cli'],
      anyOf: true,
    },
  ],
};

export default ROLE_DETECTORS;
