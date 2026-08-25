# Project TODO

> **Prefixes:** `BUG` · `FEATURE` · `CONFIG` · `REFACTOR` · `DOCS` · `BUILD` \
> **Priorities:** `P1` critical · `P2` important · `P3` normal

## Backlog v2.0

- [ ] `P3` `UI` `BUG` | Windows shows artifacts on the view edges.

## Backlog v1.0


## In work


---

::: details Done

- [x] `P2` `UI` | add option to enable grass grow first in overtime.
- [x] `P1` `BUG` | app was not clickable because of grass window
- [x] `P1` `BUG` | app crashed on startup because of unit error
- [x] `P3` `CONFIG` | In dev mode always copy the local touchgrass.toml to the system path. Have also a boolean with which I can switch thsi on or off. The boolean may not be in touchgrass.toml.
- [x] `P3` `LOG` | On error message popup add a icon that links to the log file. Maybe also config file.
- [x] `P2` `UI` | Add a small tooltip icon next to "Start time" in the setup view which shows on hover a description about what current time and custom time is. Do the same for "Work duration" (maybe saing that it includes the total time: worktime and break time).
- [x] `P1` `UI` | Window orientates always to the configured position on a change, but after a new state is entered set the position once and then the user may move the window.
- [x] `P1` `UI` | Show time in a more readable format.
- [x] `P1` `UI` | setup option of start at is not working as expected. It must be possible to select a start time in the past (in case the day already started but you did not start the app yet). If start time is in the future, then the app currently shows like it counts to the worktime, but in reality the timer did not start yet. What could be a good solution here? Maybe creating a new svelte component and state named `WaitForStart` or something like that. Which shows the time when it starts and in very small a timer till it starts. Should also be a pill on a defined position.
- [x] `P2` `CONFIG` | Add a in-app option to open the touchgrass.toml config file (probably best in teh setup view). With that the user does not need to search for that.
- [x] `P3` `UI` | I18N. Add language option to touchgrass.toml
- [x] `P3` `UI` | grass generator
- [x] `P3` `CONFIG` | Add option to display time on all monitors / to mirror the display. Must be disabled by default in touchgrass.toml
- [x] `P1` `UI` | early finish view should show how long the user worked and how much time would still be left. Maybe a `Working time: 4h 30 Min 12 Sec / 6h 10 Min 0 Sec` and a `Remaining time: 1h 39 Min 48 Sec` bellow would be good. Further more the end of day state should show `You worked for 6h 12 Min.` and bellow `Overtime: 2 Min` for example. Something like that. The time must update and be highlighted.
- [x] `P3` `DOCS` | In getting-started in the release build show also where the targets are, how to install the app and where to configure it in linux
- [x] `P3` `BUILD` | Test on windows
- [x] `P3` `UI` | Allow the window to be a milky glass. Add also touchgrass.toml switch option for: setup, end of day, timer and overtime state. | Note: still not working on X11...
- [x] `P3` `UI` | have themes (e.g. dark and light themes)
- [x] `P2` `BUG` | The docs do no longer show the background image.
- [x] `P1` `BUG` | timer and overtime state are not rendered in the bottom-left corner. 
- [x] `P1` `LOG` | `timestamp_unix_ms=1787559174196 level=INFO category=startup message="touchgrass backend setup started."` => `[Aug 22 11:01:23] [INFO] [startup] touchgrass backend setup started.`
- [x] `P1` `UI` | Allow timer and overtime state to be draggable with mouse (like teh other states are). The button must retain its click event.
- [x] `P1` `BUG` | App crashes with error: "Bail out! Gdk:ERROR:../../../gdk/x11/gdkdisplay-x11.c:2867:gdk_x11_display_error_trap_pop_internal: assertion failed: (trap->end_sequence == 0) ** Gdk:ERROR:../../../gdk/x11/gdkdisplay-x11.c:2867:gdk_x11_display_error_trap_pop_internal: assertion failed: (trap->end_sequence == 0)"
- [x] `P1` `BUG` | Log file spams `timestamp_unix_ms=1787561074936 level=DEBUG category=window message="Fitting window to content." details="{'mode':'overlay','width':94,'height':29}"`, but the window size should not change while inside teh timer and overtime state. It always shows "HH:MM:SS".
- [x] `P2` `BUG` | White rectangle artifacte is rendered in teh small tiemr pill.
- [x] `P1` `CONFIG` | Install config to `~/.config/com.fehrenworks.touchgrass/touchgrass.toml`
- [x] `P1` `BUG` | If I opened early finish view and clicked on "Continue workday" then after the timer hit 0 no end of day view is dispalyed and state goes directly to overtime. End of day must be displayed when timer hits 0.
- [x] `P2` `UI` | Show error popup.
- [x] `P2` `LOG` | Add file logging. Best target: a log file in the app data dir, for example on Linux under ~/.local/share/com.fehrenworks.touchgrass/logs/. For implementation, tauri-plugin-log is probably the cleanest option because it can capture Rust and frontend logs into one persistent place.
- [x] `P1` `BUG` | App terminates automatically after 1 to 10 minutes and terminates afterwards when it is started again.
- [x] `P3` `UI` | Instead of `(+1d)` show date
- [x] `P3` `DOCS` | Use green color instead of purple
- [x] `P3` `DOCS` | Add as background image grass
- [x] `P2` `REFACTOR` | desktop endOfDay and presentWindow files. 
- [x] `P1` `BUG` | add early finish work day component
- [x] `P1` `BUG` | make timer pill in timer and overtime state clickable, so that it opens the end of day popup. This allows to finish workday earlier and allows to leave the overtime state which is currently not possible. Discoverability feature: Add a hover effect, show cursor pointer and add a tooltip ("Click to finish workday.").
- [x] `P3` `UI` | Improve timer__pill styling
- [x] `P1` `FEATURE` | add tauri storage (localStorage is still used as alternative)
- [x] `P2` `CONFIG` | overtime should have its own background color
- [x] `P2` `CONFIG` | Make state.timer.tiers an array
- [x] `P2` `REFACTOR` | State lifecycle & config redesign — see [notes/state-lifecycle-redesign](/notes/state-lifecycle-redesign). Covers: (a) rename config to `state.*` + `system.*` and timer `states` → `tiers`; (b) make overtime its own state (remove `overtime` from `TimerState`); (c) add `start`/`update`/`finish`/`end`/`render` lifecycle to states.
- [x] `P2` `CONFIG` | add config always_on_top for timer, startup, overtime, end_of_day. Currently the flag is ignored.
- [x] `P2` `CONFIG` | add config position for timer, startup, overtime, end_of_day. Currently. Add comment to .toml
- [x] `P1` `BUG` | Close button in setup state must terminate the app.
- [x] `P2` `UI` | Default display overtime in bottom-left

:::
