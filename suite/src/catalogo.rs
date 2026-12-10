//! La lista de programas que publica la página de Abyss (`suite/catalogo.json`): qué versión hay
//! de cada uno y de dónde se descarga. Se guarda una copia para abrir sin internet.

use serde::{Deserialize, Serialize};

/// Dónde está el catálogo. `ABYSS_CATALOGO` lo cambia (pruebas).
pub fn url() -> String {
    std::env::var("ABYSS_CATALOGO").unwrap_or_else(|_| "https://abyss-cv5.pages.dev/suite/catalogo.json".to_string())
}

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct Catalogo {
    /// La versión más nueva de Abyss Suite y su descarga.
    pub suite: Descarga,
    pub programas: Vec<Programa>,
}

#[derive(Clone, Debug, Default, Deserialize, Serialize)]
pub struct Descarga {
    pub version: String,
    pub url: String,
    #[serde(default)]
    pub sha256: String,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct Programa {
    pub id: String,
    pub nombre: String,
    /// Qué es, en pocas palabras ("Edición de imágenes").
    pub tipo: String,
    /// Color de acento del logo, `#rrggbb`.
    pub color: String,
    /// Logo (PNG o WebP).
    pub logo: String,
    /// Sin versión: aparece como "Próximamente".
    #[serde(default)]
    pub version: Option<String>,
    #[serde(default)]
    pub url: String,
    #[serde(default)]
    pub sha256: String,
    /// Tamaño del .zip en bytes.
    #[serde(default)]
    pub tamano: u64,
    /// El .exe dentro del .zip que abre el programa.
    #[serde(default)]
    pub ejecutable: String,
    /// Copia del .zip en la página de Abyss, partida en pedazos `<espejo>.000`, `.001`… (Cloudflare
    /// Pages no acepta archivos de más de 25 MB). Se prueba antes que `url` (GitHub).
    #[serde(default)]
    pub espejo: String,
    /// Cuántos pedazos tiene `espejo`.
    #[serde(default)]
    pub partes: u32,
}

fn copia() -> std::path::PathBuf {
    crate::instalar::base().join("catalogo.json")
}

/// Descarga el catálogo; si no hay internet, la última copia guardada.
pub fn cargar() -> Result<(Catalogo, bool), String> {
    match descargar() {
        Ok((cat, texto)) => {
            let _ = std::fs::create_dir_all(crate::instalar::base());
            let _ = std::fs::write(copia(), texto);
            Ok((cat, true))
        }
        Err(e) => {
            let texto = std::fs::read_to_string(copia()).map_err(|_| e.clone())?;
            let cat = serde_json::from_str(&texto).map_err(|_| e)?;
            Ok((cat, false))
        }
    }
}

fn descargar() -> Result<(Catalogo, String), String> {
    let texto = crate::instalar::agente()
        .get(&url())
        .set("Cache-Control", "no-cache")
        .call()
        .map_err(|_| "No se pudo conectar con Abyss. Revisa tu conexión a internet.".to_string())?
        .into_string()
        .map_err(|_| "No se pudo cargar la lista de programas. Inténtalo de nuevo.".to_string())?;
    let cat: Catalogo = serde_json::from_str(&texto).map_err(|_| "No se pudo cargar la lista de programas. Inténtalo de nuevo.".to_string())?;
    Ok((cat, texto))
}

/// `a` es más nueva que `b` (versiones `x.y.z`).
pub fn mas_nueva(a: &str, b: &str) -> bool {
    let n = |v: &str| v.trim_start_matches('v').split('.').map(|p| p.parse::<u64>().unwrap_or(0)).collect::<Vec<_>>();
    n(a) > n(b)
}
