//! Abyss Suite: instala, abre y actualiza los programas de Abyss en la computadora.
#![cfg_attr(windows, windows_subsystem = "windows")]

mod catalogo;
mod instalar;

use std::collections::HashMap;
use std::sync::{Arc, Mutex};

use eframe::egui::{self, Color32, CornerRadius, FontFamily, FontId, Margin, RichText, Stroke, Vec2};

use catalogo::{Catalogo, Programa};

const VERSION: &str = env!("CARGO_PKG_VERSION");
const FONDO: Color32 = Color32::from_rgb(0, 0, 0);
const TARJETA: Color32 = Color32::from_rgb(14, 14, 16);
const LINEA: Color32 = Color32::from_rgb(38, 38, 42);
const TINTA: Color32 = Color32::from_rgb(242, 242, 242);
const TENUE: Color32 = Color32::from_rgb(150, 150, 158);

fn main() -> eframe::Result {
    if instalar::instalarse() {
        return Ok(());
    }
    let icono = image::load_from_memory(include_bytes!("../assets/icono.png")).map(|i| i.to_rgba8()).ok();
    let mut vista = egui::ViewportBuilder::default().with_title("Abyss Suite").with_inner_size([1080.0, 720.0]).with_min_inner_size([720.0, 520.0]);
    if let Some(i) = icono {
        vista = vista.with_icon(egui::IconData { width: i.width(), height: i.height(), rgba: i.into_raw() });
    }
    let opciones = eframe::NativeOptions { viewport: vista, ..Default::default() };
    eframe::run_native("Abyss Suite", opciones, Box::new(|cc| Ok(Box::new(Suite::new(cc)))))
}

/// Lo que hace un programa ahora mismo.
#[derive(Clone)]
enum Tarea {
    Descargando { hecho: u64, total: u64 },
    Instalando,
    Error(String),
}

#[derive(Default)]
struct Compartido {
    catalogo: Option<Catalogo>,
    sin_conexion: bool,
    cargando: bool,
    error: Option<String>,
    tareas: HashMap<String, Tarea>,
    /// Logos descargados: (ancho, alto, rgba).
    logos: HashMap<String, (u32, u32, Vec<u8>)>,
    instalados: HashMap<String, String>,
    suite: Option<Tarea>,
    aviso: Option<String>,
}

struct Suite {
    datos: Arc<Mutex<Compartido>>,
    texturas: HashMap<String, egui::TextureHandle>,
    logo_abyss: Option<egui::TextureHandle>,
    confirmar: Option<String>,
}

fn fuentes(ctx: &egui::Context) {
    let mut f = egui::FontDefinitions::default();
    let mut agregar = |nombre: &str, datos: &'static [u8]| {
        f.font_data.insert(nombre.to_string(), Arc::new(egui::FontData::from_static(datos)));
    };
    agregar("inter", include_bytes!("../assets/fuentes/Inter-Regular.ttf"));
    agregar("inter-semi", include_bytes!("../assets/fuentes/Inter-SemiBold.ttf"));
    agregar("amarante", include_bytes!("../assets/fuentes/Amarante-Regular.ttf"));
    agregar("mono", include_bytes!("../assets/fuentes/SpaceMono-Bold.ttf"));
    f.families.get_mut(&FontFamily::Proportional).map(|l| l.insert(0, "inter".to_string()));
    for (familia, fuente) in [("titulo", "amarante"), ("boton", "mono"), ("fuerte", "inter-semi")] {
        let mut lista = vec![fuente.to_string()];
        lista.extend(f.families.get(&FontFamily::Proportional).cloned().unwrap_or_default());
        f.families.insert(FontFamily::Name(familia.into()), lista);
    }
    ctx.set_fonts(f);
}

fn letra(familia: &str, tam: f32) -> FontId {
    FontId::new(tam, FontFamily::Name(familia.into()))
}

impl Suite {
    fn new(cc: &eframe::CreationContext<'_>) -> Self {
        fuentes(&cc.egui_ctx);
        let mut estilo = (*cc.egui_ctx.style()).clone();
        estilo.visuals = egui::Visuals::dark();
        estilo.visuals.panel_fill = FONDO;
        estilo.visuals.window_fill = TARJETA;
        estilo.visuals.override_text_color = Some(TINTA);
        estilo.spacing.item_spacing = Vec2::new(10.0, 8.0);
        cc.egui_ctx.set_style(estilo);
        let logo_abyss = image::load_from_memory(include_bytes!("../assets/icono.png")).ok().map(|i| {
            let i = i.to_rgba8();
            cc.egui_ctx.load_texture("abyss", egui::ColorImage::from_rgba_unmultiplied([i.width() as usize, i.height() as usize], &i), egui::TextureOptions::LINEAR)
        });
        let suite = Suite { datos: Arc::new(Mutex::new(Compartido::default())), texturas: HashMap::new(), logo_abyss, confirmar: None };
        suite.recargar(&cc.egui_ctx);
        suite
    }

