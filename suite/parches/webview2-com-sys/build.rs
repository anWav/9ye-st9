// Abyss: WebView2Loader.dll se carga en tiempo de ejecución (src/cargador.rs), así que no
// hace falta enlazar ninguna biblioteca de WebView2; solo advapi32.
fn main() {
    println!("cargo:rustc-link-lib=advapi32");
}
