//! Descargar, instalar, abrir y quitar programas, y mantener Abyss Suite al día.
//!
//! Todo vive en `%LOCALAPPDATA%\Abyss`: una carpeta por programa (`pholfing\`, …), la de la propia
//! suite (`suite\AbyssSuite.exe`), la copia del catálogo y los logos. No hace falta ser
//! administrador. Los accesos directos van al menú Inicio, en la carpeta "Abyss".

use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};

use sha2::{Digest, Sha256};

use crate::catalogo::Programa;

pub const NOMBRE_EXE: &str = "AbyssSuite.exe";

/// `%LOCALAPPDATA%\Abyss` (o `~/.local/share/abyss` fuera de Windows, para pruebas).
pub fn base() -> PathBuf {
    if let Some(d) = std::env::var_os("LOCALAPPDATA") {
        return PathBuf::from(d).join("Abyss");
    }
    let home = std::env::var_os("HOME").map(PathBuf::from).unwrap_or_else(|| PathBuf::from("."));
    home.join(".local/share/abyss")
}

pub fn carpeta(id: &str) -> PathBuf {
    base().join(id)
}

pub fn agente() -> ureq::Agent {
    ureq::AgentBuilder::new()
        .timeout_connect(std::time::Duration::from_secs(20))
        .timeout_read(std::time::Duration::from_secs(60))
        .user_agent(concat!("AbyssSuite/", env!("CARGO_PKG_VERSION")))
        .build()
}

/// La versión instalada de un programa (la guarda `instalar`).
pub fn version_instalada(id: &str) -> Option<String> {
    let v = fs::read_to_string(carpeta(id).join(".abyss-version")).ok()?;
    let v = v.trim().to_string();
    (!v.is_empty()).then_some(v)
}

/// Descarga `url` a `destino`, comprobando su SHA-256 si se conoce. `progreso(hecho, total)`.
pub fn descargar(url: &str, sha256: &str, destino: &Path, mut progreso: impl FnMut(u64, u64)) -> Result<(), String> {
    let resp = agente().get(url).call().map_err(|e| format!("No se pudo descargar: {e}"))?;
    let total = resp.header("Content-Length").and_then(|l| l.parse::<u64>().ok()).unwrap_or(0);
    let mut lector = resp.into_reader();
    let mut archivo = fs::File::create(destino).map_err(|e| format!("No se pudo guardar la descarga: {e}"))?;
    let mut hash = Sha256::new();
    let mut buf = vec![0u8; 256 * 1024];
    let mut hecho = 0u64;
    loop {
        let n = lector.read(&mut buf).map_err(|e| format!("La descarga se interrumpió: {e}"))?;
        if n == 0 {
            break;
        }
        archivo.write_all(&buf[..n]).map_err(|e| format!("No se pudo guardar la descarga: {e}"))?;
        hash.update(&buf[..n]);
        hecho += n as u64;
        progreso(hecho, total);
    }
    archivo.flush().map_err(|e| e.to_string())?;
    let obtenido: String = hash.finalize().iter().map(|b| format!("{b:02x}")).collect();
    if !sha256.is_empty() && !obtenido.eq_ignore_ascii_case(sha256.trim()) {
        let _ = fs::remove_file(destino);
        return Err("La descarga llegó dañada (no coincide su huella). Inténtalo de nuevo.".to_string());
    }
    Ok(())
}