    /// Vuelve a leer el catálogo y las versiones instaladas (en segundo plano).
    fn recargar(&self, ctx: &egui::Context) {
        let datos = self.datos.clone();
        let ctx = ctx.clone();
        datos.lock().map(|mut d| d.cargando = true).ok();
        std::thread::spawn(move || {
            let r = catalogo::cargar();
            let mut faltan = Vec::new();
            if let Ok(mut d) = datos.lock() {
                d.cargando = false;
                match r {
                    Ok((cat, en_linea)) => {
                        d.sin_conexion = !en_linea;
                        d.error = None;
                        for p in &cat.programas {
                            if let Some(v) = instalar::version_instalada(&p.id) {
                                d.instalados.insert(p.id.clone(), v);
                            } else {
                                d.instalados.remove(&p.id);
                            }
                            if !d.logos.contains_key(&p.id) {
                                faltan.push((p.id.clone(), p.logo.clone()));
                            }
                        }
                        d.catalogo = Some(cat);
                    }
                    Err(e) => d.error = Some(e),
                }
            }
            ctx.request_repaint();
            for (id, url) in faltan {
                if let Some(logo) = logo(&id, &url) {
                    datos.lock().map(|mut d| d.logos.insert(id, logo)).ok();
                    ctx.request_repaint();
                }
            }
        });
    }

    fn instalar(&self, ctx: &egui::Context, p: Programa) {
        let datos = self.datos.clone();
        let ctx = ctx.clone();
        datos.lock().map(|mut d| d.tareas.insert(p.id.clone(), Tarea::Descargando { hecho: 0, total: p.tamano })).ok();
        std::thread::spawn(move || {
            let id = p.id.clone();
            let mut ultimo = std::time::Instant::now();
            let r = instalar::instalar(&p, |hecho, total| {
                let total = if total == 0 { p.tamano } else { total };
                let fin = total > 0 && hecho >= total;
                if fin || ultimo.elapsed().as_millis() > 100 {
                    ultimo = std::time::Instant::now();
                    if let Ok(mut d) = datos.lock() {
                        d.tareas.insert(id.clone(), if fin { Tarea::Instalando } else { Tarea::Descargando { hecho, total } });
                    }
                    ctx.request_repaint();
                }
            });
            if let Ok(mut d) = datos.lock() {
                match r {
                    Ok(()) => {
                        d.tareas.remove(&id);
                        if let Some(v) = instalar::version_instalada(&id) {
                            d.instalados.insert(id.clone(), v);
                        }
                        d.aviso = Some(format!("{} está listo.", p.nombre));
                    }
                    Err(e) => {
                        d.tareas.insert(id.clone(), Tarea::Error(e));
                    }
                }
            }
            ctx.request_repaint();
        });
    }

    fn actualizar_suite(&self, ctx: &egui::Context, url: String, sha: String) {
        let datos = self.datos.clone();
        let ctx = ctx.clone();
        datos.lock().map(|mut d| d.suite = Some(Tarea::Descargando { hecho: 0, total: 0 })).ok();
        std::thread::spawn(move || {
            let r = instalar::actualizarse(&url, &sha, |hecho, total| {
                datos.lock().map(|mut d| d.suite = Some(Tarea::Descargando { hecho, total })).ok();
                ctx.request_repaint();
            });
            match r {
                Ok(()) => std::process::exit(0),
                Err(e) => {
                    datos.lock().map(|mut d| d.suite = Some(Tarea::Error(e))).ok();
                    ctx.request_repaint();
                }
            }
        });
    }

    fn textura(&mut self, ctx: &egui::Context, id: &str) -> Option<egui::TextureHandle> {
        if let Some(t) = self.texturas.get(id) {
            return Some(t.clone());
        }
        let (w, h, rgba) = self.datos.lock().ok()?.logos.get(id)?.clone();
        let t = ctx.load_texture(format!("logo-{id}"), egui::ColorImage::from_rgba_unmultiplied([w as usize, h as usize], &rgba), egui::TextureOptions::LINEAR);
        self.texturas.insert(id.to_string(), t.clone());
        Some(t)
    }
}

