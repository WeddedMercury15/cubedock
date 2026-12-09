import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"

import { messages, type MessageKey } from "./messages"

export type Language = "zh-Hans" | "en"

const STORAGE_KEY = "ui"

type I18nValue = {
  language: Language
  setLanguage: (language: Language) => void
  t: (key: MessageKey, vars?: Record<string, string | number>) => string
}

const I18nContext = createContext<I18nValue | null>(null)

function readLanguage(): Language {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored && JSON.parse(stored)?.language === "en" ? "en" : "zh-Hans"
  } catch {
    return "zh-Hans"
  }
}

function persistLanguage(language: Language) {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    const parsed = stored ? JSON.parse(stored) : {}
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...parsed, language })
    )
  } catch {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ language }))
  }

  document.documentElement.lang = language === "en" ? "en" : "zh-Hans"
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(readLanguage)

  useEffect(() => {
    persistLanguage(language)
  }, [language])

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next)
  }, [])

  const t = useCallback(
    (key: MessageKey, vars?: Record<string, string | number>) => {
      let text: string = messages[language][key] ?? messages["zh-Hans"][key] ?? key

      if (vars) {
        for (const [name, value] of Object.entries(vars)) {
          text = text.replaceAll(`{${name}}`, String(value))
        }
      }

      return text
    },
    [language]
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
