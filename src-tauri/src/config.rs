//! Runtime configuration loading and validation.
//!
//! This module maps the user `touchgrass.toml` into typed Rust structures that
//! can be returned to the frontend through Tauri IPC.
//!
//! Configuration is grouped by concern:
//!
//! - `state.*` mirrors the app's states (setup, timer, overtime, end of day).
//! - `system.*` mirrors native integration (autostart, end-of-day effects).

use serde::{Deserialize, Serialize};
use std::{
    env, fs,
    path::{Path, PathBuf},
};

const CONFIG_DIR_NAME: &str = "com.fehrenworks.touchgrass";
const CONFIG_FILE_NAME: &str = "touchgrass.toml";
const DEFAULT_CONFIG_SOURCE: &str = include_str!("../../touchgrass.toml");

/******************************************************************************************************************

  █████   █████   ██   ██  ██████  ████   █████     █████   ██████  ██████    ██    ██  ██  ██      ██████   █████
 ██      ██   ██  ███  ██  ██       ██   ██         ██  ██  ██      ██       ████   ██  ██  ██        ██    ██
 ██      ██   ██  ██ █ ██  █████    ██   ██  ███    ██   ██ █████   █████   ██  ██  ██  ██  ██        ██     ████
 ██      ██   ██  ██  ███  ██       ██   ██   ██    ██   ██ ██      ██      ██  ██  ██  ██  ██        ██        ██
 ██      ██   ██  ██   ██  ██       ██   ██  ██     ██  ██  ██      ██      ██████  ██  ██  ██        ██        ██
  █████   █████   ██   ██  ██      ████   █████     █████   ██████  ██      ██  ██   ████   ██████    ██    ████

******************************************************************************************************************/

/// Built-in fallback values for optional runtime configuration.
struct Defaults;

impl Defaults {
    const SETUP_DEFAULT_DURATION_SECONDS: i64 = 28800;
    const SETUP_POSITION: &'static str = "center";
    const SETUP_ALWAYS_ON_TOP: bool = true;
    const TIMER_POSITION: &'static str = "bottom-left";
    const TIMER_ALWAYS_ON_TOP: bool = true;
    const TIMER_SHOW_SECONDS: bool = true;
    const TIMER_BACKGROUND_COLOR: &'static str = "#000000";
    const WORKING_MIN_REMAINING_RATIO: Option<f64> = Some(0.5);
    const WORKING_TEXT_COLOR: &'static str = "#00c853";
    const ENDING_MIN_REMAINING_RATIO: Option<f64> = Some(0.0);
    const ENDING_TEXT_COLOR: &'static str = "#ff9800";
    const OVERTIME_COUNT_UP: bool = true;
    const OVERTIME_TEXT_COLOR: &'static str = "#f44336";
    const OVERTIME_BACKGROUND_COLOR: &'static str = "#000000";
    const OVERTIME_POSITION: &'static str = "bottom-left";
    const OVERTIME_ALWAYS_ON_TOP: bool = true;
    const END_OF_DAY_SHOW_POPUP: bool = true;
    const END_OF_DAY_MESSAGE: &'static str = "Touch grass.";
    const END_OF_DAY_POSITION: &'static str = "center";
    const END_OF_DAY_ALWAYS_ON_TOP: bool = true;
    const AUTOSTART_ENABLED: bool = true;
    const SYSTEM_NOTIFICATION: bool = true;
    const SYSTEM_SOUND: bool = true;
    const SYSTEM_SOUND_VOLUME: f64 = 0.2;
}

/**********************************************************************************************************

  █████   █████   ██   ██  ██████  ████   █████      █████  ██████  █████   ██  ██   █████  ██████   █████
 ██      ██   ██  ███  ██  ██       ██   ██         ██        ██    ██  ██  ██  ██  ██        ██    ██
 ██      ██   ██  ██ █ ██  █████    ██   ██  ███     ████     ██    █████   ██  ██  ██        ██     ████
 ██      ██   ██  ██  ███  ██       ██   ██   ██        ██    ██    ██ ██   ██  ██  ██        ██        ██
 ██      ██   ██  ██   ██  ██       ██   ██  ██         ██    ██    ██  ██  ██  ██  ██        ██        ██
  █████   █████   ██   ██  ██      ████   █████     ████      ██    ██  ██   ████    █████    ██    ████

**********************************************************************************************************/