/// El logo de un programa: de la copia guardada o descargado.
fn logo(id: &str, url: &str) -> Option<(u32, u32, Vec<u8>)> {
    let dir = instalar::base().join("logos");
    let _ = std::fs::create_dir_all(&dir);
    let nombre = url.rsplit('/').next().unwrap_or("logo");
    let copia = dir.join(format!("{id}-{nombre}"));
    let bytes = match std::fs::read(&copia) {
        Ok(b) => b,
        Err(_) => {
            let mut b = Vec::new();
            let resp = instalar::agente().get(url).call().ok()?;
            std::io::Read::read_to_end(&mut resp.into_reader(), &mut b).ok()?;
            let _ = std::fs::write(&copia, &b);
            b
        }
    };
    let img = image::load_from_memory(&bytes).ok()?.resize(160, 160, image::imageops::FilterType::Lanczos3).to_rgba8();
    Some((img.width(), img.height(), img.into_raw()))
}

fn mb(b: u64) -> String {
    let m = b as f64 / 1_000_000.0;
    if m < 10.0 { format!("{m:.1} MB") } else { format!("{m:.0} MB") }
}

/// Botón con el estilo de la página: mayúsculas espaciadas, relleno de color.
fn boton(ui: &mut egui::Ui, texto: &str, color: Color32, relleno: bool) -> egui::Response {
    let espaciado: String = texto.to_uppercase().chars().flat_map(|c| [c, '\u{2009}']).collect();
    let tinta = if relleno { if color.r() as u32 + color.g() as u32 + color.b() as u32 > 420 { Color32::BLACK } else { Color32::WHITE } } else { color };
    let b = egui::Button::new(RichText::new(espaciado.trim_end()).font(letra("boton", 11.0)).color(tinta))
        .fill(if relleno { color } else { Color32::TRANSPARENT })
        .stroke(Stroke::new(1.0_f32, color))
        .corner_radius(CornerRadius::ZERO)
        .min_size(Vec2::new(0.0, 32.0));
    ui.add(b)
}

