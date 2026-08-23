import { invoke } from '@tauri-apps/api/core';

export interface AppConfig {
    workday: WorkdayConfig;
    timer: TimerConfig;
    startup: StartupConfig;
    overtime: OvertimeConfig;
    endOfDay: EndOfDayConfig;
}

export interface WorkdayConfig {
    defaultDurationSeconds: number;
}

export interface TimerConfig {
    position: string;
    alwaysOnTop: boolean;
    showSeconds: boolean;
    backgroundColor: string;
    states: TimerStatesConfig;
}

export interface TimerStatesConfig {
    working: TimerStateConfig;
    ending: TimerStateConfig;
    overtime: TimerStateConfig;
}

export interface TimerStateConfig {
    minRemainingRatio: number | null;
    textColor: string;
}

export interface StartupConfig {
    launchOnBoot: boolean;
}

export interface OvertimeConfig {
    countUp: boolean;
}

export interface EndOfDayConfig {
    notification: boolean;
    sound: boolean;
    showPopup: boolean;
    message: string;
}

/**
 * Loads the runtime configuration from the Tauri backend.
 */
export class ConfigLoader {
    /**
     * Frontend fallback mirroring the Rust `Defaults` in src-tauri/src/config.rs.
     * Used only when running outside Tauri (plain-browser dev), so the UI can be
     * debugged without the Rust backend.
     */
    private static readonly DEV_FALLBACK_CONFIG: AppConfig = {
        workday: { defaultDurationSeconds: 28800 },
        timer: {
            position: 'bottom-left',
            alwaysOnTop: true,
            showSeconds: true,
            backgroundColor: '#000000',
            states: {
                working: { minRemainingRatio: 0.5, textColor: '#00c853' },
                ending: { minRemainingRatio: 0.0, textColor: '#ff9800' },
                overtime: { minRemainingRatio: null, textColor: '#f44336' },
            },
        },
        startup: { launchOnBoot: true },
        overtime: { countUp: true },
        endOfDay: { notification: true, sound: true, showPopup: true, message: 'Touch grass.' },
    };

    /**
     * Loads the configuration, falling back to dev defaults when Tauri is absent.
     */
    static load(): Promise<AppConfig> {
        if (!this.isTauriAvailable()) {
            if (import.meta.env.DEV) {
                console.warn('[touchgrass] Tauri backend not detected; using dev fallback config.');
                return Promise.resolve(this.DEV_FALLBACK_CONFIG);
            }

            return Promise.reject(new Error('Tauri backend is unavailable.'));
        }

        return invoke<AppConfig>('get_config');
    }

    /**
     * Returns whether the Tauri runtime (and therefore the `invoke` IPC bridge) is present.
     */
    private static isTauriAvailable(): boolean {
        return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
    }
}
