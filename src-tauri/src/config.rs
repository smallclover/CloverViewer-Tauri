//! 配置模块 —— 从 CloverViewer (egui 版) 移植。
//!
//! 序列化格式与原版完全兼容（Language: "Zh"/"En"/"Ja"，
//! ThemePreference: "dark"/"light"/"system"），可直接复用现有 config.json。
//! 存储位置：优先 %APPDATA%/CloverViewer，失败回退 exe 旁（便携模式）。

use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::sync::{Arc, RwLock};
use sys_locale::get_locale;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Language {
    Zh,
    En,
    Ja,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OcrEngine {
    Paddle,
    #[default]
    #[serde(other)]
    System,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OcrLanguage {
    Zh,
    En,
    Ja,
    #[default]
    #[serde(other)]
    Auto,
}

impl OcrLanguage {
    pub fn preferred(self, fallback: Language) -> Language {
        match self {
            Self::Auto => fallback,
            Self::Zh => Language::Zh,
            Self::En => Language::En,
            Self::Ja => Language::Ja,
        }
    }
}

impl Language {
    pub fn detect_system() -> Self {
        get_locale()
            .as_deref()
            .and_then(Self::from_locale_tag)
            .unwrap_or(Self::Zh)
    }

    fn from_locale_tag(locale: &str) -> Option<Self> {
        let normalized = locale.replace('_', "-").to_ascii_lowercase();
        let primary = normalized.split('-').next()?;
        match primary {
            "zh" => Some(Self::Zh),
            "ja" => Some(Self::Ja),
            "en" => Some(Self::En),
            _ => None,
        }
    }
}

impl Default for Language {
    fn default() -> Self {
        Self::detect_system()
    }
}

/// 主题偏好（serde 格式与原版一致：dark / light / system）
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ThemePreference {
    #[default]
    Dark,
    Light,
    System,
}

#[derive(Serialize, Deserialize, PartialEq, Clone)]
pub struct HotkeysConfig {
    pub show_screenshot: String,
    #[serde(alias = "copy_screenshot")]
    pub copy_color: String,
    /// 滚动截图（长截图）的独立热键：按下直接进入滚动截图待框选态。
    ///
    /// 与 ShareX 的做法一致（它给 "Start/Stop scrolling capture" 单独留了热键）：
    /// 「我已经知道我要长截图」时，不必先 Alt+S 再切模式。旧配置里没有这个字段，
    /// 用 `#[serde(default)]` 兜底，保证 config.json 向后兼容。
    #[serde(default = "default_scroll_hotkey")]
    pub scroll_capture: String,
    #[serde(default = "default_delayed_hotkey")]
    pub delayed_capture: String,
}

fn default_scroll_hotkey() -> String {
    "Alt+Shift+S".to_string()
}

fn default_delayed_hotkey() -> String {
    "Alt+Shift+D".to_string()
}

impl Default for HotkeysConfig {
    fn default() -> Self {
        Self {
            show_screenshot: "Alt+S".to_string(),
            copy_color: "Alt+C".to_string(),
            scroll_capture: default_scroll_hotkey(),
            delayed_capture: default_delayed_hotkey(),
        }
    }
}

#[derive(Default, Serialize, Deserialize, PartialEq, Clone)]
#[serde(rename_all = "lowercase")]
pub enum SelectionBorderMode {
    Custom,
    #[default]
    #[serde(other)]
    Classic,
}

#[derive(Default, Serialize, Deserialize, PartialEq, Clone)]
#[serde(rename_all = "lowercase")]
pub enum SelectionBorderStyle {
    Solid,
    #[default]
    #[serde(other)]
    Dashed,
}

#[derive(Debug, Default, Serialize, Deserialize, PartialEq, Eq, Clone, Copy)]
#[serde(rename_all = "lowercase")]
pub enum WindowDecoration {
    Lean,
    Peek,
    #[default]
    #[serde(other)]
    Off,
}

pub fn normalize_decoration_scale(scale: u16) -> u16 {
    scale.clamp(60, 140)
}

fn deserialize_decoration_scale<'de, D: serde::Deserializer<'de>>(
    deserializer: D,
) -> Result<u16, D::Error> {
    u16::deserialize(deserializer).map(normalize_decoration_scale)
}

#[derive(Serialize, Deserialize, PartialEq, Clone)]
pub struct Config {
    #[serde(default)]
    pub language: Language,
    #[serde(default)]
    pub ocr_engine: OcrEngine,
    #[serde(default)]
    pub ocr_language: OcrLanguage,
    #[serde(default)]
    pub theme: ThemePreference,
    /// 主界面和截图界面的缩放百分比；旧配置默认恢复到 100%。
    #[serde(
        default = "default_ui_scale",
        deserialize_with = "deserialize_ui_scale"
    )]
    pub ui_scale: u16,
    #[serde(default = "default_zoom_sensitivity")]
    pub zoom_sensitivity: f32,
    /// 单图视图底部的相邻图片预览条；旧配置缺字段时保持默认开启。
    #[serde(default = "default_image_preview_strip_enabled")]
    pub image_preview_strip_enabled: bool,
    #[serde(default)]
    pub hotkeys: HotkeysConfig,
    #[serde(default = "default_minimize_on_close")]
    pub minimize_on_close: bool,
    #[serde(default = "default_magnifier_enabled")]
    pub magnifier_enabled: bool,
    #[serde(default)]
    pub selection_border_mode: SelectionBorderMode,
    #[serde(default = "default_selection_border_color")]
    pub selection_border_color: String,
    #[serde(default)]
    pub selection_border_style: SelectionBorderStyle,
    /// 自动注入滚动在通用桌面应用中不可可靠地处理固定栏、弹窗和动态内容；默认关闭，
    /// 仅由用户在设置中明确启用后才暴露入口。
    #[serde(default)]
    pub experimental_auto_scroll: bool,
    #[serde(default = "default_capture_delay_seconds")]
    pub capture_delay_seconds: u64,
    #[serde(default)]
    pub screenshot_hides_main_window: bool,
    /// None keeps the Desktop destination used by older versions.
    #[serde(default)]
    pub screenshot_save_directory: Option<String>,
    /// 独立透明窗口显示的四叶草桌面小宠物。默认关闭，避免升级后打扰既有用户。
    #[serde(default)]
    pub desktop_pet_enabled: bool,
    /// 桌宠相对于 360×540 标准窗口的缩放百分比（60–200）。
    #[serde(default = "default_desktop_pet_scale")]
    pub desktop_pet_scale: u16,
    #[serde(default)]
    pub window_decoration: WindowDecoration,
    #[serde(
        default = "default_ui_scale",
        deserialize_with = "deserialize_decoration_scale"
    )]
    pub window_decoration_scale: u16,
    #[serde(default = "default_launch_on_startup")]
    pub launch_on_startup: bool,
    /// 长截图「在查看器中打开」时产生的临时 PNG 保留时长（小时）。
    /// 0 表示关闭启动时的自动清理；旧配置缺字段时默认保留 7 天。
    #[serde(default = "default_cache_cleanup_after_hours")]
    pub cache_cleanup_after_hours: u32,
    /// 局域网临时分享的默认有效期（秒）。
    #[serde(default = "default_lan_share_duration_seconds")]
    pub lan_share_duration_seconds: u32,
    /// 0 = 在有效期内不限次数；1 = 首次下载请求后立即失效。
    #[serde(default)]
    pub lan_share_download_limit: u32,

    #[serde(default)]
    pub window_pos: Option<(f32, f32)>,
    #[serde(default)]
    pub window_size: Option<(f32, f32)>,
}

