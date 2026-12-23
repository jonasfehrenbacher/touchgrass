import { BaseState, StateMachine, type State, type StateTransition } from "../../../core/state";
import { Duration } from "../../../core/time/Duration";
import { WEEKDAYS, type AppConfig } from "../../config";
import { I18N } from "../../i18n/I18N";
import { SetupInputParser } from "./SetupInputParser";
import { Workday } from "./Workday";
import { WorkdayTimer, type CountdownPhase } from "./WorkdayTimer";
import type { WorkdayPersistence } from "./persistence/WorkdayPersistence";

export type WorkdaySessionStatus = "setup" | "waitingForStart" | "running" | "endOfDayPrompt" | "overtime" | "closed";
type WorkdaySessionEvent = "restoreWaiting" | "restoreActive" | "startWaiting" | "start" | "closeSetup" | "enterRunning" | "showEndOfDay" | "enterOvertime" | "dismissEndOfDay" | "continueWaiting" | "continueRunning" | "finish";

/**
 * Raw values submitted by SetupView.
 */
export interface WorkdayStartInput {
    /**
     * Start clock time as "HH:MM", or an empty string to start at the current time.
     */
    startTime: string;
    duration: string;
}

export interface WorkdayStartPreview {
    startTime: Date;
    endTime: Date;
    status: "waitingForStart" | "running" | "overtime";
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
    setupDayOff: boolean;
    waitingStartDisplayValue: string;
    waitingCountdownDisplayValue: string;
    waitingTextColor: string;
    waitingMutedTextColor: string;
    waitingBackgroundColor: string;
    timerDisplayValue: string;
    timerPhase: CountdownPhase | "overtime";
    workedDisplayValue: string;
    plannedWorkDisplayValue: string;
    remainingDisplayValue: string;
    overtimeDisplayValue: string;
    timerTextColor: string;
    timerBackgroundColor: string;
    timerProgressRatio: number;
    timerElapsedSeconds: number;
    timerPlannedSeconds: number;
    timerOvertimeSeconds: number;
    timerGenerationSeed: number;
    endOfDayVisible: boolean;
    endOfDayIsEarly: boolean;
    endOfDayIsBeforeStart: boolean;
}

const TRANSITIONS: readonly StateTransition<WorkdaySessionStatus, WorkdaySessionEvent>[] = [
    { from: "setup", event: "restoreWaiting", to: "waitingForStart" },
    { from: "setup", event: "restoreActive", to: "running" },
    { from: "setup", event: "startWaiting", to: "waitingForStart" },
    { from: "setup", event: "start", to: "running" },
    { from: "setup", event: "closeSetup", to: "closed" },
    { from: "waitingForStart", event: "enterRunning", to: "running" },
    { from: "waitingForStart", event: "showEndOfDay", to: "endOfDayPrompt" },
    { from: "running", event: "showEndOfDay", to: "endOfDayPrompt" },
    { from: "running", event: "enterOvertime", to: "overtime" },
    { from: "running", event: "finish", to: "setup" },
    { from: "endOfDayPrompt", event: "dismissEndOfDay", to: "overtime" },
    { from: "endOfDayPrompt", event: "continueWaiting", to: "waitingForStart" },
    { from: "endOfDayPrompt", event: "continueRunning", to: "running" },
    { from: "endOfDayPrompt", event: "finish", to: "setup" },
    { from: "overtime", event: "showEndOfDay", to: "endOfDayPrompt" },
    { from: "overtime", event: "finish", to: "setup" },
];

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
 * still owns markup, CSS, and layout. The formatter only applies timer display
 * rules such as seconds visibility and overtime prefixing.
 */
class TimerTextFormatter {
    format(
        duration: Duration,
        showSeconds: boolean,
        includeOvertimeSign: boolean,
        isOvertime: boolean,
    ): string {
        const wholeSeconds = isOvertime
            ? Math.floor(duration.asSeconds())
            : Math.ceil(duration.asSeconds());
        const seconds = showSeconds ? wholeSeconds : this.roundForMinuteDisplay(wholeSeconds, isOvertime);
        const value = `${this.pad(Math.floor(seconds / 3600))}:${this.pad(Math.floor((seconds % 3600) / 60))}`;
        const prefix = includeOvertimeSign ? "+" : "";

        return showSeconds ? `${prefix}${value}:${this.pad(seconds % 60)}` : `${prefix}${value}`;
    }

