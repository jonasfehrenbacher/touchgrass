# touchgrass 1.3.1

## Fixes

- The grass border now follows the full edges of the selected monitor, including edges where a desktop panel or dock reserves space.
- Fixed a race that could cause duplicate grass-window creation errors when starting or resuming an overtime session.

[Full changelog for 1.3.1](https://github.com/jonasfehrenbacher/touchgrass/compare/1.3.0...1.3.1)

---

# touchgrass 1.3.0

Released: 2026-08-25

## Highlights

- Added a dedicated waiting-for-start state for workdays scheduled in the future.
- Custom start times can now be in the past, present, or future.
- Improved setup help text and error recovery controls.

## What's Changed

- Future custom start times now show a compact waiting pill with the selected start time and countdown until work begins.
- Waiting-for-start sessions are persisted and restored from absolute timestamps, just like active workdays.
- Past custom start times are accepted and start an already-in-progress workday instead of showing a validation error.
- Early-finish handling now distinguishes between leaving early during work and finishing before a scheduled start.
- Setup now includes tooltips that explain start time and work duration behavior.
- Error dialogs now include quick actions to open the app log file and `touchgrass.toml`.
- The app window is repositioned when entering a state, while normal content resizing no longer repeatedly moves the window.
- Timer summary formatting now uses compact fixed labels for planned duration and live `HH:MM:SS` values for changing times.

## Configuration

- Added `state.waiting_for_start` to `touchgrass.toml` for waiting pill position, always-on-top behavior, seconds display, milky-glass presentation, text colors, and background color.
- Added validation for waiting-for-start colors and optional theme overrides.

## Developer Notes

- Added `TOUCHGRASS_DEV_SYNC_CONFIG` support for debug builds so local `touchgrass.toml` can be copied to the user config path before loading.
- Added `.env.example` documenting the dev config-sync flag.

## Full Changelog

https://github.com/Purogurama-kun/touchgrass/compare/1.2.0...1.3.0
