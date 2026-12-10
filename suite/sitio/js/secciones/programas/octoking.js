/* ==========================================================
   PÁGINA DE PROGRAMA: OCTOKING  (desde la pestaña Programas)
   - Diseño: js/plantilla-programa.js
   - Nombre, logo, color, etc.: js/catalogo-programas.js
   - Capturas: img/programas/octoking/fotos/
   ========================================================== */

registrarPrograma("octoking", {
  coloresLogo: ["#ff9a00", "#ffc46b", "#ff5a1f"], // naranjas del pulpo

  intro: `
    Octoking es el editor vectorial de Abyss, inspirado en Illustrator. Dibuja logotipos,
    íconos, ilustraciones y carteles con trazos que crecen sin perder calidad, combina formas,
    aplica degradados y efectos, y exporta a SVG o PDF, todo directo en tu navegador y en español.`,

  // Rectángulo de acceso (mismo diseño que la descarga de Abyss Suite)
  acceso: {
    titulo: "Usa Octoking",
    texto: "Ábrelo ahora en tu navegador, sin instalar nada. Pronto también estará en Abyss Suite para Windows.",
    encabezado: "Elige cómo usar",
    opciones: [
      { icono: "navegador", texto: "Navegador", enlace: "web.html#octoking" }, // su página en Abyss Web
      { icono: "instalar", texto: "Abyss Suite", enlace: "#abyss-suite" },
    ],
    nota: `Versión ${versionPrograma("octoking")} · Gratis`,
  },

  // Capturas hechas en Octoking con ilustraciones propias de Abyss
  fotos: [
    {
      src: "img/programas/octoking/fotos/cap1.webp",
      titulo: "Espacio de trabajo",
      texto: "Un cartel hecho en Octoking: herramientas a la izquierda, la mesa de trabajo al centro y los paneles a la derecha.",
    },
    {
      src: "img/programas/octoking/fotos/cap2.webp",
      titulo: "Puntos de ancla",
      texto: "Con la Selección directa editas cada ancla, y la barra de tareas muestra lo que puedes hacer con lo que elegiste.",
    },
    {
      src: "img/programas/octoking/fotos/cap3.webp",
      titulo: "Íconos y capas",
      texto: "Un set de íconos vectoriales y el panel Capas, donde cada pieza es un grupo que puedes editar.",
    },
  ],

  caracteristicas: [
    {
      titulo: "Pluma y curvas",
      texto: "Pluma, selección directa y curvatura con anclas y manejadores Bézier reales, y una barra de tareas según lo que tengas seleccionado.",
    },
    {
      titulo: "Buscatrazos",
      texto: "Une, resta, interseca y divide formas con operaciones exactas, y crea figuras nuevas con el Creador de formas.",
    },
    {
      titulo: "Color y degradados",
      texto: "Rellenos y trazos, muestras, degradados lineales y radiales, mallas de degradado y fusiones suaves entre formas.",
    },
    {
      titulo: "Texto y tipografía",
      texto: "Texto con estilos de carácter y párrafo, texto en trazado y entre marcos, también en idiomas de derecha a izquierda.",
    },
    {
      titulo: "3D y perspectiva",
      texto: "Revolución 3D con sombreado vectorial, cuadrícula de perspectiva y distorsión de envolvente.",
    },
    {
      titulo: "Y muchas funciones más",
      texto: "Varias mesas de trabajo, repetición radial, cotas, símbolos, pinceles, capas, exportar para pantallas y mucho más por descubrir.",
    },
  ],

  ficha: [
    ["Tipo", "Editor vectorial"],
    ["Categoría", "Imagen y diseño"],
    ["Versión", versionPrograma("octoking")],
    ["Disponible en", "Navegador · Windows próximamente"],
    ["Abre", "SVG, PDF, AI, EPS, DXF, PNG, JPG y más"],
    ["Exporta", "SVG, PDF, PNG, JPG, WebP y PSD"],
  ],
});
