<script lang="ts">
    // Running-timer state (`state.timer`): the countdown overlay while the
    // workday is in progress.
    import TimerView from "./TimerView.svelte";

    export let displayValue = "";
    export let textColor = "";
    export let backgroundColor = "";
    export let overlayPosition = "bottom-left";
    export let alwaysOnTop = true;
    export let onClick: (() => void) | undefined = undefined;
</script>

<TimerView
    {displayValue}
    {textColor}
    {backgroundColor}
    {overlayPosition}
    {alwaysOnTop}
    {onClick}
    valueWidth="8.75ch"
/>
