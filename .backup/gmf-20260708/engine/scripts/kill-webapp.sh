#!/bin/bash
#
# Kill all processes for the webApp application (<webapp-name>)
# Targets: port 2999, Expo/Metro processes for <webapp-name>
#

WEBAPP_PORT=2999

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Killing WebApp Processes (<webapp-name>)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

killed=0

# Kill port 2999 (<webapp-name> web server)
pids=$(lsof -ti:$WEBAPP_PORT 2>/dev/null)
if [ -n "$pids" ]; then
    echo "$pids" | xargs kill -9 2>/dev/null
    echo "✅ Killed port $WEBAPP_PORT (<webapp-name> web)"
    killed=$((killed + 1))
fi

# Kill Expo processes (expo start --web --port 2999)
if pgrep -f 'expo start' >/dev/null 2>&1; then
    pkill -9 -f 'expo start' 2>/dev/null
    echo "✅ Killed Expo processes"
    killed=$((killed + 1))
fi

# Kill Metro processes (bundler for Expo/React Native)
if pgrep -f 'react-native.*metro' >/dev/null 2>&1; then
    pkill -9 -f 'react-native.*metro' 2>/dev/null
    echo "✅ Killed Metro processes"
    killed=$((killed + 1))
fi

# Also kill Metro on common ports if used by webapp
for port in 8081 8080; do
    pids=$(lsof -ti:$port 2>/dev/null)
    if [ -n "$pids" ]; then
        echo "$pids" | xargs kill -9 2>/dev/null
        echo "✅ Killed port $port (Metro bundler)"
        killed=$((killed + 1))
    fi
done

echo ""
if [ $killed -eq 0 ]; then
    echo "ℹ️  No webApp processes were running"
else
    echo "🧹 Killed $killed process group(s)"
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  WebApp Processes Killed ✅"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
