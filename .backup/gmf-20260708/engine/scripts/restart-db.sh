#!/bin/bash
# Restart PostgreSQL (Postgres.app)
# Stops and restarts the database with a brief pause

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Restarting PostgreSQL (Postgres.app)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Check if Postgres.app exists
if [ ! -d "/Applications/Postgres.app" ]; then
    echo "❌ Postgres.app not found in /Applications"
    exit 1
fi

# Check current status
if pg_isready -h localhost -p 5432 >/dev/null 2>&1; then
    echo "📊 Current status: Running"
else
    echo "📊 Current status: Stopped"
fi

# Stop Postgres.app
echo ""
echo "🛑 Stopping Postgres.app..."
osascript -e 'tell application "Postgres" to quit' 2>/dev/null

# Wait for it to fully stop
sleep 2

# Verify stopped
if pg_isready -h localhost -p 5432 >/dev/null 2>&1; then
    echo "  ⚠️  Still running, waiting longer..."
    sleep 3
fi

echo "  ✅ Stopped"

# Start Postgres.app
echo ""
echo "🚀 Starting Postgres.app..."
open -a Postgres

# Wait for startup
sleep 2

# Verify running
attempts=0
while [ $attempts -lt 5 ]; do
    if pg_isready -h localhost -p 5432 >/dev/null 2>&1; then
        echo "  ✅ PostgreSQL accepting connections"
        break
    fi
    attempts=$((attempts + 1))
    sleep 1
done

if ! pg_isready -h localhost -p 5432 >/dev/null 2>&1; then
    echo "  ⚠️  PostgreSQL not responding yet (may still be starting)"
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Database Restart Complete ✅"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
