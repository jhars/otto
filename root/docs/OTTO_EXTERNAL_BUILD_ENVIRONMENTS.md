# Otto External Build Environments

How otto gains full access to and understanding of an app whose **code lives on
the Mac host but whose build/runtime lives somewhere the host cannot fully read**
— most commonly an app developed inside a virtual machine (Parallels), a remote
box, or a container.

The reference case is a **Tauri desktop app**: its source sits under
`~/Documents/...`, but it is compiled and run inside a **Parallels Windows 11
guest (ARM64)**. Two things follow from that split:

1. While the VM runs, a **non-Full-Disk-Access** host process gets **EPERM**
   reading the app folder — not because of a lock or ACL (there is none), but
   because the folder is the one the running guest holds, which gates it behind
   macOS **Full Disk Access (TCC)**. A host process *with* FDA reads it fine.
2. A thin slice of the stack — the **exact VM-runtime toolchain versions**
   (rustup, node, npm, cmake, WebView2) and the **produced installers** — only
   exists **inside the guest** at build time.

The initially-surprising result: **granting the host Full Disk Access closes
almost the entire gap.** With FDA the host reads the full source, both lockfiles
(exact resolved versions of every npm + Rust dependency), `tauri.conf.json`, the
build script, and even the **Rust toolchain** — cargo caches `rustc -vV` into
`src-tauri/target/.rustc_info.json`, which lives in the shared folder. What
remains is captured **without SSH**: the VM drops a small manifest into the
shared folder and the host ingests it.

All of the infrastructure lives in-repo:

| Piece | Path |
| --- | --- |
| Host access diagnostics | [root/knowledge/probe/lock-check.sh](../knowledge/probe/lock-check.sh) |
| In-VM stack probe (manual) | [root/knowledge/probe/probe.ps1](../knowledge/probe/probe.ps1) |
| Host manifest sync + ingest | [root/knowledge/probe/sync-manifest.sh](../knowledge/probe/sync-manifest.sh) |
| Manifest -> catalog ingest | [root/knowledge/probe/ingest.js](../knowledge/probe/ingest.js) |
| Manifest contract (schema) | [root/knowledge/manifest.schema.json](../knowledge/manifest.schema.json) |
| Knowledge catalog | [root/knowledge/catalog.json](../knowledge/catalog.json) |

---

## 1. Diagnosis (grounded)

- `client/dashboard-app` -> `~/Documents/XpSummer2026/dashboard-app` is a plain
  local Mac folder (normal `755`/`644`, owner `newmac:staff`, **no ACL**, not a
  mount; the slot itself is a symlink to it). `stat` succeeds from anywhere.
- Reads of the **client** subtree return **EPERM from a non-FDA process** (an
  editor's sandboxed shell) but **READ OK from a Full-Disk-Access process** (a
  Terminal, or Cursor once granted FDA) — even while the VM runs. Sibling
  `server`/`webApps` folders read fine from either process.
- Why only the client: it is the folder the **running Windows 11 guest actively
  holds/serves** (Parallels `User home directory` sharing + `Shared Profile`),
  which gates that subtree behind macOS **Full Disk Access (TCC)**. The Mac-run
  siblings (Strapi, Next) are not VM-held, so they need no FDA.
- So this is an **FDA/TCC gate, not a removable lock or ACL**. `lock-check.sh`
  reports "no lock": there is nothing to unlock and suspending the VM is
  unnecessary — the lever is granting the *reader* Full Disk Access.
- Even the **Rust toolchain is largely host-readable**: cargo caches `rustc -vV`
  into `src-tauri/target/.rustc_info.json` (rustc/cargo version, host triple,
  LLVM). For the reference app that yields `rustc 1.96.0`,
  `stable-aarch64-pc-windows-msvc`, `LLVM 22.1.2` — with no VM access. Only the
  exact `rustup`/`node`/`npm`/`cmake`/`WebView2` versions and the produced
  installers are genuinely VM-runtime facts.

