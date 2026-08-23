<script lang="ts">
    // Generic timer overlay: a corner-placed pill sized exactly to its content.
    // Concrete states (running / overtime) wrap this and supply their own colors,
    // window chrome, and styling variant.
    import { presentWindow } from "../../desktop/presentWindow";

    export let displayValue = "";
    export let textColor = "";
    export let backgroundColor = "";
    export let overlayPosition = "bottom-left";
    export let alwaysOnTop = true;
    export let compact = false;
</script>

<main
    class="timer"
    class:timer--compact={compact}
    use:presentWindow={{ mode: "overlay", position: overlayPosition, alwaysOnTop }}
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

    .timer--compact .timer__pill {
        font-size: 1.25rem;
    }
</style>