#[derive(Debug, Default, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
/// Complete runtime configuration returned to the frontend.
pub struct AppConfig {
    /// Per-state configuration (setup, timer, overtime, end of day).
    pub state: StateConfig,
    /// Native system integration (autostart, end-of-day effects).
    pub system: SystemConfig,
}

#[derive(Debug, Default, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
/// Configuration grouped by the app's states.
pub struct StateConfig {
    /// Setup screen defaults.
    pub setup: SetupStateConfig,
    /// Running timer display and color tiers.
    pub timer: TimerStateConfig,
    /// Overtime behavior and color.
    pub overtime: OvertimeStateConfig,
    /// End-of-day popup content.
    pub end_of_day: EndOfDayStateConfig,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
/// Setup-state configuration.
pub struct SetupStateConfig {
    /// Default planned workday duration in seconds presented by the setup screen.
    pub default_duration_seconds: i64,
    /// Where the setup window is placed on screen.
    pub position: String,
    /// Whether the setup window should stay above normal windows.
    pub always_on_top: bool,
}

impl Default for SetupStateConfig {
    fn default() -> Self {
        Self {
            default_duration_seconds: Defaults::SETUP_DEFAULT_DURATION_SECONDS,
            position: Defaults::SETUP_POSITION.to_string(),
            always_on_top: Defaults::SETUP_ALWAYS_ON_TOP,
        }
    }
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
/// Timer presentation and color-tier configuration.
pub struct TimerStateConfig {
    /// Configured desktop timer position.
    pub position: String,
    /// Whether the timer window should stay above normal windows.
    pub always_on_top: bool,
    /// Whether the timer should include seconds in its display.
    pub show_seconds: bool,
    /// Timer background color as `#rrggbb`.
    pub background_color: String,
    /// Countdown color tiers, ordered as authored but selected by ratio.
    pub tiers: Vec<TimerTierConfig>,
}

impl Default for TimerStateConfig {
    fn default() -> Self {
        Self {
            position: Defaults::TIMER_POSITION.to_string(),
            always_on_top: Defaults::TIMER_ALWAYS_ON_TOP,
            show_seconds: Defaults::TIMER_SHOW_SECONDS,
            background_color: Defaults::TIMER_BACKGROUND_COLOR.to_string(),
            tiers: vec![
                TimerTierConfig {
                    min_remaining_ratio: Defaults::WORKING_MIN_REMAINING_RATIO,
                    text_color: Defaults::WORKING_TEXT_COLOR.to_string(),
                },
                TimerTierConfig {
                    min_remaining_ratio: Defaults::ENDING_MIN_REMAINING_RATIO,
                    text_color: Defaults::ENDING_TEXT_COLOR.to_string(),
                },
            ],
        }
    }
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
/// A single countdown color tier.
pub struct TimerTierConfig {
    /// Minimum remaining duration ratio required for this tier.
    pub min_remaining_ratio: Option<f64>,
    /// Text color as `#rrggbb`.
    pub text_color: String,
}

impl Default for TimerTierConfig {
    fn default() -> Self {
        Self {
            min_remaining_ratio: None,
            text_color: Defaults::WORKING_TEXT_COLOR.to_string(),
        }
    }
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
/// Overtime-state behavior and color.
pub struct OvertimeStateConfig {
    /// Whether overtime should count upward after the planned end time.
    pub count_up: bool,
    /// Overtime text color as `#rrggbb`.
    pub text_color: String,
    /// Overtime background color as `#rrggbb`.
    pub background_color: String,
    /// Where the overtime window is placed on screen.
    pub position: String,
    /// Whether the overtime window should stay above normal windows.
    pub always_on_top: bool,
}

impl Default for OvertimeStateConfig {
    fn default() -> Self {
        Self {
            count_up: Defaults::OVERTIME_COUNT_UP,
            text_color: Defaults::OVERTIME_TEXT_COLOR.to_string(),
            background_color: Defaults::OVERTIME_BACKGROUND_COLOR.to_string(),
            position: Defaults::OVERTIME_POSITION.to_string(),
            always_on_top: Defaults::OVERTIME_ALWAYS_ON_TOP,
        }
    }
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
/// End-of-day popup content shown in the app.
pub struct EndOfDayStateConfig {
    /// Whether to show an end-of-day popup.
    pub show_popup: bool,
    /// Message displayed when the workday ends.
    pub message: String,
    /// Where the end-of-day window is placed on screen.
    pub position: String,
    /// Whether the end-of-day window should stay above normal windows.
    pub always_on_top: bool,
}

impl Default for EndOfDayStateConfig {
    fn default() -> Self {
        Self {
            show_popup: Defaults::END_OF_DAY_SHOW_POPUP,
            message: Defaults::END_OF_DAY_MESSAGE.to_string(),
            position: Defaults::END_OF_DAY_POSITION.to_string(),
            always_on_top: Defaults::END_OF_DAY_ALWAYS_ON_TOP,
        }
    }
}

#[derive(Debug, Default, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
/// Native system integration configuration.
pub struct SystemConfig {
    /// OS autostart behavior.
    pub autostart: AutostartConfig,
    /// Native effects fired at end of day.
    pub end_of_day: SystemEndOfDayConfig,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
/// OS autostart configuration.
pub struct AutostartConfig {
    /// Whether touchgrass should launch when the operating system starts.
    pub enabled: bool,
}

impl Default for AutostartConfig {
    fn default() -> Self {
        Self {
            enabled: Defaults::AUTOSTART_ENABLED,
        }
    }
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
/// Native end-of-day effects.
pub struct SystemEndOfDayConfig {
    /// Whether to show a native notification.
    pub notification: bool,
    /// Whether to play a sound.
    pub sound: bool,
    /// Chime volume between 0.0 (silent) and 1.0 (full).
    pub sound_volume: f64,
    /// Path to a custom sound file. When set, the file is played instead of
    /// the built-in chime. Omit or leave empty to use the built-in chime.
    pub sound_file: Option<String>,
}

impl Default for SystemEndOfDayConfig {
    fn default() -> Self {
        Self {
            notification: Defaults::SYSTEM_NOTIFICATION,
            sound: Defaults::SYSTEM_SOUND,
            sound_volume: Defaults::SYSTEM_SOUND_VOLUME,
            sound_file: None,
        }
    }
}

/***************************************************************************************************

  █████   █████   ██   ██  ██████  ████   █████     ██       █████     ██    █████   ██████  █████
 ██      ██   ██  ███  ██  ██       ██   ██         ██      ██   ██   ████   ██  ██  ██      ██  ██
 ██      ██   ██  ██ █ ██  █████    ██   ██  ███    ██      ██   ██  ██  ██  ██   ██ █████   █████
 ██      ██   ██  ██  ███  ██       ██   ██   ██    ██      ██   ██  ██  ██  ██   ██ ██      ██ ██
 ██      ██   ██  ██   ██  ██       ██   ██  ██     ██      ██   ██  ██████  ██  ██  ██      ██  ██
  █████   █████   ██   ██  ██      ████   █████     ██████   █████   ██  ██  █████   ██████  ██  ██

***************************************************************************************************/

/// Loads and validates the user `touchgrass.toml`.
pub struct ConfigLoader;

impl ConfigLoader {
    /// Loads the runtime configuration from the user config directory.
    pub fn load() -> Result<AppConfig, String> {
        let path = Self::config_path()?;
        Self::ensure_config_file(&path)?;
        let source = Self::read_source(&path)?;
        let config = Self::parse(&path, &source)?;

        Self::validate_config(config)
    }

