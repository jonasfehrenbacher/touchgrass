<script lang="ts">
    import { WindowPresenter } from "../../desktop/WindowPresenter";
    import GrassIcon from "../../components/GrassIcon.svelte";
    import { DEFAULT_THEME, type ThemeConfig } from "../../config";
    import { translations as appTranslations, type AppTranslations } from "../../i18n/translations";

    export let message = "";
    export let theme: ThemeConfig = DEFAULT_THEME;
    export let position = "center";
    export let alwaysOnTop = false;
    export let milkyGlass = false;
    export let translations: AppTranslations["endOfDay"] = appTranslations.en.endOfDay;
    export let workedTime = "";
    export let overtime = "";
    export let onDismiss: (() => void) | undefined = undefined;
    export let onFinish: (() => void) | undefined = undefined;
</script>

<dialog
    class="workday-dialog"
    aria-labelledby="end-of-day-eyebrow end-of-day-title"
    data-tauri-drag-region="deep"
    oncancel={(event) => {
        event.preventDefault();
        onDismiss?.();
    }}
>
    <section
        class="end-of-day__panel"
        use:WindowPresenter.present={{ mode: "panel", position, alwaysOnTop, milkyGlass }}
        style:--end-of-day-background-color={theme.backgroundColor}
        style:--end-of-day-text-color={theme.textColor}
        style:--end-of-day-primary-color={theme.primaryColor}
        style:--end-of-day-primary-text-color={theme.primaryTextColor}
        style:--end-of-day-border-color={theme.borderColor}
        style:--end-of-day-danger-color={theme.dangerColor}
    >
        <span class="end-of-day__icon"><GrassIcon size={20} color={theme.primaryColor} /></span>
        <p id="end-of-day-eyebrow" class="end-of-day__eyebrow">{translations.eyebrow}</p>
        <h2 id="end-of-day-title" class="end-of-day__title">{message}</h2>
        <div class="end-of-day__metrics">
            <div class="end-of-day__metric">
                <span class="end-of-day__metric-label">{translations.workedForLabel}</span>
                <strong class="end-of-day__metric-value">{workedTime}</strong>
            </div>
            <div class="end-of-day__metric end-of-day__metric--overtime">
                <span class="end-of-day__metric-label">{translations.overtimeLabel}</span>
                <strong class="end-of-day__metric-value">{overtime}</strong>
            </div>
        </div>
        <div class="end-of-day__actions">
            <button class="end-of-day__button end-of-day__button--secondary" type="button" data-screen-focus onclick={onDismiss}>
                {translations.dismissButton}
            </button>
            <button id="end-of-day-confirm" class="end-of-day__button" type="button" onclick={onFinish}>
                {translations.finishButton}
            </button>
        </div>
    </section>
</dialog>

<style>
    .end-of-day__panel {
        position: relative;
        width: 360px;
        border-radius: 12px;
        background: var(--end-of-day-background-color);
        color: var(--end-of-day-text-color);
        padding: 24px;
    }

    .end-of-day__icon {
        position: absolute;
        top: 16px;
        right: 16px;
        line-height: 0;
    }

    .end-of-day__eyebrow {
        margin: 0 0 8px;
        color: var(--end-of-day-danger-color);
        font-size: 0.8rem;
        font-weight: 700;
        text-transform: uppercase;
    }

    .end-of-day__title {
        margin: 0;
        font-size: 1.55rem;
        line-height: 1.2;
    }

    .end-of-day__metrics {
        display: grid;
        gap: 10px;
        margin-top: 18px;
    }

    .end-of-day__metric {
        border: 1px solid color-mix(in srgb, var(--end-of-day-border-color) 70%, transparent);
        border-radius: 8px;
        padding: 11px 12px;
    }

    .end-of-day__metric--overtime {
        border-color: color-mix(in srgb, var(--end-of-day-danger-color) 45%, transparent);
    }

    .end-of-day__metric-label {
        display: block;
        color: var(--end-of-day-text-color);
        font-size: 0.75rem;
        font-weight: 700;
        opacity: 0.72;
        text-transform: uppercase;
    }

    .end-of-day__metric-value {
        display: block;
        margin-top: 4px;
        color: var(--end-of-day-text-color);
        font-size: 1rem;
        line-height: 1.25;
        overflow-wrap: anywhere;
    }

    .end-of-day__metric--overtime .end-of-day__metric-value {
        color: var(--end-of-day-danger-color);
    }

    .end-of-day__actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 12px;
        margin-top: 24px;
    }

    .end-of-day__button {
        border: 1px solid var(--end-of-day-primary-color);
        border-radius: 6px;
        background: var(--end-of-day-primary-color);
        color: var(--end-of-day-primary-text-color);
        padding: 9px 14px;
        font-weight: 700;
        transition: filter 0.15s ease;
    }

    .end-of-day__button:focus {
        outline: 2px solid var(--end-of-day-primary-color);
        outline-offset: 2px;
    }

    .end-of-day__button:not(.end-of-day__button--secondary):hover {
        filter: brightness(0.9);
    }

    .end-of-day__button:not(.end-of-day__button--secondary):active {
        filter: brightness(0.8);
    }

    .end-of-day__button--secondary {
        border-color: var(--end-of-day-border-color);
        background: transparent;
        color: var(--end-of-day-text-color);
        transition: background-color 0.15s ease, border-color 0.15s ease;
    }

    .end-of-day__button--secondary:hover {
        background: color-mix(in srgb, var(--end-of-day-text-color) 10%, transparent);
        border-color: color-mix(in srgb, var(--end-of-day-border-color) 70%, var(--end-of-day-text-color));
    }

    .end-of-day__button--secondary:active {
        background: color-mix(in srgb, var(--end-of-day-text-color) 14%, transparent);
    }
</style>
