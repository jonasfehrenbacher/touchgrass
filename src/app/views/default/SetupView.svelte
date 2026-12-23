<script lang="ts">
    import { onDestroy, tick } from "svelte";
    import { WindowPresenter } from "../../desktop/WindowPresenter";
    import type { WorkdayStartInput, WorkdayStartPreview } from "../../modules/workday";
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
    export let onStart: ((input: WorkdayStartInput) => void) | undefined = undefined;
    export let previewStart: (input: WorkdayStartInput, now: Date) => WorkdayStartPreview | null;
    export let onDateChange: ((now: Date) => void) | undefined = undefined;
    export let onClose: (() => void) | undefined = undefined;
    export let onOpenSettings: (() => void) | undefined = undefined;
    export let onToggleWalkthrough: (() => Promise<void>) | undefined = undefined;
    export let onInstallUpdate: (() => void) | undefined = undefined;
    export let updateInSettings = false;
    export let onPostponeUpdate: (() => void) | undefined = undefined;

    type StartMode = "current" | "custom";
    type DurationErrorReason = Exclude<keyof AppTranslations["setup"]["validation"], "startTime">;
    const durationUnits = ["hours", "minutes", "seconds"] as const;
    const maxHours = 24;
    const clockFormatter = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

    let mode: StartMode = startTime ? "custom" : "current";
    let draftCustomTime = startTime || SetupInputParser.formatClockTime(new Date());
    let draftDuration = durationFields(duration);
    let guideToggle: HTMLButtonElement;
    let invalidStartTime = false;
    let durationValidation: { field: string; reason: DurationErrorReason } | null = null;

    // Props arrive asynchronously (config-derived defaults load after mount), so
    // re-seed the drafts whenever an incoming value changes. Tracking the last
    // prop values keeps user edits from being clobbered on unrelated re-renders.
    let lastStartTime = startTime;
    let lastDuration = duration;

    $: if (startTime !== lastStartTime) {
        lastStartTime = startTime;
        mode = startTime ? "custom" : "current";
        draftCustomTime = startTime || SetupInputParser.formatClockTime(new Date());
        invalidStartTime = false;
    }

    $: if (duration !== lastDuration) {
        lastDuration = duration;
        draftDuration = durationFields(duration);
        durationValidation = null;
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

    $: startInput = {
        startTime: mode === "current" ? "" : draftCustomTime,
        duration: durationUnits.map((unit) => String(draftDuration[unit] ?? 0).padStart(2, "0")).join(":"),
    };
    $: startPreview = mode === "custom" && draftCustomTime === "" ? null : previewStart(startInput, now);
    $: finishDate = startPreview ? formatFinishDate(startPreview, translations.dateLocale) : "";
    $: scheduledTime = startPreview?.status === "waitingForStart" ? clockFormatter.format(startPreview.startTime) : "";
    $: startsInOvertime = startPreview?.status === "overtime";
    $: startError = invalidStartTime ? translations.validation.startTime : "";
    $: durationError = durationValidation
        ? translations.validation[durationValidation.reason].replace("{maxHours}", String(maxHours))
        : "";

    function durationFields(value: string): Record<(typeof durationUnits)[number], number | undefined> {
        const [hours, minutes, seconds] = value ? value.split(":").map(Number) : [];
        return { hours, minutes, seconds };
    }

    function formatFinishDate({ startTime, endTime }: WorkdayStartPreview, dateLocale: string): string {
        const crossesMidnight =
            startTime.getFullYear() !== endTime.getFullYear() ||
            startTime.getMonth() !== endTime.getMonth() ||
            startTime.getDate() !== endTime.getDate();
        return crossesMidnight
            ? endTime.toLocaleDateString(dateLocale, { month: "short", day: "numeric" })
            : "";
    }

    function validateDuration(form: HTMLFormElement): HTMLInputElement | null {
        const inputs = Array.from(form.querySelectorAll<HTMLInputElement>(".setup__input--duration"));
        const invalidInput = inputs.find((input) => !input.validity.valid);
        if (invalidInput) {
            durationValidation = {
                field: invalidInput.name,
                reason: invalidInput.name === "hours" ? "hours" : "minutesOrSeconds",
            };
            return invalidInput;
        }

        if (inputs.every((input) => input.value === "" || input.valueAsNumber === 0)) {
            durationValidation = { field: "hours", reason: "positiveDuration" };
            return inputs[0];
        }

        durationValidation = null;
        return null;
    }

    async function focusInvalidInput(input: HTMLInputElement): Promise<void> {
        await tick();
        input.focus();
    }

    function submitSetup(event: SubmitEvent): void {
        event.preventDefault();
        if (disabled) return;

        const form = event.currentTarget as HTMLFormElement;
        const invalidTimeInput = form.querySelector<HTMLInputElement>("#setup-chosen-start-time:invalid");
        invalidStartTime = invalidTimeInput !== null;
        const invalidDurationInput = validateDuration(form);
        const invalidInput = invalidTimeInput ?? invalidDurationInput;
        if (invalidInput) {
            void focusInvalidInput(invalidInput);
            return;
        }

        if (!previewStart(startInput, new Date())) {
            const hours = form.elements.namedItem("hours") as HTMLInputElement;
            durationValidation = { field: "hours", reason: "duration" };
            void focusInvalidInput(hours);
            return;
        }

        onStart?.(startInput);
    }

    function clearStartError(): void {
        invalidStartTime = false;
    }

    async function toggleWalkthrough(): Promise<void> {
        const focusedId = document.activeElement?.id;
        await onToggleWalkthrough?.();
        await tick();
        const previousFocus = focusedId ? document.getElementById(focusedId) : null;
        (previousFocus ?? guideToggle)?.focus();
    }
</script>

<svelte:window onkeydown={(event) => {
    const editingTime = event.target instanceof HTMLInputElement && event.target.type === "time";
    if (event.key === "Escape" && !event.defaultPrevented && !editingTime && showWalkthrough && !disabled) {
        void toggleWalkthrough();
    }
}} />

<main class="setup" data-tauri-drag-region="deep">
    {#snippet setupFields()}
        <h1 id="setup-title" class="setup__title">{translations.title}</h1>

        {#if error}
            <p class="setup__error" role="alert">{error}</p>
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
                <span class="setup__label-row">
                    <span id="setup-start-time-label" class="setup__label">{translations.startTimeLabel}</span>
                    {#if mode === "custom"}
                        <Tooltip
                            id="setup-chosen-start-hint"
                            label={translations.startTimeHelpLabel}
                            text={translations.chosenStartTimeHelp}
                        />
                    {/if}
                </span>
                <div class="setup__segment" role="radiogroup" aria-labelledby="setup-start-time-label">
                    <label class="setup__segment-option">
                        <input
                            id="setup-start-current"
                            class="setup__segment-radio"
                            type="radio"
                            name="start-mode"
                            value="current"
                            bind:group={mode}
                            data-screen-focus={mode === "current" ? "" : undefined}
                            {disabled}
                            onchange={clearStartError}
                        />
                        <span class="setup__segment-label">{translations.currentTimeOption}</span>
                    </label>
                    <label class="setup__segment-option">
                        <input
                            id="setup-start-custom"
                            class="setup__segment-radio"
                            type="radio"
                            name="start-mode"
                            value="custom"
                            bind:group={mode}
                            data-screen-focus={mode === "custom" ? "" : undefined}
                            {disabled}
                            onchange={clearStartError}
                        />
                        <span class="setup__segment-label">{translations.chooseStartTime}</span>
                    </label>
                </div>
                {#if mode === "custom"}
                    <input
                        id="setup-chosen-start-time"
                        class="setup__input"
                        type="time"
                        name="startTime"
                        bind:value={draftCustomTime}
                        aria-label={translations.chosenStartTime}
                        aria-describedby={startError ? "setup-chosen-start-error" : "setup-chosen-start-hint"}
                        aria-invalid={startError ? true : undefined}
                        oninput={clearStartError}
                        required
                        disabled={disabled}
                    />
                    {#if startError}
                        <p id="setup-chosen-start-error" class="setup__field-error" role="alert">{startError}</p>
                    {/if}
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
                        <label
                            class="setup__duration-unit"
                            class:setup__duration-unit--divided={unit !== "hours"}
                            class:setup__duration-unit--invalid={durationValidation?.field === unit}
                        >
                            {translations.durationUnits[unit]}
                            <input
                                id={`setup-duration-${unit}`}
                                class="setup__input setup__input--duration"
                                type="number"
                                name={unit}
                                min="0"
                                max={unit === "hours" ? maxHours : 59}
                                inputmode="numeric"
                                placeholder="0"
                                bind:value={draftDuration[unit]}
                                aria-invalid={durationValidation?.field === unit ? true : undefined}
                                aria-describedby={durationValidation?.field === unit ? "setup-duration-error" : undefined}
                                oninput={(event) => {
                                    if (event.currentTarget.form) validateDuration(event.currentTarget.form);
                                }}
                                {disabled}
                            />
                        </label>
                    {/each}
                </div>
                {#if durationError}
                    <p id="setup-duration-error" class="setup__field-error" role="alert">{durationError}</p>
                {/if}
                {#if showWalkthrough}
                    <p id="setup-duration-hint" class="setup__hint">{translations.workDurationHelp}</p>
                {/if}
            </div>

            {#if startPreview}
                <dl class="setup__preview">
                    {#if scheduledTime}
                        <div id="setup-start-notice" class="setup__preview-row">
                            <dt>{translations.scheduledStart}</dt>
                            <dd class="setup__preview-value">
                                <span class="setup__preview-date">{translations.today}</span>
                                <span class="setup__preview-time">{scheduledTime}</span>
                            </dd>
                        </div>
                    {/if}
                    <div class="setup__preview-row">
                        <dt>{translations.sessionEnds}</dt>
                        <dd class="setup__preview-value">
                            {#if finishDate}<span class="setup__preview-date">{finishDate}</span>{/if}
                            <span class="setup__preview-time">{clockFormatter.format(startPreview.endTime)}</span>
                        </dd>
                    </div>
                </dl>
                {#if startsInOvertime}
                    <p id="setup-start-notice" class="setup__hint">{translations.overtimeStartNotice}</p>
                {/if}
            {/if}
        </div>

        <div class="setup__actions">
            <button class="setup__close-button" type="button" disabled={!onClose} onclick={onClose}>
                {translations.closeButton}
            </button>
            <button
                id="setup-start-button"
                class="setup__button setup__button--start"
                type="submit"
                aria-describedby={scheduledTime || startsInOvertime ? "setup-start-notice" : undefined}
                {disabled}
            >
                {translations.startButton}
            </button>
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
            novalidate
            onsubmit={submitSetup}
        >
            <div class="setup__header">
                <div class="setup__brand"><GrassIcon size={14} />touchgrass</div>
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
                        id="setup-open-settings"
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
        border: 1px solid color-mix(in srgb, var(--setup-border-color) 60%, transparent);
        border-radius: 16px;
        background: var(--setup-background-color);
        color: var(--setup-text-color);
        padding: 18px 20px 20px;
    }

    .setup__panel--guided {
        width: 650px;
        background:
            radial-gradient(ellipse at top left, color-mix(in srgb, var(--setup-primary-color) 7%, transparent), transparent 58%),
            var(--setup-background-color);
    }

    .setup__guided-content {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        align-items: start;
        gap: 20px;
    }

    .setup__header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 12px;
    }

    .setup__tools {
        display: flex;
        align-items: center;
        gap: 4px;
    }

    .setup__brand {
        display: flex;
        align-items: center;
        gap: 6px;
        color: var(--setup-primary-color);
        font-size: 0.8rem;
        font-weight: 700;
        text-transform: uppercase;
    }

    .setup__icon-button {
        display: grid;
        place-items: center;
        width: 30px;
        height: 30px;
        border: 0;
        border-radius: 7px;
        background: transparent;
        color: var(--setup-muted-text-color);
        padding: 0;
        cursor: pointer;
        transition: background-color 0.15s ease, color 0.15s ease;
    }

    .setup__icon-button:hover:not(:disabled) {
        background: color-mix(in srgb, var(--setup-text-color) 10%, transparent);
        color: var(--setup-text-color);
    }

    .setup__icon-button:active:not(:disabled) {
        background: color-mix(in srgb, var(--setup-text-color) 14%, transparent);
    }

    .setup__icon-button:focus-visible {
        outline: 2px solid var(--setup-primary-color);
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
        margin: 0 0 16px;
        font-size: 1.5rem;
        font-weight: 720;
        line-height: 1.15;
        letter-spacing: -0.04em;
    }

    .setup__walkthrough-button {
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: var(--setup-muted-text-color);
        padding: 6px 8px;
        font-size: 0.8rem;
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

    .setup__field-error {
        margin: 0;
        color: var(--setup-danger-color);
        font-size: 0.84rem;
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
        gap: 14px;
    }

    .setup__field {
        display: grid;
        gap: 6px;
    }

    .setup__label {
        font-size: 0.84rem;
        font-weight: 600;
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
        overflow: hidden;
        border: 1px solid var(--setup-border-color);
        border-radius: 8px;
        background: var(--setup-input-background-color);
    }

    .setup__duration-unit {
        display: grid;
        gap: 2px;
        padding: 7px 10px;
        color: var(--setup-muted-text-color);
        font-size: 0.75rem;
    }

    .setup__duration-unit--divided {
        border-inline-start: 1px solid var(--setup-border-color);
    }

    .setup__duration-unit--invalid {
        color: var(--setup-danger-color);
        background: color-mix(in srgb, var(--setup-danger-color) 8%, transparent);
    }

    .setup__duration-unit:focus-within {
        background: color-mix(in srgb, var(--setup-primary-color) 8%, transparent);
        box-shadow: inset 0 0 0 2px var(--setup-primary-color);
    }

    .setup__input {
        width: 100%;
        border: 1px solid var(--setup-border-color);
        border-radius: 8px;
        background: var(--setup-input-background-color);
        color: var(--setup-text-color);
        padding: 7px 10px;
        font-size: 0.93rem;
        font-variant-numeric: tabular-nums;
    }

    .setup__segment {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 3px;
        padding: 3px;
        border: 1px solid var(--setup-border-color);
        border-radius: 8px;
        background: var(--setup-input-background-color);
    }

    .setup__segment-option {
        position: relative;
    }

    .setup__segment-radio {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        margin: 0;
        opacity: 0;
        cursor: pointer;
    }

    .setup__segment-label {
        display: grid;
        place-items: center;
        height: 100%;
        border-radius: 5px;
        color: var(--setup-muted-text-color);
        padding: 7px 4px;
        font-size: 0.82rem;
        font-weight: 600;
        text-align: center;
        transition: background-color 0.15s ease, color 0.15s ease;
    }

    .setup__segment-radio:not(:checked, :disabled):hover + .setup__segment-label {
        background: color-mix(in srgb, var(--setup-text-color) 8%, transparent);
        color: var(--setup-text-color);
    }

    .setup__segment-radio:checked + .setup__segment-label {
        background: color-mix(in srgb, var(--setup-primary-color) 16%, transparent);
        color: var(--setup-text-color);
    }

    .setup__segment-radio:disabled + .setup__segment-label {
        opacity: 0.6;
    }

    .setup__segment-radio:focus + .setup__segment-label,
    .setup__close-button:focus-visible {
        outline: 2px solid var(--setup-primary-color);
        outline-offset: -2px;
    }

    .setup__preview {
        display: grid;
        gap: 5px;
        margin: 0;
        color: var(--setup-muted-text-color);
        font-size: 0.84rem;
    }

    .setup__preview-row {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        gap: 8px;
    }

    .setup__preview-value {
        display: flex;
        align-items: baseline;
        gap: 7px;
        margin: 0;
        white-space: nowrap;
    }

    .setup__preview-date {
        font-size: 0.78rem;
    }

    .setup__preview-time {
        color: var(--setup-text-color);
        font-weight: 650;
        font-variant-numeric: tabular-nums;
    }

    .setup__summary {
        margin: 0;
        color: var(--setup-muted-text-color);
        font-size: 0.84rem;
    }

    .setup__input:focus {
        border-color: var(--setup-primary-color);
        outline: 1px solid var(--setup-primary-color);
        outline-offset: 1px;
    }

    .setup__input[aria-invalid="true"] {
        border-color: var(--setup-danger-color);
    }

    .setup__input--duration {
        appearance: textfield;
        border: 0;
        background: transparent;
        padding: 0;
        font-size: 1rem;
    }

    .setup__input--duration:focus {
        outline: none;
    }

    .setup__input--duration::placeholder {
        color: var(--setup-muted-text-color);
        opacity: 1;
    }

    .setup__input--duration::-webkit-inner-spin-button,
    .setup__input--duration::-webkit-outer-spin-button {
        appearance: none;
        margin: 0;
    }

    .setup__actions {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-top: 14px;
        padding-top: 12px;
        border-top: 1px solid var(--setup-border-color);
    }

    .setup__close-button {
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: var(--setup-muted-text-color);
        padding: 8px 6px;
        font-size: 0.85rem;
        font-weight: 600;
    }

    .setup__close-button:hover:not(:disabled) {
        color: var(--setup-text-color);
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
        min-width: 96px;
        border-color: transparent;
        border-radius: 8px;
        background: color-mix(in srgb, var(--setup-primary-color) 76%, var(--setup-text-color));
        padding-block: 8px;
        font-size: 0.9rem;
    }

    .setup__button:focus-visible {
        outline: 2px solid var(--setup-primary-color);
        outline-offset: 2px;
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
