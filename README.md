# Markup: video and storyboard review

Mark up a video cut, a set of storyboard stills or a sheet to pick from, and send the changes to Claude. It is the team's one review page (it replaced the MarkRoom on 22 Dec 2026).

Open a video (or drop in several stills), pause on a frame, mark it, type what should change. Each note becomes a numbered marker on the timeline. **Send to Claude** saves every note with a picture of its marked frame.

## Run it

Needs [Node.js](https://nodejs.org) (any recent version). Nothing to install.

```bash
node server.js
```

Then open http://localhost:4780 and drop a video in, or a set of storyboard stills (they open together on one page, in name order, each under its number and name). The files stay on your computer; nothing is uploaded.

To use another port: `PORT=5000 node server.js`.

**Start by itself at login (Mac):** `./start-at-login.sh 4781` once. Markup then runs in the background from every
login, restarts if it crashes, and no Claude chat has to start it or keep a command running. `./start-at-login.sh off`
removes it. Its log is `~/Library/Logs/markup.log`.

## Using it

| Do this | How |
|---|---|
| Mark a frame | Pick a tool on the left strip and draw: pointer, square, circle, line, arrow, freehand, text |
| Say what should change | A comment box opens beside the mark. Type, press Enter |
| Several marks on one note | Keep drawing before you save; they share one number |
| Change a mark | Select tool: drag to move, Delete to remove, double-click text to edit |
| Note for the whole video | **Whole-video changes** button |
| Several reviews at once | Each video opens in its own tab above the picture; pictures opened together are one storyboard tab, all on one page: zoom and drag to move around it. **+** opens another. Each tab keeps its own notes, and Send to Claude sends the tab you are on |
| Zoom | Scroll over the video, or the − / + / Fit buttons. Drag empty space with Select to move around |
| Jump between notes | Click a marker row, or ↑ / ↓ |

### Keys

| Key | Action |
|---|---|
| Space | Play / stop |
| ← → | One frame |
| ↑ ↓ | Previous / next marker |
| M | Jump to the comment box |
| K, L, J | Stop, play or faster, slower |
| 1 to 7 | The seven colours, left to right |
| V, X, B, C, N, A, D (or P), T | Select, pointer, box, circle, line, arrow, pen, text |
| Shift + ← / → | One second back / forward |
| + − 0 | Zoom in, zoom out, fit |
| ⌘Z, Delete | Undo last mark, delete selected mark |

Timecodes assume 25 fps. Change the **fps** box if your video is different.

## Review tools (added 23 Dec 2026)

| What | How |
|---|---|
| Your work is kept | Notes, marks, the whole-video box, a half-typed comment, the zoom and the moment are saved as you go (`reviews/.state/`, by file name). Reload the page or open the same file again and they are back. The chip beside Send says Saving… / Saved, or that a change did not save and is being tried again |
| Open / Done | Each note has an **Open / Done** button. Filter the list with **All / Open / Done**. Notes marked done are not sent. Changing a done note opens it again |
| Claude's replies | Claude answers a note with `node reply.js <round folder> <note number or all> "what changed" [--done]`. The reply shows on the note's card within a few seconds; `--done` marks it done. A note you change after a reply is labelled "Changed after this reply" |
| A note over a range | Press **I** (or **In**) where it starts, move to where it ends, add the note. Its marks show across the range and the timeline shows a bar |
| Pictures in notes | Paste or drop a picture into a comment box or a note. It shows as a thumbnail (click to see it full size) and is saved with the round as `note_NN_pic_M.jpg` |
| Rounds of one cut | Files in `inbox/` named `<name>_r06.mp4`, `<name>_r07.mp4` are rounds of one cut. The list beside the tabs opens another round in the same tab, at the same zoom and moment when they are the same length (Alt + ↑ / ↓). Notes stay with the round they were written on |
| Named sections | A `<video>.beats.json` beside a video in `inbox/`, `[{"label": "Title in", "a": 2.2, "b": 3.9}]`, shows as a lane of named sections on the timeline |
| Hide marks | **Hide marks** (Shift + E), or hold **E** to hide them only while it is held |
| Zoom and move | **Fill** and **1:1** beside Fit. Hold **Space** and drag to move around the picture with any tool; a tap of Space still plays |
| Full screen | **Full screen** or **F**: the picture and the notes take the whole window (the top bar and timeline step aside). The browser's own full screen is used too where it is allowed; Esc, F or either **Exit full screen** button leaves it (the second one is in the bar under the picture, clear of the strip the browser slides down from the top) |
| Tabs | Alt + ← / → opens the tab beside this one; Alt + Shift + ← / → moves the tab |
| Send every tab | **Send all tabs** appears when more than one tab has open notes: one saved round per file, each to its own chat |
| Copy without sending | **Copy notes** copies this tab's open notes as text |
| Move a note in time | Drag its pin along the timeline. On a range note, drag an end to move that end, or the middle to slide the whole range. A click on a pin opens the note |
| Move marks | With Select, a drag moves all the marks of that note together; Alt-drag moves just the one |
| Undo and redo | ⌘Z takes back the last change to marks or notes in this tab (a mark, a move, an edit, a deleted note, a moved pin); ⌘⇧Z puts it back. The history lasts until the page reloads |
| A note's colour | The dot on a note's card sets the colour of its number, its timeline pin and the ring round its marks' numbers |
| Where you are | Zoomed in past the window, a small map appears in the corner: click or drag in it to move. The picture pixel under the pointer shows bottom-left (on a storyboard: the board and its own pixel) |
| Reorder and reopen tabs | Drag a tab along the row. A closed tab waits in **Closed tabs** until the page reloads; its notes are saved either way |
| Storyboard rounds | Pictures named `<name>_r01_<board>.jpg`, `<name>_r02_<board>.jpg` are rounds of one storyboard, with the same Version list as videos |
| A small window | When the window is narrow, the page becomes one column: top bar, tools, picture, **timeline**, then the notes. The timeline is always right under the picture, at any window size |
| A new round arrives | When a newer round of the open file is put in `inbox/`, the page says so within a few seconds, with **Open**. It never switches by itself |

### Full screen: what has been checked

- **Native full screen on a Mac, on the published page (the lead, 23 Dec 2026, no media or notes loaded):** one click on the
  top **Exit full screen** button returned to the normal view; the bottom button did too, in the test before it. Both
  buttons leave on the press, not on the finished click: before that change, the top button did not leave native full
  screen on a click while the bottom one did. Why the top click was lost was never proven (the strip that slides down
  from the top of the screen is the likely cause).
- **Where the browser refuses its own full screen** (the app's built-in browser, a headless browser): the
  window-filling view, with both buttons, Esc and F, checked with real clicks and keys.
- **Claude's own browser pane (24 Dec 2026):** the pane refuses full screen for every page (the request comes back as
  an error, even on a real click), and no page can override that. So there **Full screen opens the file in a window of
  its own that covers the whole monitor**: the saver starts a Chrome or Edge window with no browser bars
  (`/fullwindow` in `server.js`), on the monitor the page is on, with the picture and the notes. The page in the pane
  waits behind a cover and saves nothing for that file meanwhile. Esc, F or **Exit full screen** in that window saves
  the work and closes it; the pane then reads the file's notes again and stands at the same moment. **Bring it back
  here** on the cover closes the window from the pane. That window keeps a small browser profile of its own in
  `reviews/.fullwindow/`.
  - Checked on the lead's Mac: a video and a two-board storyboard open on the monitor the pane is on; a note and the
    moment changed there come back to the pane; Esc in that window asks the saver to close it.
  - Where no Chrome or Edge is installed, or the file was dropped in and is not in `inbox/`, the picture fills the pane
    instead (top bar, timeline and notes step aside; **Notes** brings the notes back; **M** opens them).
  - Not checked: Windows, Edge, and typing notes by hand in that window through a whole review.
- **Not checked:** native full screen with a video and notes open, and browsers other than the one used on that Mac.

## Open a round by link

Put the round's files in the `inbox/` folder here, then open a link that names them:

```
http://localhost:4780/?open=part2_r07.mp4
http://localhost:4780/?open=board_01.jpg,board_02.jpg,board_03.jpg
http://localhost:4780/?open=looks.jpg;contacts.jpg;board_01.jpg,board_02.jpg     (a semicolon starts a new tab: 3 tabs)
```

Claude does this when it hands over a round. `inbox/` is in `.gitignore` too.

### One Markup page for everything (`open.sh`)

A second link would open a second Markup page. To add files to the page that is already open instead:

```
./open.sh <chat id> "looks.jpg;contacts.jpg;part2_r07.mp4"      (the same form as a link's ?open=)
```

- **A Markup page is open:** within about two seconds it adds the files as new tabs and shows them. Each tab keeps the
  chat id it was sent with, so notes from tabs of different chats still go to their own chats. A file that is already a
  tab is shown, not opened twice. The script says `added` and prints the link for the message.
- **No page is open:** it says so and prints the link to open (exit code 3). Nothing keeps running.
- A page in view is asked first; a hidden one gets the files only if no page in view took them within two seconds.

### Notes from Claude, already in the file

A `<file>.notes.json` beside a file in `inbox/` opens with it. Its notes are on the timeline, labelled **Claude**: a
quality check's findings, or notes still open from an earlier round. Delete the ones you don't want changed, edit or add
your own, then Send to Claude. The file has the same shape as a saved round's `notes.json`:

```json
{ "overall": "a note for the whole video",
  "notes": [ { "t": 12.4, "text": "what should change",
               "marks": [ { "type": "square", "x1": 400, "y1": 200, "x2": 1000, "y2": 360 } ] } ] }
```

`t` is in seconds; for a picture use `"file": "look_02.jpg"` instead. `marks` can be left out; positions are in the file's
own pixels. The `video-qa` skill writes this file from its findings (`scripts/markup_notes.py`).

## Send to Claude

Each send is saved as a new numbered round, never overwriting an earlier one:

```
reviews/<video name>/round_01/
  notes.md        the notes, readable
  notes.json      the same, with mark positions
  frame_01.jpg    one marked frame per note
```

For stills, each note is named by the board its marks sit on (number and file name) instead of a timecode, and its picture shows just that board. A note with no mark is for the whole storyboard.

`reviews/` is in `.gitignore`: it holds frames from your videos, so it is never committed.

**To the Claude chat the round came from, with nothing left running.** Each chat that hands over a round gives it its own chat id, in the link, and records its name once:

```
http://localhost:4780/?open=part2_r07.mp4&chat=part2-7f2a
./take.sh part2-7f2a "Part 2 edit"
```

`take.sh` stops at once; no command waits for notes. The badge in the app reads "Saves for: Part 2 edit". Send saves the notes and marked frames for that chat and no other, and copies the message: paste it into that chat, or just tell the chat the notes are sent. The chat then runs `./take.sh part2-7f2a`, which prints every send saved for it, as written, and stops.

**Why not a wake-up like the MarkRoom's?** The MarkRoom's Send is a comment on its published claude.ai page, and the app wakes the chat watching that page. A page on `localhost` has no such channel, so something would have to keep waiting. `listen.sh` still does that for anyone who wants the notes to arrive by themselves (`./listen.sh <id> "<name>" [minutes]`, in the background; the badge then reads "Goes to: …" and nothing needs pasting), but it is no longer part of handing a round over.

Two chats can each have a round open at once: each has its own id, so neither gets the other's notes.

**A review opened by hand** (no `&chat=` in the link) is not tied to a chat. If chats have given their name in the last 14 days, Send asks which one gets the notes. If none has, the send is saved and the app copies a message to paste into the chat you want.

A send stays saved for its chat id until that chat takes it, so nothing is lost if the paste is forgotten.

## Files

| File | What it is |
|---|---|
| `index.html` | The whole app: one page, no build step, no dependencies |
| `server.js` | Serves the page and saves each send (Node, no packages) |
| `take.sh` | Prints the sends saved for one chat and stops: `./take.sh <chat id> ["chat name"]` |
| `listen.sh` | Optional: waits for the next send and hands it to a Claude Code chat by itself |
| `reply.js` | Claude's reply to a note, shown on its card: `node reply.js <round folder> <note number or all> "reply" [--done]` |
