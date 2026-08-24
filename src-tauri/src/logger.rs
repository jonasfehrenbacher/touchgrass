//! Persistent application logging.
//!
//! The Rust side owns file output so frontend and backend errors end up in the
//! same app-data location without exposing filesystem details to the webview.

use serde::Serialize;
use std::{
    fs::{self, OpenOptions},
    io::Write,
    path::PathBuf,
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Manager};

/// A single frontend-visible log record.
#[derive(Debug, Serialize)]
pub struct LogEntry {
    pub timestamp: String,
    pub level: String,
    pub category: String,
    pub message: String,
    pub details: Option<String>,
}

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

    /// Writes a single structured line to the log file.
    pub fn log(
        &self,
        level: impl AsRef<str>,
        category: impl AsRef<str>,
        message: impl AsRef<str>,
        details: Option<impl AsRef<str>>,
    ) -> Result<(), String> {
        let entry = LogEntry {
            timestamp: Self::timestamp(),
            level: Self::sanitize(level.as_ref()).to_uppercase(),
            category: Self::sanitize(category.as_ref()),
            message: Self::sanitize(message.as_ref()),
            details: details.map(|value| Self::sanitize(value.as_ref())),
        };
        let details = entry
            .details
            .as_ref()
            .map(|value| format!(" details=\"{}\"", value))
            .unwrap_or_default();
        let line = format!(
            "timestamp_unix_ms={} level={} category={} message=\"{}\"{}\n",
            entry.timestamp, entry.level, entry.category, entry.message, details,
        );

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
        match SystemTime::now().duration_since(UNIX_EPOCH) {
            Ok(duration) => duration.as_millis().to_string(),
            Err(_) => "0".to_string(),
        }
    }

    fn sanitize(value: &str) -> String {
        value.replace(['\n', '\r'], " ").replace('"', "'")
    }
}
