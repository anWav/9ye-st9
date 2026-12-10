/* ==========================================================
   PÁGINA DE PROGRAMA: PHOLFING  (desde la pestaña Programas)
   - Diseño: js/plantilla-programa.js
   - Nombre, logo, color, etc.: js/catalogo-programas.js
   - Capturas: img/programas/pholfing/fotos/
   ========================================================== */

registrarPrograma("pholfing", {
  coloresLogo: ["#31a8ff", "#8fd3ff", "#1a5bff"], // azules del delfín

  intro: `
    Pholfing es el editor de imágenes de Abyss, inspirado en Photoshop. Retoca fotos,
    trabaja con capas y máscaras, aplica ajustes sin dañar la imagen original y abre
    archivos PSD, todo directo en tu navegador y en español.`,

  // Rectángulo de acceso (mismo diseño que la descarga de Abyss Suite)
  acceso: {
    titulo: "Usa Pholfing",
    texto: "Ábrelo ahora en tu navegador, sin instalar nada, o instálalo en Windows con Abyss Suite.",
    encabezado: "Elige cómo usar",
    opciones: [
      { icono: "navegador", texto: "Navegador", enlace: "web.html#pholfing" }, // su página en Abyss Web
      { icono: "instalar", texto: "Abyss Suite", enlace: "#abyss-suite" },
    ],
    nota: `Versión ${versionPrograma("pholfing")} · Gratis`,
  },

  fotos: [
    {
      src: "img/programas/pholfing/fotos/cap1.webp",
      titulo: "Espacio de trabajo",
      texto: "Herramientas a la izquierda, tu imagen al centro y los paneles de color, propiedades y capas a la derecha.",
    },
    {
      src: "img/programas/pholfing/fotos/cap2.webp",
      titulo: "Ajustes de imagen",
      texto: "Brillo, niveles, curvas, tono y saturación, blanco y negro y muchos más, en el menú Imagen.",
    },
    {
      src: "img/programas/pholfing/fotos/cap3.webp",
      titulo: "Curvas",
      texto: "Arrastra la curva y mira el cambio al momento: aquí el fondo y el delfín se aclaran.",
    },
  ],

  caracteristicas: [
    {
      titulo: "71 herramientas",
      texto: "Selección, lazo, varita mágica, recorte, pinceles, tampón de clonar, pincel corrector, degradados, pluma, texto y formas.",
    },
    {
      titulo: "Capas y máscaras",
      texto: "Grupos, máscaras de recorte, de píxeles y vectoriales, capas de relleno, objetos inteligentes y 27 modos de fusión.",
    },
    {
      titulo: "Ajustes sin destruir",
      texto: "Curvas, niveles, tono/saturación y más como capas de ajuste: puedes cambiarlos cuando quieras y tu imagen original no se toca.",
    },
    {
      titulo: "Motor de pinceles",
      texto: "Dinámica de forma, dispersión, textura, pincel doble y transferencia, con presión e inclinación del lápiz óptico.",
    },
    {
      titulo: "Estilos de capa",
      texto: "Sombra, resplandor, bisel, trazo y superposición de color, degradado o motivo, también sobre texto.",
    },
    {
      titulo: "Y muchas funciones más",
      texto: "Archivos PSD con sus capas, ajustes automáticos, guías y reglas, acciones para repetir pasos, filtros y mucho más por descubrir.",
    },
  ],

  ficha: [
    ["Tipo", "Editor de imágenes"],
    ["Categoría", "Imagen y diseño"],
    ["Versión", versionPrograma("pholfing")],
    ["Disponible en", "Navegador · Windows (Abyss Suite)"],
    ["Formatos", "PSD, PSB, TIFF, PNG, JPG, WebP, GIF, BMP, SVG y más"],
    ["Color", "RGB, CMYK, escala de grises y Lab · 8, 16 y 32 bits"],
  ],
});
