/* ==========================================================
   PÁGINA DE PROGRAMA: WHALSING  (desde la pestaña Programas)
   - Diseño: js/plantilla-programa.js
   - Nombre, logo, color, etc.: js/catalogo-programas.js
   - Capturas: img/programas/whalsing/fotos/
   ========================================================== */

registrarPrograma("whalsing", {
  coloresLogo: ["#ea77ff", "#f3b0ff", "#a43cc2"], // morados de la ballena

  intro: `
    Whalsing es la estación de audio digital de Abyss, inspirada en Pro Tools. Graba, edita y
    mezcla música y audio en pistas, escribe melodías MIDI, agrega efectos e instrumentos y
    exporta tu mezcla final, todo directo en tu navegador y en español.`,

  // Rectángulo de acceso (mismo diseño que la descarga de Abyss Suite)
  acceso: {
    titulo: "Usa Whalsing",
    texto: "Ábrelo ahora en tu navegador, sin instalar nada. Pronto también estará en Abyss Suite para Windows.",
    encabezado: "Elige cómo usar",
    opciones: [
      { icono: "navegador", texto: "Navegador", enlace: "web.html#whalsing" }, // su página en Abyss Web
      { icono: "instalar", texto: "Abyss Suite", enlace: "#abyss-suite" },
    ],
    nota: `Versión ${versionPrograma("whalsing")} · Gratis`,
  },

  // Capturas hechas en Whalsing con una canción propia de Abyss
  fotos: [
    {
      src: "img/programas/whalsing/fotos/cap1.webp",
      titulo: "Ventana de edición",
      texto: "Una canción con batería, bajo, acordes, lluvia y una melodía MIDI, ordenada con marcadores de Intro, Estrofa, Coro y Final.",
    },
    {
      src: "img/programas/whalsing/fotos/cap2.webp",
      titulo: "Ventana de mezcla",
      texto: "Un canal por pista con faders, medidores, paneo, inserciones y envíos para mezclar la canción.",
    },
    {
      src: "img/programas/whalsing/fotos/cap3.webp",
      titulo: "Editor MIDI",
      texto: "Las notas de la melodía en un piano roll, con su velocidad debajo, listas para moverlas y editarlas.",
    },
  ],

  caracteristicas: [
    {
      titulo: "Grabación y edición",
      texto: "Pistas de audio y MIDI ilimitadas, cortes, fundidos, rejilla, modos de edición y deshacer ilimitado.",
    },
    {
      titulo: "Mezcla",
      texto: "Faders, paneo, solo y silencio, buses, envíos e inserciones con medidores en cada canal.",
    },
    {
      titulo: "MIDI e instrumentos",
      texto: "Piano roll, cuantización, velocidades e instrumentos virtuales como el sampler incluido.",
    },
    {
      titulo: "Efectos",
      texto: "Ecualizador, compresor, reverberación, retardo y procesos AudioSuite para tus clips.",
    },
    {
      titulo: "Automatización",
      texto: "Graba y dibuja cambios de volumen, paneo y parámetros de efectos a lo largo de la canción.",
    },
    {
      titulo: "Y muchas funciones más",
      texto: "Marcadores, mapa de tempo, grupos, ubicaciones de memoria, exportación de la mezcla y mucho más por descubrir.",
    },
  ],

  ficha: [
    ["Tipo", "Estación de audio digital (DAW)"],
    ["Categoría", "Audio"],
    ["Versión", versionPrograma("whalsing")],
    ["Disponible en", "Navegador · Windows próximamente"],
    ["Abre", "Sesiones de Whalsing, WAV, MP3, FLAC, OGG y MIDI"],
    ["Exporta", "WAV, AIFF, FLAC, MP3, AAC, OGG y más"],
  ],
});
