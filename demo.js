// Griglia dimostrativa: riproduce le regole di modifica di Parquet Edit. Non invia né conserva dati.
(() => {
  const en = document.documentElement.lang === "en";
  const t = (it, eng) => (en ? eng : it);
  const cols = [
    { name: t("cliente", "customer"), type: t("testo", "text") },
    { name: t("data", "date"), type: t("data", "date"), num: true },
    { name: t("importo", "amount"), type: t("decimale, 2 cifre", "decimal, 2 digits"), num: true },
    { name: t("pagato", "paid"), type: t("booleano", "boolean") },
    { name: t("note", "notes"), type: t("testo", "text") },
  ];
  const rows = [
    ["Libreria Aterno", "2026-11-03", "128.40", "true", null],
    ["Studio Marsica", "2026-11-05", "2450.00", "false", t("saldo a dicembre", "balance due in December")],
    ["Forno Colle", "2026-11-09", "36.75", "true", null],
    ["Officina Sirente", "2026-11-12", "890.10", "false", null],
    ["Vivaio Majella", "2026-11-18", null, "true", t("da verificare", "to be checked")],
  ];
  const saved = rows.map((r) => [...r]);
  const history = [];
  const $ = (id) => document.getElementById(id);
  const grid = $("grid"), status = $("status");

  function parse(text, c) {
    const s = text.trim();
    if (c === 0 || c === 4) return { v: text };
    if (s === "" || s.toUpperCase() === "NULL") return { v: null };
    if (c === 1) {
      const it = s.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/), iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      let [y, m, d] = it ? [it[3], it[2], it[1]] : iso ? iso.slice(1) : [];
      // in inglese l'ordine giorno/mese non si indovina, come nell'app
      if (en && it && !s.includes(".") && +d <= 12) {
        if (+m <= 12 && +d !== +m) return { e: `“${s}” is ambiguous: day/month or month/day? Example: 2026-12-31` };
        [m, d] = [d, m];
      }
      const when = new Date(Date.UTC(+y, m - 1, +d));
      if (y && when.getUTCMonth() === m - 1 && when.getUTCDate() === +d)
        return { v: `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` };
      return { e: t(`«${s}» non è una data. Esempio: 2026-12-31 oppure 31/12/2026`, `“${s}” is not a date. Example: 2026-12-31`) };
    }
    if (c === 2) {
      const n = !en ? s.replace(",", ".") : /^[-+]?\d{1,3}(,\d{3})+(\.\d*)?$/.test(s) ? s.replaceAll(",", "") : s;
      if (/^[-+]?\d{1,8}(\.\d{1,2})?$/.test(n)) return { v: Number(n).toFixed(2) };
      return { e: t(`«${s}» non è un numero valido per questa colonna. Esempio: 123,45`, `“${s}” is not a valid number for this column. Example: 123.45`) };
    }
    const low = s.toLowerCase();
    if (["true", "1", "si", "sì", "vero", "yes"].includes(low)) return { v: "true" };
    if (["false", "0", "no", "falso"].includes(low)) return { v: "false" };
    return { e: t(`«${s}» non è un booleano. Esempio: true / false, sì / no`, `“${s}” is not a boolean. Example: true / false, yes / no`) };
  }

  function say(text, bad) {
    status.textContent = text;
    status.classList.toggle("bad", !!bad);
  }

  function paint(r, c) {
    const td = grid.tBodies[0].rows[r].cells[c + 1], v = rows[r][c];
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = v === null ? "NULL" : v || "\u00a0";
    b.classList.toggle("null", v === null);
    b.setAttribute("aria-label", `${cols[c].name}, ${t("riga", "row")} ${r + 1}: ${v === null ? "NULL" : v || t("vuoto", "empty")}. ${t("Modifica", "Edit")}`);
    b.addEventListener("click", () => edit(r, c));
    td.replaceChildren(b);
    td.classList.toggle("edited", v !== saved[r][c]);
    return b;
  }

  function refresh() {
    const dirty = rows.some((r, i) => r.some((v, j) => v !== saved[i][j]));
    $("undo").disabled = !history.length;
    $("save").disabled = !dirty;
    $("file").textContent = t("ordini", "orders") + ".parquet" + (dirty ? " *" : "");
  }

  function edit(r, c) {
    const td = grid.tBodies[0].rows[r].cells[c + 1], old = rows[r][c], input = document.createElement("input");
    let done = false;
    input.value = old ?? "";
    input.setAttribute("aria-label", `${cols[c].name}, ${t("riga", "row")} ${r + 1}`);
    input.setAttribute("aria-describedby", "status");
    input.autocomplete = "off";
    td.replaceChildren(input);
    input.focus();
    input.select();

    function finish(keep, focusRow) {
      if (done) return true;
      if (keep && !(old === null && input.value === "")) {
        const p = parse(input.value, c);
        if (p.e) {
          input.setAttribute("aria-invalid", "true");
          say(p.e, true);
          return false;
        }
        if (p.v !== old) {
          history.push([r, c, old]);
          rows[r][c] = p.v;
          say(t(`Modificata «${cols[c].name}», riga ${r + 1}. Salva per confermare, Annulla per tornare indietro.`,
            `Changed “${cols[c].name}”, row ${r + 1}. Save to confirm, Undo to go back.`));
        } else say(t("Nessuna modifica.", "No changes."));
      } else say(t("Clicca una cella e scrivi. Invio conferma, Esc annulla.", "Click a cell and type. Enter confirms, Esc cancels."));
      done = true;
      const b = paint(r, c);
      refresh();
      if (focusRow !== undefined) (focusRow === r ? b : grid.tBodies[0].rows[focusRow].cells[c + 1].firstChild).focus();
      return true;
    }
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); finish(true, Math.min(r + 1, rows.length - 1)); }
      if (e.key === "Escape") { e.preventDefault(); finish(false, r); }
    });
    // uscendo con un valore non valido si ripristina il precedente, lasciando visibile il motivo
    input.addEventListener("blur", () => {
      if (!done && !finish(true)) { done = true; paint(r, c); refresh(); }
    });
  }

  const head = grid.createTHead().insertRow();
  const corner = document.createElement("th");
  corner.innerHTML = '<span style="position:absolute;clip-path:inset(50%)">' + t("Riga", "Row") + "</span>";
  head.append(corner);
  for (const c of cols) {
    const th = document.createElement("th"), small = document.createElement("small");
    th.scope = "col";
    if (c.num) th.className = "num";
    small.textContent = c.type;
    th.append(c.name, small);
    head.append(th);
  }
  const body = grid.createTBody();
  rows.forEach((row, r) => {
    const tr = body.insertRow(), n = document.createElement("th");
    n.scope = "row";
    n.textContent = r + 1;
    tr.append(n);
    cols.forEach((c) => { tr.insertCell().className = c.num ? "num" : ""; });
    row.forEach((_, c) => paint(r, c));
  });

  $("undo").addEventListener("click", () => {
    const h = history.pop();
    if (!h) return;
    rows[h[0]][h[1]] = h[2];
    const b = paint(h[0], h[1]);
    refresh();
    b.focus();
    say(t(`Annullata la modifica a «${cols[h[1]].name}», riga ${h[0] + 1}.`, `Undid the change to “${cols[h[1]].name}”, row ${h[0] + 1}.`));
  });
  $("save").addEventListener("click", () => {
    rows.forEach((r, i) => r.forEach((v, j) => { saved[i][j] = v; }));
    rows.forEach((r, i) => r.forEach((_, j) => paint(i, j)));
    refresh();
    say(t("Salvato. Qui è solo una prova; nell'app la versione precedente resterebbe come .bak.",
      "Saved. This is only a demo; in the app the previous version would be kept as .bak."));
  });
})();
