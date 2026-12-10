/* ==========================================================
   PÁGINA DE PROGRAMA: MANTLING  (desde la pestaña Programas)
   - Diseño: js/plantilla-programa.js
   - Nombre, logo, color, etc.: js/catalogo-programas.js
   - Capturas: img/programas/mantling/fotos/
   ========================================================== */

registrarPrograma("mantling", {
  coloresLogo: ["#e62828", "#ff7a7a", "#8a0f0f"], // rojos de la manta raya

  intro: `
    Mantling es el programa de dibujo técnico de Abyss, inspirado en AutoCAD. Dibuja planos y
    piezas en 2D con medidas exactas, usa la línea de comandos, referencias a objetos, capas,
    cotas, sombreados y bloques, y trabaja con archivos DWG y DXF, todo directo en tu navegador y en español.`,

  // Rectángulo de acceso (mismo diseño que la descarga de Abyss Suite)
  acceso: {
    titulo: "Usa Mantling",
    texto: "Ábrelo ahora en tu navegador, sin instalar nada. Pronto también estará en Abyss Suite para Windows.",
    encabezado: "Elige cómo usar",
    opciones: [
      { icono: "navegador", texto: "Navegador", enlace: "web.html#mantling" }, // su página en Abyss Web
      { icono: "instalar", texto: "Abyss Suite", enlace: "#abyss-suite" },
    ],
    nota: `Versión ${versionPrograma("mantling")} · Gratis`,
  },

  // Capturas hechas en Mantling con dibujos propios de Abyss
  fotos: [
    {
      src: "img/programas/mantling/fotos/cap1.webp",
      titulo: "Espacio de trabajo",
      texto: "El plano de una casa en Mantling: herramientas a la izquierda, el dibujo al centro y Capas y Propiedades a la derecha.",
    },
    {
      src: "img/programas/mantling/fotos/cap2.webp",
      titulo: "Cotas y medidas",
      texto: "Una pieza mecánica acotada, con cotas lineales, de radio y de diámetro, ejes y un rótulo.",
    },
    {
      src: "img/programas/mantling/fotos/cap3.webp",
      titulo: "Capas",
      texto: "El plano de un parque organizado en capas de colores: árboles, caminos, agua, bancas y juegos.",
    },
  ],

  caracteristicas: [
    {
      titulo: "Dibujo preciso",
      texto: "Líneas, círculos, arcos, polilíneas y splines con coordenadas exactas, modo orto, rastreo polar y referencias a objetos.",
    },
    {
      titulo: "Línea de comandos",
      texto: "Escribe comandos como LÍNEA, DESFASE o RECORTAR, con opciones en pantalla, historial y entrada dinámica junto al cursor.",
    },
    {
      titulo: "Cotas y textos",
      texto: "Cotas lineales, alineadas, de radio y de ángulo, directrices múltiples, textos de varias líneas y tablas.",
    },
    {
      titulo: "Capas y bloques",
      texto: "Organiza el dibujo en capas con color y tipo de línea, y reutiliza piezas como bloques con atributos.",
    },
    {
      titulo: "Edición",
      texto: "Desfase, recorte, alargue, empalme, chaflán, simetría y matrices para editar rápido sin perder precisión.",
    },
    {
      titulo: "Y muchas funciones más",
      texto: "Sombreados, presentaciones para imprimir, restricciones paramétricas, vista 3D, exportar a PDF y SVG y mucho más por descubrir.",
    },
  ],

  ficha: [
    ["Tipo", "Dibujo técnico y diseño asistido (CAD)"],
    ["Categoría", "Arquitectura e ingeniería"],
    ["Versión", versionPrograma("mantling")],
    ["Disponible en", "Navegador · Windows próximamente"],
    ["Abre", "DWG, DXF y más"],
    ["Exporta", "DWG, DXF, PDF, SVG y PNG"],
  ],
});
