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
        font-family:
            ui-monospace, "SF Mono", "JetBrains Mono", "Cascadia Code",
            "Roboto Mono", monospace;
        font-variant-numeric: tabular-nums;
        font-size: 1rem;
        font-weight: 500;
        letter-spacing: 0.06em;
        line-height: 1;
        padding: 6px 14px;
        border-radius: 999px;
        white-space: nowrap;
        /* Slim modern pill: hairline edge + soft depth, colors from config. */
        border: 1px solid rgba(255, 255, 255, 0.08);
        box-shadow:
            0 1px 2px rgba(0, 0, 0, 0.4),
            inset 0 1px 0 rgba(255, 255, 255, 0.06);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
    }

    .timer--compact .timer__pill {
        font-size: 0.9rem;
        padding: 5px 12px;
    }
</style>
