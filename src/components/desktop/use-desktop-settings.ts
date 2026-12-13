import { useCallback, useEffect, useMemo, useState } from "react"

import {
  DEFAULT_PINNED,
  DESKTOP_APPS,
  DESKTOP_APP_IDS,
} from "./desktop-apps"
import type {
  DesktopIconPosition,
  DesktopIconSize,
  DesktopTaskbarAlignment,
  DesktopTaskbarCombination,
  DesktopWallpaperFit,
  DesktopWallpaperPreference,
} from "./desktop-types"

export type DesktopSettings = {
  wallpaper: DesktopWallpaperPreference
  wallpaperFit: DesktopWallpaperFit
  iconSize: DesktopIconSize
  alignIconsToGrid: boolean
  autoArrange: boolean
  showDesktopIcons: boolean
  taskbarAlignment: DesktopTaskbarAlignment
  combineTaskbar: DesktopTaskbarCombination
  showClock: boolean
  showClockSeconds: boolean
  showDesktopButton: boolean
  automaticTimeZone: boolean
  timeZone: string
  pinned: string[]
  appOrder: string[]
  recent: string[]
  iconPositions: Record<string, DesktopIconPosition>
}

const ICON_SIZES: DesktopIconSize[] = ["small", "medium", "large"]
const WALLPAPER_PREFERENCES: DesktopWallpaperPreference[] = [
  "system",
  "light",
  "dark",
]
const WALLPAPER_FITS: DesktopWallpaperFit[] = [
  "fill",
  "fit",
  "stretch",
  "tile",
  "center",
]
const TASKBAR_ALIGNMENTS: DesktopTaskbarAlignment[] = ["center", "left"]
const TASKBAR_COMBINATIONS: DesktopTaskbarCombination[] = [
  "always",
  "when-full",
  "never",
]

const SYSTEM_TIME_ZONE =
  Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"

function defaultSettings(): DesktopSettings {
  return {
    wallpaper: "system",
    wallpaperFit: "fill",
    iconSize: "medium",
    alignIconsToGrid: true,
    autoArrange: false,
    showDesktopIcons: true,
    taskbarAlignment: "center",
    combineTaskbar: "always",
    showClock: true,
    showClockSeconds: false,
    showDesktopButton: true,
    automaticTimeZone: true,
    timeZone: SYSTEM_TIME_ZONE,
    pinned: [...DEFAULT_PINNED],
    appOrder: [...DESKTOP_APP_IDS],
    recent: [],
    iconPositions: {},
  }
}

function uniqueIds(value: unknown, fallback: string[]) {
  if (!Array.isArray(value)) {
    return [...fallback]
  }
  const known = new Set(DESKTOP_APP_IDS)
  const seen = new Set<string>()
  const list: string[] = []
  for (const item of value) {
    if (typeof item !== "string" || !known.has(item) || seen.has(item)) {
      continue
    }
    seen.add(item)
    list.push(item)
  }
  return list
}

function mergeOrder(value: unknown) {
  const list = uniqueIds(value, DESKTOP_APP_IDS)
  for (const app of DESKTOP_APPS) {
    if (!list.includes(app.id) && app.showOnDesktop !== false) {
      list.push(app.id)
    }
  }
  return list
}

function readPositions(value: unknown) {
  const positions: Record<string, DesktopIconPosition> = {}
  if (!value || typeof value !== "object") {
    return positions
  }
  for (const [key, position] of Object.entries(
    value as Record<string, unknown>
  )) {
    if (!position || typeof position !== "object") {
      continue
    }
    const { column, row } = position as Record<string, unknown>
    if (
      typeof column === "number" &&
      typeof row === "number" &&
      Number.isFinite(column) &&
      Number.isFinite(row)
    ) {
      positions[key] = { column, row }
    }
  }
  return positions
}

