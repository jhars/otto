# Source from a pattern script. Resolves PROJECT_ROOT and role paths
# from the nearest otto.config.json (PROJECT_ROOT or the working directory).
_gmf_caller="${BASH_SOURCE[1]:-${BASH_SOURCE[0]}}"
SCRIPT_DIR="$(cd "$(dirname "$_gmf_caller")" && pwd)"
GMF_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
eval "$(node "$SCRIPT_DIR/resolve-roles.mjs" --shell)"
