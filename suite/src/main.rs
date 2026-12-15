//! Abyss Suite: instala, abre y actualiza los programas de Abyss en la computadora.
//!
//! La interfaz es una página de Abyss (`suite.html`, con el mismo diseño que Abyss Web) que se
//! muestra en una ventana con WebView2, el motor de Edge que trae Windows. La página pide las
//! acciones con `window.ipc.postMessage` y este programa las hace (descargar, instalar, abrir,
//! desinstalar, actualizarse) y le responde con `window.abyssEstado(estado)`.
//!
//! - Con internet, la página se carga del sitio: cualquier cambio de diseño se ve sin publicar
//!   otro programa. Sin internet, se usa la copia que va dentro del programa (`sitio/`).
//! - Solo la página de Abyss puede pedir acciones: cualquier otra dirección se abre en el
//!   navegador y sus mensajes se ignoran.
#![cfg_attr(windows, windows_subsystem = "windows")]

mod catalogo;
mod instalar;
mod sitio;
mod ventanas;

use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use serde_json::{json, Value};
use tao::dpi::LogicalSize;
use tao::event::{Event, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoopBuilder, EventLoopProxy};
use tao::window::{Icon, WindowBuilder};
use wry::{WebContext, WebViewBuilder};

use catalogo::{Catalogo, Programa};

const VERSION: &str = env!("CARGO_PKG_VERSION");
/// La página de Abyss en internet. `ABYSS_SITIO` la cambia (pruebas).
fn sitio() -> String {
    std::env::var("ABYSS_SITIO").unwrap_or_else(|_| "https://abyss-cv5.pages.dev".to_string())
}
/// La copia de la página que va dentro del programa (protocolo propio `abyss`).
#[cfg(windows)]
const LOCAL: &str = "http://abyss.localhost";
#[cfg(not(windows))]
const LOCAL: &str = "abyss://localhost";

/// Mensajes al bucle de la ventana.
enum Evento {
    /// Algo cambió: mandar el estado a la página.
    Estado,
    /// Abyss Suite se actualizó y ya abrió la versión nueva.
    Salir,
    /// Ya se sabe qué página mostrar (la de internet o la copia interna).
    Cargar(String),
    /// Se abrió un programa: Abyss Suite se oculta mientras se usa.
    Ocultar,
    /// Se cerraron los programas: Abyss Suite vuelve a aparecer.
    Mostrar,
}

/// Lo que hace un programa ahora mismo.
#[derive(Clone)]
enum Tarea {
    Descargando { hecho: u64, total: u64 },
    Instalando,
    Desinstalando,
    Error(String),
}

impl Tarea {
    fn json(&self) -> Value {
        match self {
            Tarea::Descargando { hecho, total } => json!({"fase": "descargando", "hecho": hecho, "total": total}),
            Tarea::Instalando => json!({"fase": "instalando"}),
            Tarea::Desinstalando => json!({"fase": "desinstalando"}),
            Tarea::Error(m) => json!({"fase": "error", "mensaje": m}),
        }
    }
}

#[derive(Default)]
struct Datos {
    catalogo: Option<Catalogo>,
    sin_conexion: bool,
    cargando: bool,
    error: Option<String>,
    aviso: Option<String>,
    tareas: HashMap<String, Tarea>,
    /// Cuántas ventanas de cada programa abrió la suite y siguen abiertas.
    abiertos: HashMap<String, u32>,
    /// Para borrar el aviso de la barra unos segundos después (cada aviso nuevo suma 1).
    aviso_n: u64,
    instalados: HashMap<String, String>,
    suite: Option<Tarea>,
    /// Un acceso directo pidió abrir este programa (`--abrir <id>`): la página lo abre.
    abrir: Option<String>,
}

/// El estado compartido entre la ventana y los hilos que descargan.
#[derive(Clone)]
struct Suite {
    datos: Arc<Mutex<Datos>>,
    aviso: EventLoopProxy<Evento>,
}

impl Suite {
    fn cambiar(&self, f: impl FnOnce(&mut Datos)) {
        if let Ok(mut d) = self.datos.lock() {
            f(&mut d);
        }
        let _ = self.aviso.send_event(Evento::Estado);
    }

