import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import i18n from "i18next"
import ICU from "i18next-icu"
import { initReactI18next, useTranslation } from "react-i18next"

import enUS from "./locales/en-US.json"
import zhCN from "./locales/zh-CN.json"

export type Language = "zh-CN" | "en-US"

type FlatKeys<T, Prefix extends string = ""> = {
  [K in keyof T & string]: T[K] extends string
    ? `${Prefix}${K}`
    : `${Prefix}${K}.${FlatKeys<T[K]>}`
}[keyof T & string]

export type MessageKey = FlatKeys<typeof zhCN>

const STORAGE_KEY = "ui"

export function normalizeLanguage(value: unknown): Language {
  return String(value ?? "").startsWith("en") ? "en-US" : "zh-CN"
}

function detectLanguage(): Language {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    const value = stored ? JSON.parse(stored)?.language : undefined
    if (value) {
      return normalizeLanguage(value)
    }
  } catch {
    // fall through to browser detection
  }

  return normalizeLanguage(
    typeof navigator === "undefined" ? "zh-CN" : navigator.language
  )
}

function persistLanguage(language: Language) {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    const parsed = stored ? JSON.parse(stored) : {}
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...parsed, language }))
  } catch {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ language }))
  }

  document.documentElement.lang = language
}

void i18n
  .use(ICU)
  .use(initReactI18next)
  .init({
    resources: {
      "zh-CN": { translation: zhCN },
      "en-US": { translation: enUS },
    },
    lng: detectLanguage(),
    fallbackLng: "zh-CN",
    supportedLngs: ["zh-CN", "en-US"],
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
  })

type I18nValue = {
  language: Language
  setLanguage: (language: Language) => void
  t: (key: MessageKey, vars?: Record<string, string | number>) => string
}

const I18nContext = createContext<I18nValue | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const { t: translate } = useTranslation()
  const [language, setLanguageState] = useState<Language>(() =>
    normalizeLanguage(i18n.language)
  )

  useEffect(() => {
    persistLanguage(language)
    if (i18n.language !== language) {
      void i18n.changeLanguage(language)
    }
  }, [language])

  useEffect(() => {
    const handle = (next: string) => setLanguageState(normalizeLanguage(next))
    i18n.on("languageChanged", handle)
    return () => i18n.off("languageChanged", handle)
  }, [])

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(normalizeLanguage(next))
  }, [])

  const t = useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) =>
      translate(key, vars ?? {}) as string,
    [translate]
  )

  const value = useMemo(
    () => ({ language, setLanguage, t }),
    [language, setLanguage, t]
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const context = useContext(I18nContext)
  if (!context) {
    throw new Error("useI18n must be used within an I18nProvider")
  }
  return context
}
