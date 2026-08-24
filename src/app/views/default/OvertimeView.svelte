<script lang="ts">
    // Overtime state (`state.overtime`): the overlay shown once the planned
    // workday has elapsed. Renders in the compact variant.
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
    valueWidth="10ch"
    compact
/>
