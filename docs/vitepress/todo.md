# Project TODO

> **Prefixes:** `BUG` · `FEATURE` · `CONFIG` · `REFACTOR` · `DOCS` · `BUILD` \
> **Priorities:** `P1` critical · `P2` important · `P3` normal

## Backlog v2.0

- [ ] `P3` `BUILD` | Test on windows
- [ ] `P3` `UI` | I18N
- [ ] `P3` `DOCS` | In getting-started in the release build show also where the targets are, how to install the app and where to configure it in linux
- [ ] `P3` `STATE` | make it possible to run the end of day state and overtime state at the same time (see [notes/state-lifecycle-redesign](/notes/state-lifecycle-redesign) "Future").
- [ ] `P3` `CONFIG` | Add option to display time on all monitors. If one item is clicked and end of day opens, then none timer or overtime may be displayed.

## Backlog v1.0



## In work

- [ ] `P1` `BUG` | App terminates automatically after 1 to 10 minutes and terminates afterwards when it is started again.
- [ ] `P1` `UI` | Allow timer and overtime state to be draggable with mouse (like teh other states are). The button must retain its click event.
- [ ] `P2` `BUG` | The docs do no longer show the background image.
- [ ] `P2` `UI` | Show error popup.
- [ ] `P2` `LOG` | Add file logging. Best target: a log file in the app data dir, for example on Linux under ~/.local/share/com.fehrenworks.touchgrass/logs/. For implementation, tauri-plugin-log is probably the cleanest option because it can capture Rust and frontend logs into one persistent place. For example what could be logged:
    - config load success/failure
    - persisted workday load/save/clear
    - parsed setup values: start time, duration seconds, computed end time
    - restore decision: running vs overtime vs setup
    - state transitions
    - window presentation errors
    - end-of-day notification/sound errors
    - Rust panic/backend startup errors
- [ ] `P3` `UI` | Allow the window to be a milky glass. Add also touchgrass.toml switch option.


---

::: details Done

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