fn extraer(zip_path: &Path, destino: &Path) -> Result<(), String> {
    let archivo = fs::File::open(zip_path).map_err(|e| e.to_string())?;
    let mut zip = zip::ZipArchive::new(archivo).map_err(|e| format!("El archivo descargado no es un .zip válido: {e}"))?;
    for i in 0..zip.len() {
        let mut entrada = zip.by_index(i).map_err(|e| e.to_string())?;
        let Some(relativa) = entrada.enclosed_name() else { continue };
        let ruta = destino.join(relativa);
        if entrada.is_dir() {
            fs::create_dir_all(&ruta).map_err(|e| e.to_string())?;
            continue;
        }
        if let Some(padre) = ruta.parent() {
            fs::create_dir_all(padre).map_err(|e| e.to_string())?;
        }
        let mut salida = fs::File::create(&ruta).map_err(|e| format!("No se pudo escribir {}: {e}", ruta.display()))?;
        std::io::copy(&mut entrada, &mut salida).map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Instala o actualiza un programa: descarga su .zip, lo descomprime y reemplaza la versión anterior.
pub fn instalar(p: &Programa, progreso: impl FnMut(u64, u64)) -> Result<(), String> {
    let version = p.version.clone().ok_or("Este programa todavía no está disponible.")?;
    let base = base();
    fs::create_dir_all(&base).map_err(|e| e.to_string())?;
    let zip_path = base.join(format!("{}.descarga.zip", p.id));
    descargar(&p.url, &p.sha256, &zip_path, progreso)?;
    let nueva = base.join(format!("{}.nueva", p.id));
    let _ = fs::remove_dir_all(&nueva);
    fs::create_dir_all(&nueva).map_err(|e| e.to_string())?;
    let r = extraer(&zip_path, &nueva);
    let _ = fs::remove_file(&zip_path);
    r?;
    fs::write(nueva.join(".abyss-version"), &version).map_err(|e| e.to_string())?;
    let destino = carpeta(&p.id);
    if destino.exists() {
        let vieja = base.join(format!("{}.vieja", p.id));
        let _ = fs::remove_dir_all(&vieja);
        fs::rename(&destino, &vieja).map_err(|_| format!("Cierra {} para poder actualizarlo.", p.nombre))?;
        let _ = fs::remove_dir_all(&vieja);
    }
    fs::rename(&nueva, &destino).map_err(|e| e.to_string())?;
    acceso_directo(&p.nombre, &destino.join(&p.ejecutable), false);
    Ok(())
}

pub fn desinstalar(p: &Programa) -> Result<(), String> {
    let destino = carpeta(&p.id);
    if destino.exists() {
        fs::remove_dir_all(&destino).map_err(|_| format!("Cierra {} para poder desinstalarlo.", p.nombre))?;
    }
    quitar_acceso_directo(&p.nombre);
    Ok(())
}

pub fn abrir(p: &Programa) -> Result<std::process::Child, String> {
    let dir = carpeta(&p.id);
    let exe = dir.join(&p.ejecutable);
    if !exe.exists() {
        return Err(format!("No se encontró {}. Vuelve a instalarlo.", p.ejecutable));
    }
    std::process::Command::new(&exe).current_dir(&dir).spawn().map_err(|e| format!("No se pudo abrir {}: {e}", p.nombre))
}

/// Carpeta "Abyss" del menú Inicio.
fn menu_inicio() -> Option<PathBuf> {
    let appdata = std::env::var_os("APPDATA")?;
    Some(PathBuf::from(appdata).join(r"Microsoft\Windows\Start Menu\Programs\Abyss"))
}

/// Crea un acceso directo en el menú Inicio (y en el escritorio si `escritorio`).
pub fn acceso_directo(nombre: &str, destino: &Path, escritorio: bool) {
    if !cfg!(windows) {
        return;
    }
    let Some(menu) = menu_inicio() else { return };
    let _ = fs::create_dir_all(&menu);
    let mut lugares = vec![menu.join(format!("{nombre}.lnk"))];
    if escritorio {
        if let Some(perfil) = std::env::var_os("USERPROFILE") {
            lugares.push(PathBuf::from(perfil).join("Desktop").join(format!("{nombre}.lnk")));
        }
    }
    for lnk in lugares {
        let comillas = |p: &Path| p.display().to_string().replace('\'', "''");
        let script = format!(
            "$s=(New-Object -ComObject WScript.Shell).CreateShortcut('{}');$s.TargetPath='{}';$s.WorkingDirectory='{}';$s.Save()",
            comillas(&lnk),
            comillas(destino),
            comillas(destino.parent().unwrap_or(destino))
        );
        powershell(&script);
    }
}

fn quitar_acceso_directo(nombre: &str) {
    if let Some(menu) = menu_inicio() {
        let _ = fs::remove_file(menu.join(format!("{nombre}.lnk")));
    }
}

fn powershell(script: &str) {
    let mut cmd = std::process::Command::new("powershell");
    cmd.args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script]);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // sin ventana
    }
    let _ = cmd.status();
}

