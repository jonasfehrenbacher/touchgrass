//! Persistent application logging.
//!
//! The Rust side owns file output so frontend and backend errors end up in the
//! same app-data location without exposing filesystem details to the webview.

use chrono::Local;
use std::{
    fs::{self, OpenOptions},
    io::Write,
    path::PathBuf,
};
use tauri::{AppHandle, Manager};

/// File-backed logger for touchgrass runtime diagnostics.
pub struct Logger {
    pub(crate) log_file: PathBuf,
}

impl Logger {
    /// Creates a logger that writes under the app-data directory.
    pub fn from_app(app: &AppHandle) -> Result<Self, String> {
        let log_dir = app
            .path()
            .app_data_dir()
            .map_err(|error| format!("failed to resolve app data directory: {error}"))?
            .join("logs");

        fs::create_dir_all(&log_dir)
            .map_err(|error| format!("failed to create log directory: {error}"))?;

        Ok(Self {
            log_file: log_dir.join("touchgrass.log"),
        })
    }

    /// Writes a single human-readable line to the log file.
    pub fn log(
        &self,
        level: impl AsRef<str>,
        category: impl AsRef<str>,
        message: impl AsRef<str>,
        details: Option<impl AsRef<str>>,
    ) -> Result<(), String> {
        let timestamp = Self::timestamp();
        let level = Self::sanitize(level.as_ref()).to_uppercase();
        let category = Self::sanitize(category.as_ref());
        let message = Self::sanitize(message.as_ref());
        let details = details
            .map(|value| format!(" {}", Self::sanitize(value.as_ref())))
            .unwrap_or_default();
        let line = format!("[{timestamp}] [{level}] [{category}] {message}{details}\n");

        let mut file = OpenOptions::new()
            .create(true)
            .append(true)
            .open(&self.log_file)
            .map_err(|error| format!("failed to open log file: {error}"))?;

        file.write_all(line.as_bytes())
            .map_err(|error| format!("failed to write log file: {error}"))
    }

    /// Returns the log file path for diagnostics and popup copy.
    pub fn log_file(&self) -> &PathBuf {
        &self.log_file
    }

    fn timestamp() -> String {
        Local::now().format("%b %-d %H:%M:%S").to_string()
    }

    fn sanitize(value: &str) -> String {
        value.replace(['\n', '\r'], " ").replace('"', "'")
    }
}
