# Parquet Edit, sito web

Sito statico di [Parquet Edit](https://github.com/maxalone/Parquet-Edit), pubblicato su `parquetedit.tangram.page`. Nessuna build: i file si pubblicano così come sono.

Le pagine italiane sono nella radice, quelle inglesi in `en/`. `lang.js` apre alla prima visita la lingua del browser; il link in alto la cambia e la scelta viene ricordata. Ogni modifica ai testi va fatta in entrambe le lingue.

## A ogni versione nuova

Prima di pubblicare il sito devono esistere la versione nel Microsoft Store (https://apps.microsoft.com/detail/9N03N290FCQT) e la release su GitHub con l'AppImage. Poi aggiornare, in italiano e in inglese:

1. `index.html`: link dell'AppImage, comandi, dimensione del file e sezione delle novità;
2. `changelog.html`: la versione nuova in cima alla parte dell'app, con data, modifiche e link alla release;
3. `privacy.html`, se cambia ciò che l'app o il sito fa con i dati.

App e plugin per VS Code hanno numerazioni e novità separate. Per una versione nuova del plugin, già pubblicata nei due cataloghi, aggiornare in italiano e in inglese: il numero sotto i due pulsanti e la sezione delle novità del plugin in `index.html`, la parte del plugin in `changelog.html` e, se serve, `privacy.html`.

L'estensione per JupyterLab ha una terza numerazione. Per una versione nuova, già pubblicata su PyPI, aggiornare in italiano e in inglese: il numero sotto il suo pulsante e la sua sezione in `index.html`, la sua parte in `changelog.html` e, se serve, `privacy.html`.

Il pulsante per Windows è il badge ufficiale di Microsoft, caricato da get.microsoft.com; se non si carica resta il link normale allo Store. `platform.js` ne conta i clic con Matomo.

I numeri della sezione sullo spazio sono misurati importando i tre CSV pubblici con Parquet Edit 1.3.0 il 22 dicembre 2026 e salvandoli con Snappy.

## Versione nel browser

`browser.html` e `en/browser.html` fanno girare il motore del plugin nel browser, con Pyodide e PyArrow. Il file di chi visita non lascia il suo computer: la regola di sicurezza in testa alla pagina permette di contattare solo questo sito e, come immagine, Matomo. Lì non va aggiunto il codice standard di Matomo né altro codice esterno: visite e azioni le conta `browser/stats.js`, che invia solo parole fisse.

In `browser/` sono scritti a mano `host.js`, `stats.js`, `worker.js`, `glue.py`, `page.css`, `LICENSES.txt` e gli esempi `example-*.jsonl`. Gli altri file li genera `tools/browser.py`, da rilanciare a ogni versione nuova del plugin, dopo `python vscode/build.py` nel repository dell'app; i nomi con la versione vanno aggiornati anche in `host.js`.

Prove in locale: `python -m http.server`, poi http://localhost:8000/browser.html.

## Space su Hugging Face

[MaxAlone/parquet-edit](https://huggingface.co/spaces/MaxAlone/parquet-edit) è la stessa pagina, con in più l'elenco dei file di un dataset pubblico. Ha il proprio testo in `space/` (`page.html`, `hf.js`, `hf.css`, `README.md`) e riusa `browser/`, senza `stats.js`: non conta le visite. `python tools/space.py <uscita>` scrive in `<uscita>/space` la cartella da caricare e in `<uscita>/prova.html` la stessa pagina in un file solo. Va ricaricato quando cambia `browser/`. La sua regola di sicurezza permette di contattare solo Hugging Face; se cambia, aggiornare `privacy.html` e `en/privacy.html`.

Loghi nella sezione «Scegli dove usarlo» (`img/logo-*`): solo quelli che il proprietario permette di usare, senza modifiche e salvati nel sito. Jupyter da jupyter/design, Hugging Face da huggingface.co/brand, Tux da garrett/Tux. Microsoft non permette di usare l'icona di VS Code per promuovere un'estensione né il logo di Windows senza licenza: lì ci sono icone nostre. `img/hero*.png` è un ritaglio di `img/plugin*.png`.

Motori di ricerca: `sitemap.xml` elenca le pagine nelle due lingue, da aggiornare quando se ne aggiunge o toglie una. In testa a `index.html` e `en/index.html` ci sono i dati strutturati (JSON-LD), senza numero di versione: la descrizione deve restare uguale a quella della pagina.

Font: Schibsted Grotesk, licenza SIL OFL (`fonts/OFL.txt`).

Statistiche: Matomo (sito 3) in tutte le pagine, senza cookie; in `browser.html` con `browser/stats.js`. Se cambia la configurazione, aggiornare `privacy.html` e `en/privacy.html`.
