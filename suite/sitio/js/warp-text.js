/* ==========================================================
   WARP TEXT — Vidrio que se ondula sobre texto o imágenes (WebGL2)
   ----------------------------------------------------------
   Adaptación a JavaScript normal (sin React y sin la librería
   ogl) del componente <WarpText /> de React Bits.

   Uso con texto:
     const efecto = crearWarpText(elemento, { text: "Hola", fontFamily: "Amarante" });

   Uso con lo que quieras dibujar (imágenes, íconos…):
     const efecto = crearWarpText(elemento, {
       dibujar: async (ctx, ancho, alto) => { ... },  // dibuja en un canvas 2D
     });

     efecto.actualizar();  // vuelve a dibujar (ej. después de un hover)
     efecto.destruir();    // quitar el efecto

   Opciones (todas opcionales):
     text, color, align ("center" | "left"), fontSize, fontWeight,
     fontFamily, letterSpacing, lineHeight, warpStrength, warpScale,
     speed, lens ("bulge" | "pinch" | "swirl"), pointerInfluence,
     pointerStrength, refraction, chromatic, idleDrift, ripple,
     clickRipple, intro, dibujar
   ========================================================== */

(() => {
  "use strict";

  const LENS_MODES = { bulge: 0, pinch: 1, swirl: 2 };
  const INTRO_MS = 1600;
  const RIPPLE_LIFE = 1.6;
  const MAX_CLICKS = 4;

  const PREDETERMINADO = {
    text: "Bend the moment",
    color: "currentColor",
    align: "center",
    warpStrength: 0.08,
    warpScale: 1.7,
    speed: 0.55,
    pointerInfluence: 0.42,
    pointerStrength: 0.38,
    refraction: 0.018,
    chromatic: 0,
    ripple: true,
    clickRipple: true,
    idleDrift: 0.2,
    lens: "bulge",
    intro: true,
    fontSize: "clamp(3rem, 10vw, 9rem)",
    fontWeight: 800,
    fontFamily: "inherit",
    letterSpacing: "-0.06em",
    lineHeight: 0.9,
  };


  /* --- Shaders (el fragment es el del componente original) -- */
  const VERTEX = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

  const FRAGMENT = `#version 300 es
precision highp float;

uniform sampler2D uTextTexture;
uniform vec2 uResolution;
uniform vec2 uPointer;
uniform float uPointerActive;
uniform float uTime;
uniform float uWarpStrength;
uniform float uWarpScale;
uniform float uSpeed;
uniform float uPointerInfluence;
uniform float uPointerStrength;
uniform float uRefraction;
uniform float uChromatic;
uniform float uRipple;
uniform float uMotion;
uniform float uLens;
uniform float uIntro;
uniform float uReveal;
uniform float uBackdrop;
uniform vec4 uClicks[4];

in vec2 vUv;
out vec4 fragColor;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    value += amplitude * noise(p);
    p *= 2.02;
    amplitude *= 0.5;
  }
  return value;
}

vec4 sampleText(vec2 uv) {
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    return vec4(0.0);
  }
  return texture(uTextTexture, uv);
}

void main() {
  vec2 uv = vUv;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  float time = uTime * uSpeed;
  float scale = max(uWarpScale, 0.001);

  vec2 drift = vec2(time * 0.055, -time * 0.045);
  float n1 = fbm(uv * scale * 3.1 + drift);
  float n2 = fbm((uv + 19.17) * scale * 3.4 - drift.yx);
  vec2 ambient = (vec2(n1, n2) - 0.5) * (uWarpStrength * 0.045 * uMotion + uIntro * 0.18);

  vec2 pointerDelta = uv - uPointer;
  vec2 aspectDelta = vec2(pointerDelta.x * aspect, pointerDelta.y);
  float dist = length(aspectDelta);
  float radius = max(uPointerInfluence, 0.001);
  float t = clamp(dist / radius, 0.0, 1.0);
  float lens = smoothstep(radius, 0.0, dist) * uPointerActive;
  float bulge = t * (1.0 - t) * (1.0 - t) * 6.75 * uPointerActive;
  vec2 dir = dist > 0.0001 ? vec2(aspectDelta.x / aspect, aspectDelta.y) / dist : vec2(0.0);

  float rippleWave = sin(dist * 28.0 - time * 4.2) * 0.5 + 0.5;
  float rippleRing = (rippleWave - 0.5) * uRipple;
  vec2 pointerWarp = dir * rippleRing * bulge * uPointerStrength * 0.016;

  if (uLens > 1.5) {
    float twist = (1.0 - t) * (1.0 - t) * uPointerActive * uPointerStrength * 2.4;
    float s = sin(twist);
    float c = cos(twist);
    vec2 turned = vec2(aspectDelta.x * c - aspectDelta.y * s, aspectDelta.x * s + aspectDelta.y * c);
    pointerWarp += vec2(turned.x / aspect, turned.y) - pointerDelta;
  } else {
    float side = uLens > 0.5 ? -1.0 : 1.0;
    pointerWarp -= dir * side * bulge * uPointerStrength * 0.045;
  }

  vec2 shock = vec2(0.0);
  float shockLight = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 click = uClicks[i];
    if (click.w <= 0.0) continue;
    vec2 clickDelta = uv - click.xy;
    vec2 clickAspect = vec2(clickDelta.x * aspect, clickDelta.y);
    float clickDist = length(clickAspect);
    float age = click.z;
    float offset = (clickDist - age * 0.9) / (0.06 + age * 0.06);
    float fade = 1.0 - smoothstep(0.0, 1.6, age);
    float energy = exp(-offset * offset) * fade * smoothstep(0.0, 0.08, age) * click.w;
    vec2 clickDir = clickDist > 0.0001 ? vec2(clickAspect.x / aspect, clickAspect.y) / clickDist : vec2(0.0);
    shock -= clickDir * offset * energy * 0.09;
    shockLight += energy;
  }

  vec2 bend = pointerWarp + shock;
  vec2 rest = uv + ambient;
  vec2 splitDir = ambient + bend;
  float splitLen = length(splitDir);
  splitDir = splitLen > 0.00001 ? splitDir / splitLen : vec2(0.7071, 0.7071);
  vec2 split = splitDir * uRefraction * 0.16 * (0.35 + lens * 1.65 + uIntro * 3.0);
  float dispersion = uChromatic * 0.5;

  vec3 ink = vec3(0.0);
  vec3 cover = vec3(0.0);
  vec3 weight = vec3(0.0);
  for (int i = 0; i < 7; i++) {
    float k = 1.0 - float(i) / 3.0;
    vec4 tap = sampleText(rest + bend * (1.0 + dispersion * k) + split * k);
    vec3 band = vec3(max(k, 0.0), 1.0 - abs(k), max(-k, 0.0));
    ink += tap.rgb * band;
    cover += tap.a * band;
    weight += band;
  }
  ink /= weight;
  cover /= weight;
  float a = max(max(cover.r, cover.g), cover.b);
  vec3 color = ink + (a - cover) * uBackdrop;
  color = min(color + (lens + shockLight * 0.5) * cover.g * 0.055, vec3(a));
  fragColor = vec4(color, a) * uReveal;
}`;

  const UNIFORMES = [
    "uTextTexture", "uResolution", "uPointer", "uPointerActive", "uTime",
    "uWarpStrength", "uWarpScale", "uSpeed", "uPointerInfluence", "uPointerStrength",
    "uRefraction", "uChromatic", "uRipple", "uMotion", "uLens", "uIntro",
    "uReveal", "uBackdrop", "uClicks",
  ];


  /* --- Utilidades ------------------------------------------- */
  const valorFuente = (v) => (typeof v === "number" ? `${v}px` : v);
  const suave = (v) => v * v * (3 - 2 * v);

  function luminancia(color) {
    const probe = document.createElement("canvas");
    probe.width = probe.height = 1;
    const ctx = probe.getContext("2d", { willReadFrequently: true });
    if (!ctx) return 1;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  }

  function medirLinea(ctx, linea, espaciado) {
    const letras = Array.from(linea);
    const ancho = letras.reduce((w, l) => w + ctx.measureText(l).width, 0);
    return ancho + Math.max(0, letras.length - 1) * espaciado;
  }

  function dibujarLinea(ctx, linea, x, y, espaciado, alinear) {
    const letras = Array.from(linea);
    let cursor = alinear === "left" ? x : x - medirLinea(ctx, linea, espaciado) / 2;
    letras.forEach((letra, i) => {
      ctx.fillText(letra, cursor, y);
      cursor += ctx.measureText(letra).width + (i === letras.length - 1 ? 0 : espaciado);
    });
  }

  // Dibuja el texto en un canvas 2D que luego se usa como textura
  function crearCanvasTexto(contenedor, ancho, alto, dpr, o) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.floor(ancho * dpr));
    canvas.height = Math.max(1, Math.floor(alto * dpr));
    const ctx = canvas.getContext("2d");
    if (!ctx) return { canvas, tinta: o.color };

    // Un <span> oculto resuelve tamaños CSS (clamp, em…) a píxeles
    const probe = document.createElement("span");
    probe.textContent = o.text;
    Object.assign(probe.style, {
      position: "absolute",
      visibility: "hidden",
      pointerEvents: "none",
      whiteSpace: "pre",
      inset: "0 auto auto 0",
      color: o.color,
      fontFamily: o.fontFamily,
      fontSize: valorFuente(o.fontSize),
      fontWeight: String(o.fontWeight),
      letterSpacing: valorFuente(o.letterSpacing),
      lineHeight: typeof o.lineHeight === "number" ? String(o.lineHeight) : o.lineHeight,
    });
    contenedor.appendChild(probe);
    const cs = getComputedStyle(probe);
    let tamano = parseFloat(cs.fontSize) || 96;
    const tinta = cs.color || o.color;
    const familia = cs.fontFamily || "sans-serif";
    const peso = cs.fontWeight || String(o.fontWeight);
    let espaciado = cs.letterSpacing === "normal" ? 0 : parseFloat(cs.letterSpacing) || 0;
    let interlineado = parseFloat(cs.lineHeight);
    if (!Number.isFinite(interlineado)) {
      interlineado = tamano * (typeof o.lineHeight === "number" ? o.lineHeight : 0.92);
    }
    probe.remove();

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, ancho, alto);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = tinta;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const lineas = String(o.text || "").split("\n");
    const aplicarFuente = () => (ctx.font = `${peso} ${tamano}px ${familia}`);
    aplicarFuente();

    // Margen para que la deformación no corte las letras
    const margenX = o.align === "left" ? Math.min(ancho * 0.04, 24) : ancho * 0.07;
    const maxAncho = ancho - margenX * 2;
    const maxAlto = alto * 0.78;
    const masAncha = Math.max(...lineas.map((l) => medirLinea(ctx, l, espaciado)), 1);
    const altoBloque = Math.max(interlineado * lineas.length, 1);
    const ajuste = Math.min(1, maxAncho / masAncha, maxAlto / altoBloque);

    if (ajuste < 1) {
      tamano *= ajuste;
      espaciado *= ajuste;
      interlineado *= ajuste;
      aplicarFuente();
    }

    const x = o.align === "left" ? margenX : ancho / 2;
    const inicioY = alto / 2 - (interlineado * (lineas.length - 1)) / 2;
    lineas.forEach((l, i) => dibujarLinea(ctx, l, x, inicioY + i * interlineado, espaciado, o.align));

    return { canvas, tinta };
  }

  function compilar(gl, tipo, fuente) {
    const shader = gl.createShader(tipo);
    gl.shaderSource(shader, fuente);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(shader));
    }
    return shader;
  }


  /* --- Efecto ------------------------------------------------ */
  function crearWarpText(contenedor, opciones = {}) {
    const o = { ...PREDETERMINADO, ...opciones };

    const conDibujo = typeof o.dibujar === "function";
    contenedor.classList.add("warp-text");
    if (!conDibujo) {
      contenedor.setAttribute("role", "img");
      contenedor.setAttribute("aria-label", o.text);
    }

    // Si no hay WebGL2, se muestra el texto normal
    const mostrarRespaldo = () => {
      const span = document.createElement("span");
      span.className = "warp-text__respaldo";
      span.textContent = o.text;
      Object.assign(span.style, {
        fontFamily: o.fontFamily,
        fontWeight: String(o.fontWeight),
        fontSize: valorFuente(o.fontSize),
        letterSpacing: valorFuente(o.letterSpacing),
        lineHeight: String(o.lineHeight),
        justifyContent: o.align === "left" ? "flex-start" : "center",
      });
      contenedor.appendChild(span);
    };

    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true });
    const sinEfecto = {
      actualizar() {},
      destruir() { if (!conDibujo) contenedor.innerHTML = ""; },
    };

    if (!gl) {
      if (!conDibujo) mostrarRespaldo();
      return sinEfecto;
    }
    contenedor.appendChild(canvas);

    // Programa
    const programa = gl.createProgram();
    gl.attachShader(programa, compilar(gl, gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(programa, compilar(gl, gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(programa);
    if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(programa));
      canvas.remove();
      if (!conDibujo) mostrarRespaldo();
      return sinEfecto;
    }
    const u = {};
    UNIFORMES.forEach((n) => (u[n] = gl.getUniformLocation(programa, n)));
    const vao = gl.createVertexArray();

    // Textura del texto
    const textura = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, textura);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    // Estado
    let sinMovimiento = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let destruido = false;
    let visible = true;
    let textoListo = false;
    let versionTexto = 0;
    let intro = o.intro && !sinMovimiento ? 0 : 1;
    let ultimoCuadro = 0;
    let fondoOscuro = 0;
    const inicio = performance.now();
    const puntero = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, activo: 0, objetivo: 0 };
    const clics = new Float32Array(MAX_CLICKS * 4);
    let ranuraClic = 0;

    function dibujar(tiempo, introAjuste, revelado) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(programa);
      gl.bindVertexArray(vao);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, textura);
      gl.uniform1i(u.uTextTexture, 0);
      gl.uniform2f(u.uResolution, canvas.width, canvas.height);
      gl.uniform2f(u.uPointer, puntero.x, puntero.y);
      gl.uniform1f(u.uPointerActive, sinMovimiento ? puntero.activo * 0.35 : puntero.activo);
      gl.uniform1f(u.uTime, sinMovimiento ? 0 : tiempo);
      gl.uniform1f(u.uWarpStrength, o.warpStrength);
      gl.uniform1f(u.uWarpScale, o.warpScale);
      gl.uniform1f(u.uSpeed, o.speed);
      gl.uniform1f(u.uPointerInfluence, o.pointerInfluence);
      gl.uniform1f(u.uPointerStrength, o.pointerStrength);
      gl.uniform1f(u.uRefraction, o.refraction);
      gl.uniform1f(u.uChromatic, o.chromatic);
      gl.uniform1f(u.uRipple, o.ripple ? 1 : 0);
      gl.uniform1f(u.uMotion, sinMovimiento ? 0 : 1);
      gl.uniform1f(u.uLens, LENS_MODES[o.lens] ?? 0);
      gl.uniform1f(u.uIntro, introAjuste);
      gl.uniform1f(u.uReveal, revelado);
      gl.uniform1f(u.uBackdrop, fondoOscuro);
      gl.uniform4fv(u.uClicks, clics);

      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    async function rasterizar() {
      const version = ++versionTexto;
      try {
        await document.fonts?.load?.(`${o.fontWeight} 100px ${o.fontFamily}`);
        await document.fonts?.ready;
      } catch { /* sin fuentes personalizadas: se usa la de respaldo */ }
      if (destruido || version !== versionTexto) return;

      const caja = contenedor.getBoundingClientRect();
      if (caja.width <= 0 || caja.height <= 0) return;

      const dpr = Math.min(devicePixelRatio || 1, 2);
      let lienzo;
      let tinta = "#fff";

      if (conDibujo) {
        // Dibujo propio (imágenes, íconos…)
        lienzo = document.createElement("canvas");
        lienzo.width = Math.max(1, Math.floor(caja.width * dpr));
        lienzo.height = Math.max(1, Math.floor(caja.height * dpr));
        const ctx = lienzo.getContext("2d");
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        await o.dibujar(ctx, caja.width, caja.height);
        if (destruido || version !== versionTexto) return;
      } else {
        ({ canvas: lienzo, tinta } = crearCanvasTexto(contenedor, caja.width, caja.height, dpr, o));
      }
      gl.bindTexture(gl.TEXTURE_2D, textura);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, lienzo);
      } catch (error) {
        // Pasa al abrir la página como archivo (file://): el navegador no deja
        // usar imágenes en WebGL. Se quita el efecto y queda el contenido normal.
        console.warn("WarpText: no se pudo usar el dibujo; se muestra sin efecto.", error.message);
        apagar();
        return;
      }
      fondoOscuro = luminancia(tinta) < 0.5 ? 1 : 0;
      textoListo = true;
    }

    // Detiene el efecto y quita su canvas (el contenido de abajo queda visible)
    function apagar() {
      destruido = true;
      cancelAnimationFrame(raf);
      canvas.remove();
      if (!conDibujo) mostrarRespaldo();
    }

    function redimensionar() {
      if (destruido) return;
      const caja = contenedor.getBoundingClientRect();
      if (caja.width <= 0 || caja.height <= 0) return;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(caja.width * dpr);
      canvas.height = Math.round(caja.height * dpr);
      rasterizar();
    }

    function bucle(ahora) {
      raf = 0;
      if (destruido || !visible || document.hidden) return;

      const tiempo = (ahora - inicio) * 0.001;
      const delta = ultimoCuadro ? Math.min(ahora - ultimoCuadro, 50) : 16;
      ultimoCuadro = ahora;

      if (textoListo && intro < 1) intro = Math.min(1, intro + delta / INTRO_MS);
      const resto = 1 - intro;

      // El "lente" sigue al mouse, o deambula solo si el mouse no está
      const deriva = Math.min(Math.max(o.idleDrift, 0), 1);
      const encima = puntero.objetivo > 0;
      const libreX = 0.5 + Math.sin(tiempo * 0.33) * (0.08 + deriva * 0.2);
      const libreY = 0.5 + Math.cos(tiempo * 0.27) * (0.06 + deriva * 0.2);
      const seguir = 1 - Math.exp(-delta / (encima ? 130 : 470));
      puntero.x += ((encima ? puntero.tx : libreX) - puntero.x) * seguir;
      puntero.y += ((encima ? puntero.ty : libreY) - puntero.y) * seguir;
      puntero.activo += ((encima ? 1 : deriva) - puntero.activo) * (1 - Math.exp(-delta / 270));

      for (let i = 0; i < MAX_CLICKS; i++) {
        if (clics[i * 4 + 3] <= 0) continue;
        clics[i * 4 + 2] += delta / 1000;
        if (clics[i * 4 + 2] > RIPPLE_LIFE) clics[i * 4 + 3] = 0;
      }

      dibujar(tiempo, resto * resto * resto, textoListo ? suave(Math.min(1, intro / 0.45)) : 0);
      raf = requestAnimationFrame(bucle);
    }

    const despertar = () => {
      if (!raf && visible && !document.hidden && !destruido) raf = requestAnimationFrame(bucle);
    };

    // Eventos
    const alMover = (e) => {
      if (e.pointerType === "touch") return;
      const caja = canvas.getBoundingClientRect();
      puntero.tx = (e.clientX - caja.left) / caja.width;
      puntero.ty = 1 - (e.clientY - caja.top) / caja.height;
      puntero.objetivo = 1;
    };
    const alSalir = () => (puntero.objetivo = 0);
    const alPulsar = (e) => {
      if (!o.clickRipple) return;
      const caja = canvas.getBoundingClientRect();
      const i = ranuraClic * 4;
      ranuraClic = (ranuraClic + 1) % MAX_CLICKS;
      clics[i] = (e.clientX - caja.left) / caja.width;
      clics[i + 1] = 1 - (e.clientY - caja.top) / caja.height;
      clics[i + 2] = 0;
      clics[i + 3] = sinMovimiento ? 0.35 : 1;
    };
    const alCambiarVisibilidad = () => {
      ultimoCuadro = 0;
      despertar();
    };

    const observadorTamano = new ResizeObserver(redimensionar);
    observadorTamano.observe(contenedor);
    const observadorVista = new IntersectionObserver(([entrada]) => {
      visible = entrada.isIntersecting;
      if (visible) {
        ultimoCuadro = 0;
        despertar();
      }
    });
    observadorVista.observe(contenedor);

    // Los eventos se escuchan en el contenedor: así, con un dibujo propio,
    // lo que está debajo del canvas sigue recibiendo el mouse
    contenedor.addEventListener("pointermove", alMover);
    contenedor.addEventListener("pointerleave", alSalir);
    contenedor.addEventListener("pointerdown", alPulsar);
    document.addEventListener("visibilitychange", alCambiarVisibilidad);

    redimensionar();
    despertar();

    return {
      actualizar: rasterizar,
      destruir() {
        destruido = true;
        cancelAnimationFrame(raf);
        observadorTamano.disconnect();
        observadorVista.disconnect();
        contenedor.removeEventListener("pointermove", alMover);
        contenedor.removeEventListener("pointerleave", alSalir);
        contenedor.removeEventListener("pointerdown", alPulsar);
        document.removeEventListener("visibilitychange", alCambiarVisibilidad);
        gl.deleteTexture(textura);
        gl.deleteVertexArray(vao);
        gl.deleteProgram(programa);
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        // Con texto el contenedor es solo del efecto; con dibujo propio se conserva su contenido
        if (conDibujo) canvas.remove();
        else contenedor.innerHTML = "";
      },
    };
  }

  window.crearWarpText = crearWarpText;
})();
