<script lang="ts">
    import { invoke } from "@tauri-apps/api/core";
    import { getCurrentWindow } from "@tauri-apps/api/window";
    import { onMount } from "svelte";
    import GrassIcon from "../../components/GrassIcon.svelte";
    import { ConfigLoader, DEFAULT_THEME, WEEKDAYS, resolveStateTheme, type AppConfig, type SettingsChanges, type SettingsConfig, type SetupStateConfig, type TimerTierSetting, type Weekday } from "../../config";
    import { UPDATE_INFO_EVENT, type UpdateInfo } from "../../desktop/UpdateInfo";
    import { supportsSystemTray } from "../../desktop/TrayMenu";
    import { translations } from "../../i18n/translations";
    import { Logger } from "../../Logger";
    import { SetupInputParser } from "../../modules/workday/SetupInputParser";

    type Section = "general" | "display" | "alerts";
    type ScheduleFields = { startTime: string; duration: string };
    type ScheduleDay = "default" | Weekday;
    type ScheduleField = "start" | "duration";
    type ScheduleDayDraft = ScheduleFields & { dayOff: boolean };
    type ScheduleDraft = ScheduleFields & {
        weekdays: Record<Weekday, ScheduleDayDraft>;
    };
    type TierDraft = { id: number; originalIndex: number | null; percentage: number | undefined; textColor: string };
    type TierField = "percentage" | "color";
    const sections: Section[] = ["general", "display", "alerts"];
    const positionSettings = [
        { key: "state.timer.position", label: "position" },
        { key: "state.overtime.position", label: "overtimePosition" },
    ] as const;

    function settingsValues(config: AppConfig) {
        const { state, system } = config;
        return {
            language: config.language,
            theme: config.theme,
            "state.timer.position": state.timer.position,
            "state.timer.show_seconds": state.timer.showSeconds,
            "state.timer.show_phase_label": state.timer.showPhaseLabel,
            "state.timer.always_on_top": state.timer.alwaysOnTop,
            "state.timer.grass_border.enabled": state.timer.grassBorder.enabled,
            "state.overtime.position": state.overtime.position,
            "state.overtime.count_up": state.overtime.countUp,
            "state.end_of_day.show_popup": state.endOfDay.showPopup,
            "state.end_of_day.message": state.endOfDay.message,
            "system.autostart.enabled": system.autostart.enabled,
            "system.updates.check_automatically": system.updates.checkAutomatically,
            "system.display.mirror_timer_on_all_monitors": system.display.mirrorTimerOnAllMonitors,
            "system.display.show_tray_icon": system.display.showTrayIcon,
            "system.end_of_day.notification": system.endOfDay.notification,
            "system.end_of_day.sound": system.endOfDay.sound,
            "system.end_of_day.sound_file": system.endOfDay.soundFile ?? "",
            "system.end_of_day.sound_volume": system.endOfDay.soundVolume,
        };
    }

    function scheduleValues(setup: SetupStateConfig): ScheduleDraft {
        return {
            startTime: setup.defaultStartTime ?? "",
            duration: SetupInputParser.formatDuration(setup.defaultDurationSeconds),
            weekdays: Object.fromEntries(WEEKDAYS.map((day) => {
                const override = setup.weekdays[day];
                return [day, {
                    startTime: override?.startTime ?? "",
                    duration: override?.durationSeconds == null ? "" : SetupInputParser.formatDuration(override.durationSeconds),
                    dayOff: override?.working === false,
                }];
            })) as ScheduleDraft["weekdays"],
        };
    }

    function tierPercentage(ratio: number | null): number {
        return Number(((ratio ?? 0) * 100).toPrecision(15));
    }

    function isTierPercentage(value: number | undefined): value is number {
        return value !== undefined && value >= 0 && value <= 100;
    }

    function readTierColor(color: string): { hex: string; alpha?: string } | null {
        color = color.trim();
        if (/^#[\da-f]{6}(?:[\da-f]{2})?$/i.test(color)) return { hex: color.slice(0, 7) };

        const parts = /^rgba\((.*)\)$/.exec(color)?.[1].split(",").map((part) => part.trim());
        if (parts?.length !== 4 || !CSS.supports("color", color)) return null;
        const [red, green, blue, alpha] = parts;
        const channels = [red, green, blue];
        if (channels.some((channel) => !/^\+?\d+$/.test(channel) || Number(channel) > 255)
            || alpha === "" || !(Number(alpha) >= 0 && Number(alpha) <= 1)) return null;

        return { hex: "#" + channels.map((channel) => Number(channel).toString(16).padStart(2, "0")).join(""), alpha };
    }

    let section: Section = "general";
    let loaded: SettingsConfig | null = null;
    let original: ReturnType<typeof settingsValues> | null = null;
    let draft: ReturnType<typeof settingsValues> | null = null;
    let schedule: ScheduleDraft | null = null;
    let originalSchedule: ScheduleDraft | null = null;
    let invalidSchedule: { day: ScheduleDay; field: ScheduleField } | null = null;
    let timerTiers: TierDraft[] = [];
    let originalTiers: TierDraft[] = [];
    let nextTierId = 0;
    let invalidTier: { id: number; field: TierField } | null = null;
    let showWeekdays = false;
    let content: HTMLElement;
    let busy = false;
    let choosingSoundFile = false;
    let soundFileError = "";
    let updateInfo: UpdateInfo | null = null;
    let requestingInstall = false;
    let installRequestFailed = false;
    let saved = false;
    let error = "";
    let details = "";

    $: language = loaded?.config.language ?? "en";
    $: labels = translations[language].settings;
    $: changedValues = Object.fromEntries(
        Object.entries(draft ?? {}).filter(([key, value]) => original?.[key as keyof ReturnType<typeof settingsValues>] !== value),
    ) as SettingsChanges;
    $: tiersChanged = JSON.stringify(timerTiers) !== JSON.stringify(originalTiers);
    $: dirty = tiersChanged || JSON.stringify(schedule) !== JSON.stringify(originalSchedule) || Object.keys(changedValues).length > 0;
    $: installation = updateInfo?.installation;
    $: updating = requestingInstall || (installation !== undefined && installation.status !== "idle" && installation.status !== "failed");
    $: installFailed = installRequestFailed || installation?.status === "failed";
    $: themeNames = Object.keys(loaded?.config.themes ?? {}).sort();
    $: soundFile = draft?.["system.end_of_day.sound_file"] ?? "";
    $: soundFileName = soundFile.split(/[\\/]/).pop() || soundFile;
    $: settingsTheme = loaded ? resolveStateTheme(loaded.config, loaded.config.state.setup) : DEFAULT_THEME;
    $: themeName = loaded?.config.state.setup.theme ?? loaded?.config.theme;
    $: previewTheme = loaded && draft
        ? resolveStateTheme({ ...loaded.config, theme: draft.theme }, loaded.config.state.timer)
        : null;
    $: previewTier = timerTiers.reduce<TierDraft | undefined>((highest, tier) =>
        isTierPercentage(tier.percentage) && tier.percentage > (highest?.percentage ?? -1) && readTierColor(tier.textColor)
            ? tier : highest, undefined);

    onMount(() => {
        void load();
        const stopUpdateListener = getCurrentWindow().listen<UpdateInfo>(UPDATE_INFO_EVENT, ({ payload }) => {
            updateInfo = payload;
        }).catch((reason) => {
            void Logger.warn("updates", "Could not listen for update status.", reason);
        });
        void stopUpdateListener.then(async () => {
            const info = await invoke<UpdateInfo>("get_update_info");
            updateInfo ??= info;
        }).catch((reason) => {
            void Logger.warn("updates", "Could not load update status.", reason);
        });
        return () => { void stopUpdateListener.then((stop) => stop?.()); };
    });

    async function installUpdate(): Promise<void> {
        if (updating || dirty || busy || updateInfo?.installMethod !== "windows" || updateInfo.check.status !== "available") return;
        requestingInstall = true;
        installRequestFailed = false;
        try {
            await invoke("install_update", { version: updateInfo.check.version });
        } catch (reason) {
            installRequestFailed = true;
            void Logger.warn("updates", "Update installation failed.", reason);
        } finally {
            requestingInstall = false;
        }
    }

    function setLoaded(settings: SettingsConfig, keepTierIds = false): void {
        loaded = settings;
        original = settingsValues(settings.config);
        draft = { ...original };
        originalSchedule = scheduleValues(settings.config.state.setup);
        schedule = scheduleValues(settings.config.state.setup);
        originalTiers = settings.config.state.timer.tiers.map((tier, index) => ({
            id: keepTierIds ? timerTiers[index].id : index,
            originalIndex: index,
            percentage: tierPercentage(tier.minRemainingRatio),
            textColor: tier.textColor,
        }));
        timerTiers = originalTiers.map((tier) => ({ ...tier }));
        if (!keepTierIds) nextTierId = timerTiers.length;
        invalidSchedule = null;
        invalidTier = null;
        soundFileError = "";
    }

    async function load(): Promise<void> {
        busy = true;
        saved = false;
        error = "";
        details = "";
        try {
            setLoaded(await ConfigLoader.loadSettings());
        } catch (reason) {
            error = labels.loadError;
            details = String(reason);
        } finally {
            busy = false;
        }
    }

    async function save(): Promise<void> {
        if (!loaded || !schedule || !originalSchedule || !dirty || busy) return;

        invalidSchedule = null;
        invalidTier = null;
        error = "";
        details = "";
        const changes = { ...changedValues };
        if (tiersChanged && !addTierChanges(changes, loaded.config.state.timer.tiers)) return;
        if (!addScheduleChanges(changes, "default", schedule, originalSchedule)) return;

        for (const day of WEEKDAYS) {
            const entry = schedule.weekdays[day];
            const previous = originalSchedule.weekdays[day];
            const path = `state.setup.weekdays.${day}`;
            if (entry.dayOff !== previous.dayOff) {
                changes[`${path}.working`] = entry.dayOff ? false : null;
            }
            if (!entry.dayOff && !addScheduleChanges(changes, day, entry, previous)) return;
        }

        if (Object.keys(changes).length === 0) {
            setLoaded(loaded);
            return;
        }

        busy = true;
        try {
            setLoaded(await ConfigLoader.saveSettings(loaded.source, changes), true);
            saved = true;
        } catch (reason) {
            error = labels.saveError;
            details = String(reason);
        } finally {
            busy = false;
        }
    }

    function addTierChanges(changes: SettingsChanges, original: AppConfig["state"]["timer"]["tiers"]): boolean {
        const tiers: TimerTierSetting[] = [];
        for (const tier of timerTiers) {
            const { id, originalIndex, percentage } = tier;
            if (!isTierPercentage(percentage)) {
                return showTierError(id, "percentage");
            }
            if (!readTierColor(tier.textColor)) return showTierError(id, "color");

            const previous = originalIndex === null ? undefined : original[originalIndex];
            tiers.push({
                original_index: originalIndex,
                min_remaining_ratio: previous && percentage === tierPercentage(previous.minRemainingRatio)
                    ? previous.minRemainingRatio
                    : percentage / 100,
                text_color: tier.textColor.trim(),
            });
        }
        changes["state.timer.tiers"] = tiers;
        return true;
    }

    function showTierError(id: number, field: TierField): false {
        invalidTier = { id, field };
        if (section !== "display") selectSection("display");
        requestAnimationFrame(() => document.getElementById(`settings-tier-${field}-${id}`)?.focus());
        return false;
    }

    function addTier(): void {
        const last = timerTiers[timerTiers.length - 1];
        const id = nextTierId++;
        timerTiers = [...timerTiers, { id, originalIndex: null, percentage: undefined, textColor: last.textColor }];
        requestAnimationFrame(() => document.getElementById(`settings-tier-percentage-${id}`)?.focus());
    }

    function removeTier(index: number): void {
        if (timerTiers.length <= 1) return;
        const id = timerTiers[index].id;
        timerTiers = timerTiers.filter((tier) => tier.id !== id);
        if (invalidTier?.id === id) invalidTier = null;
        const neighbor = timerTiers[Math.min(index, timerTiers.length - 1)];
        requestAnimationFrame(() => document.getElementById(`settings-tier-percentage-${neighbor.id}`)?.focus());
    }

    function pickTierColor(tier: TierDraft, hex: string): void {
        const current = tier.textColor.trim();
        const alpha = readTierColor(current)?.alpha;
        const rgb = [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16));
        const textColor = alpha === undefined
            ? hex + (/^#[\da-f]{8}$/i.test(current) ? current.slice(7) : "")
            : `rgba(${rgb.join(", ")}, ${alpha})`;
        timerTiers = timerTiers.map((row) => row.id === tier.id ? { ...row, textColor } : row);
        invalidTier = null;
    }

    function addScheduleChanges(changes: SettingsChanges, day: ScheduleDay, draft: ScheduleFields, previous: ScheduleFields): boolean {
        const shared = day === "default";
        const path = shared ? "state.setup" : `state.setup.weekdays.${day}`;
        const startTime = draft.startTime.trim();
        if (startTime !== previous.startTime) {
            if (startTime && !SetupInputParser.parseStartTime(startTime, new Date())) {
                return showScheduleError(day, "start");
            }
            changes[`${path}.${shared ? "default_start_time" : "start_time"}`] = startTime || null;
        }

        const duration = draft.duration.trim();
        if (duration !== previous.duration) {
            const seconds = SetupInputParser.parseDurationSeconds(duration);
            if (seconds === null && (shared || duration !== "")) {
                return showScheduleError(day, "duration");
            }
            changes[`${path}.${shared ? "default_duration_seconds" : "duration_seconds"}`] = seconds;
        }
        return true;
    }

    function showScheduleError(day: ScheduleDay, field: ScheduleField): false {
        invalidSchedule = { day, field };
        if (day !== "default") showWeekdays = true;
        selectSection("general");
        requestAnimationFrame(() => document.getElementById(`settings-${field}-${day}`)?.focus());
        return false;
    }

    function resetWeekday(day: Weekday): void {
        if (!schedule) return;

        schedule.weekdays[day] = { startTime: "", duration: "", dayOff: false };
        if (invalidSchedule?.day === day) invalidSchedule = null;
        requestAnimationFrame(() => document.getElementById(`settings-start-${day}`)?.focus());
    }

    function selectSection(next: Section): void {
        section = next;
        content?.scrollTo(0, 0);
    }

    async function openToml(): Promise<void> {
        try {
            await ConfigLoader.openConfigFile();
        } catch (reason) {
            error = translations[language].app.configOpenErrorTitle;
            details = String(reason);
        }
    }

    async function chooseSoundFile(): Promise<void> {
        if (!draft || choosingSoundFile) return;

        choosingSoundFile = true;
        soundFileError = "";
        try {
            const file = await ConfigLoader.pickSoundFile(labels.chooseSoundFile, labels.audioFiles);
            if (file !== null) {
                draft["system.end_of_day.sound_file"] = file;
            }
        } catch (reason) {
            soundFileError = String(reason);
        } finally {
            choosingSoundFile = false;
        }
    }

    function close(): void {
        if (busy) return;

        if ("__TAURI_INTERNALS__" in window) {
            void getCurrentWindow().close();
        } else {
            window.close();
        }
    }
</script>

<svelte:head>
    <title>{labels.title} · touchgrass</title>
</svelte:head>

<svelte:window onkeydown={(event) => {
    if (event.key === "Escape") close();
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void save();
    }
}} />