impl eframe::App for Suite {
    fn update(&mut self, ctx: &egui::Context, _frame: &mut eframe::Frame) {
        let (cat, cargando, error, sin_conexion, instalados, tareas, suite_tarea, aviso) = {
            let Ok(d) = self.datos.lock() else { return };
            (d.catalogo.clone(), d.cargando, d.error.clone(), d.sin_conexion, d.instalados.clone(), d.tareas.clone(), d.suite.clone(), d.aviso.clone())
        };

        egui::TopBottomPanel::top("arriba").frame(egui::Frame::new().fill(FONDO).inner_margin(Margin::symmetric(28, 18)).stroke(Stroke::new(1.0_f32, LINEA))).show(ctx, |ui| {
            ui.horizontal(|ui| {
                if let Some(t) = &self.logo_abyss {
                    ui.add(egui::Image::new(t).fit_to_exact_size(Vec2::splat(44.0)).corner_radius(10));
                }
                ui.add_space(6.0);
                ui.label(RichText::new("Abyss Suite").font(letra("titulo", 34.0)));
                ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                    if boton(ui, "Buscar actualizaciones", TINTA, false).clicked() && !cargando {
                        self.recargar(ctx);
                    }
                    if cargando {
                        ui.spinner();
                    } else if sin_conexion {
                        ui.label(RichText::new("Sin conexión: mostrando la última lista").color(TENUE));
                    }
                });
            });
        });

        egui::TopBottomPanel::bottom("abajo").frame(egui::Frame::new().fill(FONDO).inner_margin(Margin::symmetric(28, 10)).stroke(Stroke::new(1.0_f32, LINEA))).show(ctx, |ui| {
            ui.horizontal(|ui| {
                ui.label(RichText::new(format!("ABYSS SUITE {VERSION}")).font(letra("boton", 10.0)).color(TENUE));
                if let Some(a) = &aviso {
                    ui.label(RichText::new(a).color(TENUE));
                }
                ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                    ui.hyperlink_to(RichText::new("abyss-cv5.pages.dev").color(TENUE), "https://abyss-cv5.pages.dev/");
                });
            });
        });

        egui::CentralPanel::default().frame(egui::Frame::new().fill(FONDO).inner_margin(Margin::symmetric(28, 22))).show(ctx, |ui| {
            // Abyss Suite tiene una versión nueva.
            if let Some(cat) = &cat {
                if catalogo::mas_nueva(&cat.suite.version, VERSION) && !cat.suite.url.is_empty() {
                    egui::Frame::new().fill(Color32::from_rgb(30, 22, 48)).stroke(Stroke::new(1.0_f32, Color32::from_rgb(113, 58, 156))).inner_margin(14).show(ui, |ui| {
                        ui.set_width(ui.available_width());
                        ui.with_layout(egui::Layout::left_to_right(egui::Align::Center), |ui| {
                            ui.label(RichText::new(format!("Hay una versión nueva de Abyss Suite ({}).", cat.suite.version)).font(letra("fuerte", 15.0)));
                            ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| match &suite_tarea {
                                Some(Tarea::Descargando { hecho, total }) => {
                                    let f = if *total > 0 { *hecho as f32 / *total as f32 } else { 0.0 };
                                    ui.add(egui::ProgressBar::new(f).desired_width(200.0).text(format!("{} %", (f * 100.0) as u32)));
                                }
                                Some(Tarea::Error(e)) => {
                                    ui.label(RichText::new(e).color(Color32::from_rgb(239, 68, 68)));
                                }
                                _ => {
                                    if boton(ui, "Actualizar ahora", Color32::from_rgb(113, 58, 156), true).clicked() {
                                        self.actualizar_suite(ctx, cat.suite.url.clone(), cat.suite.sha256.clone());
                                    }
                                }
                            });
                        });
                    });
                    ui.add_space(14.0);
                }
            }

            ui.label(RichText::new("PROGRAMAS").font(letra("boton", 11.0)).color(TENUE));
            ui.add_space(6.0);

            let Some(cat) = cat else {
                ui.add_space(40.0);
                ui.vertical_centered(|ui| {
                    if let Some(e) = &error {
                        ui.label(RichText::new(e).color(TENUE));
                        ui.add_space(10.0);
                        if boton(ui, "Reintentar", TINTA, false).clicked() {
                            self.recargar(ctx);
                        }
                    } else {
                        ui.spinner();
                        ui.label(RichText::new("Cargando programas…").color(TENUE));
                    }
                });
                return;
            };

            egui::ScrollArea::vertical().auto_shrink(false).show(ui, |ui| {
                let ancho = ui.available_width();
                let columnas = ((ancho + 14.0) / 330.0).floor().clamp(1.0, 4.0) as usize;
                let w = (ancho - 14.0 * (columnas as f32 - 1.0)) / columnas as f32;
                for fila in cat.programas.chunks(columnas) {
                    ui.horizontal_top(|ui| {
                        ui.spacing_mut().item_spacing.x = 14.0;
                        for p in fila {
                            let textura = self.textura(ctx, &p.id);
                            ui.allocate_ui_with_layout(Vec2::new(w, 0.0), egui::Layout::top_down(egui::Align::Min), |ui| {
                                self.tarjeta(ui, ctx, p, w, textura, instalados.get(&p.id), tareas.get(&p.id));
                            });
                        }
                    });
                    ui.add_space(14.0);
                }
            });
        });

        // Confirmar antes de desinstalar.
        if let Some(id) = self.confirmar.clone() {
            let p = self.datos.lock().ok().and_then(|d| d.catalogo.as_ref().and_then(|c| c.programas.iter().find(|p| p.id == id).cloned()));
            let mut abierto = true;
            egui::Window::new("Desinstalar").collapsible(false).resizable(false).anchor(egui::Align2::CENTER_CENTER, Vec2::ZERO).open(&mut abierto).show(ctx, |ui| {
                if let Some(p) = &p {
                    ui.label(format!("¿Quitar {} de esta computadora? Tus archivos no se borran.", p.nombre));
                    ui.add_space(8.0);
                    ui.horizontal(|ui| {
                        if boton(ui, "Desinstalar", Color32::from_rgb(239, 68, 68), true).clicked() {
                            let r = instalar::desinstalar(p);
                            if let Ok(mut d) = self.datos.lock() {
                                match r {
                                    Ok(()) => {
                                        d.instalados.remove(&p.id);
                                        d.tareas.remove(&p.id);
                                        d.aviso = Some(format!("{} se desinstaló.", p.nombre));
                                    }
                                    Err(e) => {
                                        d.tareas.insert(p.id.clone(), Tarea::Error(e));
                                    }
                                }
                            }
                            self.confirmar = None;
                        }
                        if boton(ui, "Cancelar", TINTA, false).clicked() {
                            self.confirmar = None;
                        }
                    });
                }
            });
            if !abierto {
                self.confirmar = None;
            }
        }
    }
}

