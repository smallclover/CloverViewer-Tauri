//! Shared destinations and collision-safe writes for normal and scrolling screenshots.
use std::{
    fs::{self, OpenOptions},
    io::{self, Write},
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::Manager;

pub fn save_directory(configured: Option<&str>) -> Result<PathBuf, String> {
    match configured {
        Some(directory) if !directory.is_empty() => {
            let path = PathBuf::from(directory);
            if !path.is_absolute() {
                return Err("Screenshot save directory must be an absolute path".into());
            }
            Ok(path)
        }
        _ => dirs::desktop_dir().ok_or_else(|| "Desktop directory is unavailable".into()),
    }
}

#[tauri::command]
pub fn screenshot_save_directory(app: tauri::AppHandle) -> Result<String, String> {
    let config = app.state::<crate::config::ConfigStore>().snapshot();
    save_directory(config.screenshot_save_directory.as_deref())
        .map(|path| path.to_string_lossy().into_owned())
}

/// Fast save never replaces an existing file, including under concurrent exports.
/// Explicit Save As uses the native dialog's overwrite confirmation and atomic replacement.
pub fn save_png(
    app: &tauri::AppHandle,
    png: &[u8],
    prefix: &str,
    temporary: bool,
    explicit_path: Option<&str>,
) -> Result<PathBuf, String> {
    if let Some(path) = explicit_path {
        let path = PathBuf::from(path);
        if temporary
            || !path.is_absolute()
            || !path
                .extension()
                .is_some_and(|ext| ext.eq_ignore_ascii_case("png"))
        {
            return Err("Save As requires an absolute PNG file path".into());
        }
        crate::atomic_file::write(&path, png).map_err(|error| error.to_string())?;
        return Ok(path);
    }
    let directory = if temporary {
        let directory = crate::commands::temporary_capture_dir();
        fs::create_dir_all(&directory).map_err(|error| error.to_string())?;
        directory
    } else {
        let config = app.state::<crate::config::ConfigStore>().snapshot();
        save_directory(config.screenshot_save_directory.as_deref())?
    };
    let timestamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis();
    write_unique(&directory, &format!("{prefix}_{timestamp}"), png)
        .map_err(|error| format!("{}: {error}", directory.display()))
}

fn write_unique(directory: &Path, stem: &str, png: &[u8]) -> io::Result<PathBuf> {
    for suffix in 0..10_000 {
        let name = if suffix == 0 {
            format!("{stem}.png")
        } else {
            format!("{stem}_{suffix}.png")
        };
        let path = directory.join(name);
        let mut file = match OpenOptions::new().write(true).create_new(true).open(&path) {
            Ok(file) => file,
            Err(error) if error.kind() == io::ErrorKind::AlreadyExists => continue,
            Err(error) => return Err(error),
        };
        let result = file.write_all(png).and_then(|_| file.sync_all());
        drop(file);
        if let Err(error) = result {
            let _ = fs::remove_file(&path);
            return Err(error);
        }
        return Ok(path);
    }
    Err(io::Error::new(
        io::ErrorKind::AlreadyExists,
        "Too many screenshot filename collisions",
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn concurrent_exports_preserve_existing_files_and_each_other() {
        let directory = std::env::temp_dir().join(format!(
            "clover-save-{}-{}",
            std::process::id(),
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir(&directory).unwrap();
        let original = directory.join("same.png");
        fs::write(&original, b"original").unwrap();
        let handles: Vec<_> = (0..12u8)
            .map(|value| {
                let directory = directory.clone();
                std::thread::spawn(move || {
                    (write_unique(&directory, "same", &[value]).unwrap(), value)
                })
            })
            .collect();
        for handle in handles {
            let (path, value) = handle.join().unwrap();
            assert_eq!(fs::read(&path).unwrap(), [value]);
        }
        assert_eq!(fs::read(&original).unwrap(), b"original");
        assert_eq!(fs::read_dir(&directory).unwrap().count(), 13);
        // An unavailable configured directory must fail, never silently save elsewhere.
        assert!(write_unique(&directory.join("missing"), "same", b"data").is_err());
        assert!(write_unique(&original, "same", b"data").is_err());
        for entry in fs::read_dir(&directory).unwrap() {
            fs::remove_file(entry.unwrap().path()).unwrap();
        }
        fs::remove_dir(&directory).unwrap();
    }

    #[test]
    fn configured_directory_is_preserved_and_relative_paths_are_rejected() {
        let directory = std::env::temp_dir().join("截图 目录");
        assert_eq!(save_directory(directory.to_str()).unwrap(), directory);
        assert!(save_directory(Some("relative/path")).is_err());
    }
}
