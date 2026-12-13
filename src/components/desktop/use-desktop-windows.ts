import { useCallback, useEffect, useRef, useState } from "react"

import { appById, type DesktopApp } from "./desktop-apps"
import type {
  DesktopBounds,
  DesktopSnapZone,
  DesktopWindowMode,
  DesktopWindowState,
} from "./desktop-types"

type Area = { width: number; height: number }

type PersistedWindow = {
  appId: string
  bounds: DesktopBounds
  mode: DesktopWindowMode
  restoreMode?: "normal" | "maximized"
}

const MINIMUM_AREA_WIDTH = 320
const MINIMUM_AREA_HEIGHT = 240
const EDGE_GAP = 24
const CASCADE_OFFSET = 30

function clamp(value: number, minimum: number, maximum: number) {
  if (maximum < minimum) {
    return minimum
  }
  return Math.min(Math.max(value, minimum), maximum)
}

function constrainPosition(bounds: DesktopBounds, area: Area): DesktopBounds {
  const visibleWidth = Math.min(bounds.width, 96)
  const titleBarHeight = Math.min(bounds.height, 32)
  const visibleHeight = Math.min(titleBarHeight, 24)
  return {
    ...bounds,
    x: clamp(bounds.x, visibleWidth - bounds.width, area.width - visibleWidth),
    y: clamp(
      bounds.y,
      visibleHeight - titleBarHeight,
      area.height - visibleHeight
    ),
  }
}

function topVisibleWindowId(windows: DesktopWindowState[]) {
  let top: DesktopWindowState | null = null
  for (const win of windows) {
    if (win.mode === "minimized") {
      continue
    }
    if (!top || win.z > top.z) {
      top = win
    }
  }
  return top?.id ?? null
}

function normalizeBounds(
  bounds: DesktopBounds,
  app: DesktopApp,
  area: Area
): DesktopBounds {
  const usable = {
    width: Math.max(area.width, MINIMUM_AREA_WIDTH),
    height: Math.max(area.height, MINIMUM_AREA_HEIGHT),
  }
  const width = clamp(
    bounds.width,
    app.minWidth,
    Math.max(app.minWidth, usable.width - EDGE_GAP * 2)
  )
  const height = clamp(
    bounds.height,
    app.minHeight,
    Math.max(app.minHeight, usable.height - EDGE_GAP * 2)
  )
  return constrainPosition({ ...bounds, width, height }, usable)
}

function defaultBounds(app: DesktopApp, area: Area, index: number) {
  const usable = {
    width: Math.max(area.width, MINIMUM_AREA_WIDTH),
    height: Math.max(area.height, MINIMUM_AREA_HEIGHT),
  }
  const width = Math.min(app.defaultWidth, usable.width - EDGE_GAP * 2)
  const height = Math.min(app.defaultHeight, usable.height - EDGE_GAP * 2)
  const offset = (index % 7) * CASCADE_OFFSET
  const centeredX = Math.max(EDGE_GAP, (usable.width - width) / 2)
  const centeredY = Math.max(EDGE_GAP, (usable.height - height) / 2)
  return normalizeBounds(
    {
      x: clamp(centeredX + offset, 0, Math.max(usable.width - width, 0)),
      y: clamp(centeredY + offset, 0, Math.max(usable.height - height, 0)),
      width,
      height,
    },
    app,
    area
  )
}

export function snapZoneBounds(zone: DesktopSnapZone, area: Area): DesktopBounds {
  const halfWidth = Math.round(area.width / 2)
  const halfHeight = Math.round(area.height / 2)
  const thirdWidth = Math.round(area.width / 3)

  switch (zone) {
    case "left":
      return { x: 0, y: 0, width: halfWidth, height: area.height }
    case "right":
      return {
        x: halfWidth,
        y: 0,
        width: area.width - halfWidth,
        height: area.height,
      }
    case "left-wide":
      return {
        x: 0,
        y: 0,
        width: area.width - thirdWidth,
        height: area.height,
      }
    case "right-wide":
      return {
        x: thirdWidth,
        y: 0,
        width: area.width - thirdWidth,
        height: area.height,
      }
    case "tl":
      return { x: 0, y: 0, width: halfWidth, height: halfHeight }
    case "tr":
      return { x: halfWidth, y: 0, width: area.width - halfWidth, height: halfHeight }
    case "bl":
      return { x: 0, y: halfHeight, width: halfWidth, height: area.height - halfHeight }
    case "br":
      return {
        x: halfWidth,
        y: halfHeight,
        width: area.width - halfWidth,
        height: area.height - halfHeight,
      }
  }
}

