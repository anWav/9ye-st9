//! Descargar, instalar, abrir y quitar programas, y mantener Abyss Suite al día.
//!
//! Todo vive en `%LOCALAPPDATA%\Abyss`: una carpeta por programa (`pholfing\`, …), la de la propia
//! suite (`suite\Abyss.exe`), la copia del catálogo y los logos. No hace falta ser
//! administrador. Los accesos directos van al menú Inicio, en la carpeta "Abyss".

use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};

use sha2::{Digest, Sha256};

use crate::catalogo::Programa;

pub const NOMBRE_EXE: &str = "Abyss.exe";
/// Nombres de la 0.3.2 y anteriores (el programa se llamaba AbyssSuite.exe).
const NOMBRES_VIEJOS: [&str; 3] = ["AbyssSuite.exe", "AbyssSuite.vieja.exe", "AbyssSuite.nueva.exe"];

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
        .timeout_read(std::time::Duration::from_secs(20))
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
    let urls = [url.to_string()];
    let mut ultimo = String::new();
    for _ in 0..3 {
        match descargar_pedazos(&urls, sha256, 0, destino, &mut progreso) {
            Ok(()) => return Ok(()),
            Err(e) => ultimo = e,
        }
    }
    Err(ultimo)
}

/// Descarga uno o varios pedazos seguidos en un solo archivo y revisa su huella (SHA-256).
/// `total`: tamaño esperado (si es 0, se usa el que diga el servidor).
/// Si la conexión se corta o se queda quieta, sigue desde donde iba (no empieza de cero).
fn descargar_pedazos(urls: &[String], sha256: &str, total: u64, destino: &Path, progreso: &mut impl FnMut(u64, u64)) -> Result<(), String> {
    let mut d = Descarga {
        archivo: fs::File::create(destino).map_err(disco)?,
        hash: Sha256::new(),
        buf: vec![0u8; 256 * 1024],
        hecho: 0,
        total,
    };
    for url in urls {
        let mut en_pedazo = 0u64;
        let mut fallos = 0u32;
        loop {
            let antes = en_pedazo;
            match d.pedazo(url, &mut en_pedazo, progreso) {
                Ok(()) => break,
                Err(e) => {
                    // Si avanzó algo, la cuenta de fallos vuelve a empezar.
                    fallos = if en_pedazo > antes { 1 } else { fallos + 1 };
                    if fallos > 6 {
                        return Err(e);
                    }
                    std::thread::sleep(std::time::Duration::from_secs(u64::from(fallos.min(5)) * 2));
                }
            }
        }
    }
    let Descarga { mut archivo, hash, .. } = d;
    archivo.flush().map_err(disco)?;
    let obtenido: String = hash.finalize().iter().map(|b| format!("{b:02x}")).collect();
    if !sha256.is_empty() && !obtenido.eq_ignore_ascii_case(sha256.trim()) {
        let _ = fs::remove_file(destino);
        return Err("La descarga llegó dañada (no coincide su huella). Inténtalo de nuevo.".to_string());
    }
    Ok(())
}

struct Descarga {
    archivo: fs::File,
    hash: Sha256,
    buf: Vec<u8>,
    hecho: u64,
    total: u64,
}

impl Descarga {
    /// Baja un pedazo desde el byte `en_pedazo` (pidiendo solo lo que falta con `Range`).
    fn pedazo(&mut self, url: &str, en_pedazo: &mut u64, progreso: &mut impl FnMut(u64, u64)) -> Result<(), String> {
        let mut pedido = agente().get(url);
        if *en_pedazo > 0 {
            pedido = pedido.set("Range", &format!("bytes={}-", *en_pedazo));
        }
        let resp = pedido
            .call()
            .map_err(|_| "No se pudo descargar. Revisa tu conexión a internet e inténtalo de nuevo.".to_string())?;
        // El servidor no aceptó continuar: manda todo desde el principio, y se salta lo que ya está.
        let mut saltar = if *en_pedazo > 0 && resp.status() != 206 { *en_pedazo } else { 0 };
        let largo = resp.header("Content-Length").and_then(|l| l.parse::<u64>().ok());
        if self.total == 0 && *en_pedazo == 0 {
            self.total = largo.unwrap_or(0);
        }
        // Dónde debe terminar este pedazo, para notar si la conexión se cerró antes de tiempo.
        let fin = largo.map(|l| if saltar > 0 || *en_pedazo == 0 { l } else { *en_pedazo + l });
        let mut lector = resp.into_reader();
        loop {
            let n = lector
                .read(&mut self.buf)
                .map_err(|_| "La descarga se interrumpió. Inténtalo de nuevo.".to_string())?;
            if n == 0 {
                if fin.is_some_and(|f| *en_pedazo < f) {
                    return Err("La descarga se interrumpió. Inténtalo de nuevo.".to_string());
                }
                return Ok(());
            }
            let mut trozo = &self.buf[..n];
            if saltar > 0 {
                let s = saltar.min(n as u64) as usize;
                saltar -= s as u64;
                trozo = &trozo[s..];
            }
            if trozo.is_empty() {
                continue;
            }
            self.archivo.write_all(trozo).map_err(disco)?;
            self.hash.update(trozo);
            self.hecho += trozo.len() as u64;
            *en_pedazo += trozo.len() as u64;
            progreso(self.hecho, self.total);
        }
    }
}

