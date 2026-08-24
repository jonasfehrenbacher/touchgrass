/**
 * Native end-of-day effects: OS notification and an optional chime.
 *
 * These are desktop-integration concerns, kept out of the workday domain and the
 * views. Both effects are gated by configuration and degrade gracefully when the
 * Tauri backend is absent (plain-browser dev).
 */
import {
    isPermissionGranted,
    requestPermission,
    sendNotification,
} from '@tauri-apps/plugin-notification';
import { convertFileSrc } from '@tauri-apps/api/core';
import type { AppConfig } from '../config';
import { Logger } from '../Logger';

export class EndOfDayEffects {
    /**
     * Fires the configured end-of-day effects. Safe to call regardless of platform;
     * disabled effects and unavailable APIs are simply skipped.
     */
    static async trigger(config: AppConfig): Promise<void> {
        await Logger.info('end_of_day.effects', 'Triggering end-of-day effects.');

        if (config.system.endOfDay.notification) {
            await EndOfDayEffects.showNotification(config.state.endOfDay.message);
        }

        if (config.system.endOfDay.sound) {
            await EndOfDayEffects.playSound(
                config.system.endOfDay.soundVolume,
                config.system.endOfDay.soundFile,
            );
        }
    }

    private static isTauriAvailable(): boolean {
        return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
    }

    private static async showNotification(message: string): Promise<void> {
        if (!EndOfDayEffects.isTauriAvailable()) {
            return;
        }

        try {
            let granted = await isPermissionGranted();

            if (!granted) {
                granted = (await requestPermission()) === 'granted';
            }

            if (granted) {
                sendNotification({ title: 'touchgrass', body: message });
            }
        } catch (error) {
            await Logger.warn('end_of_day.notification', 'End-of-day notification failed.', error);
        }
    }

    private static async playSound(volume: number, filePath: string | null): Promise<void> {
        if (filePath) {
            try {
                const url = convertFileSrc(filePath);
                const audio = new Audio(url);
                audio.volume = Math.min(1, Math.max(0, volume));
                await audio.play();
                return;
            } catch (error) {
                await Logger.warn('end_of_day.sound', 'Custom sound file failed, falling back to chime.', error);
            }
        }

        EndOfDayEffects.playChime(volume);
    }

    private static playChime(volume: number): void {
        try {
            const AudioContextClass =
                window.AudioContext ??
                (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

            if (!AudioContextClass) {
                return;
            }

            const context = new AudioContextClass();
            const oscillator = context.createOscillator();
            const gain = context.createGain();

            oscillator.type = 'sine';
            oscillator.frequency.value = 880;

            // Short fade-in/out envelope so the chime is soft rather than a hard click.
            const peak = Math.max(0.0001, volume);
            const now = context.currentTime;
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.exponentialRampToValueAtTime(peak, now + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);

            oscillator.connect(gain).connect(context.destination);
            oscillator.start(now);
            oscillator.stop(now + 0.42);
            oscillator.onended = () => void context.close();
        } catch (error) {
            void Logger.warn('end_of_day.sound', 'End-of-day sound failed.', error);
        }
    }
}
