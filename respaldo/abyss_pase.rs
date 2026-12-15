//! Abyss: este programa solo se abre desde Abyss Suite, con una cuenta.
//!
//! Al pulsar **Abrir**, Abyss Suite le pide al servidor de Abyss (`/api/pase`) un pase firmado
//! que solo se da a una cuenta con la sesión abierta, y abre el programa con ese pase en la
//! variable `ABYSS_PASE`. Aquí se revisa la firma (Ed25519, con la llave pública de abajo), que el
//! pase sea para este programa y que no haya vencido. Si no, se avisa y el programa no se abre.
//!
//! El pase es `base64url(texto).base64url(firma)` y el texto `abyss1|programa|cuenta|vence`
//! (`vence` en segundos desde 1970).

use std::time::{SystemTime, UNIX_EPOCH};

use ed25519_dalek::{Signature, VerifyingKey};

/// La llave pública de los pases (la privada está en Cloudflare: `ABYSS_LLAVE_PASES`).
const LLAVE: [u8; 32] = [0xb1, 0xc2, 0x32, 0xaf, 0x6a, 0x92, 0x76, 0x37, 0x2b, 0x37, 0x16, 0xe7, 0xff, 0xfd, 0xd0, 0x59, 0x29, 0x44, 0xe2, 0x6c, 0x85, 0x9e, 0x4c, 0xbe, 0xbf, 0x48, 0xea, 0xbb, 0x88, 0xf0, 0x3a, 0x81];
/// Margen por si el reloj de la computadora no está a la hora (segundos).
const MARGEN: u64 = 600;

/// Sale del programa si no se abrió desde Abyss Suite con un pase válido.
pub fn revisar(programa: &str, nombre: &str) {
    if pase_valido(programa).is_some() {
        return;
    }
    let abrir_suite = rfd::MessageDialog::new()
        .set_level(rfd::MessageLevel::Info)
        .set_title(nombre)
        .set_description(format!(
            "{nombre} se abre desde Abyss Suite.\n\nAbre Abyss Suite, entra con tu cuenta y pulsa Abrir en {nombre}."
        ))
        .set_buttons(rfd::MessageButtons::OkCancelCustom("Abrir Abyss Suite".into(), "Cerrar".into()))
        .show();
    if matches!(abrir_suite, rfd::MessageDialogResult::Custom(ref t) if t == "Abrir Abyss Suite")
        || matches!(abrir_suite, rfd::MessageDialogResult::Ok)
    {
        abrir_abyss_suite();
    }
    std::process::exit(0);
}

fn pase_valido(programa: &str) -> Option<()> {
    let pase = std::env::var("ABYSS_PASE").ok()?;
    let (texto, firma) = pase.trim().split_once('.')?;
    let texto = base64url(texto)?;
    let firma: [u8; 64] = base64url(firma)?.try_into().ok()?;
    let llave = VerifyingKey::from_bytes(&LLAVE).ok()?;
    llave.verify_strict(&texto, &Signature::from_bytes(&firma)).ok()?;

    let texto = String::from_utf8(texto).ok()?;
    let mut partes = texto.split('|');
    (partes.next()? == "abyss1").then_some(())?;
    (partes.next()? == programa).then_some(())?;
    let _cuenta = partes.next()?;
    let vence: u64 = partes.next()?.parse().ok()?;
    let ahora = SystemTime::now().duration_since(UNIX_EPOCH).ok()?.as_secs();
    (ahora <= vence.saturating_add(MARGEN)).then_some(())
}

/// Abre Abyss Suite (`%LOCALAPPDATA%\Abyss\suite\Abyss.exe`) si está instalada.
fn abrir_abyss_suite() {
    let Some(base) = std::env::var_os("LOCALAPPDATA") else { return };
    let dir = std::path::PathBuf::from(base).join("Abyss").join("suite");
    let exe = dir.join("Abyss.exe");
    if exe.is_file() {
        let _ = std::process::Command::new(exe).current_dir(dir).spawn();
    }
}

/// base64url sin relleno (el que usa el servidor).
fn base64url(texto: &str) -> Option<Vec<u8>> {
    let mut salida = Vec::with_capacity(texto.len() * 3 / 4);
    let (mut acumulado, mut bits) = (0u32, 0u32);
    for c in texto.bytes() {
        let v = match c {
            b'A'..=b'Z' => c - b'A',
            b'a'..=b'z' => c - b'a' + 26,
            b'0'..=b'9' => c - b'0' + 52,
            b'-' => 62,
            b'_' => 63,
            b'=' => continue,
            _ => return None,
        };
        acumulado = (acumulado << 6) | u32::from(v);
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            salida.push(((acumulado >> bits) & 0xff) as u8);
        }
    }
    Some(salida)
}
