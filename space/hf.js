// Lo Space su Hugging Face: cerca un dataset pubblico, elenca i file, ne scarica uno nel browser e lo passa a host.js.
// Si carica prima di host.js, che legge la lingua della pagina e LABELS. Nomi e percorsi non sono fidati: entrano solo come testo.
(() => {
  const HUB = 'https://huggingface.co', SPACE = document.currentScript.dataset.space, MB = 1e6, LIMIT = 100 * MB, PAGES = 5, ROWS = 500;
  const query = new URLSearchParams(location.search);
  let saved = null;
  try { saved = localStorage.getItem('lang'); } catch { /* archivio non disponibile */ }
  const asked = query.get('lang') || saved || (navigator.languages && navigator.languages[0]) || navigator.language || '';
  const IT = /^it\b/i.test(asked), LANG = document.documentElement.lang = IT ? 'it' : 'en';
  const number = (n, digits = 0) => n.toLocaleString(LANG, { maximumFractionDigits: digits });
  const T = IT ? {
    title: 'Controlla un dataset di Hugging Face, Parquet Edit', field: 'Nome o link del dataset',
    yours: 'Apri un file dal computer', check: 'Controlla', opened: 'Aperto', big: 'Oltre 100 MB: non si apre qui',
    searching: d => `Cerco i file di «${d}»…`,
    bad: 'Scrivi il nome come proprietario/nome, per esempio openai/gsm8k, oppure incolla il link del dataset.',
    other: 'Questo link non porta a un dataset. Serve un indirizzo che inizia con huggingface.co/datasets/.',
    missing: d => `Non trovo «${d}» tra i dataset pubblici. Controlla il nome; quelli privati non si aprono da qui.`,
    path: 'Questa cartella, questo file o questa versione non c\'è nel dataset.',
    gated: 'Per questo dataset Hugging Face chiede di accettare delle condizioni. Scarica il file con il tuo account e aprilo dal computer.',
    limited: 'Hugging Face ha limitato i download da questa connessione. Riprova più tardi, oppure scarica il file con il tuo account e aprilo dal computer.',
    offline: 'Hugging Face non risponde. Controlla la connessione e riprova.', status: n => `Hugging Face ha risposto con l'errore ${n}. Riprova più tardi.`,
    found: n => n === 1 ? '1 file Parquet o JSONL.' : `${number(n)} file Parquet o JSONL.`,
    none: n => `Nessun file Parquet o JSONL, solo ${n === 1 ? '1 file' : `${number(n)} file`} di altri tipi, che qui non si aprono.`,
    empty: 'Nessun file.', allBig: 'Pesano tutti più di 100 MB: per aprirli serve l\'app per Windows e Linux.',
    partial: 'L\'elenco è parziale: per vedere gli altri incolla il link di una cartella del dataset.',
    getting: (f, got, all) => `Scarico «${f}»: ${number(got / MB, 1)} di ${number(all / MB, 1)} MB`,
    cut: 'Il file arrivato non ha la dimensione attesa: il download si è interrotto o il dataset è appena cambiato. Riprova.',
    stopped: 'Download annullato.', tooBig: f => `«${f}» supera 100 MB e qui non si apre. Per i file più grandi usa l'app per Windows e Linux.`,
    linkSet: 'Copia il link a questo dataset', linkFile: 'Copia il link al file aperto', copied: 'Link copiato.', copy: 'Copia questo link:',
  } : {
    title: 'Check a Hugging Face dataset, Parquet Edit', field: 'Dataset name or link',
    yours: 'Open a file from your computer', check: 'Check', opened: 'Open', big: 'Over 100 MB: cannot be opened here',
    searching: d => `Looking for the files in “${d}”…`,
    bad: 'Type the name as owner/name, for example openai/gsm8k, or paste the dataset link.',
    other: 'This link does not lead to a dataset. The address must start with huggingface.co/datasets/.',
    missing: d => `“${d}” is not among the public datasets. Check the name; private datasets cannot be opened here.`,
    path: 'This folder, file or version is not in the dataset.',
    gated: 'Hugging Face asks you to accept conditions for this dataset. Download the file with your account and open it from your computer.',
    limited: 'Hugging Face has limited downloads from this connection. Try again later, or download the file with your account and open it from your computer.',
    offline: 'Hugging Face is not responding. Check your connection and try again.', status: n => `Hugging Face answered with error ${n}. Try again later.`,
    found: n => n === 1 ? '1 Parquet or JSONL file.' : `${number(n)} Parquet or JSONL files.`,
    none: n => `No Parquet or JSONL files, only ${n === 1 ? '1 file' : `${number(n)} files`} of other types, which cannot be opened here.`,
    empty: 'No files.', allBig: 'They are all over 100 MB: you need the app for Windows and Linux to open them.',
    partial: 'The list is partial: to see the others, paste the link of a folder in the dataset.',
    getting: (f, got, all) => `Downloading “${f}”: ${number(got / MB, 1)} of ${number(all / MB, 1)} MB`,
    cut: 'The file received is not the expected size: the download was cut off or the dataset has just changed. Try again.',
    stopped: 'Download cancelled.', tooBig: f => `“${f}” is over 100 MB and cannot be opened here. For larger files use the app for Windows and Linux.`,
    linkSet: 'Copy the link to this dataset', linkFile: 'Copy the link to the open file', copied: 'Link copied.', copy: 'Copy this link:',
  };
  window.LABELS = { yours: T.yours, other: T.yours };
  document.title = T.title;

  const $ = id => document.getElementById(id), DATA = /\.(parquet|pq|jsonl|ndjson)$/i;
  let set = null, current = null, task = null, handing = false;     // set: { repo, rev, dir, files }; current: il percorso del file aperto

  const problem = text => Object.assign(new Error(text), { shown: true });
  const say = (text, bad) => { $('hf-stato').textContent = text; $('hf-stato').className = bad ? 'bad' : ''; };
  const escape = path => path.split('/').map(encodeURIComponent).join('/');
  const decode = s => { try { return decodeURIComponent(s); } catch { return s; } };

  // ------------------------------------------------------------- nome o link

  function parse(text) {      // { repo, rev, dir, file }
    let t = text.trim().replace(/^["'<]+|["'>]+$/g, '').replace(/[?#].*$/, '').replace(/\/+$/, '');
    const uri = /^hf:\/\/datasets\/([^/@]+\/[^/@]+)(?:@([^/]+))?(?:\/(.+))?$/.exec(t);
    if (uri) return place(uri[1], decode(uri[2] || 'main'), uri[3] || '');
    const site = /^(?:https?:\/\/)?(?:www\.)?(?:huggingface\.co|hf\.co)\//i.exec(t);
    if (site) t = t.slice(site[0].length);
    else if (/^\w+:\/\//.test(t)) throw problem(T.other);
    if (/^datasets\//.test(t)) t = t.slice(9);
    else if (site) throw problem(T.other);
    const parts = t.split('/').map(decode), KIND = /^(tree|blob|resolve|raw|viewer|discussions|commits|settings)$/;
    const repo = parts.splice(0, KIND.test(parts[1]) ? 1 : 2).join('/');
    if (!/^[\w.-]+(\/[\w.-]+)?$/.test(repo) || /(^|\/)\.+(\/|$)/.test(repo) || (parts.length && !KIND.test(parts[0]))) throw problem(T.bad);
    const kind = parts.shift();
    if (!/^(tree|blob|resolve|raw)$/.test(kind) || !parts.length) return place(repo, 'main', '');
    const rev = parts.splice(0, parts[0] === 'refs' ? 3 : 1).join('/');
    return place(repo, rev, parts.join('/'));
  }
  const place = (repo, rev, path) => DATA.test(path) ? { repo, rev, dir: '', file: path } : { repo, rev, dir: path, file: '' };

  // ------------------------------------------------------------- Hugging Face

  async function ask(url, signal) {     // senza cookie: si vedono solo i dataset pubblici, anche se chi visita ha un account
    try { return await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); } catch (e) {
      throw e.name === 'AbortError' ? e : problem(T.offline);
    }
  }
  function check(r, repo) {
    if (r.status === 404 && /Revision|Entry/.test(r.headers.get('X-Error-Code'))) throw problem(T.path);
    if ([401, 403, 404].includes(r.status)) throw problem(T.missing(repo));
    if (r.status === 429) throw problem(T.limited);
    if (!r.ok) throw problem(T.status(r.status));
  }
  async function commit(p, signal) {
    const r = await ask(`${HUB}/api/datasets/${escape(p.repo)}/refs?include_prs=1`, signal);
    check(r, p.repo);
    const found = Object.values(await r.json()).flat().find(x => x && (x.ref === p.rev || x.ref === 'refs/heads/' + p.rev));
    if (!found) throw problem(T.path);
    return found.targetCommit;
  }
  async function list(p, signal) {
    // le versioni con una barra nel nome, come refs/convert/parquet, si cercano per commit: la barra codificata a volte si perde per strada
    const at = p.rev.includes('/') ? await commit(p, signal) : p.rev;
    let url = `${HUB}/api/datasets/${escape(p.repo)}/tree/${encodeURIComponent(at)}${p.dir && '/' + escape(p.dir)}?recursive=true`, repo = p.repo;
    const files = [];
    let others = 0, pages = 0;
    for (; url && pages < PAGES; pages++) {
      const r = await ask(url, signal);
      check(r, p.repo);
      const real = /\/api\/datasets\/([^/]+\/[^/]+)\/tree\//.exec(r.url);       // i nomi vecchi rimandano a quello nuovo
      if (real) repo = decode(real[1]);
      for (const f of await r.json()) if (f.type === 'file') { if (DATA.test(f.path)) files.push({ path: f.path, size: f.size }); else others++; }
      const next = /<([^>]+)>;\s*rel="next"/.exec(r.headers.get('Link') || '');
      url = next && next[1].startsWith(HUB + '/') ? next[1] : '';
    }
    return { ...p, at, repo, files, others, partial: !!url };
  }
  async function download(f, signal) {
    const name = f.path.split('/').pop(), stop = () => { if (signal.aborted) throw new DOMException('', 'AbortError'); };
    const r = await ask(`${HUB}/datasets/${escape(set.repo)}/resolve/${encodeURIComponent(set.at)}/${escape(f.path)}`, signal);
    if (r.status === 401 || r.status === 403) throw problem(T.gated);
    if (r.status === 404) throw problem(T.path);
    if (r.status === 429) throw problem(T.limited);
    if (!r.ok) throw problem(T.status(r.status));
    const parts = [], reader = r.body.getReader();
    let got = 0;
    for (; ;) {
      let step;
      try { step = await reader.read(); } catch { stop(); throw problem(T.cut); }
      if (step.done) break;
      parts.push(step.value);
      got += step.value.length;
      if (got > f.size) { reader.cancel(); throw problem(T.cut); }
      say(T.getting(name, got, f.size));
      $('hf-avanza').value = 100 * got / f.size;
    }
    stop();
    if (got !== f.size) throw problem(T.cut);
    return new File(parts, name);
  }

  // ------------------------------------------------------------- pagina

  async function run(work) {        // un solo lavoro alla volta: il nuovo annulla il vecchio
    if (task) task.abort();
    const mine = task = new AbortController();
    try { await work(mine.signal); } catch (e) {
      if (mine !== task) return;
      if (e.name !== 'AbortError' && !e.shown) console.error(e);
      say(e.name === 'AbortError' ? T.stopped : e.shown ? e.message : T.offline, e.name !== 'AbortError');
    } finally {
      if (mine === task) { task = null; $('hf-avanza').hidden = $('hf-annulla').hidden = true; }
    }
  }
  const search = text => run(async signal => {
    const p = parse(text);
    set = null; current = null; draw();
    say(T.searching(p.repo));
    $('hf-annulla').hidden = false;
    set = await list(p, signal);
    say('');
    draw();
    share();
    if (p.file) {
      const f = set.files.find(x => x.path === p.file);
      if (!f) throw problem(T.path);
      await fetchAndOpen(f, signal);
    }
  });
  async function fetchAndOpen(f, signal) {
    const name = f.path.split('/').pop();
    if (f.size > LIMIT) throw problem(T.tooBig(name));
    if (!window.checker.close()) return;
    current = null; draw();
    say(T.getting(name, 0, f.size));
    $('hf-avanza').value = 0;
    $('hf-avanza').hidden = $('hf-annulla').hidden = false;
    const file = await download(f, signal);
    say('');
    $('hf-annulla').hidden = $('hf-avanza').hidden = true;
    current = f.path; draw(); share();
    handing = true;
    const opening = window.checker.open(file);      // mostra subito il file, poi lo controlla
    handing = false;
    $('attrezzo').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    await opening;
  }
  window.fileShown = what => {      // host.js ha cambiato file: se non viene da qui, non e' piu' quello di Hugging Face
    if (handing) return;
    if (what !== 'empty' && task) task.abort();
    if (current) { current = null; draw(); share(); }
  };

  function draw() {
    $('hf-set').hidden = !set;
    if (!set) return;
    $('hf-nome').textContent = set.repo + (set.rev === 'main' ? '' : ` (${set.rev})`) + (set.dir && `, ${set.dir}`);
    $('hf-nome').href = `${HUB}/datasets/${escape(set.repo)}/tree/${encodeURIComponent(set.rev)}${set.dir && '/' + escape(set.dir)}`;
    const n = set.files.length, small = set.files.some(f => f.size <= LIMIT);
    $('hf-conto').textContent = [n ? T.found(n) : set.others ? T.none(set.others) : T.empty, n && !small ? T.allBig : '', set.partial || n > ROWS ? T.partial : ''].filter(Boolean).join(' ');
    $('hf-link').textContent = current ? T.linkFile : T.linkSet;
    $('hf-file').hidden = !n;
    const keep = $('hf-file').scrollTop;
    $('hf-file').replaceChildren(...set.files.slice(0, ROWS).map(f => {
      const row = document.createElement('li'), cell = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
      const act = f.size > LIMIT ? cell('em', T.big) : f.path === current ? cell('strong', T.opened) : cell('button', T.check);
      if (act.tagName === 'BUTTON') {
        act.type = 'button';
        act.setAttribute('aria-label', `${T.check}: ${f.path}`);
        act.onclick = () => run(signal => fetchAndOpen(f, signal));
      }
      row.className = f.path === current ? 'on' : '';
      row.append(cell('span', f.path), cell('span', f.size < 1e5 ? `${number(Math.ceil(f.size / 1e3))} kB` : `${number(f.size / MB, 1)} MB`), act);
      return row;
    }));
    $('hf-file').scrollTop = keep;
  }

  // ------------------------------------------------------------- link

  function params() {
    const q = new URLSearchParams();
    if (set) {
      q.set('dataset', set.repo);
      if (set.rev !== 'main') q.set('revision', set.rev);
      if (current) q.set('file', current); else if (set.dir) q.set('folder', set.dir);
    }
    return q.toString().replace(/%2F/g, '/');
  }
  function share() {        // l'indirizzo segue il dataset aperto: dentro lo Space lo aggiorna la pagina di Hugging Face
    const q = params();
    try { history.replaceState(null, '', '?' + q); } catch { /* aperta dal disco: si puo' comunque copiare il link */ }
    if (parent !== window) parent.postMessage({ queryString: q }, HUB);
  }
  const link = () => (/\.hf\.space$/.test(location.hostname) ? SPACE : location.href.split(/[?#]/)[0]) + '?' + params();

  addEventListener('DOMContentLoaded', () => {
    $('hf-testo').placeholder = 'openai/gsm8k';
    $('hf-form').onsubmit = e => { e.preventDefault(); search($('hf-testo').value); };
    $('hf-annulla').onclick = () => task && task.abort();
    $('hf-link').onclick = async () => {
      const url = link();
      try { await navigator.clipboard.writeText(url); say(T.copied); } catch { say(`${T.copy} ${url}`); }
    };
    $('hf-lingua').onclick = () => {        // ricarica nell'altra lingua, con lo stesso dataset; se ci sono correzioni il browser chiede conferma
      const to = IT ? 'en' : 'it';
      try { localStorage.setItem('lang', to); } catch { /* vale comunque per questa visita */ }
      location.search = '?' + [params(), 'lang=' + to].filter(Boolean).join('&');
    };
    const dataset = query.get('dataset');
    if (!dataset) return;
    $('hf-testo').value = dataset;
    const path = query.get('file') || query.get('folder'), rev = query.get('revision');
    // hf.js parte prima di host.js: si aspetta che anche lui abbia preparato la pagina
    setTimeout(() => search(path || rev ? `datasets/${dataset}/tree/${encodeURIComponent(rev || 'main')}/${escape(path || '')}` : dataset));
  });
})();
