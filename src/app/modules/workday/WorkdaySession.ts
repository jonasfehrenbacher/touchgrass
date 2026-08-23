import { StateMachine, type StateTransition } from "../../../core/state/StateMachine";
import { Duration } from "../../../core/time/Duration";
import type { AppConfig } from "../../config";
import { Workday } from "./Workday";
import { WorkdayTimer, type TimerState } from "./WorkdayTimer";
import type { WorkdayPersistence } from "./persistence/WorkdayPersistence";

export type WorkdaySessionStatus = "setup" | "running" | "endOfDayPrompt" | "overtime" | "closed";
type WorkdaySessionEvent = "restoreActive" | "start" | "closeSetup" | "showEndOfDay" | "enterOvertime" | "dismissEndOfDay" | "finish";

/**
 * Raw values submitted by SetupView.
 */
export interface WorkdayStartInput {
    startTime: string;
    duration: string;
}

/**
 * View-ready state for the default views. It contains text and colors, but no DOM,
 * component, or platform behavior.
 */
export interface WorkdaySessionRenderState {
    status: WorkdaySessionStatus;
    setupStartTime: string;
    setupDuration: string;
    setupError: string;
    timerDisplayValue: string;
    timerState: TimerState;
    timerTextColor: string;
    timerBackgroundColor: string;
    endOfDayVisible: boolean;
}

interface TimerRenderState {
    displayValue: string;
    state: TimerState;
    textColor: string;
}

const TRANSITIONS: readonly StateTransition<WorkdaySessionStatus, WorkdaySessionEvent>[] = [
    { from: "setup", event: "restoreActive", to: "running" },
    { from: "setup", event: "start", to: "running" },
    { from: "setup", event: "closeSetup", to: "closed" },
    { from: "running", event: "showEndOfDay", to: "endOfDayPrompt" },
    { from: "running", event: "enterOvertime", to: "overtime" },
    { from: "running", event: "finish", to: "setup" },
    { from: "endOfDayPrompt", event: "dismissEndOfDay", to: "overtime" },
    { from: "endOfDayPrompt", event: "finish", to: "setup" },
    { from: "overtime", event: "finish", to: "setup" },
];

/*******************************************************************************************************************

 ██    ██   █████   █████   ██  ██  █████     ██    ██   ██   █████  ██████   █████   █████  ████   █████   ██   ██  
 ██ ██ ██  ██   ██  ██  ██  ██ ██   ██  ██   ████    ██ ██   ██      ██      ██      ██       ██   ██   ██  ███  ██  
 ██ ██ ██  ██   ██  █████   ████    ██   ██ ██  ██    ███     ████   █████    ████    ████    ██   ██   ██  ██ █ ██  
 ████████  ██   ██  ██ ██   ██ ██   ██   ██ ██  ██    ██         ██  ██          ██      ██   ██   ██   ██  ██  ███  
 ███  ███  ██   ██  ██  ██  ██  ██  ██  ██  ██████    ██         ██  ██          ██      ██   ██   ██   ██  ██   ██  
 ██    ██   █████   ██  ██  ██  ██  █████   ██  ██    ██     ████    ██████  ████    ████    ████   █████   ██   ██  

*******************************************************************************************************************/
/**
 * Coordinates one active workday session.
 *
 * WorkdaySession owns the app-specific flow around the workday domain:
 * setup input parsing, persistence, timer render state, and transitions between
 * setup, running, end-of-day prompt, overtime, and closed states.
 *
 * It does not render UI. Svelte views consume its render state and emit user
 * actions back into the session.
 */
export class WorkdaySession
{
    static initialRenderState(
        setupStartTime = "",
        setupDuration = "",
        setupError = "",
    ): WorkdaySessionRenderState {
        return {
            status: "setup",
            setupStartTime,
            setupDuration,
            setupError,
            timerDisplayValue: "",
            timerState: "working",
            timerTextColor: "",
            timerBackgroundColor: "",
            endOfDayVisible: false,
        };
    }

    private readonly state = new StateMachine<WorkdaySessionStatus, WorkdaySessionEvent>("setup", TRANSITIONS);
    private readonly setupInputParser = new WorkdaySession.SetupInputParser();
    private readonly timerTextFormatter = new WorkdaySession.TimerTextFormatter();
    private workday: Workday | null = null;
    private setupStartTime: string;
    private setupDuration: string;
    private setupError = "";
    private endOfDayShown = false;

    constructor(
        private readonly config: AppConfig,
        private readonly persistence: WorkdayPersistence,
        now = new Date(),
    ) {
        this.setupStartTime = this.setupInputParser.formatStartTime(now);
        this.setupDuration = this.setupInputParser.formatDuration(config.workday.defaultDurationSeconds);
    }

