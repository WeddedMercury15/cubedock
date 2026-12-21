import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import i18n, { type ParseKeys, type TFunction } from "i18next"
import ICU from "i18next-icu"
import { initReactI18next, useTranslation } from "react-i18next"

import enUS from "./locales/en-US.json"
import zhCN from "./locales/zh-CN.json"

export type Language = "zh-CN" | "en-US"

export type MessageKey = ParseKeys<"translation">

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
  t: TFunction<"translation">
  te: (key: string) => boolean
}

const I18nContext = createContext<I18nValue | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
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
    document.title = t("meta.title")
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", t("meta.description"))
  }, [language, t])

  useEffect(() => {
    const handle = (next: string) => setLanguageState(normalizeLanguage(next))
    i18n.on("languageChanged", handle)
    return () => i18n.off("languageChanged", handle)
  }, [])

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(normalizeLanguage(next))
  }, [])

  const te = useCallback((key: string) => i18n.exists(key), [])

  const value = useMemo(
    () => ({ language, setLanguage, t, te }),
    [language, setLanguage, t, te]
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
