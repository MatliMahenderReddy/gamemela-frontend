import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import hi from './hi.json';
import te from './te.json';

export const UI_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'te', label: 'తెలుగు' },
  { code: 'hi', label: 'हिन्दी' },
] as const;
export type UiLanguage = (typeof UI_LANGUAGES)[number]['code'];

const KEY = 'gamemela.lang';
const isSupported = (c: string | null): c is UiLanguage => UI_LANGUAGES.some((l) => l.code === c);

/** English by default. There is no language picker in the UI; a saved choice is still honoured. */
function initialLanguage(): UiLanguage {
  try {
    const saved = localStorage.getItem(KEY);
    if (isSupported(saved)) return saved;
  } catch {
    /* storage blocked: fall through */
  }
  return 'en';
}

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, te: { translation: te }, hi: { translation: hi } },
  lng: initialLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false }, // React already escapes
  returnNull: false,
});

const apply = (lng: string) => {
  document.documentElement.lang = lng;
};
apply(i18n.language);
i18n.on('languageChanged', apply);

export function setUiLanguage(code: UiLanguage) {
  void i18n.changeLanguage(code);
  try {
    localStorage.setItem(KEY, code);
  } catch {
    /* ignore */
  }
}

export default i18n;
