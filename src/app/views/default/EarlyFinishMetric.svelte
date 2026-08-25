<script lang="ts">
    export let label = "";
    export let value = "";
    export let suffix = "";
    export let emphasized = false;
</script>

<div class="early-finish-metric" class:early-finish-metric--emphasized={emphasized}>
    <span class="early-finish-metric__label">{label}</span>
    <strong class="early-finish-metric__value" class:early-finish-metric__value--with-suffix={suffix}>
        <span class="early-finish-metric__primary">{value}</span>
        {#if suffix}
            <span class="early-finish-metric__suffix">{suffix}</span>
        {/if}
    </strong>
</div>

<style>
    .early-finish-metric {
        border: 1px solid color-mix(in srgb, var(--early-finish-border-color) 70%, transparent);
        border-radius: 8px;
        padding: 11px 12px;
    }

    .early-finish-metric--emphasized {
        border-color: color-mix(in srgb, var(--early-finish-border-color) 80%, transparent);
    }

    .early-finish-metric__label {
        display: block;
        color: var(--early-finish-muted-text-color);
        font-size: 0.75rem;
        font-weight: 700;
        text-transform: uppercase;
    }

    .early-finish-metric__value {
        display: flex;
        flex-wrap: wrap;
        gap: 0.35em;
        margin-top: 4px;
        color: var(--early-finish-text-color);
        font-size: 1rem;
        line-height: 1.25;
        overflow-wrap: anywhere;
    }

    .early-finish-metric__value--with-suffix {
        font-variant-numeric: tabular-nums;
    }

    .early-finish-metric__value--with-suffix .early-finish-metric__primary {
        flex: 0 0 8ch;
    }

    .early-finish-metric__suffix {
        color: var(--early-finish-muted-text-color);
    }
</style>
