/* ==========================================================
   ABYSS SUITE — Lógica de la interfaz
   ----------------------------------------------------------
   La misma interfaz de Abyss Web (menú, inicio, página de cada
   programa), pero los botones instalan, abren y actualizan las
   versiones de Windows a través del programa Abyss.exe.

   Comunicación con el programa:
   - la página manda:  window.ipc.postMessage(JSON) con { accion, id }
       acciones: "listo", "instalar", "abrir" (con pase), "desinstalar",
                 "actualizar-suite", "buscar", "enlace" (con url),
                 "pendiente-visto"
   - "abrir" lleva el pase que da el servidor (/api/pase) solo con la sesión
     abierta; el programa no se abre sin él (desde la 26.12.4)
   - el programa responde llamando a window.abyssEstado(estado):
       { version, cargando, sinConexion, error, aviso,
         suite: { version, nueva, tarea },
         programas: { id: { disponible, tamano, instalada, tarea, abierto } },
         abrir: id o null (un acceso directo pidió abrir ese programa) }
       tarea: null | { fase: "descargando", hecho, total }
                   | { fase: "instalando" } | { fase: "desinstalando" }
                   | { fase: "error", mensaje }
       abierto: true mientras el programa sigue abierto (desde la 0.3.1)

   Fuera del programa (en un navegador) no hay window.ipc: la
   página solo muestra la información y un enlace de descarga.

   1. Estado y mensajes con el programa
   2. Menú lateral
   3. Vistas: Inicio y página del programa
   4. Partes que cambian con el estado (botones, progreso…)
   5. Navegación por #hash
   6. Desinstalar (confirmación), enlaces y menú
   ========================================================== */

