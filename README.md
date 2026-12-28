# Parquet Edit, sito web

Sito statico di [Parquet Edit](https://github.com/maxalone/Parquet-Edit), pubblicato su `parquetedit.tangram.page`. Nessuna build: i file si pubblicano così come sono.

Le pagine italiane sono nella radice, quelle inglesi in `en/`. `lang.js` apre alla prima visita la lingua del browser; il link in alto la cambia e la scelta viene ricordata. Ogni modifica ai testi va fatta in entrambe le lingue.

## A ogni versione nuova

Prima di pubblicare il sito devono esistere la versione nel Microsoft Store (https://apps.microsoft.com/detail/9N03N290FCQT) e la release su GitHub con l'AppImage. Poi aggiornare, in italiano e in inglese:

1. `index.html`: link dell'AppImage, comandi, dimensione del file e sezione delle novità;
2. `changelog.html`: la versione nuova in cima alla parte dell'app, con data, modifiche e link alla release;
3. `privacy.html`, se cambia ciò che l'app o il sito fa con i dati.

App e plugin per VS Code hanno numerazioni e novità separate. Per una versione nuova del plugin, già pubblicata nei due cataloghi, aggiornare in italiano e in inglese: il numero sotto i due pulsanti e la sezione delle novità del plugin in `index.html`, la parte del plugin in `changelog.html` e, se serve, `privacy.html`.

`platform.js` evidenzia il pulsante del sistema di chi visita. Il pulsante per Windows è il badge ufficiale di Microsoft, caricato da get.microsoft.com; se non si carica resta il link normale allo Store.

I numeri della sezione sullo spazio sono misurati importando i tre CSV pubblici con Parquet Edit 1.3.0 il 22 dicembre 2026 e salvandoli con Snappy.

Font: Schibsted Grotesk, licenza SIL OFL (`fonts/OFL.txt`).

Statistiche: Matomo (sito 3) in tutte le pagine, senza cookie. Se cambia la configurazione, aggiornare `privacy.html` e `en/privacy.html`.
