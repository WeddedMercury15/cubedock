export type AccentKey = "default" | "green" | "blue" | "violet" | "orange" | "rose"

export const ACCENT_STORAGE_KEY = "accent"

export const ACCENT_KEYS: AccentKey[] = [
  "default",
  "green",
  "blue",
  "violet",
  "orange",
  "rose",
]

export function isAccentKey(value: string | null): value is AccentKey {
  return value !== null && ACCENT_KEYS.includes(value as AccentKey)
}

export function getStoredAccent(): AccentKey {
  const stored = localStorage.getItem(ACCENT_STORAGE_KEY)
  return isAccentKey(stored) ? stored : "default"
}

export function applyAccent(accent: AccentKey) {
  const root = document.documentElement
  if (accent === "default") {
    delete root.dataset.accent
  } else {
    root.dataset.accent = accent
  }
}

export function setAccent(accent: AccentKey) {
  localStorage.setItem(ACCENT_STORAGE_KEY, accent)
  applyAccent(accent)
}
