# 9ye-st9

Código de **Abyss Suite** (el lanzador de escritorio de Abyss) y las versiones de Windows de sus programas.

- `suite/`: el lanzador (Rust + egui). Lee la lista de programas de la página
  (`https://abyss-cv5.pages.dev/suite/catalogo.json`) e instala, abre, actualiza y desinstala
  cada programa en `%LOCALAPPDATA%\Abyss`.
- `respaldo/`: los cambios de Abyss sobre cada programa base de storytold (nombres, logos,
  colores, español, sin Help ni enlaces de ArtCraft), como parches sobre el commit indicado en
  `respaldo/BASES.txt`. Sirven para volver a compilar o actualizar los programas.
- **Releases**: cada programa de Windows se publica como un Release con la etiqueta
  `<programa>-v<versión>` (por ejemplo `pholfing-v0.1.0`) y un `.zip` adjunto.

## Publicar una versión nueva de un programa
1. Crear un Release en GitHub con la etiqueta `<programa>-v<versión>` y adjuntar el `.zip`.
2. Poner en `suite/catalogo.json` de la página la versión, el enlace del `.zip`, su tamaño y su
   SHA-256, y subir la página (`git push`). Abyss Suite mostrará **Actualizar** a todos.

## Publicar una versión nueva de Abyss Suite
Copiar `AbyssSuite.exe` a `suite/` en la página, subir su versión en `catalogo.json` y hacer
`git push`. La suite se actualiza sola.

Basado en programas de [storytold](https://github.com/storytold) (licencia MIT o Apache-2.0).
