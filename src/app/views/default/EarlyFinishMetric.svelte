<script lang="ts">
    export let label = "";
    export let value = "";
    export let emphasized = false;
</script>

<div class="early-finish-metric" class:early-finish-metric--emphasized={emphasized}>
    <span class="early-finish-metric__label">{label}</span>
    <strong class="early-finish-metric__value">{value}</strong>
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
        display: block;
        margin-top: 4px;
        color: var(--early-finish-text-color);
        font-size: 1rem;
        line-height: 1.25;
        overflow-wrap: anywhere;
    }
</style>
