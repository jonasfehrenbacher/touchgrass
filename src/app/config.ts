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

export function loadConfig(): Promise<AppConfig> {
  return invoke<AppConfig>('get_config');
}
