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
import { invoke } from '@tauri-apps/api/core';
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
        if (filePath && EndOfDayEffects.isTauriAvailable()) {
            try {
                await EndOfDayEffects.playConfiguredSound(volume);
                return;
            } catch (error) {
                await Logger.warn('end_of_day.sound', 'Custom sound file failed, falling back to chime.', error);
            }
        }

        EndOfDayEffects.playChime(volume);
    }

    private static async playConfiguredSound(volume: number): Promise<void> {
        const data = await invoke<ArrayBuffer | number[]>('read_configured_sound');
        const context = EndOfDayEffects.createAudioContext();
        if (!context) return;

        try {
            const source = context.createBufferSource();
            source.buffer = await context.decodeAudioData(Array.isArray(data) ? Uint8Array.from(data).buffer : data);
            const gain = context.createGain();
            gain.gain.value = Math.min(1, Math.max(0, volume));
            source.connect(gain).connect(context.destination);
            source.onended = () => void context.close();
            source.start();
        } catch (error) {
            void context.close();
            throw error;
        }
    }

    private static createAudioContext(): AudioContext | undefined {
        const AudioContextClass =
            window.AudioContext ??
            (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        return AudioContextClass ? new AudioContextClass() : undefined;
    }

    private static playChime(volume: number): void {
        try {
            const context = EndOfDayEffects.createAudioContext();
            if (!context) return;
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
