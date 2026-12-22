// Mette in evidenza il pacchetto per il sistema di chi visita. Senza script restano due pulsanti uguali.
(() => {
  const ua = navigator.userAgent;
  const os = /Android|iPhone|iPad|CrOS/i.test(ua) ? "" : /Windows/i.test(ua) ? "windows" : /Linux|X11/i.test(ua) ? "linux" : "";
  if (os) document.documentElement.dataset.os = os;
})();
