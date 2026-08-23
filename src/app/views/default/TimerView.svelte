<script lang="ts">
    import { presentWindow } from "../../desktop/presentWindow";
    import type { TimerState } from "../../modules/workday";

    export let displayValue = "";
    export let timerState: TimerState = "working";
    export let textColor = "";
    export let backgroundColor = "";
    export let overlayPosition = "bottom-left";
</script>

<main
    class="timer"
    class:timer--overtime={timerState === "overtime"}
    use:presentWindow={{ mode: "overlay", position: overlayPosition }}
    data-tauri-drag-region="deep"
>
    <output
        class="timer__pill"
        style:background-color={backgroundColor}
        style:color={textColor}
        aria-live="polite"
    >
        {displayValue}
    </output>
</main>

<style>
    .timer {
        /* Shrink-wraps the pill so the window is sized exactly to it. */
        display: grid;
        width: max-content;
        height: max-content;
        place-items: center;
        background: transparent;
    }

    .timer__pill {
        font-variant-numeric: tabular-nums;
        font-size: 1.35rem;
        font-weight: 700;
        line-height: 1;
        padding: 8px 16px;
        border-radius: 999px;
        white-space: nowrap;
    }

    .timer--overtime .timer__pill {
        font-size: 1.25rem;
    }
</style>