    private roundForMinuteDisplay(seconds: number, isOvertime: boolean): number {
        const minutes = isOvertime ? Math.floor(seconds / 60) : Math.ceil(seconds / 60);

        return minutes * 60;
    }

    private pad(value: number): string {
        return value.toString().padStart(2, "0");
    }
}

class DurationSummaryFormatter {
    formatLive(duration: Duration, roundUp = false): string {
        const wholeSeconds = Math.max(0, roundUp ? Math.ceil(duration.asSeconds()) : Math.floor(duration.asSeconds()));
        const hours = Math.floor(wholeSeconds / 3600);
        const minutes = Math.floor((wholeSeconds % 3600) / 60);
        const seconds = wholeSeconds % 60;

        return `${this.pad(hours)}:${this.pad(minutes)}:${this.pad(seconds)}`;
    }

    formatFixed(duration: Duration): string {
        const wholeSeconds = Math.max(0, Math.floor(duration.asSeconds()));
        const hours = Math.floor(wholeSeconds / 3600);
        const minutes = Math.floor((wholeSeconds % 3600) / 60);
        const seconds = wholeSeconds % 60;
        const parts: string[] = [];

        if (hours > 0) {
            parts.push(`${hours}h`);
        }

        if (minutes > 0 || parts.length === 0) {
            parts.push(`${minutes}m`);
        }

        if (hours === 0 && seconds > 0) {
            parts.push(`${seconds}s`);
        }

        return parts.join(" ");
    }

    private pad(value: number): string {
        return value.toString().padStart(2, "0");
    }
}

/*******************************************************************************************

  █████  ██████  ██   ██  ██████ ██████  ██   ██ ██████
 ██      ██   ██ ███  ██    ██   ██      ██   ██   ██
 ██      ██   ██ ██ █ ██    ██   █████    ██ ██    ██
 ██      ██   ██ ██  ███    ██   ██        ███     ██
  █████  ██████  ██   ██    ██   ██████  ██   ██   ██

*******************************************************************************************/
/**
 * Mutable data shared between the session states, plus the render helpers each
 * state uses to describe itself. States own behavior; the context owns the data
 * they read and write. Persistence is not held here — it is awaited at the
 * async session boundary so state lifecycle callbacks can stay synchronous.
 */
class SessionContext {
    workday: Workday | null = null;
    setupError = "";
    endOfDayShown = false;
    endOfDayIsEarly = false;
    endOfDayIsBeforeStart = false;
    private readonly formatter = new TimerTextFormatter();
    private readonly summaryFormatter: DurationSummaryFormatter;

    constructor(
        public config: AppConfig,
        readonly i18n: I18N,
    ) {
        this.summaryFormatter = new DurationSummaryFormatter();
    }

    /**
     * Whether the active workday has reached its planned end.
     */
    hasWorkdayEnded(now: Date): boolean {
        return !!this.workday && this.timer().hasEnded(now);
    }

    /**
     * Whether the active workday's selected start time has not arrived yet.
     */
    isBeforeWorkdayStart(now: Date): boolean {
        return !!this.workday && !this.timer().hasStarted(now);
    }

    /**
     * Default render shape: setup fields and no timer content.
     */
    baseRender(status: WorkdaySessionStatus): WorkdaySessionRenderState {
        return {
            status,
            setupStartTime: "",
            setupDuration: "",
            setupError: this.setupError,
            setupDayOff: false,
            waitingStartDisplayValue: "",
            waitingCountdownDisplayValue: "",
            waitingTextColor: "",
            waitingMutedTextColor: "",
            waitingBackgroundColor: this.config.state.waitingForStart.backgroundColor,
            timerDisplayValue: "",
            timerPhase: "working",
            workedDisplayValue: "",
            plannedWorkDisplayValue: "",
            remainingDisplayValue: "",
            overtimeDisplayValue: "",
            timerTextColor: "",
            timerBackgroundColor: this.config.state.timer.backgroundColor,
            timerProgressRatio: 0,
            timerElapsedSeconds: 0,
            timerPlannedSeconds: 0,
            timerOvertimeSeconds: 0,
            timerGenerationSeed: 0,
            endOfDayVisible: false,
            endOfDayIsEarly: false,
            endOfDayIsBeforeStart: false,
        };
    }

