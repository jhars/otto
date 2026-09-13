<!-- GENERATED from catalog.json by generate.js — do not edit by hand. -->

# Tauri

- **id:** `tauri`
- **Role:** client (desktop)
- **Category:** app-framework
- **Versions seen:** 2.6.2
- **Recognition markers:** `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`

Rust-based toolkit for building small, fast, secure cross-platform desktop apps (Windows/macOS/Linux) with a web-tech frontend and a Rust backend.

## Packages & tools

| Package | Version | What it's for |
| --- | --- | --- |
| `@tauri-apps/api` | 2.7.0 | JavaScript bindings that let the web frontend invoke Rust commands and call native OS APIs. |
| `@tauri-apps/cli` | 2.6.2 | Dev/build CLI that runs the app in development and packages platform installers. |
| `tauri` | 2.6.2 | Rust core crate: runtime, window management, IPC, and native integration (Tauri v2). |
| `tauri-build` | 2.3.0 | Build-time Rust crate that runs codegen and embeds the app context during compilation. |
| `wry` | 0.52.1 | Rust cross-platform webview Tauri renders into (WebView2 on Windows). |
| `tao` | 0.34.0 | Rust windowing/event-loop library (Tauri's winit fork) behind the app window. |
| `@tauri-apps/plugin-sql` | 2.3.0 | Frontend SQL plugin; this app preloads a local SQLite DB (sqlite:dealer_data.db). |
| `tauri-plugin-sql` | 2.3.0 | Rust backend for the SQL plugin (sqlite feature). |
| `@tauri-apps/plugin-fs` | 2.4.0 | Filesystem access plugin for the frontend. |
| `@tauri-apps/plugin-http` | 2.5.0 | HTTP client plugin for the frontend. |
| `@tauri-apps/plugin-opener` | 2.4.0 | Opens files/URLs with the OS default handler. |
| `tauri-plugin-single-instance` | 2.3.2 | Rust plugin enforcing a single running app instance. |
| `react` | 18.3.1 | UI library rendered inside the Tauri webview. |
| `react-dom` | 18.3.1 | React DOM renderer for the webview. |
| `vite` | 6.3.5 | Frontend build tool/dev server (dev on :1420; output to ../dist). |
| `typescript` | 5.6.3 | Typed JavaScript across the frontend. |
| `@vitejs/plugin-react` | 4.6.0 | Vite plugin enabling React fast-refresh/JSX. |
| `sass-embedded` | 1.89.2 | Sass compiler for the frontend styles. |
| `reqwest` | 0.12.22 | Rust HTTP client used by the native backend. |
| `tokio` | 1.46.1 | Rust async runtime powering the backend I/O. |
| `rusqlite` | 0.31.0 | Rust bundled-SQLite driver for native data access. |
| `rust-s3` | 0.35.1 | Rust S3 client for uploading data/artifacts. |
| `headless_chrome` | 0.9.0 | Rust library that drives headless Chrome (screenshot/PDF generation). |
| `rustc` | 1.96.0 | Rust compiler for the native src-tauri shell — stable-aarch64-pc-windows-msvc, LLVM 22.1.2. Read host-side from cargo's cached src-tauri/target/.rustc_info.json (no VM access needed). |
| `cargo` | 1.96.0 | Rust build driver for the src-tauri crate graph; ships in lockstep with the stable rustc 1.96.0 toolchain. |
| `rustup` | rustup 1.29.0 (28d1352db 2026-03-05) | Rust toolchain manager; active toolchain is stable-aarch64-pc-windows-msvc (ARM64 Windows, MSVC). |
| `node` | v24.18.0 | Node.js runtime used to build the Vite frontend in the VM (build-on-vm.ps1 requires Node 18+). |
| `cmake` | _(unverified)_ | C/C++ build tool required by the VM build (a native crate needs it; enforced by build-on-vm.ps1); exact version pending the next probe (probe.ps1 now captures it). |
| `WebView2 Runtime` | 151.0.4129.101 | Microsoft Edge WebView2 runtime that hosts the Tauri webview on Windows. |
| `npm` | 11.16.0 | Node package manager. |
| `MSVC` | Visual Studio Build Tools 2022 | Microsoft Visual C++ build tools (the native linker/CRT the Windows MSVC target builds against). |

## Notes

- Reference app: fdm-dashboards v1.2.9 (identifier com.fdm-dashboards.app) — a fullscreen kiosk dashboard (1920x1080, undecorated, non-resizable), Tauri v2, Rust edition 2021, bundle targets 'all' (Windows msi/nsis).
- Frontend is React 18 + Vite 6 + TypeScript (Sass for styles) rendered in the Tauri webview; the Rust shell lives under src-tauri/. Official plugins: fs, http, sql, opener + single-instance. Local data via SQLite (plugin-sql preloads sqlite:dealer_data.db).
- Notable Rust backend crates: reqwest + tokio (async HTTP), rusqlite + r2d2/r2d2_sqlite (pooled SQLite), rust-s3 (S3 uploads), headless_chrome (headless Chrome automation). vite.config.ts documents a Parallels shared-folder path quirk (preserveSymlinks).
- Provenance: captured 2026-08-24 via a Full-Disk-Access host read (the app folder is FDA-gated while the VM runs — no lock/ACL). Host-readable: frontend deps + resolved crates (package-lock.json / src-tauri/Cargo.lock), tauri.conf.json, build-on-vm.ps1, and — via cargo's cached src-tauri/target/.rustc_info.json — the Rust toolchain (rustc/cargo 1.96.0, stable-aarch64-pc-windows-msvc, LLVM 22.1.2). The VM-runtime facts were then captured by a shared-folder probe the same day (rustup 1.29.0, node 24.18.0, npm 11.16.0, WebView2 151.0.4129.101, MSVC Build Tools 2022, and the x64 msi/nsis installers); only cmake's exact version remains, pending the next probe.
- Observe-only, no SSH: this repo never triggers builds — they run manually in the VM (build-on-vm.ps1 robocopies the repo to C:\builds\dashboard-app on local disk, then `npm run tauri build`; installers are .msi + NSIS -setup.exe written to the VM's local disk, off the shared folder). otto fills the remaining VM-only facts from a manifest the VM drops into the shared app folder (probe.ps1 → otto-stack-manifest.json) + ingest — no network. Target VM is ARM64 Windows 11 (Parallels). See root/docs/OTTO_EXTERNAL_BUILD_ENVIRONMENTS.md.
- Populated from a vm shared probe on 2026-08-24 (host NEWMACKINAW2BCC); targets: aarch64-pc-windows-msvc, x86_64-pc-windows-msvc. Refresh with root/knowledge/probe/sync-manifest.sh; see root/docs/OTTO_EXTERNAL_BUILD_ENVIRONMENTS.md.
- Build (probe): installed Rust targets: aarch64-pc-windows-msvc, x86_64-pc-windows-msvc. Produced installers: fdm-dashboards_1.2.9_x64_en-US.msi (8.6 MB); fdm-dashboards_1.2.9_x64-setup.exe (6.0 MB).

---

_first cataloged 2026-08-24 · last updated 2026-08-24_

