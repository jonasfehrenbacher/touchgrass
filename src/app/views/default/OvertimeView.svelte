<script lang="ts">
    // Overtime state (`state.overtime`): the overlay shown once the planned
    // workday has elapsed. Renders in the compact variant.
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
    valueWidth="10ch"
    compact
/>
