#!/usr/bin/env node
// Claude's reply to a review note, shown on that note's card in Markup.
//   node reply.js <round folder> <note number | all> "what changed" [--done]
// <round folder> is the folder a send was saved in (reviews/<name>/round_NN); "all" answers the whole-video box.
// --done also marks the note done (the reviewer can reopen it). The reply is kept beside the file's saved work in
// reviews/.state/<file>.replies.json and the open page picks it up within a few seconds; nothing else is changed.
const fs = require('fs'), path = require('path');
const [dir, which, text, ...rest] = process.argv.slice(2);
if (!dir || !which || text === undefined) { console.error('Usage: node reply.js <round folder> <note number | all> "reply" [--done]'); process.exit(2); }
const round = JSON.parse(fs.readFileSync(path.join(dir, 'notes.json'), 'utf8'));
const safe = v => String(v || '').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^\.+/, '').slice(0, 120);
let id = 'overall';
if (which !== 'all') {
  const note = (round.notes || []).find(n => String(n.n) === String(which));
  if (!note) { console.error('No note ' + which + ' in ' + dir); process.exit(1); }
  if (!note.id) { console.error('This round was sent by an older Markup and its notes have no ids: answer it in the chat.'); process.exit(1); }
  id = note.id;
}
const state = path.join(__dirname, 'reviews', '.state'); fs.mkdirSync(state, { recursive: true });
const file = path.join(state, safe(round.video) + '.replies.json');
// One reply at a time per file: a second reply.js waits for the first, so neither one's reply is lost.
const lock = file + '.lock'; const until = Date.now() + 10000;
for (;;) { try { fs.mkdirSync(lock); break; } catch (e) { if (Date.now() > until) { try { fs.rmdirSync(lock); } catch (_) {} } else Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50); } }
process.on('exit', () => { try { fs.rmdirSync(lock); } catch (_) {} });
let all = {}; try { all = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) {}
all[id] = { reply: String(text), done: rest.includes('--done'), at: Date.now() };
const tmp = file + '.' + process.pid + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(all, null, 2)); fs.renameSync(tmp, file);
console.log('Reply saved for ' + (id === 'overall' ? 'the whole-video box' : 'note ' + which) + ' of ' + round.video + (rest.includes('--done') ? ' (marked done)' : ''));
