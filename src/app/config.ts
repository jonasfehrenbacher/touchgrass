import { invoke } from '@tauri-apps/api/core';

export interface AppConfig {
    state: StateConfig;
    system: SystemConfig;
}

export interface StateConfig {
    setup: SetupStateConfig;
    timer: TimerStateConfig;
    overtime: OvertimeStateConfig;
    endOfDay: EndOfDayStateConfig;
}

export interface SetupStateConfig {
    defaultDurationSeconds: number;
    position: string;
    alwaysOnTop: boolean;
}

export interface TimerStateConfig {
    position: string;
    alwaysOnTop: boolean;
    showSeconds: boolean;
    backgroundColor: string;
    tiers: TimerTierConfig[];
}

export interface TimerTierConfig {
    minRemainingRatio: number | null;
    textColor: string;
}

export interface OvertimeStateConfig {
    countUp: boolean;
    textColor: string;
    backgroundColor: string;
    position: string;
    alwaysOnTop: boolean;
}

export interface EndOfDayStateConfig {
    showPopup: boolean;
    message: string;
    position: string;
    alwaysOnTop: boolean;
}

export interface SystemConfig {
    autostart: AutostartConfig;
    endOfDay: SystemEndOfDayConfig;
}

export interface AutostartConfig {
    enabled: boolean;
}

export interface SystemEndOfDayConfig {
    notification: boolean;
    sound: boolean;
    soundVolume: number;
    soundFile: string | null;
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
        state: {
            setup: { defaultDurationSeconds: 28800, position: 'center', alwaysOnTop: true },
            timer: {
                position: 'bottom-left',
                alwaysOnTop: true,
                showSeconds: true,
                backgroundColor: '#000000',
                tiers: [
                    { minRemainingRatio: 0.5, textColor: '#00c853' },
                    { minRemainingRatio: 0.0, textColor: '#ff9800' },
                ],
            },
            overtime: { countUp: true, textColor: '#f44336', backgroundColor: '#000000', position: 'bottom-left', alwaysOnTop: true },
            endOfDay: { showPopup: true, message: 'Touch grass.', position: 'center', alwaysOnTop: true },
        },
        system: {
            autostart: { enabled: true },
            endOfDay: { notification: true, sound: true, soundVolume: 0.2, soundFile: null },
        },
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
