<script lang="ts">
    export let icon: "config" | "log";
    export let label: string;
    export let disabled = false;
    export let onClick: (() => void | Promise<void>) | undefined = undefined;

    function handleClick(): void {
        if (disabled || !onClick) {
            return;
        }

        void onClick();
    }
</script>

<button
    class="icon-action-button"
    type="button"
    aria-label={label}
    title={label}
    disabled={disabled || !onClick}
    onclick={handleClick}
>
    {#if icon === "log"}
        <svg class="icon-action-button__icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 3h7l4 4v14H7z" />
            <path d="M14 3v5h4" />
            <path d="M10 12h5" />
            <path d="M10 16h4" />
        </svg>
    {:else}
        <svg class="icon-action-button__icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 8.5a3.5 3.5 0 1 1 0 7a3.5 3.5 0 0 1 0-7z" />
            <path d="M19.4 15a8 8 0 0 0 .1-1l2-1.5l-2-3.5l-2.4 1a7 7 0 0 0-1.7-1l-.3-2.6h-4l-.4 2.6a7 7 0 0 0-1.7 1L6.6 9l-2 3.5l2 1.5a8 8 0 0 0 0 2l-2 1.5l2 3.5l2.4-1a7 7 0 0 0 1.7 1l.4 2.6h4l.3-2.6a7 7 0 0 0 1.7-1l2.4 1l2-3.5z" />
        </svg>
    {/if}
</button>

<style>
    .icon-action-button {
        display: inline-grid;
        place-items: center;
        width: 34px;
        height: 34px;
        border: 1px solid var(--icon-action-button-border-color, #52525b);
        border-radius: 6px;
        background: var(--icon-action-button-background-color, #18181b);
        color: var(--icon-action-button-color, #e4e4e7);
        cursor: pointer;
        padding: 0;
        transition:
            background-color 0.15s ease,
            border-color 0.15s ease,
            color 0.15s ease,
            filter 0.15s ease;
    }

    .icon-action-button:hover:not(:disabled) {
        border-color: var(--icon-action-button-hover-border-color, #71717a);
        background: var(--icon-action-button-hover-background-color, #3f3f46);
        color: var(--icon-action-button-hover-color, #fafafa);
    }

    .icon-action-button:active:not(:disabled) {
        filter: brightness(0.9);
    }

    .icon-action-button:focus-visible {
        outline: 2px solid var(--icon-action-button-focus-color, #fca5a5);
        outline-offset: 2px;
    }

    .icon-action-button:disabled {
        cursor: not-allowed;
        opacity: 0.55;
    }

    .icon-action-button__icon {
        width: 18px;
        height: 18px;
        fill: none;
        stroke: currentColor;
        stroke-linecap: round;
        stroke-linejoin: round;
        stroke-width: 1.8;
    }
</style>
