<#
  probe.ps1 - in-VM stack probe for a Tauri (or any Rust/Node) app.

  Runs INSIDE the Windows 11 Parallels guest, in the app directory, and emits a
  normalized stack-manifest.json. In the default SHARED-FOLDER model you run this
  manually in the VM and write the manifest into the app's SHARED folder (the one
  the Mac host reads with Full Disk Access); the host then folds it in with
  sync-manifest.sh -> ingest.js. No SSH, no network.

  Most of the stack is already host-readable (source, lockfiles, tauri.conf.json,
  and even the Rust toolchain via src-tauri/target/.rustc_info.json). This probe
  exists to capture the residual VM-runtime facts the host cannot see: exact
  rustup/node/npm/cmake/WebView2 versions and the produced installers (which the
  build script writes to a local disk off the share — pass -BuildDir to find them).
  It is defensive: every probe is wrapped so partial data still produces a valid
  manifest.

  Contract: the emitted JSON validates against
    root/knowledge/manifest.schema.json
  and is consumed on the host by root/knowledge/probe/ingest.js.

  Usage (inside the guest; write into the SHARED app folder so the host ingests it):
    powershell -ExecutionPolicy Bypass -File probe.ps1 `
        -AppPath '<guest path to the shared app folder>' `
        -BuildDir 'C:\builds\dashboard-app' -OutFile otto-stack-manifest.json
#>
[CmdletBinding()]
param(
  [string]$AppPath = (Get-Location).Path,
  [string]$StackId = 'tauri',
  [string]$Role = 'client',
  [string]$Platform = 'desktop',
  [string]$BuildDir = 'C:\builds\dashboard-app',
  [string]$OutFile = ''
)

$ErrorActionPreference = 'Continue'

function Try-Run([string]$exe, [string[]]$argv) {
  # Returns trimmed stdout, or $null if the command is missing/fails.
  try {
    $out = & $exe @argv 2>$null
    if ($LASTEXITCODE -ne 0) { return $null }
    return ($out | Out-String).Trim()
  } catch { return $null }
}

function Read-JsonFile([string]$p) {
  if (Test-Path -LiteralPath $p) {
    try { return (Get-Content -LiteralPath $p -Raw | ConvertFrom-Json) } catch { return $null }
  }
  return $null
}

if (-not (Test-Path -LiteralPath $AppPath)) {
  Write-Error "AppPath not found: $AppPath"; exit 2
}
Set-Location -LiteralPath $AppPath

$srcTauri = Join-Path $AppPath 'src-tauri'

# ---- toolchain (VM-only) -------------------------------------------------
$toolchain = @()
function Add-Tool($name, $version, $desc) {
  if ($version) { $script:toolchain += [ordered]@{ name = $name; version = $version; description = $desc } }
}
Add-Tool 'rustc'  (Try-Run 'rustc' @('-V'))  'Rust compiler used to build the native src-tauri shell.'
Add-Tool 'cargo'  (Try-Run 'cargo' @('-V'))  'Rust package manager / build driver.'
Add-Tool 'rustup' (Try-Run 'rustup' @('--version')) 'Rust toolchain manager (targets, channels).'
Add-Tool 'node'   (Try-Run 'node' @('-v'))   'Node.js runtime for the frontend build.'
Add-Tool 'npm'    (Try-Run 'npm' @('-v'))    'Node package manager.'
$rustTargets = Try-Run 'rustup' @('target','list','--installed')
$targets = @()
if ($rustTargets) { $targets = @($rustTargets -split "\r?\n" | Where-Object { $_ }) }

# WebView2 runtime + MSVC presence (best-effort registry/vswhere probes).
$webview2 = $null
try {
  $wv = Get-ItemProperty 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}' -ErrorAction Stop
  $webview2 = $wv.pv
} catch { }
if ($webview2) { Add-Tool 'WebView2 Runtime' $webview2 'Microsoft Edge WebView2 runtime hosting the Tauri webview.' }
Add-Tool 'cmake' (Try-Run 'cmake' @('--version')) 'C/C++ build tool required by native crates in the build.'

# ---- tauri info (single best diagnostic) --------------------------------
$tauriInfo = Try-Run 'npx' @('--no-install','tauri','info')
if (-not $tauriInfo) { $tauriInfo = Try-Run 'npm' @('run','tauri','info') }

# ---- cargo tree (full Rust dep graph) -----------------------------------
$cargoTree = $null
if (Test-Path -LiteralPath $srcTauri) {
  Push-Location $srcTauri
  $cargoTree = Try-Run 'cargo' @('tree','--edges','normal')
  Pop-Location
}

