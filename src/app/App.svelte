<script lang="ts">
    import { invoke } from "@tauri-apps/api/core";
    import type { Event as TauriEvent } from "@tauri-apps/api/event";
    import { getCurrentWindow } from "@tauri-apps/api/window";
    import { LazyStore } from "@tauri-apps/plugin-store";
    import { onDestroy, onMount } from "svelte";
    import { ConfigLoader, DEFAULT_THEME, SETTINGS_SAVED_EVENT, resolveStateTheme, type AppConfig, type StateThemeConfig, type ThemeConfig } from "./config";
    import { EndOfDayEffects } from "./desktop/EndOfDayEffects";
    import type { UpdateInfo } from "./desktop/UpdateInfo";
    import {
        GrassBorderCoordinator,
        GRASS_BORDER_STATE_EVENT,
        GRASS_BORDER_WINDOW_QUERY,
        GRASS_BORDER_WINDOW_VALUE,
        type GrassBorderState,
    } from "./desktop/GrassBorderCoordinator";
    import {
        TimerMirrorCoordinator,
        TIMER_MIRROR_STATE_EVENT,
        TIMER_MIRROR_WINDOW_QUERY,
        TIMER_MIRROR_WINDOW_VALUE,
        type TimerMirrorState,
    } from "./desktop/TimerMirrorCoordinator";
    import { I18N } from "./i18n/I18N";
    import { Logger } from "./Logger";
    import {
        LocalStorageWorkdayPersistence,
        TauriStoreWorkdayPersistence,
        WorkdaySession,
        type WorkdayPersistence,
        type WorkdaySessionRenderState,
        type WorkdaySessionStatus,
        type WorkdayStartInput,
    } from "./modules/workday";
    import EarlyFinishView from "./views/default/EarlyFinishView.svelte";
    import EndOfDayView from "./views/default/EndOfDayView.svelte";
    import ErrorPopup from "./views/default/ErrorPopup.svelte";
    import GrassBorderView from "./views/default/GrassBorderView.svelte";
    import OvertimeView from "./views/default/OvertimeView.svelte";
    import RunTimerView from "./views/default/RunTimerView.svelte";
    import SetupView from "./views/default/SetupView.svelte";
    import WaitingForStartView from "./views/default/WaitingForStartView.svelte";

    interface AppErrorState {
        title: string;
        message: string;
        details: string;
    }

    // The Tauri Store persists to the OS app-data directory and survives restarts;
    // plain-browser dev has no backend, so it falls back to webview localStorage.
    const isTauriAvailable = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
    const isTimerMirrorWindow = new URLSearchParams(window.location.search).get(TIMER_MIRROR_WINDOW_QUERY)
        === TIMER_MIRROR_WINDOW_VALUE;
    const isGrassBorderWindow = new URLSearchParams(window.location.search).get(GRASS_BORDER_WINDOW_QUERY)
        === GRASS_BORDER_WINDOW_VALUE;
    const isAuxiliaryWindow = isTimerMirrorWindow || isGrassBorderWindow;
    const walkthroughStore = isTauriAvailable && !isAuxiliaryWindow
        ? new LazyStore("onboarding.json", { autoSave: false })
        : null;
    const walkthroughKey = "touchgrass.walkthroughSeen";
    const persistence: WorkdayPersistence = isTauriAvailable
        ? new TauriStoreWorkdayPersistence()
        : new LocalStorageWorkdayPersistence();
    const timerScreenStatuses: WorkdaySessionStatus[] = ["waitingForStart", "running", "endOfDayPrompt", "overtime"];
    const timerMirrorCoordinator = isTauriAvailable && !isAuxiliaryWindow
        ? new TimerMirrorCoordinator()
        : null;
    const grassBorderCoordinator = isTauriAvailable && !isAuxiliaryWindow
        ? new GrassBorderCoordinator()
        : null;
    const i18n = new I18N();

    // Dev-only helper: run `touchgrass.reset()` in the webview console to clear the
    // persisted workday and reload. Stripped from production builds.
    if (import.meta.env.DEV && !isTimerMirrorWindow) {
        (window as unknown as { touchgrass?: unknown }).touchgrass = {
            reset(): void {
                Promise.resolve(persistence.clear()).then(() => location.reload());
            },
        };
    }

    let config: AppConfig | null = null;
    let activeTranslations = i18n.translations;
    let session: WorkdaySession | null = null;
    let renderState: WorkdaySessionRenderState = WorkdaySession.initialRenderState();
    let timerInterval: number | null = null;
    let endOfDayNotified = false;
    let appError: AppErrorState | null = null;
    let mirrorState: TimerMirrorState | null = null;
    let grassBorderState: GrassBorderState | null = null;
    let stopTimerMirrorListener: (() => void) | null = null;
    let stopGrassBorderListener: (() => void) | null = null;
    let stopSettingsListener: (() => void) | null = null;
    let openingSettings = false;
    let restored = false;
    let showWalkthrough = false;
    let dismissingWalkthrough = false;
    let startingWorkday = false;
    let updateInterval: number | null = null;
    let checkingForUpdate = false;
    let updateVersion: string | null = null;
    let updateInstallMethod: UpdateInfo["installMethod"] = "manual";
    let installingUpdate = false;
    let updateFailed = false;

    // Svelte reruns this reactive statement whenever renderState.status changes.
    $: isTimerScreen = timerScreenStatuses.includes(renderState.status);
    $: scheduleUpdateChecks(isTauriAvailable && restored && (config?.system.updates.checkAutomatically ?? false));

    // Fire the native end-of-day effects once, the first time the session reaches
    // the actual end of day, and re-arm when it returns to setup.
    $: if (config) {
        handleEndOfDayEffects(renderState, config);
    }

    $: if (config && timerMirrorCoordinator) {
        const mirrorTheme = renderState.status === "overtime"
            ? stateTheme(config.state.overtime)
            : stateTheme(config.state.timer);
        void timerMirrorCoordinator.sync(renderState, config, mirrorTheme);
    }

    $: if (config && grassBorderCoordinator) {
        void grassBorderCoordinator.sync(renderState, config, stateTheme(config.state.timer));
    }

    function handleEndOfDayEffects(state: WorkdaySessionRenderState, loadedConfig: AppConfig): void {
        const hasReachedEndOfDay = state.status === "overtime"
            || (state.status === "endOfDayPrompt" && !state.endOfDayIsEarly);

        if (hasReachedEndOfDay) {
            if (!endOfDayNotified) {
                endOfDayNotified = true;
                void EndOfDayEffects.trigger(loadedConfig);
            }
        } else if (state.status === "setup") {
            endOfDayNotified = false;
        }
    }

    // Reactive vars like isTimerScreen only recompute after the current sync block,
    // so async handlers must check the freshly returned status directly.
    function isTimerScreenStatus(status: WorkdaySessionStatus): boolean {
        return timerScreenStatuses.includes(status);
    }

    function stateTheme(state: StateThemeConfig): ThemeConfig {
        return config ? resolveStateTheme(config, state) : DEFAULT_THEME;
    }

    onMount(async () => {
        if (isTimerMirrorWindow) {
            stopTimerMirrorListener = await getCurrentWindow().listen<TimerMirrorState>(
                TIMER_MIRROR_STATE_EVENT,
                (event: TauriEvent<TimerMirrorState>) => {
                    mirrorState = event.payload;
                },
            );
            return;
        }

        if (isGrassBorderWindow) {
            stopGrassBorderListener = await getCurrentWindow().listen<GrassBorderState>(
                GRASS_BORDER_STATE_EVENT,
                (event: TauriEvent<GrassBorderState>) => {
                    grassBorderState = event.payload;
                },
            );
            return;
        }

        try {
            await Logger.info("startup", "Loading configuration.");
            config = await ConfigLoader.load();
            if (isTauriAvailable) {
                stopSettingsListener = await getCurrentWindow().listen<AppConfig>(SETTINGS_SAVED_EVENT, ({ payload }) => {
                    config = payload;
                    i18n.setLanguage(payload.language);
                    activeTranslations = i18n.translations;
                    if (session) {
                        renderState = session.applyConfig(payload);
                    }
                });
            }
            i18n.setLanguage(config.language);
            activeTranslations = i18n.translations;
            await Logger.info("startup", "Configuration loaded.");
            session = new WorkdaySession(config, persistence, i18n);
            await Logger.info("workday.restore", "Restoring persisted workday.");
            renderState = await session.restore();
            await Logger.info("workday.restore", "Restore completed.", { status: renderState.status });

            if (isTimerScreenStatus(renderState.status)) {
                startTimerUpdates();
            } else if (renderState.status === "setup") {
                showWalkthrough = !(await hasSeenWalkthrough());
            }
            restored = true;
        } catch (error) {
            showAppError(
                activeTranslations.app.startupErrorTitle,
                activeTranslations.app.startupErrorMessage,
                error,
                "startup",
            );
        }
    });

    async function hasSeenWalkthrough(): Promise<boolean> {
        try {
            return walkthroughStore
                ? (await walkthroughStore.get<boolean>(walkthroughKey)) === true
                : localStorage.getItem(walkthroughKey) === "true";
        } catch (error) {
            void Logger.warn("onboarding", "Could not read the walkthrough preference.", error);
            return false;
        }
    }

    async function saveWalkthroughSeen(): Promise<void> {
        try {
            if (walkthroughStore) {
                await walkthroughStore.set(walkthroughKey, true);
                await walkthroughStore.save();
            } else {
                localStorage.setItem(walkthroughKey, "true");
            }
        } catch (error) {
            void Logger.warn("onboarding", "Could not save the walkthrough preference.", error);
        }
    }

    async function toggleWalkthrough(): Promise<void> {
        if (dismissingWalkthrough || startingWorkday || installingUpdate) return;
        if (!showWalkthrough) {
            showWalkthrough = true;
            return;
        }

        dismissingWalkthrough = true;
        try {
            await saveWalkthroughSeen();
        } finally {
            showWalkthrough = false;
            dismissingWalkthrough = false;
        }
    }

    onDestroy(() => {
        stopTimerUpdates();
        scheduleUpdateChecks(false);
        stopTimerMirrorListener?.();
        stopGrassBorderListener?.();
        stopSettingsListener?.();
        void timerMirrorCoordinator?.destroy();
        void grassBorderCoordinator?.destroy();
    });

    // The session's `closed` state is terminal but platform-agnostic: it cannot
    // touch the window itself, so the app layer performs the actual teardown
    // when the session enters that state.
    async function closeApp(): Promise<void> {
        if (installingUpdate) return;
        if (session) {
            renderState = session.closeSetup();
        }

        try {
            await Logger.info("app.close", "Closing app.");
            await getCurrentWindow().close();
        } catch (error) {
            await Logger.warn("app.close", "Native close failed; falling back to window.close().", error);
            window.close();
        }
    }

    async function openConfigFile(): Promise<void> {
        try {
            await Logger.info("config.open", "Opening config file.");
            await ConfigLoader.openConfigFile();
        } catch (error) {
            showAppError(
                activeTranslations.app.configOpenErrorTitle,
                activeTranslations.app.configOpenErrorMessage,
                error,
                "config.open",
            );
        }
    }

    async function openSettings(): Promise<void> {
        if (openingSettings) return;
        openingSettings = true;
        try {
            await ConfigLoader.openSettings(activeTranslations.settings.title);
        } catch (error) {
            showAppError(
                activeTranslations.settings.openError,
                activeTranslations.settings.loadError,
                error,
                "settings.open",
            );
        } finally {
            openingSettings = false;
        }
    }

    async function openLogFile(): Promise<void> {
        try {
            await Logger.info("log.open", "Opening log file.");
            await Logger.openLogFile();
        } catch (error) {
            showAppError(
                activeTranslations.app.logOpenErrorTitle,
                activeTranslations.app.logOpenErrorMessage,
                error,
                "log.open",
            );
        }
    }

    async function startWorkday(input: WorkdayStartInput): Promise<void> {
        if (startingWorkday || installingUpdate || dismissingWalkthrough) return;
        if (!session) {
            renderState = WorkdaySession.initialRenderState(
                renderState.setupStartTime,
                renderState.setupDuration,
                activeTranslations.app.configurationMissing,
            );
            return;
        }

        startingWorkday = true;
        try {
            await Logger.info("workday.start", "Starting workday.", input);
            const nextState = await session.start(input);
            if (showWalkthrough && isTimerScreenStatus(nextState.status)) {
                await saveWalkthroughSeen();
                showWalkthrough = false;
            }
            renderState = nextState;
            await Logger.info("workday.start", "Workday start completed.", { status: renderState.status });
        } catch (error) {
            showAppError(
                activeTranslations.app.workdayStartErrorTitle,
                activeTranslations.app.workdayStartErrorMessage,
                error,
                "workday.start",
            );
            return;
        } finally {
            startingWorkday = false;
        }

        if (isTimerScreenStatus(renderState.status)) {
            startTimerUpdates();
        }
    }

    function scheduleUpdateChecks(enabled: boolean): void {
        if (enabled && updateInterval === null) {
            updateInterval = window.setInterval(() => void checkForUpdate(), 24 * 60 * 60 * 1000);
            void checkForUpdate();
        } else if (!enabled && updateInterval !== null) {
            window.clearInterval(updateInterval);
            updateInterval = null;
            updateVersion = null;
            updateFailed = false;
        }
    }

    async function checkForUpdate(): Promise<void> {
        if (checkingForUpdate || updateVersion || installingUpdate) return;
        checkingForUpdate = true;
        try {
            const info = await invoke<UpdateInfo>("check_for_update");
            if (updateInterval !== null) {
                updateVersion = info.check.status === "available" ? info.check.version : null;
                updateInstallMethod = info.installMethod;
            }
        } catch (error) {
            void Logger.warn("updates", "Update check failed.", error);
        } finally {
            checkingForUpdate = false;
        }
    }

    async function installUpdate(): Promise<void> {
        if (!updateVersion || updateInstallMethod !== "appImage" || startingWorkday || installingUpdate || renderState.status !== "setup") return;
        installingUpdate = true;
        updateFailed = false;
        try {
            await invoke("install_update", { version: updateVersion });
        } catch (error) {
            updateFailed = true;
            void Logger.warn("updates", "Update installation failed.", error);
        } finally {
            installingUpdate = false;
        }
    }

    async function finishWorkday(): Promise<void> {
        if (!session) {
            return;
        }

        try {
            await Logger.info("workday.finish", "Finishing workday.");
            renderState = await session.finish();
            stopTimerUpdates();
        } catch (error) {
            showAppError(
                activeTranslations.app.workdayFinishErrorTitle,
                activeTranslations.app.workdayFinishErrorMessage,
                error,
                "workday.finish",
            );
        }
    }

    function dismissEndOfDay(): void {
        if (!session) {
            return;
        }

        try {
            renderState = session.dismissEndOfDay();
            void Logger.info("workday.end_of_day", "Dismissed end-of-day popup.", { status: renderState.status });
        } catch (error) {
            showAppError(
                activeTranslations.app.endOfDayErrorTitle,
                activeTranslations.app.endOfDayDismissErrorMessage,
                error,
                "workday.end_of_day",
            );
        }
    }

    function requestEndOfDay(): void {
        if (!session) {
            return;
        }

        try {
            renderState = session.requestEndOfDay();
            void Logger.info("workday.end_of_day", "Requested end-of-day popup.", { status: renderState.status });
        } catch (error) {
            showAppError(
                activeTranslations.app.endOfDayErrorTitle,
                activeTranslations.app.endOfDayOpenErrorMessage,
                error,
                "workday.end_of_day",
            );
        }
    }

    function startTimerUpdates(): void
    {
        function updateTimerState(): void {
            if (!session) {
                return;
            }

            try {
                renderState = session.tick();
            } catch (error) {
                stopTimerUpdates();
                showAppError(
                    activeTranslations.app.timerErrorTitle,
                    activeTranslations.app.timerErrorMessage,
                    error,
                    "workday.timer",
                );
            }
        }

        stopTimerUpdates();
        updateTimerState();
        timerInterval = window.setInterval(updateTimerState, 1000);
    }

    function stopTimerUpdates(): void {
        if (timerInterval === null) {
            return;
        }

        window.clearInterval(timerInterval);
        timerInterval = null;
    }

    function showAppError(
        title: string,
        message: string,
        error: unknown,
        category: string,
    ): void {
        const details = Logger.details(error);
        appError = { title, message, details };
        void Logger.error(category, message, details);
    }
