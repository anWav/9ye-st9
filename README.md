# 9ye-st9

Código de **Abyss Suite** (el lanzador de escritorio de Abyss) y las versiones de Windows de sus programas.

- `suite/`: el lanzador (Rust + WebView2). Muestra `suite.html` de la página (o la copia
  de `suite/sitio/` sin internet) y lee la lista de programas
  (`https://abyss-cv5.pages.dev/suite/catalogo.json`) e instala, abre, actualiza y desinstala
  cada programa en `%LOCALAPPDATA%\Abyss`.
- `respaldo/`: los cambios de Abyss sobre cada programa base de storytold (nombres, logos,
  colores, español, sin Help ni enlaces de ArtCraft), como parches sobre el commit indicado en
  `respaldo/BASES.txt`. Sirven para volver a compilar o actualizar los programas.
- `herramientas/`: scripts que se corren desde la carpeta Abyss:
  - `preparar.py`: comprime y parte los `.wasm` de `apps/` para Cloudflare Pages (correrlo
    antes de cada `git push` de la página si cambió algún programa).
  - `sincronizar-sitio.py`: copia `suite.html` y lo que usa a `suite/sitio/` (correrlo antes
    de compilar la suite).
- **Releases**: cada programa de Windows se publica como un Release con la etiqueta
  `<programa>-v<versión>` (por ejemplo `pholfing-v0.1.0`) y un `.zip` adjunto.

## Solo con cuenta (pase)
Los programas no se abren solos: Abyss Suite le pide a la página (`/api/pase`) un pase firmado
—solo con la sesión abierta— y abre el programa con él en la variable `ABYSS_PASE`. Cada programa
lo revisa al arrancar con `respaldo/abyss_pase.rs` (ya incluido en los parches); si se abre el
`.exe` directo, avisa que se abre desde Abyss Suite y se cierra. La llave privada que firma los
pases es el Secret `ABYSS_LLAVE_PASES` de Cloudflare; la pública está dentro de `abyss_pase.rs`.
Si se cambia la llave, hay que volver a compilar los 9 programas.

Los accesos directos del menú Inicio abren `Abyss.exe --abrir <programa>`.

## Versiones
Van por fecha: `año.mes.número` (por ejemplo `26.12.1` = 2026, diciembre, primera versión del
mes; la siguiente de ese mes es `26.12.2`). Abyss Suite y cada programa llevan la suya. Lo que se
instaló como `0.1.0` cuenta como `26.12.1` (ver `VERSIONES_VIEJAS` en `js/suite.js` de la página).

## Publicar una versión nueva de un programa
1. Crear un Release en GitHub con la etiqueta `<programa>-v<versión>` y adjuntar el `.zip`.
2. Partir el `.zip` en pedazos de 20 MB en `suite/descargas/` de la página
   (`<programa>-<versión>-windows.zip.000`, `.001`…): Abyss Suite descarga primero de ahí y usa
   GitHub solo si falla.
3. Poner en `suite/catalogo.json` de la página la versión, el enlace del `.zip` (`url`), el de los
   pedazos (`espejo`) y cuántos son (`partes`), su tamaño y su SHA-256, y subir la página
   (`git push`). Abyss Suite mostrará **Actualizar** a todos.

## Compilar Abyss Suite
Desde `suite/`: `cargo build --release --target x86_64-pc-windows-gnu` (o `x86_64-pc-windows-msvc`
en Windows). Sale un solo `Abyss.exe`: `parches/webview2-com-sys` hace que
`WebView2Loader.dll` vaya dentro del programa y se cargue al abrirlo.

## Publicar una versión nueva de Abyss Suite
Copiar `Abyss.exe` a `suite/` en la página, subir su versión en `catalogo.json` y hacer
`git push`. La suite se actualiza sola.

Basado en programas de [storytold](https://github.com/storytold) (licencia MIT o Apache-2.0).