Confirm on your own machine from a **Full-Disk-Access context** (an FDA Terminal,
or Cursor with FDA — not an editor's sandboxed shell):

```bash
bash root/knowledge/probe/lock-check.sh --path ~/Documents/XpSummer2026/dashboard-app
```

`READ OK` while the VM runs means there is no lock — the earlier EPERM was an FDA
gap in the reading process. Compare a sibling folder to confirm the block is
client-only.

---

## 2. Topology and data flow

```mermaid
flowchart LR
  subgraph Mac [Mac host - Full Disk Access]
    Otto["otto engine (node)"]
    Catalog["root/knowledge/catalog.json"]
    Sync["probe/sync-manifest.sh -> ingest.js"]
    Src["shared folder: ~/Documents/.../dashboard-app"]
    Otto --> Catalog
    Otto -->|"read files (FDA)"| Src
    Src -->|"read dropped manifest"| Sync --> Catalog
  end
  subgraph VM [Windows 11 Parallels guest - ARM64]
    Toolchain["rustup / node / npm / cmake / WebView2"]
    Probe["probe.ps1 (run manually)"]
    Build["installers under C:/builds/.../bundle"]
  end
  Src -.->|"Parallels Share (Mac <-> VM)"| VM
  Probe -->|"drop manifest into shared folder"| Src
```

Two channels, both **read-only from the host** and **needing no network**:
**host file reads** (Prong 1, from an FDA-granted host process) cover nearly
everything, and a **shared-folder manifest** (Prong 2) carries the residual
VM-runtime facts.

---

## 3. Prong 1 — host file access (grant Full Disk Access)

Goal: let otto read every file in the project directory even while the VM runs.
Because the block is an **FDA gate, not a lock**, the fix is to run otto's reads
from a Full-Disk-Access context — *not* to reconfigure Parallels.

1. **Confirm** with `lock-check.sh` (Section 1): expect `READ OK` from an FDA
   context; there is no lock to release.
2. **Grant the reader Full Disk Access:**
   - Your own Terminal already qualifies (it read the folder in step 1). Running
     `otto detect` / staging the readable files from that Terminal works today.
   - For otto-in-the-IDE, grant **Cursor** FDA so the MCP engine it launches
     inherits access: *System Settings -> Privacy & Security -> Full Disk Access*
     -> enable **Cursor** -> quit and reopen Cursor.
3. **With FDA the host reads nearly the whole stack** — full source, both
   lockfiles, `tauri.conf.json`, `build-on-vm.ps1`, and the Rust toolchain via
   `src-tauri/target/.rustc_info.json`. Record `hostReadable: true` in the app's
   `build` block (Section 6).
   - Fallback if you would rather not grant FDA: read while the VM is **suspended**
     (suspend-to-read). The residual VM-runtime facts still come from Prong 2.

---

## 4. Prong 2 — the shared-folder manifest (no SSH)

Goal: capture the residual VM-runtime facts the host still can't see — exact
`rustup`/`node`/`npm`/`cmake`/`WebView2` versions and the produced installers —
without standing up any network service.

Model: **observe-only.** otto never triggers a build (`trigger: false`). You
build in the VM the way you already do (`build-on-vm.ps1`). To refresh otto's
knowledge you run the probe once in the VM; it **drops a manifest into the shared
folder**, and the host ingests it. Because the VM and host share the folder, no
SSH server, IP, or open port is involved.

### 4.1 Produce the manifest in the VM (manual, when the stack changes)

In the guest, pointed at the app's shared folder:

```powershell
powershell -ExecutionPolicy Bypass -File probe.ps1 `
  -AppPath  '<guest path to the shared app folder>' `
  -BuildDir 'C:\builds\dashboard-app' `
  -OutFile  otto-stack-manifest.json
```

This writes `otto-stack-manifest.json` **into the shared app folder** (so the Mac
host reads it with FDA). `probe.ps1` is defensive — a partial environment still
emits a valid manifest. It captures:

- `rustc -V`, `cargo -V`, `rustup` installed targets, `node -v`, `npm -v`, and
  the WebView2 runtime version (registry) — the VM-runtime toolchain.
- `tauri info` and `cargo tree` (full Rust dep graph) kept verbatim for provenance.
- Exact crate versions from `Cargo.lock` and frontend deps from `package.json`.
- `tauri.conf.json`, `capabilities/*.json`, and the **produced installers** under
  `-BuildDir` (the `.msi`/`-setup.exe` the build script writes to local disk, off
  the share).

### 4.2 Ingest on the host

From an FDA context on the Mac:

```bash
bash root/knowledge/probe/sync-manifest.sh \
  --app-path ~/Documents/XpSummer2026/dashboard-app
#   --manifest otto-stack-manifest.json   # default
#   --no-ingest                            # locate/validate only, don't touch the catalog
```

`sync-manifest.sh` reads the dropped manifest from the shared folder and folds it
into the catalog via `ingest.js` (Section 5).

### 4.3 Optional: SSH — only for a truly remote/headless env

The shared-folder model needs no network *because the VM and host share a folder*.
If you ever target a **remote box or headless container with no shared
filesystem**, set `access: "ssh"` in the `build` block and pull the manifest with
your own transport (copy `probe.ps1` in, run it, copy the manifest back, then
`node root/knowledge/probe/ingest.js <path>`). For a local Parallels VM this is
unnecessary.

---

## 5. The stack manifest -> catalog pipeline

The probe emits a **stack manifest** validated by
[manifest.schema.json](../knowledge/manifest.schema.json). It is the
machine-readable bridge between a build environment and the knowledge repository.
[ingest.js](../knowledge/probe/ingest.js) then:

1. Matches the manifest to a catalog entry by `stackId`.
2. **Fills `version: null`** on curated packages when the manifest supplies a version.
3. **Adds build-toolchain tools** not yet cataloged (rustup, node, cmake, WebView2, ...).
4. Records the framework version in `versionsSeen` and a **provenance note**
   (env, access, date, targets, how to refresh).
5. Regenerates the markdown views (`node root/knowledge/generate.js`).

It never fabricates versions and never removes curated packages or notes. This is
what turns the residual "pending a probe" `null`s in the Tauri catalog entry into
real, sourced data — and keeps it refreshable by re-dropping the manifest.

---

## 6. Declaring an external build environment in `otto.config.json`

A role/app declares its external build environment via a `build` block on the app
entry (see [otto.config.schema.json](../../otto.config.schema.json)):

```json
{
  "apps": {
    "client": [
      {
        "name": "dashboard-app",
        "dir": "client/dashboard-app",
        "build": {
          "env": "vm",
          "vm": "Windows 11",
          "access": "shared",
          "trigger": false,
          "hostReadable": true,
          "manifest": "otto-stack-manifest.json",
          "probe": "root/knowledge/probe/probe.ps1",
          "ingest": "root/knowledge/probe/sync-manifest.sh"
        }
      }
    ]
  }
}
```

- `env` — `vm` | `remote` | `container` | `local`.
- `vm` — the Parallels VM display name (for `prlctl`/reference).
- `access` — `shared` (default; read a manifest the env drops into the shared
  folder) | `ssh` (remote/headless) | `none` (host reads only).
- `trigger` — `false` = **observe-only**: otto never drives builds/runs here; you
  build manually in the VM and otto only reads the results.
- `hostReadable` — whether an FDA-granted host process can read the files. `false`
  until the reader has Full Disk Access; `true` once it does (there is no lock to
  release — see Section 3).
- `manifest` — filename the env drops into the app dir for the host to ingest.
- `probe` — the in-VM script that **generates** the manifest.
- `ingest` — the host-side driver that folds a dropped manifest into the catalog.

---

## 7. How detection treats an external-build role

Detection ([detectStack.js](../engine/src/config/detectStack.js) /
[detectors.js](../engine/src/config/detectors.js)) is **presence-first on
purpose**: Tauri is recognized by file markers (`src-tauri/tauri.conf.json`,
`src-tauri/Cargo.toml`) via `fs.existsSync`, which works even when a
`package.json` cannot be read. So an FDA-gated client still detects as `tauri`
with `platform: desktop`. Once the reader has FDA it also picks up `dep:` evidence
from the lockfiles. The residual **depth** (exact VM-runtime tool versions,
installers) is deferred to the shared-folder manifest rather than guessed. See
[OTTO_STACK_DETECTION.md](./OTTO_STACK_DETECTION.md).

---

## 8. What otto needs for a full tech-stack understanding

| Layer | Sources | Where |
| --- | --- | --- |
| Frontend | `package.json` + **lockfile**, `tsconfig.json`, `vite.config.*`, `index.html`, env files | host-readable (FDA) |
| Rust shell | `src-tauri/Cargo.toml` (crates + features), `Cargo.lock` (exact versions), edition, `build.rs`, `tauri-plugin-*` | host-readable (FDA) |
| Tauri config | `tauri.conf.json` — identifier, version, windows, `bundle.targets`, plugins, updater, security/CSP, before* hooks | host-readable (FDA) |
| Capabilities | `src-tauri/capabilities/*.json` (Tauri v2 permission ACL) | host-readable (FDA) |
| Rust toolchain | rustc/cargo version, host triple, LLVM — from `src-tauri/target/.rustc_info.json` | host-readable (FDA) |
| Build env (VM-runtime) | exact `rustup`/`node`/`npm`/`cmake`/`WebView2` versions, installed targets (e.g. `aarch64-pc-windows-msvc`) | shared-folder manifest |
| Build outputs | `.msi`/`-setup.exe` installers (written to `C:\builds\...`, off the share) | shared-folder manifest |
| Provenance | `package.json` scripts, `build-on-vm.ps1`, signing/updater keys/endpoints, git remote/pattern | host-readable (FDA) |

FDA host reads cover every "host-readable" row; the shared-folder manifest covers
the two VM-runtime rows.

---

## 9. Runbook

```bash
# 0. (host, FDA) confirm access (expect READ OK — no lock)
bash root/knowledge/probe/lock-check.sh --path ~/Documents/XpSummer2026/dashboard-app

# 1. host reads: run otto from an FDA context, or grant Cursor Full Disk Access — Section 3
#    (this alone yields source + both lockfiles + tauri.conf.json + the Rust toolchain)

# 2. (VM, when the stack changes) drop a manifest into the shared folder — Section 4.1
#    probe.ps1 -AppPath '<shared folder>' -BuildDir C:\builds\dashboard-app -OutFile otto-stack-manifest.json

# 3. (host) ingest the dropped manifest — Section 4.2
bash root/knowledge/probe/sync-manifest.sh --app-path ~/Documents/XpSummer2026/dashboard-app

# 4. verify the catalog has the refreshed facts
node root/knowledge/generate.js && sed -n '1,40p' root/knowledge/stacks/tauri.md
```

---

## 10. Reusing the pattern

Nothing here is Tauri- or Parallels-specific except `probe.ps1`'s Windows
specifics. Any role whose build lives elsewhere **but shares a folder with the
host** can reuse the shape: declare a `build` block (`access: shared`), drop a
manifest that validates against `manifest.schema.json` into the shared folder,
and let `ingest.js` fold it into the catalog. Only for a truly remote/headless
env with no shared filesystem do you need `access: ssh`. Add new probes under
`root/knowledge/probe/` and cross-link them here.
