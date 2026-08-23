<script lang="ts">
    import type { TimerState } from "../../modules/workday";

    export let displayValue = "";
    export let timerState: TimerState = "working";
    export let textColor = "";
    export let backgroundColor = "";
</script>

<main class="timer" class:timer--overtime={timerState === "overtime"} style:background-color={backgroundColor}>
    <output class="timer__value" style:color={textColor} aria-live="polite">
        {displayValue}
    </output>
</main>

<style>
    .timer {
        display: inline-grid;
        min-width: 144px;
        min-height: 64px;
        place-items: center;
        border: 1px solid #3f3f46;
        border-radius: 8px;
        padding: 12px 18px;
    }

    .timer__value {
        font-variant-numeric: tabular-nums;
        font-size: 1.35rem;
        font-weight: 700;
        line-height: 1;
    }

    .timer--overtime .timer__value {
        font-size: 1.25rem;
    }
</style>
