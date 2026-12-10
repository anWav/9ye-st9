//! La copia de la página de Abyss que va dentro del programa (carpeta `sitio/`), para abrir
//! Abyss Suite sin internet. Se sirve en `http://abyss.localhost/…` (protocolo `abyss`).

use std::borrow::Cow;

use wry::http::Response;

// ARCHIVOS: [(ruta, bytes)], generado por build.rs a partir de sitio/.
include!(concat!(env!("OUT_DIR"), "/sitio.rs"));

fn tipo(ruta: &str) -> &'static str {
    match ruta.rsplit('.').next().unwrap_or_default() {
        "html" => "text/html; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "js" => "text/javascript; charset=utf-8",
        "json" => "application/json",
        "webp" => "image/webp",
        "png" => "image/png",
        "svg" => "image/svg+xml",
        "ttf" => "font/ttf",
        "txt" => "text/plain; charset=utf-8",
        _ => "application/octet-stream",
    }
}

pub fn responder(ruta: &str) -> Response<Cow<'static, [u8]>> {
    let ruta = if ruta.is_empty() || ruta == "/" { "/suite.html" } else { ruta };
    match ARCHIVOS.iter().find(|(r, _)| *r == ruta) {
        Some((_, datos)) => Response::builder().header("Content-Type", tipo(ruta)).body(Cow::Borrowed(*datos)),
        None => Response::builder().status(404).header("Content-Type", "text/plain").body(Cow::Borrowed(&b"No existe"[..])),
    }
    .unwrap_or_else(|_| Response::new(Cow::Borrowed(&b""[..])))
}