    /// Muestra un aviso en la barra y lo quita a los pocos segundos.
    fn avisar(&self, texto: String) {
        let mut n = 0;
        self.cambiar(|d| {
            d.aviso_n += 1;
            n = d.aviso_n;
            d.aviso = Some(texto);
        });
        let s = self.clone();
        std::thread::spawn(move || {
            std::thread::sleep(Duration::from_secs(5));
            s.cambiar(|d| {
                if d.aviso_n == n {
                    d.aviso = None;
                }
            });
        });
    }

    /// El estado como lo lee la página (`window.abyssEstado`).
    fn json(&self) -> Value {
        let Ok(d) = self.datos.lock() else { return json!({}) };
        let mut programas = serde_json::Map::new();
        if let Some(cat) = &d.catalogo {
            for p in &cat.programas {
                programas.insert(
                    p.id.clone(),
                    json!({
                        "disponible": p.version,
                        "tamano": p.tamano,
                        "instalada": d.instalados.get(&p.id),
                        "tarea": d.tareas.get(&p.id).map(Tarea::json),
                        "abierto": d.abiertos.get(&p.id).copied().unwrap_or(0) > 0,
                    }),
                );
            }
        }
        let suite = d.catalogo.as_ref().map(|c| {
            json!({
                "version": c.suite.version,
                "nueva": catalogo::mas_nueva(&c.suite.version, VERSION) && !c.suite.url.is_empty(),
                "tarea": d.suite.as_ref().map(Tarea::json),
            })
        });
        json!({
            "version": VERSION,
            "cargando": d.cargando,
            "sinConexion": d.sin_conexion,
            "error": d.error,
            "aviso": d.aviso,
            "suite": suite.unwrap_or(json!({})),
            "programas": programas,
            "abrir": d.abrir,
        })
    }

    fn programa(&self, id: &str) -> Option<Programa> {
        self.datos.lock().ok()?.catalogo.as_ref()?.programas.iter().find(|p| p.id == id).cloned()
    }

    /// Vuelve a leer la lista de programas y lo que está instalado.
    fn buscar(&self) {
        self.cambiar(|d| d.cargando = true);
        let s = self.clone();
        std::thread::spawn(move || {
            let r = catalogo::cargar();
            s.cambiar(|d| {
                d.cargando = false;
                match r {
                    Ok((cat, en_linea)) => {
                        d.sin_conexion = !en_linea;
                        d.error = None;
                        for p in &cat.programas {
                            match instalar::version_instalada(&p.id) {
                                Some(v) => d.instalados.insert(p.id.clone(), v),
                                None => d.instalados.remove(&p.id),
                            };
                        }
                        d.catalogo = Some(cat);
                    }
                    Err(e) => d.error = Some(e),
                }
            });
        });
    }

    fn instalar(&self, id: &str) {
        let Some(p) = self.programa(id) else { return };
        if self.datos.lock().map(|d| matches!(d.tareas.get(id), Some(Tarea::Descargando { .. } | Tarea::Instalando))).unwrap_or(true) {
            return; // ya se está instalando
        }
        self.cambiar(|d| {
            d.tareas.insert(p.id.clone(), Tarea::Descargando { hecho: 0, total: p.tamano });
        });
        let s = self.clone();
        std::thread::spawn(move || {
            let mut ultimo = Instant::now();
            let r = instalar::instalar(&p, |hecho, total| {
                let total = if total == 0 { p.tamano } else { total };
                let fin = total > 0 && hecho >= total;
                if fin || ultimo.elapsed() > Duration::from_millis(120) {
                    ultimo = Instant::now();
                    s.cambiar(|d| {
                        d.tareas.insert(p.id.clone(), if fin { Tarea::Instalando } else { Tarea::Descargando { hecho, total } });
                    });
                }
            });
            let listo = r.is_ok();
            s.cambiar(|d| match r {
                Ok(()) => {
                    d.tareas.remove(&p.id);
                    if let Some(v) = instalar::version_instalada(&p.id) {
                        d.instalados.insert(p.id.clone(), v);
                    }
                }
                Err(e) => {
                    d.tareas.insert(p.id.clone(), Tarea::Error(e));
                }
            });
            if listo {
                s.avisar(format!("{} está listo.", p.nombre));
            }
        });
    }

