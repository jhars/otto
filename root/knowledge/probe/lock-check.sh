#!/usr/bin/env bash
# lock-check.sh — diagnose a host read failure on a client app folder that lives
# on the Mac but is developed inside a Windows VM. It distinguishes the common
# cause (a macOS Full-Disk-Access / TCC gate on the VM-held folder) from an actual
# ACL 'deny' or lock. Usually there is nothing to "release" — the fix is granting
# the reader Full Disk Access. Background: root/docs/OTTO_EXTERNAL_BUILD_ENVIRONMENTS.md
#
# Symptom: a NON-FDA host process gets EPERM on read()/opendir() for a plain local
# folder (stat succeeds, POSIX perms look normal, no ACL, not a mount/symlink)
# while the VM that "owns" the folder runs — yet an FDA process reads it fine, and
# sibling folders read fine from either. That signature = an FDA gate, not a lock.
#
# IMPORTANT: run this from a Full-Disk-Access Terminal (Terminal.app / iTerm
# granted FDA in System Settings > Privacy & Security > Full Disk Access), NOT
# from an editor's sandboxed shell — otherwise even reading the ACL returns EPERM
# and the diagnosis is inconclusive.
#
# Usage:
#   lock-check.sh [--path <appDir>] [--vm <name|uuid>] [--suspend]
#
#   --path <dir>   Source app folder on the Mac.
#                  Default: ~/Documents/XpSummer2026/dashboard-app
#   --vm <name>    Parallels VM name or uuid that develops the folder.
#                  Default: "Windows 11"
#   --suspend      DISRUPTIVE, opt-in: suspend the VM, retry a read to prove the
#                  running VM is the lock, then resume it. Off by default so the
#                  script is safe to run while you work.
#
# Exit code: 0 = read succeeded (no lock), 1 = read blocked (lock present),
#            2 = usage/pre-flight error.
set -uo pipefail

PATH_ARG="${HOME}/Documents/XpSummer2026/dashboard-app"
VM="Windows 11"
SUSPEND=0

while [ $# -gt 0 ]; do
  case "$1" in
    --path) PATH_ARG="${2:?--path needs a value}"; shift 2 ;;
    --vm) VM="${2:?--vm needs a value}"; shift 2 ;;
    --suspend) SUSPEND=1; shift ;;
    -h|--help) sed -n '1,32p' "$0"; exit 0 ;;
    *) echo "lock-check: unknown arg: $1" >&2; exit 2 ;;
  esac
done

hr() { printf '%s\n' "----------------------------------------------------------------"; }
say() { printf '\n== %s ==\n' "$1"; }

# A representative file to attempt to read inside the folder.
probe_file() {
  for f in package.json src-tauri/tauri.conf.json README.md; do
    if [ -e "$PATH_ARG/$f" ]; then printf '%s' "$PATH_ARG/$f"; return 0; fi
  done
  printf '%s' "$PATH_ARG/package.json"
}

try_read() {
  # Returns 0 if the first byte can be read, 1 otherwise. Never aborts the script.
  local target; target="$(probe_file)"
  if head -c 1 "$target" >/dev/null 2>err.$$; then
    rm -f err.$$; return 0
  fi
  READ_ERR="$(cat err.$$ 2>/dev/null || true)"; rm -f err.$$
  return 1
}

say "Target"
echo "app folder : $PATH_ARG"
echo "parallels  : $VM"

say "POSIX metadata (stat should succeed even when reads are blocked)"
stat -f 'mode=%Sp owner=%Su:%Sg type=%HT' "$PATH_ARG" 2>&1 || echo "stat failed: $PATH_ARG"

say "ACL listing (a 'deny' entry here = an ACL lock; needs an FDA Terminal)"
/bin/ls -lde "$PATH_ARG" 2>&1 || true

say "Parallels VM state"
if command -v prlctl >/dev/null 2>&1; then
  prlctl list -a 2>&1 || true
  hr
  echo "shared-folder config for '$VM':"
  prlctl list -i "$VM" 2>/dev/null | grep -iE 'shar|host_path|guest|enabled' || \
    echo "(no shared-folder lines; VM may be off or name/uuid differs)"
else
  echo "prlctl not found (Parallels Desktop CLI). Skipping VM state."
fi

say "Read attempt (VM running)"
if try_read; then
  echo "READ OK — the host can read the folder right now; no active lock."
  RUNNING_BLOCKED=0
else
  echo "READ BLOCKED — ${READ_ERR:-operation not permitted}"
  RUNNING_BLOCKED=1
fi

if [ "$SUSPEND" = "1" ] && command -v prlctl >/dev/null 2>&1; then
  say "Suspend-to-read test (DISRUPTIVE — proving the running VM is the lock)"
  echo "suspending '$VM' ..."
  prlctl suspend "$VM" 2>&1 || echo "suspend failed (already suspended?)"
  sleep 2
  if try_read; then
    echo "READ OK AFTER SUSPEND — CONFIRMED: the running VM held the lock."
  else
    echo "STILL BLOCKED AFTER SUSPEND — ${READ_ERR:-op not permitted}"
    echo "The lock is NOT (only) the running VM. Check for a 'deny' ACL above,"
    echo "then see the release options in OTTO_EXTERNAL_BUILD_ENVIRONMENTS.md."
  fi
  echo "resuming '$VM' ..."
  prlctl resume "$VM" 2>&1 || echo "resume failed — start it manually if needed."
fi

say "Verdict"
if [ "${RUNNING_BLOCKED}" = "1" ]; then
  cat <<'EOF'
Host reads are BLOCKED for THIS process. If you ran this from a Full-Disk-Access
Terminal and there is NO 'deny' ACL above, this is almost certainly a macOS Full
Disk Access (TCC) gate on the VM-held folder, NOT a removable lock. Options:
  1. Grant the reader Full Disk Access (your Terminal, or Cursor for otto-in-IDE),
     then re-run — see root/docs/OTTO_EXTERNAL_BUILD_ENVIRONMENTS.md (Prong 1).
  2. Or suspend-to-read: read on the host only while the VM is off.
The VM-runtime-only facts (exact toolchain versions, installers) come separately
from a manifest the VM drops into this shared folder — no SSH (Prong 2).
Only if you DID see a 'deny' ACL above is this an actual ACL lock (remove: chmod -N).
EOF
  exit 1
else
  cat <<'EOF'
No lock/ACL — this (FDA) process can read the folder while the VM runs. If a
NON-FDA process (e.g. an editor sandbox) still gets EPERM, that is a Full Disk
Access gate on the VM-held folder: grant that process FDA. The VM-runtime-only
facts arrive via a manifest dropped into this shared folder (Prong 2, no SSH).
See root/docs/OTTO_EXTERNAL_BUILD_ENVIRONMENTS.md.
EOF
  exit 0
fi
