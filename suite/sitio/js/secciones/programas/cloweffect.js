/* ==========================================================
   PÁGINA DE PROGRAMA: CLOWEFFECT  (desde la pestaña Programas)
   - Diseño: js/plantilla-programa.js
   - Nombre, logo, color, etc.: js/catalogo-programas.js
   - Capturas: img/programas/cloweffect/fotos/
   ========================================================== */

registrarPrograma("cloweffect", {
  coloresLogo: ["#f8cc0c", "#ffe27a", "#d9a800"], // amarillos del pez payaso

  intro: `
    Cloweffect es el programa de animación y efectos visuales de Abyss, inspirado en After Effects.
    Anima textos, formas y gráficos con fotogramas clave, combina capas en composiciones, aplica
    efectos y crea escenas en 3D, todo directo en tu navegador y en español.`,

  // Rectángulo de acceso (mismo diseño que la descarga de Abyss Suite)
  acceso: {
    titulo: "Usa Cloweffect",
    texto: "Ábrelo ahora en tu navegador, sin instalar nada. Pronto también estará en Abyss Suite para Windows.",
    encabezado: "Elige cómo usar",
    opciones: [
      { icono: "navegador", texto: "Navegador", enlace: "web.html#cloweffect" }, // su página en Abyss Web
      { icono: "instalar", texto: "Abyss Suite", enlace: "#abyss-suite" },
    ],
    nota: `Versión ${versionPrograma("cloweffect")} · Gratis`,
  },

  // Capturas hechas en Cloweffect con composiciones propias de Abyss
  fotos: [
    {
      src: "img/programas/cloweffect/fotos/cap1.webp",
      titulo: "Animación con fotogramas clave",
      texto: "La presentación de una cafetería: el título entra animado y sus fotogramas clave se ven en la línea de tiempo.",
    },
    {
      src: "img/programas/cloweffect/fotos/cap2.webp",
      titulo: "Efectos",
      texto: "Una gráfica de ventas con barras de colores y el efecto Resplandor ajustado en Controles de efectos.",
    },
    {
      src: "img/programas/cloweffect/fotos/cap3.webp",
      titulo: "Escenas en 3D",
      texto: "Un cubo, una esfera y un toroide en 3D, iluminados y con sombras, dentro de una composición.",
    },
  ],

  caracteristicas: [
    {
      titulo: "Composiciones y capas",
      texto: "Capas de texto, forma, sólido, imagen y video, con modos de fusión, máscaras, mates y precomposiciones.",
    },
    {
      titulo: "Fotogramas clave",
      texto: "Anima posición, escala, rotación y opacidad con suavizados, editor de gráficas y expresiones.",
    },
    {
      titulo: "Efectos",
      texto: "Desenfoques, resplandor, color, distorsiones y muchos efectos más que puedes combinar y animar.",
    },
    {
      titulo: "Texto animado",
      texto: "Animadores de texto y ajustes preestablecidos como máquina de escribir, desenfoque o rebote por palabras.",
    },
    {
      titulo: "3D",
      texto: "Formas 3D, luces, cámaras y modelos, con sombras y materiales, en la misma composición.",
    },
    {
      titulo: "Y muchas funciones más",
      texto: "Seguimiento de movimiento, rotoscopia, plantillas, cola de procesamiento y mucho más por descubrir.",
    },
  ],

  ficha: [
    ["Tipo", "Animación y efectos visuales"],
    ["Categoría", "Video"],
    ["Versión", versionPrograma("cloweffect")],
    ["Disponible en", "Navegador · Windows próximamente"],
    ["Abre", "Proyectos de Cloweffect, video, imágenes, PSD, SVG y más"],
    ["Exporta", "MP4 (H.264, HEVC), WebM, ProRes, GIF, PNG y más"],
  ],
});
