"""Prepara i file della versione nel browser (cartella browser/). Serve solo quando cambia il plugin o Pyodide.

Uso: python tools/browser.py <cartella del plugin> <cartella di Pyodide completo, dalla release su GitHub>
Il Python che lo esegue deve avere pyarrow e numpy: le risposte dell'esempio le scrive il motore vero.
"""
import gzip
import hashlib
import io
import json
import pathlib
import re
import struct
import sys
import zipfile

plugin, pyodide = map(pathlib.Path, sys.argv[1:3])
out = pathlib.Path(__file__).parents[1] / "browser"
VERSION = json.loads((plugin / "package.json").read_text("utf-8"))["version"]
PYODIDE = json.loads((pyodide / "package.json").read_text("utf-8"))["version"]
USED = ("numpy", "pyarrow", "tzdata", "pyodide-unix-timezones")
# parti dei pacchetti che servono solo a compilare o a provare, o formati che qui non si usano
SKIP = re.compile(r"(^|/)(tests?|include|src|f2py)/|\.(pyi|pyx|pxi|pxd|h|hpp|lib)$|^pyarrow/(_flight|_orc|_dataset_orc|_substrait|_pyarrow_cpp_tests)\b")


def pack(files: dict) -> bytes:
    zipped = {n: gzip.compress(b, 9, mtime=0) for n, b in files.items()}
    index = json.dumps([[n, len(z)] for n, z in zipped.items()]).encode()
    return struct.pack("<I", len(index)) + index + b"".join(zipped.values())


def store(entries) -> bytes:
    """Uno zip senza compressione: comprime meglio pack, tutto insieme."""
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_STORED) as z:
        for name, data in entries:
            z.writestr(zipfile.ZipInfo(name), data)
    return buf.getvalue()


def runtime() -> bytes:
    lock = json.loads((pyodide / "pyodide-lock.json").read_text("utf-8"))
    lock["packages"] = {k: lock["packages"][k] for k in USED}
    lock["packages"]["pyarrow"]["depends"] = [k for k in USED if k != "pyarrow"]        # senza pandas, che il motore non usa
    files = {}
    for p in lock["packages"].values():
        with zipfile.ZipFile(pyodide / p["file_name"]) as z:
            data = store((n, z.read(n)) for n in z.namelist() if not n.endswith("/") and not SKIP.search(n))
        files[p["file_name"]], p["sha256"] = data, hashlib.sha256(data).hexdigest()
    files["pyodide-lock.json"] = json.dumps(lock).encode()
    with zipfile.ZipFile(pyodide / "python_stdlib.zip") as z:
        files["python_stdlib.zip"] = store((n, z.read(n)) for n in z.namelist() if not n.endswith("/"))
    for n in ("pyodide.asm.mjs", "pyodide.asm.wasm", "pyodide.mjs"):
        files[n] = (pyodide / n).read_bytes()
    # il modulo principale arriva dalla memoria invece che da un indirizzo
    old = b"(await O(t)).default"
    assert files["pyodide.mjs"].count(old) == 1
    files["pyodide.mjs"] = files["pyodide.mjs"].replace(old, b"(await O(globalThis.__asm||t)).default")
    return pack(files)


def checks() -> bytes:
    engine = plugin / "engine"
    files = [(str(f.relative_to(engine).as_posix()), f.read_bytes()) for f in sorted(engine.rglob("*.py"))]
    return pack({"engine.zip": store(files), "glue.py": (out / "glue.py").read_bytes()})


def example(lang: str) -> dict:
    """Le risposte del motore per l'esempio, con le stesse chiamate che fa view.js."""
    import docs
    import texts
    from pqedit import i18n
    path = out / f"example-{lang}.jsonl"
    i18n.set_language(lang)
    doc, answers = docs.open_doc(str(path)), {}

    def ask(method, params):
        answers[json.dumps([method, params], ensure_ascii=False, separators=(",", ":"))] = r = getattr(doc, method)(**params)
        return r
    everything = doc.state("", 300)
    for kind, _, _, _, some, _ in everything["kinds"]:
        if some:
            ask("state", {"kind": kind, "limit": 300})
    ask("guide", {})
    for i in everything["issues"]:
        view = ask("conversation", {k: i[k] for k in ("row", "key", "code", "detail", "find", "message")})
        if view["propose"] and view.get("messages"):
            ask("propose", {"key": i["key"], "draft": [{"raw": m["raw"], "sharegpt": m["sharegpt"]} for m in view["messages"]],
                            **{k: i[k] for k in ("code", "detail", "find", "message")}})
    return {"name": {"it": "esempio.jsonl", "en": "example.jsonl"}[lang], "text": path.read_bytes().decode("utf-8"),
            "version": VERSION, "strings": texts.strings(), "answers": answers}


def scoped(css: str) -> str:
    """view.css del plugin, valido solo dentro #app."""
    for old, new in (("html, body, #app { height: 100%; margin: 0; }\n", ""), ("body { color", "& { color"), ("#app { display", "& { display")):
        assert css.count(old) == 1, old
        css = css.replace(old, new)
    return "/* Generato da tools/browser.py: e' view.css del plugin, limitato a #app */\n#app {\n" + css + "}\n"


sys.path.insert(0, str(plugin / "engine"))
for old in out.glob("*.bin"):
    old.unlink()
(out / f"runtime-{PYODIDE}.bin").write_bytes(runtime())
(out / f"checks-{VERSION}.bin").write_bytes(checks())
for lang in ("it", "en"):
    (out / f"example-{lang}.json").write_text(json.dumps(example(lang), ensure_ascii=False), "utf-8")
(out / "view.js").write_bytes((plugin / "media" / "view.js").read_bytes())
(out / "view.css").write_text(scoped((plugin / "media" / "view.css").read_text("utf-8")), "utf-8")
host = (out / "host.js").read_text("utf-8")
for name in (f"runtime-{PYODIDE}.bin", f"checks-{VERSION}.bin"):
    assert f"'{name}'" in host, f"host.js deve chiedere {name}"
    print(name, (out / name).stat().st_size)