(() => {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const programa = (id) => PROGRAMAS.find((p) => p.id === id);

  /* 1. ESTADO Y MENSAJES =================================== */
  const enPrograma = Boolean(window.ipc && window.ipc.postMessage);
  let E = { programas: {}, suite: {} };   // último estado que mandó el programa

  function enviar(accion, datos = {}) {
    if (enPrograma) window.ipc.postMessage(JSON.stringify({ accion, ...datos }));
  }

  // Las versiones pasaron a ser por fecha (año.mes.número). Lo instalado con el nombre de antes
  // es el mismo programa que su primera versión por fecha, así que no se pide actualizarlo.
  const VERSIONES_VIEJAS = { "0.1.0": "26.12.1" };

  let pedidoVisto = null; // el último --abrir atendido (para no abrirlo dos veces)

  // El programa llama a esta función cada vez que algo cambia
  window.abyssEstado = (estado) => {
    const antes = E;
    E = estado || E;
    for (const [id, s] of Object.entries(E.programas || {})) {
      if (s.instalada) s.instalada = VERSIONES_VIEJAS[s.instalada] || s.instalada;
      // Recién instalado (estaba descargando o instalando): para las estadísticas
      const t = antes.programas?.[id]?.tarea?.fase;
      if (s.instalada && !s.tarea && (t === "descargando" || t === "instalando")) {
        window.AbyssCuenta?.evento("instalar", id);
        if (abrirAlTerminar.delete(id)) hacer(id, "abrir");
      }
    }
    // Un acceso directo del menú Inicio pidió abrir un programa (Abyss.exe --abrir <id>)
    if (E.abrir && programa(E.abrir) && E.abrir !== pedidoVisto) {
      const id = (pedidoVisto = E.abrir);
      setTimeout(() => { pedidoVisto = null; }, 3000);
      enviar("pendiente-visto");
      if (E.programas?.[id]?.instalada) hacer(id, "abrir");
      else location.hash = id;
    }
    actualizarPartes();
  };

  const mb = (b) => {
    const m = (b || 0) / 1e6;
    return m < 10 ? `${m.toFixed(1)} MB` : `${Math.round(m)} MB`;
  };

  // Qué se puede hacer con un programa: instalar, abrir, actualizar o nada aún
  function accionDe(id) {
    const s = E.programas?.[id] || {};
    if (s.instalada && s.disponible && esMasNueva(s.disponible, s.instalada)) return "actualizar";
    if (s.instalada) return "abrir";
    if (s.disponible) return "instalar";
    return "proximamente";
  }

  function esMasNueva(a, b) {
    const n = (v) => String(v).replace(/^v/, "").split(".").map((x) => parseInt(x, 10) || 0);
    const [x, y] = [n(a), n(b)];
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
      if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
    }
    return false;
  }

  // Mensajes de error claros: las versiones viejas del programa mandaban detalles técnicos
  // ("No se pudo descargar: https://…: Connection Failed…"); aquí se dejan solo en palabras simples.
  const ERRORES = [
    [/^No se pudo descargar/, "No se pudo descargar. Revisa tu conexión a internet e inténtalo de nuevo."],
    [/^La descarga se interrumpió/, "La descarga se interrumpió. Inténtalo de nuevo."],
    [/^No se pudo guardar|^No se pudo escribir/, "No se pudo guardar el programa. Revisa que haya espacio libre e inténtalo de nuevo."],
    [/^El archivo descargado no es|^La descarga llegó dañada/, "La descarga llegó dañada. Inténtalo de nuevo."],
    [/^No se pudo actualizar/, "No se pudo actualizar Abyss Suite. Ciérrala y vuelve a abrirla."],
    [/^No se pudo conectar con Abyss/, "No se pudo conectar con Abyss. Revisa tu conexión a internet."],
  ];

  function textoError(mensaje = "") {
    const claro = ERRORES.find(([patron]) => patron.test(mensaje));
    if (claro) return claro[1];
    return mensaje.split(/:\s/)[0].replace(/\.?$/, ".");
  }

  const TEXTO_ACCION = { instalar: "Instalar", abrir: "Abrir", actualizar: "Actualizar", proximamente: "Próximamente" };

  // Desde esta versión Abyss.exe le pasa el pase al programa (las anteriores no saben hacerlo)
  const SUITE_CON_PASE = "26.12.4";
  const abrirAlTerminar = new Set(); // programas que se abren solos al terminar de actualizarse

  // Instalar, actualizar o abrir un programa: antes se revisa la cuenta con el servidor
  let trasEntrar = null; // lo que se pidió sin sesión: se hace en cuanto entra
  window.AbyssCuenta?.alCambiar(() => {
    if (trasEntrar && window.AbyssCuenta.puedeUsar()) {
      const { id, accion } = trasEntrar;
      trasEntrar = null;
      hacer(id, accion);
    }
  });

  async function hacer(id, accion) {
    if (window.AbyssCuenta && !(await window.AbyssCuenta.verificar())) {
      trasEntrar = { id, accion };
      return;
    }
    const p = programa(id);
    // Una versión vieja del programa se actualiza antes de abrirse, y después se abre sola
    if (accion === "abrir" && accionDe(id) === "actualizar") {
      abrirAlTerminar.add(id);
      avisar(`Primero se actualiza ${p.nombre}; se abre al terminar.`);
      accion = "actualizar";
    }
    if (accion === "instalar" || accion === "actualizar") return enviar("instalar", { id });
    if (accion !== "abrir") return;
    if (esMasNueva(SUITE_CON_PASE, E.version || "0")) {
      avisar("Primero se actualiza Abyss Suite. Después vuelve a pulsar Abrir.");
      return enviar("actualizar-suite");
    }
    // El pase lo da el servidor solo con la sesión abierta; sin él, el programa no abre
    let pase;
    try {
      ({ pase } = await window.AbyssCuenta.pedir("/pase", { cuerpo: { programa: id } }));
    } catch (e) {
      return avisar(`No se pudo abrir ${p.nombre}: ${e.message}`);
    }
    enviar("abrir", { id, pase });
    window.AbyssCuenta.evento("abrir", id); // para las estadísticas
  }

  // Un aviso de la página en la barra (como los de Abyss.exe), se quita solo
  let avisoPagina = "", relojPagina = 0;
  function avisar(texto) {
    avisoPagina = texto;
    clearTimeout(relojPagina);
    relojPagina = setTimeout(() => { avisoPagina = ""; actualizarPartes(); }, 7000);
    actualizarPartes();
  }


  /* 2. MENÚ LATERAL ======================================== */
  const ICONO_INICIO = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10.5 12 4l8 6.5V20h-5.5v-6h-5v6H4z"/></svg>`;
  const ICONO_FLECHA = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;
  const ICONO_ABRIR = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;
  const ICONO_BASURA = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg>`;
  const ICONO_DESCARGA = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>`;

  function dibujarMenu() {
    const enlaces = PROGRAMAS.map((p) => `
      <a class="lateral__enlace" href="#${p.id}" data-ruta="${p.id}" style="--acento:${p.acento}">
        <img src="${imagenesPrograma(p.id).emoji}" alt="">
        <span class="lateral__texto">${p.nombre}</span>
        <span class="lateral__insignia" data-parte="insignia" data-id="${p.id}"></span>
      </a>`).join("");

    $("#lateral-nav").innerHTML = `
      <section class="lateral__grupo">
        <a class="lateral__enlace lateral__enlace--inicio" href="#" data-ruta="">
          ${ICONO_INICIO}
          <span class="lateral__texto">Inicio</span>
        </a>
      </section>
      <section class="lateral__grupo">
        <h2 class="lateral__titulo">Suite</h2>
        ${enlaces}
      </section>`;
  }


  /* 3. VISTAS ============================================== */

  // Inicio: bienvenida, aviso de Abyss Suite nueva y una tarjeta por programa.
  // Instalado: la tarjeta va a color y al tocarla abre el programa.
  // Sin instalar: va en blanco y negro y lleva a su página para instalarlo.
  function vistaInicio() {
    const bloques = PROGRAMAS.map((p, i) => `
      <a class="herramienta" href="#${p.id}" data-tarjeta="${p.id}" style="--acento:${p.acento}">
        <header class="herramienta__arriba">
          <span>${posicionTarjeta(i)}</span>
          <span data-parte="estado" data-id="${p.id}">${p.estado}</span>
        </header>
        <div class="herramienta__titulo">
          <img src="${imagenesPrograma(p.id).logo}" alt="">
          <div>
            <h3>${p.nombre}</h3>
            ${etiquetasTarjeta(p)}
          </div>
        </div>
        <p class="herramienta__descripcion">${p.descripcion}</p>
        <span class="herramienta__abrir suite-accion" data-parte="tarjeta" data-id="${p.id}"></span>
      </a>`).join("");

    const fuera = enPrograma ? "" : `
      <div class="suite-fuera">
        <p>Esta es la interfaz de <strong>Abyss Suite</strong>. Para instalar y abrir los programas en tu computadora,
        descarga Abyss Suite para Windows.</p>
        <a class="boton-abrir" href="suite/Abyss.exe" download>Descargar Abyss Suite ${ICONO_FLECHA}</a>
      </div>`;

    return `
      <section class="bienvenida">
        <p class="etiqueta">Accesos rápidos</p>
        <h1>¿Qué vas a crear hoy?</h1>
        <p>Elige un programa del menú o de la lista. Instálalo una sola vez y ábrelo desde aquí; Abyss Suite lo mantiene actualizado.</p>
      </section>
      ${fuera}
      <div data-parte="suite"></div>
      <section class="suite-grupo" data-grupo="instalados" hidden>
        <h2 class="suite-grupo__titulo">Instalados <span data-numero></span></h2>
        <div class="herramientas"></div>
      </section>
      <section class="suite-grupo" data-grupo="sin-instalar">
        <h2 class="suite-grupo__titulo"><span data-titulo>${enPrograma ? "Sin instalar" : "Programas"}</span> <span data-numero></span></h2>
        <div class="herramientas">${bloques}</div>
      </section>`;
  }

  // Reparte las tarjetas del inicio: arriba las instaladas y abajo las demás (primero las que se
  // pueden instalar, después las que llegan pronto). Solo mueve las tarjetas cuando algo cambia.
  function repartirTarjetas() {
    const instalados = document.querySelector('[data-grupo="instalados"]');
    const resto = document.querySelector('[data-grupo="sin-instalar"]');
    if (!instalados || !resto) return;
    const s = (id) => E.programas?.[id] || {};
    const orden = (p) => (s(p.id).instalada ? 0 : s(p.id).disponible ? 1 : 2);
    const clave = PROGRAMAS.map((p) => (enPrograma ? orden(p) : 1)).join("");
    if (resto.dataset.clave === clave) return; // nada cambió desde la última vez
    resto.dataset.clave = clave;
    const tarjeta = (id) => document.querySelector(`[data-tarjeta="${id}"]`);
    const lista = PROGRAMAS.map((p, i) => ({ p, i, o: enPrograma ? orden(p) : 1 }))
      .sort((a, b) => a.o - b.o || a.i - b.i);
    for (const { p, o } of lista) {
      const el = tarjeta(p.id);
      if (el) (o === 0 ? instalados : resto).querySelector(".herramientas").appendChild(el);
    }
    for (const g of [instalados, resto]) {
      const n = g.querySelectorAll("[data-tarjeta]").length;
      g.hidden = n === 0;
      g.querySelector("[data-numero]").textContent = n;
    }
  }

  // Página del programa: la misma de Abyss Web, con el rectángulo de acceso para instalar o abrir
  function vistaPrograma(p) {
    const d = PAGINAS_PROGRAMA[p.id] || {};
    const acceso = plantillaDescarga({
      etiqueta: "Acceso",
      titulo: `Usa ${p.nombre}`,
      texto: `<span data-parte="explica" data-id="${p.id}"></span>`,
      boton: `<div class="suite-control" data-parte="control" data-id="${p.id}"></div>`,
      nota: `<span data-parte="nota" data-id="${p.id}"></span>`,
    }, d.coloresLogo || []);

    // Ficha técnica: "Disponible en" y "Versión" dependen de lo que hay para Windows
    const ficha = (d.ficha || []).filter(([dato]) => dato !== "Disponible en" && dato !== "Versión");
    ficha.splice(Math.min(3, ficha.length), 0, ["Disponible en", `<span data-parte="disponible" data-id="${p.id}"></span>`]);
    ficha.push(["Versión", `<span data-parte="version" data-id="${p.id}"></span>`]);

    return `
      <section class="pagina-programa" style="--acento:${p.acento}">
        ${logoPrograma(p.id)}
        <h1 class="pagina-programa__titulo" aria-label="${p.nombre}">
          <span class="pagina-programa__efecto" id="titulo-programa"></span>
        </h1>
        <p class="pagina-programa__intro">${(d.intro || p.descripcion).replace("directo en tu navegador y ", "")}</p>
        ${etiquetasPrograma(p.id)}
      </section>
      <div class="programa" style="--acento:${p.acento}">
        ${acceso}
        ${galeriaPrograma(d.fotos || [])}
        ${funcionesPrograma(d.caracteristicas || [], d.resumenFunciones)}
        ${fichaPrograma(ficha, p.nombre)}
      </div>`;
  }

  // Efectos de la página del programa (nombre con vidrio y galería)
  let limpiarPagina = null;

  function montarPrograma(p) {
    const lienzo = $("#titulo-programa");
    const efecto = window.crearWarpText
      ? window.crearWarpText(lienzo, {
          ...TITULO_CATALOGO,
          text: p.nombre,
          align: "center",
          fontFamily: "Amarante",
          fontWeight: 400,
          fontSize: TAMANO_TITULO_PROGRAMA,
          letterSpacing: 0,
          lineHeight: 1,
        })
      : null;
    if (!efecto) lienzo.textContent = p.nombre;
    const quitarGaleria = activarGaleria($("#contenido"), p.id);
    limpiarPagina = () => {
      efecto?.destruir();
      quitarGaleria();
    };
  }


  /* 4. PARTES QUE CAMBIAN CON EL ESTADO ==================== */
  const barraProgreso = (t) => {
    const frac = t.total ? Math.min(1, t.hecho / t.total) : 0;
    const texto = t.total ? `${mb(t.hecho)} de ${mb(t.total)}` : "Descargando…";
    return `<span class="suite-progreso" style="--avance:${(frac * 100).toFixed(1)}%"><span>${texto}</span></span>`;
  };

  const PARTES = {
    // Abajo de cada tarjeta del inicio
    tarjeta(id) {
      const t = E.programas?.[id]?.tarea;
      if (t?.fase === "descargando") return barraProgreso(t);
      if (t?.fase === "instalando") return `<span>Instalando…</span>`;
      if (t?.fase === "desinstalando") return `<span>Desinstalando…</span>`;
      const a = enPrograma ? accionDe(id) : "ver";
      const error = t?.fase === "error" ? `<em class="suite-error">${textoError(t.mensaje)}</em>` : "";
      if (a === "ver") return `<span>Ver</span> <span aria-hidden="true">↗</span>`;
      if (a === "proximamente") return `<span>Próximamente</span>${error}`;
      if (a === "instalar") return `<span>Ver e instalar</span>${error} <span aria-hidden="true">↗</span>`;
      return `<span class="suite-accion__texto" data-accion="${a}">${TEXTO_ACCION[a]}</span>${error} <span aria-hidden="true">↗</span>`;
    },

    // Arriba a la derecha de cada tarjeta
    estado(id) {
      const s = E.programas?.[id] || {};
      if (s.abierto) return "Abierto";
      if (s.instalada) return "Instalado";
      if (enPrograma && !s.disponible) return "Próximamente";
      return programa(id).estado;
    },

    // Insignia en el menú lateral
    insignia(id) {
      const a = enPrograma ? accionDe(id) : "";
      return a === "actualizar" ? "Nuevo" : "";
    },

    // Rectángulo de acceso: un bloque como "Elige cómo usar" de la página.
    // Instalado: "Abrir" arriba y, abajo, "Desinstalar" y "Actualizar" (solo si hay versión nueva)
    control(id) {
      const p = programa(id);
      const s = E.programas?.[id] || {};
      const t = s.tarea;
      if (!enPrograma) return `<a class="boton-abrir" href="suite/Abyss.exe" download>Descargar Abyss Suite ${ICONO_FLECHA}</a>`;
      if (t?.fase === "descargando") return barraProgreso(t);
      if (t?.fase === "instalando") return `<span class="boton-abrir boton-abrir--quieto">Instalando…</span>`;
      if (t?.fase === "desinstalando") return `<span class="boton-abrir boton-abrir--quieto">Desinstalando…</span>`;
      const a = accionDe(id);
      const error = t?.fase === "error" ? `<p class="suite-error">${textoError(t.mensaje)}</p>` : "";
      if (a === "proximamente") return `<span class="boton-abrir boton-abrir--quieto">Próximamente</span>`;
      if (!s.instalada) {
        return `<button class="boton-abrir" type="button" data-accion="instalar">Instalar ${p.nombre} ${ICONO_FLECHA}</button>${error}`;
      }
      const opciones = [`<button type="button" class="catalogo-descarga__opcion" data-accion="desinstalar">${ICONO_BASURA}Desinstalar</button>`];
      if (a === "actualizar") opciones.push(`<button type="button" class="catalogo-descarga__opcion" data-accion="actualizar">${ICONO_DESCARGA}Actualizar</button>`);
      return `
        <div class="catalogo-descarga__bloque suite-bloque">
          <button type="button" class="catalogo-descarga__encabezado suite-bloque__abrir" data-accion="abrir">Abrir ${p.nombre} ${ICONO_ABRIR}</button>
          <div class="catalogo-descarga__opciones">${opciones.join("")}</div>
        </div>
        ${error}`;
    },

    nota(id) {
      const s = E.programas?.[id] || {};
      if (s.abierto) return `Abierto ahora · versión ${s.instalada}`;
      if (s.instalada) return `Instalado · versión ${s.instalada}`;
      if (s.disponible) return `Versión ${s.disponible} · Windows`;
      return "Disponible en Abyss Web";
    },

    explica(id) {
      const s = E.programas?.[id] || {};
      if (!enPrograma) return "Instálalo en tu computadora con Abyss Suite para Windows, o úsalo en tu navegador con Abyss Web.";
      switch (accionDe(id)) {
        case "instalar": return `Instálalo en tu computadora y ábrelo desde Abyss Suite. Se descarga una sola vez${s.tamano ? ` (${mb(s.tamano)})` : ""}.`;
        case "abrir": return s.abierto ? `${programa(id).nombre} está abierto. Puedes seguir usando Abyss Suite mientras tanto.` : "Ya está instalado en tu computadora. Ábrelo cuando quieras desde aquí o desde el menú Inicio.";
        case "actualizar": return `Hay una versión nueva (${s.disponible}). Actualízalo para tener las últimas mejoras.`;
        default: return "La versión para Windows llegará pronto a Abyss Suite. Mientras tanto, úsalo en tu navegador con Abyss Web.";
      }
    },

    disponible(id) {
      return E.programas?.[id]?.disponible ? "Windows · Navegador" : "Navegador · Windows próximamente";
    },

    version(id) {
      const s = E.programas?.[id] || {};
      if (!s.disponible) return "—";
      return `${s.disponible}${s.tamano ? ` · ${mb(s.tamano)}` : ""}${s.instalada ? ` · instalada ${s.instalada}` : ""}`;
    },

    // Aviso de versión nueva de Abyss Suite (arriba del inicio)
    suite() {
      const s = E.suite || {};
      if (!s.nueva) return "";
      const t = s.tarea;
      const control = t?.fase === "descargando" ? barraProgreso(t)
        : t?.fase === "error" ? `<p class="suite-error">${textoError(t.mensaje)}</p>`
        : `<button class="boton-abrir" type="button" data-accion="actualizar-suite">Actualizar ahora ${ICONO_FLECHA}</button>`;
      return `
        <section class="suite-nueva">
          <div>
            <p class="etiqueta">Abyss Suite</p>
            <h2>Hay una versión nueva: ${s.version}</h2>
            <p>Tienes la ${E.version}. Se actualiza en unos segundos y se vuelve a abrir sola.</p>
          </div>
          <div class="suite-control">${control}</div>
        </section>`;
    },
  };

  let avisoVisto = null, avisoOculto = false, avisoReloj = 0;

  function actualizarPartes() {
    repartirTarjetas();
    document.querySelectorAll("[data-tarjeta]").forEach((el) => {
      el.classList.toggle("herramienta--sin-instalar", enPrograma && !E.programas?.[el.dataset.tarjeta]?.instalada);
    });
    document.querySelectorAll("[data-parte]").forEach((el) => {
      const hacerParte = PARTES[el.dataset.parte];
      if (!hacerParte) return;
      const html = hacerParte(el.dataset.id);
      if (el.innerHTML !== html) el.innerHTML = html;
    });
    // Los avisos ("Abriendo…", "… está listo") se quitan solos a los 5 segundos
    if (E.aviso !== avisoVisto) {
      avisoVisto = E.aviso;
      avisoOculto = false;
      clearTimeout(avisoReloj);
      if (E.aviso) avisoReloj = setTimeout(() => { avisoOculto = true; actualizarPartes(); }, 5000);
    }
    const aviso = avisoPagina || (E.sinConexion ? "Sin conexión: mostrando la última lista" : (E.error && textoError(E.error)) || (avisoOculto ? "" : E.aviso) || "");
    $("#barra-aviso").textContent = aviso;
    $("#buscar").textContent = E.cargando ? "Buscando…" : "Buscar actualizaciones";
  }


  /* 5. NAVEGACIÓN ========================================== */
  function mostrar() {
    const id = location.hash.replace(/^#/, "");
    const p = programa(id);

    limpiarPagina?.();
    limpiarPagina = null;
    $("#contenido").innerHTML = p ? vistaPrograma(p) : vistaInicio();
    if (p) montarPrograma(p);
    $("#contenido").scrollTop = 0;
    $("#barra-ruta").innerHTML = p ? `<a href="#">Inicio</a> <span>/</span> ${p.nombre}` : "Inicio";
    document.title = p ? `${p.nombre} — Abyss Suite` : "Abyss Suite";
    document.querySelectorAll("[data-ruta]").forEach((a) =>
      a.classList.toggle("activo", a.dataset.ruta === (p ? p.id : ""))
    );
    actualizarPartes();
    $("#app").classList.remove("menu-abierto");
  }

  window.addEventListener("hashchange", mostrar);


  /* 6. BOTONES, DESINSTALAR, ENLACES Y MENÚ ================ */
  document.addEventListener("click", (e) => {
    // Botones de instalar, abrir, actualizar…
    const boton = e.target.closest("[data-accion]");
    if (boton && boton.closest("[data-parte]")) {
      e.preventDefault();
      e.stopPropagation();
      const id = boton.closest("[data-id]")?.dataset.id;
      const accion = boton.dataset.accion;
      if (accion === "desinstalar") return pedirDesinstalar(id);
      if (accion === "actualizar-suite") return enviar("actualizar-suite");
      if (accion === "proximamente") return;
      return hacer(id, accion);
    }
    // Tarjeta del inicio de un programa instalado: lo abre (sin instalar, lleva a su página)
    const tarjeta = e.target.closest("[data-tarjeta]");
    if (tarjeta && enPrograma && E.programas?.[tarjeta.dataset.tarjeta]?.instalada) {
      e.preventDefault();
      const t = E.programas[tarjeta.dataset.tarjeta].tarea;
      if (!t || t.fase === "error") hacer(tarjeta.dataset.tarjeta, "abrir");
      return;
    }
    // Dentro del programa, los enlaces a otras páginas se abren en el navegador
    const enlace = e.target.closest("a[href]");
    if (enlace && enPrograma) {
      const href = enlace.getAttribute("href");
      if (!href.startsWith("#") && !enlace.hasAttribute("download")) {
        e.preventDefault();
        enviar("enlace", { url: new URL(href, location.href).href });
      }
    }
  });

  $("#buscar").addEventListener("click", () => enviar("buscar"));

  // Recargar: vuelve a cargar la página (con los últimos cambios) y la lista de programas.
  // Lo que se esté descargando sigue: eso lo hace el programa, no la página.
  function recargar() {
    enviar("buscar");
    location.reload();
  }
  $("#recargar").addEventListener("click", recargar);
  document.addEventListener("keydown", (e) => {
    if (e.key === "F5" || (e.ctrlKey && e.key.toLowerCase() === "r")) {
      e.preventDefault();
      recargar();
    }
  });

  const aviso = $("#aviso");
  let porDesinstalar = null;

  function pedirDesinstalar(id) {
    const p = programa(id);
    porDesinstalar = id;
    $("#aviso-titulo").textContent = `¿Desinstalar ${p.nombre}?`;
    $("#aviso-texto").textContent = `${p.nombre} se quitará de esta computadora. Tus archivos y proyectos no se borran, y puedes volver a instalarlo cuando quieras.`;
    aviso.hidden = false;
    aviso.querySelector('[data-accion="cancelar"]').focus();
  }

  function cerrarAviso() {
    aviso.hidden = true;
    porDesinstalar = null;
  }

  aviso.addEventListener("click", (e) => {
    const accion = e.target.closest("[data-accion]")?.dataset.accion;
    if (e.target === aviso || accion === "cancelar") return cerrarAviso();
    if (accion === "aceptar") {
      enviar("desinstalar", { id: porDesinstalar });
      cerrarAviso();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !aviso.hidden) cerrarAviso();
  });

  const app = $("#app");
  $("#plegar").addEventListener("click", () => {
    const plegado = app.classList.toggle("plegado");
    $("#plegar").setAttribute("aria-label", plegado ? "Desplegar menú" : "Plegar menú");
  });
  $("#abrir-menu").addEventListener("click", () => app.classList.toggle("menu-abierto"));


  /* INICIO ================================================= */
  dibujarMenu();
  mostrar();
  enviar("listo"); // el programa responde con el estado
})();
