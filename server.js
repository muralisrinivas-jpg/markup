// MARKUP! — serves the review page and saves each "Send to Claude" as a numbered round.
// Nothing is ever overwritten: reviews/<video>/round_01, round_02, ...
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = __dirname, OUT = path.join(ROOT, 'reviews'), PORT = process.env.PORT || 4780;

// Each Claude chat that hands a round over waits for that round only: its watcher (listen.sh <chat id>)
// touches reviews/.chats/<id> every second while it waits and takes sends from reviews/.outbox/<id>/.
// A send goes to the chat named in the round's link (&chat=<id>), never to another chat.
const OUTBOX = path.join(OUT, '.outbox'), CHATS = path.join(OUT, '.chats');
const chatId = v => String(v || '').replace(/[^A-Za-z0-9_-]+/g, '').slice(0, 40);
function listening(id) {
  try { return !!id && Date.now() - fs.statSync(path.join(CHATS, id)).mtimeMs < 5000; } catch (e) { return false; }
}
function label(id) {
  for (const f of [path.join(CHATS, id), path.join(OUTBOX, id, 'name')])   // the name stays known after the chat stops waiting
    try { const t = fs.readFileSync(f, 'utf8').trim().slice(0, 60); if (t) return t; } catch (e) {}
  return id;
}
// The chats a hand-opened review can be sent to: any chat that is waiting now, and any that gave its
// name (take.sh or listen.sh) in the last 14 days. No chat has to keep a command running.
function waiting() {
  const ids = new Set();
  try { fs.readdirSync(CHATS).forEach(f => { if (!f.startsWith('.') && listening(f)) ids.add(f); }); } catch (e) {}
  try { fs.readdirSync(OUTBOX).forEach(f => { try { if (!f.startsWith('.') && Date.now() - fs.statSync(path.join(OUTBOX, f, 'name')).mtimeMs < 14 * 864e5) ids.add(f); } catch (e) {} }); } catch (e) {}
  return [...ids].map(id => ({ id, label: label(id), listening: listening(id) }));
}

// Work in progress is kept per file in reviews/.state/<name>.json (notes, marks, whole-video box, place), written by the
// page as the reviewer works, so a reload or a reopened file has everything back. Claude's replies to notes sit beside it
// in <name>.replies.json, written by reply.js; the page only reads that one, so neither side can wipe the other's words.
const STATE = path.join(OUT, '.state');
const safe = v => String(v || '').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^\.+/, '').slice(0, 120);
function readJson(file) { try { return fs.readFileSync(file, 'utf8'); } catch (e) { return '{}'; } }
function writeState(name, body) {
  JSON.parse(body);                                   // refuse anything that is not JSON
  fs.mkdirSync(STATE, { recursive: true });
  const file = path.join(STATE, name + '.json'), tmp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, body); fs.renameSync(tmp, file);
}
// Rounds of one cut in inbox/: part2_r06.mp4, part2_r07.mp4 … are versions of the same thing.
const ROUND = /^(.*?)([_-]r)(\d+)(\.[A-Za-z0-9]+)$/;      // the round needs its _ or - before the r, so chapter1 and chapter2 are not taken for rounds
// A storyboard round is a set of pictures with the round in the middle of the name: p1_r02_board_01.jpg, p1_r02_board_02.jpg …
const SET = /^(.*?[_-])r(\d+)([_-].+)\.(jpe?g|png|webp|gif)$/i;
function versions(name) {
  const m = ROUND.exec(name);
  if (!m) {
    const g = SET.exec(name); if (!g) return [];
    try {
      const rounds = {};
      fs.readdirSync(path.join(ROOT, 'inbox')).forEach(f => { const x = SET.exec(f); if (x && x[1] === g[1]) (rounds[+x[2]] = rounds[+x[2]] || { round: 'r' + x[2], names: [] }).names.push(f); });
      return Object.keys(rounds).map(Number).sort((a, b) => a - b).map(k => {
        const r = rounds[k]; r.names.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })); r.name = r.names[0]; return r; });
    } catch (e) { return []; }
  }
  try {
    return fs.readdirSync(path.join(ROOT, 'inbox')).map(f => ({ f, x: ROUND.exec(f) }))
      .filter(o => o.x && o.x[1] === m[1] && o.x[4].toLowerCase() === m[4].toLowerCase())
      .sort((a, b) => +a.x[3] - +b.x[3]).map(o => ({ name: o.f, round: 'r' + o.x[3] }));
  } catch (e) { return []; }
}

