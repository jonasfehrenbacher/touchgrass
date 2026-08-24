<script lang="ts">
    // Early-finish popup: shown when the user clicks the timer pill before the
    // workday has ended. Distinct from EndOfDayView in width, eyebrow color,
    // description line, and button labels.
    import { WindowPresenter } from "../../desktop/WindowPresenter";
    import GrassIcon from "../../components/GrassIcon.svelte";
    import { DEFAULT_THEME, type ThemeConfig } from "../../config";
    import { translations as appTranslations, type AppTranslations } from "../../i18n/translations";

    export let message = "";
    export let theme: ThemeConfig = DEFAULT_THEME;
    export let position = "center";
    export let alwaysOnTop = false;
    export let milkyGlass = false;
    export let translations: AppTranslations["earlyFinish"] = appTranslations.en.earlyFinish;
    export let workedTime = "";
    export let plannedWorkTime = "";
    export let remainingTime = "";
    export let onContinue: (() => void) | undefined = undefined;
    export let onFinish: (() => void) | undefined = undefined;
</script>

<div class="early-finish" role="dialog" aria-modal="true" aria-labelledby="early-finish-title" data-tauri-drag-region="deep">
    <section
        class="early-finish__panel"
        use:WindowPresenter.present={{ mode: "panel", position, alwaysOnTop, milkyGlass }}
        style:--early-finish-background-color={theme.backgroundColor}
        style:--early-finish-text-color={theme.textColor}
        style:--early-finish-muted-text-color={theme.mutedTextColor}
        style:--early-finish-primary-color={theme.primaryColor}
        style:--early-finish-primary-text-color={theme.primaryTextColor}
        style:--early-finish-border-color={theme.borderColor}
    >
        <span class="early-finish__icon"><GrassIcon size={20} color={theme.primaryColor} /></span>
        <p class="early-finish__eyebrow">{translations.eyebrow}</p>
        <h2 id="early-finish-title" class="early-finish__title">{message}</h2>
        <p class="early-finish__description">{translations.description}</p>
        <div class="early-finish__metrics">
            <div class="early-finish__metric">
                <span class="early-finish__metric-label">{translations.workingTimeLabel}</span>
                <strong class="early-finish__metric-value">{workedTime} / {plannedWorkTime}</strong>
            </div>
            <div class="early-finish__metric early-finish__metric--remaining">
                <span class="early-finish__metric-label">{translations.remainingTimeLabel}</span>
                <strong class="early-finish__metric-value">{remainingTime}</strong>
            </div>
        </div>
        <div class="early-finish__actions">
            <button class="early-finish__button early-finish__button--secondary" type="button" onclick={onContinue}>
                {translations.continueButton}
            </button>
            <button class="early-finish__button" type="button" onclick={onFinish}>
                {translations.finishButton}
            </button>
        </div>
    </section>
</div>

<style>
    .early-finish {
        /* Transparent passthrough; the card below is the visible panel and the
           window is sized to it by the fitWindow action. */
        display: grid;
        place-items: center;
        background: transparent;
    }

    .early-finish__panel {
        position: relative;
        width: 400px;
        border-radius: 12px;
        background: var(--early-finish-background-color);
        color: var(--early-finish-text-color);
        padding: 24px;
    }

    .early-finish__icon {
        position: absolute;
        top: 16px;
        right: 16px;
        line-height: 0;
    }

    .early-finish__eyebrow {
        margin: 0 0 8px;
        color: var(--early-finish-primary-color);
        font-size: 0.8rem;
        font-weight: 700;
        text-transform: uppercase;
    }

    .early-finish__title {
        margin: 0;
        font-size: 1.55rem;
        line-height: 1.2;
    }

    .early-finish__description {
        margin: 10px 0 0;
        color: var(--early-finish-muted-text-color);
        font-size: 0.875rem;
        line-height: 1.4;
    }

    .early-finish__metrics {
        display: grid;
        gap: 10px;
        margin-top: 18px;
    }

    .early-finish__metric {
        border: 1px solid color-mix(in srgb, var(--early-finish-border-color) 70%, transparent);
        border-radius: 8px;
        padding: 11px 12px;
    }

    .early-finish__metric--remaining {
        border-color: color-mix(in srgb, var(--early-finish-border-color) 80%, transparent);
    }

    .early-finish__metric-label {
        display: block;
        color: var(--early-finish-muted-text-color);
        font-size: 0.75rem;
        font-weight: 700;
        text-transform: uppercase;
    }

    .early-finish__metric-value {
        display: block;
        margin-top: 4px;
        color: var(--early-finish-text-color);
        font-size: 1rem;
        line-height: 1.25;
        overflow-wrap: anywhere;
    }

    .early-finish__actions {
        display: flex;
        justify-content: flex-end;
        gap: 12px;
        margin-top: 24px;
    }

    .early-finish__button {
        border: 1px solid var(--early-finish-primary-color);
        border-radius: 6px;
        background: var(--early-finish-primary-color);
        color: var(--early-finish-primary-text-color);
        padding: 9px 14px;
        font-weight: 700;
        transition: filter 0.15s ease;
    }

    .early-finish__button:not(.early-finish__button--secondary):hover {
        filter: brightness(0.9);
    }

    .early-finish__button:not(.early-finish__button--secondary):active {
        filter: brightness(0.8);
    }

    .early-finish__button--secondary {
        border-color: var(--early-finish-border-color);
        background: transparent;
        color: var(--early-finish-text-color);
        transition: background-color 0.15s ease, border-color 0.15s ease;
    }

    .early-finish__button--secondary:hover {
        background: color-mix(in srgb, var(--early-finish-text-color) 10%, transparent);
        border-color: color-mix(in srgb, var(--early-finish-border-color) 70%, var(--early-finish-text-color));
    }

    .early-finish__button--secondary:active {
        background: color-mix(in srgb, var(--early-finish-text-color) 14%, transparent);
    }
</style>
