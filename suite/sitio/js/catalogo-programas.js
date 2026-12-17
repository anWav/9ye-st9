/* ==========================================================
   CATÁLOGO DE PROGRAMAS DE ABYSS
   ----------------------------------------------------------
   Lista de todos los programas. Las pestañas los usan
   desde aquí, así cada programa se define una sola vez.

   Imágenes de cada programa en img/programas/<id>/
   - logo.webp          → ícono de la app (se usa en las tarjetas)
   - ilustracion.webp   → dibujo completo del animal (guardado, no se usa en el sitio)
   - emoji.webp         → el mismo dibujo en pequeño, para usarlo dentro de textos

   Campos:
   - id:          nombre de su carpeta en img/programas/
   - nombre:      nombre visible
   - tipo:        a qué programa conocido se parece (ej. "Photoshop")
   - sigla:       opcional, etiqueta corta que se muestra en vez del tipo (ej. "Pf")
   - categoria:   área del programa (ej. "Imagen y diseño")
   - descripcion: qué se puede hacer con él
   - version:     versión actual del programa, por fecha: año.mes.número
                  (26.12.1 = 2026, diciembre, primera versión del mes). Se muestra como "v26.12.1"
   - animal:      animal de su ilustración
   - acento:      color del borde del logo (brillo y borde de la tarjeta)
   - fondo:       color de fondo del logo
   ========================================================== */

const COLECCION_PROGRAMAS = "Abyss";

const PROGRAMAS = [
  {
    id: "pholfing", nombre: "Pholfing", animal: "Delfín", tipo: "Photoshop", sigla: "Pf",
    categoria: "Imagen y diseño",
    descripcion: "Retoca fotos, combina imágenes en capas y crea composiciones con pinceles, máscaras y ajustes.",
    version: "26.12.1", acento: "#31a8ff", fondo: "#001e36",
    app: "apps/pholfing/index.html", // programa listo: se abre dentro de Abyss Web
  },
  {
    id: "octoking", nombre: "Octoking", animal: "Pulpo", tipo: "Illustrator", sigla: "Ok",
    categoria: "Imagen y diseño",
    descripcion: "Dibuja logotipos, íconos e ilustraciones con trazos vectoriales que crecen sin perder calidad.",
    version: "26.12.1", acento: "#ff9a00", fondo: "#330000",
    app: "apps/octoking/index.html", // programa listo: se abre dentro de Abyss Web
  },
  {
    id: "tortuing", nombre: "Tortuing", animal: "Tortuga", tipo: "InDesign", sigla: "Ti",
    categoria: "Imagen y diseño",
    descripcion: "Diseña revistas, libros y documentos con páginas maestras, columnas y estilos de texto.",
    version: "26.12.1", acento: "#ff3366", fondo: "#49031f",
    app: "apps/tortuing/index.html",
  },
  {
    id: "whalsing", nombre: "Whalsing", animal: "Ballena", tipo: "DAW", sigla: "Ws",
    categoria: "Audio",
    descripcion: "Graba, edita y mezcla música y audio en pistas, con efectos e instrumentos.",
    version: "26.12.1", acento: "#ea77ff", fondo: "#2a0034",
    app: "apps/whalsing/index.html",
  },
  {
    id: "crabting", nombre: "Crabting", animal: "Cangrejo", tipo: "Editor de video", sigla: "Ct",
    categoria: "Video",
    descripcion: "Corta, une y ordena clips en una línea de tiempo, con transiciones, títulos y audio.",
    version: "26.12.1", acento: "#02f2c3", fondo: "#012d2c",
    app: "apps/crabting/index.html",
  },
  {
    id: "cloweffect", nombre: "Cloweffect", animal: "Pez payaso", tipo: "After Effects", sigla: "Ce",
    categoria: "Video",
    descripcion: "Anima textos y gráficos, y agrega efectos visuales y composiciones a tus videos.",
    version: "26.12.1", acento: "#f8cc0c", fondo: "#2c2702",
    app: "apps/cloweffect/index.html",
  },
  {
    id: "mantling", nombre: "Mantling", animal: "Manta raya", tipo: "AutoCAD", sigla: "Ml",
    categoria: "Arquitectura e ingeniería",
    descripcion: "Dibuja planos y diseños técnicos en 2D con medidas precisas, capas y cotas.",
    version: "26.12.1", acento: "#e62828", fondo: "#6f0000",
    app: "apps/mantling/index.html",
  },
  {
    id: "sealroom", nombre: "Sealroom", animal: "Foca", tipo: "Lightroom", sigla: "Sr",
    categoria: "Fotografía",
    descripcion: "Revela fotos RAW, ajusta luz y color, y organiza tu biblioteca de imágenes.",
    version: "26.12.1", acento: "#afd3e9", fondo: "#07141c",
    app: "apps/sealroom/index.html",
  },
  {
    id: "jellyon", nombre: "Jellyon", animal: "Camarón", tipo: "Animación 2D", sigla: "Jo",
    categoria: "Animación",
    descripcion: "Crea animaciones 2D cuadro a cuadro o con huesos, con línea de tiempo y papel cebolla.",
    version: "26.12.1", acento: "#a1cd42", fondo: "#243018",
    app: "apps/jellyon/index.html",
  },
];

// La etiqueta de cada programa (arriba a la derecha de su tarjeta y en su página) es su versión
PROGRAMAS.forEach((p) => { p.estado = `v${p.version}`; });

// Versión de un programa, para usarla en su página (js/secciones/programas/<id>.js)
function versionPrograma(id) {
  return PROGRAMAS.find((p) => p.id === id)?.version || "";
}

// Rutas de las imágenes de un programa
function imagenesPrograma(id) {
  return {
    logo: `img/programas/${id}/logo.webp`,
    emoji: `img/programas/${id}/emoji.webp`, // ilustración pequeña, sin fondo
  };
}


/* Etiquetas cortas para las tarjetas de programa (Abyss Web, Abyss Suite y el panel):
   sigla (ej. Pf), categoría y versión. Van en lugar de "Photoshop", "Illustrator", etc. */
function etiquetasTarjeta(p) {
  return `<ul class="tarjeta-etiquetas"><li class="tarjeta-etiquetas__sigla">${p.sigla}</li><li>${p.categoria}</li><li>${p.estado}</li></ul>`;
}

/* Número de la tarjeta: 01 / 09 */
const posicionTarjeta = (i) => `${String(i + 1).padStart(2, "0")} / ${String(PROGRAMAS.length).padStart(2, "0")}`;