/// Error al escribir en el disco, dicho para cualquier persona.
fn disco<E>(_: E) -> String {
    "No se pudo guardar el programa. Revisa que haya espacio libre e inténtalo de nuevo.".to_string()
}

fn extraer(zip_path: &Path, destino: &Path) -> Result<(), String> {
    let archivo = fs::File::open(zip_path).map_err(disco)?;
    let mut zip = zip::ZipArchive::new(archivo).map_err(|_| "La descarga llegó dañada. Inténtalo de nuevo.".to_string())?;
    for i in 0..zip.len() {
        let mut entrada = zip.by_index(i).map_err(disco)?;
        let Some(relativa) = entrada.enclosed_name() else { continue };
        let ruta = destino.join(relativa);
        if entrada.is_dir() {
            fs::create_dir_all(&ruta).map_err(disco)?;
            continue;
        }
        if let Some(padre) = ruta.parent() {
            fs::create_dir_all(padre).map_err(disco)?;
        }
        let mut salida = fs::File::create(&ruta).map_err(disco)?;
        std::io::copy(&mut entrada, &mut salida).map_err(disco)?;
    }
    Ok(())
}

/// Descarga el .zip de un programa: primero de la página de Abyss (en pedazos) y, si falla, de
/// GitHub. Cada lugar se intenta dos veces.
fn descargar_programa(p: &Programa, destino: &Path, progreso: &mut impl FnMut(u64, u64)) -> Result<(), String> {
    let mut lugares: Vec<Vec<String>> = Vec::new();
    if !p.espejo.is_empty() && p.partes > 0 {
        lugares.push((0..p.partes).map(|i| format!("{}.{i:03}", p.espejo)).collect());
    }
    if !p.url.is_empty() {
        lugares.push(vec![p.url.clone()]);
    }
    let mut ultimo = "Este programa todavía no tiene descarga.".to_string();
    for urls in &lugares {
        for _ in 0..2 {
            match descargar_pedazos(urls, &p.sha256, p.tamano, destino, progreso) {
                Ok(()) => return Ok(()),
                Err(e) => ultimo = e,
            }
        }
    }
    let _ = fs::remove_file(destino);
    Err(ultimo)
}

