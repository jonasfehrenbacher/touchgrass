<script lang="ts">
    // Early-finish popup: shown when the user clicks the timer pill before the
    // workday has ended. Distinct from EndOfDayView in width, eyebrow color,
    // description line, and button labels.
    import { WindowPresenter } from "../../desktop/WindowPresenter";
    import GrassIcon from "../../components/GrassIcon.svelte";

    export let message = "";
    export let position = "center";
    export let alwaysOnTop = false;
    export let onContinue: (() => void) | undefined = undefined;
    export let onFinish: (() => void) | undefined = undefined;
</script>

<div class="early-finish" role="dialog" aria-modal="true" aria-labelledby="early-finish-title" data-tauri-drag-region="deep">
    <section class="early-finish__panel" use:WindowPresenter.present={{ mode: "panel", position, alwaysOnTop }}>
        <span class="early-finish__icon"><GrassIcon size={20} color="#7de485" /></span>
        <p class="early-finish__eyebrow">Workday</p>
        <h2 id="early-finish-title" class="early-finish__title">{message}</h2>
        <p class="early-finish__description">You still have time left. Do you want to leave early?</p>
        <div class="early-finish__actions">
            <button class="early-finish__button early-finish__button--secondary" type="button" onclick={onContinue}>
                Continue workday
            </button>
            <button class="early-finish__button" type="button" onclick={onFinish}>
                Finish workday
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
        background: #27272a;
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
        color: #86efac;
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
        color: #a1a1aa;
        font-size: 0.875rem;
        line-height: 1.4;
    }

    .early-finish__actions {
        display: flex;
        justify-content: flex-end;
        gap: 12px;
        margin-top: 24px;
    }

    .early-finish__button {
        border: 1px solid #86efac;
        border-radius: 6px;
        background: #86efac;
        color: #14532d;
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
        border-color: #52525b;
        background: transparent;
        color: #f4f4f5;
        transition: background-color 0.15s ease, border-color 0.15s ease;
    }

    .early-finish__button--secondary:hover {
        background: rgba(255, 255, 255, 0.08);
        border-color: #71717a;
    }

    .early-finish__button--secondary:active {
        background: rgba(255, 255, 255, 0.12);
    }
</style>