fn default_capture_delay_seconds() -> u64 {
    5
}

fn default_zoom_sensitivity() -> f32 {
    1.0
}
fn default_ui_scale() -> u16 {
    100
}
pub(crate) fn normalize_ui_scale(scale: u16) -> u16 {
    match scale {
        100 | 110 | 125 | 150 => scale,
        _ => default_ui_scale(),
    }
}
fn deserialize_ui_scale<'de, D: serde::Deserializer<'de>>(
    deserializer: D,
) -> Result<u16, D::Error> {
    u16::deserialize(deserializer).map(normalize_ui_scale)
}
fn default_image_preview_strip_enabled() -> bool {
    true
}
fn default_minimize_on_close() -> bool {
    true
}
fn default_magnifier_enabled() -> bool {
    true
}
fn default_selection_border_color() -> String {
    "#ffffff".to_string()
}
fn default_desktop_pet_scale() -> u16 {
    100
}
fn default_launch_on_startup() -> bool {
    false
}
fn default_cache_cleanup_after_hours() -> u32 {
    24 * 7
}
fn default_lan_share_duration_seconds() -> u32 {
    10 * 60
}

impl Default for Config {
    fn default() -> Self {
        Self {
            language: Language::default(),
            ocr_engine: OcrEngine::System,
            ocr_language: OcrLanguage::Auto,
            theme: ThemePreference::default(),
            ui_scale: default_ui_scale(),
            zoom_sensitivity: default_zoom_sensitivity(),
            image_preview_strip_enabled: default_image_preview_strip_enabled(),
            hotkeys: HotkeysConfig::default(),
            minimize_on_close: default_minimize_on_close(),
            magnifier_enabled: default_magnifier_enabled(),
            selection_border_mode: SelectionBorderMode::default(),
            selection_border_color: default_selection_border_color(),
            selection_border_style: SelectionBorderStyle::default(),
            experimental_auto_scroll: false,
            capture_delay_seconds: default_capture_delay_seconds(),
            screenshot_hides_main_window: false,
            screenshot_save_directory: None,
            desktop_pet_enabled: false,
            desktop_pet_scale: default_desktop_pet_scale(),
            window_decoration: WindowDecoration::Off,
            window_decoration_scale: default_ui_scale(),
            launch_on_startup: default_launch_on_startup(),
            cache_cleanup_after_hours: default_cache_cleanup_after_hours(),
            lan_share_duration_seconds: default_lan_share_duration_seconds(),
            lan_share_download_limit: 0,
            window_pos: None,
            window_size: None,
        }
    }
}

