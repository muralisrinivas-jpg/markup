#!/bin/bash
# Opens files from inbox/ in Markup without starting a second Markup page.
#   ./open.sh <chat id> "<files>"
# <files> is what a link's ?open= takes: cut_r07.mp4   or   board_01.jpg,board_02.jpg   or several tabs with a
# semicolon between them: looks.jpg;contacts.jpg;part2_r07.mp4
# If a Markup page is already open, it adds the files as new tabs (each keeps this chat's id) and this prints
# "added"; nothing else is opened. If no page is open, it prints the link to open, and stops. Nothing keeps running.
cd "$(dirname "$0")" || exit 1
id=$(printf '%s' "$1" | tr -cd 'A-Za-z0-9_-' | cut -c1-40)
files=$2
[ -z "$id" ] || [ -z "$files" ] && { echo "Usage: ./open.sh <chat id> \"<files>\""; exit 2; }
port=""
for p in ${PORT:-4781 4780}; do curl -s -m 2 "localhost:$p/status" >/dev/null 2>&1 && { port=$p; break; }; done
[ -z "$port" ] && { echo "MARKUP: the saver is not running. Start it (see README.md), then run this again."; exit 4; }
link="http://localhost:$port/?open=$files&chat=$id"
answer=$(curl -s -m 8 -G "localhost:$port/open" --data-urlencode "files=$files" --data-urlencode "chat=$id")
case "$answer" in
  *'"taken":true'*)  echo "MARKUP: added as new tabs in the Markup page that is already open. Do not open another page."; echo "Link for the message: $link"; exit 0;;
  *'"taken":false'*) echo "MARKUP: no Markup page is open. Open this link:"; echo "$link"; exit 3;;
  *)                 echo "MARKUP: this saver is an older one that cannot add tabs to an open page. Open this link:"; echo "$link"; exit 3;;
esac
