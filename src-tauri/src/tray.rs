//! Native tray presentation. The main webview owns the workday and its actions.

use serde::Deserialize;
use std::sync::Mutex;
use tauri::{
    menu::{Menu, MenuEvent, MenuItem},
    tray::{TrayIcon, TrayIconBuilder},
    AppHandle, Emitter, State, WebviewWindow,
};

const TRAY_ID: &str = "touchgrass-timer";
const VISIBILITY_ID: &str = "touchgrass-tray-visibility";
const FINISH_ID: &str = "touchgrass-tray-finish";

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrayView {
    summary: String,
    visibility_label: String,
    finish_label: String,
    can_finish: bool,
}

struct TrayMenu {
    icon: TrayIcon,
    summary: MenuItem<tauri::Wry>,
    visibility: MenuItem<tauri::Wry>,
    finish: MenuItem<tauri::Wry>,
    view: TrayView,
    visible: bool,
}

impl TrayMenu {
    fn new(app: &AppHandle, view: TrayView) -> Result<Self, String> {
        #[cfg(target_os = "linux")]
        let _indicator = load_appindicator().ok_or("AppIndicator is unavailable.")?;

        let build = || -> tauri::Result<Self> {
            let summary = MenuItem::new(app, &view.summary, false, None::<&str>)?;
            let visibility = MenuItem::with_id(
                app,
                VISIBILITY_ID,
                &view.visibility_label,
                true,
                None::<&str>,
            )?;
            let finish = MenuItem::with_id(
                app,
                FINISH_ID,
                &view.finish_label,
                view.can_finish,
                None::<&str>,
            )?;
            let menu = Menu::with_items(app, &[&summary, &visibility, &finish])?;
            let mut builder = TrayIconBuilder::with_id(TRAY_ID)
                .menu(&menu)
                .tooltip(&view.summary);
            if let Some(icon) = app.default_window_icon() {
                builder = builder.icon(icon.clone());
            }
            Ok(Self {
                icon: builder.build(app)?,
                summary,
                visibility,
                finish,
                view,
                visible: true,
            })
        };
        build().map_err(|error| error.to_string())
    }

    fn update(&mut self, view: TrayView) -> tauri::Result<()> {
        if self.view.summary != view.summary {
            self.summary.set_text(&view.summary)?;
            self.icon.set_tooltip(Some(&view.summary))?;
        }
        if self.view.visibility_label != view.visibility_label {
            self.visibility.set_text(&view.visibility_label)?;
        }
        if self.view.finish_label != view.finish_label {
            self.finish.set_text(&view.finish_label)?;
        }
        if self.view.can_finish != view.can_finish {
            self.finish.set_enabled(view.can_finish)?;
        }
        self.view = view;
        Ok(())
    }

    fn set_visible(&mut self, visible: bool) -> tauri::Result<()> {
        if self.visible != visible {
            self.icon.set_visible(visible)?;
            self.visible = visible;
        }
        Ok(())
    }
}

#[derive(Default)]
pub struct SystemTray(Mutex<Option<TrayMenu>>);

impl SystemTray {
    pub fn remove(&self, app: &AppHandle) {
        if self.0.lock().unwrap().take().is_some() {
            app.remove_tray_by_id(TRAY_ID);
        }
    }
}

#[tauri::command]
pub fn sync_tray(
    app: AppHandle,
    window: WebviewWindow,
    tray: State<'_, SystemTray>,
    view: Option<TrayView>,
) -> Result<(), String> {
    if window.label() != "main" {
        return Err("The system tray belongs to the main window.".into());
    }
    let mut menu = tray.0.lock().unwrap();
    if let Some(current) = menu.as_mut() {
        // AppIndicator keeps the D-Bus object after an icon is dropped.
        // Toggle visibility on the same icon to keep its menu available.
        return match view {
            Some(view) => current.update(view).and_then(|_| current.set_visible(true)),
            None => current.set_visible(false),
        }
        .map_err(|error| error.to_string());
    }
    if let Some(view) = view {
        *menu = Some(TrayMenu::new(&app, view)?);
    }
    Ok(())
}

#[tauri::command]
pub fn show_tray_window(window: WebviewWindow, was_minimized: bool) -> Result<(), String> {
    if window.label() != "main" {
        return Err("The system tray belongs to the main window.".into());
    }

    #[cfg(target_os = "linux")]
    {
        use gtk::prelude::*;

        let gtk_window = window.gtk_window().map_err(|error| error.to_string())?;
        let state = gtk_window
            .window()
            .map(|window| window.state())
            .unwrap_or_else(gtk::gdk::WindowState::empty);
        if was_minimized || state.contains(gtk::gdk::WindowState::ICONIFIED) {
            // Some window managers keep an iconic GTK window mapped. Remap it
            // so the tray can restore it even when deiconify alone has no effect.
            gtk_window.hide();
            gtk_window.deiconify();
            gtk_window.show_all();
        }
        gtk_window.present();
        Ok(())
    }

    #[cfg(target_os = "windows")]
    {
        if was_minimized || window.is_minimized().map_err(|error| error.to_string())? {
            window.unminimize().map_err(|error| error.to_string())?;
        }
        window.set_focus().map_err(|error| error.to_string())
    }
}

pub fn handle_menu_event(app: &AppHandle, event: MenuEvent) {
    let action = match event.id().as_ref() {
        VISIBILITY_ID => "visibility",
        FINISH_ID => "finish",
        _ => return,
    };
    let _ = app.emit_to("main", "touchgrass-tray-action", action);
}

#[cfg(target_os = "linux")]
fn load_appindicator() -> Option<libloading::Library> {
    // The tray backend panics if none of its AppIndicator libraries can load.
    [
        "libayatana-appindicator3.so.1",
        "libappindicator3.so.1",
        "libayatana-appindicator3.so",
        "libappindicator3.so",
    ]
    .into_iter()
    // SAFETY: These are the same system libraries loaded by the tray backend.
    .find_map(|name| unsafe { libloading::Library::new(name).ok() })
}