# ---- packages: frontend package.json + Cargo.lock crates ----------------
$packages = @()
$pkg = Read-JsonFile (Join-Path $AppPath 'package.json')
$appName = $null; $appVersion = $null
if ($pkg) {
  $appName = $pkg.name; $appVersion = $pkg.version
  foreach ($grp in @('dependencies','devDependencies')) {
    if ($pkg.$grp) {
      foreach ($p in $pkg.$grp.PSObject.Properties) {
        $packages += [ordered]@{ name = $p.Name; version = [string]$p.Value; source = "package.json:$grp" }
      }
    }
  }
}
# Pull exact crate versions for @tauri-apps/* and the tauri crate from Cargo.lock.
$cargoLock = Join-Path $srcTauri 'Cargo.lock'
if (Test-Path -LiteralPath $cargoLock) {
  $lock = Get-Content -LiteralPath $cargoLock -Raw
  foreach ($crate in @('tauri','tauri-build','tauri-plugin-shell','tauri-plugin-fs','wry','tao')) {
    $m = [regex]::Match($lock, "(?ms)^\[\[package\]\]\s*\r?\nname = ""$([regex]::Escape($crate))""\s*\r?\nversion = ""([^""]+)""")
    if ($m.Success) { $packages += [ordered]@{ name = $crate; version = $m.Groups[1].Value; source = 'Cargo.lock' } }
  }
}

# ---- config files captured ----------------------------------------------
$confFiles = [ordered]@{}
foreach ($rel in @('src-tauri/tauri.conf.json','src-tauri/Cargo.toml','tsconfig.json','vite.config.ts','vite.config.js')) {
  $confFiles[$rel] = [bool](Test-Path -LiteralPath (Join-Path $AppPath $rel))
}
$capabilities = @()
$capDir = Join-Path $srcTauri 'capabilities'
if (Test-Path -LiteralPath $capDir) {
  $capabilities = @(Get-ChildItem -LiteralPath $capDir -Filter *.json -ErrorAction SilentlyContinue | ForEach-Object { $_.Name })
}
$tauriConf = Read-JsonFile (Join-Path $srcTauri 'tauri.conf.json')
$identifier = $null; $bundleTargets = @()
if ($tauriConf) {
  if ($tauriConf.identifier) { $identifier = $tauriConf.identifier }
  if ($tauriConf.bundle -and $tauriConf.bundle.targets) { $bundleTargets = $tauriConf.bundle.targets }
  if (-not $appVersion -and $tauriConf.version) { $appVersion = $tauriConf.version }
}

# ---- build artifacts ("the builds") -------------------------------------
# build-on-vm.ps1 mirrors the repo to a local disk and points CARGO_TARGET_DIR at
# <BuildDir>\src-tauri\target, so installers usually live THERE (off the shared
# folder), not under the in-repo src-tauri\target. Scan both, and match both the
# plain (target\release\bundle) and cross-target (target\<triple>\release\bundle)
# layouts.
$bundles = @()
$bundleRoots = @(
  (Join-Path $srcTauri 'target'),
  (Join-Path $BuildDir 'src-tauri\target')
) | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -Unique
foreach ($root in $bundleRoots) {
  $found = Get-ChildItem -LiteralPath $root -Recurse -File -Include *.msi,*-setup.exe,*.nsis -ErrorAction SilentlyContinue |
    Where-Object { $_.FullName -match '\\bundle\\' }
  foreach ($f in $found) {
    $bundles += [ordered]@{ path = $f.FullName; type = $f.Extension.TrimStart('.'); sizeBytes = $f.Length }
  }
}

# ---- assemble manifest ---------------------------------------------------
$manifest = [ordered]@{
  '$schema'   = 'https://otto.dev/knowledge/manifest.schema.json'
  generatedAt = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
  source      = [ordered]@{
    env      = 'vm'
    access   = 'shared'
    host     = $env:COMPUTERNAME
    os       = (Try-Run 'cmd' @('/c','ver'))
    appPath  = $AppPath
    buildDir = $BuildDir
  }
  stackId  = $StackId
  role     = $Role
  platform = $Platform
  app      = [ordered]@{ name = $appName; version = $appVersion; identifier = $identifier }
  toolchain = $toolchain
  targets   = $targets
  packages  = $packages
  bundleTargets = $bundleTargets
  bundles   = $bundles
  configFiles = $confFiles
  capabilities = $capabilities
  raw = [ordered]@{
    tauriInfo = $tauriInfo
    cargoTree = $cargoTree
  }
}

$json = $manifest | ConvertTo-Json -Depth 12
if ($OutFile) {
  # Write UTF-8 WITHOUT a BOM. Windows PowerShell 5.x `Out-File -Encoding utf8`
  # prepends a BOM (EF BB BF) that breaks strict JSON parsers on the host, so use
  # .NET directly. Resolve to an absolute path first (we Set-Location'd to AppPath).
  $outPath = $OutFile
  if (-not [System.IO.Path]::IsPathRooted($outPath)) { $outPath = Join-Path (Get-Location).Path $outPath }
  [System.IO.File]::WriteAllText($outPath, $json, (New-Object System.Text.UTF8Encoding($false)))
}
Write-Output $json
