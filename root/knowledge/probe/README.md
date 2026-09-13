# root/knowledge/probe

Tooling for **external build environments** — apps whose code lives on the Mac
host but whose build/runtime lives somewhere the host cannot fully read (a
Parallels VM, a remote box, a container).

With **Full Disk Access** the host already reads almost the whole stack (source,
lockfiles, `tauri.conf.json`, even the Rust toolchain via
`src-tauri/target/.rustc_info.json`). This tooling captures the **residual
VM-runtime facts** — exact `rustup`/`node`/`npm`/`cmake`/`WebView2` versions and
the produced installers — via a manifest the VM drops into the **shared folder**
(no SSH), and folds it into the knowledge catalog.

Full guide: [../../docs/OTTO_EXTERNAL_BUILD_ENVIRONMENTS.md](../../docs/OTTO_EXTERNAL_BUILD_ENVIRONMENTS.md).

| File | Runs on | Purpose |
| --- | --- | --- |
| `lock-check.sh` | Mac host (FDA) | Confirm host read access to the app folder (diagnose the FDA/TCC gate; there is no lock to release). |
| `probe.ps1` | Windows guest | Emit a normalized `otto-stack-manifest.json` (toolchain, installed targets, installers, tauri info, cargo tree, lockfile crates) into the shared folder. |
| `sync-manifest.sh` | Mac host | Read the manifest the VM dropped into the shared folder and ingest it (no SSH). |
| `ingest.js` | Mac host | Merge a manifest into `../catalog.json` (fill versions, add toolchain, provenance) and regenerate views. |

The manifest contract is [../manifest.schema.json](../manifest.schema.json).

## Typical flow

```bash
# 1. confirm host read access (host, Full-Disk-Access context)
bash lock-check.sh --path ~/Documents/XpSummer2026/dashboard-app

# 2. (in the VM, when the stack changes) drop a manifest into the shared app folder:
#    powershell -ExecutionPolicy Bypass -File probe.ps1 `
#      -AppPath '<guest path>' -BuildDir C:\builds\dashboard-app -OutFile otto-stack-manifest.json

# 3. ingest the dropped manifest and update the catalog (host)
bash sync-manifest.sh --app-path ~/Documents/XpSummer2026/dashboard-app
```

`otto-stack-manifest.json` dropped in the shared folder is a transient artifact;
the durable record is the updated entry in `../catalog.json` plus its generated
page under `../stacks/`.
