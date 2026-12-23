<script lang="ts">
    // Generic timer overlay: a corner-placed pill sized exactly to its content.
    // Concrete states (running / overtime) wrap this and supply their own colors,
    // window chrome, and styling variant.
    import { WindowDrag } from "../../desktop/WindowDrag";
    import { WindowPresenter } from "../../desktop/WindowPresenter";
    import { DEFAULT_THEME, type ThemeConfig } from "../../config";
    import { translations as appTranslations, type AppTranslations } from "../../i18n/translations";

    export let displayValue = "";
    export let phaseLabel: string;
    export let showPhaseLabel = true;
    export let textColor = "";
    export let backgroundColor = "";
    export let theme: ThemeConfig = DEFAULT_THEME;
    export let overlayPosition = "bottom-left";
    export let alwaysOnTop = true;
    export let milkyGlass = false;
    export let compact = false;
    export let valueWidth = "8.75ch";
    export let translations: AppTranslations["timer"] = appTranslations.en.timer;
    export let onClick: (() => void) | undefined = undefined;
</script>

<main
    class="timer"
    class:timer--compact={compact}
    use:WindowPresenter.present={{ mode: "overlay", position: overlayPosition, alwaysOnTop, milkyGlass, repositionOnResize: true }}
    style:--timer-value-width={valueWidth}
    style:--timer-background-color={backgroundColor}
    style:--timer-border-color={theme.borderColor}
    data-tauri-drag-region="deep"
>
    {#if onClick}
        <button
            type="button"
            class="timer__pill timer__pill--clickable"
            style:color={textColor}
            title={translations.finishTitle}
            aria-label={translations.finishTitle}
            aria-describedby="timer-readout"
            data-screen-focus
            use:WindowDrag.clickable={{ onClick }}
        >
            <span class="timer__readout" id="timer-readout">
                <span class={showPhaseLabel ? "timer__state" : "visually-hidden"}>{phaseLabel}</span>
                <span class="timer__value">{displayValue}</span>
            </span>
        </button>
    {:else}
        <div class="timer__pill" style:color={textColor} role="timer">
            <span class="timer__readout">
                <span class={showPhaseLabel ? "timer__state" : "visually-hidden"}>{phaseLabel}</span>
                <span class="timer__value">{displayValue}</span>
            </span>
        </div>
    {/if}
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
        font-size: 1rem;
        line-height: 1;
        padding: 6px 14px;
        border-radius: 999px;
        text-align: center;
        white-space: nowrap;
        background-color: var(--timer-background-color);
        /* Slim modern pill: hairline edge + soft depth, colors from config. */
        border: 1px solid color-mix(in srgb, var(--timer-border-color) 35%, transparent);
        box-shadow:
            0 1px 2px rgba(0, 0, 0, 0.4),
            inset 0 1px 0 rgba(255, 255, 255, 0.06);
    }

    .timer__readout {
        display: flex;
        align-items: baseline;
        gap: 5px;
    }

    .timer__state {
        min-width: 10ch;
        font-size: 0.72rem;
        font-weight: 650;
    }

    .timer__value {
        font-family:
            ui-monospace, "SF Mono", "JetBrains Mono", "Cascadia Code",
            "Roboto Mono", monospace;
        font-variant-numeric: tabular-nums;
        font-weight: 500;
        letter-spacing: 0.06em;
        min-width: var(--timer-value-width);
    }

    .timer--compact .timer__pill {
        font-size: 0.9rem;
        padding: 5px 12px;
    }

    .timer__pill--clickable {
        /* Reset button defaults so it inherits the pill appearance exactly. */
        appearance: none;
        cursor: pointer;
        transition: filter 0.15s ease;
    }

    .timer__pill--clickable:hover {
        filter: brightness(1.2);
    }

    .timer__pill--clickable:focus-visible {
        /* The overlay is sized to the pill, so an outer ring would be clipped. */
        outline: 2px solid currentColor;
        outline-offset: -3px;
    }
</style>
