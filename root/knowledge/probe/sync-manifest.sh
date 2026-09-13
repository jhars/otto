#!/usr/bin/env bash
# sync-manifest.sh - host-side driver for the SHARED-FOLDER stack manifest.
#
# This is the default "external build environment" channel (no SSH, no network).
# The build environment (e.g. a Parallels Windows VM) DROPS a stack-manifest.json
# into the app's shared folder — the same folder the Mac host reads with Full
# Disk Access. You produce it by running probe.ps1 inside the VM once (or from a
# build script). This driver then reads that dropped manifest on the host and
# folds it into the knowledge catalog via ingest.js.
#
# This is the "shared" prong of root/docs/OTTO_EXTERNAL_BUILD_ENVIRONMENTS.md.
# Nearly everything (source, lockfiles, tauri.conf.json, and even the Rust
# toolchain via src-tauri/target/.rustc_info.json) is already host-readable with
# FDA; the manifest only carries the residual VM-runtime facts (exact
# rustup/node/npm/cmake/WebView2 versions and the produced installers).
#
# Usage:
#   sync-manifest.sh --app-path '<host path to shared app folder>' \
#                    [--manifest <name>] [--no-ingest]
#
#   --app-path <path>  Host path to the app's shared folder
#                      (e.g. ~/Documents/XpSummer2026/dashboard-app).
#   --manifest <name>  Manifest filename the VM dropped, relative to --app-path
#                      (default: otto-stack-manifest.json).
#   --no-ingest        Locate/validate the manifest but do not update the catalog.
#
# In the VM (once, to produce the manifest in the shared folder):
#   powershell -ExecutionPolicy Bypass -File probe.ps1 `
#       -AppPath '<guest path to the same folder>' -OutFile otto-stack-manifest.json
set -uo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
APP_PATH=""
MANIFEST_NAME="otto-stack-manifest.json"
INGEST=1

while [ $# -gt 0 ]; do
  case "$1" in
    --app-path) APP_PATH="${2:?}"; shift 2 ;;
    --manifest) MANIFEST_NAME="${2:?}"; shift 2 ;;
    --no-ingest) INGEST=0; shift ;;
    -h|--help) sed -n '1,30p' "$0"; exit 0 ;;
    *) echo "sync-manifest: unknown arg: $1" >&2; exit 2 ;;
  esac
done

if [ -z "$APP_PATH" ]; then
  echo "sync-manifest: --app-path is required (see --help)." >&2
  exit 2
fi

# Expand a leading ~ (bash does not do this for quoted args).
case "$APP_PATH" in "~"/*) APP_PATH="$HOME/${APP_PATH#~/}" ;; esac

MANIFEST="$APP_PATH/$MANIFEST_NAME"

if [ ! -r "$APP_PATH" ]; then
  echo "sync-manifest: cannot read app folder: $APP_PATH" >&2
  echo "  If this is an FDA-gated VM folder, run from a Full-Disk-Access context." >&2
  echo "  See root/docs/OTTO_EXTERNAL_BUILD_ENVIRONMENTS.md (Prong 1)." >&2
  exit 1
fi

if [ ! -f "$MANIFEST" ]; then
  echo "sync-manifest: no manifest at $MANIFEST" >&2
  echo "  Produce it in the VM first: probe.ps1 -OutFile $MANIFEST_NAME (in the shared app folder)." >&2
  exit 1
fi

# Sniff for a JSON object start within the first few bytes (tolerating a UTF-8
# BOM that Windows PowerShell prepends). ingest.js does the authoritative parse.
if ! head -c 4 "$MANIFEST" | grep -qa '{'; then
  echo "sync-manifest: manifest does not look like JSON — see $MANIFEST" >&2
  exit 1
fi
echo "[sync] found manifest: $MANIFEST" >&2

if [ "$INGEST" = "1" ]; then
  echo "[sync] ingesting into knowledge catalog" >&2
  node "$HERE/ingest.js" "$MANIFEST"
else
  echo "[sync] --no-ingest set; leaving catalog untouched" >&2
fi