    /**
     * Waiting render: selected start clock time plus countdown until it starts.
     */
    waitingRender(status: WorkdaySessionStatus, now: Date): WorkdaySessionRenderState {
        const base = this.baseRender(status);

        if (!this.workday) {
            return base;
        }

        const waitingConfig = this.config.state.waitingForStart;
        const timer = this.timer();

        return {
            ...base,
            waitingStartDisplayValue: SetupInputParser.formatClockTime(this.workday.startTime),
            waitingCountdownDisplayValue: this.formatter.format(
                timer.getTimeUntilStart(now),
                waitingConfig.showSeconds,
                false,
                false,
            ),
            waitingTextColor: waitingConfig.textColor,
            waitingMutedTextColor: waitingConfig.mutedTextColor,
            waitingBackgroundColor: waitingConfig.backgroundColor,
            timerGenerationSeed: this.generationSeed(),
            ...this.waitingSummaryRender(now),
        };
    }

    private waitingSummaryRender(now: Date): Pick<
        WorkdaySessionRenderState,
        "workedDisplayValue" | "plannedWorkDisplayValue" | "remainingDisplayValue" | "overtimeDisplayValue"
    > {
        if (!this.workday) {
            return {
                workedDisplayValue: "",
                plannedWorkDisplayValue: "",
                remainingDisplayValue: "",
                overtimeDisplayValue: "",
            };
        }

        const timer = this.timer();

        return {
            workedDisplayValue: this.summaryFormatter.formatLive(Duration.seconds(0)),
            plannedWorkDisplayValue: this.summaryFormatter.formatFixed(this.workday.duration),
            remainingDisplayValue: this.summaryFormatter.formatLive(
                timer.getTimeUntilStart(now),
                true,
            ),
            overtimeDisplayValue: "",
        };
    }

    /**
     * Countdown render: remaining time colored by the current tier.
     */
    countdownRender(status: WorkdaySessionStatus, now: Date): WorkdaySessionRenderState {
        const base = this.baseRender(status);

        if (!this.workday) {
            return base;
        }

        const timer = this.timer();
        const { phase, tier } = timer.getCountdownState(now);

        return {
            ...base,
            timerDisplayValue: this.formatter.format(timer.getRemainingTime(now), this.showSeconds, false, false),
            timerPhase: phase,
            ...this.summaryRender(now),
            timerTextColor: tier.textColor,
            timerProgressRatio: this.elapsedRatio(now),
            ...this.numericTimerRender(now),
            timerGenerationSeed: this.generationSeed(),
        };
    }

    /**
     * Overtime render: count-up (or held at zero) in the overtime color.
     */
    overtimeRender(status: WorkdaySessionStatus, now: Date): WorkdaySessionRenderState {
        const base = this.baseRender(status);

        if (!this.workday) {
            return base;
        }

        const timer = this.timer();
        const countUp = this.config.state.overtime.countUp;
        const duration = countUp ? timer.getOvertime(now) : timer.getRemainingTime(now);

        return {
            ...base,
            timerDisplayValue: this.formatter.format(duration, this.showSeconds, countUp, true),
            timerPhase: "overtime",
            ...this.summaryRender(now),
            timerTextColor: this.config.state.overtime.textColor,
            timerBackgroundColor: this.config.state.overtime.backgroundColor,
            timerProgressRatio: 1,
            ...this.numericTimerRender(now),
            timerGenerationSeed: this.generationSeed(),
        };
    }

    private numericTimerRender(now: Date): Pick<
        WorkdaySessionRenderState,
        "timerElapsedSeconds" | "timerPlannedSeconds" | "timerOvertimeSeconds"
    > {
        if (!this.workday) {
            return {
                timerElapsedSeconds: 0,
                timerPlannedSeconds: 0,
                timerOvertimeSeconds: 0,
            };
        }

        return {
            timerElapsedSeconds: this.elapsedTime(now).asSeconds(),
            timerPlannedSeconds: this.workday.duration.asSeconds(),
            timerOvertimeSeconds: this.timer().getOvertime(now).asSeconds(),
        };
    }

    private summaryRender(now: Date): Pick<
        WorkdaySessionRenderState,
        "workedDisplayValue" | "plannedWorkDisplayValue" | "remainingDisplayValue" | "overtimeDisplayValue"
    > {
        if (!this.workday) {
            return {
                workedDisplayValue: "",
                plannedWorkDisplayValue: "",
                remainingDisplayValue: "",
                overtimeDisplayValue: "",
            };
        }

        const timer = this.timer();

        return {
            workedDisplayValue: this.summaryFormatter.formatLive(this.elapsedTime(now)),
            plannedWorkDisplayValue: this.summaryFormatter.formatFixed(this.workday.duration),
            remainingDisplayValue: this.summaryFormatter.formatLive(timer.getRemainingTime(now), true),
            overtimeDisplayValue: this.summaryFormatter.formatLive(timer.getOvertime(now)),
        };
    }

