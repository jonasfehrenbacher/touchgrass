//! Applies configured desktop window behavior (always-on-top and position).
//!
//! The Rust side owns native window integration only; workday and timer rules
//! stay in the TypeScript application modules.

use tauri::{PhysicalPosition, WebviewWindow};

use crate::config::TimerConfig;

/// Applies always-on-top and the configured corner position to the main window.
pub struct WindowIntegration;

impl WindowIntegration {
    /// Gap in physical pixels kept between the window and the screen edge.
    const EDGE_MARGIN: i32 = 16;

    /// Applies always-on-top and the configured corner position to a window.
    pub fn apply(window: &WebviewWindow, timer: &TimerConfig) -> tauri::Result<()> {
        window.set_always_on_top(timer.always_on_top)?;

        let Some(monitor) = window.current_monitor()? else {
            return Ok(());
        };

        let monitor_size = monitor.size();
        let monitor_origin = monitor.position();
        let window_size = window.outer_size()?;

        let position = Self::corner_position(
            &timer.position,
            (monitor_origin.x, monitor_origin.y),
            (monitor_size.width as i32, monitor_size.height as i32),
            (window_size.width as i32, window_size.height as i32),
        );

        window.set_position(position)?;

        Ok(())
    }

    /// Computes an absolute window position for a named corner within a monitor.
    ///
    /// Unknown position names fall back to the top-left corner.
    fn corner_position(
        position: &str,
        monitor_origin: (i32, i32),
        monitor_size: (i32, i32),
        window_size: (i32, i32),
    ) -> PhysicalPosition<i32> {
        let (origin_x, origin_y) = monitor_origin;
        let (monitor_width, monitor_height) = monitor_size;
        let (window_width, window_height) = window_size;

        let left = origin_x + Self::EDGE_MARGIN;
        let right = origin_x + monitor_width - window_width - Self::EDGE_MARGIN;
        let center_x = origin_x + (monitor_width - window_width) / 2;
        let top = origin_y + Self::EDGE_MARGIN;
        let bottom = origin_y + monitor_height - window_height - Self::EDGE_MARGIN;
        let center_y = origin_y + (monitor_height - window_height) / 2;

        let (x, y) = match position {
            "top-right" => (right, top),
            "bottom-left" => (left, bottom),
            "bottom-right" => (right, bottom),
            "top-center" => (center_x, top),
            "bottom-center" => (center_x, bottom),
            "center" => (center_x, center_y),
            // "top-left" and any unknown value.
            _ => (left, top),
        };

        PhysicalPosition::new(x, y)
    }
}
