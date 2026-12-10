// Ícono y datos del programa para Windows (AbyssSuite.exe), con el windres de MinGW.
use std::path::PathBuf;
use std::process::Command;

/// Escribe en OUT_DIR/sitio.rs la lista de archivos de sitio/ con sus bytes.
fn sitio() {
    let raiz = PathBuf::from(std::env::var("CARGO_MANIFEST_DIR").unwrap_or_default()).join("sitio");
    println!("cargo:rerun-if-changed=sitio");
    let mut archivos = Vec::new();
    let mut pendientes = vec![raiz.clone()];
    while let Some(dir) = pendientes.pop() {
        let Ok(lista) = std::fs::read_dir(&dir) else { continue };
        for e in lista.flatten() {
            let ruta = e.path();
            if ruta.is_dir() {
                println!("cargo:rerun-if-changed={}", ruta.display());
                pendientes.push(ruta);
            } else if let Ok(rel) = ruta.strip_prefix(&raiz) {
                println!("cargo:rerun-if-changed={}", ruta.display());
                let web = format!("/{}", rel.to_string_lossy().replace('\\', "/"));
                archivos.push((web, ruta.display().to_string().replace('\\', "/")));
            }
        }
    }
    archivos.sort();
    let mut src = String::from("pub static ARCHIVOS: &[(&str, &[u8])] = &[\n");
    for (web, ruta) in archivos {
        src.push_str(&format!("    ({web:?}, include_bytes!({ruta:?})),\n"));
    }
    src.push_str("];\n");
    let out = PathBuf::from(std::env::var("OUT_DIR").unwrap_or_default());
    std::fs::write(out.join("sitio.rs"), src).expect("sitio.rs");
}

fn main() {
    sitio();
    println!("cargo:rerun-if-changed=assets/icono.ico");
    println!("cargo:rerun-if-changed=build.rs");
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("windows") {
        return;
    }
    let out = PathBuf::from(std::env::var("OUT_DIR").unwrap_or_default());
    let raiz = PathBuf::from(std::env::var("CARGO_MANIFEST_DIR").unwrap_or_default());
    let version = std::env::var("CARGO_PKG_VERSION").unwrap_or_default();
    let partes: Vec<&str> = version.split('.').collect();
    let num = |i: usize| partes.get(i).and_then(|p| p.parse::<u32>().ok()).unwrap_or(0);
    let icono = raiz.join("assets/icono.ico").display().to_string().replace('\\', "/");
    let rc = format!(
        r#"1 ICON "{icono}"
1 VERSIONINFO
FILEVERSION {a},{b},{c},0
PRODUCTVERSION {a},{b},{c},0
BEGIN
  BLOCK "StringFileInfo"
  BEGIN
    BLOCK "040a04b0"
    BEGIN
      VALUE "CompanyName", "Abyss"
      VALUE "FileDescription", "Abyss Suite"
      VALUE "FileVersion", "{version}"
      VALUE "ProductName", "Abyss Suite"
      VALUE "ProductVersion", "{version}"
      VALUE "OriginalFilename", "AbyssSuite.exe"
    END
  END
  BLOCK "VarFileInfo"
  BEGIN
    VALUE "Translation", 0x040a, 1200
  END
END
"#,
        a = num(0),
        b = num(1),
        c = num(2)
    );
    let rc_path = out.join("recursos.rc");
    let obj = out.join("recursos.o");
    std::fs::write(&rc_path, rc).expect("recursos.rc");
    let windres = std::env::var("WINDRES").unwrap_or_else(|_| "x86_64-w64-mingw32-windres".to_string());
    let ok = Command::new(&windres).arg(&rc_path).arg("-O").arg("coff").arg("-o").arg(&obj).status().map(|s| s.success()).unwrap_or(false);
    if ok {
        println!("cargo:rustc-link-arg-bins={}", obj.display());
    } else {
        println!("cargo:warning=no se pudo compilar el ícono con {windres}");
    }
}
