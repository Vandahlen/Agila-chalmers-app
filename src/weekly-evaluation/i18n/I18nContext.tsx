/**
 * i18n/I18nContext.tsx
 *
 * Exposes the active translation dictionary and a toggleLang
 * function. The module itself renders no language switcher - a
 * host app is expected to call toggleLang from wherever makes
 * sense for its own navigation (see App.tsx for a standalone demo).
 * Choice is persisted so it survives app restarts.
 *
 * A host with its own language setting passes `lang`: the module then
 * follows it and ignores the stored choice.
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Language, Translation, translations } from './translations';

const STORAGE_KEY = 'weekly-evaluation.language';
const DEFAULT_LANGUAGE: Language = 'sv';

export interface I18nContextValue {
  t: Translation;
  lang: Language;
  toggleLang: () => void;
}

const I18nContext = createContext<I18nContextValue>({
  t: translations[DEFAULT_LANGUAGE],
  lang: DEFAULT_LANGUAGE,
  toggleLang: () => {},
});

export interface I18nProviderProps {
  children: React.ReactNode;
  /** The host's language. When set, it wins over the module's own toggle. */
  lang?: Language;
}

export const I18nProvider: React.FC<I18nProviderProps> = ({ children, lang: hostLang }) => {
  const [ownLang, setLang] = useState<Language>(DEFAULT_LANGUAGE);
  const lang = hostLang ?? ownLang;

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((stored) => {
      if (stored === 'en' || stored === 'sv') {
        setLang(stored);
      }
    });
  }, []);

  const toggleLang = useCallback(() => {
    setLang((prev) => {
      const next: Language = prev === 'en' ? 'sv' : 'en';
      AsyncStorage.setItem(STORAGE_KEY, next);
      return next;
    });
  }, []);

  return (
    <I18nContext.Provider value={{ t: translations[lang], lang, toggleLang }}>
      {children}
    </I18nContext.Provider>
  );
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