export function windowRect(win: DesktopWindowState, area: Area): DesktopBounds {
  if (
    win.mode === "maximized" ||
    (win.mode === "minimized" && win.restoreMode === "maximized")
  ) {
    return { x: 0, y: 0, width: area.width, height: area.height }
  }
  if (win.snap) {
    return snapZoneBounds(win.snap, area)
  }
  return win.bounds
}

type UseDesktopWindowsOptions = {
  uuid: string
  area: Area
  availableAppIds: string[]
}

export function useDesktopWindows({
  uuid,
  area,
  availableAppIds,
}: UseDesktopWindowsOptions) {
  const [windows, setWindows] = useState<DesktopWindowState[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [showingDesktop, setShowingDesktop] = useState(false)
  const zRef = useRef(20)
  const restoreRef = useRef("")
  const showDesktopIdsRef = useRef<string[]>([])
  const availableRef = useRef(availableAppIds)

  useEffect(() => {
    availableRef.current = availableAppIds
  }, [availableAppIds])

  const nextZ = useCallback(() => {
    zRef.current += 1
    return zRef.current
  }, [])

  const clearShowDesktopSession = useCallback(() => {
    if (showDesktopIdsRef.current.length > 0) {
      showDesktopIdsRef.current = []
    }
    setShowingDesktop(false)
  }, [])

  const focusWindow = useCallback(
    (id: string) => {
      clearShowDesktopSession()
      const target = windows.find((win) => win.id === id)
      if (!target) {
        return
      }
      const highestZ = windows.reduce((max, win) => Math.max(max, win.z), 0)
      setActiveId(id)
      // Already the top-most window: keep z stable to avoid stacking churn.
      if (target.z >= highestZ) {
        return
      }
      const z = nextZ()
      setWindows((current) =>
        current.map((win) => (win.id === id ? { ...win, z } : win))
      )
    },
    [clearShowDesktopSession, nextZ, windows]
  )

  const activateWindow = useCallback(
    (id: string) => {
      clearShowDesktopSession()
      const z = nextZ()
      setWindows((current) =>
        current.map((win) =>
          win.id === id
            ? {
                ...win,
                mode: win.mode === "minimized" ? win.restoreMode : win.mode,
                z,
              }
            : win
        )
      )
      setActiveId(id)
    },
    [clearShowDesktopSession, nextZ]
  )

  const openApp = useCallback(
    (appId: string) => {
      const app = appById(appId)
      if (!app || !availableRef.current.includes(appId)) {
        return null
      }

      const existing = windows.find((win) => win.appId === appId)
      if (existing) {
        activateWindow(existing.id)
        return existing.id
      }

      const id = `window-${appId}`
      const z = nextZ()
      setShowingDesktop(false)
      setWindows((current) => {
        if (current.some((win) => win.appId === appId)) {
          return current
        }
        return [
          ...current,
          {
            id,
            appId,
            bounds: defaultBounds(app, area, current.length),
            mode: "normal",
            restoreMode: "normal",
            snap: null,
            z,
          },
        ]
      })
      setActiveId(id)
      return id
    },
    [activateWindow, area, nextZ, windows]
  )

  const closeWindow = useCallback(
    (id: string) => {
      const remaining = windows.filter((win) => win.id !== id)
      setWindows(remaining)
      setActiveId((current) =>
        current === null || current === id ? topVisibleWindowId(remaining) : current
      )
    },
    [windows]
  )

  const minimizeWindow = useCallback(
    (id: string) => {
      clearShowDesktopSession()
      const next = windows.map((win) => {
        if (win.id !== id || win.mode === "minimized") {
          return win
        }
        return {
          ...win,
          mode: "minimized" as DesktopWindowMode,
          restoreMode:
            win.mode === "maximized"
              ? ("maximized" as const)
              : ("normal" as const),
        }
      })
      setWindows(next)
      setActiveId((current) =>
        current === id ? topVisibleWindowId(next) : current
      )
    },
    [clearShowDesktopSession, windows]
  )

  const toggleMaximize = useCallback(
    (id: string) => {
      const z = nextZ()
      setWindows((current) =>
        current.map((win) => {
          if (win.id !== id) {
            return win
          }
          const maximized = win.mode !== "maximized"
          return {
            ...win,
            mode: maximized ? "maximized" : "normal",
            snap: null,
            z,
          }
        })
      )
      setActiveId(id)
    },
    [nextZ]
  )

  const snapWindow = useCallback(
    (id: string, zone: DesktopSnapZone) => {
      const z = nextZ()
      setWindows((current) =>
        current.map((win) =>
          win.id === id
            ? { ...win, mode: "normal", snap: zone, z }
            : win
        )
      )
      setActiveId(id)
    },
    [nextZ]
  )

  const restoreWindow = useCallback(
    (id: string) => {
      const target = windows.find((win) => win.id === id)
      if (!target) {
        return
      }
      if (target.mode === "minimized") {
        activateWindow(id)
        return
      }
      focusWindow(id)
      setWindows((current) =>
        current.map((win) =>
          win.id === id ? { ...win, mode: "normal", snap: null } : win
        )
      )
    },
    [activateWindow, focusWindow, windows]
  )

  const updateBounds = useCallback(
    (id: string, bounds: DesktopBounds) => {
      setWindows((current) =>
        current.map((win) => {
          if (win.id !== id || win.mode !== "normal") {
            return win
          }
          const app = appById(win.appId)
          if (!app) {
            return win
          }
          return {
            ...win,
            bounds: normalizeBounds(bounds, app, area),
            snap: null,
          }
        })
      )
    },
    [area]
  )

  const floatWindow = useCallback(
    (id: string, bounds: DesktopBounds) => {
      setWindows((current) =>
        current.map((win) => {
          if (win.id !== id) {
            return win
          }
          const app = appById(win.appId)
          if (!app) {
            return win
          }
          return {
            ...win,
            mode: "normal",
            snap: null,
            bounds: normalizeBounds(bounds, app, area),
          }
        })
      )
    },
    [area]
  )

  const handleTaskbarClick = useCallback(
    (id: string) => {
      const win = windows.find((item) => item.id === id)
      if (!win) {
        return
      }
      if (win.mode === "minimized") {
        activateWindow(id)
        return
      }
      if (activeId === id) {
        minimizeWindow(id)
        return
      }
      focusWindow(id)
    },
    [activateWindow, activeId, focusWindow, minimizeWindow, windows]
  )

  const toggleShowDesktop = useCallback(() => {
    if (showingDesktop) {
      const ids = new Set(showDesktopIdsRef.current)
      showDesktopIdsRef.current = []
      setShowingDesktop(false)
      setWindows((current) =>
        current.map((win) =>
          ids.has(win.id) && win.mode === "minimized"
            ? { ...win, mode: win.restoreMode }
            : win
        )
      )
      const target = windows
        .filter((win) => ids.has(win.id))
        .sort((a, b) => b.z - a.z)[0]
      if (target) {
        setActiveId(target.id)
      }
      return
    }

    const visible = windows.filter((win) => win.mode !== "minimized")
    if (visible.length === 0) {
      return
    }
    showDesktopIdsRef.current = visible.map((win) => win.id)
    setShowingDesktop(true)
    setWindows((current) =>
      current.map((win) =>
        visible.some((item) => item.id === win.id)
          ? {
              ...win,
              mode: "minimized",
              restoreMode: win.mode === "maximized" ? "maximized" : "normal",
            }
          : win
      )
    )
    setActiveId(null)
  }, [showingDesktop, windows])

  const activateIndex = useCallback(
    (index: number) => {
      if (windows.length === 0) {
        return
      }
      const ordered = [...windows].sort((a, b) => b.z - a.z)
      const target = ordered[((index % ordered.length) + ordered.length) % ordered.length]
      if (target) {
        activateWindow(target.id)
      }
    },
    [activateWindow, windows]
  )

  useEffect(() => {
    if (
      !uuid ||
      area.width <= 0 ||
      area.height <= 0 ||
      restoreRef.current === uuid
    ) {
      return
    }
    restoreRef.current = uuid

    let persisted: PersistedWindow[] = []
    try {
      const raw = localStorage.getItem(`np:desktop-windows:${uuid}`)
      persisted = raw ? (JSON.parse(raw) as PersistedWindow[]) : []
    } catch {
      persisted = []
    }

    const restored: DesktopWindowState[] = []
    for (const entry of Array.isArray(persisted) ? persisted : []) {
      if (
        !entry ||
        typeof entry.appId !== "string" ||
        !entry.bounds ||
        typeof entry.bounds.x !== "number" ||
        typeof entry.bounds.y !== "number" ||
        typeof entry.bounds.width !== "number" ||
        typeof entry.bounds.height !== "number"
      ) {
        continue
      }
      const app = appById(entry.appId)
      if (!app || app.persistWindow === false) {
        continue
      }
      if (!availableRef.current.includes(app.id)) {
        continue
      }
      const z = (zRef.current += 1)
      restored.push({
        id: `window-${app.id}`,
        appId: app.id,
        bounds: normalizeBounds(entry.bounds, app, area),
        mode:
          entry.mode === "maximized"
            ? "maximized"
            : entry.mode === "minimized"
              ? "minimized"
              : "normal",
        restoreMode:
          entry.restoreMode === "maximized" || entry.mode === "maximized"
            ? "maximized"
            : "normal",
        snap: null,
        z,
      })
    }

    if (restored.length > 0) {
      setWindows(restored)
      const visible = restored.filter((win) => win.mode !== "minimized")
      setActiveId(visible.sort((a, b) => b.z - a.z)[0]?.id ?? null)
      return
    }

    const initialId =
      availableRef.current.find((id) => id === "overview") ??
      availableRef.current[0]
    const initialApp = initialId ? appById(initialId) : null
    if (!initialApp || !initialId) {
      setWindows([])
      return
    }
    const z = (zRef.current += 1)
    setWindows([
      {
        id: `window-${initialApp.id}`,
        appId: initialApp.id,
        bounds: defaultBounds(initialApp, area, 0),
        mode: "normal",
        restoreMode: "normal",
        snap: null,
        z,
      },
    ])
    setActiveId(`window-${initialApp.id}`)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [area.width, uuid])

  useEffect(() => {
    if (area.width <= 0 || area.height <= 0) {
      return
    }
    setWindows((current) => {
      let changed = false
      const next = current.map((win) => {
        const app = appById(win.appId)
        if (!app) {
          return win
        }
        const bounds = normalizeBounds(win.bounds, app, area)
        if (
          bounds.x === win.bounds.x &&
          bounds.y === win.bounds.y &&
          bounds.width === win.bounds.width &&
          bounds.height === win.bounds.height
        ) {
          return win
        }
        changed = true
        return { ...win, bounds }
      })
      return changed ? next : current
    })
  }, [area.height, area.width])

  useEffect(() => {
    if (!uuid || restoreRef.current !== uuid) {
      return
    }
    const timer = window.setTimeout(() => {
      const payload: PersistedWindow[] = windows
        .filter((win) => appById(win.appId)?.persistWindow !== false)
        .map((win) => ({
          appId: win.appId,
          bounds: win.bounds,
          mode: win.mode,
          restoreMode: win.restoreMode,
        }))
      try {
        localStorage.setItem(
          `np:desktop-windows:${uuid}`,
          JSON.stringify(payload)
        )
      } catch {
        // Ignore storage failures.
      }
    }, 250)
    return () => window.clearTimeout(timer)
  }, [uuid, windows])

  return {
    windows,
    activeId,
    showingDesktop,
    openApp,
    closeWindow,
    minimizeWindow,
    toggleMaximize,
    snapWindow,
    restoreWindow,
    updateBounds,
    floatWindow,
    focusWindow,
    activateWindow,
    handleTaskbarClick,
    toggleShowDesktop,
    activateIndex,
  }
}
