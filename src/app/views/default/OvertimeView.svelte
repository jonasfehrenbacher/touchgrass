<script lang="ts">
    // Overtime state (`state.overtime`): the overlay shown once the planned
    // workday has elapsed. Renders in the compact variant.
    import { DEFAULT_THEME, type ThemeConfig } from "../../config";
    import { translations as appTranslations, type AppTranslations } from "../../i18n/translations";
    import TimerView from "./TimerView.svelte";

    export let displayValue = "";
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
    phaseLabel={translations.overtime}
    {showPhaseLabel}
    {textColor}
    {backgroundColor}
    {theme}
    {overlayPosition}
    {alwaysOnTop}
    {milkyGlass}
    {translations}
    {onClick}
    valueWidth="10ch"
    compact
/>