<form
    class="settings"
    style:--surface={settingsTheme.backgroundColor}
    style:--control={settingsTheme.inputBackgroundColor}
    style:--text={settingsTheme.textColor}
    style:--muted={settingsTheme.mutedTextColor}
    style:--line={settingsTheme.borderColor}
    style:--accent={settingsTheme.primaryColor}
    style:--accent-text={settingsTheme.primaryTextColor}
    style:--error={settingsTheme.dangerColor}
    style:color-scheme={themeName === "light" ? "light" : "dark"}
    lang={language}
    novalidate
    onsubmit={(event) => {
        event.preventDefault();
        void save();
    }}
>
    <aside class="settings__rail">
        <h1 class="settings__title">
            <span class="settings__brand"><GrassIcon size={20} color="currentColor" /></span>
            {labels.title}
        </h1>
        <nav class="settings__nav" aria-label={labels.title}>
            {#each sections as item}
                <button
                    class="settings__nav-item"
                    class:settings__nav-item--active={section === item}
                    aria-pressed={section === item}
                    type="button"
                    onclick={() => selectSection(item)}
                >{labels[item]}</button>
            {/each}
        </nav>
        <button class="settings__file" type="button" disabled={busy} onclick={openToml}>{labels.openToml} ↗</button>
    </aside>

    <main class="settings__main" bind:this={content}>
        <header class="settings__header">
            <h2>{labels[section]}</h2>
            <p>{labels[`${section}Description`]}</p>
        </header>

        {#if error}
            <div class="settings__error" role="alert">
                <strong>{error}</strong>
                <p>{details}</p>
                <button class="settings__retry" type="button" disabled={busy} onclick={load}>{labels.reload}</button>
            </div>
        {/if}

        {#if draft && loaded && schedule}
            <fieldset class="settings__fields" disabled={busy || updating}>
                {#if section === "general"}
                    <section class="settings__group" aria-labelledby="settings-workday">
                        <h3 id="settings-workday">{labels.workday}</h3>
                        <label class="settings__row">
                            <span>
                                {labels.defaultStartTime}
                                <small id="settings-default-start-hint">{labels.defaultStartTimeHint}</small>
                            </span>
                            <input
                                id="settings-start-default"
                                class="settings__control settings__start-time"
                                type="text"
                                placeholder={translations[language].setup.currentTimeOption}
                                bind:value={schedule.startTime}
                                aria-describedby={invalidSchedule?.day === "default" && invalidSchedule.field === "start" ? "settings-schedule-error-default" : "settings-default-start-hint"}
                                aria-invalid={invalidSchedule?.day === "default" && invalidSchedule.field === "start"}
                                oninput={() => (invalidSchedule = null)}
                            />
                        </label>
                        <label class="settings__row">
                            <span>
                                {labels.duration}
                                <small id="settings-duration-hint">{labels.durationHint}</small>
                            </span>
                            <input
                                id="settings-duration-default"
                                class="settings__control settings__duration"
                                type="text"
                                bind:value={schedule.duration}
                                aria-describedby={invalidSchedule?.day === "default" && invalidSchedule.field === "duration" ? "settings-schedule-error-default" : "settings-duration-hint"}
                                aria-invalid={invalidSchedule?.day === "default" && invalidSchedule.field === "duration"}
                                oninput={() => (invalidSchedule = null)}
                            />
                        </label>
                        {#if invalidSchedule?.day === "default"}
                            <p id="settings-schedule-error-default" class="settings__field-error" role="alert">
                                {invalidSchedule.field === "start" ? labels.invalidScheduleStart : translations[language].workdaySession.invalidDuration}
                            </p>
                        {/if}
                        <details class="settings__schedule" bind:open={showWeekdays}>
                            <summary class="settings__disclosure">{labels.weekdayOverrides}</summary>
                            <p class="settings__schedule-hint" id="settings-weekday-hint">{labels.weekdayOverrideHint}</p>
                            <div class="settings__weekdays">
                                <div class="settings__weekday settings__weekday--header">
                                    <span>{labels.weekday}</span>
                                    <span id="settings-weekday-start-label">{labels.weekdayStartTime}</span>
                                    <span id="settings-weekday-duration-label">{labels.weekdayDuration}</span>
                                    <span class="settings__weekday-day-off" id="settings-weekday-off-label">{labels.dayOff}</span>
                                </div>
                                {#each WEEKDAYS as day}
                                    {@const entry = schedule.weekdays[day]}
                                    <div class="settings__weekday" role="group" aria-labelledby={`settings-weekday-${day}`}>
                                        <span id={`settings-weekday-${day}`}>{labels.weekdays[day]}</span>
                                        {#if entry.dayOff}
                                            <span class="settings__weekday-off-status">{labels.dayOff}</span>
                                        {:else}
                                            <input
                                                id={`settings-start-${day}`}
                                                class="settings__control settings__weekday-input"
                                                type="text"
                                                placeholder={schedule.startTime.trim() || translations[language].setup.currentTimeOption}
                                                bind:value={schedule.weekdays[day].startTime}
                                                aria-labelledby={`settings-weekday-${day} settings-weekday-start-label`}
                                                aria-describedby={invalidSchedule?.day === day && invalidSchedule.field === "start" ? `settings-schedule-error-${day}` : "settings-weekday-hint"}
                                                aria-invalid={invalidSchedule?.day === day && invalidSchedule.field === "start"}
                                                oninput={() => (invalidSchedule = null)}
                                            />
                                            <input
                                                id={`settings-duration-${day}`}
                                                class="settings__control settings__weekday-input"
                                                type="text"
                                                placeholder={schedule.duration.trim()}
                                                bind:value={schedule.weekdays[day].duration}
                                                aria-labelledby={`settings-weekday-${day} settings-weekday-duration-label`}
                                                aria-describedby={invalidSchedule?.day === day && invalidSchedule.field === "duration" ? `settings-schedule-error-${day}` : "settings-weekday-hint"}
                                                aria-invalid={invalidSchedule?.day === day && invalidSchedule.field === "duration"}
                                                oninput={() => (invalidSchedule = null)}
                                            />
                                        {/if}
                                        <input
                                            class="settings__switch settings__weekday-day-off"
                                            type="checkbox"
                                            role="switch"
                                            bind:checked={schedule.weekdays[day].dayOff}
                                            aria-labelledby={`settings-weekday-${day} settings-weekday-off-label`}
                                            onchange={() => (invalidSchedule = null)}
                                        />
                                        {#if entry.startTime || entry.duration || entry.dayOff}
                                            <button
                                                class="settings__weekday-reset"
                                                type="button"
                                                aria-label={`${labels.useSharedDefaults} (${labels.weekdays[day]})`}
                                                onclick={() => resetWeekday(day)}
                                            >{labels.useSharedDefaults}</button>
                                        {/if}
                                        {#if invalidSchedule?.day === day}
                                            <p id={`settings-schedule-error-${day}`} class="settings__weekday-error" role="alert">
                                                {invalidSchedule.field === "start" ? labels.invalidScheduleStart : translations[language].workdaySession.invalidDuration}
                                            </p>
                                        {/if}
                                    </div>
                                {/each}
                            </div>
                        </details>
                    </section>
                    <section class="settings__group" aria-labelledby="settings-application">
                        <h3 id="settings-application">{labels.application}</h3>
                        <label class="settings__row">
                            <span>{labels.language}</span>
                            <select class="settings__control settings__select" bind:value={draft.language}>
                                <option value="en" lang="en">English</option>
                                <option value="de" lang="de">Deutsch</option>
                            </select>
                        </label>
                        <label class="settings__row">
                            <span>{labels.theme}</span>
                            <select class="settings__control settings__select" bind:value={draft.theme}>
                                {#each themeNames as theme}
                                    <option value={theme}>{theme === "dark" ? labels.dark : theme === "light" ? labels.light : theme}</option>
                                {/each}
                            </select>
                        </label>
                        <label class="settings__row">
                            <span>{labels.autostart}</span>
                            <input class="settings__switch" type="checkbox" role="switch" bind:checked={draft["system.autostart.enabled"]} />
                        </label>
                    </section>
                    <section class="settings__group" aria-labelledby="settings-updates">
                        <h3 id="settings-updates">{labels.updates}</h3>
                        <label class="settings__row">
                            <span>{labels.checkForUpdates}</span>
                            <input class="settings__switch" type="checkbox" role="switch" bind:checked={draft["system.updates.check_automatically"]} />
                        </label>
                        {#if updateInfo}
                            <div class="settings__row">
                                <span>{labels.currentVersion}</span>
                                <span>{updateInfo.currentVersion}</span>
                            </div>
                        {/if}
                        <div class="settings__row">
                            <span>{labels.updateStatus}</span>
                            <span role="status">
                                {#if !loaded.config.system.updates.checkAutomatically}
                                    {labels.updateChecksOff}
                                {:else if updateInfo?.check.status === "checking"}
                                    {labels.updateChecking}
                                {:else if updateInfo?.check.status === "upToDate"}
                                    {labels.updateUpToDate}
                                {:else if updateInfo?.check.status === "available"}
                                    {labels.updateVersionAvailable.replace("{version}", updateInfo.check.version)}
                                {:else if updateInfo?.check.status === "failed"}
                                    {labels.updateCheckFailed}
                                {:else}
                                    {labels.updateNotChecked}
                                {/if}
                            </span>
                        </div>
                        {#if updateInfo?.installMethod === "manual"}
                            <p class="settings__updates-hint">{translations[language].setup.manualUpdateDescription}</p>
                        {:else if updating}
                            <p class="settings__updates-hint" role="status">
                                {#if installation?.status === "downloading"}
                                    {labels.updateDownloading}
                                    {#if installation.percent !== null} {installation.percent}%{/if}
                                {:else if installation?.status === "verifying"}
                                    {labels.updateVerifying}
                                {:else if installation?.status === "launching"}
                                    {labels.updateLaunching}
                                {:else}
                                    {labels.updatePreparing}
                                {/if}
                            </p>
                        {:else if loaded.config.system.updates.checkAutomatically
                            && updateInfo?.installMethod === "windows" && updateInfo.check.status === "available"}
                            {#if installFailed}
                                <p class="settings__updates-hint" role="alert">{labels.updateInstallFailed}</p>
                            {/if}
                            <div class="settings__row">
                                {#if dirty}<small>{labels.updateSaveSettings}</small>{/if}
                                <button
                                    class="settings__button settings__button--primary"
                                    type="button"
                                    disabled={dirty}
                                    onclick={installUpdate}
                                >{installFailed ? labels.updateRetry : labels.installUpdate}</button>
                            </div>
                        {/if}
                    </section>
                {:else if section === "display"}
                    <div class="settings__group">
                        <div class="settings__preview">
                            <span>{labels.preview}</span>
                            <span
                                class="settings__timer"
                                style:background={previewTheme?.backgroundColor}
                                style:color={previewTier?.textColor ?? originalTiers[0]?.textColor}
                            >
                                {#if draft["state.timer.show_phase_label"]}
                                    <span class="settings__timer-phase">{translations[language].timer.working}</span>
                                {/if}
                                {draft["state.timer.show_seconds"] ? "08:00:00" : "08:00"}
                            </span>
                        </div>
                        <label class="settings__row">
                            <span>{labels.showPhaseLabel}</span>
                            <input class="settings__switch" type="checkbox" role="switch" bind:checked={draft["state.timer.show_phase_label"]} />
                        </label>
                        <label class="settings__row">
                            <span>{labels.seconds}</span>
                            <input class="settings__switch" type="checkbox" role="switch" bind:checked={draft["state.timer.show_seconds"]} />
                        </label>
                    </div>
                    <section class="settings__group" aria-labelledby="settings-countdown-colors">
                        <div class="settings__tier-heading">
                            <h3 id="settings-countdown-colors">{labels.countdownColors}</h3>
                            <button class="settings__tier-add" type="button" onclick={addTier}>
                                <span aria-hidden="true">+</span> {labels.addTier}
                            </button>
                        </div>
                        <p class="settings__tier-hint">{labels.countdownColorHint}</p>
                        <div class="settings__tier-grid">
                            <span class="settings__tier-column">{labels.tierThreshold}</span>
                            <span class="settings__tier-column">{labels.tierColor}</span>
                            <span aria-hidden="true"></span>
                            {#each timerTiers as tier, index (tier.id)}
                                {@const tierError = invalidTier?.id === tier.id ? invalidTier.field : null}
                                {@const colorInput = readTierColor(tier.textColor)}
                                <div class="settings__tier-percent">
                                    <input
                                        id={`settings-tier-percentage-${tier.id}`}
                                        class="settings__control settings__tier-field"
                                        type="number"
                                        min="0"
                                        max="100"
                                        step="any"
                                        bind:value={tier.percentage}
                                        aria-label={`${labels.tierThresholdPercent} (${index + 1})`}
                                        aria-invalid={tierError === "percentage"}
                                        aria-describedby={tierError === "percentage" ? "settings-tier-error" : undefined}
                                        oninput={() => (invalidTier = null)}
                                    />
                                    <span aria-hidden="true">%</span>
                                </div>
                                <div class="settings__tier-color">
                                    <input
                                        class="settings__tier-picker"
                                        type="color"
                                        value={colorInput?.hex ?? "#000000"}
                                        aria-label={`${labels.pickTierColor} (${index + 1})`}
                                        onchange={(event) => pickTierColor(tier, event.currentTarget.value)}
                                    />
                                    <input
                                        id={`settings-tier-color-${tier.id}`}
                                        class="settings__control settings__tier-field"
                                        type="text"
                                        spellcheck="false"
                                        bind:value={tier.textColor}
                                        aria-label={`${labels.tierColor} (${index + 1})`}
                                        aria-invalid={tierError === "color"}
                                        aria-describedby={tierError === "color" ? "settings-tier-error" : undefined}
                                        oninput={() => (invalidTier = null)}
                                    />
                                </div>
                                <button
                                    class="settings__tier-remove"
                                    type="button"
                                    disabled={timerTiers.length === 1}
                                    aria-label={`${labels.removeTier} (${index + 1})`}
                                    title={labels.removeTier}
                                    onclick={() => removeTier(index)}
                                >×</button>
                                {#if tierError}
                                    <p class="settings__tier-error" id="settings-tier-error" role="alert">
                                        {tierError === "percentage" ? labels.invalidTierThreshold : labels.invalidTierColor}
                                    </p>
                                {/if}
                            {/each}
                        </div>
                    </section>
                    <section class="settings__group" aria-labelledby="settings-timer">
                        <h3 id="settings-timer">{labels.timer}</h3>
                        {#each positionSettings as { key, label }}
                            <label class="settings__row">
                                <span>{labels[label]}</span>
                                <select class="settings__control settings__select" bind:value={draft[key]}>
                                    {#if !Object.keys(labels.positions).includes(draft[key])}
                                        <option value={draft[key]}>{draft[key]}</option>
                                    {/if}
                                    {#each Object.entries(labels.positions) as [value, name]}
                                        <option {value}>{name}</option>
                                    {/each}
                                </select>
                            </label>
                        {/each}
                        <label class="settings__row">
                            <span>{labels.alwaysOnTop}</span>
                            <input class="settings__switch" type="checkbox" role="switch" bind:checked={draft["state.timer.always_on_top"]} />
                        </label>
                        <label class="settings__row">
                            <span>{labels.mirror}</span>
                            <input class="settings__switch" type="checkbox" role="switch" bind:checked={draft["system.display.mirror_timer_on_all_monitors"]} />
                        </label>
                        {#if supportsSystemTray()}
                            <label class="settings__row">
                                <span>{labels.tray}</span>
                                <input class="settings__switch" type="checkbox" role="switch" bind:checked={draft["system.display.show_tray_icon"]} />
                            </label>
                        {/if}
                        <label class="settings__row">
                            <span>{labels.overtime}</span>
                            <input class="settings__switch" type="checkbox" role="switch" bind:checked={draft["state.overtime.count_up"]} />
                        </label>
                        <label class="settings__row">
                            <span>{labels.grass}<small>{labels.grassDescription}</small></span>
                            <input class="settings__switch" type="checkbox" role="switch" bind:checked={draft["state.timer.grass_border.enabled"]} />
                        </label>
                    </section>
                {:else}
                    <section class="settings__group" aria-labelledby="settings-reminders">
                        <h3 id="settings-reminders">{labels.reminders}</h3>
                        <label class="settings__row">
                            <span>{labels.popup}</span>
                            <input class="settings__switch" type="checkbox" role="switch" bind:checked={draft["state.end_of_day.show_popup"]} />
                        </label>
                        <label class="settings__row settings__row--stack">
                            <span>{labels.popupMessage}</span>
                            <textarea
                                rows="2"
                                class="settings__control"
                                bind:value={draft["state.end_of_day.message"]}
                                disabled={!draft["state.end_of_day.show_popup"]}
                            ></textarea>
                        </label>
                        <label class="settings__row">
                            <span>{labels.notification}</span>
                            <input class="settings__switch" type="checkbox" role="switch" bind:checked={draft["system.end_of_day.notification"]} />
                        </label>
                        <label class="settings__row">
                            <span>{labels.sound}</span>
                            <input class="settings__switch" type="checkbox" role="switch" bind:checked={draft["system.end_of_day.sound"]} />
                        </label>
                        <div class="settings__row">
                            <span>
                                {labels.soundFile}
                                <small title={soundFile || undefined}>{soundFileName || labels.builtInChime}</small>
                                {#if soundFileError}
                                    <span class="settings__sound-error" role="alert">{labels.soundFileError} {soundFileError}</span>
                                {/if}
                            </span>
                            <div class="settings__sound-actions">
                                <button
                                    class="settings__button"
                                    type="button"
                                    disabled={choosingSoundFile || !draft["system.end_of_day.sound"]}
                                    onclick={chooseSoundFile}
                                >{labels.chooseSoundFile}</button>
                                {#if soundFile}
                                    <button
                                        class="settings__button"
                                        type="button"
                                        disabled={choosingSoundFile || !draft["system.end_of_day.sound"]}
                                        onclick={() => {
                                            draft!["system.end_of_day.sound_file"] = "";
                                            soundFileError = "";
                                        }}
                                    >{labels.resetSoundFile}</button>
                                {/if}
                            </div>
                        </div>
                        <label class="settings__row">
                            <span>{labels.volume}</span>
                            <span class="settings__volume">
                                <input
                                    type="range"
                                    min="0"
                                    max="1"
                                    step="0.01"
                                    bind:value={draft["system.end_of_day.sound_volume"]}
                                    disabled={!draft["system.end_of_day.sound"]}
                                    aria-label={labels.volume}
                                />
                                <output>{Math.round(draft["system.end_of_day.sound_volume"] * 100)}%</output>
                            </span>
                        </label>
                    </section>
                {/if}
            </fieldset>
        {:else if busy}
            <p role="status">{labels.loading}</p>
        {/if}
    </main>

    <footer class="settings__footer">
        <p class="settings__status" class:settings__status--saved={saved && !dirty} role="status">
            {#if dirty}{labels.unsaved}{:else if saved}{labels.saved}{/if}
        </p>
        <button class="settings__button" type="button" disabled={busy} onclick={close}>{dirty ? labels.cancel : labels.close}</button>
        <button class="settings__button settings__button--primary" type="submit" disabled={!dirty || busy || updating}>
            {busy && dirty ? labels.saving : labels.save}
        </button>
    </footer>
</form>

<style>
    .settings {
        --rail: color-mix(in srgb, var(--surface) 72%, var(--control));
        --card: color-mix(in srgb, var(--surface) 96%, var(--text));
        --accent-surface: color-mix(in srgb, var(--accent) 16%, var(--surface));

        display: grid;
        grid-template-columns: 196px minmax(0, 1fr);
        grid-template-rows: minmax(0, 1fr) auto;
        height: 100vh;
        overflow: hidden;
        /* Base the translucent panel color on the theme's input background. */
        background: linear-gradient(var(--surface), var(--surface)), var(--control);
        color: var(--text);
        font-size: 0.875rem;
    }

    .settings__rail {
        display: flex;
        flex-direction: column;
        gap: 30px;
        min-width: 0;
        padding: 27px 16px 20px;
        border-right: 1px solid var(--line);
        background: var(--rail);
    }

    .settings__title {
        display: flex;
        align-items: center;
        gap: 9px;
        margin: 0 0 0 4px;
        font-size: 1rem;
        letter-spacing: -0.02em;
    }

    .settings__brand {
        display: grid;
        flex-shrink: 0;
        width: 34px;
        height: 34px;
        place-items: center;
        border-radius: 10px;
        background: var(--accent-surface);
        color: var(--accent);
    }

    .settings__nav {
        display: grid;
        gap: 5px;
    }

    .settings__nav-item,
    .settings__file {
        border: 0;
        border-radius: 8px;
        background: transparent;
        color: var(--muted);
        padding: 10px 12px;
        text-align: left;
    }

    .settings__nav-item:hover,
    .settings__file:hover {
        background: var(--card);
        color: var(--text);
    }

    .settings__nav-item--active,
    .settings__nav-item--active:hover {
        background: var(--accent-surface);
        color: var(--accent);
        font-weight: 650;
    }

    .settings__file {
        align-self: flex-start;
        margin-top: auto;
        font-size: 0.8rem;
    }

    .settings__main {
        overflow: auto;
        padding: 30px 32px 28px;
        scrollbar-color: var(--line) transparent;
    }

    .settings__header {
        margin-bottom: 25px;
    }

    .settings__header h2 {
        margin: 0 0 7px;
        font-size: 1.8rem;
        letter-spacing: -0.045em;
        line-height: 1.15;
    }

    .settings__header p,
    .settings__error p {
        margin: 0;
        color: var(--muted);
        line-height: 1.5;
    }

    .settings__fields {
        display: grid;
        gap: 17px;
        min-width: 0;
        margin: 0;
        border: 0;
        padding: 0;
    }

    .settings__group,
    .settings__error {
        overflow-wrap: anywhere;
        border: 1px solid var(--line);
        border-radius: 13px;
        background: var(--card);
    }

    .settings__group h3 {
        margin: 0;
        padding: 13px 17px;
        color: var(--muted);
        font-size: 0.75rem;
        font-weight: 700;
        letter-spacing: 0.055em;
        text-transform: uppercase;
    }

    .settings__row,
    .settings__preview {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        min-height: 53px;
        padding: 10px 17px;
        font-weight: 550;
    }

    .settings__row {
        border-top: 1px solid var(--line);
    }

    .settings__row--stack {
        align-items: stretch;
        flex-direction: column;
        gap: 8px;
    }

    .settings__row small {
        display: block;
        margin-top: 4px;
        color: var(--muted);
        font-size: 0.76rem;
        font-weight: 400;
    }

    .settings__control {
        min-width: 0;
        max-width: 52%;
        border: 1px solid var(--line);
        border-radius: 7px;
        padding: 7px 9px;
        background: var(--control);
        color: var(--text);
        font: inherit;
        font-weight: 450;
    }

    .settings__control::placeholder {
        color: var(--muted);
        opacity: 1;
    }

    .settings__select {
        appearance: none;
        padding-right: 28px;
        background-image:
            linear-gradient(45deg, transparent 50%, var(--muted) 50%),
            linear-gradient(135deg, var(--muted) 50%, transparent 50%);
        background-position: right 15px center, right 10px center;
        background-repeat: no-repeat;
        background-size: 5px 5px;
    }

    .settings__row--stack .settings__control {
        max-width: 100%;
        resize: vertical;
    }

    .settings__duration {
        width: 7em;
        font-variant-numeric: tabular-nums;
    }

    .settings__start-time {
        width: 8.5em;
        font-variant-numeric: tabular-nums;
    }

    .settings__schedule {
        border-top: 1px solid var(--line);
    }

    .settings__disclosure {
        padding: 14px 17px;
        color: var(--accent);
        cursor: pointer;
        font-weight: 650;
    }

    .settings__schedule-hint,
    .settings__updates-hint {
        margin: 0;
        padding: 0 17px 13px;
        color: var(--muted);
        font-size: 0.8rem;
    }

    .settings__updates-hint {
        padding-top: 13px;
    }

    .settings__weekdays {
        margin: 0 17px 15px;
        border: 1px solid var(--line);
        border-radius: 9px;
    }

    .settings__weekday {
        display: grid;
        grid-template-columns: minmax(68px, 1fr) minmax(89px, 1fr) minmax(58px, 0.75fr) 56px 9rem;
        align-items: center;
        gap: 5px 8px;
        padding: 6px 9px;
        font-size: 0.8rem;
    }

    .settings__weekday + .settings__weekday {
        border-top: 1px solid var(--line);
    }

    .settings__weekday--header,
    .settings__weekday-off-status {
        color: var(--muted);
    }

    .settings__weekday--header {
        font-size: 0.73rem;
        font-weight: 650;
    }

    .settings__weekday-input {
        width: 100%;
        max-width: none;
        padding: 5px 7px;
        font-variant-numeric: tabular-nums;
    }

    .settings__weekday-off-status {
        grid-column: 2 / span 2;
    }

    .settings__weekday-day-off {
        justify-self: center;
    }

    .settings__weekday-reset {
        justify-self: end;
        border: 0;
        border-radius: 4px;
        padding: 4px 2px;
        background: transparent;
        color: var(--accent);
        font-size: 0.73rem;
    }

    .settings__weekday-reset:hover {
        text-decoration: underline;
    }

    @media (max-width: 780px) {
        .settings__weekday {
            grid-template-columns: minmax(68px, 1fr) minmax(89px, 1fr) minmax(58px, 0.75fr) 56px;
        }

        .settings__weekday-reset {
            grid-column: 2 / -1;
        }
    }

    .settings__weekday-error {
        grid-column: 1 / -1;
        margin: 0;
        color: var(--error);
        font-size: 0.8rem;
    }

    .settings__switch {
        appearance: none;
        display: grid;
        flex: 0 0 38px;
        align-items: center;
        width: 38px;
        height: 22px;
        margin: 0;
        border: 1px solid var(--line);
        border-radius: 20px;
        padding: 0 3px;
        background: var(--control);
        color: var(--muted);
        cursor: pointer;
    }

    .settings__switch::before {
        content: "";
        width: 14px;
        height: 14px;
        border-radius: 50%;
        background: currentColor;
    }

    .settings__switch:checked {
        justify-items: end;
        border-color: var(--accent);
        background: var(--accent);
        color: var(--accent-text);
    }

    .settings__timer {
        display: flex;
        align-items: baseline;
        gap: 7px;
        border: 1px solid var(--line);
        border-radius: 20px;
        padding: 5px 13px;
        font-size: 1rem;
        font-variant-numeric: tabular-nums;
        font-weight: 700;
    }

    .settings__timer-phase {
        font-size: 0.72rem;
    }

    .settings__tier-heading {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding-inline-end: 14px;
    }

    .settings__tier-add,
    .settings__tier-remove {
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: var(--accent);
        padding: 5px 8px;
        font-weight: 650;
    }

    .settings__tier-add:hover,
    .settings__tier-remove:hover:not(:disabled) {
        background: var(--accent-surface);
    }

    .settings__tier-hint {
        margin: 0;
        padding: 0 17px 10px;
        color: var(--muted);
        font-size: 0.78rem;
    }

    .settings__tier-grid {
        display: grid;
        grid-template-columns: minmax(75px, 1fr) minmax(0, 2.5fr) auto;
        align-items: center;
        gap: 7px 10px;
        border-top: 1px solid var(--line);
        padding: 10px 17px 14px;
    }

    .settings__tier-column {
        color: var(--muted);
        font-size: 0.76rem;
        font-weight: 650;
    }

    .settings__tier-percent,
    .settings__tier-color {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
    }

    .settings__tier-percent {
        color: var(--muted);
    }

    .settings__tier-field {
        width: 100%;
        max-width: none;
        padding: 5px 7px;
        font-variant-numeric: tabular-nums;
    }

    .settings__tier-field[aria-invalid="true"] {
        border-color: var(--error);
    }

    .settings__tier-picker {
        flex: 0 0 30px;
        width: 30px;
        height: 30px;
        border: 1px solid var(--line);
        border-radius: 7px;
        background: var(--control);
        padding: 3px;
        cursor: pointer;
    }

    .settings__tier-remove {
        color: var(--muted);
        font-size: 1.05rem;
        line-height: 1;
    }

    .settings__tier-error {
        grid-column: 1 / -1;
        margin: 0;
        color: var(--error);
        font-size: 0.78rem;
    }

    .settings__volume {
        display: flex;
        align-items: center;
        gap: 9px;
        max-width: 56%;
        font-variant-numeric: tabular-nums;
    }

    .settings__volume input {
        width: 110px;
        min-width: 0;
        accent-color: var(--accent);
    }

    .settings__volume output {
        min-width: 3.2em;
        text-align: end;
    }

    .settings__sound-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 8px;
        max-width: 70%;
    }

    .settings__sound-error {
        display: block;
        color: var(--error);
        font-size: 0.8rem;
    }

    .settings__error {
        margin-bottom: 17px;
        padding: 13px 17px;
    }

    .settings__error strong,
    .settings__field-error {
        color: var(--error);
    }

    .settings__field-error {
        margin: 0;
        padding: 0 17px 12px;
        font-size: 0.8rem;
    }

    .settings__retry {
        margin-top: 8px;
        border: 0;
        padding: 0;
        background: none;
        color: var(--accent);
        text-decoration: underline;
    }

    .settings__footer {
        grid-column: 1 / -1;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-end;
        gap: 9px;
        border-top: 1px solid var(--line);
        padding: 13px 23px;
        background: var(--rail);
    }

    .settings__status {
        margin: 0 auto 0 0;
        color: var(--muted);
        font-size: 0.8rem;
    }

    .settings__status--saved {
        color: var(--accent);
    }

    .settings__button {
        border: 1px solid var(--line);
        border-radius: 8px;
        padding: 8px 14px;
        background: var(--card);
        color: var(--text);
        font-weight: 650;
    }

    .settings__button--primary {
        border-color: var(--accent);
        background: var(--accent);
        color: var(--accent-text);
    }

    .settings__button:hover:not(:disabled) {
        filter: brightness(1.13);
    }

    .settings__button:disabled {
        opacity: 0.48;
    }

    .settings :focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 3px;
    }

    @media (max-width: 620px) {
        .settings {
            grid-template-columns: minmax(0, 1fr);
            grid-template-rows: auto minmax(0, 1fr) auto;
        }

        .settings__rail {
            flex-flow: row wrap;
            align-items: center;
            gap: 8px;
            padding: 12px 16px;
            border-right: 0;
            border-bottom: 1px solid var(--line);
        }

        .settings__nav {
            order: 1;
            display: flex;
            width: 100%;
        }

        .settings__file {
            align-self: center;
            margin: 0 0 0 auto;
        }

        .settings__main {
            padding: 20px 16px;
        }
    }
</style>
