<script lang="ts">
    import { onDestroy, tick } from "svelte";
    import { WindowPresenter } from "../../desktop/WindowPresenter";
    import { SetupInputParser } from "../../modules/workday/SetupInputParser";
    import GrassIcon from "../../components/GrassIcon.svelte";
    import Tooltip from "./Tooltip.svelte";
    import WalkthroughView from "./WalkthroughView.svelte";
    import { DEFAULT_THEME, type ThemeConfig } from "../../config";
    import { translations as appTranslations, type AppTranslations } from "../../i18n/translations";
    import settingsIconUrl from "../../../../images/settings_24dp_FFF_FILL0_wght400_GRAD0_opsz24.svg?url";

    export let startTime = "";
    export let duration = "";
    export let error = "";
    export let dayOff = false;
    export let disabled = false;
    export let updateVersion: string | null = null;
    export let updating = false;
    export let updateFailed = false;
    export let theme: ThemeConfig = DEFAULT_THEME;
    export let position = "center";
    export let alwaysOnTop = false;
    export let milkyGlass = false;
    export let translations: AppTranslations["setup"] = appTranslations.en.setup;
    export let showWalkthrough = false;
    export let onStart: ((input: { startTime: string; duration: string }) => void) | undefined = undefined;
    export let onDateChange: ((now: Date) => void) | undefined = undefined;
    export let onClose: (() => void) | undefined = undefined;
    export let onOpenSettings: (() => void) | undefined = undefined;
    export let onToggleWalkthrough: (() => Promise<void>) | undefined = undefined;
    export let onInstallUpdate: (() => void) | undefined = undefined;
    export let updateInSettings = false;
    export let onPostponeUpdate: (() => void) | undefined = undefined;

    type StartMode = "current" | "custom";
    const durationUnits = ["hours", "minutes", "seconds"] as const;

    let mode: StartMode = startTime ? "custom" : "current";
    let draftCustomTime = startTime || SetupInputParser.formatClockTime(new Date());
    let draftDuration = durationFields(duration);
    let guideToggle: HTMLButtonElement;

    // Props arrive asynchronously (config-derived defaults load after mount), so
    // re-seed the drafts whenever an incoming value changes. Tracking the last
    // prop values keeps user edits from being clobbered on unrelated re-renders.
    let lastStartTime = startTime;
    let lastDuration = duration;

    $: if (startTime !== lastStartTime) {
        lastStartTime = startTime;
        mode = startTime ? "custom" : "current";
        draftCustomTime = startTime || SetupInputParser.formatClockTime(new Date());
    }

    $: if (duration !== lastDuration) {
        lastDuration = duration;
        draftDuration = durationFields(duration);
    }

    // Live clock so the "current time" end preview stays accurate while the window
    // sits open. The authoritative start time is captured on submit, not here.
    let now = new Date();
    const clock = setInterval(() => {
        const next = new Date();
        const dateChanged = now.toDateString() !== next.toDateString();
        now = next;
        if (dateChanged) onDateChange?.(now);
    }, 1000);
    onDestroy(() => clearInterval(clock));

    $: durationText = durationUnits.map((unit) => String(draftDuration[unit] ?? 0).padStart(2, "0")).join(":");
    $: endPreview = computeEndPreview(mode, draftCustomTime, durationText, now);

    function durationFields(value: string): Record<(typeof durationUnits)[number], number | undefined> {
        const [hours, minutes, seconds] = value ? value.split(":").map(Number) : [];
        return { hours, minutes, seconds };
    }

    function computeEndPreview(
        startMode: StartMode,
        customTime: string,
        durationText: string,
        currentTime: Date,
    ): string {
        const durationSeconds = SetupInputParser.parseDurationSeconds(durationText);
        const start = startMode === "current"
            ? currentTime
            : SetupInputParser.parseStartTime(customTime, currentTime);

        if (durationSeconds === null || !start) {
            return "";
        }

        const end = new Date(start.getTime() + durationSeconds * 1000);
        const crossesMidnight =
            start.getFullYear() !== end.getFullYear() ||
            start.getMonth() !== end.getMonth() ||
            start.getDate() !== end.getDate();
        const suffix = crossesMidnight
            ? ` (${end.toLocaleDateString(translations.dateLocale, { month: "short", day: "numeric" })})`
            : "";

        return `${SetupInputParser.formatClockTime(end)}${suffix}`;
    }

    function startWorkday(): void {
        onStart?.({ startTime: mode === "current" ? "" : draftCustomTime, duration: durationText });
    }

    async function toggleWalkthrough(): Promise<void> {
        await onToggleWalkthrough?.();
        await tick();
        guideToggle?.focus();
    }