/// Se pasa a la versión nueva al abrirla después de actualizarse (espera a que la vieja se cierre).
pub const ACTUALIZADA: &str = "--actualizada";

/// Abyss Suite vive en `%LOCALAPPDATA%\Abyss\suite`. Si se abre otra copia (por ejemplo la que
/// se descargó de la página), solo se copia allá si es más nueva que la instalada; si no, abre
/// la instalada. Devuelve true si hay que cerrar esta copia.
pub fn instalarse(version: &str) -> bool {
    if !cfg!(windows) {
        return false;
    }
    let Ok(actual) = std::env::current_exe() else { return false };
    let dir = base().join("suite");
    let destino = dir.join(NOMBRE_EXE);
    let marca = dir.join("version.txt");
    // Restos de una actualización anterior.
    let _ = fs::remove_file(dir.join("AbyssSuite.vieja.exe"));
    let misma = fs::canonicalize(&actual).ok() == fs::canonicalize(&destino).ok();
    if misma {
        let _ = fs::write(&marca, version);
        return false;
    }
    let instalada = fs::read_to_string(&marca).ok().map(|v| v.trim().to_string());
    let copiar = !destino.exists()
        || match &instalada {
            Some(v) => crate::catalogo::mas_nueva(version, v),
            None => true, // la 0.3.0 y anteriores no dejaban su versión: esta es más nueva
        };
    if copiar {
        if fs::create_dir_all(&dir).is_err() || fs::copy(&actual, &destino).is_err() {
            // No se pudo (la instalada está abierta): abrir la instalada, que se trae al frente.
            return destino.exists() && abrir_suite(&destino, &dir);
        }
        let _ = fs::write(&marca, version);
        acceso_directo("Abyss Suite", &destino, true);
    }
    abrir_suite(&destino, &dir)
}

/// ¿Se acaba de actualizar? La versión anterior queda como `AbyssSuite.vieja.exe` y no se puede
/// borrar mientras siga abierta (también cubre las actualizaciones hechas por la 0.3.1 y anteriores).
pub fn recien_actualizada() -> bool {
    std::env::args().any(|a| a == ACTUALIZADA)
        || std::env::current_exe().ok().and_then(|e| e.parent().map(|d| d.join("AbyssSuite.vieja.exe").exists())).unwrap_or(false)
}

fn abrir_suite(exe: &Path, dir: &Path) -> bool {
    std::process::Command::new(exe).current_dir(dir).spawn().is_ok()
}

/// Descarga la versión nueva de Abyss Suite, la pone en lugar de esta y la abre.
pub fn actualizarse(url: &str, sha256: &str, progreso: impl FnMut(u64, u64)) -> Result<(), String> {
    let actual = std::env::current_exe().map_err(|e| e.to_string())?;
    let dir = actual.parent().map(Path::to_path_buf).unwrap_or_else(|| base().join("suite"));
    let nueva = dir.join("AbyssSuite.nueva.exe");
    descargar(url, sha256, &nueva, progreso)?;
    let vieja = dir.join("AbyssSuite.vieja.exe");
    let _ = fs::remove_file(&vieja);
    // Windows deja renombrar un .exe abierto, pero no borrarlo.
    fs::rename(&actual, &vieja).map_err(|e| format!("No se pudo actualizar: {e}"))?;
    if let Err(e) = fs::rename(&nueva, &actual) {
        let _ = fs::rename(&vieja, &actual);
        return Err(format!("No se pudo actualizar: {e}"));
    }
    std::process::Command::new(&actual).arg(ACTUALIZADA).current_dir(&dir).spawn().map_err(|e| e.to_string())?;
    Ok(())
}
