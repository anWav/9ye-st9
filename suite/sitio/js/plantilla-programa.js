/* ==========================================================
   PLANTILLA DE PÁGINA DE PROGRAMA
   ----------------------------------------------------------
   Página informativa de un programa. Se usa en dos lugares:
   - en el sitio:     pestaña #programas/<id>  (desde los cuadros de Programas)
   - en Abyss Web:    ficha del programa (web.html#<id>)
   Estilos en css/secciones/programa.css

   Uso (un archivo por programa en js/secciones/programas/):
     registrarPrograma("pholfing", {
       intro,            // texto debajo del nombre (admite HTML)
       coloresLogo,      // [c1, c2, c3]: degradado del rectángulo de acceso
       acceso,           // { titulo, texto, encabezado, opciones, nota } (como la descarga de Abyss Suite)
       fotos,            // [{ src, titulo, texto }]: capturas del programa
       caracteristicas,  // [{ titulo, texto }]
       resumenFunciones, // texto a la derecha de "Funciones"
       ficha,            // [["Dato", "Valor"], ...]: ficha técnica
     });

   El nombre, logo, color, categoría, etc. salen de
   js/catalogo-programas.js, así no se repiten.
   ========================================================== */

const PAGINAS_PROGRAMA = {};                       // datos de cada página, por id
const rutaPrograma = (id) => `programas/${id}`;    // ruta en el sitio
const TAMANO_TITULO_PROGRAMA = "clamp(48px, 7vw, 112px)";

const numeroPrograma = (n) => String(n).padStart(2, "0");


/* Logo del programa (va sobre el nombre) */
function logoPrograma(id) {
  const p = PROGRAMAS.find((programa) => programa.id === id);
  return `
    <div class="catalogo-logos catalogo-logos--grande">
      <div class="catalogo-logo" style="--acento:${p.acento}">
        <img class="catalogo-logo__imagen" src="${imagenesPrograma(id).logo}" alt="Logo de ${p.nombre}">
        <span class="catalogo-logo__nombre">${p.nombre}</span>
      </div>
    </div>`;
}


/* Etiquetas del programa: sigla (ej. Pf), categoría y estado */
function etiquetasPrograma(id) {
  const p = PROGRAMAS.find((programa) => programa.id === id);
  const etiquetas = [p.sigla || p.tipo, p.categoria, p.estado]
    .map((t, i) => `<li${i === 0 ? ' class="programa-etiquetas__tipo"' : ""}>${t}</li>`).join("");
  return `<ul class="programa-etiquetas" style="--acento:${p.acento}">${etiquetas}</ul>`;
}


/* Contenido de la página: barra, acceso, capturas, funciones y ficha.
   enWeb: true cuando se muestra dentro de Abyss Web:
   sin barra (las etiquetas van bajo la descripción) y, en el
   rectángulo de acceso, un botón Abrir en vez de las opciones. */
function cuerpoPrograma(id, { enWeb = false } = {}) {
  const p = PROGRAMAS.find((programa) => programa.id === id);
  const d = PAGINAS_PROGRAMA[id];
  const { coloresLogo = [], acceso, fotos = [], caracteristicas = [], ficha = [] } = d;

  // En Abyss Web el rectángulo de acceso lleva el botón Abrir (si el programa ya está listo)
  const botonWeb = enWeb && p.app
    ? `<a class="boton-abrir" href="#${p.id}/abrir">Abrir ${p.nombre}
         <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>`
    : "";

  const bloqueAcceso = acceso
    ? plantillaDescarga({ etiqueta: "Acceso", ...acceso, boton: botonWeb }, coloresLogo)
    : "";

  const barra = enWeb ? "" : `
      <nav class="programa-barra">
        <a href="#programas"><span aria-hidden="true">←</span> Todos los programas</a>
        ${etiquetasPrograma(id)}
      </nav>`;

  return `
    <div class="programa" style="--acento:${p.acento}">
      ${barra}
      ${bloqueAcceso}
      ${galeriaPrograma(fotos)}
      ${funcionesPrograma(caracteristicas, d.resumenFunciones)}
      ${fichaPrograma(ficha, p.nombre)}
    </div>`;
}


