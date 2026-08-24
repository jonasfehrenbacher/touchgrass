<script lang="ts">
    // Generic timer overlay: a corner-placed pill sized exactly to its content.
    // Concrete states (running / overtime) wrap this and supply their own colors,
    // window chrome, and styling variant.
    import { WindowDrag } from "../../desktop/WindowDrag";
    import { WindowPresenter } from "../../desktop/WindowPresenter";
    import { DEFAULT_THEME, type ThemeConfig } from "../../config";
    import { translations as appTranslations, type AppTranslations } from "../../i18n/translations";

    export let displayValue = "";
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
    use:WindowPresenter.present={{ mode: "overlay", position: overlayPosition, alwaysOnTop, milkyGlass }}
    style:--timer-value-width={valueWidth}
    style:--timer-background-color={backgroundColor}
    style:--timer-border-color={theme.borderColor}
    style:--timer-primary-color={theme.primaryColor}
    data-tauri-drag-region="deep"
>
    {#if onClick}
        <button
            type="button"
            class="timer__pill timer__pill--clickable"
            style:color={textColor}
            title={translations.finishTitle}
            use:WindowDrag.clickable={{ onClick }}
        >
            {displayValue}
        </button>
    {:else}
        <output
            class="timer__pill"
            style:color={textColor}
            aria-live="polite"
        >
            {displayValue}
        </output>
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
        font-family:
            ui-monospace, "SF Mono", "JetBrains Mono", "Cascadia Code",
            "Roboto Mono", monospace;
        font-variant-numeric: tabular-nums;
        font-size: 1rem;
        font-weight: 500;
        letter-spacing: 0.06em;
        line-height: 1;
        box-sizing: content-box;
        width: var(--timer-value-width);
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

    .timer--compact .timer__pill {
        font-size: 0.9rem;
        padding: 5px 12px;
    }

    .timer__pill--clickable {
        /* Reset button defaults so it inherits the pill appearance exactly. */
        appearance: none;
        font: inherit;
        letter-spacing: inherit;
        cursor: pointer;
        transition: filter 0.15s ease;
    }

    .timer__pill--clickable:hover {
        filter: brightness(1.2);
    }

    .timer__pill--clickable:focus-visible {
        outline: 2px solid var(--timer-primary-color);
        outline-offset: 2px;
    }
</style>
