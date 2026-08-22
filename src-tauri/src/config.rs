use serde::{Deserialize, Serialize};
use std::{
    fs,
    path::{Path, PathBuf},
};

/******************************************************************************************************************

  █████   █████   ██   ██  ██████  ████   █████     █████   ██████  ██████    ██    ██  ██  ██      ██████   █████
 ██      ██   ██  ███  ██  ██       ██   ██         ██  ██  ██      ██       ████   ██  ██  ██        ██    ██
 ██      ██   ██  ██ █ ██  █████    ██   ██  ███    ██   ██ █████   █████   ██  ██  ██  ██  ██        ██     ████
 ██      ██   ██  ██  ███  ██       ██   ██   ██    ██   ██ ██      ██      ██  ██  ██  ██  ██        ██        ██
 ██      ██   ██  ██   ██  ██       ██   ██  ██     ██  ██  ██      ██      ██████  ██  ██  ██        ██        ██
  █████   █████   ██   ██  ██      ████   █████     █████   ██████  ██      ██  ██   ████   ██████    ██    ████

******************************************************************************************************************/

struct Defaults;

impl Defaults {
    const WORKDAY_DURATION_SECONDS: i64 = 28800;
    const TIMER_POSITION: &'static str = "top-left";
    const TIMER_ALWAYS_ON_TOP: bool = true;
    const TIMER_SHOW_SECONDS: bool = true;
    const TIMER_BACKGROUND_COLOR: &'static str = "#000000";
    const WORKING_MIN_REMAINING_RATIO: Option<f64> = Some(0.5);
    const WORKING_TEXT_COLOR: &'static str = "#00c853";
    const ENDING_MIN_REMAINING_RATIO: Option<f64> = Some(0.0);
    const ENDING_TEXT_COLOR: &'static str = "#ff9800";
    const OVERTIME_MIN_REMAINING_RATIO: Option<f64> = None;
    const OVERTIME_TEXT_COLOR: &'static str = "#f44336";
    const LAUNCH_ON_BOOT: bool = true;
    const OVERTIME_COUNT_UP: bool = true;
    const END_OF_DAY_NOTIFICATION: bool = true;
    const END_OF_DAY_SOUND: bool = true;
    const END_OF_DAY_SHOW_POPUP: bool = true;
    const END_OF_DAY_MESSAGE: &'static str = "Touch grass.";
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
pub struct AppConfig {
    pub workday: WorkdayConfig,
    pub timer: TimerConfig,
    pub startup: StartupConfig,
    pub overtime: OvertimeConfig,
    pub end_of_day: EndOfDayConfig,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            workday: WorkdayConfig::default(),
            timer: TimerConfig::default(),
            startup: StartupConfig::default(),
            overtime: OvertimeConfig::default(),
            end_of_day: EndOfDayConfig::default(),
        }
    }
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
pub struct WorkdayConfig {
    pub default_duration_seconds: i64,
}

