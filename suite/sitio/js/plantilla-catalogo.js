/* ==========================================================
   PLANTILLA DE CATÁLOGO
   ----------------------------------------------------------
   Diseño compartido por Abyss Suite, Abyss Web y Programas:
   - margen con líneas a los lados
   - título con efecto de vidrio
   - logos a la derecha del título
   - un bloque de información por cada elemento
   Estilos en css/secciones/catalogo.css

   Uso (en un archivo de js/secciones/):
     registrarCatalogo("id", {
       titulo, intro, unidad,
       logoTitulo?,   // un solo logo al lado del título en vez de los de cada elemento
       etiqueta?,     // texto de arriba a la derecha en vez de "3 herramientas"
       coloresLogo?,  // [c1, c2, c3]: degradado del nombre del logo grande
       sinLogos?,     // true = sin logos al lado del título
       tituloCentrado?, // true = título y descripción centrados (ej. Sobre Abyss)
       descarga?,     // { etiqueta, titulo, texto, encabezado, opciones, nota }: rectángulo de descarga
                      //   antes de los bloques (ver js/secciones/abyss-suite.js)
       elementos: [{ nombre, logo?, acento, tipo, sigla?, categoria, descripcion, estado, enlace? }],
     });

   Si un elemento no tiene logo, se muestra su inicial
   en un cuadro de su color.
   Si tiene "enlace" (ej. "#programas/pholfing") y esa pestaña
   existe, su bloque se vuelve un enlace a ella.
   ========================================================== */

// Efecto de vidrio del título (igual en las tres pestañas)
const TITULO_CATALOGO = {
  warpStrength: 0.17,
  warpScale: 1.1,
  speed: 0.9,
  lens: "bulge",
  pointerInfluence: 0.52,
  pointerStrength: 0.5,
  refraction: 0.026,
  chromatic: 0,
  idleDrift: 0.65,
  ripple: true,
  clickRipple: true,
  intro: true,
};

// Logo de un elemento: su imagen o, si no tiene, su inicial
function logoCatalogo(e, clase, alt = "") {
  return e.logo
    ? `<img class="${clase}" src="${e.logo}" alt="${alt}" loading="lazy">`
    : `<span class="${clase} catalogo-inicial">${e.nombre.charAt(0)}</span>`;
}

// Nombre de un programa en su color, con la ilustración de su animal como "emoji"
// (para usar dentro de textos: ${emojiPrograma("octoking")})
function emojiPrograma(id) {
  const p = PROGRAMAS.find((programa) => programa.id === id);
  return `<span class="emoji-programa" style="--acento:${p.acento}"><img src="${imagenesPrograma(p.id).emoji}" alt="">${p.nombre}</span>`;
}

// Íconos de las opciones de descarga
const ICONOS_DESCARGA = {
  windows: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5.1 10.4 4v7.2H3zM11.4 3.9 21 2.5v8.7h-9.6zM3 12.2h7.4v7.2L3 18.3zM11.4 12.2H21v8.7l-9.6-1.4z"/></svg>`,
  navegador: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M6.5 6.5h.01M9 6.5h.01"/></svg>`,
  instalar: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14"/></svg>`,
  correo: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 7 8.5-7"/></svg>`,
  documento: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M9.5 12h6M9.5 15.5h6"/></svg>`,
  web: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.5 4 5.6 4 9s-1.4 6.5-4 9c-2.6-2.5-4-5.6-4-9s1.4-6.5 4-9z"/></svg>`,
};

// Rectángulo de descarga: texto a la izquierda y un bloque dividido a la derecha
// (arriba el encabezado, abajo una casilla por opción). El fondo es un
// degradado animado con los colores del logo (coloresLogo).
// boton: HTML opcional que reemplaza al bloque de opciones (ej. botón Abrir en Abyss Web).
function plantillaDescarga({ etiqueta = "Descarga", titulo, texto, encabezado, opciones = [], nota, boton }, colores = []) {
  const estilo = colores.map((c, i) => `--color-logo-${i + 1}:${c}`).join(";");
  const casillas = opciones.map((o) => `
    <a class="catalogo-descarga__opcion" href="${o.enlace || "#"}"${o.descargar ? " download" : ""}>
      ${ICONOS_DESCARGA[o.icono] || ""}
      <span>${o.texto}</span>
    </a>`).join("");

  return `
    <section class="catalogo-descarga" style="${estilo}">
      <div class="catalogo-descarga__info">
        <p class="catalogo-descarga__etiqueta">${etiqueta}</p>
        <h3>${titulo}</h3>
        <p>${texto}</p>
      </div>

      <div class="catalogo-descarga__acciones">
        ${boton || `
        <div class="catalogo-descarga__bloque">
          <p class="catalogo-descarga__encabezado">${encabezado}</p>
          <div class="catalogo-descarga__opciones">${casillas}</div>
        </div>`}
        ${nota ? `<p class="catalogo-descarga__nota">${nota}</p>` : ""}
      </div>
    </section>`;
}

