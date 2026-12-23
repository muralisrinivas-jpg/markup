#!/bin/bash
# Waits for ONE chat's notes from Markup, prints them and stops.
#   ./listen.sh <chat id> ["chat name"] [minutes]
# Run it in the background from the Claude chat that handed a round over, with the same id as the
# round's link (&chat=<id>). It takes only sends made for that id, so two chats never get each
# other's notes. It ends when the notes arrive (Claude is woken with them) or after the minutes
# are up (default 240), so nothing listens all the time. Start it again only with the next round.
cd "$(dirname "$0")" || exit 1
id=$(printf '%s' "$1" | tr -cd 'A-Za-z0-9_-' | cut -c1-40)
[ -z "$id" ] && { echo "Usage: ./listen.sh <chat id> [\"chat name\"] [minutes]"; exit 2; }
name=${2:-$id}; mins=${3:-240}
box="reviews/.outbox/$id"; beat="reviews/.chats/$id"
mkdir -p "$box/done" reviews/.chats
trap 'rm -f "$beat"' EXIT
printf '%s\n' "$name" > "$box/name"
end=$(( $(date +%s) + mins * 60 ))
while [ "$(date +%s)" -lt "$end" ]; do
  printf '%s\n' "$name" > "$beat"
  f=$(ls "$box"/*.txt 2>/dev/null | head -1)
  if [ -n "$f" ]; then
    sleep 3                         # "Send all tabs" saves one round per file: take them together
    echo "MARKUP NOTES FOR THIS CHAT ($name)"
    for f in "$box"/*.txt; do
      [ -e "$f" ] || continue
      dir=$(cat "$f")
      echo
      echo "Folder: $dir"
      echo "The reviewer's notes, as written:"
      echo
      cat "$dir/notes.md"
      mv "$f" "$box/done/"
    done
    exit 0
  fi
  sleep 1
done
echo "MARKUP: no notes were sent for this chat ($name) in $mins minutes. Stopped waiting."