</script>

{#if isGrassBorderWindow}
    {#if grassBorderState}
        <GrassBorderView
            progressRatio={grassBorderState.progressRatio}
            borders={grassBorderState.borders}
            iconColor={grassBorderState.iconColor}
            iconSize={grassBorderState.iconSize}
            maxIcons={grassBorderState.maxIcons}
            generationPattern={grassBorderState.generationPattern}
            generationSeed={grassBorderState.generationSeed}
            fadeIn={grassBorderState.fadeIn}
            fadeInDurationMs={grassBorderState.fadeInDurationMs}
        />
    {/if}
{:else if isTimerMirrorWindow}
    {#if mirrorState?.status === "overtime"}
        <OvertimeView
            displayValue={mirrorState.displayValue}
            textColor={mirrorState.textColor}
            backgroundColor={mirrorState.backgroundColor}
            theme={mirrorState.theme}
            overlayPosition={mirrorState.overlayPosition}
            alwaysOnTop={mirrorState.alwaysOnTop}
            milkyGlass={mirrorState.milkyGlass}
        />
    {:else if mirrorState}
        <RunTimerView
            displayValue={mirrorState.displayValue}
            textColor={mirrorState.textColor}
            backgroundColor={mirrorState.backgroundColor}
            theme={mirrorState.theme}
            overlayPosition={mirrorState.overlayPosition}
            alwaysOnTop={mirrorState.alwaysOnTop}
            milkyGlass={mirrorState.milkyGlass}
        />
    {/if}
{:else if appError}
    <ErrorPopup
        title={appError.title}
        message={appError.message}
        details={appError.details}
        position={config?.state.endOfDay.position ?? "center"}
        alwaysOnTop={config?.state.endOfDay.alwaysOnTop ?? true}
        translations={activeTranslations.errorPopup}
        onClose={closeApp}
        onOpenConfig={openConfigFile}
        onOpenLog={openLogFile}
    />
{:else if renderState.endOfDayVisible && renderState.endOfDayIsEarly && config}
    <EarlyFinishView
        message={config.state.endOfDay.message}
        theme={stateTheme(config.state.endOfDay)}
        position={config.state.endOfDay.position}
        alwaysOnTop={config.state.endOfDay.alwaysOnTop}
        milkyGlass={config.state.endOfDay.milkyGlass}
        translations={activeTranslations.earlyFinish}
        workedTime={renderState.workedDisplayValue}
        plannedWorkTime={renderState.plannedWorkDisplayValue}
        remainingTime={renderState.remainingDisplayValue}
        startTime={renderState.waitingStartDisplayValue}
        isBeforeStart={renderState.endOfDayIsBeforeStart}
        onContinue={dismissEndOfDay}
        onFinish={finishWorkday}
    />
{:else if renderState.endOfDayVisible && config}
    <EndOfDayView
        message={config.state.endOfDay.message}
        theme={stateTheme(config.state.endOfDay)}
        position={config.state.endOfDay.position}
        alwaysOnTop={config.state.endOfDay.alwaysOnTop}
        milkyGlass={config.state.endOfDay.milkyGlass}
        translations={activeTranslations.endOfDay}
        workedTime={renderState.workedDisplayValue}
        overtime={renderState.overtimeDisplayValue}
        onDismiss={dismissEndOfDay}
        onFinish={finishWorkday}
    />
{:else if isTimerScreen && config && renderState.status === "overtime"}
    <OvertimeView
        displayValue={renderState.timerDisplayValue}
        textColor={renderState.timerTextColor}
        backgroundColor={renderState.timerBackgroundColor}
        theme={stateTheme(config.state.overtime)}
        overlayPosition={config.state.overtime.position}
        alwaysOnTop={config.state.overtime.alwaysOnTop}
        milkyGlass={config.state.overtime.milkyGlass}
        translations={activeTranslations.timer}
        onClick={requestEndOfDay}
    />
{:else if isTimerScreen && config && renderState.status === "waitingForStart"}
    <WaitingForStartView
        startTime={renderState.waitingStartDisplayValue}
        countdown={renderState.waitingCountdownDisplayValue}
        textColor={renderState.waitingTextColor}
        mutedTextColor={renderState.waitingMutedTextColor}
        backgroundColor={renderState.waitingBackgroundColor}
        theme={stateTheme(config.state.waitingForStart)}
        overlayPosition={config.state.waitingForStart.position}
        alwaysOnTop={config.state.waitingForStart.alwaysOnTop}
        milkyGlass={config.state.waitingForStart.milkyGlass}
        translations={activeTranslations.waitingForStart}
        onClick={requestEndOfDay}
    />
{:else if isTimerScreen && config}
    <RunTimerView
        displayValue={renderState.timerDisplayValue}
        textColor={renderState.timerTextColor}
        backgroundColor={renderState.timerBackgroundColor}
        theme={stateTheme(config.state.timer)}
        overlayPosition={config.state.timer.position}
        alwaysOnTop={config.state.timer.alwaysOnTop}
        milkyGlass={config.state.timer.milkyGlass}
        translations={activeTranslations.timer}
        onClick={requestEndOfDay}
    />
{:else if restored}
    <SetupView
        startTime={renderState.setupStartTime}
        duration={renderState.setupDuration}
        error={renderState.setupError}
        dayOff={renderState.setupDayOff}
        disabled={startingWorkday || installingUpdate || dismissingWalkthrough}
        theme={config ? stateTheme(config.state.setup) : DEFAULT_THEME}
        position={config?.state.setup.position ?? "center"}
        alwaysOnTop={config?.state.setup.alwaysOnTop ?? false}
        milkyGlass={config?.state.setup.milkyGlass ?? false}
        translations={activeTranslations.setup}
        {showWalkthrough}
        {updateVersion}
        updating={installingUpdate}
        {updateFailed}
        onStart={startWorkday}
        previewStart={(input, now) => session?.previewStart(input, now) ?? null}
        onDateChange={(now) => {
            if (session) renderState = session.tick(now);
        }}
        onClose={installingUpdate ? undefined : closeApp}
        onToggleWalkthrough={toggleWalkthrough}
        onOpenSettings={openSettings}
        onInstallUpdate={updateInstallMethod === "appImage" ? installUpdate : undefined}
        updateInSettings={updateInstallMethod === "windows"}
        onPostponeUpdate={() => {
            updateVersion = null;
            updateFailed = false;
        }}
    />
{/if}
