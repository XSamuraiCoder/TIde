// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

// Chromium runs its renderer, GPU and network processes as this same program: on Linux this line sends those to
// Chromium before TIde starts (see tauri-runtime-cef).
#[cfg_attr(target_os = "linux", tauri_runtime_cef::cef_entry_point)]
fn main() {
    // Run by git to ask for a sign-in: ask the TIde that's open, answer git, and stop there.
    #[cfg(desktop)]
    if let Some(code) = tide_lib::askpass_client() {
        std::process::exit(code);
    }
    tide_lib::run()
}