pub(crate) fn get_config_dir() -> PathBuf {
    if let Some(config_dir) = dirs::config_dir() {
        let app_config_dir = config_dir.join("CloverViewer");
        if app_config_dir.exists() || fs::create_dir_all(&app_config_dir).is_ok() {
            return app_config_dir;
        }
    }
    std::env::current_exe()
        .map(|mut p| {
            p.pop();
            p
        })
        .unwrap_or_else(|_| PathBuf::from("."))
}

fn get_config_path() -> PathBuf {
    get_config_dir().join("config.json")
}

fn save_config_internal(path: &std::path::Path, config: &Config) -> Result<(), String> {
    let json = serde_json::to_vec_pretty(config).map_err(|error| error.to_string())?;
    crate::atomic_file::write(path, &json).map_err(|error| error.to_string())
}

pub fn load_config() -> Config {
    let path = get_config_path();
    if path.exists() {
        if let Ok(content) = fs::read_to_string(&path) {
            match serde_json::from_str::<Config>(&content) {
                Ok(config) => return config,
                Err(e) => {
                    tracing::warn!("配置文件格式错误: {e}，已备份");
                    let _ = fs::rename(&path, path.with_extension("json.backup"));
                }
            }
        }
    }
    Config::default()
}

pub fn save_config(config: &Config) -> Result<(), String> {
    let path = get_config_path();
    save_config_internal(&path, config)
}

/// 全局配置存储（Rust 侧持有，前端通过命令读写）
pub struct ConfigStore {
    config: RwLock<Config>,
}

impl Config {
    /// 普通设置只替换前端拥有的字段；专用命令和窗口事件的值在锁内保留。
    pub fn apply_preferences(&mut self, mut next: Config) {
        next.ui_scale = normalize_ui_scale(next.ui_scale);
        next.window_decoration_scale = normalize_decoration_scale(next.window_decoration_scale);
        next.window_pos = self.window_pos;
        next.window_size = self.window_size;
        next.desktop_pet_enabled = self.desktop_pet_enabled;
        next.desktop_pet_scale = self.desktop_pet_scale;
        next.hotkeys.show_screenshot = self.hotkeys.show_screenshot.clone();
        next.hotkeys.scroll_capture = self.hotkeys.scroll_capture.clone();
        next.hotkeys.delayed_capture = self.hotkeys.delayed_capture.clone();
        next.launch_on_startup = self.launch_on_startup;
        *self = next;
    }
}

impl ConfigStore {
    pub fn update_saved(&self, update: impl FnOnce(&mut Config)) -> Result<Config, String> {
        self.update_saved_with(update, save_config)
    }