function save(data) {
  const stem = String(data.video || 'video').replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 60) || 'video';
  const base = path.join(OUT, stem);
  fs.mkdirSync(base, { recursive: true });
  let r = 1;
  while (fs.existsSync(path.join(base, 'round_' + String(r).padStart(2, '0')))) r++;
  const dir = path.join(base, 'round_' + String(r).padStart(2, '0'));
  fs.mkdirSync(dir);
  const chat = chatId(data.chat); data.chat = chat;

  const md = [`# Review notes: ${data.video}`, '',
    data.kind === 'stills'
      ? `Round ${r} · ${data.notes.length} note${data.notes.length === 1 ? '' : 's'} · storyboard stills`
      : `Round ${r} · ${data.notes.length} note${data.notes.length === 1 ? '' : 's'} · ${data.width}×${data.height} · timecodes at ${data.fps} fps`, ''];
  if (data.overall) md.push(data.kind === 'stills' ? '## Whole storyboard' : '## Whole video', '', data.overall, '');
  data.notes.forEach(n => {
    const file = 'frame_' + String(n.n).padStart(2, '0') + '.jpg';
    const m = /^data:image\/jpeg;base64,(.+)$/.exec(n.image || '');
    if (m) fs.writeFileSync(path.join(dir, file), Buffer.from(m[1], 'base64'));
    delete n.image; n.frame = file;
    const pics = (Array.isArray(n.pics) ? n.pics : []).map((p, k) => {         // pictures the reviewer pasted into the note
      const pm = /^data:image\/(jpeg|png|gif|webp);base64,(.+)$/.exec(p || ''); if (!pm) return '';
      const pf = 'note_' + String(n.n).padStart(2, '0') + '_pic_' + (k + 1) + '.' + (pm[1] === 'jpeg' ? 'jpg' : pm[1]);
      fs.writeFileSync(path.join(dir, pf), Buffer.from(pm[2], 'base64')); return pf;
    }).filter(Boolean);
    delete n.pics; if (pics.length) n.pictures = pics;
    const counts = {};
    n.marks.forEach(k => counts[k.type] = (counts[k.type] || 0) + 1);
    const marks = Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(', ') || 'none';
    const by = n.by ? ' · Claude\'s own note, kept by the reviewer' : '';
    md.push((n.file ? `## ${n.n}. ${n.timecode} · ${n.file}` : `## ${n.n}. ${n.timecode} (${n.t.toFixed(2)} s)`) + by, '', n.text, '', `Marks: ${marks} · Frame: ${file}` + (pics.length ? ` · Pictures from the reviewer: ${pics.join(', ')}` : ''), '');
  });
  fs.writeFileSync(path.join(dir, 'notes.md'), md.join('\n'));
  fs.writeFileSync(path.join(dir, 'notes.json'), JSON.stringify(data, null, 2));
  if (chat) {                       // no chat named: the round is only saved, the page gives the text to paste
    fs.mkdirSync(path.join(OUTBOX, chat), { recursive: true });
    fs.writeFileSync(path.join(OUTBOX, chat, Date.now() + '.txt'), dir + '\n');
  }
  return { dir, chat };
}

