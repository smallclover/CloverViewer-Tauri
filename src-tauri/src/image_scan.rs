//! 图片目录扫描与元数据：rayon 并行读取条目、尺寸与修改时间。

use rayon::prelude::*;
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};

/// WebView2 (Chromium) 原生支持的格式，可直接走 asset protocol
const WEB_SUPPORTED: &[&str] = &["png", "jpg", "jpeg", "bmp", "gif", "webp", "avif"];

/// 扫描白名单：比 WebView2 原生支持的格式多出 tiff
pub const SUPPORTED_IMAGE_EXTENSIONS: &[&str] = &[
    "png", "jpg", "jpeg", "bmp", "gif", "webp", "tif", "tiff", "avif",
];

#[derive(Debug, Clone, Serialize)]
pub struct ImageEntry {
    /// 绝对路径
    pub path: String,
    pub name: String,
    pub size: u64,
    /// 修改时间 (RFC3339)
    pub modified: String,
    pub width: u32,
    pub height: u32,
    /// WebView 是否原生支持（false 则前端需调用 read_image_data 兜底解码）
    pub web_supported: bool,
}

fn extension_of(path: &Path) -> String {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
        .unwrap_or_default()
}

fn is_supported(path: &Path) -> bool {
    let ext = extension_of(path);
    SUPPORTED_IMAGE_EXTENSIONS.contains(&ext.as_str())
}

fn is_web_supported(path: &Path) -> bool {
    let ext = extension_of(path);
    WEB_SUPPORTED.contains(&ext.as_str())
}

#[cfg(test)]
mod format_tests {
    use super::*;
    #[test]
    fn both_tiff_extensions_are_discoverable_and_use_native_fallback() {
        for path in ["scan.tif", "scan.TIFF"] {
            assert!(is_supported(Path::new(path)));
            assert!(!is_web_supported(Path::new(path)));
        }
    }
}

/// 扫描目录下的所有支持图片（只扫一层，不递归）
/// 顺序为 rayon 并行收集顺序，不保证按名称排序。
pub fn scan_directory(dir: &Path) -> Result<Vec<ImageEntry>, String> {
    let paths: Vec<PathBuf> = fs::read_dir(dir)
        .map_err(|error| format!("{}: {error}", dir.display()))?
        .filter_map(Result::ok)
        .map(|entry| entry.path())
        .filter(|path| is_supported(path))
        .collect();
    Ok(paths
        .into_par_iter()
        .filter_map(|path| inspect(&path).ok().flatten())
        .collect())
}

/// A directory is a valid drag-and-drop target. A missing file is an open error.
pub fn inspect(path: &Path) -> Result<Option<ImageEntry>, String> {
    let metadata = fs::metadata(path).map_err(|error| format!("{}: {error}", path.display()))?;
    if metadata.is_dir() {
        return Ok(None);
    }
    if !is_supported(path) {
        return Err(format!("Unsupported image: {}", path.display()));
    }
    let (width, height) = image::ImageReader::open(path)
        .ok()
        .and_then(|reader| reader.into_dimensions().ok())
        .unwrap_or_default();
    let modified = metadata
        .modified()
        .ok()
        .map(|time| chrono_like::LocalTime::from(time).to_rfc3339())
        .unwrap_or_default();
    Ok(Some(ImageEntry {
        name: path
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .into_owned(),
        path: path
            .components()
            .collect::<PathBuf>()
            .to_string_lossy()
            .into_owned(),
        size: metadata.len(),
        modified,
        width,
        height,
        web_supported: is_web_supported(path),
    }))
}

/// 轻量本地时间格式化（避免引入 chrono 依赖）
mod chrono_like {
    use std::time::{Duration, SystemTime, UNIX_EPOCH};

    pub struct LocalTime {
        secs: i64,
    }

    impl From<SystemTime> for LocalTime {
        fn from(t: SystemTime) -> Self {
            let secs = match t.duration_since(UNIX_EPOCH) {
                Ok(d) => d.as_secs() as i64,
                Err(e) => -(e.duration().as_secs() as i64),
            };
            Self { secs }
        }
    }

    impl LocalTime {
        /// RFC3339 UTC 时间（不做时区换算，前端负责本地化显示）
        pub fn to_rfc3339(&self) -> String {
            let days = self.secs.div_euclid(86400);
            let rem = self.secs.rem_euclid(86400);
            let (h, m, s) = (rem / 3600, (rem % 3600) / 60, rem % 60);
            let (y, mo, d) = civil_from_days(days);
            format!("{y:04}-{mo:02}-{d:02}T{h:02}:{m:02}:{s:02}Z")
        }
    }

    /// Howard Hinnant 的 days->civil 算法
    fn civil_from_days(z: i64) -> (i64, u32, u32) {
        let z = z + 719_468;
        let era = z.div_euclid(146_097);
        let doe = z.rem_euclid(146_097);
        let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146_096) / 365;
        let y = yoe + era * 400;
        let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
        let mp = (5 * doy + 2) / 153;
        let d = (doy - (153 * mp + 2) / 5 + 1) as u32;
        let m = if mp < 10 { mp + 3 } else { mp - 9 } as u32;
        let y = if m <= 2 { y + 1 } else { y };
        (y, m, d)
    }

    #[allow(dead_code)]
    fn unused(_: Duration) {}
}
