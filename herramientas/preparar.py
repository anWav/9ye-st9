"""Abyss: prepara los programas de apps/ para publicarlos en Cloudflare Pages.

Uso:  python3 _escritorio/9ye-st9/herramientas/preparar.py [carpeta de Abyss]
(si no se da la carpeta, usa la carpeta Abyss donde está guardado 9ye-st9)
- Comprime cada programa (.wasm) y lo parte en pedazos de 20 MB (<nombre>.gz.000, …) con una
  lista <nombre>.partes; los .wasm completos se quedan en tu carpeta para Live Server, pero no se
  suben (ver .gitignore).
- Agrega apps/cargador.js a la página de cada programa y quita la precarga del .wasm completo.
Se puede correr las veces que quieras: rehace los pedazos de los programas que cambiaron.
"""
import gzip
import hashlib
import pathlib
import re
import sys

RAIZ = pathlib.Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parents[3]
APPS = RAIZ / "apps"
PEDAZO = 20 * 1024 * 1024
LIMITE = 5 * 1024 * 1024  # los .wasm más chicos que esto (el worker de Octoking) se suben tal cual
SCRIPT = '<script src="../cargador.js"></script>'


def partir(wasm: pathlib.Path) -> None:
    huella = hashlib.sha256(wasm.read_bytes()).hexdigest()
    marca = wasm.with_name(wasm.name + ".huella")
    if marca.exists() and marca.read_text().strip() == huella:
        return  # ya está partido y no cambió
    for viejo in wasm.parent.glob(wasm.name + ".gz.*"):
        viejo.unlink()
    datos = gzip.compress(wasm.read_bytes(), compresslevel=9, mtime=0)
    total = 0
    for i in range(0, len(datos), PEDAZO):
        wasm.with_name(f"{wasm.name}.gz.{total:03d}").write_bytes(datos[i : i + PEDAZO])
        total += 1
    wasm.with_name(wasm.name + ".partes").write_text(f"{total}\n")
    marca.write_text(huella + "\n")
    print(f"{wasm.relative_to(RAIZ)}: {wasm.stat().st_size / 1e6:.0f} MB -> {total} pedazo(s), {len(datos) / 1e6:.0f} MB")


def pagina(index: pathlib.Path) -> None:
    html = index.read_text(encoding="utf-8")
    nuevo = html
    if SCRIPT not in nuevo:
        nuevo = re.sub(r"(<head[^>]*>)", lambda m: m.group(1) + "\n  " + SCRIPT, nuevo, count=1)
    # Precarga del .wasm completo (Trunk): en Cloudflare ese archivo no existe.
    nuevo = re.sub(r'<link rel="preload" href="[^"]*_bg\.wasm"[^>]*>', "", nuevo)
    if nuevo != html:
        index.write_text(nuevo, encoding="utf-8")
        print(f"{index.relative_to(RAIZ)}: cargador agregado")


def worker(js: pathlib.Path) -> None:
    texto = js.read_text(encoding="utf-8")
    linea = 'import "../cargador.js";'
    if linea not in texto and re.search(r"^import ", texto, re.M):
        js.write_text(linea + "\n" + texto, encoding="utf-8")
        print(f"{js.relative_to(RAIZ)}: cargador agregado")


for carpeta in sorted(p for p in APPS.iterdir() if p.is_dir() and p.name != "fuentes"):
    for wasm in carpeta.glob("*.wasm"):
        if wasm.stat().st_size > LIMITE:
            partir(wasm)
    if (carpeta / "index.html").exists():
        pagina(carpeta / "index.html")
    if (carpeta / "worker.js").exists():
        worker(carpeta / "worker.js")
print("Listo.")
