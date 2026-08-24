export type Language = "en" | "de";

const en = {
    app: {
        configurationMissing: "Configuration has not loaded.",
        startupErrorTitle: "touchgrass could not start",
        startupErrorMessage: "The app hit an error while loading configuration or restoring the workday.",
        workdayStartErrorTitle: "Workday could not start",
        workdayStartErrorMessage: "The app hit an error while starting or saving the workday.",
        workdayFinishErrorTitle: "Workday could not finish",
        workdayFinishErrorMessage: "The app hit an error while clearing the saved workday.",
        endOfDayErrorTitle: "End-of-day popup failed",
        endOfDayDismissErrorMessage: "The app hit an error while closing the end-of-day popup.",
        endOfDayOpenErrorMessage: "The app hit an error while opening the end-of-day popup.",
        timerErrorTitle: "Timer failed",
        timerErrorMessage: "The app hit an error while updating the timer.",
    },
    setup: {
        title: "Start your workday",
        startTimeLabel: "Start time",
        startTimeGroupLabel: "Start time",
        currentTimeOption: "Current time",
        customTimeOption: "Custom",
        customStartTimeLabel: "Custom start time",
        workDurationLabel: "Work duration",
        sessionEndsAt: "Session ends at",
        closeButton: "Close",
        startButton: "Start",
        dateLocale: "en",
    },
    timer: {
        finishTitle: "Click to finish workday.",
    },
    endOfDay: {
        eyebrow: "Workday ended",
        workedForLabel: "You worked for",
        overtimeLabel: "Overtime",
        dismissButton: "Dismiss",
        finishButton: "Finish",
    },
    earlyFinish: {
        eyebrow: "Workday",
        description: "You still have time left. Do you want to leave early?",
        workingTimeLabel: "Working time",
        remainingTimeLabel: "Remaining time",
        continueButton: "Continue workday",
        finishButton: "Finish workday",
    },
    errorPopup: {
        defaultTitle: "touchgrass error",
        eyebrow: "Error",
        technicalDetails: "Technical details",
        closeButton: "Close app",
    },
    workdaySession: {
        invalidStartTime: "Start time must be a valid local time.",
        pastStartTime: "Start time cannot be in the past.",
        invalidDuration: "Work duration must be HH:MM or HH:MM:SS and greater than zero.",
        hourUnit: "h",
        minuteUnit: "Min",
        secondUnit: "Sec",
    },
};

export type AppTranslations = typeof en;

const de: AppTranslations = {
    app: {
        configurationMissing: "Die Konfiguration wurde noch nicht geladen.",
        startupErrorTitle: "touchgrass konnte nicht starten",
        startupErrorMessage: "Beim Laden der Konfiguration oder Wiederherstellen des Arbeitstags ist ein Fehler aufgetreten.",
        workdayStartErrorTitle: "Arbeitstag konnte nicht gestartet werden",
        workdayStartErrorMessage: "Beim Starten oder Speichern des Arbeitstags ist ein Fehler aufgetreten.",
        workdayFinishErrorTitle: "Arbeitstag konnte nicht beendet werden",
        workdayFinishErrorMessage: "Beim Löschen des gespeicherten Arbeitstags ist ein Fehler aufgetreten.",
        endOfDayErrorTitle: "Feierabend-Dialog fehlgeschlagen",
        endOfDayDismissErrorMessage: "Beim Schließen des Feierabend-Dialogs ist ein Fehler aufgetreten.",
        endOfDayOpenErrorMessage: "Beim Öffnen des Feierabend-Dialogs ist ein Fehler aufgetreten.",
        timerErrorTitle: "Timer fehlgeschlagen",
        timerErrorMessage: "Beim Aktualisieren des Timers ist ein Fehler aufgetreten.",
    },
    setup: {
        title: "Arbeitstag starten",
        startTimeLabel: "Startzeit",
        startTimeGroupLabel: "Startzeit",
        currentTimeOption: "Aktuelle Zeit",
        customTimeOption: "Eigene Zeit",
        customStartTimeLabel: "Eigene Startzeit",
        workDurationLabel: "Arbeitsdauer",
        sessionEndsAt: "Endet um",
        closeButton: "Schließen",
        startButton: "Starten",
        dateLocale: "de",
    },
    timer: {
        finishTitle: "Klicken, um den Arbeitstag zu beenden.",
    },
    endOfDay: {
        eyebrow: "Arbeitstag beendet",
        workedForLabel: "Gearbeitet",
        overtimeLabel: "Überzeit",
        dismissButton: "Ausblenden",
        finishButton: "Beenden",
    },
    earlyFinish: {
        eyebrow: "Arbeitstag",
        description: "Es ist noch Zeit übrig. Möchtest du früher gehen?",
        workingTimeLabel: "Arbeitszeit",
        remainingTimeLabel: "Restzeit",
        continueButton: "Weiterarbeiten",
        finishButton: "Arbeitstag beenden",
    },
    errorPopup: {
        defaultTitle: "touchgrass Fehler",
        eyebrow: "Fehler",
        technicalDetails: "Technische Details",
        closeButton: "App schließen",
    },
    workdaySession: {
        invalidStartTime: "Die Startzeit muss eine gültige lokale Zeit sein.",
        pastStartTime: "Die Startzeit darf nicht in der Vergangenheit liegen.",
        invalidDuration: "Die Arbeitsdauer muss HH:MM oder HH:MM:SS sein und größer als null sein.",
        hourUnit: "h",
        minuteUnit: "Min",
        secondUnit: "Sek",
    },
};

export const translations: Record<Language, AppTranslations> = { en, de };
