/* ==========================================================
   PÁGINA DE PROGRAMA: TORTUING  (desde la pestaña Programas)
   - Diseño: js/plantilla-programa.js
   - Nombre, logo, color, etc.: js/catalogo-programas.js
   - Capturas: img/programas/tortuing/fotos/
   ========================================================== */

registrarPrograma("tortuing", {
  coloresLogo: ["#ff3366", "#ff8fab", "#c2185b"], // rosas de la tortuga

  intro: `
    Tortuing es el programa de maquetación de Abyss, inspirado en InDesign. Diseña revistas,
    libros, carteles y documentos con páginas maestras, columnas, texto enlazado entre marcos
    y estilos de párrafo, y expórtalos a PDF listo para imprimir, todo directo en tu navegador y en español.`,

  // Rectángulo de acceso (mismo diseño que la descarga de Abyss Suite)
  acceso: {
    titulo: "Usa Tortuing",
    texto: "Ábrelo ahora en tu navegador, sin instalar nada. Pronto también estará en Abyss Suite para Windows.",
    encabezado: "Elige cómo usar",
    opciones: [
      { icono: "navegador", texto: "Navegador", enlace: "web.html#tortuing" }, // su página en Abyss Web
      { icono: "instalar", texto: "Abyss Suite", enlace: "#abyss-suite" },
    ],
    nota: `Versión ${versionPrograma("tortuing")} · Gratis`,
  },

  // Capturas hechas en Tortuing con contenido propio de Abyss
  fotos: [
    {
      src: "img/programas/tortuing/fotos/cap1.webp",
      titulo: "Espacio de trabajo",
      texto: "Un cartel de festival hecho en Tortuing: herramientas a la izquierda, la página al centro y los paneles a la derecha.",
    },
    {
      src: "img/programas/tortuing/fotos/cap2.webp",
      titulo: "Texto en columnas",
      texto: "Un artículo de revista con el texto enlazado en tres columnas y estilos de párrafo.",
    },
    {
      src: "img/programas/tortuing/fotos/cap3.webp",
      titulo: "Muestras de color",
      texto: "La paleta de un menú de restaurante guardada como muestras para aplicarla a textos, marcos y fondos.",
    },
  ],

  caracteristicas: [
    {
      titulo: "Páginas y pliegos",
      texto: "Documentos de varias páginas con pliegos, páginas maestras, márgenes, columnas, folios y secciones.",
    },
    {
      titulo: "Texto profesional",
      texto: "Composición de párrafo, guiones por diccionario, justificación fina, tabulaciones, filetes y cuadrícula base.",
    },
    {
      titulo: "Estilos",
      texto: "Estilos de párrafo, de carácter y de objeto para cambiar todo un documento desde un solo lugar.",
    },
    {
      titulo: "Texto enlazado",
      texto: "Una misma historia fluye entre columnas, marcos y páginas, y se ajusta alrededor de imágenes.",
    },
    {
      titulo: "Tablas e imágenes",
      texto: "Tablas con encabezados y celdas combinadas, marcos de imagen, muestras de color y efectos.",
    },
    {
      titulo: "Y muchas funciones más",
      texto: "Exportar a PDF para imprenta, EPUB y PowerPoint, abrir archivos IDML, libros, índices y mucho más por descubrir.",
    },
  ],

  ficha: [
    ["Tipo", "Maquetación y diseño editorial"],
    ["Categoría", "Imagen y diseño"],
    ["Versión", versionPrograma("tortuing")],
    ["Disponible en", "Navegador · Windows próximamente"],
    ["Abre", "Documentos de Tortuing, IDML, INDD y más"],
    ["Exporta", "PDF (PDF/X-4, PDF/A), PNG, EPUB, PPTX e IDML"],
  ],
});
