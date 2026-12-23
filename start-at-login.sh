#!/bin/bash
# Mac only. Makes Markup start by itself when you log in, so no chat has to start it or keep it running.
#   ./start-at-login.sh [port]      (port: 4780 unless given)
#   ./start-at-login.sh off         (stop it and remove the login item)
cd "$(dirname "$0")" || exit 1
dir=$(pwd -P); label=com.rolxx.markup; plist="$HOME/Library/LaunchAgents/$label.plist"; me="gui/$(id -u)"
launchctl bootout "$me/$label" 2>/dev/null
if [ "$1" = "off" ]; then mv "$plist" "$HOME/.Trash/$label.$(date +%s).plist" 2>/dev/null; echo "Markup no longer starts at login."; exit 0; fi
port=$(printf '%s' "${1:-4780}" | tr -cd '0-9'); port=${port:-4780}
node=$(command -v node) || { echo "node is not installed."; exit 1; }
if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then echo "Port $port is already in use. Stop what runs there first, or give another port."; exit 1; fi
mkdir -p "$HOME/Library/LaunchAgents" "$HOME/Library/Logs"
cat > "$plist" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$label</string>
  <key>ProgramArguments</key><array><string>$node</string><string>$dir/server.js</string></array>
  <key>WorkingDirectory</key><string>$dir</string>
  <key>EnvironmentVariables</key><dict><key>PORT</key><string>$port</string></dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><dict><key>SuccessfulExit</key><false/></dict>
  <key>ThrottleInterval</key><integer>30</integer>
  <key>StandardOutPath</key><string>$HOME/Library/Logs/markup.log</string>
  <key>StandardErrorPath</key><string>$HOME/Library/Logs/markup.log</string>
</dict></plist>
PL
launchctl bootstrap "$me" "$plist" || exit 1
sleep 2
if curl -s -m 5 "http://localhost:$port/status" >/dev/null; then echo "Markup is running at http://localhost:$port and will start at every login."; else echo "Set up, but nothing answers on $port yet: see ~/Library/Logs/markup.log"; exit 1; fi
