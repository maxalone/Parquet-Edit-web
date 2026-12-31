"""Prepara lo Space per Hugging Face dai file di space/ e browser/. Non pubblica niente.

Uso: python tools/space.py <cartella di uscita>
Scrive <uscita>/space/, la cartella da caricare, e <uscita>/prova.html, la stessa pagina in un file solo da aprire dal disco.
"""
import base64
import pathlib
import re
import shutil
import sys

site, out = pathlib.Path(__file__).parents[1], pathlib.Path(sys.argv[1])
space = out / "space"
shutil.rmtree(space, ignore_errors=True)
shutil.copytree(site / "browser", space / "browser", ignore=shutil.ignore_patterns("stats.js", "example-*.jsonl"))
for source, target in (("space/page.html", "index.html"), ("space/hf.js", "hf.js"), ("space/hf.css", "hf.css"), ("space/README.md", "README.md"),
                       ("style.css", "style.css"), ("favicon.ico", "favicon.ico"), ("img/icon.png", "img/icon.png"),
                       ("fonts/schibsted-grotesk.woff2", "fonts/schibsted-grotesk.woff2"), ("fonts/OFL.txt", "fonts/OFL.txt")):
    (space / target).parent.mkdir(parents=True, exist_ok=True)
    shutil.copy(site / source, space / target)


def data(name: str, kind: str) -> str:
    return f"data:{kind};base64," + base64.b64encode((space / name).read_bytes()).decode()


index = space / "index.html"
page, removed = re.subn(r'<!-- solo per la copia[^\n]*\n<meta name="robots"[^\n]*\n', "", index.read_text("utf-8"))
assert removed == 1
index.write_text(page, "utf-8")
used = [p.relative_to(space / "browser").as_posix() for p in sorted((space / "browser").iterdir()) if p.suffix in (".bin", ".json") or p.name == "worker.js"]
embedded = "".join(f'<script type="text/plain" id="emb-{n}">{base64.b64encode((space / "browser" / n).read_bytes()).decode()}</script>\n' for n in used)
embedded += "<script>window.EMBEDDED=n=>Uint8Array.from(atob(document.getElementById('emb-'+n).textContent),c=>c.charCodeAt(0))</script>\n"


def script(m) -> str:
    code = (space / m[1]).read_text("utf-8")
    assert "</script" not in code
    return f"<script{m[2]}>{code}</script>"


def style(m) -> str:
    css = (space / m[1]).read_text("utf-8").replace("fonts/schibsted-grotesk.woff2", data("fonts/schibsted-grotesk.woff2", "font/woff2"))
    return f"<style>{css}</style>"


for old, new in (("script-src 'self'", "script-src 'unsafe-inline'"), ("style-src 'self'", "style-src 'unsafe-inline'"), ("font-src 'self'", "font-src data:"),
                 ("img-src 'self'", "img-src data:"), ("connect-src 'self' ", "connect-src "), ('<script src="browser/host.js"', embedded + '<script src="browser/host.js"'),
                 ("img/icon.png", data("img/icon.png", "image/png")), ("favicon.ico", data("favicon.ico", "image/x-icon")),
                 ("browser/LICENSES.txt", "https://parquetedit.tangram.page/browser/LICENSES.txt")):
    assert page.count(old) == 1, old
    page = page.replace(old, new)
page = re.sub(r'<link rel="stylesheet" href="([^"]+)">', style, page)
page = re.sub(r'<script src="([^"]+)"([^>]*)></script>', script, page)
(out / "prova.html").write_text(page, "utf-8")
print(sum(f.stat().st_size for f in space.rglob("*") if f.is_file()), (out / "prova.html").stat().st_size)