let fullWin = null;                // the full-screen window's process, while one is open (see /fullwindow)
function browserForWindow() {
  const pf = process.env['PROGRAMFILES'] || 'C:\\Program Files', pf86 = process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', la = process.env.LOCALAPPDATA || '';
  const list = process.platform === 'darwin' ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser', '/Applications/Chromium.app/Contents/MacOS/Chromium']
    : process.platform === 'win32' ? [pf + '\\Google\\Chrome\\Application\\chrome.exe', pf86 + '\\Google\\Chrome\\Application\\chrome.exe', la + '\\Google\\Chrome\\Application\\chrome.exe',
      pf86 + '\\Microsoft\\Edge\\Application\\msedge.exe', pf + '\\Microsoft\\Edge\\Application\\msedge.exe']
    : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge'];
  return list.find(p => { try { return fs.statSync(p).isFile(); } catch (e) { return false; } }) || null;
}
const OPENS = [];                 // files waiting for an open page to take them as tabs (see /open)
// Only this computer's own Markup page (or a local command such as open.sh) may talk to the saver: a web page from
// anywhere else is refused, whatever it asks for.
const LOCAL_HOST = h => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(String(h || '').toLowerCase());
function allowed(req) {
  if (!LOCAL_HOST(String(req.headers.host || '').replace(/:\d+$/, ''))) return false;
  if (req.headers['sec-fetch-site'] === 'cross-site') return false;
  const o = req.headers.origin;
  if (o) { try { if (!LOCAL_HOST(new URL(o).hostname)) return false; } catch (_) { return false; } }
  return true;
}
process.on('uncaughtException', e => console.error('MARKUP: a request failed:', e && e.message));   // one bad request never stops the saver
http.createServer((req, res) => {
  if (!allowed(req)) { res.writeHead(403); return res.end('Forbidden'); }
  try { decodeURIComponent(req.url); new URL(req.url, 'http://x'); } catch (_) { res.writeHead(400); return res.end('Bad request'); }
  if (req.method === 'GET' && (req.url === '/' || req.url.startsWith('/?') || req.url === '/index.html')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    return fs.createReadStream(path.join(ROOT, 'index.html')).pipe(res);
  }
  // A round handed over by link: files Claude put in inbox/ are served to the page (?open=name). Plain names only.
  if (req.method === 'GET' && req.url.startsWith('/inbox/')) {
    const name = path.basename(decodeURIComponent(req.url.slice(7).split('?')[0]));
    const file = path.join(ROOT, 'inbox', name);
    if (!name || name.startsWith('.') || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end('Not found'); }
    const types = { '.mp4':'video/mp4', '.mov':'video/quicktime', '.webm':'video/webm', '.m4v':'video/mp4', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.png':'image/png', '.webp':'image/webp', '.gif':'image/gif', '.json':'application/json' };
    res.writeHead(200, { 'Content-Type': types[path.extname(name).toLowerCase()] || 'application/octet-stream', 'Content-Length': fs.statSync(file).size, 'Cache-Control': 'no-store' });
    return fs.createReadStream(file).pipe(res);
  }
  const q = new URL(req.url, 'http://x');
if (req.method === 'GET' && q.pathname === '/archive') {
  const entries = []; let skipped = 0, badNotes = 0, replyIssues = 0, files = [];
  try { files = fs.readdirSync(STATE, { withFileTypes:true }); } catch (e) { if (e.code !== 'ENOENT') { res.writeHead(500); return res.end('Archive unavailable'); } }
  for (const item of files) {
    if (!item.isFile() || !item.name.endsWith('.json') || item.name.endsWith('.replies.json')) continue;
    try {
      const file = path.join(STATE, item.name), stat = fs.statSync(file);
      if (stat.size > 50 * 1024 * 1024) throw Error('state too large');
      const st = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (!st || !st.v || typeof st.name !== 'string' || !Array.isArray(st.notes)) throw Error('invalid state');
      let replies = {};
      try { const r = JSON.parse(fs.readFileSync(path.join(STATE, item.name.slice(0, -5) + '.replies.json'), 'utf8')); if (!r || typeof r !== 'object' || Array.isArray(r)) throw Error('invalid replies'); replies = r; } catch (e) { if (e.code !== 'ENOENT') replyIssues++; }
      const notes = [];
      for (const n of st.notes) {
        if (!n || typeof n !== 'object') { badNotes++; continue; }
        const r = replies[n.id] && typeof replies[n.id] === 'object' ? replies[n.id] : {};
        const done = n.status === 'done' || (r.done && (n.statusAt || 0) < r.at);
        notes.push({ t:Number.isFinite(n.t) ? n.t : null, t2:Number.isFinite(n.t2) ? n.t2 : null, text:typeof n.text === 'string' ? n.text : '', status:done ? 'done' : 'open', reply:typeof r.reply === 'string' ? r.reply : (typeof n.reply === 'string' ? n.reply : ''), pictures:Array.isArray(n.atts) ? n.atts.length : 0 });
      }
      entries.push({ name:st.name, notes, overall:typeof st.overall === 'string' ? st.overall : '', overallReply:replies.overall && typeof replies.overall.reply === 'string' ? replies.overall.reply : '', draft:!!st.text, marks:Array.isArray(st.marks) ? st.marks.length : 0, updated:stat.mtimeMs });
    } catch (_) { skipped++; }
  }
  res.writeHead(200, { 'Content-Type':'application/json', 'Cache-Control':'no-store' }); return res.end(JSON.stringify({entries, skipped, badNotes, replyIssues}));
}

  if (q.pathname === '/state' || q.pathname === '/replies') {
    const name = safe(q.searchParams.get('file'));
    if (!name) { res.writeHead(400); return res.end('file?'); }
    if (req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      return res.end(readJson(path.join(STATE, name + (q.pathname === '/replies' ? '.replies.json' : '.json'))));
    }
    if (q.pathname === '/state' && (req.method === 'POST' || req.method === 'PUT')) {
      const chunks = [];
      req.on('data', c => chunks.push(c));
      req.on('end', () => {
        try { writeState(name, Buffer.concat(chunks).toString('utf8')); res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{"ok":true}'); }
        catch (e) { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: false, error: String(e.message || e) })); }
      });
      return;
    }
  }
  // One Markup page for everything: a chat asks here first (open.sh). A page that is already open collects the files
  // within a couple of seconds (GET /opens) and adds them as tabs; the chat is told whether one did, and opens a page
  // by link only when none did. A page in view is served at once, a hidden one after a short wait.
  if (req.method === 'GET' && q.pathname === '/opens') {
    const now = Date.now(), inView = q.searchParams.get('seen') === '1';      // 'seen' (25 Dec 2026): a page loaded before that date still sends the old 'visible', claims to be in view when it is not, and so gets nothing
    const it = inView && OPENS.find(o => !o.taken);      // only a page that is on screen right now takes files: a hidden page (another chat's pane, a background tab) would swallow them unseen
    if (it) it.taken = true;
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify(it ? { open: it.open, chat: it.chat } : {}));
  }
  if (req.method === 'GET' && q.pathname === '/open') {
    const open = (q.searchParams.get('files') || '').replace(/[^A-Za-z0-9._ ,;()@+-]+/g, '').slice(0, 4000);
    const it = { open, chat: chatId(q.searchParams.get('chat')), at: Date.now(), taken: false };
    if (!open) { res.writeHead(400, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ ok: false, error: 'no files named' })); }
    OPENS.push(it);
    const t0 = Date.now(), iv = setInterval(() => {
      if (!it.taken && Date.now() - t0 < 5000) return;
      clearInterval(iv); OPENS.splice(OPENS.indexOf(it), 1);        // not taken: forgotten, so a page opened by link next does not open it twice
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ ok: true, taken: it.taken }));
    }, 100);
    return;
  }
  // Full screen where the page's browser gives none (Claude's browser pane): the page asks for the open file in a
  // window of its own that covers the whole screen. It is a Chrome or Edge window with no browser bars, with its own
  // small profile under reviews/, started and stopped here. The page asks /fullwindow/status to know when it has closed.
  if (req.method === 'GET' && q.pathname === '/fullwindow/status') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ open: !!fullWin }));
  }
  if (req.method === 'GET' && q.pathname === '/fullwindow/close') {
    if (fullWin) { try { fullWin.kill(); } catch (e) {} }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ ok: true }));
  }
  if (req.method === 'GET' && q.pathname === '/fullwindow') {
    const open = (q.searchParams.get('open') || '').replace(/[^A-Za-z0-9._ ,()@+-]+/g, '').slice(0, 4000);
    const bin = browserForWindow(), num = v => Math.round(Number(v) || 0);
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    if (!open || !bin) return res.end(JSON.stringify({ ok: false, error: open ? 'no Chrome or Edge found' : 'no file named' }));
    if (fullWin) { try { fullWin.kill(); } catch (e) {} }
    const url = `http://localhost:${PORT}/?open=${encodeURIComponent(open)}&chat=${chatId(q.searchParams.get('chat'))}&fs=1`;
    try {
      const child = require('child_process').spawn(bin, [`--app=${url}`, '--start-fullscreen', `--user-data-dir=${path.join(OUT, '.fullwindow')}`,
        `--window-position=${num(q.searchParams.get('x'))},${num(q.searchParams.get('y'))}`, '--no-first-run', '--no-default-browser-check',
        '--autoplay-policy=no-user-gesture-required'], { stdio: 'ignore' });
      fullWin = child;
      child.on('exit', () => { if (fullWin === child) fullWin = null; });
      child.on('error', () => { if (fullWin === child) fullWin = null; });
      return res.end(JSON.stringify({ ok: true }));
    } catch (e) { return res.end(JSON.stringify({ ok: false, error: String(e.message || e) })); }
  }
  if (req.method === 'GET' && q.pathname === '/versions') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify(versions(path.basename(q.searchParams.get('name') || ''))));
  }
  if (req.method === 'GET' && req.url.startsWith('/status')) {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    const id = chatId(new URL(req.url, 'http://x').searchParams.get('chat'));
    return res.end(JSON.stringify({ chat: id, label: id ? label(id) : '', listening: listening(id), chats: waiting() }));
  }
  if (req.method === 'POST' && req.url === '/send') {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => {
      try {
        const { dir, chat } = save(JSON.parse(Buffer.concat(chunks).toString('utf8')));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, folder: dir, chat, label: chat ? label(chat) : '', listening: listening(chat) }));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: String(e.message || e) }));
      }
    });
    return;
  }
  res.writeHead(404); res.end('Not found');
}).listen(PORT, '127.0.0.1', () => console.log(`MARKUP! running at http://localhost:${PORT}`));