function readSettings(uuid: string): DesktopSettings {
  const base = defaultSettings()
  if (!uuid) {
    return base
  }

  try {
    const raw = localStorage.getItem(`np:desktop:${uuid}`)
    if (!raw) {
      return base
    }
    const stored = JSON.parse(raw) as Partial<DesktopSettings>
    if (!stored || typeof stored !== "object") {
      return base
    }

    return {
      wallpaper: WALLPAPER_PREFERENCES.includes(stored.wallpaper!)
        ? stored.wallpaper!
        : base.wallpaper,
      wallpaperFit: WALLPAPER_FITS.includes(stored.wallpaperFit!)
        ? stored.wallpaperFit!
        : base.wallpaperFit,
      iconSize: ICON_SIZES.includes(stored.iconSize!)
        ? stored.iconSize!
        : base.iconSize,
      alignIconsToGrid:
        typeof stored.alignIconsToGrid === "boolean"
          ? stored.alignIconsToGrid
          : base.alignIconsToGrid,
      autoArrange:
        typeof stored.autoArrange === "boolean"
          ? stored.autoArrange
          : base.autoArrange,
      showDesktopIcons:
        typeof stored.showDesktopIcons === "boolean"
          ? stored.showDesktopIcons
          : base.showDesktopIcons,
      taskbarAlignment: TASKBAR_ALIGNMENTS.includes(stored.taskbarAlignment!)
        ? stored.taskbarAlignment!
        : base.taskbarAlignment,
      combineTaskbar: TASKBAR_COMBINATIONS.includes(stored.combineTaskbar!)
        ? stored.combineTaskbar!
        : base.combineTaskbar,
      showClock:
        typeof stored.showClock === "boolean" ? stored.showClock : base.showClock,
      showClockSeconds:
        typeof stored.showClockSeconds === "boolean"
          ? stored.showClockSeconds
          : base.showClockSeconds,
      showDesktopButton:
        typeof stored.showDesktopButton === "boolean"
          ? stored.showDesktopButton
          : base.showDesktopButton,
      automaticTimeZone:
        typeof stored.automaticTimeZone === "boolean"
          ? stored.automaticTimeZone
          : base.automaticTimeZone,
      timeZone:
        typeof stored.timeZone === "string" && stored.timeZone
          ? stored.timeZone
          : base.timeZone,
      pinned: uniqueIds(stored.pinned, base.pinned),
      appOrder: mergeOrder(stored.appOrder),
      recent: uniqueIds(stored.recent, []).slice(0, 6),
      iconPositions: readPositions(stored.iconPositions),
    }
  } catch {
    return base
  }
}

function persistSettings(uuid: string, value: DesktopSettings) {
  if (!uuid) {
    return
  }
  try {
    localStorage.setItem(`np:desktop:${uuid}`, JSON.stringify(value))
  } catch {
    // Storage can be unavailable in private browsing.
  }
}

export function useDesktopSettings(uuid: string) {
  const [settings, setSettings] = useState<DesktopSettings>(() =>
    readSettings(uuid)
  )

  useEffect(() => {
    setSettings(readSettings(uuid))
  }, [uuid])

  const update = useCallback(
    (patch: Partial<DesktopSettings>) => {
      setSettings((current) => {
        const next = { ...current, ...patch }
        persistSettings(uuid, next)
        return next
      })
    },
    [uuid]
  )

  const togglePinned = useCallback(
    (appId: string) => {
      setSettings((current) => {
        const pinned = current.pinned.includes(appId)
          ? current.pinned.filter((id) => id !== appId)
          : [...current.pinned, appId]
        const next = { ...current, pinned }
        persistSettings(uuid, next)
        return next
      })
    },
    [uuid]
  )

  const markRecent = useCallback(
    (appId: string) => {
      setSettings((current) => {
        const recent = [
          appId,
          ...current.recent.filter((id) => id !== appId),
        ].slice(0, 6)
        const next = { ...current, recent }
        persistSettings(uuid, next)
        return next
      })
    },
    [uuid]
  )

  const resetLayout = useCallback(() => {
    setSettings((current) => {
      const next: DesktopSettings = {
        ...current,
        pinned: [...DEFAULT_PINNED],
        appOrder: mergeOrder(DESKTOP_APP_IDS),
        recent: [],
        iconPositions: {},
        autoArrange: false,
      }
      persistSettings(uuid, next)
      return next
    })
  }, [uuid])

  return useMemo(
    () => ({ settings, update, togglePinned, markRecent, resetLayout }),
    [markRecent, resetLayout, settings, togglePinned, update]
  )
}
