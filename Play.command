#!/bin/zsh
# Double-click to play. Close this window to stop.
cd "${0:a:h}"
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
PORT=4321 URL="http://localhost:4321/"
if ! curl -s "$URL" | grep -q "Flap Around the World"; then
  if command -v node >/dev/null; then PORT=$PORT node server.mjs &
  elif xcode-select -p >/dev/null 2>&1; then python3 -m http.server $PORT --bind 127.0.0.1 >/dev/null 2>&1 &
  else ruby -run -e httpd . -p $PORT -b 127.0.0.1 >/dev/null 2>&1 &
  fi
  SERVER=$!
  trap 'kill $SERVER 2>/dev/null; exit' EXIT INT TERM HUP
  for i in {1..20}; do curl -s "$URL" >/dev/null && break; sleep 0.3; done
fi
if ! curl -s "$URL" >/dev/null; then echo "The game could not start. Install Node from nodejs.org, then try again."; read -k1; exit 1; fi
open -a "Google Chrome" "$URL" 2>/dev/null || open "$URL"
echo "The game is open in your browser. Keep this window open while you play. Press F for full screen."
wait
