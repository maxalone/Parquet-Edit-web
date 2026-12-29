// Gira in un Web Worker creato da host.js: Pyodide, PyArrow e gli stessi controlli del plugin per VS Code.
// Non fa richieste di rete: riceve dalla pagina il motore e i file scelti.
let py, handle;

async function unpack(bytes) {      // formato scritto da tools/browser.py: lunghezza dell'indice, indice JSON, file compressi
  const size = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true);
  const index = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + size)));
  const out = {};
  let at = 4 + size;
  for (const [name, length] of index) {
    const piece = new Response(bytes.subarray(at, at + length)).body.pipeThrough(new DecompressionStream('gzip'));
    out[name] = new Uint8Array(await new Response(piece).arrayBuffer());
    at += length;
  }
  return out;
}

async function boot(runtime, checks) {
  const files = { ...await unpack(runtime), ...await unpack(checks) };
  const base = 'https://locale.invalid/';       // indirizzo finto: ogni richiesta di Pyodide riceve i file gia' in memoria
  self.fetch = async u => {
    const name = String(u.url || u).split('/').pop();
    if (!files[name]) throw new TypeError('not in the engine: ' + name);
    return new Response(files[name], { headers: { 'Content-Type': name.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream' } });
  };
  const url = n => URL.createObjectURL(new Blob([files[n]], { type: 'text/javascript' }));
  self.__asm = url('pyodide.asm.mjs');
  const { loadPyodide } = await import(url('pyodide.mjs'));
  const text = n => new TextDecoder().decode(files[n]);
  py = await loadPyodide({ indexURL: base, stdLibURL: base + 'python_stdlib.zip', lockFileContents: text('pyodide-lock.json'), packageBaseUrl: base });
  await py.loadPackage(['numpy', 'pyarrow', 'tzdata'], { messageCallback() { } });
  py.unpackArchive(files['engine.zip'], 'zip', { extractDir: '/engine' });
  self.report = n => postMessage({ progress: n });
  handle = py.runPython(text('glue.py'));
}

function mount(dir, file) {     // il file si legge a pezzi dal disco, senza copiarlo prima in memoria
  const { FS } = py;
  if (FS.analyzePath(dir).exists) FS.unmount(dir); else FS.mkdir(dir);
  FS.mount(FS.filesystems.WORKERFS, { files: [file] }, dir);
  return `${dir}/${file.name}`;
}

onmessage = async ({ data: m }) => {
  try {
    if (m.runtime) {
      await boot(m.runtime, m.checks);
      postMessage({ id: m.id, result: true });
      return;
    }
    const params = { ...m.params };
    if (m.method === 'open') handle('close', '{}');
    if (m.file) params.path = mount(m.method === 'open' ? '/aperto' : '/confronto', m.file);
    const r = JSON.parse(handle(m.method, JSON.stringify(params)));
    if (m.method === 'export' && r.error === undefined) {
      const bytes = py.FS.readFile(r.result);       // la copia resta nella memoria della pagina: serve al report
      postMessage({ id: m.id, result: bytes }, [bytes.buffer]);
    } else postMessage({ id: m.id, ...r });
  } catch (e) { postMessage({ id: m.id, error: String(e && e.message || e), code: 'crashed' }); }
};