    /// Abre el programa y espera (en otro hilo) a que se cierre, para saber si sigue abierto.
    fn abrir(&self, id: &str, pase: &str) {
        let Some(p) = self.programa(id) else { return };
        // Cada programa se abre una sola vez: si ya está abierto, se trae su ventana al frente.
        let abiertos = ventanas::procesos(&p.ejecutable);
        if !abiertos.is_empty() {
            ventanas::traer(&abiertos);
            let ya = self.datos.lock().map(|d| d.abiertos.get(&p.id).copied().unwrap_or(0) > 0).unwrap_or(true);
            if !ya {
                // Se abrió por fuera de la suite: se espera a que se cierre para volver a aparecer.
                self.cambiar(|d| {
                    d.abiertos.insert(p.id.clone(), 1);
                });
                let s = self.clone();
                let exe = p.ejecutable.clone();
                let id = p.id.clone();
                std::thread::spawn(move || {
                    while !ventanas::procesos(&exe).is_empty() {
                        std::thread::sleep(Duration::from_secs(2));
                    }
                    s.cerrado(&id);
                });
            }
            let _ = self.aviso.send_event(Evento::Ocultar);
            return;
        }
        match instalar::abrir(&p, pase) {
            Ok(mut hijo) => {
                self.cambiar(|d| {
                    d.tareas.remove(&p.id);
                    *d.abiertos.entry(p.id.clone()).or_default() += 1;
                });
                self.avisar(format!("Abriendo {}…", p.nombre));
                // La suite se oculta y el programa se abre maximizado.
                let _ = self.aviso.send_event(Evento::Ocultar);
                let pid = hijo.id();
                std::thread::spawn(move || ventanas::maximizar(pid));
                let s = self.clone();
                std::thread::spawn(move || {
                    let _ = hijo.wait();
                    s.cerrado(&p.id);
                });
            }
            Err(e) => self.cambiar(|d| {
                d.tareas.insert(p.id.clone(), Tarea::Error(e));
            }),
        }
    }

    /// Un programa se cerró. Si ya no queda ninguno abierto, Abyss Suite vuelve a aparecer.
    fn cerrado(&self, id: &str) {
        let mut ninguno = false;
        self.cambiar(|d| {
            if let Some(n) = d.abiertos.get_mut(id) {
                *n = n.saturating_sub(1);
            }
            ninguno = d.abiertos.values().all(|n| *n == 0);
        });
        if ninguno {
            let _ = self.aviso.send_event(Evento::Mostrar);
        }
    }

    /// Borra el programa en otro hilo (la ventana no se congela mientras tanto).
    fn desinstalar(&self, id: &str) {
        let Some(p) = self.programa(id) else { return };
        let ocupado = self.datos.lock().map(|d| d.tareas.contains_key(id) && !matches!(d.tareas.get(id), Some(Tarea::Error(_)))).unwrap_or(true);
        if ocupado {
            return;
        }
        let abierto = self.datos.lock().map(|d| d.abiertos.get(id).copied().unwrap_or(0) > 0).unwrap_or(false);
        if abierto || !ventanas::procesos(&p.ejecutable).is_empty() {
            self.cambiar(|d| {
                d.tareas.insert(p.id.clone(), Tarea::Error(format!("Cierra {} para poder desinstalarlo.", p.nombre)));
            });
            return;
        }
        self.cambiar(|d| {
            d.tareas.insert(p.id.clone(), Tarea::Desinstalando);
        });
        let s = self.clone();
        std::thread::spawn(move || {
            let r = instalar::desinstalar(&p);
            let listo = r.is_ok();
            s.cambiar(|d| match r {
                Ok(()) => {
                    d.instalados.remove(&p.id);
                    d.tareas.remove(&p.id);
                }
                Err(e) => {
                    d.tareas.insert(p.id.clone(), Tarea::Error(e));
                }
            });
            if listo {
                s.avisar(format!("{} se desinstaló.", p.nombre));
            }
        });
    }