/// Instala o actualiza un programa: descarga su .zip, lo descomprime y reemplaza la versión anterior.
pub fn instalar(p: &Programa, mut progreso: impl FnMut(u64, u64)) -> Result<(), String> {
    let version = p.version.clone().ok_or("Este programa todavía no está disponible.")?;
    let base = base();
    fs::create_dir_all(&base).map_err(disco)?;
    let zip_path = base.join(format!("{}.descarga.zip", p.id));
    descargar_programa(p, &zip_path, &mut progreso)?;
    let nueva = base.join(format!("{}.nueva", p.id));
    let _ = fs::remove_dir_all(&nueva);
    fs::create_dir_all(&nueva).map_err(disco)?;
    let r = extraer(&zip_path, &nueva);
    let _ = fs::remove_file(&zip_path);
    r?;
    fs::write(nueva.join(".abyss-version"), &version).map_err(disco)?;
    let destino = carpeta(&p.id);
    if destino.exists() {
        let vieja = base.join(format!("{}.vieja", p.id));
        let _ = fs::remove_dir_all(&vieja);
        fs::rename(&destino, &vieja).map_err(|_| format!("Cierra {} para poder actualizarlo.", p.nombre))?;
        let _ = fs::remove_dir_all(&vieja);
    }
    fs::rename(&nueva, &destino).map_err(disco)?;
    acceso_directo_programa(p, &destino.join(&p.ejecutable));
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

/// Abre un programa con el pase que dio el servidor (`ABYSS_PASE`): sin él, el programa no se
/// abre (ver `respaldo/abyss_pase.rs`).
pub fn abrir(p: &Programa, pase: &str) -> Result<std::process::Child, String> {
    let dir = carpeta(&p.id);
    let exe = dir.join(&p.ejecutable);
    if !exe.exists() {
        return Err(format!("No se encontró {}. Vuelve a instalarlo.", p.ejecutable));
    }
    std::process::Command::new(&exe).current_dir(&dir).env("ABYSS_PASE", pase).spawn().map_err(|_| format!("No se pudo abrir {}. Vuelve a instalarlo.", p.nombre))
}

/// Carpeta "Abyss" del menú Inicio.
fn menu_inicio() -> Option<PathBuf> {
    let appdata = std::env::var_os("APPDATA")?;
    Some(PathBuf::from(appdata).join(r"Microsoft\Windows\Start Menu\Programs\Abyss"))
}

/// Pide abrir un programa al arrancar: `Abyss.exe --abrir <id>` (lo usan los accesos directos).
pub const ABRIR: &str = "--abrir";

/// El acceso directo de un programa abre Abyss Suite, que revisa la cuenta y abre el programa
/// (abrir el .exe directo ya no funciona: le falta el pase). Lleva el ícono del programa.
fn acceso_directo_programa(p: &Programa, exe: &Path) {
    let suite = base().join("suite").join(NOMBRE_EXE);
    acceso_directo_con(&p.nombre, &suite, &format!("{ABRIR} {}", p.id), Some(exe), false);
}

/// Crea un acceso directo en el menú Inicio (y en el escritorio si `escritorio`).
pub fn acceso_directo(nombre: &str, destino: &Path, escritorio: bool) {
    acceso_directo_con(nombre, destino, "", None, escritorio);
}

fn acceso_directo_con(nombre: &str, destino: &Path, argumentos: &str, icono: Option<&Path>, escritorio: bool) {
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
        let mut script = format!(
            "$s=(New-Object -ComObject WScript.Shell).CreateShortcut('{}');$s.TargetPath='{}';$s.WorkingDirectory='{}';",
            comillas(&lnk),
            comillas(destino),
            comillas(destino.parent().unwrap_or(destino))
        );
        if !argumentos.is_empty() {
            script.push_str(&format!("$s.Arguments='{}';", argumentos.replace('\'', "''")));
        }
        if let Some(icono) = icono {
            script.push_str(&format!("$s.IconLocation='{},0';", comillas(icono)));
        }
        script.push_str("$s.Save()");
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
    // Restos de una actualización anterior (la vieja, y la nueva si la descarga se cortó), y el
    // programa con su nombre de antes. Si todavía está abierto no se borra: se borra la próxima vez.
    for viejo in ["Abyss.vieja.exe", "Abyss.nueva.exe"].iter().chain(NOMBRES_VIEJOS.iter()) {
        let ruta = dir.join(viejo);
        if fs::canonicalize(&ruta).ok() != fs::canonicalize(&actual).ok() {
            let _ = fs::remove_file(ruta);
        }
    }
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

/// ¿Se acaba de actualizar? La versión anterior queda como `Abyss.vieja.exe` (o `AbyssSuite.vieja.exe` en la 0.3.2 y anteriores) y no se puede
/// borrar mientras siga abierta (también cubre las actualizaciones hechas por la 0.3.1 y anteriores).
pub fn recien_actualizada() -> bool {
    std::env::args().any(|a| a == ACTUALIZADA)
        || std::env::current_exe()
            .ok()
            .and_then(|e| e.parent().map(|d| ["Abyss.vieja.exe", "AbyssSuite.vieja.exe", "AbyssSuite.exe"].iter().any(|v| d.join(v).exists())))
            .unwrap_or(false)
}

fn abrir_suite(exe: &Path, dir: &Path) -> bool {
    std::process::Command::new(exe).current_dir(dir).spawn().is_ok()
}

/// Descarga la versión nueva de Abyss Suite, la pone en lugar de esta y la abre.
pub fn actualizarse(url: &str, sha256: &str, progreso: impl FnMut(u64, u64)) -> Result<(), String> {
    let actual = std::env::current_exe().map_err(|_| "No se pudo actualizar Abyss Suite. Ciérrala y vuelve a abrirla.".to_string())?;
    let dir = actual.parent().map(Path::to_path_buf).unwrap_or_else(|| base().join("suite"));
    let nueva = dir.join("Abyss.nueva.exe");
    descargar(url, sha256, &nueva, progreso)?;
    let vieja = dir.join("Abyss.vieja.exe");
    let _ = fs::remove_file(&vieja);
    // Windows deja renombrar un .exe abierto, pero no borrarlo.
    fs::rename(&actual, &vieja).map_err(|_| "No se pudo actualizar Abyss Suite. Ciérrala y vuelve a abrirla.".to_string())?;
    if fs::rename(&nueva, &actual).is_err() {
        let _ = fs::rename(&vieja, &actual);
        return Err("No se pudo actualizar Abyss Suite. Ciérrala y vuelve a abrirla.".to_string());
    }
    std::process::Command::new(&actual).arg(ACTUALIZADA).current_dir(&dir).spawn().map_err(|_| "No se pudo actualizar Abyss Suite. Ciérrala y vuelve a abrirla.".to_string())?;
    Ok(())
}
