#!/bin/bash
# Kill all client processes (Metro, Expo, Storybook, iOS Simulators)

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Killing Client Processes"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

killed=0

# Kill Metro bundler ports
for port in 8081 8080 8082 8083; do
    pids=$(lsof -ti:$port 2>/dev/null)
    if [ -n "$pids" ]; then
        echo "$pids" | xargs kill -9 2>/dev/null
        echo "✅ Killed port $port (Metro)"
        killed=$((killed + 1))
    fi
done

# Kill Storybook
pids=$(lsof -ti:7007 2>/dev/null)
if [ -n "$pids" ]; then
    echo "$pids" | xargs kill -9 2>/dev/null
    echo "✅ Killed port 7007 (Storybook)"
    killed=$((killed + 1))
fi

# Kill Expo processes
if pgrep -f 'expo start' >/dev/null 2>&1; then
    pkill -9 -f 'expo start' 2>/dev/null
    echo "✅ Killed Expo processes"
    killed=$((killed + 1))
fi

# Kill Metro processes
if pgrep -f 'react-native.*metro' >/dev/null 2>&1; then
    pkill -9 -f 'react-native.*metro' 2>/dev/null
    echo "✅ Killed Metro processes"
    killed=$((killed + 1))
fi

# Close iOS Simulators
booted=$(xcrun simctl list devices 2>/dev/null | grep -c "Booted" | tr -d ' \n' || echo "0")
if [ "$booted" -gt 0 ]; then
    xcrun simctl shutdown all 2>/dev/null
    echo "✅ Closed $booted iOS simulator(s)"
    killed=$((killed + 1))
fi

echo ""
if [ $killed -eq 0 ]; then
    echo "ℹ️  No client processes were running"
else
    echo "🧹 Killed $killed process group(s)"
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Client Processes Killed ✅"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