    fn actualizar_suite(&self) {
        let Some(cat) = self.datos.lock().ok().and_then(|d| d.catalogo.clone()) else { return };
        if !catalogo::mas_nueva(&cat.suite.version, VERSION) || cat.suite.url.is_empty() {
            return;
        }
        self.cambiar(|d| d.suite = Some(Tarea::Descargando { hecho: 0, total: 0 }));
        let s = self.clone();
        std::thread::spawn(move || {
            let mut ultimo = Instant::now();
            let r = instalar::actualizarse(&cat.suite.url, &cat.suite.sha256, |hecho, total| {
                if ultimo.elapsed() > Duration::from_millis(120) {
                    ultimo = Instant::now();
                    s.cambiar(|d| d.suite = Some(Tarea::Descargando { hecho, total }));
                }
            });
            match r {
                Ok(()) => {
                    let _ = s.aviso.send_event(Evento::Salir);
                }
                Err(e) => s.cambiar(|d| d.suite = Some(Tarea::Error(e))),
            }
        });
    }

    /// Un mensaje de la página. Solo se atienden los de la página de Abyss.
    fn mensaje(&self, origen: &str, cuerpo: &str) {
        if !permitida(origen) {
            return;
        }
        let Ok(m) = serde_json::from_str::<Value>(cuerpo) else { return };
        let id = m.get("id").and_then(Value::as_str).unwrap_or_default();
        match m.get("accion").and_then(Value::as_str).unwrap_or_default() {
            "listo" => {
                let _ = self.aviso.send_event(Evento::Estado);
            }
            "buscar" => self.buscar(),
            "instalar" => self.instalar(id),
            "abrir" => self.abrir(id, m.get("pase").and_then(Value::as_str).unwrap_or_default()),
            "pendiente-visto" => self.cambiar(|d| d.abrir = None),
            "desinstalar" => self.desinstalar(id),
            "actualizar-suite" => self.actualizar_suite(),
            "enlace" => {
                if let Some(url) = m.get("url").and_then(Value::as_str) {
                    abrir_en_navegador(url);
                }
            }
            _ => {}
        }
    }
}

/// ¿Es una dirección de la página de Abyss (en internet o la copia interna)?
fn permitida(url: &str) -> bool {
    let sitio = sitio();
    [sitio.as_str(), LOCAL].iter().any(|base| url == *base || url.starts_with(&format!("{base}/")))
}

/// Abre una dirección en el navegador de la computadora (solo http y https).
fn abrir_en_navegador(url: &str) {
    if !(url.starts_with("https://") || url.starts_with("http://")) {
        return;
    }
    let mut cmd = std::process::Command::new("rundll32");
    cmd.args(["url.dll,FileProtocolHandler", url]);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000);
    }
    let _ = cmd.spawn();
}

/// ¿Responde la página en internet? Si no, se usa la copia interna. Se pregunta en otro hilo
/// para que la ventana no se congele mientras tanto.
fn pagina_inicial() -> String {
    let url = format!("{}/suite.html", sitio());
    let agente = ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_secs(3))
        .timeout(Duration::from_secs(4))
        .build();
    match agente.get(&url).call() {
        Ok(r) if r.status() == 200 => url,
        _ => format!("{LOCAL}/suite.html"),
    }
}

/// Donde un acceso directo deja anotado qué programa abrir.
fn pedido_de_abrir() -> std::path::PathBuf {
    instalar::base().join("abrir.txt")
}

fn icono() -> Option<Icon> {
    let i = image::load_from_memory(include_bytes!("../assets/icono.png")).ok()?.to_rgba8();
    let (w, h) = (i.width(), i.height());
    Icon::from_rgba(i.into_raw(), w, h).ok()
}

