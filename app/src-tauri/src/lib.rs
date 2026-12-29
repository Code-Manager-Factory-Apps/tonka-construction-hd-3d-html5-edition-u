use base64::Engine as _;
use serde::Serialize;
use std::fs;
use std::path::PathBuf;
use tauri::Manager;

const MAX_SAVE_BYTES: usize = 512 * 1024;
const MAX_PNG_BYTES: usize = 8 * 1024 * 1024;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportResponse {
    pub saved_path: String,
}

fn sanitize_identifier(raw: &str, max_len: usize) -> Result<String, String> {
    let cleaned: String = raw
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-' | ':'))
        .take(max_len)
        .collect();
    if cleaned.is_empty() || cleaned.contains("..") {
        return Err("Invalid identifier".to_string());
    }
    Ok(cleaned)
}

fn save_file_path(app: &tauri::AppHandle, key: &str) -> Result<PathBuf, String> {
    let safe_key = sanitize_identifier(key, 128)?.replace(':', "_");
    let base_dir = app
        .path()
        .app_local_data_dir()
        .map_err(|e| format!("Failed to resolve app data directory: {e}"))?;
    let saves_dir = base_dir.join("saves");
    fs::create_dir_all(&saves_dir)
        .map_err(|e| format!("Failed to create saves directory: {e}"))?;
    Ok(saves_dir.join(format!("{safe_key}.json")))
}

#[tauri::command]
fn tonka_load_state(app: tauri::AppHandle, key: String) -> Result<Option<String>, String> {
    let path = save_file_path(&app, &key)?;
    if !path.exists() {
        return Ok(None);
    }
    let content =
        fs::read_to_string(&path).map_err(|e| format!("Failed to read save file: {e}"))?;
    Ok(Some(content))
}

#[tauri::command]
fn tonka_save_state(app: tauri::AppHandle, key: String, payload: String) -> Result<(), String> {
    if payload.len() > MAX_SAVE_BYTES {
        return Err("Save payload exceeds maximum allowed size".to_string());
    }
    // Validate JSON syntax before persisting.
    let _: serde_json::Value =
        serde_json::from_str(&payload).map_err(|e| format!("Invalid JSON payload: {e}"))?;

    let path = save_file_path(&app, &key)?;
    let tmp_path = path.with_extension("json.tmp");
    fs::write(&tmp_path, payload.as_bytes())
        .map_err(|e| format!("Failed to write temporary save file: {e}"))?;
    fs::rename(&tmp_path, &path).map_err(|e| format!("Failed to commit save file: {e}"))?;
    Ok(())
}

#[tauri::command]
fn tonka_remove_state(app: tauri::AppHandle, key: String) -> Result<(), String> {
    let path = save_file_path(&app, &key)?;
    if path.exists() {
        fs::remove_file(&path).map_err(|e| format!("Failed to remove save file: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
fn tonka_export_certificate_png(
    app: tauri::AppHandle,
    filename: String,
    base64_png: String,
) -> Result<ExportResponse, String> {
    let safe_name = sanitize_identifier(&filename, 96)?;
    let normalized_name = if safe_name.to_ascii_lowercase().ends_with(".png") {
        safe_name
    } else {
        format!("{safe_name}.png")
    };

    let decoded = base64::engine::general_purpose::STANDARD
        .decode(base64_png.trim())
        .map_err(|e| format!("Invalid base64 PNG payload: {e}"))?;
    if decoded.is_empty() || decoded.len() > MAX_PNG_BYTES {
        return Err("Certificate PNG size out of bounds".to_string());
    }
    // Verify PNG magic signature.
    if !decoded.starts_with(b"\x89PNG\r\n\x1a\n") {
        return Err("Payload is not a valid PNG image".to_string());
    }

    let export_dir = app
        .path()
        .download_dir()
        .or_else(|_| app.path().app_local_data_dir().map(|d| d.join("exports")))
        .map_err(|e| format!("Failed to resolve export directory: {e}"))?;
    fs::create_dir_all(&export_dir)
        .map_err(|e| format!("Failed to create export directory: {e}"))?;

    let target = export_dir.join(normalized_name);
    fs::write(&target, &decoded).map_err(|e| format!("Failed to write certificate PNG: {e}"))?;

    Ok(ExportResponse {
        saved_path: target.to_string_lossy().into_owned(),
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            tonka_load_state,
            tonka_save_state,
            tonka_remove_state,
            tonka_export_certificate_png,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Tonka Construction HD");
}
