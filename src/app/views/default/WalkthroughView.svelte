<script lang="ts">
    import GrassIcon from "../../components/GrassIcon.svelte";
    import type { ThemeConfig } from "../../config";
    import type { AppTranslations } from "../../i18n/translations";
    import desktopImage from "../../../../images/walkthrough-desktop.webp?url";

    export let theme: ThemeConfig;
    export let translations: AppTranslations["setup"]["walkthrough"];
</script>

{#snippet preview(overtime: boolean)}
    <figure class="walkthrough__example">
        <div class="walkthrough__desktop" aria-hidden="true">
            {#if overtime}
                <div class="walkthrough__grass walkthrough__grass--bottom">
                    <GrassIcon size={23} />
                    <GrassIcon size={19} />
                    <GrassIcon size={25} />
                    <GrassIcon size={22} />
                </div>
                <div class="walkthrough__grass walkthrough__grass--right">
                    <GrassIcon size={21} />
                    <GrassIcon size={20} />
                </div>
            {/if}
            <span class="walkthrough__timer" class:walkthrough__timer--overtime={overtime}>
                {overtime ? "+00:12:34" : "01:24:08"}
            </span>
        </div>
        <figcaption class="walkthrough__caption">
            <strong>{overtime ? translations.overtimeTitle : translations.countdownTitle}</strong>
            <p>{overtime ? translations.overtime : translations.countdown}</p>
        </figcaption>
    </figure>
{/snippet}

<aside
    id="workday-guide"
    class="walkthrough"
    aria-labelledby="walkthrough-title"
    style:--walkthrough-text={theme.textColor}
    style:--walkthrough-muted={theme.mutedTextColor}
    style:--walkthrough-primary={theme.primaryColor}
    style:--walkthrough-border={theme.borderColor}
    style:--walkthrough-danger={theme.dangerColor}
    style:--walkthrough-wallpaper={`url("${desktopImage}")`}
>
    <h2 id="walkthrough-title" class="walkthrough__title">{translations.title}</h2>
    <div class="walkthrough__examples">
        {@render preview(false)}
        {@render preview(true)}
    </div>
</aside>

<style>
    .walkthrough__title {
        margin: 2px 0 10px;
        font-size: 1rem;
    }

    .walkthrough__examples {
        display: grid;
        gap: 10px;
    }

    .walkthrough__example {
        overflow: hidden;
        margin: 0;
        border: 1px solid color-mix(in srgb, var(--walkthrough-border) 76%, transparent);
        border-radius: 13px;
        background: color-mix(in srgb, var(--walkthrough-text) 3%, transparent);
    }

    .walkthrough__desktop {
        position: relative;
        overflow: hidden;
        height: 68px;
        border-bottom: 1px solid color-mix(in srgb, var(--walkthrough-border) 76%, transparent);
        background: linear-gradient(180deg, #10271e0a 10%, #071a15a6), var(--walkthrough-wallpaper) center 56% / cover;
    }

    .walkthrough__timer {
        position: absolute;
        bottom: 10px;
        left: 10px;
        border: 1px solid #ffffff25;
        border-radius: 999px;
        background: #121212f2;
        color: color-mix(in srgb, var(--walkthrough-primary) 76%, white);
        box-shadow: 0 3px 10px #0005;
        padding: 5px 10px;
        font: 600 0.86rem / 1 ui-monospace, "Cascadia Code", monospace;
        font-variant-numeric: tabular-nums;
        letter-spacing: 0.05em;
    }

    .walkthrough__timer--overtime {
        color: color-mix(in srgb, var(--walkthrough-danger) 66%, white);
    }

    .walkthrough__grass {
        position: absolute;
        display: flex;
        align-items: flex-end;
        color: color-mix(in srgb, var(--walkthrough-primary) 80%, white);
        filter: drop-shadow(0 1px 3px #05160a);
    }

    .walkthrough__grass--bottom {
        right: 12px;
        bottom: -3px;
        gap: 3px;
    }

    .walkthrough__grass--right {
        top: 3px;
        right: -3px;
        flex-direction: column;
        gap: 2px;
    }

    .walkthrough__grass--right > :global(svg) {
        rotate: -90deg;
    }

    .walkthrough__caption {
        padding: 8px 11px 9px;
    }

    .walkthrough__caption strong {
        font-size: 0.9rem;
    }

    .walkthrough__caption p {
        margin: 4px 0 0;
        color: var(--walkthrough-muted);
        font-size: 0.84rem;
        line-height: 1.4;
    }
</style>
