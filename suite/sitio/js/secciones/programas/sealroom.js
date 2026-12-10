/* ==========================================================
   PÁGINA DE PROGRAMA: SEALROOM  (desde la pestaña Programas)
   - Diseño: js/plantilla-programa.js
   - Nombre, logo, color, etc.: js/catalogo-programas.js
   - Capturas: img/programas/sealroom/fotos/
   ========================================================== */

registrarPrograma("sealroom", {
  coloresLogo: ["#afd3e9", "#e1f0f9", "#4f9fcc"], // azules claros de la foca

  intro: `
    Sealroom es el programa de fotografía de Abyss, inspirado en Lightroom. Organiza tu biblioteca
    de fotos, revela archivos RAW y JPEG, ajusta luz, color y detalle sin tocar los originales, y
    exporta tus fotos terminadas, todo directo en tu navegador y en español.`,

  // Rectángulo de acceso (mismo diseño que la descarga de Abyss Suite)
  acceso: {
    titulo: "Usa Sealroom",
    texto: "Ábrelo ahora en tu navegador, sin instalar nada. Pronto también estará en Abyss Suite para Windows.",
    encabezado: "Elige cómo usar",
    opciones: [
      { icono: "navegador", texto: "Navegador", enlace: "web.html#sealroom" }, // su página en Abyss Web
      { icono: "instalar", texto: "Abyss Suite", enlace: "#abyss-suite" },
    ],
    nota: `Versión ${versionPrograma("sealroom")} · Gratis`,
  },

  // Capturas hechas en Sealroom con imágenes propias de Abyss
  fotos: [
    {
      src: "img/programas/sealroom/fotos/cap1.webp",
      titulo: "Biblioteca",
      texto: "Una playa, montañas, un festival, un plato de comida y una ciudad al atardecer, ordenados en la cuadrícula de la biblioteca.",
    },
    {
      src: "img/programas/sealroom/fotos/cap2.webp",
      titulo: "Revelado",
      texto: "La foto de la playa con exposición, contraste, luces, sombras e intensidad ajustadas en el panel Editar.",
    },
    {
      src: "img/programas/sealroom/fotos/cap3.webp",
      titulo: "Recorte y geometría",
      texto: "Recorta, endereza y corrige la perspectiva con una guía de tercios encima de la foto.",
    },
  ],

  caracteristicas: [
    {
      titulo: "Biblioteca",
      texto: "Importa y organiza tus fotos con estrellas, banderas, etiquetas de color, álbumes, filtros y búsqueda.",
    },
    {
      titulo: "Revelado RAW",
      texto: "Abre los archivos RAW de muchas cámaras y ajusta exposición, contraste, luces, sombras, blancos y negros.",
    },
    {
      titulo: "Color",
      texto: "Balance de blancos, intensidad, saturación, curvas, mezclador de color y conversión a blanco y negro.",
    },
    {
      titulo: "Detalle y óptica",
      texto: "Enfoque, reducción de ruido y correcciones de lente para fotos más nítidas y limpias.",
    },
    {
      titulo: "No destructivo",
      texto: "Tus originales nunca cambian: cada ajuste se guarda aparte y puedes revisarlo o deshacerlo cuando quieras.",
    },
    {
      titulo: "Y muchas funciones más",
      texto: "Recorte, máscaras, ajustes preestablecidos, copiar ajustes entre fotos, mapa, exportación y mucho más por descubrir.",
    },
  ],

  ficha: [
    ["Tipo", "Revelado y organización de fotos"],
    ["Categoría", "Fotografía"],
    ["Versión", versionPrograma("sealroom")],
    ["Disponible en", "Navegador · Windows próximamente"],
    ["Abre", "RAW, JPEG, PNG, TIFF, HEIC y más"],
    ["Exporta", "JPEG, PNG, TIFF y más"],
  ],
});
