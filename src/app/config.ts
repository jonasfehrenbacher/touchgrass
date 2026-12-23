import { invoke } from '@tauri-apps/api/core';
import type { Language } from './i18n/translations';

export interface AppConfig {
    language: Language;
    theme: string;
    themes: Record<string, ThemeConfig>;
    state: StateConfig;
    system: SystemConfig;
}

export const SETTINGS_SAVED_EVENT = "touchgrass-settings-saved";

export interface SettingsConfig {
    config: AppConfig;
    source: string;
}

export type SettingsChanges = Record<string, boolean | number | string | TimerTierSetting[] | null>;

export interface TimerTierSetting {
    original_index: number | null;
    min_remaining_ratio: number | null;
    text_color: string;
}

export const WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
export type Weekday = typeof WEEKDAYS[number];

export interface ThemeConfig {
    backgroundColor: string;
    textColor: string;
    mutedTextColor: string;
    primaryColor: string;
    primaryTextColor: string;
    borderColor: string;
    inputBackgroundColor: string;
    dangerColor: string;
}

export interface StateThemeConfig {
    theme?: string | null;
    backgroundColor?: string | null;
    textColor?: string | null;
    mutedTextColor?: string | null;
    primaryColor?: string | null;
    primaryTextColor?: string | null;
    borderColor?: string | null;
    inputBackgroundColor?: string | null;
    dangerColor?: string | null;
}

export interface StateConfig {
    setup: SetupStateConfig;
    timer: TimerStateConfig;
    waitingForStart: WaitingForStartStateConfig;
    overtime: OvertimeStateConfig;
    endOfDay: EndOfDayStateConfig;
}

export interface SetupStateConfig extends StateThemeConfig {
    defaultStartTime: string | null;
    defaultDurationSeconds: number;
    weekdays: Partial<Record<Weekday, WeekdayScheduleConfig>>;
    position: string;
    alwaysOnTop: boolean;
    milkyGlass: boolean;
}

export interface WeekdayScheduleConfig {
    startTime: string | null;
    durationSeconds: number | null;
    working: boolean | null;
}

export interface TimerStateConfig extends StateThemeConfig {
    position: string;
    alwaysOnTop: boolean;
    showSeconds: boolean;
    showPhaseLabel: boolean;
    milkyGlass: boolean;
    backgroundColor: string;
    grassBorder: GrassBorderConfig;
    tiers: TimerTierConfig[];
}

export type GrassBorderEdge = "left" | "top" | "right" | "bottom";
export type GrassBorderMonitorMode = "main" | "all";
export type GrassBorderGrowthState = "timer" | "overtime";
export type GrassBorderGenerationPattern =
    | "ordered"
    | "random"
    | "random_alternating_borders"
    | "random_exponential"
    | "center_out"
    | "corners_in"
    | "balanced"
    | "clustered";

export interface GrassBorderConfig {
    enabled: boolean;
    growthState: GrassBorderGrowthState;
    borders: GrassBorderEdge[];
    monitors: GrassBorderMonitorMode;
    iconSize: number;
    maxIcons: number;
    overtimeGrowthDurationSeconds: number;
    generationPattern: GrassBorderGenerationPattern;
    fadeIn: boolean;
    fadeInDurationMs: number;
}

export interface TimerTierConfig {
    minRemainingRatio: number | null;
    textColor: string;
}

export interface WaitingForStartStateConfig extends StateThemeConfig {
    position: string;
    alwaysOnTop: boolean;
    showSeconds: boolean;
    milkyGlass: boolean;
    textColor: string;
    mutedTextColor: string;
    backgroundColor: string;
}

export interface OvertimeStateConfig extends StateThemeConfig {
    countUp: boolean;
    textColor: string;
    backgroundColor: string;
    position: string;
    alwaysOnTop: boolean;
    milkyGlass: boolean;
}

export interface EndOfDayStateConfig extends StateThemeConfig {
    showPopup: boolean;
    message: string;
    position: string;
    alwaysOnTop: boolean;
    milkyGlass: boolean;
}