fn main() {
    if instalar::instalarse(VERSION) {
        return;
    }
    // `--abrir <id>` (accesos directos): se deja anotado en un archivo; lo atiende esta Abyss
    // Suite o la que ya estaba abierta, que lo revisa cada momento.
    let mut args = std::env::args().skip_while(|a| a != instalar::ABRIR).skip(1);
    if let Some(id) = args.next() {
        let _ = std::fs::write(pedido_de_abrir(), id);
    }
    // Una sola Abyss Suite: si ya hay una abierta, se trae al frente y esta se cierra.
    let Some(_unica) = ventanas::unica(instalar::recien_actualizada()) else { return };
    let bucle = EventLoopBuilder::<Evento>::with_user_event().build();
    let suite = Suite { datos: Arc::new(Mutex::new(Datos::default())), aviso: bucle.create_proxy() };

    let ventana = match WindowBuilder::new()
        .with_title("Abyss Suite")
        .with_inner_size(LogicalSize::new(1280.0, 820.0))
        .with_min_inner_size(LogicalSize::new(860.0, 560.0))
        .with_window_icon(icono())
        .build(&bucle)
    {
        Ok(v) => v,
        Err(e) => return fallo(&format!("No se pudo crear la ventana: {e}")),
    };

    let mut contexto = WebContext::new(Some(instalar::base().join("webview")));
    let s_ipc = suite.clone();
    let constructor = WebViewBuilder::new_with_web_context(&mut contexto)
        .with_url("about:blank")
        .with_background_color((0, 0, 0, 255))
        .with_custom_protocol("abyss".into(), |_id, pedido| sitio::responder(pedido.uri().path()))
        .with_ipc_handler(move |pedido| s_ipc.mensaje(&pedido.uri().to_string(), pedido.body()))
        .with_navigation_handler(|url| {
            if permitida(&url) || url.starts_with("about:") || url.starts_with("data:") {
                true
            } else {
                abrir_en_navegador(&url);
                false
            }
        })
        .with_new_window_req_handler(|url, _| {
            abrir_en_navegador(&url);
            wry::NewWindowResponse::Deny
        });
    #[cfg(windows)]
    let constructor = {
        use wry::WebViewBuilderExtWindows;
        constructor.with_default_context_menus(false).with_browser_accelerator_keys(false)
    };
    #[cfg(target_os = "linux")]
    let construida = {
        use tao::platform::unix::WindowExtUnix;
        use wry::WebViewBuilderExtUnix;
        match ventana.default_vbox() {
            Some(caja) => constructor.build_gtk(caja),
            None => constructor.build(&ventana),
        }
    };
    #[cfg(not(target_os = "linux"))]
    let construida = constructor.build(&ventana);
    let vista = match construida {
        Ok(v) => v,
        Err(e) => {
            return fallo(&format!(
                "Abyss Suite necesita Microsoft Edge WebView2, que viene con Windows 10 y 11.\n\nSi no lo tienes, descárgalo gratis desde la página de Microsoft (WebView2 Runtime) y vuelve a abrir Abyss Suite.\n\nDetalle: {e}"
            ))
        }
    };

    suite.buscar();
    let s_pedidos = suite.clone();
    std::thread::spawn(move || loop {
        if let Ok(id) = std::fs::read_to_string(pedido_de_abrir()) {
            let _ = std::fs::remove_file(pedido_de_abrir());
            let id = id.trim().to_string();
            s_pedidos.cambiar(|d| d.abrir = Some(id));
            let _ = s_pedidos.aviso.send_event(Evento::Mostrar);
        }
        std::thread::sleep(Duration::from_millis(700));
    });
    let proxy = bucle.create_proxy();
    std::thread::spawn(move || {
        let _ = proxy.send_event(Evento::Cargar(pagina_inicial()));
    });

    bucle.run(move |evento, _, control| {
        *control = ControlFlow::Wait;
        match evento {
            Event::UserEvent(Evento::Estado) => {
                let js = format!("window.abyssEstado && window.abyssEstado({})", suite.json());
                let _ = vista.evaluate_script(&js);
            }
            Event::UserEvent(Evento::Cargar(url)) => {
                let _ = vista.load_url(&url);
            }
            Event::UserEvent(Evento::Ocultar) => ventana.set_visible(false),
            Event::UserEvent(Evento::Mostrar) => {
                ventana.set_visible(true);
                ventana.set_minimized(false);
                ventana.set_focus();
            }
            Event::UserEvent(Evento::Salir) => *control = ControlFlow::Exit,
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => *control = ControlFlow::Exit,
            _ => {}
        }
        let _ = &ventana;
    });
}

/// Muestra un error cuando ni siquiera se puede abrir la ventana.
fn fallo(texto: &str) {
    #[cfg(windows)]
    {
        #[link(name = "user32")]
        unsafe extern "system" {
            fn MessageBoxW(ventana: isize, texto: *const u16, titulo: *const u16, tipo: u32) -> i32;
        }
        let w = |s: &str| s.encode_utf16().chain(Some(0)).collect::<Vec<u16>>();
        unsafe {
            MessageBoxW(0, w(texto).as_ptr(), w("Abyss Suite").as_ptr(), 0x10);
        }
    }
    #[cfg(not(windows))]
    eprintln!("{texto}");
}
