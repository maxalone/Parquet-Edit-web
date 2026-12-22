# Parquet Edit, sito web

Sito statico di [Parquet Edit](https://github.com/maxalone/Parquet-Edit), pubblicato su `parquetedit.tangram.page`. Nessuna build: i file si pubblicano così come sono.

Le pagine italiane sono nella radice, quelle inglesi in `en/`. `lang.js` apre alla prima visita la lingua del browser; il link in alto la cambia e la scelta viene ricordata. Ogni modifica ai testi va fatta in entrambe le lingue.

## Pubblicazione della 1.3.0

Il sito contiene già i link definitivi. Prima di pubblicarlo devono esistere:

1. la pagina del Microsoft Store (app approvata): https://apps.microsoft.com/detail/9N03N290FCQT
2. la release `v1.3.0` su GitHub con il file `ParquetEdit-1.3.0-x86_64.AppImage`.

A ogni versione nuova aggiornare in `index.html` e `en/index.html`: il link dell'AppImage, i comandi, la dimensione del file e la sezione delle novità. `platform.js` evidenzia il pulsante del sistema di chi visita.

I numeri della sezione sullo spazio sono misurati importando i tre CSV pubblici con Parquet Edit 1.3.0 il 22 dicembre 2026 e salvandoli con Snappy.

Font: Schibsted Grotesk, licenza SIL OFL (`fonts/OFL.txt`).

Statistiche: Matomo (sito 3) in tutte le pagine, senza cookie. Se cambia la configurazione, aggiornare `privacy.html` e `en/privacy.html`.
