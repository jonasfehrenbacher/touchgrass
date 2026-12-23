<script lang="ts">
    import { WindowDrag } from "../../desktop/WindowDrag";
    import { WindowPresenter } from "../../desktop/WindowPresenter";
    import { DEFAULT_THEME, type ThemeConfig } from "../../config";
    import { translations as appTranslations, type AppTranslations } from "../../i18n/translations";

    export let startTime = "";
    export let countdown = "";
    export let textColor = "";
    export let mutedTextColor = "";
    export let backgroundColor = "";
    export let theme: ThemeConfig = DEFAULT_THEME;
    export let overlayPosition = "bottom-left";
    export let alwaysOnTop = true;
    export let milkyGlass = false;
    export let translations: AppTranslations["waitingForStart"] = appTranslations.en.waitingForStart;
    export let finishTitle: string;
    export let onClick: (() => void) | undefined = undefined;
</script>

<main
    class="waiting-for-start"
    use:WindowPresenter.present={{ mode: "overlay", position: overlayPosition, alwaysOnTop, milkyGlass }}
    style:--waiting-for-start-background-color={backgroundColor}
    style:--waiting-for-start-border-color={theme.borderColor}
    style:--waiting-for-start-text-color={textColor}
    style:--waiting-for-start-muted-text-color={mutedTextColor}
    data-tauri-drag-region="deep"
>
    {#if onClick}
        <button
            type="button"
            class="waiting-for-start__pill waiting-for-start__pill--clickable"
            title={finishTitle}
            aria-label={finishTitle}
            aria-describedby="waiting-for-start-time waiting-for-start-countdown"
            data-screen-focus
            use:WindowDrag.clickable={{ onClick }}
        >
            <span class="waiting-for-start__primary" id="waiting-for-start-time">
                <span class="waiting-for-start__label">{translations.startsLabel}</span>
                <span class="waiting-for-start__time">{startTime}</span>
            </span>
            <span class="waiting-for-start__secondary" id="waiting-for-start-countdown">
                {translations.countdownPrefix} {countdown}
            </span>
        </button>
    {:else}
        <div class="waiting-for-start__pill" role="timer">
            <span class="waiting-for-start__primary">
                <span class="waiting-for-start__label">{translations.startsLabel}</span>
                <span class="waiting-for-start__time">{startTime}</span>
            </span>
            <span class="waiting-for-start__secondary">
                {translations.countdownPrefix} {countdown}
            </span>
        </div>
    {/if}
</main>

<style>
    .waiting-for-start {
        display: grid;
        width: max-content;
        height: max-content;
        place-items: center;
        background: transparent;
    }

    .waiting-for-start__pill {
        display: grid;
        gap: 3px;
        min-width: 10.5ch;
        box-sizing: border-box;
        padding: 7px 14px;
        border: 1px solid color-mix(in srgb, var(--waiting-for-start-border-color) 35%, transparent);
        border-radius: 999px;
        background-color: var(--waiting-for-start-background-color);
        box-shadow:
            0 1px 2px rgba(0, 0, 0, 0.4),
            inset 0 1px 0 rgba(255, 255, 255, 0.06);
        color: var(--waiting-for-start-text-color);
        font-family:
            ui-monospace, "SF Mono", "JetBrains Mono", "Cascadia Code",
            "Roboto Mono", monospace;
        font-variant-numeric: tabular-nums;
        line-height: 1;
        text-align: center;
        white-space: nowrap;
    }

    .waiting-for-start__pill--clickable {
        appearance: none;
        cursor: pointer;
        transition: filter 0.15s ease;
    }

    .waiting-for-start__pill--clickable:hover {
        filter: brightness(1.2);
    }

    .waiting-for-start__pill--clickable:focus-visible {
        outline: 2px solid var(--waiting-for-start-text-color);
        outline-offset: -3px;
    }

    .waiting-for-start__primary {
        display: flex;
        align-items: baseline;
        justify-content: center;
        gap: 7px;
        font-size: 0.9rem;
        font-weight: 650;
    }

    .waiting-for-start__label {
        font-family:
            Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont,
            "Segoe UI", sans-serif;
        font-size: 0.72rem;
        font-weight: 700;
        letter-spacing: 0;
        color: var(--waiting-for-start-muted-text-color);
    }

    .waiting-for-start__time {
        font-size: 1rem;
    }

    .waiting-for-start__secondary {
        color: var(--waiting-for-start-muted-text-color);
        font-size: 0.68rem;
        font-weight: 500;
    }
</style>