export interface SystemConfig {
    autostart: AutostartConfig;
    endOfDay: SystemEndOfDayConfig;
    display: SystemDisplayConfig;
    updates: { checkAutomatically: boolean };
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

export interface SystemDisplayConfig {
    mirrorTimerOnAllMonitors: boolean;
    showTrayIcon: boolean;
}

export const DEFAULT_THEME: ThemeConfig = {
    backgroundColor: 'rgba(39, 39, 42, 0.95)',
    textColor: 'rgba(244, 244, 245, 1)',
    mutedTextColor: 'rgba(178, 178, 187, 1)',
    primaryColor: 'rgba(134, 239, 172, 1)',
    primaryTextColor: 'rgba(20, 83, 45, 1)',
    borderColor: 'rgba(136, 136, 151, 1)',
    inputBackgroundColor: 'rgba(24, 24, 27, 0.96)',
    dangerColor: 'rgba(252, 165, 165, 1)',
};

const EMPTY_STATE_THEME: StateThemeConfig = {
    theme: null,
    backgroundColor: null,
    textColor: null,
    mutedTextColor: null,
    primaryColor: null,
    primaryTextColor: null,
    borderColor: null,
    inputBackgroundColor: null,
    dangerColor: null,
};

export function resolveStateTheme(config: AppConfig, state: StateThemeConfig): ThemeConfig {
    const themeName = state.theme ?? config.theme;
    const baseTheme = config.themes[themeName] ?? config.themes[config.theme] ?? DEFAULT_THEME;

    return {
        backgroundColor: state.backgroundColor ?? baseTheme.backgroundColor,
        textColor: state.textColor ?? baseTheme.textColor,
        mutedTextColor: state.mutedTextColor ?? baseTheme.mutedTextColor,
        primaryColor: state.primaryColor ?? baseTheme.primaryColor,
        primaryTextColor: state.primaryTextColor ?? baseTheme.primaryTextColor,
        borderColor: state.borderColor ?? baseTheme.borderColor,
        inputBackgroundColor: state.inputBackgroundColor ?? baseTheme.inputBackgroundColor,
        dangerColor: state.dangerColor ?? baseTheme.dangerColor,
    };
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
        language: 'en',
        theme: 'dark',
        themes: {
            dark: DEFAULT_THEME,
            light: {
                backgroundColor: 'rgba(248, 250, 252, 0.96)',
                textColor: 'rgba(24, 24, 27, 1)',
                mutedTextColor: 'rgba(71, 85, 105, 1)',
                primaryColor: 'rgba(22, 101, 52, 1)',
                primaryTextColor: 'rgba(255, 255, 255, 1)',
                borderColor: 'rgba(112, 125, 144, 1)',
                inputBackgroundColor: 'rgba(255, 255, 255, 0.97)',
                dangerColor: 'rgba(185, 28, 28, 1)',
            },
        },
        state: {
            setup: { ...EMPTY_STATE_THEME, defaultStartTime: null, defaultDurationSeconds: 28800, weekdays: {}, position: 'center', alwaysOnTop: true, milkyGlass: true },
            timer: {
                ...EMPTY_STATE_THEME,
                position: 'bottom-left',
                alwaysOnTop: true,
                showSeconds: true,
                showPhaseLabel: true,
                milkyGlass: true,
                backgroundColor: 'rgba(18, 18, 18, 0.94)',
                grassBorder: {
                    enabled: true,
                    growthState: 'timer',
                    borders: ['left', 'top', 'right', 'bottom'],
                    monitors: 'main',
                    iconSize: 32,
                    maxIcons: 96,
                    overtimeGrowthDurationSeconds: 3600,
                    generationPattern: 'ordered',
                    fadeIn: true,
                    fadeInDurationMs: 600,
                },
                tiers: [
                    { minRemainingRatio: 0.5, textColor: 'rgba(0, 200, 83, 1)' },
                    { minRemainingRatio: 0.0, textColor: 'rgba(255, 152, 0, 1)' },
                ],
            },
            waitingForStart: {
                ...EMPTY_STATE_THEME,
                position: 'bottom-left',
                alwaysOnTop: true,
                showSeconds: true,
                milkyGlass: true,
                textColor: 'rgba(244, 244, 245, 1)',
                mutedTextColor: 'rgba(161, 161, 170, 1)',
                backgroundColor: 'rgba(18, 18, 18, 0.94)',
            },
            overtime: { ...EMPTY_STATE_THEME, countUp: true, textColor: 'rgba(251, 113, 133, 1)', backgroundColor: 'rgba(18, 18, 18, 0.94)', position: 'bottom-left', alwaysOnTop: true, milkyGlass: true },
            endOfDay: { ...EMPTY_STATE_THEME, showPopup: true, message: 'Touch grass.', position: 'center', alwaysOnTop: true, milkyGlass: true },
        },
        system: {
            autostart: { enabled: true },
            endOfDay: { notification: true, sound: true, soundVolume: 0.2, soundFile: null },
            display: { mirrorTimerOnAllMonitors: false, showTrayIcon: false },
            updates: { checkAutomatically: false },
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
     * Opens the user `touchgrass.toml` with the OS default application.
     */
    static openConfigFile(): Promise<void> {
        if (!this.isTauriAvailable()) {
            return Promise.reject(new Error('Tauri backend is unavailable.'));
        }

        return invoke<void>('open_config_file');
    }

    static openSettings(title: string): Promise<void> {
        if (this.isTauriAvailable()) {
            return invoke('open_settings', { title });
        }

        const url = new URL(window.location.href);
        url.searchParams.set('touchgrass_window', 'settings');
        window.open(url, 'touchgrass-settings', 'popup,width=820,height=620');
        return Promise.resolve();
    }

    static loadSettings(): Promise<SettingsConfig> {
        if (this.isTauriAvailable()) {
            return invoke('get_settings');
        }

        return this.load().then((config) => ({ config, source: '' }));
    }

    static saveSettings(source: string, changes: SettingsChanges): Promise<SettingsConfig> {
        if (!this.isTauriAvailable()) {
            return Promise.reject(new Error('Saving settings requires the desktop app.'));
        }

        return invoke('save_settings', { source, changes });
    }

    static pickSoundFile(title: string, filter: string): Promise<string | null> {
        if (!this.isTauriAvailable()) {
            return Promise.reject(new Error('Choosing a sound file requires the desktop app.'));
        }

        return invoke('pick_sound_file', { title, filter });
    }

    /**
     * Returns whether the Tauri runtime (and therefore the `invoke` IPC bridge) is present.
     */
    private static isTauriAvailable(): boolean {
        return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
    }
}
