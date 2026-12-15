use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_process::init())
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            #[cfg(desktop)]
            app.handle()
                .plugin(tauri_plugin_updater::Builder::new().build())?;
            if let Some(window) = app.get_webview_window("main") {
                enable_media(&window);
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Smash Coach konnte nicht gestartet werden");
}

/// Linux (WebKitGTK): Kamera-/Capture-Karten- und Bildschirmzugriff einschalten und
/// Anfragen der eigenen Seite erlauben. Windows (WebView2) und macOS fragen selbst nach.
#[cfg(target_os = "linux")]
fn enable_media(window: &tauri::WebviewWindow) {
    let _ = window.with_webview(|webview| {
        use webkit2gtk::{PermissionRequestExt, SettingsExt, WebViewExt};
        let view = webview.inner();
        if let Some(settings) = WebViewExt::settings(&view) {
            settings.set_enable_media_stream(true);
            settings.set_enable_mediasource(true);
            settings.set_enable_webrtc(true);
        }
        view.connect_permission_request(|_, request| {
            request.allow();
            true
        });
    });
}

#[cfg(not(target_os = "linux"))]
fn enable_media(_window: &tauri::WebviewWindow) {}