    private elapsedTime(now: Date): Duration {
        if (!this.workday) {
            return Duration.seconds(0);
        }

        return Duration.milliseconds(Math.max(0, now.getTime() - this.workday.startTime.getTime()));
    }

    private elapsedRatio(now: Date): number {
        if (!this.workday) {
            return 0;
        }

        const elapsedSeconds = this.elapsedTime(now).asSeconds();
        const durationSeconds = this.workday.duration.asSeconds();

        return Math.min(1, Math.max(0, elapsedSeconds / durationSeconds));
    }

    private generationSeed(): number {
        return this.workday?.startTime.getTime() ?? 0;
    }

    private get showSeconds(): boolean {
        return this.config.state.timer.showSeconds;
    }

    private timer(): WorkdayTimer {
        // Callers guard on `workday` before reaching here.
        return new WorkdayTimer(this.workday as Workday, this.config.state.timer);
    }

    get translations() {
        return this.i18n.translations.workdaySession;
    }
}

/****************************************************************************

  █████ ██████  █████  ██████ ██████ ██████
 ██       ██   ██   ██   ██   ██     ██
  ████    ██   ███████   ██   █████  ██████
     ██   ██   ██   ██   ██   ██         ██
 █████    ██   ██   ██   ██   ██████ ██████

****************************************************************************/
/**
 * A single session state, specialising the generic core {@link State} with the
 * workday render shape and event set. The core {@link StateMachine} drives the
 * lifecycle; each state overrides only what it needs.
 */
type WorkdayState = State<WorkdaySessionRenderState, WorkdaySessionEvent>;

abstract class BaseWorkdayState extends BaseState<WorkdaySessionRenderState, WorkdaySessionEvent> {
    abstract readonly status: WorkdaySessionStatus;

    constructor(protected readonly ctx: SessionContext) {
        super();
    }

    render(_now: Date): WorkdaySessionRenderState {
        return this.ctx.baseRender(this.status);
    }
}

/**
 * Setup screen. Entering setup means any active workday has been abandoned, so
 * entry resets in-memory workday state and the view gets today's defaults.
 * Persistence is cleared by the driver before this transition.
 */
class SetupState extends BaseWorkdayState {
    readonly status = "setup" as const;

    start(): void {
        this.ctx.workday = null;
        this.ctx.endOfDayShown = false;
        this.ctx.endOfDayIsBeforeStart = false;
        this.ctx.setupError = "";
    }

    render(now: Date): WorkdaySessionRenderState {
        const setup = this.ctx.config.state.setup;
        const day = setup.weekdays[WEEKDAYS[(now.getDay() + 6) % 7]];
        const dayOff = day?.working === false;
        const startTime = dayOff ? "" : day?.startTime ?? setup.defaultStartTime ?? "";
        const duration = dayOff ? setup.defaultDurationSeconds : day?.durationSeconds ?? setup.defaultDurationSeconds;

        return {
            ...super.render(now),
            setupStartTime: startTime,
            setupDuration: SetupInputParser.formatDuration(duration),
            setupDayOff: dayOff,
        };
    }
}

/**
 * Waiting for a future selected start time. The workday is active and persisted,
 * but the work countdown does not begin until the selected start timestamp.
 */
class WaitingForStartState extends BaseWorkdayState {
    readonly status = "waitingForStart" as const;

    finish(now: Date): WorkdaySessionEvent | null {
        return this.ctx.isBeforeWorkdayStart(now) ? null : "enterRunning";
    }

    render(now: Date): WorkdaySessionRenderState {
        return this.ctx.waitingRender(this.status, now);
    }
}

/**
 * Running countdown. When the workday reaches its planned end it finishes into
 * the popup, or straight to overtime when the popup is disabled or already
 * shown. Owning this branch keeps "where next" with the state; the machine just
 * applies the event it returns.
 */
class RunningState extends BaseWorkdayState {
    readonly status = "running" as const;

    finish(now: Date): WorkdaySessionEvent | null {
        if (!this.ctx.hasWorkdayEnded(now)) {
            return null;
        }

        return this.ctx.config.state.endOfDay.showPopup && !this.ctx.endOfDayShown
            ? "showEndOfDay"
            : "enterOvertime";
    }

