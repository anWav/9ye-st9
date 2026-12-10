/* ==========================================================
   PÁGINA DE PROGRAMA: JELLYON  (desde la pestaña Programas)
   - Diseño: js/plantilla-programa.js
   - Nombre, logo, color, etc.: js/catalogo-programas.js
   - Capturas: img/programas/jellyon/fotos/
   ========================================================== */

registrarPrograma("jellyon", {
  coloresLogo: ["#a1cd42", "#c8e68a", "#5f8f12"], // verdes de la medusa

  intro: `
    Jellyon es el programa de animación 2D de Abyss, inspirado en Animate. Dibuja con vectores,
    organiza tu escena en capas y símbolos, anima con interpolaciones o cuadro a cuadro y exporta
    tus animaciones como GIF, video o para la web, todo directo en tu navegador y en español.`,

  // Rectángulo de acceso (mismo diseño que la descarga de Abyss Suite)
  acceso: {
    titulo: "Usa Jellyon",
    texto: "Ábrelo ahora en tu navegador, sin instalar nada. Pronto también estará en Abyss Suite para Windows.",
    encabezado: "Elige cómo usar",
    opciones: [
      { icono: "navegador", texto: "Navegador", enlace: "web.html#jellyon" }, // su página en Abyss Web
      { icono: "instalar", texto: "Abyss Suite", enlace: "#abyss-suite" },
    ],
    nota: `Versión ${versionPrograma("jellyon")} · Gratis`,
  },

  // Capturas hechas en Jellyon con animaciones propias de Abyss
  fotos: [
    {
      src: "img/programas/jellyon/fotos/cap1.webp",
      titulo: "Papel cebolla",
      texto: "Una pelota rebotando con el papel cebolla activado: ves los cuadros anteriores y siguientes para afinar el movimiento.",
    },
    {
      src: "img/programas/jellyon/fotos/cap2.webp",
      titulo: "Línea de tiempo",
      texto: "Un cohete despegando entre estrellas, con el fuego y las estrellas animados por fotogramas clave en sus propias capas.",
    },
    {
      src: "img/programas/jellyon/fotos/cap3.webp",
      titulo: "Capas y símbolos",
      texto: "Una flor que se abre pétalo a pétalo: cada parte es un símbolo de la biblioteca en su propia capa.",
    },
  ],

  caracteristicas: [
    {
      titulo: "Dibujo vectorial",
      texto: "Pincel, lápiz, pluma, formas y texto con trazos vectoriales que se ven nítidos a cualquier tamaño.",
    },
    {
      titulo: "Línea de tiempo",
      texto: "Capas, carpetas, fotogramas clave y escenas para organizar animaciones cortas o largas.",
    },
    {
      titulo: "Interpolaciones",
      texto: "Interpolación de movimiento y de forma con suavizado, y un editor de movimiento para ajustar cada propiedad.",
    },
    {
      titulo: "Papel cebolla",
      texto: "Mira los cuadros vecinos mientras dibujas para animar cuadro a cuadro con fluidez.",
    },
    {
      titulo: "Símbolos y biblioteca",
      texto: "Reutiliza gráficos y clips en toda la animación y cambia todas sus copias de una sola vez.",
    },
    {
      titulo: "Y muchas funciones más",
      texto: "Huesos, sonido, cámara, plantillas, importación de Lottie y SVG, exportación a GIF y video y mucho más por descubrir.",
    },
  ],

  ficha: [
    ["Tipo", "Animación 2D"],
    ["Categoría", "Animación"],
    ["Versión", versionPrograma("jellyon")],
    ["Disponible en", "Navegador · Windows próximamente"],
    ["Abre", "Proyectos de Jellyon, FLA, XFL, Lottie, SVG e imágenes"],
    ["Exporta", "GIF, APNG, WebP, MP4, WebM, Lottie, SVG y secuencias PNG"],
  ],
});