    fn config_path() -> Result<PathBuf, String> {
        let config_root = match env::var_os("XDG_CONFIG_HOME") {
            Some(path) if !path.is_empty() => PathBuf::from(path),
            _ => {
                let home = env::var_os("HOME")
                    .ok_or_else(|| "Failed to find home directory for config file.".to_string())?;

                PathBuf::from(home).join(".config")
            }
        };

        Ok(config_root.join(CONFIG_DIR_NAME).join(CONFIG_FILE_NAME))
    }

    fn ensure_config_file(path: &Path) -> Result<(), String> {
        if path.exists() {
            return Ok(());
        }

        let directory = path
            .parent()
            .ok_or_else(|| format!("Failed to find config directory for {}.", path.display()))?;

        fs::create_dir_all(directory)
            .map_err(|error| format!("Failed to create {}: {error}", directory.display()))?;
        fs::write(path, DEFAULT_CONFIG_SOURCE)
            .map_err(|error| format!("Failed to create {}: {error}", path.display()))
    }

    fn read_source(path: &Path) -> Result<String, String> {
        fs::read_to_string(path)
            .map_err(|error| format!("Failed to read {}: {error}", path.display()))
    }

    fn parse(path: &Path, source: &str) -> Result<AppConfig, String> {
        toml::from_str::<AppConfig>(source)
            .map_err(|error| format!("Failed to parse {}: {error}", path.display()))
    }