    async restore(now = new Date()): Promise<WorkdaySessionRenderState> {
        const restoredWorkday = await this.persistence.load();

        if (!restoredWorkday?.active) {
            return this.renderState();
        }

        this.workday = restoredWorkday;
        this.state.send("restoreActive");

        return this.tick(now);
    }

    /**
     * Validates setup strings, starts a workday, persists it, and enters running state.
     */
    async start(input: WorkdayStartInput, now = new Date()): Promise<WorkdaySessionRenderState> {
        this.setupStartTime = input.startTime;
        this.setupDuration = input.duration;

        const startTime = this.setupInputParser.parseStartTime(input.startTime, now);
        const durationSeconds = this.setupInputParser.parseDurationSeconds(input.duration);

        if (!startTime || !durationSeconds) {
            this.setupError = !startTime
                ? "Start time must be a valid local time."
                : "Work duration must be HH:MM or HH:MM:SS and greater than zero.";
            return this.renderState();
        }

        this.workday = Workday.start(startTime, Duration.seconds(durationSeconds));
        await this.persistence.save(this.workday);
        this.setupError = "";
        this.endOfDayShown = false;
        this.state.send("start");

        return this.tick(now);
    }

    /**
     * Re-reads timer state from absolute timestamps and performs end-of-day transitions.
     */
    tick(now = new Date()): WorkdaySessionRenderState {
        const timer = this.readTimer(now);

        if (timer?.state === "overtime" && this.state.current === "running") {
            const event = this.config.endOfDay.showPopup && !this.endOfDayShown
                ? "showEndOfDay"
                : "enterOvertime";

            this.endOfDayShown = event === "showEndOfDay" || this.endOfDayShown;
            this.state.send(event);
        }

        return this.renderState(timer);
    }

    /**
     * Closes only the popup state; overtime continues running.
     */
    dismissEndOfDay(now = new Date()): WorkdaySessionRenderState {
        this.sendIfAllowed("dismissEndOfDay");
        return this.renderState(this.readTimer(now));
    }

    /**
     * Clears persistence and returns to setup defaults.
     */
    async finish(now = new Date()): Promise<WorkdaySessionRenderState> {
        this.workday = this.workday?.finish() ?? null;
        await this.persistence.clear();
        this.workday = null;
        this.endOfDayShown = false;
        this.setupStartTime = this.setupInputParser.formatStartTime(now);
        this.sendIfAllowed("finish");

        return this.renderState();
    }

    closeSetup(): WorkdaySessionRenderState {
        this.sendIfAllowed("closeSetup");
        return this.renderState();
    }

    /**
     * Converts internal session state into the data shape consumed by Svelte views.
     */
    private renderState(timer: TimerRenderState | null = null): WorkdaySessionRenderState {
        return {
            status: this.state.current,
            setupStartTime: this.setupStartTime,
            setupDuration: this.setupDuration,
            setupError: this.setupError,
            timerDisplayValue: timer?.displayValue ?? "",
            timerState: timer?.state ?? "working",
            timerTextColor: timer?.textColor ?? "",
            timerBackgroundColor: this.config.timer.backgroundColor,
            endOfDayVisible: this.state.current === "endOfDayPrompt",
        };
    }

    /**
     * Reads workday timer data without changing session state.
     */
    private readTimer(now: Date): TimerRenderState | null {
        if (!this.workday || this.state.current === "setup" || this.state.current === "closed") {
            return null;
        }

        const timer = new WorkdayTimer(this.workday, this.config.timer);
        const state = timer.getTimerState(now);
        const countUp = state === "overtime" && this.config.overtime.countUp;
        const duration = countUp ? timer.getOvertime(now) : timer.getRemainingTime(now);

        return {
            displayValue: this.timerTextFormatter.formatDuration(duration, this.config.timer.showSeconds, countUp, state),
            state,
            textColor: this.config.timer.states[state].textColor,
        };
    }

    private sendIfAllowed(event: WorkdaySessionEvent): void {
        if (this.state.can(event)) {
            this.state.send(event);
        }
    }

