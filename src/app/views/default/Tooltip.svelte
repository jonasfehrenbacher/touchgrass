<script lang="ts">
    import { tick } from "svelte";

    export let id: string;
    export let label: string;
    export let text: string;

    let triggerElement: HTMLButtonElement;
    let contentElement: HTMLSpanElement;
    let tooltipLeft = "0px";
    let tooltipTop = "24px";
    let tooltipMaxHeight = "none";

    function clamp(value: number, min: number, max: number): number {
        return Math.min(Math.max(value, min), max);
    }

    async function updatePlacement(): Promise<void> {
        const edgeGap = 12;

        tooltipMaxHeight = `${Math.max(48, window.innerHeight - edgeGap * 2)}px`;
        await tick();

        const triggerRect = triggerElement?.getBoundingClientRect();
        const contentRect = contentElement?.getBoundingClientRect();

        if (!triggerRect || !contentRect) {
            return;
        }

        const triggerGap = 8;
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        const contentWidth = contentRect.width;
        const contentHeight = contentRect.height;
        const centeredLeft = triggerRect.left + triggerRect.width / 2 - contentWidth / 2;
        const clampedLeft = clamp(centeredLeft, edgeGap, viewportWidth - contentWidth - edgeGap);
        const hasTopSpace = triggerRect.top - triggerGap - contentHeight >= edgeGap;
        const preferredTop = hasTopSpace
            ? triggerRect.top - triggerGap - contentHeight
            : triggerRect.bottom + triggerGap;
        const clampedTop = clamp(preferredTop, edgeGap, viewportHeight - contentHeight - edgeGap);

        tooltipLeft = `${Math.round(clampedLeft)}px`;
        tooltipTop = `${Math.round(clampedTop)}px`;
    }
</script>

<button
    bind:this={triggerElement}
    type="button"
    class="tooltip"
    aria-label={label}
    aria-describedby={id}
    onmouseenter={updatePlacement}
    onfocus={updatePlacement}
    onclick={updatePlacement}
>
    <span class="tooltip__icon" aria-hidden="true">?</span>
    <span
        bind:this={contentElement}
        id={id}
        class="tooltip__content"
        role="tooltip"
        style:--tooltip-left={tooltipLeft}
        style:--tooltip-top={tooltipTop}
        style:--tooltip-max-height={tooltipMaxHeight}
    >
        {text}
    </span>
</button>

<style>
    .tooltip {
        position: relative;
        display: inline-grid;
        place-items: center;
        width: 16px;
        height: 16px;
        border: 1px solid var(--tooltip-border-color, var(--setup-border-color));
        border-radius: 50%;
        background: transparent;
        color: var(--tooltip-muted-text-color, var(--setup-muted-text-color));
        cursor: help;
        font-size: 0.7rem;
        font-weight: 700;
        font-family: inherit;
        line-height: 1;
        padding: 0;
    }

    .tooltip:focus-visible {
        border-color: var(--tooltip-primary-color, var(--setup-primary-color));
        outline: 2px solid color-mix(in srgb, var(--tooltip-primary-color, var(--setup-primary-color)) 28%, transparent);
        outline-offset: 2px;
    }

    .tooltip__content {
        position: fixed;
        display: none;
        z-index: 1;
        top: var(--tooltip-top);
        left: var(--tooltip-left);
        width: min(240px, calc(100vw - 48px));
        max-height: var(--tooltip-max-height);
        border: 1px solid var(--tooltip-border-color, var(--setup-border-color));
        border-radius: 6px;
        background: var(--tooltip-background-color, var(--setup-input-background-color));
        color: var(--tooltip-text-color, var(--setup-text-color));
        padding: 8px 10px;
        box-shadow: 0 12px 28px rgba(0, 0, 0, 0.24);
        font-size: 0.78rem;
        font-weight: 500;
        line-height: 1.35;
        opacity: 0;
        pointer-events: none;
        overflow: auto;
        text-align: left;
        visibility: hidden;
    }

    .tooltip:hover .tooltip__content,
    .tooltip:focus .tooltip__content,
    .tooltip:focus-within .tooltip__content {
        display: block;
        opacity: 1;
        visibility: visible;
    }
</style>
