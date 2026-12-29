(() => {
  // Il badge del Microsoft Store non e' un link: senza questo Matomo non conterebbe chi scarica per Windows.
  // Se lo script di Microsoft non si carica, al suo posto resta il link normale, che Matomo conta da solo.
  const count = (e) => {
    const badge = e.target.closest && e.target.closest("ms-store-badge");
    if (!badge || !badge.shadowRoot || (e.type === "keydown" && e.key !== "Enter" && e.key !== " ")) return;
    (window._paq = window._paq || []).push(["trackLink", "https://apps.microsoft.com/detail/9N03N290FCQT", "link"]);
  };
  document.addEventListener("click", count);
  document.addEventListener("keydown", count);
})();