    fn update_saved_with(
        &self,
        update: impl FnOnce(&mut Config),
        persist: impl FnOnce(&Config) -> Result<(), String>,
    ) -> Result<Config, String> {
        let mut current = self
            .config
            .write()
            .unwrap_or_else(|error| error.into_inner());
        let mut next = current.clone();
        update(&mut next);
        persist(&next)?;
        *current = next.clone();
        Ok(next)
    }
    pub fn new(config: Config) -> Self {
        Self {
            config: RwLock::new(config),
        }
    }

    pub fn snapshot(&self) -> Arc<Config> {
        let config = self
            .config
            .read()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        Arc::new(config.clone())
    }

    pub fn update_geometry(&self, position: (f32, f32), size: (f32, f32)) {
        let mut config = self
            .config
            .write()
            .unwrap_or_else(|error| error.into_inner());
        config.window_pos = Some(position);
        config.window_size = Some(size);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn screenshot_directory_migrates_and_round_trips() {
        let mut config: Config = serde_json::from_str("{}").unwrap();
        assert_eq!(config.screenshot_save_directory, None);
        config.screenshot_save_directory = Some("C:\\截图 文件夹".into());
        let restored: Config =
            serde_json::from_str(&serde_json::to_string(&config).unwrap()).unwrap();
        assert_eq!(
            restored.screenshot_save_directory,
            config.screenshot_save_directory
        );
    }

    #[test]
    fn older_configs_keep_lightweight_ocr_and_allow_independent_languages() {
        let old: Config = serde_json::from_str("{}").unwrap();
        assert_eq!(old.ocr_engine, OcrEngine::System);
        assert_eq!(old.ocr_language, OcrLanguage::Auto);
        for (tag, expected) in [
            ("zh", Language::Zh),
            ("en", Language::En),
            ("ja", Language::Ja),
        ] {
            let config: Config =
                serde_json::from_value(serde_json::json!({"language":"En", "ocr_language":tag}))
                    .unwrap();
            assert_eq!(config.ocr_language.preferred(config.language), expected);
        }
    }

    #[test]
    fn capture_delay_defaults_to_five_and_preserves_the_saved_preference() {
        let old: Config = serde_json::from_str("{}").unwrap();
        assert_eq!(old.capture_delay_seconds, 5);
        assert_eq!(Config::default().capture_delay_seconds, 5);
        let saved: Config = serde_json::from_str(r#"{"capture_delay_seconds":10}"#).unwrap();
        let mut current = Config::default();
        current.apply_preferences(saved);
        let json = serde_json::to_string(&current).unwrap();
        let restored: Config = serde_json::from_str(&json).unwrap();
        assert_eq!(restored.capture_delay_seconds, 10);
    }

    #[test]
    fn existing_hotkeys_keep_their_values_and_get_a_delayed_capture_default() {
        let config: Config = serde_json::from_str(
            r#"{"hotkeys":{"show_screenshot":"Alt+Q","copy_color":"Alt+C","scroll_capture":"Alt+Shift+Q"}}"#,
        )
        .unwrap();
        assert_eq!(config.hotkeys.show_screenshot, "Alt+Q");
        assert_eq!(config.hotkeys.copy_color, "Alt+C");
        assert_eq!(config.hotkeys.scroll_capture, "Alt+Shift+Q");
        assert_eq!(config.hotkeys.delayed_capture, "Alt+Shift+D");
    }

    #[test]
    fn stale_preferences_preserve_latest_backend_owned_values() {
        let store = ConfigStore::new(Config::default());
        let mut stale = (*store.snapshot()).clone();
        stale.ui_scale = 125;
        stale.hotkeys.copy_color = "Alt+V".into();
        store
            .update_saved_with(
                |config| {
                    config.window_pos = Some((10.0, 20.0));
                    config.window_size = Some((800.0, 600.0));
                    config.desktop_pet_enabled = true;
                    config.desktop_pet_scale = 150;
                    config.hotkeys.show_screenshot = "Alt+A".into();
                    config.hotkeys.scroll_capture = "Alt+B".into();
                    config.hotkeys.delayed_capture = "Alt+D".into();
                    config.launch_on_startup = true;
                },
                |_| Ok(()),
            )
            .unwrap();
        let saved = store
            .update_saved_with(|config| config.apply_preferences(stale), |_| Ok(()))
            .unwrap();
        assert_eq!(saved.window_pos, Some((10.0, 20.0)));
        assert_eq!(saved.window_size, Some((800.0, 600.0)));
        assert!(saved.desktop_pet_enabled);
        assert_eq!(saved.desktop_pet_scale, 150);
        assert_eq!(saved.hotkeys.show_screenshot, "Alt+A");
        assert_eq!(saved.hotkeys.scroll_capture, "Alt+B");
        assert_eq!(saved.hotkeys.delayed_capture, "Alt+D");
        assert!(saved.launch_on_startup);
        assert_eq!(saved.ui_scale, 125);
        assert_eq!(saved.hotkeys.copy_color, "Alt+V");
    }

    #[test]
    fn failed_persistence_does_not_commit_config_and_next_attempt_can_retry() {
        let store = ConfigStore::new(Config::default());
        assert!(store
            .update_saved_with(|config| config.ui_scale = 125, |_| Err("denied".into()))
            .is_err());
        assert_eq!(store.snapshot().ui_scale, 100);
        store
            .update_saved_with(|config| config.ui_scale = 125, |_| Ok(()))
            .unwrap();
        assert_eq!(store.snapshot().ui_scale, 125);
    }

    #[test]
    fn old_configs_and_new_installs_use_full_size_interface() {
        let old: Config = serde_json::from_str("{}").unwrap();
        assert_eq!(old.ui_scale, 100);
        assert_eq!(Config::default().ui_scale, 100);
    }

    #[test]
    fn decoration_preferences_are_compatible_and_bounded() {
        let legacy: Config = serde_json::from_str("{}").unwrap();
        assert_eq!(legacy.window_decoration, WindowDecoration::Off);
        assert_eq!(legacy.window_decoration_scale, 100);
        let unknown: Config = serde_json::from_str(r#"{"window_decoration":"future"}"#).unwrap();
        assert_eq!(unknown.window_decoration, WindowDecoration::Off);
        for (input, expected) in [(0, 60), (60, 60), (100, 100), (140, 140), (65535, 140)] {
            for style in [WindowDecoration::Lean, WindowDecoration::Peek] {
                let mut config = Config::default();
                config.apply_preferences(Config {
                    window_decoration: style,
                    window_decoration_scale: input,
                    ..Config::default()
                });
                let restored: Config =
                    serde_json::from_str(&serde_json::to_string(&config).unwrap()).unwrap();
                assert_eq!(restored.window_decoration, style);
                assert_eq!(restored.window_decoration_scale, expected);
            }
        }
    }

    #[test]
    fn ui_scale_survives_config_serialization() {
        for scale in [100, 110, 125, 150] {
            let config = Config {
                ui_scale: scale,
                ..Config::default()
            };
            let json = serde_json::to_string(&config).unwrap();
            let restored: Config = serde_json::from_str(&json).unwrap();
            assert_eq!(restored.ui_scale, scale);
            assert!(restored == config);
        }
    }

    #[test]
    fn selection_border_defaults_and_custom_preferences_survive_serialization() {
        let legacy: Config = serde_json::from_str("{}").unwrap();
        assert!(legacy.selection_border_mode == SelectionBorderMode::Classic);
        assert!(legacy.selection_border_style == SelectionBorderStyle::Dashed);
        assert_eq!(legacy.selection_border_color, "#ffffff");
        let removed_style: Config =
            serde_json::from_str(r#"{"selection_border_style":"dotted"}"#).unwrap();
        assert!(removed_style.selection_border_style == SelectionBorderStyle::Dashed);
        for style in [SelectionBorderStyle::Solid, SelectionBorderStyle::Dashed] {
            let config = Config {
                selection_border_mode: SelectionBorderMode::Custom,
                selection_border_color: "#37c88b".into(),
                selection_border_style: style,
                ..Config::default()
            };
            let json = serde_json::to_string(&config).unwrap();
            let restored: Config = serde_json::from_str(&json).unwrap();
            assert!(restored == config);
        }
    }

    #[test]
    fn invalid_ui_scale_cannot_shrink_or_overflow_the_interface() {
        for scale in [0, 80, 99, 101, 200, u16::MAX] {
            let json = format!("{{\"ui_scale\":{scale}}}");
            let config: Config = serde_json::from_str(&json).unwrap();
            assert_eq!(config.ui_scale, 100);
        }
    }
}
