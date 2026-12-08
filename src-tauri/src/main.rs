//! Native executable entry point for touchgrass.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    // Native Wayland windows cannot request the placement and stacking our
    // overlays need. Prefer X11, which uses XWayland in a Wayland session.
    #[cfg(target_os = "linux")]
    gtk::gdk::set_allowed_backends("x11,wayland,*");

    touchgrass_lib::run()
}
