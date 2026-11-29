#!/bin/bash
# otto-install.sh — install resolved otto commands + MCP wiring into a target repo.
#
# Resolves the active pattern's command set and writes:
#   <repo>/.cursor/commands/otto-*.md
#   <repo>/.cline/workflows/<name>.md
#   <repo>/.cline/skills/<name>/SKILL.md
#   <repo>/.continue/prompts/<name>.md
#   <repo>/.cursor/mcp.json  (adds the "otto-engine" MCP server, unless present)
#
# After the universal set, resolve-commands.js overlays project-local commands
# from <repo>/.otto/commands/ (authored via /otto-local-tool), then generates
# one /<folder-name> application pointer command per app in server/, client/,
# and webApps/. Those files are never copied to the otto root.
#
# When <repo> has no otto.config.json we first run stack auto-detection
# (root/engine/src/config/detectStack.js --write) to scaffold the config.
# Pass --no-detect to skip.
#
# Usage:
#   tools/otto-install.sh <repoRoot> [patternId]
#   tools/otto-install.sh <repoRoot> --dry-run [patternId]
#   tools/otto-install.sh <repoRoot> --no-detect [patternId]

set -e
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OTTO_HOME="$(cd "$SCRIPT_DIR/.." && pwd)"

REPO=""
PATTERN=""
DRY_RUN=false
NO_DETECT=false
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=true ;;
    --no-detect) NO_DETECT=true ;;
    *) if [ -z "$REPO" ]; then REPO="$arg"; else PATTERN="$arg"; fi ;;
  esac
done

if [ -z "$REPO" ]; then
  echo "usage: otto-install.sh <repoRoot> [--dry-run] [--no-detect] [patternId]"; exit 1
fi
REPO="$(cd "$REPO" && pwd)"
CONFIG="$REPO/otto.config.json"

# Auto-detect + scaffold otto.config.json when missing (unless explicitly disabled
# or the caller passed an explicit patternId). Detection prints its JSON report
# to stdout via detectStack.js CLI and writes the merged config file.
if [ ! -f "$CONFIG" ] && [ "$NO_DETECT" = false ] && [ -z "$PATTERN" ]; then
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo "  otto auto-detect (no otto.config.json found)"
  echo "  repo:   $REPO"
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  if [ "$DRY_RUN" = true ]; then
    node "$OTTO_HOME/root/engine/src/config/detectStack.js" "$REPO"
    echo "(dry-run) would write $CONFIG from the detection report above"
  else
    node "$OTTO_HOME/root/engine/src/config/detectStack.js" "$REPO" --write \
      | node -e "let s='';process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>{try{const j=JSON.parse(s);const d=j.detection||j;console.log('  detected activePattern: '+(d.activePattern||'none'));for(const [r,info] of Object.entries(d.roles||{}))console.log('  '+r+' -> '+(info.pattern||'-')+' techs='+JSON.stringify(info.techs||[])+' conf='+(info.confidence||0).toFixed(2));}catch(e){console.log('(detection output unparsable: '+e.message+')')}})"
  fi
fi

if [ -z "$PATTERN" ] && [ -f "$CONFIG" ]; then
  # --input-type=commonjs so `require` works even when a parent package.json
  # (e.g. otto's root) sets "type": "module".
  PATTERN="$(node --input-type=commonjs -e "const c=require('$CONFIG');process.stdout.write(c.activePattern||c.activeBranch||'')" 2>/dev/null || true)"
fi

# No curated pattern chosen? If detection found tech in any role slot, install the
# synthesized (virtual) adapter's command set instead of failing. This is what lets
# otto work on arbitrary custom stacks with no hand-authored preset.
SYNTH=false
if [ -z "$PATTERN" ] && [ -f "$CONFIG" ]; then
  HAS_DETECTED="$(node --input-type=commonjs -e "const c=require('$CONFIG');const r=(c.detected&&c.detected.roles)||{};process.stdout.write(Object.values(r).some(x=>x&&(x.tech||(x.techs&&x.techs.length)))?'yes':'')" 2>/dev/null || true)"
  if [ -n "$HAS_DETECTED" ]; then
    PATTERN="synthesized"
    SYNTH=true
  fi
fi

if [ -z "$PATTERN" ]; then
  echo "❌ No pattern specified, no activePattern in $CONFIG, and detection found no tech to synthesize from."; exit 1
fi

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  otto install"
echo "  repo:   $REPO"
echo "  pattern: $PATTERN$([ "$SYNTH" = true ] && echo '  (virtual adapter — composed from detected tech + knowledge practices)')"
echo "  mode:   $([ "$DRY_RUN" = true ] && echo 'dry-run' || echo 'live')"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

CMD_OUT="$REPO/.cursor/commands"
if [ "$DRY_RUN" = true ]; then
  node "$OTTO_HOME/tools/resolve-commands.js" --pattern "$PATTERN" --config "$CONFIG" --print
  echo "(dry-run) would write commands to: $CMD_OUT"
  echo "(dry-run) would write Cline workflows to: $REPO/.clinerules/workflows"
  echo "(dry-run) would write Cline workflows to: $REPO/.cline/workflows"
  echo "(dry-run) would write Cline terminal rule to: $REPO/.clinerules/terminal-safety.md"
  echo "(dry-run) would write Cline skills to: $REPO/.cline/skills"
  echo "(dry-run) would write Continue prompts to: $REPO/.continue/prompts"
  echo "(dry-run) would ensure MCP server 'otto-engine' in: $REPO/.cursor/mcp.json"
  echo "(dry-run) would install the agent action guards (git push, AWS update, Terraform apply/destroy) into .cursor/rules and .cursor/hooks.json"
  echo "(dry-run) would copy root/design/figma-plugin into $REPO/UIDesign/figma-plugin if missing"
  exit 0
fi

node "$OTTO_HOME/tools/resolve-commands.js" --pattern "$PATTERN" --config "$CONFIG" --out "$CMD_OUT"

# Ensure .cursor/mcp.json references the otto engine (via a .cjs helper so it
# works regardless of otto's root package.json "type": "module").
MCP="$REPO/.cursor/mcp.json"
mkdir -p "$REPO/.cursor"
ENGINE_INDEX="$OTTO_HOME/root/engine/src/index.js"
node "$OTTO_HOME/tools/otto-ensure-mcp.cjs" "$MCP" "$ENGINE_INDEX"

echo "  ✓ installed otto commands to $CMD_OUT"
echo "  ✓ installed Cline workflows to $REPO/.clinerules/workflows"
echo "  ✓ installed Cline workflows to $REPO/.cline/workflows"
echo "  ✓ installed Cline terminal rule to $REPO/.clinerules/terminal-safety.md"
echo "  ✓ installed Cline skills to $REPO/.cline/skills"
echo "  ✓ installed Continue prompts to $REPO/.continue/prompts"

# Copy the stack-neutral Figma plugin into UIDesign/ the first time.
# A project that already has a manifest is left alone.
PLUGIN_DST="$REPO/UIDesign/figma-plugin"
if [ ! -f "$PLUGIN_DST/manifest.json" ]; then
  mkdir -p "$PLUGIN_DST"
  cp -R "$OTTO_HOME/root/design/figma-plugin/." "$PLUGIN_DST/"
  echo "  ✓ installed Figma plugin to $PLUGIN_DST"
else
  echo "  · Figma plugin already present at $PLUGIN_DST"
fi

echo "✅ done. Restart Cursor to load the otto-engine MCP server."
