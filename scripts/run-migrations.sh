#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-$HOME/eprocurement}"
cd "$APP_DIR/procurement-backend"

echo "Running vendor & schema migrations..."
node migrations/run-vendor-migration.js
node migrations/run-002-migration.js
node migrations/run-003-migration.js
node migrations/run-004-migration.js
node migrations/run-005-migration.js
echo "All migrations completed."
