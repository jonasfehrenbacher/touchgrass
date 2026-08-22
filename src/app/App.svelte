<script lang="ts">
    import { onMount } from "svelte";
    import { loadConfig, type AppConfig } from "./config";
    import { LocalTimeFormatter } from "../core/time/LocalTimeFormatter";

    const localTimeFormatter = new LocalTimeFormatter();
    const defaultStartTime = localTimeFormatter.format(new Date());

    let config: AppConfig | null = null;
    let configError = "";

    onMount(async () => {
        try {
            config = await loadConfig();
        } catch (error) {
            configError = error instanceof Error ? error.message : String(error);
        }
    });

    function formatDuration(config: AppConfig | null): string {
        function padTimePart(value: number): string {
            return value.toString().padStart(2, "0");
        }

        if (!config) {
            return "--:--";
        }

        const totalSeconds = config.workday.defaultDurationSeconds;
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = Math.floor(totalSeconds % 60);
        const hoursAndMinutes = `${padTimePart(hours)}:${padTimePart(minutes)}`;

        return seconds === 0
            ? hoursAndMinutes
            : `${hoursAndMinutes}:${padTimePart(seconds)}`;
    }
</script>

<main class="setup">
    <section class="setup__panel" aria-labelledby="setup-title">
        <p class="setup__eyebrow">touchgrass</p>
        <h1 id="setup-title" class="setup__title">Start your workday</h1>
        {#if configError}
            <p class="setup__error">Configuration error: {configError}</p>
        {/if}
        <dl class="setup__defaults">
            <div class="setup__default-row">
                <dt class="setup__default-label">Start time</dt>
                <dd class="setup__default-value">{defaultStartTime}</dd>
            </div>
            <div class="setup__default-row">
                <dt class="setup__default-label">Work duration</dt>
                <dd class="setup__default-value">{formatDuration(config)}</dd>
            </div>
        </dl>
    </section>
</main>
