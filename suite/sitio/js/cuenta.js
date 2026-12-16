/* ==========================================================
   ABYSS — Cuenta (inicio de sesión del equipo de desarrollo)
   ----------------------------------------------------------
   Se usa en la página (index.html), en Abyss Web (web.html), en
   Abyss Suite (suite.html) y en el panel (panel.html).

   - Cualquier elemento con el atributo data-cuenta abre la ventana
     de la cuenta (ej. el botón "Cuenta" del encabezado).
   - Las cuentas no son correos: son nombre@dominio del instituto
     (el equipo de Abyss usa @abyss.dev; cada instituto, el suyo).
   - No hay registro: Abyss crea los institutos y su cuenta principal,
     y cada instituto crea las de sus maestros y alumnos (panel.html).
     La primera cuenta (administrador de Abyss) se crea una sola vez con
     la clave inicial que se pone en Cloudflare.
   - El servidor está en functions/api (Cloudflare Pages Functions).
   - Las páginas con <html data-solo-con-cuenta> (Abyss Web y Abyss Suite) y el
     panel no se pueden usar sin entrar: la ventana no se cierra hasta tener sesión.

   Uso desde otros scripts:
     AbyssCuenta.estado            → { listo, disponible, configurado, usuario }
     AbyssCuenta.alCambiar(fn)     → fn(estado) cada vez que cambia
     AbyssCuenta.abrir()           → muestra la ventana
     AbyssCuenta.conSesion()       → true si hay una sesión lista para usar
     AbyssCuenta.puedeUsar()       → true si además puede usar esta página (Web y
                                     Suite piden membresía activa; el equipo de Abyss no)
     AbyssCuenta.verificar()       → pregunta al servidor si la sesión sigue; si no, pide entrar
     AbyssCuenta.evento(e, prog)   → cuenta algo para las estadísticas
   ========================================================== */

