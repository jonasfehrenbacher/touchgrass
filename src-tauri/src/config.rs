//! Runtime configuration loading and validation.
//!
//! This module maps the user `touchgrass.toml` into typed Rust structures that
//! can be returned to the frontend through Tauri IPC.
//!
//! Configuration is grouped by concern:
//!
//! - `language` selects UI text.
//! - `state.*` mirrors the app's states (setup, timer, waiting for start, overtime, end of day).
//! - `system.*` mirrors native integration (autostart, end-of-day effects).

use serde::{Deserialize, Serialize};
use std::{
    collections::{BTreeMap, HashMap},
    env, fs,
    io::Write,
    path::{Path, PathBuf},
};
use toml_edit::{Array, ArrayOfTables, Document, InlineTable, Item, Table, TableLike, Value};

const CONFIG_DIR_NAME: &str = "com.fehrenworks.touchgrass";
const CONFIG_FILE_NAME: &str = "touchgrass.toml";
const DEFAULT_CONFIG_SOURCE: &str = include_str!("../../touchgrass.toml");
#[cfg(debug_assertions)]
const DEV_SYNC_CONFIG_ENV_VAR: &str = "TOUCHGRASS_DEV_SYNC_CONFIG";
#[cfg(debug_assertions)]
const ENV_FILE_NAME: &str = ".env";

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
    const LANGUAGE: &'static str = "en";
    const DEFAULT_THEME: &'static str = "dark";
    const THEME_DARK_BACKGROUND_COLOR: &'static str = "rgba(39, 39, 42, 0.95)";
    const THEME_DARK_TEXT_COLOR: &'static str = "rgba(244, 244, 245, 1)";
    const THEME_DARK_MUTED_TEXT_COLOR: &'static str = "rgba(178, 178, 187, 1)";
    const THEME_DARK_PRIMARY_COLOR: &'static str = "rgba(134, 239, 172, 1)";
    const THEME_DARK_PRIMARY_TEXT_COLOR: &'static str = "rgba(20, 83, 45, 1)";
    const THEME_DARK_BORDER_COLOR: &'static str = "rgba(136, 136, 151, 1)";
    const THEME_DARK_INPUT_BACKGROUND_COLOR: &'static str = "rgba(24, 24, 27, 0.96)";
    const THEME_DARK_DANGER_COLOR: &'static str = "rgba(252, 165, 165, 1)";
    const THEME_LIGHT_BACKGROUND_COLOR: &'static str = "rgba(248, 250, 252, 0.96)";
    const THEME_LIGHT_TEXT_COLOR: &'static str = "rgba(24, 24, 27, 1)";
    const THEME_LIGHT_MUTED_TEXT_COLOR: &'static str = "rgba(71, 85, 105, 1)";
    const THEME_LIGHT_PRIMARY_COLOR: &'static str = "rgba(22, 101, 52, 1)";
    const THEME_LIGHT_PRIMARY_TEXT_COLOR: &'static str = "rgba(255, 255, 255, 1)";
    const THEME_LIGHT_BORDER_COLOR: &'static str = "rgba(112, 125, 144, 1)";
    const THEME_LIGHT_INPUT_BACKGROUND_COLOR: &'static str = "rgba(255, 255, 255, 0.97)";
    const THEME_LIGHT_DANGER_COLOR: &'static str = "rgba(185, 28, 28, 1)";
    const SETUP_POSITION: &'static str = "center";
    const SETUP_ALWAYS_ON_TOP: bool = true;
    const SETUP_MILKY_GLASS: bool = true;
    const TIMER_POSITION: &'static str = "bottom-left";
    const TIMER_ALWAYS_ON_TOP: bool = true;
    const TIMER_SHOW_SECONDS: bool = true;
    const TIMER_SHOW_PHASE_LABEL: bool = true;
    const TIMER_MILKY_GLASS: bool = true;
    const TIMER_BACKGROUND_COLOR: &'static str = "rgba(18, 18, 18, 0.94)";
    const TIMER_GRASS_BORDER_ENABLED: bool = true;
    const TIMER_GRASS_BORDER_GROWTH_STATE: &'static str = "timer";
    const TIMER_GRASS_BORDER_ICON_SIZE: i64 = 32;
    const TIMER_GRASS_BORDER_MAX_ICONS: i64 = 96;
    const TIMER_GRASS_BORDER_OVERTIME_GROWTH_DURATION_SECONDS: i64 = 3600;
    const TIMER_GRASS_BORDER_MONITORS: &'static str = "main";
    const TIMER_GRASS_BORDER_GENERATION_PATTERN: &'static str = "ordered";
    const TIMER_GRASS_BORDER_FADE_IN: bool = true;
    const TIMER_GRASS_BORDER_FADE_IN_DURATION_MS: i64 = 600;
    const WORKING_MIN_REMAINING_RATIO: Option<f64> = Some(0.5);
    const WORKING_TEXT_COLOR: &'static str = "rgba(0, 200, 83, 1)";
    const ENDING_MIN_REMAINING_RATIO: Option<f64> = Some(0.0);
    const ENDING_TEXT_COLOR: &'static str = "rgba(255, 152, 0, 1)";
    const WAITING_FOR_START_POSITION: &'static str = "bottom-left";
    const WAITING_FOR_START_ALWAYS_ON_TOP: bool = true;
    const WAITING_FOR_START_SHOW_SECONDS: bool = true;
    const WAITING_FOR_START_MILKY_GLASS: bool = true;
    const WAITING_FOR_START_TEXT_COLOR: &'static str = "rgba(244, 244, 245, 1)";
    const WAITING_FOR_START_MUTED_TEXT_COLOR: &'static str = "rgba(161, 161, 170, 1)";
    const WAITING_FOR_START_BACKGROUND_COLOR: &'static str = "rgba(18, 18, 18, 0.94)";
    const OVERTIME_COUNT_UP: bool = true;
    const OVERTIME_TEXT_COLOR: &'static str = "rgba(251, 113, 133, 1)";
    const OVERTIME_BACKGROUND_COLOR: &'static str = "rgba(18, 18, 18, 0.94)";
    const OVERTIME_POSITION: &'static str = "bottom-left";
    const OVERTIME_ALWAYS_ON_TOP: bool = true;
    const OVERTIME_MILKY_GLASS: bool = true;
    const END_OF_DAY_SHOW_POPUP: bool = true;
    const END_OF_DAY_MESSAGE: &'static str = "Touch grass.";
    const END_OF_DAY_POSITION: &'static str = "center";
    const END_OF_DAY_ALWAYS_ON_TOP: bool = true;
    const END_OF_DAY_MILKY_GLASS: bool = true;
    const AUTOSTART_ENABLED: bool = true;
    const SYSTEM_NOTIFICATION: bool = true;
    const SYSTEM_SOUND: bool = true;
    const SYSTEM_SOUND_VOLUME: f64 = 0.2;
    const DISPLAY_MIRROR_TIMER_ON_ALL_MONITORS: bool = false;
    const DISPLAY_SHOW_TRAY_ICON: bool = false;
}