impl Suite {
    #[allow(clippy::too_many_arguments)]
    fn tarjeta(&mut self, ui: &mut egui::Ui, ctx: &egui::Context, p: &Programa, w: f32, textura: Option<egui::TextureHandle>, instalada: Option<&String>, tarea: Option<&Tarea>) {
        let color = p.color32();
        egui::Frame::new().fill(TARJETA).stroke(Stroke::new(1.0_f32, LINEA)).inner_margin(16).show(ui, |ui| {
            ui.set_width(w - 34.0);
            ui.set_max_width(w - 34.0);
            ui.set_min_height(166.0);
            ui.horizontal(|ui| {
                let tam = Vec2::splat(64.0);
                match textura {
                    Some(t) => {
                        ui.add(egui::Image::new(&t).fit_to_exact_size(tam).corner_radius(14));
                    }
                    None => {
                        let (r, _) = ui.allocate_exact_size(tam, egui::Sense::hover());
                        ui.painter().rect_filled(r, 14.0, color.gamma_multiply(0.25));
                        ui.painter().text(r.center(), egui::Align2::CENTER_CENTER, p.nombre.chars().next().unwrap_or('?'), letra("titulo", 34.0), color);
                    }
                }
                ui.vertical(|ui| {
                    ui.add_space(4.0);
                    ui.label(RichText::new(&p.nombre).font(letra("fuerte", 21.0)));
                    ui.label(RichText::new(&p.tipo).color(TENUE));
                });
            });
            ui.add_space(10.0);
            let estado = match (&p.version, instalada) {
                (None, _) => "Aún no disponible para Windows".to_string(),
                (Some(v), Some(i)) if catalogo::mas_nueva(v, i) => format!("Instalado {i} · nueva {v}"),
                (Some(_), Some(i)) => format!("Instalado · versión {i}"),
                (Some(v), None) => format!("Versión {v} · {}", if p.tamano > 0 { mb(p.tamano) } else { String::new() }).trim_end_matches(" · ").to_string(),
            };
            ui.label(RichText::new(estado.to_uppercase()).font(letra("boton", 10.0)).color(TENUE));
            ui.add_space(8.0);
            ui.horizontal(|ui| match tarea {
                Some(Tarea::Descargando { hecho, total }) => {
                    let f = if *total > 0 { *hecho as f32 / *total as f32 } else { 0.0 };
                    ui.add(egui::ProgressBar::new(f).desired_width(ui.available_width()).fill(color).text(if *total > 0 { format!("Descargando {} de {}", mb(*hecho), mb(*total)) } else { "Descargando…".into() }));
                }
                Some(Tarea::Instalando) => {
                    ui.spinner();
                    ui.label("Instalando…");
                }
                _ => {
                    match (&p.version, instalada) {
                        (None, _) => {
                            ui.add_enabled(false, egui::Button::new(RichText::new("PRÓXIMAMENTE").font(letra("boton", 11.0))).corner_radius(CornerRadius::ZERO).min_size(Vec2::new(0.0, 32.0)));
                        }
                        (Some(v), Some(i)) => {
                            if catalogo::mas_nueva(v, i) {
                                if boton(ui, "Actualizar", color, true).clicked() {
                                    self.instalar(ctx, p.clone());
                                }
                                if boton(ui, "Abrir", color, false).clicked() {
                                    self.abrir(p);
                                }
                            } else if boton(ui, "Abrir", color, true).clicked() {
                                self.abrir(p);
                            }
                            ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                                if ui.add(egui::Button::new(RichText::new("Desinstalar").color(TENUE).small()).frame(false)).clicked() {
                                    self.confirmar = Some(p.id.clone());
                                }
                            });
                        }
                        (Some(_), None) => {
                            if boton(ui, "Instalar", color, true).clicked() {
                                self.instalar(ctx, p.clone());
                            }
                        }
                    }
                }
            });
            if let Some(Tarea::Error(e)) = tarea {
                ui.add_space(4.0);
                ui.label(RichText::new(e).color(Color32::from_rgb(239, 68, 68)).small());
            }
        });
    }

    fn abrir(&self, p: &Programa) {
        if let Err(e) = instalar::abrir(p) {
            self.datos.lock().map(|mut d| d.tareas.insert(p.id.clone(), Tarea::Error(e))).ok();
        } else {
            self.datos.lock().map(|mut d| d.aviso = Some(format!("Abriendo {}…", p.nombre))).ok();
        }
    }
}
