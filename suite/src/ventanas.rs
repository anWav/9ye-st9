//! Windows: que haya una sola Abyss Suite abierta y que cada programa se abra una sola vez
//! (si ya está abierto, se trae su ventana al frente). En otros sistemas no hace nada.

#[cfg(windows)]
mod w {
    use std::ffi::c_void;
    pub type H = *mut c_void;

    #[repr(C)]
    pub struct Proceso {
        pub tamano: u32,
        pub usos: u32,
        pub pid: u32,
        pub monton: usize,
        pub modulo: u32,
        pub hilos: u32,
        pub padre: u32,
        pub prioridad: i32,
        pub banderas: u32,
        pub exe: [u16; 260],
    }

    #[link(name = "kernel32")]
    unsafe extern "system" {
        pub fn CreateMutexW(atributos: *const c_void, dueno: i32, nombre: *const u16) -> H;
        pub fn WaitForSingleObject(h: H, ms: u32) -> u32;
        pub fn CloseHandle(h: H) -> i32;
        pub fn CreateToolhelp32Snapshot(banderas: u32, pid: u32) -> H;
        pub fn Process32FirstW(foto: H, p: *mut Proceso) -> i32;
        pub fn Process32NextW(foto: H, p: *mut Proceso) -> i32;
        pub fn GetCurrentProcessId() -> u32;
    }

    #[link(name = "user32")]
    unsafe extern "system" {
        pub fn FindWindowW(clase: *const u16, titulo: *const u16) -> H;
        pub fn EnumWindows(f: unsafe extern "system" fn(H, isize) -> i32, dato: isize) -> i32;
        pub fn GetWindowThreadProcessId(h: H, pid: *mut u32) -> u32;
        pub fn IsWindowVisible(h: H) -> i32;
        pub fn IsIconic(h: H) -> i32;
        pub fn IsZoomed(h: H) -> i32;
        pub fn PostMessageW(h: H, mensaje: u32, w: usize, l: isize) -> i32;
        pub fn GetWindow(h: H, cual: u32) -> H;
        pub fn ShowWindow(h: H, como: i32) -> i32;
        pub fn SetForegroundWindow(h: H) -> i32;
    }

    pub fn ancho(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(Some(0)).collect()
    }

    pub fn al_frente(h: H) {
        unsafe {
            if IsIconic(h) != 0 {
                ShowWindow(h, 9); // SW_RESTORE
            }
            SetForegroundWindow(h);
        }
    }
}