/**********************************************************************************************************

  █████   █████   ██   ██  ██████  ████   █████      █████  ██████  █████   ██  ██   █████  ██████   █████
 ██      ██   ██  ███  ██  ██       ██   ██         ██        ██    ██  ██  ██  ██  ██        ██    ██
 ██      ██   ██  ██ █ ██  █████    ██   ██  ███     ████     ██    █████   ██  ██  ██        ██     ████
 ██      ██   ██  ██  ███  ██       ██   ██   ██        ██    ██    ██ ██   ██  ██  ██        ██        ██
 ██      ██   ██  ██   ██  ██       ██   ██  ██         ██    ██    ██  ██  ██  ██  ██        ██        ██
  █████   █████   ██   ██  ██      ████   █████     ████      ██    ██  ██   ████    █████    ██    ████

**********************************************************************************************************/

#[derive(Debug, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
/// Complete runtime configuration returned to the frontend.
pub struct AppConfig {
    /// UI language used by app views.
    pub language: String,
    /// Global theme name used by states that do not select their own theme.
    pub theme: String,
    /// Named visual palettes available to the views.
    pub themes: HashMap<String, ThemeConfig>,
    /// Per-state configuration (setup, timer, overtime, end of day).
    pub state: StateConfig,
    /// Native system integration (autostart, end-of-day effects).
    pub system: SystemConfig,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            language: Defaults::LANGUAGE.to_string(),
            theme: Defaults::DEFAULT_THEME.to_string(),
            themes: Self::default_themes(),
            state: StateConfig::default(),
            system: SystemConfig::default(),
        }
    }
}