</script>

<svelte:window onkeydown={(event) => {
    if (event.key === "Escape" && showWalkthrough && !disabled) void toggleWalkthrough();
}} />

<main class="setup" data-tauri-drag-region="deep">
    {#snippet setupFields()}
        <h1 id="setup-title" class="setup__title" class:setup__title--guided={showWalkthrough}>{translations.title}</h1>
        {#if !showWalkthrough}
            <p class="setup__description">{translations.description}</p>
        {/if}

        {#if error}
            <p class="setup__error">{error}</p>
        {/if}

        {#if updateVersion}
            <section class="setup__update" aria-labelledby="setup-update-title">
                <h2 id="setup-update-title" class="setup__update-title">{translations.updateAvailable.replace("{version}", updateVersion)}</h2>
                {#if updating}
                    <p class="setup__update-text" role="status">{translations.installingUpdate}</p>
                {:else}
                    <p class="setup__update-text">
                        {#if onInstallUpdate}
                            {translations.updateDescription}
                        {:else if updateInSettings}
                            {translations.updateInSettings}
                        {:else}
                            {translations.manualUpdateDescription}
                        {/if}
                    </p>
                    {#if updateFailed}
                        <p class="setup__update-text" role="alert">{translations.updateFailed}</p>
                    {/if}
                    <div class="setup__update-actions">
                        <button class="setup__button setup__button--secondary" type="button" disabled={disabled} onclick={onPostponeUpdate}>
                            {translations.postponeUpdate}
                        </button>
                        {#if onInstallUpdate}
                            <button class="setup__button" type="button" disabled={disabled} onclick={onInstallUpdate}>
                                {translations.installUpdate}
                            </button>
                        {/if}
                    </div>
                {/if}
            </section>
        {/if}

        <div class="setup__fields">
            {#if dayOff}
                <p class="setup__summary">{translations.dayOff}</p>
            {/if}
            <div class="setup__field">
                <span id="setup-start-time-label" class="setup__label">{translations.startTimeLabel}</span>
                <div class="setup__segment" role="radiogroup" aria-labelledby="setup-start-time-label">
                    <button
                        type="button"
                        class="setup__segment-option"
                        class:setup__segment-option--active={mode === "current"}
                        role="radio"
                        aria-checked={mode === "current"}
                        disabled={disabled}
                        onclick={() => (mode = "current")}
                    >
                        {translations.currentTimeOption}
                    </button>
                    <button
                        type="button"
                        class="setup__segment-option"
                        class:setup__segment-option--active={mode === "custom"}
                        role="radio"
                        aria-checked={mode === "custom"}
                        disabled={disabled}
                        onclick={() => (mode = "custom")}
                    >
                        {translations.chooseStartTime}
                    </button>
                </div>
                {#if mode === "custom"}
                    <label class="setup__label" for="setup-chosen-start-time">{translations.chosenStartTime}</label>
                    <input
                        id="setup-chosen-start-time"
                        class="setup__input"
                        type="time"
                        bind:value={draftCustomTime}
                        aria-describedby="setup-chosen-start-hint"
                        required
                        disabled={disabled}
                    />
                    <p id="setup-chosen-start-hint" class="setup__hint">{translations.chosenStartTimeHelp}</p>
                {/if}
            </div>

            <div
                class="setup__field"
                role="group"
                aria-labelledby="setup-work-duration-label"
                aria-describedby={showWalkthrough ? "setup-duration-hint" : undefined}
            >
                <span class="setup__label-row">
                    <span id="setup-work-duration-label" class="setup__label">{translations.workDurationLabel}</span>
                    {#if !showWalkthrough}
                        <Tooltip
                            id="setup-work-duration-tooltip"
                            label={translations.workDurationTooltipLabel}
                            text={translations.workDurationHelp}
                        />
                    {/if}
                </span>
                <div class="setup__duration-fields">
                    {#each durationUnits as unit}
                        <label class="setup__duration-unit">
                            {translations.durationUnits[unit]}
                            <input
                                class="setup__input setup__input--duration"
                                type="number"
                                min="0"
                                max={unit === "hours" ? undefined : 59}
                                inputmode="numeric"
                                placeholder="0"
                                bind:value={draftDuration[unit]}
                                {disabled}
                            />
                        </label>
                    {/each}
                </div>
                {#if showWalkthrough}
                    <p id="setup-duration-hint" class="setup__hint">{translations.workDurationHelp}</p>
                {/if}
            </div>

            {#if endPreview}
                <p class="setup__summary">{translations.sessionEndsAt} <strong>{endPreview}</strong></p>
            {/if}
        </div>

        <div class="setup__actions">
            <button class="setup__button setup__button--secondary" type="button" disabled={!onClose} onclick={onClose}>
                {translations.closeButton}
            </button>
            <button class="setup__button setup__button--start" type="submit" disabled={disabled}>{translations.startButton}</button>
        </div>
    {/snippet}

    {#key showWalkthrough}
        <form
            class="setup__panel"
            class:setup__panel--guided={showWalkthrough}
            use:WindowPresenter.present={{ mode: "panel", position, alwaysOnTop, milkyGlass }}
            style:--setup-background-color={theme.backgroundColor}
            style:--setup-text-color={theme.textColor}
            style:--setup-muted-text-color={theme.mutedTextColor}
            style:--setup-primary-color={theme.primaryColor}
            style:--setup-primary-text-color={theme.primaryTextColor}
            style:--setup-border-color={theme.borderColor}
            style:--setup-input-background-color={theme.inputBackgroundColor}
            style:--setup-danger-color={theme.dangerColor}
            aria-labelledby="setup-title"
            onsubmit={(event) => {
                event.preventDefault();
                startWorkday();
            }}
        >
            <div class="setup__header">
                <p class="setup__eyebrow"><GrassIcon size={14} color={theme.primaryColor} />touchgrass</p>
                <div class="setup__tools">
                    {#if onToggleWalkthrough}
                        <button
                            class="setup__walkthrough-button"
                            type="button"
                            bind:this={guideToggle}
                            aria-expanded={showWalkthrough}
                            aria-controls={showWalkthrough ? "workday-guide" : undefined}
                            {disabled}
                            onclick={toggleWalkthrough}
                        >
                            {showWalkthrough ? translations.walkthrough.hide : translations.walkthrough.open}
                        </button>
                    {/if}
                    <button
                        class="setup__icon-button"
                        type="button"
                        aria-label={translations.settingsLabel}
                        title={translations.settingsLabel}
                        disabled={disabled || !onOpenSettings}
                        onclick={onOpenSettings}
                    >
                        <span
                            class="setup__settings-icon"
                            style={`--setup-settings-icon: url("${settingsIconUrl}")`}
                            aria-hidden="true"
                        ></span>
                    </button>
                </div>
            </div>
            {#if showWalkthrough}
                <div class="setup__guided-content">
                    <div>{@render setupFields()}</div>
                    <WalkthroughView {theme} translations={translations.walkthrough} />
                </div>
            {:else}
                {@render setupFields()}
            {/if}
        </form>
    {/key}
</main>

<style>
    .setup {
        /* Transparent passthrough; the card below is the visible panel and the
           window is sized to it by the fitWindow action. */
        display: grid;
        place-items: center;
        background: transparent;
    }

    .setup__panel {
        width: 340px;
        border-radius: 12px;
        background: var(--setup-background-color);
        color: var(--setup-text-color);
        padding: 24px;
    }

    .setup__panel--guided {
        width: 650px;
        border: 1px solid color-mix(in srgb, var(--setup-border-color) 72%, transparent);
        border-radius: 18px;
        background:
            radial-gradient(ellipse at top left, color-mix(in srgb, var(--setup-primary-color) 9%, transparent), transparent 58%),
            var(--setup-background-color);
    }

    .setup__guided-content {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        align-items: start;
        gap: 20px;
        margin-top: 20px;
    }

    .setup__header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin: 0 0 8px;
    }

    .setup__tools {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .setup__eyebrow {
        display: flex;
        align-items: center;
        gap: 6px;
        margin: 0;
        color: var(--setup-primary-color);
        font-size: 0.8rem;
        font-weight: 700;
        text-transform: uppercase;
    }

    .setup__icon-button {
        display: grid;
        place-items: center;
        width: 32px;
        height: 32px;
        border: 1px solid var(--setup-border-color);
        border-radius: 6px;
        background: transparent;
        color: var(--setup-muted-text-color);
        padding: 0;
        cursor: pointer;
        transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
    }

    .setup__icon-button:hover:not(:disabled) {
        border-color: color-mix(in srgb, var(--setup-border-color) 70%, var(--setup-text-color));
        background: color-mix(in srgb, var(--setup-text-color) 10%, transparent);
        color: var(--setup-text-color);
    }

    .setup__icon-button:active:not(:disabled) {
        background: color-mix(in srgb, var(--setup-text-color) 14%, transparent);
    }

    .setup__icon-button:focus-visible {
        border-color: var(--setup-primary-color);
        outline: 2px solid color-mix(in srgb, var(--setup-primary-color) 28%, transparent);
        outline-offset: 1px;
    }

    .setup__icon-button:disabled {
        cursor: default;
        opacity: 0.6;
    }

    .setup__settings-icon {
        width: 18px;
        height: 18px;
        background: currentColor;
        mask: var(--setup-settings-icon) center / contain no-repeat;
        -webkit-mask: var(--setup-settings-icon) center / contain no-repeat;
    }

    .setup__title {
        margin: 0 0 8px;
        font-size: 1.4rem;
        font-weight: 700;
    }

    .setup__title--guided {
        margin-bottom: 20px;
        font-size: 1.65rem;
        letter-spacing: -0.035em;
    }

    .setup__description {
        margin: 0 0 24px;
        color: var(--setup-muted-text-color);
        font-size: 0.92rem;
        line-height: 1.4;
    }

    .setup__walkthrough-button {
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: var(--setup-muted-text-color);
        padding: 7px 8px;
        font-size: 0.85rem;
    }

    .setup__walkthrough-button:hover:not(:disabled) {
        background: color-mix(in srgb, var(--setup-text-color) 8%, transparent);
        color: var(--setup-text-color);
    }

    .setup__walkthrough-button:focus-visible {
        outline: 2px solid var(--setup-primary-color);
        outline-offset: 2px;
    }

    .setup__hint {
        margin: 0;
        color: var(--setup-muted-text-color);
        font-size: 0.84rem;
    }

    .setup__error {
        margin: 0 0 20px;
        color: var(--setup-danger-color);
        font-size: 0.9rem;
        line-height: 1.4;
    }

    .setup__update {
        display: grid;
        gap: 8px;
        margin-bottom: 20px;
        padding: 12px;
        border: 1px solid var(--setup-border-color);
        border-radius: 6px;
    }

    .setup__update-title,
    .setup__update-text {
        margin: 0;
        font-size: 0.9rem;
    }

    .setup__update-actions {
        display: flex;
        justify-content: flex-end;
        flex-wrap: wrap;
        gap: 6px;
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
        color: var(--setup-muted-text-color);
        font-size: 0.9rem;
    }

    .setup__label-row {
        display: flex;
        align-items: center;
        gap: 6px;
        width: fit-content;
    }

    .setup__duration-fields {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 8px;
    }

    .setup__duration-unit {
        display: grid;
        gap: 4px;
        color: var(--setup-muted-text-color);
        font-size: 0.8rem;
    }

    .setup__input--duration {
        appearance: textfield;
        font-size: 1rem;
    }

    .setup__input--duration::-webkit-inner-spin-button,
    .setup__input--duration::-webkit-outer-spin-button {
        appearance: none;
        margin: 0;
    }

    .setup__input {
        width: 100%;
        border: 1px solid var(--setup-border-color);
        border-radius: 6px;
        background: var(--setup-input-background-color);
        color: var(--setup-text-color);
        padding: 10px 12px;
        font-variant-numeric: tabular-nums;
    }

    .setup__segment {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px;
        padding: 4px;
        border: 1px solid var(--setup-border-color);
        border-radius: 6px;
        background: var(--setup-input-background-color);
    }

    .setup__segment-option {
        border: 1px solid transparent;
        border-radius: 4px;
        background: transparent;
        color: var(--setup-muted-text-color);
        padding: 8px 4px;
        font-size: 0.86rem;
        font-weight: 600;
        cursor: pointer;
        transition: background-color 0.15s ease, color 0.15s ease;
    }

    .setup__segment-option:not(.setup__segment-option--active):hover:not(:disabled) {
        background: color-mix(in srgb, var(--setup-text-color) 8%, transparent);
        color: var(--setup-text-color);
    }

    .setup__segment-option--active {
        border-color: var(--setup-primary-color);
        background: color-mix(in srgb, var(--setup-primary-color) 18%, transparent);
        color: var(--setup-text-color);
    }

    .setup__segment-option:disabled {
        cursor: default;
        opacity: 0.6;
    }

    .setup__summary {
        margin: 0;
        color: var(--setup-muted-text-color);
        font-size: 0.9rem;
    }

    .setup__summary strong {
        color: var(--setup-text-color);
        font-variant-numeric: tabular-nums;
    }

    .setup__input:focus {
        border-color: var(--setup-primary-color);
        outline: 2px solid color-mix(in srgb, var(--setup-primary-color) 28%, transparent);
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
        border: 1px solid var(--setup-primary-color);
        border-radius: 6px;
        background: var(--setup-primary-color);
        color: var(--setup-primary-text-color);
        padding: 9px 14px;
        font-weight: 700;
        transition: filter 0.15s ease;
    }

    .setup__button--start {
        min-width: 90px;
        border-color: transparent;
        background: color-mix(in srgb, var(--setup-primary-color) 76%, var(--setup-text-color));
    }

    .setup__button:not(.setup__button--secondary):hover:not(:disabled) {
        filter: brightness(0.9);
    }

    .setup__button:not(.setup__button--secondary):active:not(:disabled) {
        filter: brightness(0.8);
    }

    .setup__button--secondary {
        border-color: var(--setup-border-color);
        background: transparent;
        color: var(--setup-text-color);
        transition: background-color 0.15s ease, border-color 0.15s ease;
    }

    .setup__button--secondary:hover:not(:disabled) {
        background: color-mix(in srgb, var(--setup-text-color) 10%, transparent);
        border-color: color-mix(in srgb, var(--setup-border-color) 70%, var(--setup-text-color));
    }

    .setup__button--secondary:active:not(:disabled) {
        background: color-mix(in srgb, var(--setup-text-color) 14%, transparent);
    }
</style>
