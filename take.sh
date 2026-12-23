#!/bin/bash
# Prints the Markup notes saved for ONE chat, then stops at once. Nothing keeps running.
#   ./take.sh <chat id> ["chat name"]
# Run it from the Claude chat when a round is handed over (it records the chat's name, so the review
# page can show it) and again when the reviewer says the notes are sent or pastes them. It takes only
# sends made for that id (the &chat=<id> of the round's link), so two chats never get each other's notes.
cd "$(dirname "$0")" || exit 1
id=$(printf '%s' "$1" | tr -cd 'A-Za-z0-9_-' | cut -c1-40)
[ -z "$id" ] && { echo "Usage: ./take.sh <chat id> [\"chat name\"]"; exit 2; }
box="reviews/.outbox/$id"
mkdir -p "$box/done"
[ -n "$2" ] && printf '%s\n' "$2" > "$box/name"
name=$(cat "$box/name" 2>/dev/null); name=${name:-$id}
n=0
for f in "$box"/*.txt; do
  [ -e "$f" ] || continue
  [ "$n" -eq 0 ] && echo "MARKUP NOTES FOR THIS CHAT ($name)"
  n=$((n + 1)); dir=$(cat "$f")
  echo; echo "Folder: $dir"; echo "The reviewer's notes, as written:"; echo
  cat "$dir/notes.md"
  mv "$f" "$box/done/"
done
[ "$n" -eq 0 ] && echo "MARKUP: no new notes are saved for this chat ($name)."
exit 0
