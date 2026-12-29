"""Tra la pagina e il motore: le stesse chiamate di server.py del plugin, piu' export, che scrive la copia da scaricare."""
import gc
import importlib.util
import json
import os
import shutil
import sys

# PyArrow legge i fusi orari dal disco, come su Linux
shutil.copytree(os.path.join(os.path.dirname(importlib.util.find_spec("tzdata").origin), "zoneinfo"),
                "/usr/share/zoneinfo", dirs_exist_ok=True)
sys.path.insert(0, "/engine")
import docs                                         # noqa: E402
import server                                       # noqa: E402
import texts                                        # noqa: E402
from js import report as tell                               # noqa: E402
from pqedit import safety                          # noqa: E402
from pqedit.core import EditorError, ParseError     # noqa: E402

# Misurato: con questo valore si ferma un Parquet che, senza compressione, supera i 270 MB circa. Il limite sul peso
# del file (100 MB) e' in host.js.
docs.memory_left = lambda: 1536 * 1024 ** 2


class Web(server.Server):
    def progress(self, i, n):
        tell(round(100 * i / max(n, 1)))

    def handle(self, method, p):
        if method == "close":
            self.doc = None
            shutil.rmtree("/uscita", ignore_errors=True)
            gc.collect()
            return None
        if method == "export":
            # L'originale resta dov'e', in sola lettura: il report lo confronta con la copia che si scarica.
            os.makedirs("/uscita/nuova", exist_ok=True)
            new, out = "/uscita/nuova/" + p["name"], "/uscita/" + p["name"]
            self.doc.save_as(new)
            os.replace(new, out)
            self.doc.path = out
            self.doc._adopt(out, safety.stamp(out))
            self.doc._saved()
            return out
        return super().handle(method, p)


web = Web(None)


def call(method, params):
    try:
        return json.dumps({"result": web.handle(method, json.loads(params))})
    except (docs.EngineError, EditorError, ParseError) as e:
        return json.dumps({"error": str(e), "code": getattr(e, "code", "")})
    except MemoryError:
        return json.dumps({"error": texts.t("no_memory"), "code": "memory"})
    except Exception as e:      # come server.py: il motore resta vivo, le modifiche sono qui
        return json.dumps({"error": f"{type(e).__name__}: {e}", "code": ""})


call
