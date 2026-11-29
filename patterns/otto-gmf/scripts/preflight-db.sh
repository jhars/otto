#!/bin/bash
# Database reachability check for the otto-gmf adapter (scope: db).
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck disable=SC1091
source "$SCRIPT_DIR/gmf-env.sh"

echo "Database check for $PROJECT_ROOT"
if pg_isready -h localhost -p 5432 >/dev/null 2>&1; then
  echo "Postgres is accepting connections on localhost:5432"
  exit 0
fi
echo "Postgres is not accepting connections on localhost:5432"
exit 1