    render(now: Date): WorkdaySessionRenderState {
        return this.ctx.countdownRender(this.status, now);
    }
}

/**
 * End-of-day popup. The same state also presents the early-finish prompt when
 * opened before zero; only the real end-of-day prompt consumes `endOfDayShown`.
 */
class EndOfDayState extends BaseWorkdayState {
    readonly status = "endOfDayPrompt" as const;

    start(now: Date): void {
        this.ctx.endOfDayIsEarly = !this.ctx.hasWorkdayEnded(now);
        this.ctx.endOfDayIsBeforeStart = this.ctx.endOfDayIsEarly && this.ctx.isBeforeWorkdayStart(now);

        if (!this.ctx.endOfDayIsEarly) {
            this.ctx.endOfDayShown = true;
        }
    }

    update(now: Date): void {
        if (this.ctx.endOfDayIsEarly && this.ctx.hasWorkdayEnded(now)) {
            this.ctx.endOfDayIsEarly = false;
            this.ctx.endOfDayIsBeforeStart = false;
            this.ctx.endOfDayShown = true;
        } else if (this.ctx.endOfDayIsEarly) {
            this.ctx.endOfDayIsBeforeStart = this.ctx.isBeforeWorkdayStart(now);
        }
    }

    render(now: Date): WorkdaySessionRenderState {
        const renderState = this.ctx.endOfDayIsBeforeStart
            ? this.ctx.waitingRender(this.status, now)
            : this.ctx.countdownRender(this.status, now);

        return {
            ...renderState,
            timerPhase: this.ctx.endOfDayIsEarly ? renderState.timerPhase : "overtime",
            endOfDayVisible: true,
            endOfDayIsEarly: this.ctx.endOfDayIsEarly,
            endOfDayIsBeforeStart: this.ctx.endOfDayIsBeforeStart,
        };
    }
}

/**
 * Overtime. Counts up from the planned end in its own color until the user
 * finishes the workday.
 */
class OvertimeState extends BaseWorkdayState {
    readonly status = "overtime" as const;

    render(now: Date): WorkdaySessionRenderState {
        return this.ctx.overtimeRender(this.status, now);
    }
}

/**
 * Terminal state. The platform layer closes the window when it observes this
 * status; the state itself has no native behavior.
 */