impl Default for WorkdayConfig {
    fn default() -> Self {
        Self {
            default_duration_seconds: Defaults::WORKDAY_DURATION_SECONDS,
        }
    }
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
pub struct TimerConfig {
    pub position: String,
    pub always_on_top: bool,
    pub show_seconds: bool,
    pub background_color: String,
    pub states: TimerStatesConfig,
}

impl Default for TimerConfig {
    fn default() -> Self {
        Self {
            position: Defaults::TIMER_POSITION.to_string(),
            always_on_top: Defaults::TIMER_ALWAYS_ON_TOP,
            show_seconds: Defaults::TIMER_SHOW_SECONDS,
            background_color: Defaults::TIMER_BACKGROUND_COLOR.to_string(),
            states: TimerStatesConfig::default(),
        }
    }
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
pub struct TimerStatesConfig {
    pub working: WorkingTimerStateConfig,
    pub ending: EndingTimerStateConfig,
    pub overtime: OvertimeTimerStateConfig,
}

impl Default for TimerStatesConfig {
    fn default() -> Self {
        Self {
            working: WorkingTimerStateConfig::default(),
            ending: EndingTimerStateConfig::default(),
            overtime: OvertimeTimerStateConfig::default(),
        }
    }
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
pub struct WorkingTimerStateConfig {
    pub min_remaining_ratio: Option<f64>,
    pub text_color: String,
}

impl Default for WorkingTimerStateConfig {
    fn default() -> Self {
        Self {
            min_remaining_ratio: Defaults::WORKING_MIN_REMAINING_RATIO,
            text_color: Defaults::WORKING_TEXT_COLOR.to_string(),
        }
    }
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
pub struct EndingTimerStateConfig {
    pub min_remaining_ratio: Option<f64>,
    pub text_color: String,
}

impl Default for EndingTimerStateConfig {
    fn default() -> Self {
        Self {
            min_remaining_ratio: Defaults::ENDING_MIN_REMAINING_RATIO,
            text_color: Defaults::ENDING_TEXT_COLOR.to_string(),
        }
    }
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
pub struct OvertimeTimerStateConfig {
    pub min_remaining_ratio: Option<f64>,
    pub text_color: String,
}

impl Default for OvertimeTimerStateConfig {
    fn default() -> Self {
        Self {
            min_remaining_ratio: Defaults::OVERTIME_MIN_REMAINING_RATIO,
            text_color: Defaults::OVERTIME_TEXT_COLOR.to_string(),
        }
    }
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
pub struct StartupConfig {
    pub launch_on_boot: bool,
}

impl Default for StartupConfig {
    fn default() -> Self {
        Self {
            launch_on_boot: Defaults::LAUNCH_ON_BOOT,
        }
    }
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
pub struct OvertimeConfig {
    pub count_up: bool,
}

impl Default for OvertimeConfig {
    fn default() -> Self {
        Self {
            count_up: Defaults::OVERTIME_COUNT_UP,
        }
    }
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(default, rename_all(serialize = "camelCase"))]
pub struct EndOfDayConfig {
    pub notification: bool,
    pub sound: bool,
    pub show_popup: bool,
    pub message: String,
}

impl Default for EndOfDayConfig {
    fn default() -> Self {
        Self {
            notification: Defaults::END_OF_DAY_NOTIFICATION,
            sound: Defaults::END_OF_DAY_SOUND,
            show_popup: Defaults::END_OF_DAY_SHOW_POPUP,
            message: Defaults::END_OF_DAY_MESSAGE.to_string(),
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

pub struct ConfigLoader;

impl ConfigLoader {
    pub fn load() -> Result<AppConfig, String> {
        let path = Self::config_path()?;
        let source = Self::read_source(&path)?;
        let config = Self::parse(&path, &source)?;

        Self::validate_config(config)
    }

    fn config_path() -> Result<PathBuf, String> {
        let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
        let project_root = manifest_dir
            .parent()
            .ok_or_else(|| "Failed to find project root from Cargo manifest path.".to_string())?;

        Ok(project_root.join("touchgrass.toml"))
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
        Self::validate_workday(&config.workday)?;
        Self::validate_timer(&config.timer)?;

        Ok(config)
    }

    fn validate_workday(config: &WorkdayConfig) -> Result<(), String> {
        if config.default_duration_seconds <= 0 {
            return Err("workday.default_duration_seconds must be greater than zero.".to_string());
        }

        Ok(())
    }

    fn validate_timer(config: &TimerConfig) -> Result<(), String> {
        Self::validate_hex_color("timer.background_color", &config.background_color)?;
        Self::validate_timer_states(&config.states)
    }

    fn validate_timer_states(config: &TimerStatesConfig) -> Result<(), String> {
        Self::validate_timer_state(
            "timer.states.working",
            config.working.min_remaining_ratio,
            &config.working.text_color,
        )?;
        Self::validate_timer_state(
            "timer.states.ending",
            config.ending.min_remaining_ratio,
            &config.ending.text_color,
        )?;
        Self::validate_timer_state(
            "timer.states.overtime",
            config.overtime.min_remaining_ratio,
            &config.overtime.text_color,
        )
    }

    fn validate_timer_state(
        path: &str,
        min_remaining_ratio: Option<f64>,
        text_color: &str,
    ) -> Result<(), String> {
        Self::validate_ratio(path, min_remaining_ratio)?;
        Self::validate_hex_color(&format!("{path}.text_color"), text_color)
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
        let valid = bytes.len() == 7
            && bytes[0] == b'#'
            && bytes[1..].iter().all(|byte| byte.is_ascii_hexdigit());

        if valid {
            Ok(())
        } else {
            Err(format!("{path} must be a valid #rrggbb color."))
        }
    }
}