/// Mientras exista, esta es la única Abyss Suite abierta.
pub struct Unica(#[allow(dead_code)] usize);

/// Pide ser la única Abyss Suite. Si ya hay otra abierta, la trae al frente y devuelve `None`.
/// `esperar`: recién actualizada, espera a que la versión anterior termine de cerrarse.
#[cfg(windows)]
pub fn unica(esperar: bool) -> Option<Unica> {
    use w::*;
    unsafe {
        let h = CreateMutexW(std::ptr::null(), 0, ancho("Local\\AbyssSuite.una-sola").as_ptr());
        if h.is_null() {
            return Some(Unica(0));
        }
        let r = WaitForSingleObject(h, if esperar { 20_000 } else { 0 });
        if r == 0 || r == 0x80 {
            // WAIT_OBJECT_0 o WAIT_ABANDONED: ahora es nuestro hasta que se cierre el programa.
            return Some(Unica(h as usize));
        }
        CloseHandle(h);
        let ventana = FindWindowW(std::ptr::null(), ancho("Abyss Suite").as_ptr());
        if !ventana.is_null() {
            // Puede estar oculta mientras se usa un programa: se vuelve a mostrar.
            ShowWindow(ventana, 5); // SW_SHOW
            al_frente(ventana);
        }
        None
    }
}

#[cfg(not(windows))]
pub fn unica(_esperar: bool) -> Option<Unica> {
    Some(Unica(0))
}

/// Los procesos abiertos cuyo ejecutable se llama `exe` (por ejemplo `Pholfing.exe`).
#[cfg(windows)]
pub fn procesos(exe: &str) -> Vec<u32> {
    use w::*;
    let mut pids = Vec::new();
    let buscado = exe.to_lowercase();
    unsafe {
        let foto = CreateToolhelp32Snapshot(0x2, 0); // TH32CS_SNAPPROCESS
        if foto.is_null() || foto as isize == -1 {
            return pids;
        }
        let yo = GetCurrentProcessId();
        let mut p: Proceso = std::mem::zeroed();
        p.tamano = std::mem::size_of::<Proceso>() as u32;
        let mut hay = Process32FirstW(foto, &mut p);
        while hay != 0 {
            let fin = p.exe.iter().position(|&c| c == 0).unwrap_or(p.exe.len());
            if p.pid != yo && String::from_utf16_lossy(&p.exe[..fin]).to_lowercase() == buscado {
                pids.push(p.pid);
            }
            hay = Process32NextW(foto, &mut p);
        }
        CloseHandle(foto);
    }
    pids
}

#[cfg(not(windows))]
pub fn procesos(_exe: &str) -> Vec<u32> {
    Vec::new()
}

/// Trae al frente la ventana principal de alguno de esos procesos. Devuelve si la encontró.
#[cfg(windows)]
pub fn traer(pids: &[u32]) -> bool {
    use w::*;
    struct Busqueda<'a> {
        pids: &'a [u32],
        hallada: H,
    }
    unsafe extern "system" fn cada(h: H, dato: isize) -> i32 {
        let b = &mut *(dato as *mut Busqueda);
        let mut pid = 0;
        GetWindowThreadProcessId(h, &mut pid);
        // Ventana visible y sin dueña (la principal, no un menú o un aviso).
        if b.pids.contains(&pid) && IsWindowVisible(h) != 0 && GetWindow(h, 4).is_null() {
            b.hallada = h;
            return 0;
        }
        1
    }
    let mut b = Busqueda { pids, hallada: std::ptr::null_mut() };
    unsafe {
        EnumWindows(cada, &mut b as *mut Busqueda as isize);
        if b.hallada.is_null() {
            return false;
        }
        al_frente(b.hallada);
    }
    true
}

#[cfg(not(windows))]
pub fn traer(_pids: &[u32]) -> bool {
    false
}

/// Espera (hasta 60 segundos) a que el programa muestre su ventana y la maximiza.
/// Algunos programas, al terminar de abrir, vuelven a poner el tamaño y la posición que tenían
/// guardados; por eso se revisa varias veces durante los primeros segundos y, si la ventana ya
/// no está maximizada, se vuelve a maximizar.
#[cfg(windows)]
pub fn maximizar(pid: u32) {
    use w::*;
    struct Busqueda {
        pid: u32,
        hallada: H,
    }
    unsafe extern "system" fn cada(h: H, dato: isize) -> i32 {
        let b = &mut *(dato as *mut Busqueda);
        let mut pid = 0;
        GetWindowThreadProcessId(h, &mut pid);
        if pid == b.pid && IsWindowVisible(h) != 0 && GetWindow(h, 4).is_null() {
            b.hallada = h;
            return 0;
        }
        1
    }
    let ventana = || {
        let mut b = Busqueda { pid, hallada: std::ptr::null_mut() };
        unsafe { EnumWindows(cada, &mut b as *mut Busqueda as isize) };
        b.hallada
    };
    let espera = |ms| std::thread::sleep(std::time::Duration::from_millis(ms));
    // 1. Esperar a que aparezca la ventana.
    let mut vista = false;
    for _ in 0..300 {
        if !ventana().is_null() {
            vista = true;
            break;
        }
        espera(200);
    }
    if !vista {
        return;
    }
    // 2. Maximizarla y vigilar unos 12 segundos que siga maximizada.
    let mut al_frente_ya = false;
    for _ in 0..30 {
        let h = ventana();
        if !h.is_null() {
            unsafe {
                if IsZoomed(h) == 0 {
                    // Como si se tocara el botón de maximizar: el programa lo recuerda.
                    PostMessageW(h, 0x0112, 0xF030, 0); // WM_SYSCOMMAND, SC_MAXIMIZE
                }
                if !al_frente_ya {
                    SetForegroundWindow(h);
                    al_frente_ya = true;
                }
            }
        }
        espera(400);
    }
}

#[cfg(not(windows))]
pub fn maximizar(_pid: u32) {}
