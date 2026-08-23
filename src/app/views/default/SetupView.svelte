<script lang="ts">
    export let startTime = "";
    export let duration = "";
    export let error = "";
    export let disabled = false;
    export let onStart: ((input: { startTime: string; duration: string }) => void) | undefined = undefined;
    export let onClose: (() => void) | undefined = undefined;

    let draftStartTime = startTime;
    let draftDuration = duration;

    // Props arrive asynchronously (config-derived defaults load after mount), so
    // re-seed the drafts whenever an incoming value changes. Tracking the last
    // prop values keeps user edits from being clobbered on unrelated re-renders.
    let lastStartTime = startTime;
    let lastDuration = duration;

    $: if (startTime !== lastStartTime) {
        lastStartTime = startTime;
        draftStartTime = startTime;
    }

    $: if (duration !== lastDuration) {
        lastDuration = duration;
        draftDuration = duration;
    }

    function startWorkday(): void {
        onStart?.({ startTime: draftStartTime, duration: draftDuration });
    }
</script>

<main class="setup">
    <form class="setup__panel" aria-labelledby="setup-title" onsubmit={(event) => {
        event.preventDefault();
        startWorkday();
    }}>
        <p class="setup__eyebrow">touchgrass</p>
        <h1 id="setup-title" class="setup__title">Start your workday</h1>

        {#if error}
            <p class="setup__error">{error}</p>
        {/if}

        <div class="setup__fields">
            <label class="setup__field">
                <span class="setup__label">Start time</span>
                <input class="setup__input" type="time" bind:value={draftStartTime} required disabled={disabled} />
            </label>

            <label class="setup__field">
                <span class="setup__label">Work duration</span>
                <input
                    class="setup__input"
                    type="text"
                    bind:value={draftDuration}
                    placeholder="HH:MM"
                    inputmode="numeric"
                    disabled={disabled}
                    required
                />
            </label>
        </div>

        <div class="setup__actions">
            <button class="setup__button setup__button--secondary" type="button" onclick={onClose}>
                Close
            </button>
            <button class="setup__button" type="submit" disabled={disabled}>Start</button>
        </div>
    </form>
</main>

<style>
    .setup {
        display: grid;
        min-height: 100vh;
        place-items: center;
        padding: 24px;
    }

    .setup__panel {
        width: min(100%, 340px);
        border: 1px solid #3f3f46;
        border-radius: 8px;
        background: #27272a;
        padding: 24px;
    }

    .setup__eyebrow {
        margin: 0 0 8px;
        color: #86efac;
        font-size: 0.8rem;
        font-weight: 700;
        text-transform: uppercase;
    }

    .setup__title {
        margin: 0 0 24px;
        font-size: 1.4rem;
        font-weight: 700;
    }

    .setup__error {
        margin: 0 0 20px;
        color: #fecaca;
        font-size: 0.9rem;
        line-height: 1.4;
    }

    .setup__fields {
        display: grid;
        gap: 16px;
    }

    .setup__field {
        display: grid;
        gap: 8px;
    }

    .setup__label {
        color: #d1d5db;
        font-size: 0.9rem;
    }

    .setup__input {
        width: 100%;
        border: 1px solid #52525b;
        border-radius: 6px;
        background: #18181b;
        color: #fafafa;
        padding: 10px 12px;
        font-variant-numeric: tabular-nums;
    }

    .setup__input:focus {
        border-color: #86efac;
        outline: 2px solid rgba(134, 239, 172, 0.24);
        outline-offset: 1px;
    }

    .setup__actions {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 12px;
        margin-top: 24px;
    }

    .setup__button {
        border: 1px solid #86efac;
        border-radius: 6px;
        background: #86efac;
        color: #14532d;
        padding: 9px 14px;
        font-weight: 700;
    }

    .setup__button--secondary {
        border-color: #52525b;
        background: transparent;
        color: #f4f4f5;
    }
</style>
