use std::process::Command;

#[tauri::command]
fn run_cmd(command: String) -> String {
    let output = Command::new("cmd")
        .args(["/C", &command])
        .output()
        .expect("failed to execute process");

    let stdout = String::from_utf8_lossy(&output.stdout).to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).to_string();

    // Return stderr too so error messages show in the terminal
    if stdout.is_empty() {
        stderr
    } else {
        stdout
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_shell::init())
        .invoke_handler(tauri::generate_handler![run_cmd])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}