    /******************************************************************************

     ██   ██    ██    ██      ████  █████     ██    ██████  ████   █████   ██   ██
     ██   ██   ████   ██       ██   ██  ██   ████     ██     ██   ██   ██  ███  ██
     ██   ██  ██  ██  ██       ██   ██   ██ ██  ██    ██     ██   ██   ██  ██ █ ██
      ██ ██   ██  ██  ██       ██   ██   ██ ██  ██    ██     ██   ██   ██  ██  ███
      ██ ██   ██████  ██       ██   ██  ██  ██████    ██     ██   ██   ██  ██   ██
       ███    ██  ██  ██████  ████  █████   ██  ██    ██    ████   █████   ██   ██

    ******************************************************************************/

    fn validate_config(config: AppConfig) -> Result<AppConfig, String> {
        Self::validate_setup(&config.state.setup)?;
        Self::validate_timer(&config.state.timer)?;
        Self::validate_overtime(&config.state.overtime)?;
        Self::validate_system_end_of_day(&config.system.end_of_day)?;

        Ok(config)
    }

    fn validate_setup(config: &SetupStateConfig) -> Result<(), String> {
        if config.default_duration_seconds <= 0 {
            return Err(
                "state.setup.default_duration_seconds must be greater than zero.".to_string(),
            );
        }

        Ok(())
    }

    fn validate_timer(config: &TimerStateConfig) -> Result<(), String> {
        Self::validate_hex_color("state.timer.background_color", &config.background_color)?;

        if config.tiers.is_empty() {
            return Err("state.timer.tiers must define at least one tier.".to_string());
        }

        for (index, tier) in config.tiers.iter().enumerate() {
            Self::validate_tier(&format!("state.timer.tiers[{index}]"), tier)?;
        }

        Ok(())
    }

    fn validate_tier(path: &str, config: &TimerTierConfig) -> Result<(), String> {
        Self::validate_ratio(path, config.min_remaining_ratio)?;
        Self::validate_hex_color(&format!("{path}.text_color"), &config.text_color)
    }

    fn validate_system_end_of_day(config: &SystemEndOfDayConfig) -> Result<(), String> {
        if !(0.0..=1.0).contains(&config.sound_volume) {
            return Err("system.end_of_day.sound_volume must be between 0.0 and 1.0.".to_string());
        }

        Ok(())
    }

    fn validate_overtime(config: &OvertimeStateConfig) -> Result<(), String> {
        Self::validate_hex_color("state.overtime.text_color", &config.text_color)?;
        Self::validate_hex_color("state.overtime.background_color", &config.background_color)
    }

    fn validate_ratio(path: &str, ratio: Option<f64>) -> Result<(), String> {
        if let Some(ratio) = ratio {
            if !(0.0..=1.0).contains(&ratio) {
                return Err(format!(
                    "{path}.min_remaining_ratio must be between 0.0 and 1.0."
                ));
            }
        }

        Ok(())
    }

    fn validate_hex_color(path: &str, value: &str) -> Result<(), String> {
        let bytes = value.as_bytes();
        // Accept #rrggbb or #rrggbbaa (optional alpha for translucent pills).
        let valid = (bytes.len() == 7 || bytes.len() == 9)
            && bytes[0] == b'#'
            && bytes[1..].iter().all(|byte| byte.is_ascii_hexdigit());

        if valid {
            Ok(())
        } else {
            Err(format!(
                "{path} must be a valid #rrggbb or #rrggbbaa color."
            ))
        }
    }
}
