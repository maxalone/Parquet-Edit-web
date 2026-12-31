// Fa la parte di VS Code per view.js, l'interfaccia del plugin, e parla con il motore nel Web Worker.
// La pagina si apre senza dati. L'esempio si apre solo a richiesta e, finche' il motore si carica, risponde con testi gia' pronti (example-*.json).
(() => {
  const LANG = document.documentElement.lang, IT = LANG === 'it', MB = 1e6, LIMIT = 100 * MB;
  const T = IT ? {
    save: 'Scarica il file corretto', saved: 'Nessuna modifica da scaricare', unsaved: 'Modifiche non ancora scaricate',
    making: 'Preparo il report…', report: n => `Report scaricato: «${n}».`, saveFirst: 'Prima scarica il file corretto: il report descrive quel file.',
    loading: n => `Carico il motore: ${n}%. Puoi già aprire un file.`, starting: 'Avvio il motore…', ready: 'Motore pronto.',
    lazy: 'Il motore pesa circa 17 MB: si scarica quando apri un file o correggi l\'esempio.',
    none: 'Nessun file aperto', yours: 'Apri un tuo file', other: 'Apri un altro file',
    waiting: n => `Apro «${n}» appena il motore è pronto.`, reading: n => `Leggo e controllo «${n}»…`, open: n => `File aperto: «${n}». L'originale non viene modificato.`,
    type: 'Serve un file .parquet, .pq, .jsonl o .ndjson.', suffix: '-corretto',
    size: n => `Il file pesa ${n} MB e qui il limite è 100 MB. Per i file più grandi usa l'app o il plugin per VS Code.`,
    big: 'Senza compressione questo Parquet è troppo grande per il browser. Usa l\'app o il plugin per VS Code.',
    leave: 'Le modifiche non scaricate andranno perse. Aprire un altro file?', crashed: 'Il motore si è fermato, forse per mancanza di memoria. Il tuo file non è stato toccato.',
    failed: 'Il motore non si è caricato. Controlla la connessione e ricarica la pagina; serve un browser aggiornato.',
  } : {
    save: 'Download the fixed file', saved: 'No changes to download', unsaved: 'Changes not downloaded yet',
    making: 'Preparing the report…', report: n => `Report downloaded: “${n}”.`, saveFirst: 'Download the fixed file first: the report describes that file.',
    loading: n => `Loading the engine: ${n}%. You can already open a file.`, starting: 'Starting the engine…', ready: 'Engine ready.',
    lazy: 'The engine is about 17 MB: it downloads when you open a file or fix the example.',
    none: 'No file open', yours: 'Open your file', other: 'Open another file',
    waiting: n => `“${n}” will open as soon as the engine is ready.`, reading: n => `Reading and checking “${n}”…`, open: n => `Open file: “${n}”. The original is not changed.`,
    type: 'A .parquet, .pq, .jsonl or .ndjson file is needed.', suffix: '-fixed',
    size: n => `The file is ${n} MB and the limit here is 100 MB. For larger files use the app or the VS Code extension.`,
    big: 'Without compression this Parquet file is too large for the browser. Use the app or the VS Code extension.',
    leave: 'Changes you have not downloaded will be lost. Open another file?', crashed: 'The engine stopped, perhaps because memory ran out. Your file was not touched.',
    failed: 'The engine did not load. Check the connection and reload the page; an up-to-date browser is needed.',
  };
  Object.assign(T, window.LABELS);         // lo Space su Hugging Face (space/) cambia qualche scritta
  const $ = id => document.getElementById(id), root = document.currentScript.dataset.root;
  const pending = new Map();
  let worker, engine, example, exampleOpen, seq = 0, file = null, dirty = false, turn = 0, downloads, reporting = false;

  const count = action => window.count && window.count(action, !file ? 'esempio' : /\.(parquet|pq)$/i.test(file.name) ? 'parquet' : 'jsonl');
  const toView = m => window.dispatchEvent(new MessageEvent('message', { data: m }));
  const say = (text, bad) => { $('stato').textContent = text; $('stato').className = bad ? 'bad' : ''; };
  const bar = n => { $('avanza').hidden = n === null; $('avanza').value = n || 0; };

  // ------------------------------------------------------------- motore

  const text = async name => window.EMBEDDED ? new TextDecoder().decode(window.EMBEDDED(name)) : ok(await fetch(root + name)).text();
  const ok = r => { if (!r.ok) throw new Error(r.status); return r; };
  async function bytes(name, onpart) {
    if (window.EMBEDDED) return window.EMBEDDED(name);
    const r = ok(await fetch(root + name)), total = +r.headers.get('Content-Length') || 17 * MB, parts = [];
    let got = 0;
    for (const reader = r.body.getReader(); ;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      onpart(Math.min(99, Math.round(100 * (got += value.length) / total)));
    }
    const out = new Uint8Array(got);
    parts.reduce((at, p) => (out.set(p, at), at + p.length), 0);
    return out;
  }
  function send(method, params = {}, more = {}, move = []) {
    return new Promise((yes, no) => { const id = ++seq; pending.set(id, { yes, no }); worker.postMessage({ id, method, params, ...more }, move); });
  }
  function crash() {
    for (const w of pending.values()) w.no(Object.assign(new Error(T.crashed), { code: 'crashed' }));
    pending.clear();
    worker.terminate();
    engine = exampleOpen = null;
    showEmpty();
    say(T.crashed, true);
  }
  function start() {
    return engine = engine || (async () => {
      const progress = n => { bar(n); if (!file) say(T.loading(n)); };
      downloads = downloads || Promise.all([bytes('runtime-314.0.8.bin', progress), bytes('checks-0.4.0.bin', () => { }), text('worker.js')]);
      const [runtime, checks, code] = await downloads;
      bar(null);
      if (!file) say(T.starting);
      // da un blob il worker eredita le regole di sicurezza della pagina: non puo' contattare altri siti, nemmeno Matomo
      worker = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
      worker.onmessage = ({ data: m }) => {
        if (m.progress !== undefined) { if (reporting) bar(m.progress); toView({ type: 'progress', n: m.progress }); return; }
        const w = pending.get(m.id);
        pending.delete(m.id);
        if (!w) return;
        if (m.error === undefined) w.yes(m.result); else w.no(Object.assign(new Error(m.error), { code: m.code }));
        if (m.code === 'crashed' && m.id !== first) crash();
      };
      const first = seq + 1;
      worker.onerror = () => { const w = pending.get(first); if (w) { pending.delete(first); w.no(new Error('worker')); } else crash(); };
      await send('', {}, { runtime, checks });
      await send('language', { language: LANG });
      if (!file) say(T.ready);
    })().catch(e => { console.error(e); downloads = null; engine = null; bar(null); say(T.failed, true); throw e; });
  }

  // ------------------------------------------------------------- file

  const strings = async () => ({ ...(await example).strings, save: T.save, saved: T.saved, unsaved: T.unsaved, save_first: T.saveFirst });
  function show(what, name) {       // what: 'empty', 'example' o 'file'
    $('nome').textContent = name;
    $('esempio').hidden = what !== 'example';
    $('barra').className = what === 'example' ? 'name sample' : 'name';
    $('altro').hidden = what === 'empty';
    $('altro').textContent = what === 'example' ? T.yours : T.other;
    if (what !== 'file') $('avviso').hidden = true;
    const hadFocus = $('vuoto').contains(document.activeElement);
    $('vuoto').hidden = what !== 'empty';
    $('app').hidden = what === 'empty';
    if (hadFocus && what !== 'empty') $('barra').focus();     // il pulsante premuto non c'e' piu'
    if (window.fileShown) window.fileShown(what);
  }
  function showEmpty() {
    file = null; dirty = false; turn++;
    show('empty', T.none);
  }
  async function showExample() {
    const e = await example;
    file = null; dirty = false; turn++;
    show('example', e.name);
    toView({ type: 'ready', strings: await strings(), autosave: false });
    count('File aperto');
  }
  async function outline() {        // gli stessi pulsanti e controlli di view.js, spenti
    const { strings: S, answers } = await example, node = (tag, className, text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
    const row = (cls, ...kids) => { const e = node('div', cls); e.append(...kids); return e; };
    const off = text => Object.assign(node('button', '', text), { type: 'button', disabled: true });
    const { kinds } = answers[JSON.stringify(['state', { kind: '', limit: 300 }])];
    $('sagoma').append(
      row('tools', ...['audit', 'make_report', 'ignore', 'delete_row', 'compare', 'duplicates', 'guide'].map(k => off(S[k]))),
      row('checks', row('check head', node('span', '', S.check), node('span', '', S.found), node('span', '', S.left)),
        ...kinds.slice(1).map(([, name]) => row('check', node('span', '', name), node('span', '', '–'), node('span', '', '–')))));
  }
  function openExample() {      // lo stesso file dell'esempio, aperto davvero dal motore
    return exampleOpen = exampleOpen || (async () => {
      await start();
      const e = await example;
      await send('open', {}, { file: new File([e.text], e.name) });
    })().catch(e => { exampleOpen = null; throw e; });
  }
  async function open(f) {
    if (!/\.(parquet|pq|jsonl|ndjson)$/i.test(f.name)) return say(T.type, true);
    if (f.size > LIMIT) return say(T.size(Math.ceil(f.size / MB)), true);
    if (dirty && file && !confirm(T.leave)) return;
    const mine = ++turn;
    file = f; dirty = false; exampleOpen = null;
    show('file', f.name);
    // il browser vede il file e non la cartella: il nome e' l'unico indizio
    $('avviso').hidden = !/[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}/i.test(f.name);
    toView({ type: 'loading' });
    say(T.waiting(f.name));
    try {
      await start();
      if (mine !== turn) return;
      say(T.reading(f.name));
      await send('open', {}, { file: f });
      if (mine !== turn) return;
      say(T.open(f.name));
      count('File aperto');
      toView({ type: 'ready', strings: await strings(), autosave: false });
    } catch (e) {
      if (mine !== turn) return;
      showEmpty();
      if (engine) say(e.code === 'large' ? T.big : `${f.name}: ${e.message}`, true);
    }
  }
  function download(name, data) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data]));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  // per lo Space: apre un file arrivato da Hugging Face; close() chiede conferma se ci sono correzioni non scaricate
  window.checker = { open, close: () => (!dirty || !file || confirm(T.leave)) && (showEmpty(), say(engine ? '' : T.lazy), true) };
  async function report() {
    if (!file) await openExample();
    say(T.making);
    reporting = true;
    try {
      const r = await send('report', { format: 'html', program: `Parquet Edit (browser) ${(await example).version}` });
      download(r.name, r.text);
      say(T.report(r.name));
      count('Report scaricato');
    } catch (e) { say(''); throw e; } finally { reporting = false; bar(null); }
    return true;
  }
  async function save() {
    const name = file ? file.name : (await example).name, dot = name.lastIndexOf('.');
    const copy = name.slice(0, dot) + T.suffix + name.slice(dot);
    download(copy, await send('export', { name: copy }));
    count('File corretto scaricato');
    dirty = false;
    toView({ type: 'changed' });
  }
  function pick(then) {
    const i = $('scegli');
    i.value = '';
    i.onchange = () => then(i.files[0]);
    i.oncancel = () => then(null);
    i.click();
  }

  // ------------------------------------------------------------- cio' che view.js chiede a VS Code

  const CHANGES = new Set(['apply', 'delete', 'delete_duplicates']);
  async function call(method, params) {
    if (!file) {
      const ready = !exampleOpen && (await example).answers[JSON.stringify([method, params])];
      if (ready) return structuredClone(ready);
      await openExample();
    }
    const r = await send(method, params);
    if (CHANGES.has(method) && r.changed) dirty = true;
    if (method === 'state') dirty = r.dirty;
    return r;
  }
  window.acquireVsCodeApi = () => ({
    async postMessage(m) {
      const reply = async work => {
        try { toView({ type: 'reply', id: m.id, result: await work() }); } catch (e) { toView({ type: 'reply', id: m.id, error: e.message, code: e.code || '' }); }
      };
      if (m.type === 'call') reply(() => call(m.method, m.params));
      else if (m.type === 'undo') { await send('undo'); toView({ type: 'changed' }); }
      else if (m.type === 'save') save().catch(e => say(e.message, true));
      else if (m.type === 'report') reply(report);
      else if (m.type === 'compare') reply(() => new Promise((yes, no) => pick(async f => {
        if (!f) { yes(false); return; }
        if (f.size > LIMIT) { no(new Error(T.size(Math.ceil(f.size / MB)))); return; }
        try { if (!file) await openExample(); await send('compare', {}, { file: f }); yes(true); } catch (e) { no(e); }
      })));
    },
  });

  // ------------------------------------------------------------- avvio

  example = text(`example-${LANG}.json`).then(JSON.parse);
  addEventListener('DOMContentLoaded', async () => {
    $('apri').onclick = $('altro').onclick = () => pick(f => f && open(f));
    $('prova').onclick = () => showExample().catch(() => say(T.failed, true));
    const drag = on => document.body.classList.toggle('drag', on);
    addEventListener('dragover', e => { e.preventDefault(); drag(true); });
    addEventListener('dragleave', e => { if (!e.relatedTarget) drag(false); });
    addEventListener('drop', e => { e.preventDefault(); drag(false); const f = e.dataTransfer.files[0]; if (f) open(f); });
    addEventListener('beforeunload', e => { if (dirty && file) e.preventDefault(); });
    outline().catch(() => say(T.failed, true));
    if (navigator.connection && navigator.connection.saveData) say(T.lazy);
    else start().catch(() => { });
  });
})();