impl AppConfig {
    fn default_themes() -> HashMap<String, ThemeConfig> {
        HashMap::from([
            (
                "dark".to_string(),
                ThemeConfig {
                    background_color: Defaults::THEME_DARK_BACKGROUND_COLOR.to_string(),
                    text_color: Defaults::THEME_DARK_TEXT_COLOR.to_string(),
                    muted_text_color: Defaults::THEME_DARK_MUTED_TEXT_COLOR.to_string(),
                    primary_color: Defaults::THEME_DARK_PRIMARY_COLOR.to_string(),
                    primary_text_color: Defaults::THEME_DARK_PRIMARY_TEXT_COLOR.to_string(),
                    border_color: Defaults::THEME_DARK_BORDER_COLOR.to_string(),
                    input_background_color: Defaults::THEME_DARK_INPUT_BACKGROUND_COLOR.to_string(),
                    danger_color: Defaults::THEME_DARK_DANGER_COLOR.to_string(),
                },
            ),
            (
                "light".to_string(),
                ThemeConfig {
                    background_color: Defaults::THEME_LIGHT_BACKGROUND_COLOR.to_string(),
                    text_color: Defaults::THEME_LIGHT_TEXT_COLOR.to_string(),
                    muted_text_color: Defaults::THEME_LIGHT_MUTED_TEXT_COLOR.to_string(),
                    primary_color: Defaults::THEME_LIGHT_PRIMARY_COLOR.to_string(),
                    primary_text_color: Defaults::THEME_LIGHT_PRIMARY_TEXT_COLOR.to_string(),
                    border_color: Defaults::THEME_LIGHT_BORDER_COLOR.to_string(),
                    input_background_color: Defaults::THEME_LIGHT_INPUT_BACKGROUND_COLOR
                        .to_string(),
                    danger_color: Defaults::THEME_LIGHT_DANGER_COLOR.to_string(),
                },
            ),
        ])
    }
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
/// Reusable visual palette applied by views.
pub struct ThemeConfig {
    /// Main panel background color.
    pub background_color: String,
    /// Primary text color.
    pub text_color: String,
    /// Secondary text color.
    pub muted_text_color: String,
    /// Primary action and accent color.
    pub primary_color: String,
    /// Text color used on top of the primary color.
    pub primary_text_color: String,
    /// Default border color.
    pub border_color: String,
    /// Input and segmented-control background color.
    pub input_background_color: String,
    /// Error or alert accent color.
    pub danger_color: String,
}

impl Default for ThemeConfig {
    fn default() -> Self {
        Self {
            background_color: Defaults::THEME_DARK_BACKGROUND_COLOR.to_string(),
            text_color: Defaults::THEME_DARK_TEXT_COLOR.to_string(),
            muted_text_color: Defaults::THEME_DARK_MUTED_TEXT_COLOR.to_string(),
            primary_color: Defaults::THEME_DARK_PRIMARY_COLOR.to_string(),
            primary_text_color: Defaults::THEME_DARK_PRIMARY_TEXT_COLOR.to_string(),
            border_color: Defaults::THEME_DARK_BORDER_COLOR.to_string(),
            input_background_color: Defaults::THEME_DARK_INPUT_BACKGROUND_COLOR.to_string(),
            danger_color: Defaults::THEME_DARK_DANGER_COLOR.to_string(),
        }
    }
}

#[derive(Debug, Default, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
/// Optional per-state palette selection and overrides.
pub struct StateThemeConfig {
    /// Theme name used by this state. Omit to use the global theme.
    pub theme: Option<String>,
    /// Overrides the selected theme's main panel background color.
    pub background_color: Option<String>,
    /// Overrides the selected theme's primary text color.
    pub text_color: Option<String>,
    /// Overrides the selected theme's secondary text color.
    pub muted_text_color: Option<String>,
    /// Overrides the selected theme's primary action and accent color.
    pub primary_color: Option<String>,
    /// Overrides the selected theme's primary-on-primary text color.
    pub primary_text_color: Option<String>,
    /// Overrides the selected theme's default border color.
    pub border_color: Option<String>,
    /// Overrides the selected theme's input background color.
    pub input_background_color: Option<String>,
    /// Overrides the selected theme's error or alert accent color.
    pub danger_color: Option<String>,
}

#[derive(Debug, Default, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
/// Optional per-state palette selection and overrides for timer-style views
/// that already own explicit background and text colors.
pub struct TimerThemeConfig {
    /// Theme name used by this state. Omit to use the global theme.
    pub theme: Option<String>,
    /// Overrides the selected theme's secondary text color.
    pub muted_text_color: Option<String>,
    /// Overrides the selected theme's primary action and accent color.
    pub primary_color: Option<String>,
    /// Overrides the selected theme's primary-on-primary text color.
    pub primary_text_color: Option<String>,
    /// Overrides the selected theme's default border color.
    pub border_color: Option<String>,
    /// Overrides the selected theme's input background color.
    pub input_background_color: Option<String>,
    /// Overrides the selected theme's error or alert accent color.
    pub danger_color: Option<String>,
}

#[derive(Debug, Default, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
/// Optional per-state palette selection and overrides for waiting-for-start.
/// The state owns explicit text, muted text, and background colors.
pub struct WaitingForStartThemeConfig {
    /// Theme name used by this state. Omit to use the global theme.
    pub theme: Option<String>,
    /// Overrides the selected theme's primary action and accent color.
    pub primary_color: Option<String>,
    /// Overrides the selected theme's primary-on-primary text color.
    pub primary_text_color: Option<String>,
    /// Overrides the selected theme's default border color.
    pub border_color: Option<String>,
    /// Overrides the selected theme's input background color.
    pub input_background_color: Option<String>,
    /// Overrides the selected theme's error or alert accent color.
    pub danger_color: Option<String>,
}

#[derive(Debug, Default, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
/// Configuration grouped by the app's states.
pub struct StateConfig {
    /// Setup screen defaults.
    pub setup: SetupStateConfig,
    /// Running timer display and color tiers.
    pub timer: TimerStateConfig,
    /// Waiting-for-start display before a future start time.
    pub waiting_for_start: WaitingForStartStateConfig,
    /// Overtime behavior and color.
    pub overtime: OvertimeStateConfig,
    /// End-of-day popup content.
    pub end_of_day: EndOfDayStateConfig,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
/// Setup-state configuration.
pub struct SetupStateConfig {
    #[serde(flatten)]
    /// Optional setup palette selection and overrides.
    pub style: StateThemeConfig,
    /// Default local clock time as HH:MM. Omit to use the current time.
    pub default_start_time: Option<String>,
    /// Default planned workday duration in seconds presented by the setup screen.
    pub default_duration_seconds: i64,
    /// Optional defaults for individual days of the week.
    pub weekdays: BTreeMap<String, WeekdayScheduleConfig>,
    /// Where the setup window is placed on screen.
    pub position: String,
    /// Whether the setup window should stay above normal windows.
    pub always_on_top: bool,
    /// Whether the setup window should request native OS blur/acrylic/vibrancy.
    pub milky_glass: bool,
}

impl Default for SetupStateConfig {
    fn default() -> Self {
        Self {
            style: StateThemeConfig::default(),
            default_start_time: None,
            default_duration_seconds: Defaults::SETUP_DEFAULT_DURATION_SECONDS,
            weekdays: BTreeMap::new(),
            position: Defaults::SETUP_POSITION.to_string(),
            always_on_top: Defaults::SETUP_ALWAYS_ON_TOP,
            milky_glass: Defaults::SETUP_MILKY_GLASS,
        }
    }
}

#[derive(Debug, Default, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
pub struct WeekdayScheduleConfig {
    /// Omit to use the shared start time.
    pub start_time: Option<String>,
    /// Omit to use the shared duration.
    pub duration_seconds: Option<i64>,
    /// Set to false for a day off. Omit to use the normal schedule.
    pub working: Option<bool>,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
/// Timer presentation and color-tier configuration.
pub struct TimerStateConfig {
    #[serde(flatten)]
    /// Optional timer palette selection and overrides.
    pub style: TimerThemeConfig,
    /// Configured desktop timer position.
    pub position: String,
    /// Whether the timer window should stay above normal windows.
    pub always_on_top: bool,
    /// Whether the timer should include seconds in its display.
    pub show_seconds: bool,
    /// Whether the timer pill shows the current phase alongside the time.
    pub show_phase_label: bool,
    /// Whether the timer window should request native OS blur/acrylic/vibrancy.
    pub milky_glass: bool,
    /// Timer background color as a CSS `rgba(...)`, `#RRGGBB`, or `#RRGGBBAA` color.
    pub background_color: String,
    /// Border grass visual indicator driven by workday progress.
    pub grass_border: GrassBorderConfig,
    /// Countdown color tiers, ordered as authored but selected by ratio.
    pub tiers: Vec<TimerTierConfig>,
}

impl Default for TimerStateConfig {
    fn default() -> Self {
        Self {
            style: TimerThemeConfig::default(),
            position: Defaults::TIMER_POSITION.to_string(),
            always_on_top: Defaults::TIMER_ALWAYS_ON_TOP,
            show_seconds: Defaults::TIMER_SHOW_SECONDS,
            show_phase_label: Defaults::TIMER_SHOW_PHASE_LABEL,
            milky_glass: Defaults::TIMER_MILKY_GLASS,
            background_color: Defaults::TIMER_BACKGROUND_COLOR.to_string(),
            grass_border: GrassBorderConfig::default(),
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
/// Desktop border grass indicator configuration.
pub struct GrassBorderConfig {
    /// Whether grass border overlay windows should be shown.
    pub enabled: bool,
    /// Which workday state should drive grass growth.
    pub growth_state: String,
    /// Screen borders that should receive grass icons.
    pub borders: Vec<String>,
    /// Whether grass should appear on the main monitor or all connected monitors.
    pub monitors: String,
    /// Icon size in logical pixels.
    pub icon_size: i64,
    /// Maximum number of grass icons shown at full progress.
    pub max_icons: i64,
    /// Overtime duration that completes grass growth in overtime mode.
    pub overtime_growth_duration_seconds: i64,
    /// Slot generation pattern used when revealing grass icons.
    pub generation_pattern: String,
    /// Whether newly revealed grass icons should fade in.
    pub fade_in: bool,
    /// Fade-in duration in milliseconds.
    pub fade_in_duration_ms: i64,
}

impl Default for GrassBorderConfig {
    fn default() -> Self {
        Self {
            enabled: Defaults::TIMER_GRASS_BORDER_ENABLED,
            growth_state: Defaults::TIMER_GRASS_BORDER_GROWTH_STATE.to_string(),
            borders: vec![
                "left".to_string(),
                "top".to_string(),
                "right".to_string(),
                "bottom".to_string(),
            ],
            monitors: Defaults::TIMER_GRASS_BORDER_MONITORS.to_string(),
            icon_size: Defaults::TIMER_GRASS_BORDER_ICON_SIZE,
            max_icons: Defaults::TIMER_GRASS_BORDER_MAX_ICONS,
            overtime_growth_duration_seconds:
                Defaults::TIMER_GRASS_BORDER_OVERTIME_GROWTH_DURATION_SECONDS,
            generation_pattern: Defaults::TIMER_GRASS_BORDER_GENERATION_PATTERN.to_string(),
            fade_in: Defaults::TIMER_GRASS_BORDER_FADE_IN,
            fade_in_duration_ms: Defaults::TIMER_GRASS_BORDER_FADE_IN_DURATION_MS,
        }
    }
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
/// A single countdown color tier.
pub struct TimerTierConfig {
    /// Minimum remaining duration ratio required for this tier.
    pub min_remaining_ratio: Option<f64>,
    /// Text color as a CSS `rgba(...)`, `#RRGGBB`, or `#RRGGBBAA` color.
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
/// Waiting-for-start presentation before the selected workday start time.
pub struct WaitingForStartStateConfig {
    #[serde(flatten)]
    /// Optional waiting-for-start palette selection and overrides.
    pub style: WaitingForStartThemeConfig,
    /// Where the waiting-for-start window is placed on screen.
    pub position: String,
    /// Whether the waiting-for-start window should stay above normal windows.
    pub always_on_top: bool,
    /// Whether the countdown until start should include seconds.
    pub show_seconds: bool,
    /// Whether the waiting-for-start window should request native OS blur/acrylic/vibrancy.
    pub milky_glass: bool,
    /// Primary text color as a CSS `rgba(...)`, `#RRGGBB`, or `#RRGGBBAA` color.
    pub text_color: String,
    /// Secondary text color as a CSS `rgba(...)`, `#RRGGBB`, or `#RRGGBBAA` color.
    pub muted_text_color: String,
    /// Background color as a CSS `rgba(...)`, `#RRGGBB`, or `#RRGGBBAA` color.
    pub background_color: String,
}

impl Default for WaitingForStartStateConfig {
    fn default() -> Self {
        Self {
            style: WaitingForStartThemeConfig::default(),
            position: Defaults::WAITING_FOR_START_POSITION.to_string(),
            always_on_top: Defaults::WAITING_FOR_START_ALWAYS_ON_TOP,
            show_seconds: Defaults::WAITING_FOR_START_SHOW_SECONDS,
            milky_glass: Defaults::WAITING_FOR_START_MILKY_GLASS,
            text_color: Defaults::WAITING_FOR_START_TEXT_COLOR.to_string(),
            muted_text_color: Defaults::WAITING_FOR_START_MUTED_TEXT_COLOR.to_string(),
            background_color: Defaults::WAITING_FOR_START_BACKGROUND_COLOR.to_string(),
        }
    }
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
/// Overtime-state behavior and color.
pub struct OvertimeStateConfig {
    #[serde(flatten)]
    /// Optional overtime palette selection and overrides.
    pub style: TimerThemeConfig,
    /// Whether overtime should count upward after the planned end time.
    pub count_up: bool,
    /// Overtime text color as a CSS `rgba(...)`, `#RRGGBB`, or `#RRGGBBAA` color.
    pub text_color: String,
    /// Overtime background color as a CSS `rgba(...)`, `#RRGGBB`, or `#RRGGBBAA` color.
    pub background_color: String,
    /// Where the overtime window is placed on screen.
    pub position: String,
    /// Whether the overtime window should stay above normal windows.
    pub always_on_top: bool,
    /// Whether the overtime window should request native OS blur/acrylic/vibrancy.
    pub milky_glass: bool,
}

impl Default for OvertimeStateConfig {
    fn default() -> Self {
        Self {
            style: TimerThemeConfig::default(),
            count_up: Defaults::OVERTIME_COUNT_UP,
            text_color: Defaults::OVERTIME_TEXT_COLOR.to_string(),
            background_color: Defaults::OVERTIME_BACKGROUND_COLOR.to_string(),
            position: Defaults::OVERTIME_POSITION.to_string(),
            always_on_top: Defaults::OVERTIME_ALWAYS_ON_TOP,
            milky_glass: Defaults::OVERTIME_MILKY_GLASS,
        }
    }
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
/// End-of-day popup content shown in the app.
pub struct EndOfDayStateConfig {
    #[serde(flatten)]
    /// Optional end-of-day palette selection and overrides.
    pub style: StateThemeConfig,
    /// Whether to show an end-of-day popup.
    pub show_popup: bool,
    /// Message displayed when the workday ends.
    pub message: String,
    /// Where the end-of-day window is placed on screen.
    pub position: String,
    /// Whether the end-of-day window should stay above normal windows.
    pub always_on_top: bool,
    /// Whether the end-of-day window should request native OS blur/acrylic/vibrancy.
    pub milky_glass: bool,
}

impl Default for EndOfDayStateConfig {
    fn default() -> Self {
        Self {
            style: StateThemeConfig::default(),
            show_popup: Defaults::END_OF_DAY_SHOW_POPUP,
            message: Defaults::END_OF_DAY_MESSAGE.to_string(),
            position: Defaults::END_OF_DAY_POSITION.to_string(),
            always_on_top: Defaults::END_OF_DAY_ALWAYS_ON_TOP,
            milky_glass: Defaults::END_OF_DAY_MILKY_GLASS,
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
    /// Desktop display behavior.
    pub display: SystemDisplayConfig,
    /// Application update preferences.
    pub updates: UpdatesConfig,
}

#[derive(Debug, Default, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
pub struct UpdatesConfig {
    pub check_automatically: bool,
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

#[derive(Debug, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
/// Desktop display behavior.
pub struct SystemDisplayConfig {
    /// Whether timer overlays should be mirrored to every connected monitor.
    pub mirror_timer_on_all_monitors: bool,
    /// Whether to offer timer controls in the desktop system tray.
    pub show_tray_icon: bool,
}

impl Default for SystemDisplayConfig {
    fn default() -> Self {
        Self {
            mirror_timer_on_all_monitors: Defaults::DISPLAY_MIRROR_TIMER_ON_ALL_MONITORS,
            show_tray_icon: Defaults::DISPLAY_SHOW_TRAY_ICON,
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

/// The source lets the settings window detect edits made after it loaded.
#[derive(Serialize)]
pub struct SettingsConfig {
    pub config: AppConfig,
    pub source: String,
}

#[derive(Deserialize)]
#[serde(untagged)]
pub enum SettingValue {
    Toggle(bool),
    Integer(i64),
    Decimal(f64),
    Text(String),
    TimerTiers(Vec<TimerTierSetting>),
    Unset(()),
}

#[derive(Deserialize)]
pub struct TimerTierSetting {
    original_index: Option<usize>,
    #[serde(flatten)]
    tier: TimerTierConfig,
}

impl ConfigLoader {
    /// Loads the runtime configuration from the user config directory.
    pub fn load() -> Result<AppConfig, String> {
        #[cfg(debug_assertions)]
        if Self::dev_sync_config_enabled()? {
            Self::copy_local_config_file(&Self::config_path()?)?;
        }
        Ok(Self::load_settings()?.config)
    }

    pub fn load_settings() -> Result<SettingsConfig, String> {
        let path = Self::user_config_file_path()?;
        let source = Self::read_source(&path)?;
        let config = Self::validate_config(Self::parse(&path, &source)?)?;
        Ok(SettingsConfig { config, source })
    }

    /// Validates the edited document before atomically replacing the config file.
    pub fn save_settings(
        original_source: &str,
        changes: BTreeMap<String, SettingValue>,
    ) -> Result<SettingsConfig, String> {
        let path = Self::user_config_file_path()?;
        let path = fs::canonicalize(&path)
            .map_err(|error| format!("Failed to resolve {}: {error}", path.display()))?;
        let source = Self::read_source(&path)?;
        if source != original_source {
            return Err(
                "touchgrass.toml changed on disk. Reload settings before saving again.".into(),
            );
        }

        let mut document = source
            .parse::<Document>()
            .map_err(|error| error.to_string())?;
        for (key, value) in changes {
            let mut segments = key.split('.').peekable();
            let mut table: &mut dyn TableLike = document.as_table_mut();
            let mut inline = false;
            while let Some(segment) = segments.next() {
                if segments.peek().is_none() {
                    match value {
                        SettingValue::Toggle(value) => {
                            Self::write_value(table, segment, value.into())
                        }
                        SettingValue::Integer(value) => {
                            Self::write_value(table, segment, value.into())
                        }
                        SettingValue::Decimal(value) => {
                            Self::write_value(table, segment, value.into())
                        }
                        SettingValue::Text(value) => {
                            Self::write_value(table, segment, value.into())
                        }
                        SettingValue::TimerTiers(tiers) if key == "state.timer.tiers" => {
                            let item = table.entry(segment).or_insert(Item::None);
                            Self::write_timer_tiers(item, tiers, inline);
                        }
                        SettingValue::TimerTiers(_) => {
                            return Err(format!("Cannot edit {key} as timer tiers."))
                        }
                        SettingValue::Unset(()) => {
                            table.remove(segment);
                        }
                    }
                    break;
                }

                let nested = table.entry(segment).or_insert_with(|| {
                    if inline {
                        Item::Value(InlineTable::new().into())
                    } else {
                        Item::Table(Table::new())
                    }
                });
                inline = nested.is_inline_table();
                table = nested
                    .as_table_like_mut()
                    .ok_or_else(|| format!("Cannot edit {key}."))?;
            }
        }

        let source = document.to_string();
        let config = Self::validate_config(Self::parse(&path, &source)?)?;
        Self::replace_config_file(&path, &source, original_source)?;
        Ok(SettingsConfig { config, source })
    }

    fn write_value(table: &mut dyn TableLike, key: &str, mut value: Value) {
        let item = table.entry(key).or_insert(Item::None);
        if let Some(previous) = item.as_value() {
            *value.decor_mut() = previous.decor().clone();
        }
        *item = Item::Value(value);
    }

    fn write_timer_tiers(item: &mut Item, tiers: Vec<TimerTierSetting>, inline: bool) {
        // Keep surviving rows in their original TOML form, including their comments.
        if inline || item.as_array().is_some() {
            let previous = item.as_array();
            let mut array = previous.cloned().unwrap_or_else(Array::new);
            array.clear();
            for entry in tiers {
                let mut row = entry
                    .original_index
                    .and_then(|index| previous?.get(index)?.as_inline_table())
                    .cloned()
                    .unwrap_or_default();
                Self::write_timer_tier(&mut row, entry.tier);
                array.push_formatted(row.into());
            }
            *item = Item::Value(array.into());
        } else {
            let previous = item.as_array_of_tables();
            let mut array = ArrayOfTables::new();
            for entry in tiers {
                let mut row = entry
                    .original_index
                    .and_then(|index| previous?.get(index))
                    .cloned()
                    .unwrap_or_default();
                Self::write_timer_tier(&mut row, entry.tier);
                array.push(row);
            }
            *item = Item::ArrayOfTables(array);
        }
    }

    fn write_timer_tier(row: &mut dyn TableLike, tier: TimerTierConfig) {
        if let Some(ratio) = tier.min_remaining_ratio {
            let previous = row.get("min_remaining_ratio");
            let previous_ratio = previous.and_then(|value| {
                value
                    .as_float()
                    .or_else(|| value.as_integer().map(|value| value as f64))
            });
            if previous_ratio != Some(ratio) {
                Self::write_value(row, "min_remaining_ratio", ratio.into());
            }
        } else {
            row.remove("min_remaining_ratio");
        }
        if row.get("text_color").and_then(Item::as_str) != Some(&tier.text_color) {
            Self::write_value(row, "text_color", tier.text_color.into());
        }
    }

    fn replace_config_file(path: &Path, source: &str, original_source: &str) -> Result<(), String> {
        let directory = path
            .parent()
            .ok_or_else(|| format!("Failed to find config directory for {}.", path.display()))?;
        let write_error = |error| format!("Failed to save {}: {error}", path.display());
        let mut temporary = tempfile::NamedTempFile::new_in(directory).map_err(write_error)?;
        temporary
            .write_all(source.as_bytes())
            .map_err(write_error)?;
        let permissions = fs::metadata(path).map_err(write_error)?.permissions();
        temporary
            .as_file()
            .set_permissions(permissions)
            .map_err(write_error)?;
        temporary.as_file().sync_all().map_err(write_error)?;

        if Self::read_source(path)? != original_source {
            return Err(
                "touchgrass.toml changed on disk. Reload settings before saving again.".into(),
            );
        }
        temporary
            .persist(path)
            .map_err(|error| write_error(error.error))?;
        Ok(())
    }

    /// Returns the user configuration file path, creating the file when missing.
    pub fn user_config_file_path() -> Result<PathBuf, String> {
        let path = Self::config_path()?;
        Self::ensure_config_file(&path)?;

        Ok(path)
    }

    fn config_path() -> Result<PathBuf, String> {
        Ok(Self::config_root()?
            .join(CONFIG_DIR_NAME)
            .join(CONFIG_FILE_NAME))
    }

    #[cfg(target_os = "windows")]
    fn config_root() -> Result<PathBuf, String> {
        if let Some(path) = env::var_os("APPDATA").filter(|path| !path.is_empty()) {
            return Ok(PathBuf::from(path));
        }

        if let Some(path) = env::var_os("LOCALAPPDATA").filter(|path| !path.is_empty()) {
            return Ok(PathBuf::from(path));
        }

        env::var_os("USERPROFILE")
            .filter(|path| !path.is_empty())
            .map(|path| PathBuf::from(path).join("AppData").join("Roaming"))
            .ok_or_else(|| "Failed to find Windows config directory.".to_string())
    }

    #[cfg(not(target_os = "windows"))]
    fn config_root() -> Result<PathBuf, String> {
        let config_root = match env::var_os("XDG_CONFIG_HOME") {
            Some(path) if !path.is_empty() => PathBuf::from(path),
            _ => {
                let home = env::var_os("HOME")
                    .ok_or_else(|| "Failed to find home directory for config file.".to_string())?;

                PathBuf::from(home).join(".config")
            }
        };

        Ok(config_root)
    }

    fn ensure_config_file(path: &Path) -> Result<(), String> {
        if path.exists() {
            return Ok(());
        }

        Self::ensure_config_directory(path)?;
        fs::write(path, DEFAULT_CONFIG_SOURCE)
            .map_err(|error| format!("Failed to create {}: {error}", path.display()))
    }

    fn ensure_config_directory(path: &Path) -> Result<(), String> {
        let directory = path
            .parent()
            .ok_or_else(|| format!("Failed to find config directory for {}.", path.display()))?;

        fs::create_dir_all(directory)
            .map_err(|error| format!("Failed to create {}: {error}", directory.display()))
    }

    #[cfg(debug_assertions)]
    fn copy_local_config_file(path: &Path) -> Result<(), String> {
        let local_path = Self::local_config_file_path()?;
        let source = fs::read_to_string(&local_path)
            .map_err(|error| format!("Failed to read {}: {error}", local_path.display()))?;

        Self::ensure_config_directory(path)?;
        fs::write(path, source)
            .map_err(|error| format!("Failed to copy config to {}: {error}", path.display()))
    }

    #[cfg(debug_assertions)]
    fn local_config_file_path() -> Result<PathBuf, String> {
        let tauri_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
        let repo_root = tauri_dir
            .parent()
            .ok_or_else(|| "Failed to find repository root for dev config sync.".to_string())?;

        Ok(repo_root.join(CONFIG_FILE_NAME))
    }

    #[cfg(debug_assertions)]
    fn env_file_path() -> Result<PathBuf, String> {
        let tauri_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
        let repo_root = tauri_dir
            .parent()
            .ok_or_else(|| "Failed to find repository root for dev config sync.".to_string())?;

        Ok(repo_root.join(ENV_FILE_NAME))
    }

    #[cfg(debug_assertions)]
    fn dev_sync_config_enabled() -> Result<bool, String> {
        if let Some(value) = env::var_os(DEV_SYNC_CONFIG_ENV_VAR) {
            return Self::parse_env_bool(DEV_SYNC_CONFIG_ENV_VAR, &value.to_string_lossy());
        }

        let path = Self::env_file_path()?;
        let source = match fs::read_to_string(&path) {
            Ok(source) => source,
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(false),
            Err(error) => return Err(format!("Failed to read {}: {error}", path.display())),
        };

        for line in source.lines() {
            let line = line.trim();

            if line.is_empty() || line.starts_with('#') {
                continue;
            }

            let line = line.strip_prefix("export ").unwrap_or(line).trim_start();
            let Some((key, value)) = line.split_once('=') else {
                continue;
            };

            if key.trim() == DEV_SYNC_CONFIG_ENV_VAR {
                return Self::parse_env_bool(key.trim(), Self::trim_env_value(value));
            }
        }

        Ok(false)
    }

    #[cfg(debug_assertions)]
    fn trim_env_value(value: &str) -> &str {
        value
            .trim()
            .trim_matches(|character| character == '"' || character == '\'')
    }

    #[cfg(debug_assertions)]
    fn parse_env_bool(name: &str, value: &str) -> Result<bool, String> {
        match value.trim().to_ascii_lowercase().as_str() {
            "true" | "1" | "yes" | "on" => Ok(true),
            "false" | "0" | "no" | "off" => Ok(false),
            _ => Err(format!(
                "Invalid {name} value \"{value}\". Use true or false."
            )),
        }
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
        Self::validate_language(&config)?;
        Self::validate_themes(&config)?;
        Self::validate_setup(&config.state.setup)?;
        Self::validate_timer(&config.state.timer)?;
        Self::validate_waiting_for_start(&config.state.waiting_for_start)?;
        Self::validate_overtime(&config.state.overtime)?;
        Self::validate_system_end_of_day(&config.system.end_of_day)?;

        Ok(config)
    }

    fn validate_language(config: &AppConfig) -> Result<(), String> {
        const VALID_LANGUAGES: [&str; 2] = ["en", "de"];

        if VALID_LANGUAGES.contains(&config.language.as_str()) {
            Ok(())
        } else {
            Err("language must be either 'en' or 'de'.".to_string())
        }
    }

    fn validate_themes(config: &AppConfig) -> Result<(), String> {
        if config.theme.trim().is_empty() {
            return Err("theme must not be empty.".to_string());
        }

        if config.themes.is_empty() {
            return Err("themes must define at least one theme.".to_string());
        }

        if !config.themes.contains_key(&config.theme) {
            return Err(format!(
                "theme references unknown theme '{}'.",
                config.theme
            ));
        }

        for (name, theme) in &config.themes {
            if name.trim().is_empty() {
                return Err("themes must not contain an empty theme name.".to_string());
            }

            Self::validate_theme(&format!("themes.{name}"), theme)?;
        }

        Self::validate_state_theme("state.setup", &config.state.setup.style, config)?;
        Self::validate_timer_theme("state.timer", &config.state.timer.style, config)?;
        Self::validate_waiting_for_start_theme(
            "state.waiting_for_start",
            &config.state.waiting_for_start.style,
            config,
        )?;
        Self::validate_timer_theme("state.overtime", &config.state.overtime.style, config)?;
        Self::validate_state_theme("state.end_of_day", &config.state.end_of_day.style, config)
    }

    fn validate_theme(path: &str, config: &ThemeConfig) -> Result<(), String> {
        Self::validate_css_color(
            &format!("{path}.background_color"),
            &config.background_color,
        )?;
        Self::validate_css_color(&format!("{path}.text_color"), &config.text_color)?;
        Self::validate_css_color(
            &format!("{path}.muted_text_color"),
            &config.muted_text_color,
        )?;
        Self::validate_css_color(&format!("{path}.primary_color"), &config.primary_color)?;
        Self::validate_css_color(
            &format!("{path}.primary_text_color"),
            &config.primary_text_color,
        )?;
        Self::validate_css_color(&format!("{path}.border_color"), &config.border_color)?;
        Self::validate_css_color(
            &format!("{path}.input_background_color"),
            &config.input_background_color,
        )?;
        Self::validate_css_color(&format!("{path}.danger_color"), &config.danger_color)
    }

    fn validate_state_theme(
        path: &str,
        style: &StateThemeConfig,
        config: &AppConfig,
    ) -> Result<(), String> {
        if let Some(theme) = &style.theme {
            if theme.trim().is_empty() {
                return Err(format!("{path}.theme must not be empty."));
            }

            if !config.themes.contains_key(theme) {
                return Err(format!("{path}.theme references unknown theme '{theme}'."));
            }
        }

        Self::validate_optional_css_color(
            &format!("{path}.background_color"),
            &style.background_color,
        )?;
        Self::validate_optional_css_color(&format!("{path}.text_color"), &style.text_color)?;
        Self::validate_optional_css_color(
            &format!("{path}.muted_text_color"),
            &style.muted_text_color,
        )?;
        Self::validate_optional_css_color(&format!("{path}.primary_color"), &style.primary_color)?;
        Self::validate_optional_css_color(
            &format!("{path}.primary_text_color"),
            &style.primary_text_color,
        )?;
        Self::validate_optional_css_color(&format!("{path}.border_color"), &style.border_color)?;
        Self::validate_optional_css_color(
            &format!("{path}.input_background_color"),
            &style.input_background_color,
        )?;
        Self::validate_optional_css_color(&format!("{path}.danger_color"), &style.danger_color)
    }

    fn validate_timer_theme(
        path: &str,
        style: &TimerThemeConfig,
        config: &AppConfig,
    ) -> Result<(), String> {
        if let Some(theme) = &style.theme {
            if theme.trim().is_empty() {
                return Err(format!("{path}.theme must not be empty."));
            }

            if !config.themes.contains_key(theme) {
                return Err(format!("{path}.theme references unknown theme '{theme}'."));
            }
        }

        Self::validate_optional_css_color(
            &format!("{path}.muted_text_color"),
            &style.muted_text_color,
        )?;
        Self::validate_optional_css_color(&format!("{path}.primary_color"), &style.primary_color)?;
        Self::validate_optional_css_color(
            &format!("{path}.primary_text_color"),
            &style.primary_text_color,
        )?;
        Self::validate_optional_css_color(&format!("{path}.border_color"), &style.border_color)?;
        Self::validate_optional_css_color(
            &format!("{path}.input_background_color"),
            &style.input_background_color,
        )?;
        Self::validate_optional_css_color(&format!("{path}.danger_color"), &style.danger_color)
    }

    fn validate_waiting_for_start_theme(
        path: &str,
        style: &WaitingForStartThemeConfig,
        config: &AppConfig,
    ) -> Result<(), String> {
        if let Some(theme) = &style.theme {
            if theme.trim().is_empty() {
                return Err(format!("{path}.theme must not be empty."));
            }

            if !config.themes.contains_key(theme) {
                return Err(format!("{path}.theme references unknown theme '{theme}'."));
            }
        }

        Self::validate_optional_css_color(&format!("{path}.primary_color"), &style.primary_color)?;
        Self::validate_optional_css_color(
            &format!("{path}.primary_text_color"),
            &style.primary_text_color,
        )?;
        Self::validate_optional_css_color(&format!("{path}.border_color"), &style.border_color)?;
        Self::validate_optional_css_color(
            &format!("{path}.input_background_color"),
            &style.input_background_color,
        )?;
        Self::validate_optional_css_color(&format!("{path}.danger_color"), &style.danger_color)
    }

    fn validate_setup(config: &SetupStateConfig) -> Result<(), String> {
        const WEEKDAYS: [&str; 7] = [
            "monday",
            "tuesday",
            "wednesday",
            "thursday",
            "friday",
            "saturday",
            "sunday",
        ];

        Self::validate_start_time(
            "state.setup.default_start_time",
            config.default_start_time.as_deref(),
        )?;
        Self::validate_work_duration(
            "state.setup.default_duration_seconds",
            config.default_duration_seconds,
        )?;

        for (day, schedule) in &config.weekdays {
            if !WEEKDAYS.contains(&day.as_str()) {
                return Err(format!(
                    "state.setup.weekdays.{day} must use a day name from monday to sunday."
                ));
            }

            Self::validate_start_time(
                &format!("state.setup.weekdays.{day}.start_time"),
                schedule.start_time.as_deref(),
            )?;
            if let Some(duration) = schedule.duration_seconds {
                Self::validate_work_duration(
                    &format!("state.setup.weekdays.{day}.duration_seconds"),
                    duration,
                )?;
            }
        }

        Ok(())
    }

    fn validate_start_time(path: &str, time: Option<&str>) -> Result<(), String> {
        let Some(time) = time else {
            return Ok(());
        };
        let valid = time.split_once(':').is_some_and(|(hours, minutes)| {
            hours.len() == 2
                && minutes.len() == 2
                && hours
                    .bytes()
                    .chain(minutes.bytes())
                    .all(|byte| byte.is_ascii_digit())
                && hours.parse::<u8>().is_ok_and(|value| value < 24)
                && minutes.parse::<u8>().is_ok_and(|value| value < 60)
        });
        if valid {
            Ok(())
        } else {
            Err(format!(
                "{path} must be a local time in HH:MM format (00:00 to 23:59)."
            ))
        }
    }

    fn validate_work_duration(path: &str, duration: i64) -> Result<(), String> {
        if duration > 0 {
            Ok(())
        } else {
            Err(format!("{path} must be greater than zero."))
        }
    }

    fn validate_timer(config: &TimerStateConfig) -> Result<(), String> {
        Self::validate_css_color("state.timer.background_color", &config.background_color)?;
        Self::validate_grass_border(&config.grass_border)?;

        if config.tiers.is_empty() {
            return Err("state.timer.tiers must define at least one tier.".to_string());
        }

        for (index, tier) in config.tiers.iter().enumerate() {
            Self::validate_tier(&format!("state.timer.tiers[{index}]"), tier)?;
        }

        Ok(())
    }

    fn validate_grass_border(config: &GrassBorderConfig) -> Result<(), String> {
        const VALID_BORDERS: [&str; 4] = ["left", "top", "right", "bottom"];
        const VALID_MONITORS: [&str; 2] = ["main", "all"];
        const VALID_GROWTH_STATES: [&str; 2] = ["timer", "overtime"];
        const VALID_GENERATION_PATTERNS: [&str; 8] = [
            "ordered",
            "random",
            "random_alternating_borders",
            "random_exponential",
            "center_out",
            "corners_in",
            "balanced",
            "clustered",
        ];

        if !VALID_GROWTH_STATES.contains(&config.growth_state.as_str()) {
            return Err(
                "state.timer.grass_border.growth_state must be either 'timer' or 'overtime'."
                    .to_string(),
            );
        }

        if config.icon_size <= 0 {
            return Err(
                "state.timer.grass_border.icon_size must be greater than zero.".to_string(),
            );
        }

        if config.max_icons <= 0 {
            return Err(
                "state.timer.grass_border.max_icons must be greater than zero.".to_string(),
            );
        }

        if config.overtime_growth_duration_seconds <= 0 {
            return Err(
                "state.timer.grass_border.overtime_growth_duration_seconds must be greater than zero."
                    .to_string(),
            );
        }

        if config.fade_in_duration_ms < 0 {
            return Err(
                "state.timer.grass_border.fade_in_duration_ms must be zero or greater.".to_string(),
            );
        }

        if config.borders.is_empty() {
            return Err(
                "state.timer.grass_border.borders must define at least one border.".to_string(),
            );
        }

        let mut seen_borders: Vec<&str> = Vec::new();
        for border in &config.borders {
            let border = border.as_str();

            if !VALID_BORDERS.contains(&border) {
                return Err(format!(
                    "state.timer.grass_border.borders contains invalid border '{border}'. Expected one of: left, top, right, bottom."
                ));
            }

            if seen_borders.contains(&border) {
                return Err(format!(
                    "state.timer.grass_border.borders contains duplicate border '{border}'."
                ));
            }

            seen_borders.push(border);
        }

        if !VALID_MONITORS.contains(&config.monitors.as_str()) {
            return Err(
                "state.timer.grass_border.monitors must be either 'main' or 'all'.".to_string(),
            );
        }

        if !VALID_GENERATION_PATTERNS.contains(&config.generation_pattern.as_str()) {
            return Err(
                "state.timer.grass_border.generation_pattern must be one of: ordered, random, random_alternating_borders, random_exponential, center_out, corners_in, balanced, clustered.".to_string(),
            );
        }

        Ok(())
    }

    fn validate_tier(path: &str, config: &TimerTierConfig) -> Result<(), String> {
        Self::validate_ratio(path, config.min_remaining_ratio)?;
        Self::validate_css_color(&format!("{path}.text_color"), &config.text_color)
    }

    fn validate_system_end_of_day(config: &SystemEndOfDayConfig) -> Result<(), String> {
        if !(0.0..=1.0).contains(&config.sound_volume) {
            return Err("system.end_of_day.sound_volume must be between 0.0 and 1.0.".to_string());
        }

        Ok(())
    }

    fn validate_waiting_for_start(config: &WaitingForStartStateConfig) -> Result<(), String> {
        Self::validate_css_color("state.waiting_for_start.text_color", &config.text_color)?;
        Self::validate_css_color(
            "state.waiting_for_start.muted_text_color",
            &config.muted_text_color,
        )?;
        Self::validate_css_color(
            "state.waiting_for_start.background_color",
            &config.background_color,
        )
    }

    fn validate_overtime(config: &OvertimeStateConfig) -> Result<(), String> {
        Self::validate_css_color("state.overtime.text_color", &config.text_color)?;
        Self::validate_css_color("state.overtime.background_color", &config.background_color)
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

    fn validate_css_color(path: &str, value: &str) -> Result<(), String> {
        let value = value.trim();

        if Self::is_valid_hex_color(value) {
            return Ok(());
        }

        let Some(inner) = value
            .strip_prefix("rgba(")
            .and_then(|value| value.strip_suffix(')'))
        else {
            return Err(format!("{path} must be a valid rgba(red, green, blue, alpha), #RRGGBB, or #RRGGBBAA color."));
        };

        let parts: Vec<&str> = inner.split(',').map(str::trim).collect();
        if parts.len() != 4 {
            return Err(format!("{path} must be a valid rgba(red, green, blue, alpha), #RRGGBB, or #RRGGBBAA color."));
        }

        for channel in &parts[0..3] {
            channel.parse::<u8>().map_err(|_| {
                format!("{path} RGB channels must be whole numbers between 0 and 255.")
            })?;
        }

        let alpha = parts[3]
            .parse::<f64>()
            .map_err(|_| format!("{path} alpha must be a number between 0.0 and 1.0."))?;

        if alpha.is_finite() && (0.0..=1.0).contains(&alpha) {
            Ok(())
        } else {
            Err(format!("{path} alpha must be between 0.0 and 1.0."))
        }
    }

    fn is_valid_hex_color(value: &str) -> bool {
        let Some(hex) = value.strip_prefix('#') else {
            return false;
        };

        matches!(hex.len(), 6 | 8) && hex.chars().all(|character| character.is_ascii_hexdigit())
    }

    fn validate_optional_css_color(path: &str, value: &Option<String>) -> Result<(), String> {
        if let Some(value) = value {
            Self::validate_css_color(path, value)?;
        }

        Ok(())
    }
}
