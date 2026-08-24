//! Native executable entry point for touchgrass.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    touchgrass_lib::run()
}