/* Galería: foto grande + miniaturas para cambiarla */
function galeriaPrograma(fotos) {
  if (!fotos.length) return "";
  const [primera] = fotos;
  const miniaturas = fotos.map((f, i) => `
    <button class="programa-galeria__miniatura${i === 0 ? " activa" : ""}" type="button" data-foto="${i}"
      aria-label="Ver: ${f.titulo}">
      <img src="${f.src}" alt="" loading="lazy">
      <span>${numeroPrograma(i + 1)} · ${f.titulo}</span>
    </button>`).join("");

  return `
    <section class="programa-bloque">
      <header class="programa-bloque__cabecera">
        <h3>Capturas</h3>
        <span>${fotos.length} imágenes</span>
      </header>
      <figure class="programa-galeria">
        <img class="programa-galeria__foto" src="${primera.src}" alt="${primera.titulo}">
        <figcaption class="programa-galeria__texto">
          <strong>${primera.titulo}</strong> <span>${primera.texto}</span>
        </figcaption>
      </figure>
      <div class="programa-galeria__miniaturas">${miniaturas}</div>
    </section>`;
}


/* Funciones: bloques de 3 en 3 con líneas */
function funcionesPrograma(caracteristicas, resumen = "Muchas funciones en un lugar") {
  if (!caracteristicas.length) return "";
  const bloques = caracteristicas.map((c, i) => `
    <article class="programa-caracteristica">
      <span class="programa-caracteristica__numero">${numeroPrograma(i + 1)}</span>
      <h4>${c.titulo}</h4>
      <p>${c.texto}</p>
    </article>`).join("");

  return `
    <section class="programa-bloque">
      <header class="programa-bloque__cabecera">
        <h3>Funciones</h3>
        <span>${resumen}</span>
      </header>
      <div class="programa-caracteristicas">${bloques}</div>
    </section>`;
}


/* Ficha técnica: dato | valor, con líneas */
function fichaPrograma(ficha, nombre) {
  if (!ficha.length) return "";
  const filas = ficha.map(([dato, valor]) => `<div><dt>${dato}</dt><dd>${valor}</dd></div>`).join("");
  return `
    <section class="programa-bloque">
      <header class="programa-bloque__cabecera">
        <h3>Ficha técnica</h3>
        <span>${nombre}</span>
      </header>
      <dl class="programa-ficha">${filas}</dl>
    </section>`;
}


/* Al hacer clic en una miniatura, cambia la foto grande.
   Devuelve una función para quitar los eventos. */
function activarGaleria(raiz, id) {
  const fotos = PAGINAS_PROGRAMA[id]?.fotos || [];
  const foto = raiz.querySelector(".programa-galeria__foto");
  const texto = raiz.querySelector(".programa-galeria__texto");
  const miniaturas = [...raiz.querySelectorAll("[data-foto]")];
  if (!foto) return () => {};

  const elegir = (e) => {
    const boton = e.currentTarget;
    const f = fotos[Number(boton.dataset.foto)];
    foto.src = f.src;
    foto.alt = f.titulo;
    texto.innerHTML = `<strong>${f.titulo}</strong> <span>${f.texto}</span>`;
    miniaturas.forEach((m) => m.classList.toggle("activa", m === boton));
  };

  miniaturas.forEach((m) => m.addEventListener("click", elegir));
  return () => miniaturas.forEach((m) => m.removeEventListener("click", elegir));
}


/* Guarda los datos y, en el sitio, crea su pestaña #programas/<id> */
function registrarPrograma(id, datos) {
  PAGINAS_PROGRAMA[id] = datos;
  if (typeof registrarSeccion !== "function") return; // Abyss Web: solo los datos

  const p = PROGRAMAS.find((programa) => programa.id === id);
  const posicion = PROGRAMAS.indexOf(p) + 1;
  let quitarGaleria = null;

  registrarSeccion(rutaPrograma(id), {
    titulo: p.nombre,
    intro: datos.intro,
    etiqueta: `Programas · ${numeroPrograma(posicion)} / ${numeroPrograma(PROGRAMAS.length)}`,
    marco: true,
    cabecera: "centrada",                 // logo arriba, nombre y descripción debajo
    tamanoTitulo: TAMANO_TITULO_PROGRAMA, // nombre más pequeño que en las otras pestañas
    tituloWarp: TITULO_CATALOGO,
    alLadoDelTitulo: () => logoPrograma(id),
    dibujar: () => cuerpoPrograma(id),
    alMostrar(raiz) { quitarGaleria = activarGaleria(raiz, id); },
    alOcultar() { quitarGaleria?.(); quitarGaleria = null; },
  });
}
