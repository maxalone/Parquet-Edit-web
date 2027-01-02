// Alla prima visita apre la lingua del browser; la scelta fatta con il link in alto ha sempre la precedenza.
(() => {
  const page = document.documentElement.lang, key = "lang";
  let choice = null;
  try { choice = localStorage.getItem(key); } catch { /* archivio non disponibile */ }
  const first = (navigator.languages && navigator.languages[0]) || navigator.language || "";
  const want = choice || (/^it\b/i.test(first) ? "it" : "en");
  const bot = /bot|google-inspectiontool|googleother|crawl|spider|slurp|preview|facebookexternalhit|lighthouse/i.test(navigator.userAgent);
  // solo dalle pagine italiane (l'indirizzo principale): un link esplicito a /en/ resta in inglese
  if (page === "it" && want === "en" && !bot) {
    const file = location.pathname.split("/").pop();
    location.replace("en/" + file + location.search + location.hash);
  }
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest("a[data-lang]");
    if (a) try { localStorage.setItem(key, a.dataset.lang); } catch { /* si naviga comunque */ }
  });
})();
