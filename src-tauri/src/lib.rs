use tauri::Manager;

#[cfg(windows)]
mod win {
    #[repr(C)]
    #[derive(Default)]
    pub struct Rect {
        pub left: i32,
        pub top: i32,
        pub right: i32,
        pub bottom: i32,
    }

    #[link(name = "user32")]
    extern "system" {
        pub fn SystemParametersInfoW(
            ui_action: u32,
            ui_param: u32,
            pv_param: *mut core::ffi::c_void,
            f_win_ini: u32,
        ) -> i32;
    }

    const SPI_GETWORKAREA: u32 = 0x0030;

    /// Área útil do monitor principal (tela sem a barra de tarefas), em pixels físicos.
    pub fn work_area() -> Option<[i32; 4]> {
        let mut r = Rect::default();
        let ok = unsafe {
            SystemParametersInfoW(
                SPI_GETWORKAREA,
                0,
                &mut r as *mut Rect as *mut core::ffi::c_void,
                0,
            )
        };
        if ok != 0 {
            Some([r.left, r.top, r.right, r.bottom])
        } else {
            None
        }
    }
}

#[cfg(windows)]
fn platform_work_area() -> Option<[i32; 4]> {
    win::work_area()
}

#[cfg(not(windows))]
fn platform_work_area() -> Option<[i32; 4]> {
    None
}

/// [esquerda, topo, direita, base] da área útil; `None` fora do Windows.
#[tauri::command]
fn work_area() -> Option<[i32; 4]> {
    platform_work_area()
}

#[tauri::command]
fn open_settings(app: tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("settings") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

#[tauri::command]
fn quit(app: tauri::AppHandle) {
    app.exit(0);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .invoke_handler(tauri::generate_handler![work_area, open_settings, quit])
        .run(tauri::generate_context!())
        .expect("erro ao iniciar o Pomo");
}
