<script lang="ts">
    import { GrassBorderGeneratorFactory } from "../../desktop/generators/GrassBorderGeneratorFactory";
    import GrassIcon from "../../components/GrassIcon.svelte";
    import type { GrassBorderEdge, GrassBorderGenerationPattern } from "../../config";

    export let progressRatio = 0;
    export let borders: GrassBorderEdge[] = ["left", "top", "right", "bottom"];
    export let iconColor = "currentColor";
    export let iconSize = 32;
    export let maxIcons = 96;
    export let generationPattern: GrassBorderGenerationPattern = "ordered";
    export let generationSeed = 0;
    export let fadeIn = true;
    export let fadeInDurationMs = 600;

    let windowWidth = 0;
    let windowHeight = 0;

    $: slots = GrassBorderGeneratorFactory.create(generationPattern).generate({
        width: windowWidth,
        height: windowHeight,
        iconSize,
        borders,
        maxIcons,
        generationSeed,
    });
    $: visibleSlots = slots.slice(0, Math.round(slots.length * clamp(progressRatio)));

    function clamp(value: number): number {
        return Math.min(1, Math.max(0, value));
    }
</script>

<svelte:window bind:innerWidth={windowWidth} bind:innerHeight={windowHeight} />

<main class="grass-border" aria-hidden="true">
    {#each visibleSlots as slot (slot.id)}
        <div
            class={`grass-border__icon grass-border__icon--${slot.edge}`}
            style:--grass-border-x={`${slot.x}px`}
            style:--grass-border-y={`${slot.y}px`}
            style:--grass-border-rotation={`${slot.rotation}deg`}
            style:--grass-border-icon-size={`${iconSize}px`}
            style:--grass-border-fade-in-duration={`${fadeInDurationMs}ms`}
        >
            <div
                class="grass-border__sprite"
                class:grass-border__sprite--fade-in={fadeIn && fadeInDurationMs > 0}
            >
                <GrassIcon size={iconSize} color={iconColor} />
            </div>
        </div>
    {/each}
</main>

<style>
    .grass-border {
        position: fixed;
        inset: 0;
        overflow: hidden;
        pointer-events: none;
        background: transparent;
    }

    .grass-border__icon {
        position: absolute;
        left: var(--grass-border-x);
        top: var(--grass-border-y);
        display: grid;
        width: var(--grass-border-icon-size);
        height: var(--grass-border-icon-size);
        place-items: center;
        pointer-events: none;
        transform: translate(-50%, -50%) rotate(var(--grass-border-rotation));
    }

    .grass-border__sprite {
        display: grid;
        place-items: center;
        filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.25));
    }

    .grass-border__sprite--fade-in {
        animation: grass-border-fade-in var(--grass-border-fade-in-duration) ease-out both;
    }

    @keyframes grass-border-fade-in {
        from {
            opacity: 0;
            transform: translateY(4px) scale(0.82);
        }

        to {
            opacity: 1;
            transform: translateY(0) scale(1);
        }
    }
</style>
