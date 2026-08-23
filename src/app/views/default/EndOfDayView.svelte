<script lang="ts">
    export let message = "";
    export let onDismiss: (() => void) | undefined = undefined;
    export let onFinish: (() => void) | undefined = undefined;
</script>

<div class="end-of-day" role="dialog" aria-modal="true" aria-labelledby="end-of-day-title">
    <section class="end-of-day__panel">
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
        position: fixed;
        inset: 0;
        display: grid;
        place-items: center;
        background: rgba(24, 24, 27, 0.72);
        padding: 24px;
    }

    .end-of-day__panel {
        width: min(100%, 360px);
        border: 1px solid #52525b;
        border-radius: 8px;
        background: #27272a;
        padding: 24px;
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
    }

    .end-of-day__button--secondary {
        border-color: #52525b;
        background: transparent;
        color: #f4f4f5;
    }
</style>