class ClosedState extends BaseWorkdayState {
    readonly status = "closed" as const;
}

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
 * WorkdaySession is the driver: it owns persistence and the transition table
 * (which routes both user events and state completions), while each workday
 * state owns its own lifecycle behavior and rendering.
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
            setupDayOff: false,
            waitingStartDisplayValue: "",
            waitingCountdownDisplayValue: "",
            waitingTextColor: "",
            waitingMutedTextColor: "",
            waitingBackgroundColor: "",
            timerDisplayValue: "",
            timerPhase: "working",
            workedDisplayValue: "",
            plannedWorkDisplayValue: "",
            remainingDisplayValue: "",
            overtimeDisplayValue: "",
            timerTextColor: "",
            timerBackgroundColor: "",
            timerProgressRatio: 0,
            timerElapsedSeconds: 0,
            timerPlannedSeconds: 0,
            timerOvertimeSeconds: 0,
            timerGenerationSeed: 0,
            endOfDayVisible: false,
            endOfDayIsEarly: false,
            endOfDayIsBeforeStart: false,
        };
    }

    private readonly ctx: SessionContext;
    private readonly machine: StateMachine<WorkdaySessionStatus, WorkdaySessionEvent, WorkdaySessionRenderState>;

    constructor(
        config: AppConfig,
        private readonly persistence: WorkdayPersistence,
        i18n = new I18N(config.language),
    ) {
        this.ctx = new SessionContext(config, i18n);

        const states: Record<WorkdaySessionStatus, WorkdayState> = {
            setup: new SetupState(this.ctx),
            waitingForStart: new WaitingForStartState(this.ctx),
            running: new RunningState(this.ctx),
            endOfDayPrompt: new EndOfDayState(this.ctx),
            overtime: new OvertimeState(this.ctx),
            closed: new ClosedState(this.ctx),
        };

        this.machine = new StateMachine("setup", TRANSITIONS, states);
    }

    /**
     * Restores a persisted active workday, if any, and resumes the timer.
     */
    async restore(now = new Date()): Promise<WorkdaySessionRenderState> {
        const restoredWorkday = await this.persistence.load();

        if (!restoredWorkday) {
            return this.machine.render(now);
        }

        this.ctx.workday = restoredWorkday;

        if (this.ctx.isBeforeWorkdayStart(now)) {
            this.machine.send("restoreWaiting", now);
            return this.tick(now);
        }

        // A workday whose end already passed while the app was closed resumes
        // straight into overtime. The end-of-day popup belongs to the live
        // zero-crossing, not to recovery, so treat it as already shown.
        if (this.ctx.hasWorkdayEnded(now)) {
            this.ctx.endOfDayShown = true;
        }

        this.machine.send("restoreActive", now);

        return this.tick(now);
    }

    /**
     * Predicts the timer state for the current setup without starting or saving a workday.
     */
    previewStart(input: WorkdayStartInput, now: Date): WorkdayStartPreview | null {
        const { startTime, durationSeconds } = this.readStartInput(input, now);
        if (!startTime || durationSeconds === null) return null;

        const workday = Workday.start(startTime, Duration.seconds(durationSeconds));
        const endTime = workday.endTime;
        if (!Number.isFinite(endTime.getTime())) return null;

        const timer = new WorkdayTimer(workday, this.ctx.config.state.timer);
        const status = !timer.hasStarted(now) ? "waitingForStart" : timer.hasEnded(now) ? "overtime" : "running";
        return { startTime, endTime, status };
    }

    /**
     * Validates setup strings, starts a workday, persists it, and enters running state.
     */
    async start(input: WorkdayStartInput, now = new Date()): Promise<WorkdaySessionRenderState> {
        const { startTime, durationSeconds } = this.readStartInput(input, now);

        if (!startTime) {
            this.ctx.setupError = this.ctx.translations.invalidStartTime;
            return this.machine.render(now);
        }

        if (!durationSeconds) {
            this.ctx.setupError = this.ctx.translations.invalidDuration;
            return this.machine.render(now);
        }

        this.ctx.workday = Workday.start(startTime, Duration.seconds(durationSeconds));
        await this.persistence.save(this.ctx.workday);
        this.ctx.setupError = "";
        this.ctx.endOfDayShown = this.ctx.hasWorkdayEnded(now);
        this.machine.send(this.ctx.isBeforeWorkdayStart(now) ? "startWaiting" : "start", now);

        return this.tick(now);
    }

    private readStartInput(input: WorkdayStartInput, now: Date) {
        return {
            startTime: input.startTime.trim() === "" ? now : SetupInputParser.parseStartTime(input.startTime, now),
            durationSeconds: SetupInputParser.parseDurationSeconds(input.duration),
        };
    }

    /**
     * Advances the current state and applies any time-driven transition.
     */
    tick(now = new Date()): WorkdaySessionRenderState {
        return this.machine.tick(now);
    }

    /** Updates presentation and the setup default without reloading the workday. */
    applyConfig(config: AppConfig, now = new Date()): WorkdaySessionRenderState {
        this.ctx.config = config;
        return this.machine.render(now);
    }

    /**
     * Closes the end-of-day popup. If the workday has already ended, resumes in
     * overtime; otherwise returns to the waiting or running state the popup was
     * opened from.
     */
    dismissEndOfDay(now = new Date()): WorkdaySessionRenderState {
        const event = this.ctx.hasWorkdayEnded(now)
            ? "dismissEndOfDay"
            : this.ctx.isBeforeWorkdayStart(now)
                ? "continueWaiting"
                : "continueRunning";
        this.machine.send(event, now);
        return this.machine.render(now);
    }

    /**
     * Opens the end-of-day popup from the timer or overtime overlay. No-op when
     * the popup is already showing or the session is not in a timer state.
     */
    requestEndOfDay(now = new Date()): WorkdaySessionRenderState {
        this.machine.send("showEndOfDay", now);
        return this.machine.render(now);
    }

    /**
     * Clears persistence and returns to setup defaults.
     */
    async finish(now = new Date()): Promise<WorkdaySessionRenderState> {
        await this.persistence.clear();
        this.machine.send("finish", now);

        return this.machine.render(now);
    }

    /**
     * Leaves setup without starting a workday; the app then terminates.
     */
    closeSetup(now = new Date()): WorkdaySessionRenderState {
        this.machine.send("closeSetup", now);
        return this.machine.render(now);
    }
}