// Una tarjeta del catálogo (también la usa el panel para la vista previa de Novedades)
function fichaCatalogo(e, i) {
  const numero = String(i + 1).padStart(2, "0");
  // Solo es enlace si su página ya existe (ej. js/secciones/programas/pholfing.js)
  const conPagina = e.enlace && typeof SECCIONES !== "undefined" && SECCIONES[e.enlace.replace(/^#/, "")];
  const etiqueta = conPagina ? "a" : "article";
  const atributos = conPagina ? ` href="${e.enlace}"` : "";

  return `
    <${etiqueta} class="catalogo-ficha${conPagina ? " catalogo-ficha--enlace" : ""}"${atributos} style="--acento:${e.acento}">
      <header class="catalogo-ficha__arriba">
        <span class="catalogo-ficha__numero">${numero}</span>
        <span>${e.categoria}</span>
      </header>

      <div class="catalogo-ficha__titulo">
        ${logoCatalogo(e, "catalogo-ficha__logo", `Logo de ${e.nombre}`)}
        <h3>${e.nombre}</h3>
      </div>

      <p class="catalogo-ficha__descripcion">${e.descripcion}</p>

      <div class="catalogo-ficha__pie">
        <ul class="catalogo-ficha__etiquetas">
          <li class="catalogo-ficha__etiqueta--tipo">${e.sigla || e.tipo}</li>
          <li>${e.estado}</li>
        </ul>
        ${conPagina ? `<span class="catalogo-ficha__ver">Ver programa</span>` : ""}
      </div>
    </${etiqueta}>`;
}

// Novedad guardada en el panel → tarjeta del catálogo.
// El texto se escribe sin HTML; {pholfing}, {octoking}… ponen el programa con su ícono
// y {todos} pone los 9.
function novedadAElemento(n) {
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const descripcion = esc(n.descripcion).replace(/\{([a-z]+)\}/g, (todo, id) => {
    if (id === "todos") return PROGRAMAS.map((p) => emojiPrograma(p.id)).join(" ");
    return PROGRAMAS.some((p) => p.id === id) ? emojiPrograma(id) : todo;
  });
  const logo = n.icono === "abyss" ? "img/abyss/logo.webp"
    : PROGRAMAS.some((p) => p.id === n.icono) ? imagenesPrograma(n.icono).logo : undefined;
  return {
    nombre: esc(n.nombre), logo, acento: n.acento || "#6f6bff",
    categoria: esc(n.categoria), tipo: `v${esc(n.version)}`, estado: esc(n.estado), descripcion,
  };
}

function registrarCatalogo(id, { titulo, intro, unidad, etiqueta, logoTitulo, coloresLogo, sinLogos, tituloCentrado, descarga, elementos }) {
  registrarSeccion(id, {
    titulo,
    cabecera: tituloCentrado ? "titulo-centrado" : undefined,
    intro,
    unidad,
    etiqueta,
    total: elementos.length,
    marco: true,
    tituloWarp: TITULO_CATALOGO,

    // A la derecha del título: su propio logo (logoTitulo), los logos de cada elemento
    // o nada (sinLogos: true).
    // Se muestran igual que en Programas: logo con su nombre debajo.
    alLadoDelTitulo() {
      if (sinLogos) return "";
      const lista = logoTitulo
        ? [{ nombre: titulo, logo: logoTitulo, acento: "var(--tinta)" }]
        : elementos;

      const logos = lista.map((e) => `
        <div class="catalogo-logo" style="--acento:${e.acento}">
          ${logoCatalogo(e, "catalogo-logo__imagen")}
          <span class="catalogo-logo__nombre">${e.nombre}</span>
        </div>`).join("");

      const clase = logoTitulo ? "catalogo-logos catalogo-logos--grande" : "catalogo-logos";
      const colores = (coloresLogo || []).map((c, i) => `--color-logo-${i + 1}:${c}`).join(";");
      return `<div class="${clase}" style="${colores}">${logos}</div>`;
    },

    // Un bloque de información por elemento
    dibujar() {
      const fichas = elementos.map((e, i) => fichaCatalogo(e, i)).join("");

      const bloqueDescarga = descarga ? plantillaDescarga(descarga, coloresLogo) : "";
      return `${bloqueDescarga}<div class="catalogo-fichas">${fichas}</div>`;
    },
  });
}
