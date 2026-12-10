/* ==========================================================
   PÁGINA DE PROGRAMA: CRABTING  (desde la pestaña Programas)
   - Diseño: js/plantilla-programa.js
   - Nombre, logo, color, etc.: js/catalogo-programas.js
   - Capturas: img/programas/crabting/fotos/
   ========================================================== */

registrarPrograma("crabting", {
  coloresLogo: ["#02f2c3", "#7ffae0", "#01a987"], // turquesas del cangrejo

  intro: `
    Crabting es el editor de video de Abyss, inspirado en Premiere. Corta y ordena clips en una
    línea de tiempo con varias pistas, añade transiciones, títulos y efectos, mezcla el audio y
    exporta tu video en MP4 y otros formatos, todo directo en tu navegador y en español.`,

  // Rectángulo de acceso (mismo diseño que la descarga de Abyss Suite)
  acceso: {
    titulo: "Usa Crabting",
    texto: "Ábrelo ahora en tu navegador, sin instalar nada. Pronto también estará en Abyss Suite para Windows.",
    encabezado: "Elige cómo usar",
    opciones: [
      { icono: "navegador", texto: "Navegador", enlace: "web.html#crabting" }, // su página en Abyss Web
      { icono: "instalar", texto: "Abyss Suite", enlace: "#abyss-suite" },
    ],
    nota: `Versión ${versionPrograma("crabting")} · Gratis`,
  },

  // Capturas hechas en Crabting con clips propios de Abyss
  fotos: [
    {
      src: "img/programas/crabting/fotos/cap1.webp",
      titulo: "Espacio de edición",
      texto: "Un video de viaje en Crabting: los clips en el proyecto, el monitor con el título y la línea de tiempo con transiciones.",
    },
    {
      src: "img/programas/crabting/fotos/cap2.webp",
      titulo: "Controles de efectos",
      texto: "Movimiento, opacidad y velocidad de cada clip, con fotogramas clave para animarlos en el tiempo.",
    },
    {
      src: "img/programas/crabting/fotos/cap3.webp",
      titulo: "Exportar",
      texto: "Elige el formato, la calidad y el audio, revisa el resumen y exporta tu video terminado.",
    },
  ],

  caracteristicas: [
    {
      titulo: "Línea de tiempo",
      texto: "Varias pistas de video y audio, cortes, recortes de onda y rizo, imanes y herramientas como la cuchilla y la selección de pista.",
    },
    {
      titulo: "Transiciones y efectos",
      texto: "Disolvencias, barridos y más transiciones, corrección de color, desenfoques y efectos con fotogramas clave.",
    },
    {
      titulo: "Títulos y gráficos",
      texto: "Textos, formas y capas con fuentes, contornos y sombras, directo sobre el monitor de programa.",
    },
    {
      titulo: "Audio",
      texto: "Mezclador de clips y pistas, niveles con medidor de sonoridad, fundidos y transiciones de audio.",
    },
    {
      titulo: "Subtítulos",
      texto: "Crea y edita subtítulos en la línea de tiempo y expórtalos aparte o grabados en el video.",
    },
    {
      titulo: "Y muchas funciones más",
      texto: "Marcadores, multicámara, velocidad y reasignación de tiempo, espacios de trabajo y mucho más por descubrir.",
    },
  ],

  ficha: [
    ["Tipo", "Edición de video"],
    ["Categoría", "Video"],
    ["Versión", versionPrograma("crabting")],
    ["Disponible en", "Navegador · Windows próximamente"],
    ["Abre", "MP4, MOV, MKV, WebM, imágenes y audio"],
    ["Exporta", "MP4 (H.264, HEVC), ProRes, GIF, PNG, WAV, MP3 y más"],
  ],
});
