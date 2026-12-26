use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use tauri::Manager;

#[tauri::command]
fn open_gesture_permissions() -> String {
  #[cfg(target_os = "macos")]
  {
    let _ = std::process::Command::new("open")
      .arg("x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility")
      .spawn();
    return "Opened macOS Accessibility Settings. Enable Knowted to use the Control hold gesture.".to_string();
  }
  #[cfg(target_os = "windows")]
  {
    let _ = std::process::Command::new("cmd")
      .args(["/C", "start", "ms-settings:privacy-microphone"])
      .spawn();
    return "Opened Windows Microphone Settings. Allow Knowted to use the Ctrl hold gesture.".to_string();
  }
  #[cfg(not(any(target_os = "macos", target_os = "windows")))]
  {
    "Grant microphone and input permissions in your system settings.".to_string()
  }
}

fn is_ptt_key(key: rdev::Key) -> bool {
  key == rdev::Key::ControlRight || key == rdev::Key::ControlLeft
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .invoke_handler(tauri::generate_handler![open_gesture_permissions])
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }

      let handle = app.handle().clone();
      let holding = Arc::new(AtomicBool::new(false));
      let holding_clone = Arc::clone(&holding);

      std::thread::spawn(move || {
        let _ = rdev::listen(move |event| match event.event_type {
          rdev::EventType::KeyPress(key) if is_ptt_key(key) => {
            if !holding_clone.swap(true, Ordering::SeqCst) {
              if let Some(win) = handle.get_webview_window("capture-float") {
                let _ = win.show();
                let _ = win.set_focus();
                let _ = win.eval("window.dispatchEvent(new CustomEvent('knowted:ptt-start'));");
              }
            }
          }
          rdev::EventType::KeyRelease(key) if is_ptt_key(key) => {
            if holding_clone.swap(false, Ordering::SeqCst) {
              if let Some(win) = handle.get_webview_window("capture-float") {
                let _ = win.eval("window.dispatchEvent(new CustomEvent('knowted:ptt-stop'));");
              }
            }
          }
          _ => {}
        });
      });

      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