(() => {
  "use strict";

  const API = "/api";
  const estado = { listo: false, disponible: false, configurado: true, usuario: null, aviso: "" };
  const oyentes = [];

  /* 1. SERVIDOR ============================================ */
  async function pedir(ruta, opciones = {}) {
    let r;
    try {
      r = await fetch(API + ruta, {
        credentials: "same-origin",
        headers: opciones.cuerpo ? { "content-type": "application/json" } : {},
        method: opciones.metodo || (opciones.cuerpo ? "POST" : "GET"),
        body: opciones.cuerpo ? JSON.stringify(opciones.cuerpo) : undefined,
      });
    } catch {
      throw new Error("No hay conexión con Abyss. Revisa tu internet.");
    }
    const tipo = r.headers.get("content-type") || "";
    if (!tipo.includes("application/json")) throw new Error("Las cuentas no están disponibles aquí.");
    const datos = await r.json();
    if (!r.ok) {
      const e = new Error(datos.error || "Algo salió mal. Inténtalo de nuevo.");
      e.estado = r.status;
      throw e;
    }
    return datos;
  }

  async function cargar() {
    try {
      const d = await pedir("/sesion");
      Object.assign(estado, { listo: true, disponible: true, configurado: d.configurado, usuario: d.usuario, aviso: "" });
    } catch (e) {
      Object.assign(estado, { listo: true, disponible: false, usuario: null, aviso: e.message });
    }
    avisar();
  }

  const conSesion = () => Boolean(estado.usuario && !estado.usuario.cambiarContrasena);
  // Membresía activa (o del equipo de Abyss, que no la necesita)
  const conMembresia = () => ["equipo", "activa"].includes(estado.usuario?.membresia?.estado);
  // En Abyss Web y Abyss Suite hace falta la membresía; en el panel basta la sesión
  const puedeUsar = () => conSesion() && (enPanel || conMembresia());

  // Antes de abrir o instalar un programa: ¿la sesión sigue abierta en el servidor?
  // Si no hay internet en ese momento, vale la sesión que ya se había revisado.
  async function verificar() {
    try {
      const d = await pedir("/sesion");
      Object.assign(estado, { listo: true, disponible: true, configurado: d.configurado, usuario: d.usuario, aviso: "" });
      avisar();
    } catch {
      /* sin conexión: se queda la sesión de antes */
    }
    if (puedeUsar()) return true;
    abrir();
    return false;
  }

  function avisar() {
    actualizarBotones();
    if (soloConCuenta && !puedeUsar() && fondo.hidden) abrir();
    oyentes.forEach((fn) => fn(estado));
    if (!fondo.hidden) dibujar();
  }

  // Estadísticas: no guarda quién fue, solo cuenta
  function evento(nombre, programa = "") {
    try {
      fetch(API + "/evento", {
        method: "POST",
        keepalive: true,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ evento: nombre, programa }),
      }).catch(() => {});
    } catch {
      /* sin conexión: no se cuenta */
    }
  }


  /* 2. VENTANA ============================================= */
  // Mismo diseño que la ventana "Desinstalar" de Abyss Suite (estilos en css/cuenta.css)
  const fondo = document.createElement("div");
  fondo.className = "ventana";
  fondo.hidden = true;
  fondo.innerHTML = `
    <div class="ventana__caja" role="dialog" aria-modal="true" aria-labelledby="cuenta-titulo">
      <button class="ventana__cerrar" type="button" data-cerrar aria-label="Cerrar">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
      </button>
      <div class="ventana__cuerpo"></div>
    </div>`;
  document.body.appendChild(fondo);
  const cuerpo = fondo.querySelector(".ventana__cuerpo");

  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const DOMINIO_ABYSS = "abyss.dev";
  const enPanel = /\/panel(\.html)?$/.test(location.pathname);
  // Abyss Web, Abyss Suite y el panel solo se usan con cuenta
  const soloConCuenta = enPanel || document.documentElement.hasAttribute("data-solo-con-cuenta");
  const nombrePagina = enPanel ? "el panel" : /suite/.test(location.pathname) ? "Abyss Suite" : "Abyss Web";
  const enSuite = Boolean(window.ipc && window.ipc.postMessage);
  const FLECHA = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;

  const campo = (nombre, etiqueta, tipo = "text", extra = "", sufijo = "") => `
    <label class="ventana__campo">
      <span>${etiqueta}</span>
      ${sufijo
        ? `<span class="ventana__sufijo"><input name="${nombre}" type="${tipo}" ${extra} required><em>${sufijo}</em></span>`
        : `<input name="${nombre}" type="${tipo}" ${extra} required>`}
    </label>`;

  const cabeza = (etiqueta, titulo, texto) => `
    <p class="ventana__etiqueta">${etiqueta}</p>
    <h2 class="ventana__titulo" id="cuenta-titulo">${titulo}</h2>
    ${texto ? `<p class="ventana__texto">${texto}</p>` : ""}`;

  // Términos y privacidad: en la página, junto a esta; en Abyss Suite (archivos locales), en la web
  const WEB_LEGAL = /^https?:$/.test(location.protocol) && !/^(127\.|localhost$|tauri\.)/.test(location.hostname) ? "/" : "https://abyss-cv5.pages.dev/";

  const formulario = (tipo, etiqueta, titulo, texto, campos, boton) => `
    <form data-form="${tipo}">
      ${cabeza(etiqueta, titulo, texto)}
      <div class="ventana__campos">${campos}</div>
      <p class="ventana__error" role="alert"></p>
      <div class="ventana__botones"><button class="ventana__principal" type="submit">${boton} ${FLECHA}</button></div>
    </form>`;

  // Lo que abre el botón del panel según el rol
  const textoPanel = (u) => (u.rol === "admin" || u.rol === "desarrollador") ? "Abrir el panel"
    : u.rol === "instituto" || u.rol === "administracion" ? "Mi instituto" : "Mi cuenta";

  const fechaLarga = (f) => new Date(f).toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric" });

  // Cómo está la membresía, en una frase corta
  function textoMembresia(m) {
    if (m.estado === "activa") return `Activa hasta el ${fechaLarga(m.vence)}${m.pendiente ? " · tiene otra por activar" : ""}`;
    if (m.estado === "sin-activar") return `Sin activar (${m.pendiente.meses} ${m.pendiente.meses === 1 ? "mes" : "meses"})`;
    if (m.estado === "vencida") return `Vencida el ${fechaLarga(m.vencio)}`;
    return "Sin licencia";
  }

  // Abyss Web y Abyss Suite sin membresía activa: activarla o pedirla al instituto
  function vistaSinMembresia(u) {
    const m = u.membresia || {};
    const textos = {
      "sin-activar": ["Activa tu licencia", `${esc(u.instituto)} te dio una licencia de ${m.pendiente?.meses} ${m.pendiente?.meses === 1 ? "mes" : "meses"}. Empieza a contar desde que la actives.`],
      vencida: ["Tu licencia venció", `Venció el ${fechaLarga(m.vencio)}. Para seguir usando ${nombrePagina}, comunícate con administración.`],
      "sin-membresia": ["Sin licencia", `Para usar ${nombrePagina} tu cuenta necesita una licencia. Comunícate con administración.`],
    }[m.estado] || ["Sin licencia", ""];
    return `
      ${cabeza(esc(u.cuenta), textos[0], textos[1])}
      <p class="ventana__error" role="alert"></p>
      <div class="ventana__botones">
        <button type="button" data-salir>Cerrar sesión</button>
        ${m.estado === "sin-activar" ? `<button type="button" class="ventana__principal" data-activar>Activar ${FLECHA}</button>` : `<button type="button" data-reintentar>Ya la tengo</button>`}
      </div>`;
  }

  async function activarMembresia(boton) {
    const mal = cuerpo.querySelector(".ventana__error");
    boton.disabled = true;
    try {
      const r = await pedir("/membresia", { metodo: "POST", cuerpo: {} });
      estado.usuario = r.usuario;
      avisar();
      if (soloConCuenta && puedeUsar() && !enPanel) cerrar();
      else dibujar();
    } catch (err) {
      if (mal) mal.textContent = err.message;
      boton.disabled = false;
    }
  }

  function vista() {
    if (!estado.listo) return cabeza("Cuenta", "Cargando…", "");
    if (!estado.disponible) {
      return `${cabeza("Cuenta", "Cuentas no disponibles", `${esc(estado.aviso)}${soloConCuenta ? ` Para usar ${nombrePagina} hay que revisar tu cuenta.` : ""}`)}
        <div class="ventana__botones"><button class="ventana__principal" type="button" data-reintentar>Reintentar ${FLECHA}</button></div>`;
    }
    const u = estado.usuario;
    if (u && u.cambiarContrasena) {
      return formulario("contrasena", "Primera vez", "Elige tu contraseña",
        "Entraste con una contraseña temporal. Cámbiala por una tuya para seguir.",
        campo("actual", "Contraseña temporal", "password", 'autocomplete="current-password"')
        + campo("nueva", "Contraseña nueva (mínimo 10 caracteres)", "password", 'autocomplete="new-password" minlength="10"')
        + campo("repetir", "Repite la contraseña nueva", "password", 'autocomplete="new-password" minlength="10"'),
        "Guardar contraseña");
    }
    if (u && !enPanel && soloConCuenta && !conMembresia()) return vistaSinMembresia(u);
    if (u) {
      const m = u.membresia || {};
      return `
        ${cabeza(esc(u.instituto), esc(u.nombre), "")}
        <div class="ventana__campos">
          <div class="ventana__fila">
            <div class="ventana__dato"><span>Cuenta</span><strong>${esc(u.cuenta)}</strong></div>
            <div class="ventana__dato"><span>Rol</span><strong>${esc(u.nombreRol)}</strong></div>
          </div>
          ${m.estado === "equipo" ? "" : `<div class="ventana__dato"><span>Licencia</span><strong>${textoMembresia(m)}</strong></div>`}
        </div>
        <p class="ventana__error" role="alert"></p>
        <div class="ventana__botones">
          <button type="button" data-salir>Cerrar sesión</button>
          ${m.pendiente ? `<button type="button" data-activar${enPanel ? ' class="ventana__principal"' : ""}>Activar ${m.pendiente.meses} ${m.pendiente.meses === 1 ? "mes" : "meses"}</button>` : ""}
          ${enPanel ? "" : `<a class="ventana__principal" href="panel.html">${textoPanel(u)} ${FLECHA}</a>`}
        </div>`;
    }
    if (!estado.configurado) {
      return formulario("configurar", "Primera vez", "Cuenta de administrador",
        "Es la primera cuenta de Abyss. Necesitas la clave inicial que pusiste en Cloudflare; las demás cuentas se crean desde el panel.",
        campo("clave", "Clave inicial", "password", 'autocomplete="off"')
        + campo("nombre", "Tu nombre", "text", 'autocomplete="name" maxlength="80"')
        + campo("usuario", "Tu cuenta", "text", 'autocomplete="off" maxlength="40" autocapitalize="none" spellcheck="false" placeholder="luis"', `@${DOMINIO_ABYSS}`)
        + `<div class="ventana__fila">
            ${campo("contrasena", "Contraseña", "password", 'autocomplete="new-password" minlength="10" placeholder="Mínimo 10"')}
            ${campo("repetir", "Repítela", "password", 'autocomplete="new-password" minlength="10"')}
          </div>`,
        "Crear cuenta");
    }
    return formulario("entrar", "Cuenta", "Iniciar sesión",
      `${soloConCuenta ? `Para usar ${nombrePagina} necesitas tu cuenta. ` : ""}Entra con la cuenta que te dio tu instituto o Abyss. Si no tienes una, pídesela a tu instituto.`,
      campo("cuenta", "Cuenta", "text", 'autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="nombre@instituto.edu"')
      + campo("contrasena", "Contraseña", "password", 'autocomplete="current-password"')
      + `<p class="ventana__nota"><strong>¿Olvidaste tu contraseña?</strong> Pídele a la administración de tu instituto que te ponga una nueva desde el panel.</p>`
      + `<p class="ventana__nota">Al entrar aceptas los <a href="${WEB_LEGAL}#terminos" target="_blank" rel="noopener">Términos de uso</a> y el <a href="${WEB_LEGAL}#privacidad" target="_blank" rel="noopener">Aviso de privacidad</a>.</p>`,
      "Entrar");
  }

  function dibujar() {
    // Donde la cuenta es obligatoria, la ventana no se puede cerrar sin sesión
    fondo.querySelector(".ventana__cerrar").hidden = soloConCuenta && !puedeUsar();
    cuerpo.innerHTML = vista();
    cuerpo.querySelector("input")?.focus();
  }

  function abrir() {
    fondo.hidden = false;
    document.documentElement.classList.add("ventana-abierta");
    dibujar();
    if (!estado.listo) cargar();
  }

  function cerrar() {
    if (soloConCuenta && !puedeUsar()) return; // aquí hay que entrar (y tener membresía)
    fondo.hidden = true;
    document.documentElement.classList.remove("ventana-abierta");
  }

  fondo.addEventListener("click", (e) => {
    if (e.target === fondo || e.target.closest("[data-cerrar]")) cerrar();
    if (e.target.closest("[data-salir]")) salir();
    if (e.target.closest("[data-activar]")) activarMembresia(e.target.closest("[data-activar]"));
    if (e.target.closest("[data-reintentar]")) {
      estado.listo = false;
      dibujar();
      cargar();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !fondo.hidden) cerrar();
  });

  async function salir() {
    try {
      await pedir("/sesion", { metodo: "DELETE" });
    } catch {
      /* igual se olvida en esta página */
    }
    estado.usuario = null;
    avisar();
    dibujar();
  }

  cuerpo.addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.target;
    const datos = Object.fromEntries(new FormData(form));
    const mal = form.querySelector(".ventana__error");
    const boton = form.querySelector("button[type=submit]");
    mal.textContent = "";
    if ("repetir" in datos && datos.repetir !== (datos.nueva ?? datos.contrasena)) {
      mal.textContent = "Las contraseñas no son iguales.";
      return;
    }
    boton.disabled = true;
    try {
      if (form.dataset.form === "entrar") {
        const d = await pedir("/sesion", { cuerpo: { cuenta: datos.cuenta, contrasena: datos.contrasena } });
        estado.usuario = d.usuario;
      } else if (form.dataset.form === "configurar") {
        const d = await pedir("/configurar", { cuerpo: datos });
        estado.usuario = d.usuario;
        estado.configurado = true;
      } else if (form.dataset.form === "contrasena") {
        await pedir("/contrasena", { cuerpo: { actual: datos.actual, nueva: datos.nueva } });
        estado.usuario = { ...estado.usuario, cambiarContrasena: false };
      }
      avisar();
      dibujar();
      if (soloConCuenta && puedeUsar()) cerrar();
    } catch (err) {
      mal.textContent = err.message;
      boton.disabled = false;
    }
  });


  /* 3. BOTONES "CUENTA" ==================================== */
  function actualizarBotones() {
    const u = estado.usuario;
    document.querySelectorAll("[data-cuenta]").forEach((b) => {
      const texto = b.querySelector("[data-cuenta-texto]") || b;
      texto.textContent = u ? u.nombre.split(" ")[0] : "Cuenta";
      b.classList.toggle("con-sesion", Boolean(u));
    });
  }

  // Descargas de Abyss Suite (para las estadísticas)
  document.addEventListener("click", (e) => {
    if (e.target.closest('a[href$="suite/Abyss.exe"]')) evento("descarga-suite");
  });

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-cuenta]");
    if (!b) return;
    e.preventDefault();
    abrir();
  });


  /* 4. INICIO ============================================== */
  window.AbyssCuenta = {
    estado,
    pedir,
    evento,
    abrir,
    cerrar,
    conSesion,
    puedeUsar,
    verificar,
    recargar: cargar,
    alCambiar(fn) {
      oyentes.push(fn);
      if (estado.listo) fn(estado);
    },
    enSuite,
  };
  cargar();
})();
