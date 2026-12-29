// Conta le visite e tre azioni con Matomo (sito 3, senza cookie), senza caricare matomo.js: in questa pagina,
// dove si aprono i file di chi visita, gira solo codice di questo sito.
// Si inviano soltanto le parole scritte in WORDS: mai nomi, contenuti o numeri che riguardano il file.
// Passa da un'immagine perche' la regola di sicurezza della pagina non lasci al motore, che gira nel worker, modo di inviare nulla.
(() => {
  const WORDS = { action: ['File aperto', 'File corretto scaricato', 'Report scaricato'], name: ['parquet', 'jsonl', 'esempio'] };
  const live = location.hostname === 'parquetedit.tangram.page';     // non conta le prove in locale
  // gli stessi dati tecnici che manda matomo.js, cosi' chi arriva dalla home risulta la stessa visita
  const types = { pdf: 'application/pdf', qt: 'video/quicktime', realp: 'audio/x-pn-realaudio-plugin', wma: 'application/x-mplayer2', fla: 'application/x-shockwave-flash', java: 'application/x-java-vm', ag: 'application/x-silverlight' };
  const technical = (async () => {
    const out = { cookie: navigator.cookieEnabled ? 1 : 0, res: `${screen.width}x${screen.height}` }, mime = navigator.mimeTypes, ua = navigator.userAgentData;
    if (mime && mime.length) for (const k in types) out[k] = mime[types[k]] && mime[types[k]].enabledPlugin ? 1 : 0;
    if (ua && ua.getHighEntropyValues) {
      try {
        const v = await ua.getHighEntropyValues(['brands', 'model', 'platform', 'platformVersion', 'uaFullVersion', 'fullVersionList', 'formFactors']);
        if (v.fullVersionList) { delete v.brands; delete v.uaFullVersion; }
        out.uadata = JSON.stringify(v);
      } catch { /* si conta comunque */ }
    }
    return out;
  })();
  async function send(what) {
    if (!live) return;
    const now = new Date(), data = {
      ...what, idsite: 3, rec: 1, rand: Math.random().toString().slice(2, 8), h: now.getHours(), m: now.getMinutes(), s: now.getSeconds(),
      url: location.href.split('#')[0], ...(document.referrer && { urlref: document.referrer }), ...await technical,
    };
    new Image().src = 'https://sg-matomo.azurewebsites.net/matomo.php?' + new URLSearchParams(data);
  }
  window.count = (action, name) => {
    if (WORDS.action.includes(action) && WORDS.name.includes(name)) send({ e_c: 'Versione nel browser', e_a: action, e_n: name, ca: 1 });
  };
  addEventListener('load', () => send({ action_name: document.title }));     // dopo l'eventuale cambio di lingua di lang.js
})();
