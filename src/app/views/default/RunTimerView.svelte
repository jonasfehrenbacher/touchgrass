<script lang="ts">
    // Running-timer state (`state.timer`): the countdown overlay while the
    // workday is in progress.
    import { DEFAULT_THEME, type ThemeConfig } from "../../config";
    import TimerView from "./TimerView.svelte";

    export let displayValue = "";
    export let textColor = "";
    export let backgroundColor = "";
    export let theme: ThemeConfig = DEFAULT_THEME;
    export let overlayPosition = "bottom-left";
    export let alwaysOnTop = true;
    export let milkyGlass = false;
    export let onClick: (() => void) | undefined = undefined;
</script>

<TimerView
    {displayValue}
    {textColor}
    {backgroundColor}
    {theme}
    {overlayPosition}
    {alwaysOnTop}
    {milkyGlass}
    {onClick}
    valueWidth="8.75ch"
/>
