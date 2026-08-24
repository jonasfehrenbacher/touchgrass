import { translations, type AppTranslations, type Language } from "./translations";

/**
 * Holds the active UI language and exposes the matching translation set.
 */
export class I18N {
    private language: Language;

    constructor(language: Language = "en") {
        this.language = language;
    }

    setLanguage(language: Language): void {
        this.language = language;
    }

    get translations(): AppTranslations {
        return translations[this.language];
    }
}
