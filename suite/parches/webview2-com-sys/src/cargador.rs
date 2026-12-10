//! Abyss: carga WebView2Loader.dll en tiempo de ejecución en lugar de importarlo, para que el
//! programa sea un solo .exe. El DLL va dentro del programa y se escribe junto a él (o en
//! %LOCALAPPDATA%\Abyss\suite) la primera vez que se necesita.

use std::sync::OnceLock;

#[cfg(target_arch = "x86_64")]
static DLL: &[u8] = include_bytes!("../x64/WebView2Loader.dll");
#[cfg(target_arch = "aarch64")]
static DLL: &[u8] = include_bytes!("../arm64/WebView2Loader.dll");
#[cfg(target_arch = "x86")]
static DLL: &[u8] = include_bytes!("../x86/WebView2Loader.dll");

#[link(name = "kernel32")]
unsafe extern "system" {
    fn LoadLibraryW(nombre: *const u16) -> isize;
    fn GetProcAddress(modulo: isize, nombre: *const u8) -> usize;
}

fn ruta() -> Option<std::path::PathBuf> {
    let base = std::env::var_os("LOCALAPPDATA").map(std::path::PathBuf::from).or_else(|| Some(std::env::temp_dir()))?;
    let dir = base.join("Abyss").join("suite");
    std::fs::create_dir_all(&dir).ok()?;
    let archivo = dir.join("WebView2Loader.dll");
    let igual = std::fs::read(&archivo).map(|b| b == DLL).unwrap_or(false);
    if !igual {
        // Si está en uso (otra Abyss Suite abierta), sirve el que ya está.
        if std::fs::write(&archivo, DLL).is_err() && !archivo.exists() {
            return None;
        }
    }
    Some(archivo)
}

fn modulo() -> isize {
    static M: OnceLock<isize> = OnceLock::new();
    *M.get_or_init(|| {
        let Some(r) = ruta() else { return 0 };
        use std::os::windows::ffi::OsStrExt;
        let w: Vec<u16> = r.as_os_str().encode_wide().chain(Some(0)).collect();
        unsafe { LoadLibraryW(w.as_ptr()) }
    })
}

/// Dirección de una función de WebView2Loader.dll (`nombre` termina en \0).
pub fn simbolo(nombre: &[u8]) -> Option<usize> {
    let m = modulo();
    if m == 0 {
        return None;
    }
    let p = unsafe { GetProcAddress(m, nombre.as_ptr()) };
    (p != 0).then_some(p)
}
