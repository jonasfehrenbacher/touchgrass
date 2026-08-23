<script lang="ts">
    import { WindowPresenter } from "../../desktop/WindowPresenter";
    import GrassIcon from "../../components/GrassIcon.svelte";

    export let message = "";
    export let position = "center";
    export let alwaysOnTop = false;
    export let onDismiss: (() => void) | undefined = undefined;
    export let onFinish: (() => void) | undefined = undefined;
</script>

<div class="end-of-day" role="dialog" aria-modal="true" aria-labelledby="end-of-day-title" data-tauri-drag-region="deep">
    <section class="end-of-day__panel" use:WindowPresenter.present={{ mode: "panel", position, alwaysOnTop }}>
        <span class="end-of-day__icon"><GrassIcon size={20} color="#7de485" /></span>
        <p class="end-of-day__eyebrow">Workday ended</p>
        <h2 id="end-of-day-title" class="end-of-day__title">{message}</h2>
        <div class="end-of-day__actions">
            <button class="end-of-day__button end-of-day__button--secondary" type="button" onclick={onDismiss}>
                Dismiss
            </button>
            <button class="end-of-day__button" type="button" onclick={onFinish}>
                Finish
            </button>
        </div>
    </section>
</div>

<style>
    .end-of-day {
        /* Transparent passthrough; the card below is the visible panel and the
           window is sized to it by the fitWindow action. */
        display: grid;
        place-items: center;
        background: transparent;
    }

    .end-of-day__panel {
        position: relative;
        width: 360px;
        border-radius: 12px;
        background: #27272a;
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
        color: #fca5a5;
        font-size: 0.8rem;
        font-weight: 700;
        text-transform: uppercase;
    }

    .end-of-day__title {
        margin: 0;
        font-size: 1.55rem;
        line-height: 1.2;
    }

    .end-of-day__actions {
        display: flex;
        justify-content: flex-end;
        gap: 12px;
        margin-top: 24px;
    }

    .end-of-day__button {
        border: 1px solid #86efac;
        border-radius: 6px;
        background: #86efac;
        color: #14532d;
        padding: 9px 14px;
        font-weight: 700;
        transition: filter 0.15s ease;
    }

    .end-of-day__button:not(.end-of-day__button--secondary):hover {
        filter: brightness(0.9);
    }

    .end-of-day__button:not(.end-of-day__button--secondary):active {
        filter: brightness(0.8);
    }

    .end-of-day__button--secondary {
        border-color: #52525b;
        background: transparent;
        color: #f4f4f5;
        transition: background-color 0.15s ease, border-color 0.15s ease;
    }

    .end-of-day__button--secondary:hover {
        background: rgba(255, 255, 255, 0.08);
        border-color: #71717a;
    }

    .end-of-day__button--secondary:active {
        background: rgba(255, 255, 255, 0.12);
    }
</style>