    /******************************************************************************************************************************

      █████  ██████  ██████  ██  ██  █████   ████  ██   ██  █████   ██  ██  ██████  █████     ██    █████    █████  ██████  █████   
     ██      ██        ██    ██  ██  ██  ██   ██   ███  ██  ██  ██  ██  ██    ██    ██  ██   ████   ██  ██  ██      ██      ██  ██  
      ████   █████     ██    ██  ██  █████    ██   ██ █ ██  █████   ██  ██    ██    █████   ██  ██  █████    ████   █████   █████   
         ██  ██        ██    ██  ██  ██       ██   ██  ███  ██      ██  ██    ██    ██      ██  ██  ██ ██       ██  ██      ██ ██   
         ██  ██        ██    ██  ██  ██       ██   ██   ██  ██      ██  ██    ██    ██      ██████  ██  ██      ██  ██      ██  ██  
     ████    ██████    ██     ████   ██      ████  ██   ██  ██       ████     ██    ██      ██  ██  ██  ██  ████    ██████  ██  ██  

    ******************************************************************************************************************************/
    /**
     * Interprets raw setup form values. SetupView owns the actual input fields;
     * this parser only converts their strings into domain values or default text.
     */
    private static readonly SetupInputParser = class
    {
        parseStartTime(value: string, now: Date): Date | null {
            const match = /^(\d{2}):(\d{2})$/.exec(value);
            const hours = match ? Number(match[1]) : 24;
            const minutes = match ? Number(match[2]) : 60;

            if (hours > 23 || minutes > 59) {
                return null;
            }

            const startTime = new Date(now);
            startTime.setHours(hours, minutes, 0, 0);

            return startTime;
        }

        parseDurationSeconds(value: string): number | null {
            const match = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim());

            if (!match) {
                return null;
            }

            const hours = Number(match[1]);
            const minutes = Number(match[2]);
            const seconds = match[3] ? Number(match[3]) : 0;

            if (minutes > 59 || seconds > 59) {
                return null;
            }

            const totalSeconds = hours * 3600 + minutes * 60 + seconds;

            return totalSeconds > 0 ? totalSeconds : null;
        }

        formatStartTime(date: Date): string {
            return `${this.pad(date.getHours())}:${this.pad(date.getMinutes())}`;
        }

        formatDuration(totalSeconds: number): string {
            const hours = Math.floor(totalSeconds / 3600);
            const minutes = Math.floor((totalSeconds % 3600) / 60);
            const seconds = totalSeconds % 60;
            const value = `${this.pad(hours)}:${this.pad(minutes)}`;

            return seconds === 0 ? value : `${value}:${this.pad(seconds)}`;
        }

        private pad(value: number): string {
            return value.toString().padStart(2, "0");
        }
    };

    /*************************************************************************************************************************************************

     ██████  ████  ██   ██  ██████  █████   ██████  ██████  ██   ██  ██████  ██████   █████   █████   ██   ██    ██    ██████  ██████  ██████  █████   
       ██     ██   ███ ███  ██      ██  ██    ██    ██       ██ ██     ██    ██      ██   ██  ██  ██  ███ ███   ████     ██      ██    ██      ██  ██  
       ██     ██   ██ █ ██  █████   █████     ██    █████     ███      ██    █████   ██   ██  █████   ██ █ ██  ██  ██    ██      ██    █████   █████   
       ██     ██   ██   ██  ██      ██ ██     ██    ██       ██ ██     ██    ██      ██   ██  ██ ██   ██   ██  ██  ██    ██      ██    ██      ██ ██   
       ██     ██   ██   ██  ██      ██  ██    ██    ██      ██   ██    ██    ██      ██   ██  ██  ██  ██   ██  ██████    ██      ██    ██      ██  ██  
       ██    ████  ██   ██  ██████  ██  ██    ██    ██████  ██   ██    ██    ██       █████   ██  ██  ██   ██  ██  ██    ██      ██    ██████  ██  ██  

    *************************************************************************************************************************************************/
    /**
     * Formats timer values as text for views. This is not UI rendering: Svelte
     * still owns markup, CSS, and layout. The formatter only applies timer
     * display rules such as seconds visibility and overtime prefixing.
     */
    private static readonly TimerTextFormatter = class
    {
        formatDuration(
            duration: Duration,
            showSeconds: boolean,
            includeOvertimeSign: boolean,
            state: TimerState,
        ): string {
            const wholeSeconds = state === "overtime"
                ? Math.floor(duration.asSeconds())
                : Math.ceil(duration.asSeconds());
            const seconds = showSeconds ? wholeSeconds : this.roundForMinuteDisplay(wholeSeconds, state);
            const value = `${this.pad(Math.floor(seconds / 3600))}:${this.pad(Math.floor((seconds % 3600) / 60))}`;
            const prefix = includeOvertimeSign ? "+" : "";

            return showSeconds ? `${prefix}${value}:${this.pad(seconds % 60)}` : `${prefix}${value}`;
        }

        private roundForMinuteDisplay(seconds: number, state: TimerState): number {
            const minutes = state === "overtime" ? Math.floor(seconds / 60) : Math.ceil(seconds / 60);

            return minutes * 60;
        }

        private pad(value: number): string {
            return value.toString().padStart(2, "0");
        }
    };
}
