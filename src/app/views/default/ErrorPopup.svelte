<script lang="ts">
    import { WindowPresenter } from "../../desktop/WindowPresenter";
    import { translations as appTranslations, type AppTranslations } from "../../i18n/translations";
    import IconActionButton from "./IconActionButton.svelte";

    export let title = "";
    export let message = "";
    export let details = "";
    export let position = "center";
    export let alwaysOnTop = true;
    export let translations: AppTranslations["errorPopup"] = appTranslations.en.errorPopup;
    export let onClose: (() => void) | undefined = undefined;
    export let onDismiss: (() => void) | undefined = undefined;
    export let onOpenConfig: (() => void | Promise<void>) | undefined = undefined;
    export let onOpenLog: (() => void | Promise<void>) | undefined = undefined;
</script>

<dialog
    class="workday-dialog"
    aria-labelledby="error-popup-title"
    aria-describedby="error-popup-message"
    data-tauri-drag-region="deep"
    oncancel={(event) => {
        event.preventDefault();
        onDismiss?.();
    }}
>
    <section class="error-popup__panel" use:WindowPresenter.present={{ mode: "panel", position, alwaysOnTop }}>
        <p class="error-popup__eyebrow">{translations.eyebrow}</p>
        <h1 id="error-popup-title" class="error-popup__title">{title || translations.defaultTitle}</h1>
        <p id="error-popup-message" class="error-popup__message">{message}</p>

        {#if details}
            <details class="error-popup__details">
                <summary class="error-popup__summary">{translations.technicalDetails}</summary>
                <pre class="error-popup__trace">{details}</pre>
            </details>
        {/if}

        <div class="error-popup__actions">
            <div class="error-popup__utility-actions">
                <IconActionButton icon="log" label={translations.openLogFileLabel} onClick={onOpenLog} />
                <IconActionButton icon="config" label={translations.openConfigFileLabel} onClick={onOpenConfig} />
            </div>
            <button class="error-popup__button" type="button" data-screen-focus onclick={onDismiss ?? onClose}>
                {onDismiss ? translations.dismissButton : translations.closeButton}
            </button>
        </div>
    </section>
</dialog>

<style>
    .error-popup__panel {
        width: 520px;
        border-radius: 12px;
        background: #27272a;
        padding: 24px;
    }

    .error-popup__eyebrow {
        margin: 0 0 8px;
        color: #fca5a5;
        font-size: 0.8rem;
        font-weight: 700;
        text-transform: uppercase;
    }

    .error-popup__title {
        margin: 0;
        color: #fafafa;
        font-size: 1.45rem;
        line-height: 1.2;
    }

    .error-popup__message {
        margin: 12px 0 0;
        color: #e4e4e7;
        font-size: 0.95rem;
        line-height: 1.45;
    }

    .error-popup__details {
        margin-top: 16px;
        color: #d4d4d8;
        font-size: 0.85rem;
    }

    .error-popup__summary {
        cursor: pointer;
        font-weight: 700;
    }

    .error-popup__trace {
        max-height: 180px;
        overflow: auto;
        margin: 10px 0 0;
        border: 1px solid #52525b;
        border-radius: 6px;
        background: #18181b;
        color: #f4f4f5;
        padding: 12px;
        white-space: pre-wrap;
        word-break: break-word;
    }

    .error-popup__actions {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        --icon-action-button-focus-color: #fca5a5;
        --icon-action-button-hover-border-color: #fca5a5;
        --icon-action-button-hover-color: #fafafa;
        --icon-action-button-hover-background-color: #3f3f46;
        --icon-action-button-border-color: #52525b;
        --icon-action-button-background-color: #18181b;
        --icon-action-button-color: #e4e4e7;
        margin-top: 20px;
    }

    .error-popup__utility-actions {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .error-popup__button {
        flex: 0 0 auto;
        border: 1px solid #fca5a5;
        border-radius: 6px;
        background: #fca5a5;
        color: #450a0a;
        padding: 9px 14px;
        font-weight: 700;
        transition: filter 0.15s ease;
    }

    .error-popup__button:focus,
    .error-popup__summary:focus {
        outline: 2px solid #fca5a5;
        outline-offset: 2px;
    }

    .error-popup__button:hover {
        filter: brightness(0.9);
    }

    .error-popup__button:active {
        filter: brightness(0.8);
    }
</style>
