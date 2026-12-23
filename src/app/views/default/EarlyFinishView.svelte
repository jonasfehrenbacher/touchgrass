<script lang="ts">
    // Early-finish popup: shown when the user clicks the timer pill before the
    // workday has ended. Distinct from EndOfDayView in width, eyebrow color,
    // description line, and button labels.
    import { WindowPresenter } from "../../desktop/WindowPresenter";
    import GrassIcon from "../../components/GrassIcon.svelte";
    import { DEFAULT_THEME, type ThemeConfig } from "../../config";
    import { translations as appTranslations, type AppTranslations } from "../../i18n/translations";
    import EarlyFinishMetric from "./EarlyFinishMetric.svelte";

    export let message = "";
    export let theme: ThemeConfig = DEFAULT_THEME;
    export let position = "center";
    export let alwaysOnTop = false;
    export let milkyGlass = false;
    export let translations: AppTranslations["earlyFinish"] = appTranslations.en.earlyFinish;
    export let workedTime = "";
    export let plannedWorkTime = "";
    export let remainingTime = "";
    export let startTime = "";
    export let isBeforeStart = false;
    export let onContinue: (() => void) | undefined = undefined;
    export let onFinish: (() => void) | undefined = undefined;

    $: description = isBeforeStart ? translations.beforeStartDescription : translations.description;
    $: continueButton = isBeforeStart ? translations.keepWaitingButton : translations.continueButton;
    $: plannedWorkTimeSuffix = plannedWorkTime ? `/ ${plannedWorkTime}` : "";
</script>

<dialog
    class="workday-dialog"
    aria-labelledby="early-finish-eyebrow early-finish-title"
    aria-describedby="early-finish-description"
    data-tauri-drag-region="deep"
    oncancel={(event) => {
        event.preventDefault();
        onContinue?.();
    }}
>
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
        <p id="early-finish-eyebrow" class="early-finish__eyebrow">{translations.eyebrow}</p>
        <h2 id="early-finish-title" class="early-finish__title">{message}</h2>
        <p id="early-finish-description" class="early-finish__description">{description}</p>
        <div class="early-finish__metrics">
            {#if isBeforeStart}
                <EarlyFinishMetric label={translations.startsInLabel} value={remainingTime} emphasized />
                <EarlyFinishMetric label={translations.startsAtLabel} value={startTime} />
                <EarlyFinishMetric label={translations.workDurationLabel} value={plannedWorkTime} />
            {:else}
                <EarlyFinishMetric label={translations.workingTimeLabel} value={workedTime} suffix={plannedWorkTimeSuffix} />
                <EarlyFinishMetric label={translations.remainingTimeLabel} value={remainingTime} emphasized />
            {/if}
        </div>
        <div class="early-finish__actions">
            <button class="early-finish__button early-finish__button--secondary" type="button" data-screen-focus onclick={onContinue}>
                {continueButton}
            </button>
            <button id="early-finish-confirm" class="early-finish__button" type="button" onclick={onFinish}>
                {translations.finishButton}
            </button>
        </div>
    </section>
</dialog>

<style>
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

    .early-finish__button:focus {
        outline: 2px solid var(--early-finish-primary-color);
        outline-offset: 2px;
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
