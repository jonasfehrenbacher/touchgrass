<script lang="ts">
    import { getCurrentWindow } from "@tauri-apps/api/window";
    import { onDestroy, onMount } from "svelte";
    import { ConfigLoader, type AppConfig } from "./config";
    import { EndOfDayEffects } from "./desktop/EndOfDayEffects";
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
    import OvertimeView from "./views/default/OvertimeView.svelte";
    import RunTimerView from "./views/default/RunTimerView.svelte";
    import SetupView from "./views/default/SetupView.svelte";

    // The Tauri Store persists to the OS app-data directory and survives restarts;
    // plain-browser dev has no backend, so it falls back to webview localStorage.
    const isTauriAvailable = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
    const persistence: WorkdayPersistence = isTauriAvailable
        ? new TauriStoreWorkdayPersistence()
        : new LocalStorageWorkdayPersistence();
    const timerScreenStatuses: WorkdaySessionStatus[] = ["running", "endOfDayPrompt", "overtime"];

    // Dev-only helper: run `touchgrass.reset()` in the webview console to clear the
    // persisted workday and reload. Stripped from production builds.
    if (import.meta.env.DEV) {
        (window as unknown as { touchgrass?: unknown }).touchgrass = {
            reset(): void {
                Promise.resolve(persistence.clear()).then(() => location.reload());
            },
        };
    }

    const endOfDayStatuses: WorkdaySessionStatus[] = ["endOfDayPrompt", "overtime"];

    let config: AppConfig | null = null;
    let session: WorkdaySession | null = null;
    let renderState: WorkdaySessionRenderState = WorkdaySession.initialRenderState();
    let timerInterval: number | null = null;
    let endOfDayNotified = false;

    // Svelte reruns this reactive statement whenever renderState.status changes.
    $: isTimerScreen = timerScreenStatuses.includes(renderState.status);

    // Fire the native end-of-day effects once, the first time the session reaches
    // an end-of-day state, and re-arm when it returns to setup.
    $: if (config) {
        handleEndOfDayEffects(renderState.status, config);
    }

    function handleEndOfDayEffects(status: WorkdaySessionStatus, loadedConfig: AppConfig): void {
        if (endOfDayStatuses.includes(status)) {
            if (!endOfDayNotified) {
                endOfDayNotified = true;
                void EndOfDayEffects.trigger(loadedConfig);
            }
        } else if (status === "setup") {
            endOfDayNotified = false;
        }
    }

    // Reactive vars like isTimerScreen only recompute after the current sync block,
    // so async handlers must check the freshly returned status directly.
    function isTimerScreenStatus(status: WorkdaySessionStatus): boolean {
        return timerScreenStatuses.includes(status);
    }

    onMount(async () => {
        try {
            config = await ConfigLoader.load();
            session = new WorkdaySession(config, persistence);
            renderState = await session.restore();

            if (isTimerScreenStatus(renderState.status)) {
                startTimerUpdates();
            }
        } catch (error) {
            renderState = WorkdaySession.initialRenderState(
                renderState.setupStartTime,
                renderState.setupDuration,
                `Configuration error: ${error instanceof Error ? error.message : String(error)}`,
            );
        }
    });

    onDestroy(() => {
        stopTimerUpdates();
    });

    // The session's `closed` state is terminal but platform-agnostic: it cannot
    // touch the window itself, so the app layer performs the actual teardown
    // when the session enters that state.
    async function closeApp(): Promise<void> {
        if (session) {
            renderState = session.closeSetup();
        }

        try {
            await getCurrentWindow().close();
        } catch {
            window.close();
        }
    }

    async function startWorkday(input: WorkdayStartInput): Promise<void> {
        if (!session) {
            renderState = WorkdaySession.initialRenderState(
                renderState.setupStartTime,
                renderState.setupDuration,
                "Configuration has not loaded.",
            );
            return;
        }

        renderState = await session.start(input);

        if (isTimerScreenStatus(renderState.status)) {
            startTimerUpdates();
        }
    }

    async function finishWorkday(): Promise<void> {
        if (!session) {
            return;
        }

        renderState = await session.finish();
        stopTimerUpdates();
    }

    function dismissEndOfDay(): void {
        if (!session) {
            return;
        }

        renderState = session.dismissEndOfDay();
    }

    function requestEndOfDay(): void {
        if (!session) {
            return;
        }

        renderState = session.requestEndOfDay();
    }

    function startTimerUpdates(): void
    {
        function updateTimerState(): void {
            if (!session) {
                return;
            }

            renderState = session.tick();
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
</script>

{#if renderState.endOfDayVisible && renderState.endOfDayIsEarly && config}
    <EarlyFinishView
        message={config.state.endOfDay.message}
        position={config.state.endOfDay.position}
        alwaysOnTop={config.state.endOfDay.alwaysOnTop}
        onContinue={dismissEndOfDay}
        onFinish={finishWorkday}
    />
{:else if renderState.endOfDayVisible && config}
    <EndOfDayView
        message={config.state.endOfDay.message}
        position={config.state.endOfDay.position}
        alwaysOnTop={config.state.endOfDay.alwaysOnTop}
        onDismiss={dismissEndOfDay}
        onFinish={finishWorkday}
    />
{:else if isTimerScreen && config && renderState.status === "overtime"}
    <OvertimeView
        displayValue={renderState.timerDisplayValue}
        textColor={renderState.timerTextColor}
        backgroundColor={renderState.timerBackgroundColor}
        overlayPosition={config.state.overtime.position}
        alwaysOnTop={config.state.overtime.alwaysOnTop}
        onClick={requestEndOfDay}
    />
{:else if isTimerScreen && config}
    <RunTimerView
        displayValue={renderState.timerDisplayValue}
        textColor={renderState.timerTextColor}
        backgroundColor={renderState.timerBackgroundColor}
        overlayPosition={config.state.timer.position}
        alwaysOnTop={config.state.timer.alwaysOnTop}
        onClick={requestEndOfDay}
    />
{:else}
    <SetupView
        startTime={renderState.setupStartTime}
        duration={renderState.setupDuration}
        error={renderState.setupError}
        disabled={!session}
        position={config?.state.setup.position ?? "center"}
        alwaysOnTop={config?.state.setup.alwaysOnTop ?? false}
        onStart={startWorkday}
        onClose={closeApp}
    />
{/if}
