<script lang="ts">
    // Running-timer state (`state.timer`): the countdown overlay while the
    // workday is in progress.
    import { DEFAULT_THEME, type ThemeConfig } from "../../config";
    import { translations as appTranslations, type AppTranslations } from "../../i18n/translations";
    import type { WorkdaySessionRenderState } from "../../modules/workday";
    import TimerView from "./TimerView.svelte";

    export let displayValue = "";
    export let phase: WorkdaySessionRenderState["timerPhase"];
    export let showPhaseLabel = true;
    export let textColor = "";
    export let backgroundColor = "";
    export let theme: ThemeConfig = DEFAULT_THEME;
    export let overlayPosition = "bottom-left";
    export let alwaysOnTop = true;
    export let milkyGlass = false;
    export let translations: AppTranslations["timer"] = appTranslations.en.timer;
    export let onClick: (() => void) | undefined = undefined;
</script>

<TimerView
    {displayValue}
    phaseLabel={translations[phase]}
    {showPhaseLabel}
    {textColor}
    {backgroundColor}
    {theme}
    {overlayPosition}
    {alwaysOnTop}
    {milkyGlass}
    {translations}
    {onClick}
    valueWidth="8.75ch"
/>
