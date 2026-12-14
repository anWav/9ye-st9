"""Copia a suite/sitio/ los archivos de la página que usa Abyss Suite sin internet.

Uso:  python3 _escritorio/9ye-st9/herramientas/sincronizar-sitio.py [carpeta de Abyss]
Correrlo después de cambiar suite.html, sus estilos, sus scripts o las imágenes de los
programas, y antes de compilar la suite.
"""
import pathlib
import shutil
import sys

AQUI = pathlib.Path(__file__).resolve().parents[1]
ABYSS = pathlib.Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else AQUI.parents[1]
SITIO = AQUI / "suite" / "sitio"

ARCHIVOS = [
    "suite.html",
    "css/web.css", "css/suite.css", "css/cuenta.css",
    "css/secciones/catalogo.css", "css/secciones/programa.css",
    "js/catalogo-programas.js", "js/plantilla-catalogo.js", "js/plantilla-programa.js",
    "js/suite.js", "js/warp-text.js", "js/cuenta.js",
]
CARPETAS = ["css/fuentes", "js/secciones/programas", "img/abyss", "img/programas"]


def main() -> None:
    for ruta in ARCHIVOS:
        destino = SITIO / ruta
        destino.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ABYSS / ruta, destino)
    for carpeta in CARPETAS:
        shutil.copytree(ABYSS / carpeta, SITIO / carpeta, dirs_exist_ok=True,
                        ignore=shutil.ignore_patterns("ilustracion.*"))
    total = sum(1 for f in SITIO.rglob("*") if f.is_file())
    print(f"suite/sitio: {total} archivos copiados desde {ABYSS}")


if __name__ == "__main__":
    main()
