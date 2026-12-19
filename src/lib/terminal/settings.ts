export type TerminalThemeMode = "system" | "manual"

export type TerminalSettings = {
  fontSize: number
  height: number
  themeMode: TerminalThemeMode
  background: string
  textColor: string
  wordWrap: boolean
  autoScroll: boolean
}

export type ThemePreset = {
  id: string
  name: string
  background: string
  textColor: string
  variant: "dark" | "light"
}

export const DEFAULT_TERMINAL_SETTINGS: TerminalSettings = {
  fontSize: 14,
  height: 500,
  themeMode: "system",
  background: "#1e1e1e",
  textColor: "#e2e8f0",
  wordWrap: true,
  autoScroll: true,
}

export const TERMINAL_SETTINGS_STORAGE_KEY = "cubedock-terminal-settings"

export const TERMINAL_FONT_FAMILY =
  '"JetBrains Mono", "Fira Code", "Consolas", "Liberation Mono", "Menlo", "Monaco", "Courier New", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", "Source Han Sans SC", "SimHei", monospace'

export const MIN_FONT_SIZE = 8
export const MAX_FONT_SIZE = 32
export const MIN_TERMINAL_HEIGHT = 300
export const MAX_TERMINAL_HEIGHT = 1000

export const PRESET_COLORS = [
  "#000000",
  "#1e1e1e",
  "#0d1117",
  "#1d1f21",
  "#282c34",
  "#002b36",
  "#073642",
  "#2e3440",
  "#ffffff",
  "#f5f5f5",
  "#f0f0f0",
]

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "catppuccin",
    name: "Catppuccin Mocha",
    background: "#1e1e2e",
    textColor: "#cdd6f4",
    variant: "dark",
  },
  {
    id: "tokyonight",
    name: "Tokyo Night",
    background: "#1a1b26",
    textColor: "#a9b1d6",
    variant: "dark",
  },
  {
    id: "rosepine",
    name: "Rosé Pine",
    background: "#191724",
    textColor: "#e0def4",
    variant: "dark",
  },
  {
    id: "nord",
    name: "Nord",
    background: "#2e3440",
    textColor: "#d8dee9",
    variant: "dark",
  },
  {
    id: "dracula",
    name: "Dracula",
    background: "#282a36",
    textColor: "#f8f8f2",
    variant: "dark",
  },
  {
    id: "solarized",
    name: "Solarized Dark",
    background: "#002b36",
    textColor: "#839496",
    variant: "dark",
  },
  {
    id: "catppuccinLight",
    name: "Catppuccin Latte",
    background: "#eff1f5",
    textColor: "#4c4f69",
    variant: "light",
  },
  {
    id: "tokyonightLight",
    name: "Tokyo Night Light",
    background: "#e1e2e7",
    textColor: "#3760bf",
    variant: "light",
  },
  {
    id: "rosepineDawn",
    name: "Rosé Pine Dawn",
    background: "#faf4ed",
    textColor: "#575279",
    variant: "light",
  },
  {
    id: "nordLight",
    name: "Nord Light",
    background: "#eceff4",
    textColor: "#2e3440",
    variant: "light",
  },
  {
    id: "draculaLight",
    name: "Dracula Light",
    background: "#f8f8f2",
    textColor: "#383a42",
    variant: "light",
  },
  {
    id: "solarizedLight",
    name: "Solarized Light",
    background: "#fdf6e3",
    textColor: "#657b83",
    variant: "light",
  },
]

export function loadTerminalSettings(): TerminalSettings {
  try {
    const raw = localStorage.getItem(TERMINAL_SETTINGS_STORAGE_KEY)
    if (!raw) {
      return { ...DEFAULT_TERMINAL_SETTINGS }
    }
    const parsed = JSON.parse(raw) as Partial<TerminalSettings>
    return {
      ...DEFAULT_TERMINAL_SETTINGS,
      ...parsed,
      fontSize: Math.min(
        MAX_FONT_SIZE,
        Math.max(MIN_FONT_SIZE, Number(parsed.fontSize) || DEFAULT_TERMINAL_SETTINGS.fontSize)
      ),
      height: Math.min(
        MAX_TERMINAL_HEIGHT,
        Math.max(
          MIN_TERMINAL_HEIGHT,
          Number(parsed.height) || DEFAULT_TERMINAL_SETTINGS.height
        )
      ),
      themeMode: parsed.themeMode === "manual" ? "manual" : "system",
    }
  } catch {
    return { ...DEFAULT_TERMINAL_SETTINGS }
  }
}

export function saveTerminalSettings(settings: TerminalSettings) {
  try {
    localStorage.setItem(TERMINAL_SETTINGS_STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // Ignore storage failures (private mode, quota, etc.)
  }
}

function isDarkColor(color: string) {
  const hex = color.replace("#", "")
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) {
    return true
  }
  const r = parseInt(hex.slice(0, 2), 16)
  const g = parseInt(hex.slice(2, 4), 16)
  const b = parseInt(hex.slice(4, 6), 16)
  return (r * 299 + g * 587 + b * 114) / 1000 < 128
}

export type TerminalThemeStyles = {
  isDark: boolean
  background: string
  textColor: string
  headerBg: string
  inputBg: string
  borderColor: string
  textSecondary: string
}

export function resolveTerminalTheme(
  themeMode: TerminalThemeMode,
  background: string,
  textColor: string,
  systemDark: boolean
): TerminalThemeStyles {
  const isSystem = themeMode === "system"
  const effectiveBackground = isSystem
    ? systemDark
      ? "#1e1e1e"
      : "#f8fafc"
    : background
  const effectiveText = isSystem
    ? systemDark
      ? "#e2e8f0"
      : "#334155"
    : textColor
  const isDark = isDarkColor(effectiveBackground)

  return {
    isDark,
    background: effectiveBackground,
    textColor: effectiveText,
    headerBg: isDark ? "rgba(0, 0, 0, 0.2)" : "rgba(0, 0, 0, 0.05)",
    inputBg: isDark ? "rgba(255, 255, 255, 0.05)" : "rgba(0, 0, 0, 0.03)",
    borderColor: `${effectiveText}22`,
    textSecondary: `${effectiveText}99`,
  }
}

export function getAnsiTheme(isDark: boolean) {
  if (isDark) {
    return {
      black: "#0f172a",
      red: "#ef4444",
      green: "#22c55e",
      yellow: "#eab308",
      blue: "#3b82f6",
      magenta: "#a855f7",
      cyan: "#06b6d4",
      white: "#f8fafc",
      brightBlack: "#475569",
      brightRed: "#f87171",
      brightGreen: "#4ade80",
      brightYellow: "#fde047",
      brightBlue: "#60a5fa",
      brightMagenta: "#c084fc",
      brightCyan: "#22d3ee",
      brightWhite: "#ffffff",
    }
  }

  return {
    black: "#0f172a",
    red: "#dc2626",
    green: "#16a34a",
    yellow: "#854d0e",
    blue: "#2563eb",
    magenta: "#9333ea",
    cyan: "#0891b2",
    white: "#475569",
    brightBlack: "#64748b",
    brightRed: "#b91c1c",
    brightGreen: "#15803d",
    brightYellow: "#a16207",
    brightBlue: "#1d4ed8",
    brightMagenta: "#7e22ce",
    brightCyan: "#0e7490",
    brightWhite: "#0f172a",
  }
}

export function buildXtermTheme(styles: TerminalThemeStyles) {
  return {
    background: styles.background,
    foreground: styles.textColor,
    cursor: styles.textColor,
    selectionBackground: `${styles.textColor}4D`,
    ...getAnsiTheme(styles.isDark),
  }
}
