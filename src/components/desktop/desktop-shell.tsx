import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { cn } from "cn"

import { ErrorState, LoadingState } from "@/components/page-state"
import { serverStatusKey } from "@/components/status-badge"
import { useTheme } from "@/components/theme-provider"
import { useI18n, type MessageKey } from "@/i18n"
import { serversApi } from "@/lib/api/servers"
import type { PowerAction } from "@/lib/api/types"

import "./desktop.css"
import { DESKTOP_APPS, appById, type DesktopApp } from "./desktop-apps"
import { DesktopCalendarFlyout } from "./desktop-calendar-flyout"
import {
  DesktopContextMenu,
  type DesktopMenuItem,
} from "./desktop-context-menu"
import { DesktopIcons } from "./desktop-icons"
import { DesktopResourceMonitor } from "./desktop-resource-monitor"
import { DesktopRun } from "./desktop-run"
import { DesktopStartMenu } from "./desktop-start-menu"
import {
  DesktopSystemSettings,
  type SettingsPage,
} from "./desktop-system-settings"
import { DesktopTaskManager } from "./desktop-task-manager"
import { DesktopTaskbar } from "./desktop-taskbar"
import type { DesktopSnapZone } from "./desktop-types"
import { DesktopWindow } from "./desktop-window"
import {
  DESKTOP_SYSTEM_WALLPAPER_URLS,
  createDesktopWallpaperStyle,
  resolveDesktopSystemWallpaper,
} from "./desktop-wallpapers"
import { useDesktopSettings } from "./use-desktop-settings"
import {
  snapZoneBounds,
  useDesktopWindows,
  windowRect,
} from "./use-desktop-windows"
import { useResolvedTheme } from "./use-resolved-theme"

type MenuState = {
  x: number
  y: number
  items: DesktopMenuItem[]
}

function readExpertMode() {
  try {
    const stored = localStorage.getItem("ui")
    return Boolean(stored ? JSON.parse(stored)?.expertMode : false)
  } catch {
    return false
  }
}

export function DesktopShell({ uuid }: { uuid: string }) {
  const { t } = useI18n()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { isDark, setTheme } = useResolvedTheme()
  const { theme } = useTheme()
  const { settings, update, togglePinned, markRecent } = useDesktopSettings(uuid)
  const [expertMode] = useState(readExpertMode)
  const [settingsPage, setSettingsPage] = useState<SettingsPage>("personalization")
  const [startOpen, setStartOpen] = useState(false)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [menu, setMenu] = useState<MenuState | null>(null)
  const [snapPreview, setSnapPreview] = useState<DesktopSnapZone | "max" | null>(
    null
  )
  const [selectedIcons, setSelectedIcons] = useState<Set<string>>(new Set())
  const [switcher, setSwitcher] = useState<{
    ids: string[]
    index: number
  } | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [area, setArea] = useState({ width: 0, height: 0 })
  const [areaElement, setAreaElement] = useState<HTMLDivElement | null>(null)
  const areaRef = useCallback((element: HTMLDivElement | null) => {
    setAreaElement(element)
  }, [])
  const toastTimer = useRef(0)
  const switcherRef = useRef(switcher)
  const windowsRef = useRef<ReturnType<typeof useDesktopWindows>["windows"]>([])

  const server = useQuery({
    queryKey: ["server", uuid],
    queryFn: () => serversApi.get(uuid),
    enabled: Boolean(uuid),
    refetchInterval: 30_000,
  })

  const availableApps = useMemo(
    () => DESKTOP_APPS.filter((app) => expertMode || app.group === "daily"),
    [expertMode]
  )
  const availableAppIds = useMemo(
    () => availableApps.map((app) => app.id),
    [availableApps]
  )

  const {
    windows,
    activeId,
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
  } = useDesktopWindows({
    uuid,
    area,
    availableAppIds,
  })

  useEffect(() => {
    windowsRef.current = windows
  }, [windows])

  useEffect(() => {
    switcherRef.current = switcher
  }, [switcher])

  useEffect(() => {
    if (!areaElement) {
      return
    }
    const measure = () =>
      setArea({
        width: areaElement.clientWidth,
        height: areaElement.clientHeight,
      })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(areaElement)
    return () => observer.disconnect()
  }, [areaElement])

  useEffect(() => {
    window.clearTimeout(toastTimer.current)
    if (!toast) {
      return
    }
    toastTimer.current = window.setTimeout(() => setToast(null), 2600)
    return () => window.clearTimeout(toastTimer.current)
  }, [toast])

  const power = useMutation({
    mutationFn: (action: PowerAction) => serversApi.power(uuid, action),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["server", uuid] })
    },
    onError: (error: unknown) => {
      setToast(
        t("desktop.powerFailed", {
          message: error instanceof Error ? error.message : String(error),
        })
      )
    },
  })

  const serverData = server.data
  const statusKey = serverStatusKey(serverData?.status ?? "unknown")
  const statusText = t(`servers.status.${statusKey}` as MessageKey)
  const address = serverData?.address || serverData?.primaryAddress

  const desktopApps = useMemo(
    () =>
      settings.appOrder
        .map((id) => availableApps.find((app) => app.id === id))
        .filter((app): app is DesktopApp => Boolean(app))
        .filter((app) => app.showOnDesktop !== false),
    [availableApps, settings.appOrder]
  )

  const launchApp = useCallback(
    (appId: string) => {
      openApp(appId)
      markRecent(appId)
      setStartOpen(false)
      setCalendarOpen(false)
      setMenu(null)
    },
    [markRecent, openApp]
  )

  const openSettings = useCallback(
    (page: SettingsPage) => {
      setSettingsPage(page)
      launchApp("system-settings")
    },
    [launchApp]
  )

  const copyAddress = useCallback(async () => {
    if (!address) {
      return
    }
    try {
      await navigator.clipboard.writeText(address)
      setToast(t("desktop.addressCopied"))
    } catch {
      setToast(t("desktop.copyFailed"))
    }
  }, [address, t])

  const goServers = useCallback(() => {
    void navigate({ to: "/servers" })
  }, [navigate])

  const exitDesktop = useCallback(() => {
    void navigate({ to: "/servers/$uuid", params: { uuid } })
  }, [navigate, uuid])

  const openDesktopMenu = useCallback(
    (x: number, y: number) => {
      const items: DesktopMenuItem[] = [
        {
          id: "view",
          label: t("desktop.menu.view"),
          icon: (
            <span className="desktop-segoe-icon text-[13px] leading-none">
              {"\uE8FD"}
            </span>
          ),
          submenu: [
            {
              id: "icon-large",
              label: t("desktop.menu.largeIcons"),
              checked: settings.iconSize === "large",
              onSelect: () => update({ iconSize: "large" }),
            },
            {
              id: "icon-medium",
              label: t("desktop.menu.mediumIcons"),
              checked: settings.iconSize === "medium",
              onSelect: () => update({ iconSize: "medium" }),
            },
            {
              id: "icon-small",
              label: t("desktop.menu.smallIcons"),
              checked: settings.iconSize === "small",
              onSelect: () => update({ iconSize: "small" }),
            },
            {
              id: "auto-arrange",
              label: t("desktop.menu.autoArrange"),
              checked: settings.autoArrange,
              dividerBefore: true,
              onSelect: () =>
                update({
                  autoArrange: !settings.autoArrange,
                  iconPositions: !settings.autoArrange
                    ? {}
                    : settings.iconPositions,
                }),
            },
            {
              id: "align-grid",
              label: t("desktop.menu.alignToGrid"),
              checked: settings.alignIconsToGrid,
              onSelect: () =>
                update({ alignIconsToGrid: !settings.alignIconsToGrid }),
            },
            {
              id: "show-icons",
              label: t("desktop.menu.showDesktopIcons"),
              checked: settings.showDesktopIcons,
              dividerBefore: true,
              onSelect: () =>
                update({ showDesktopIcons: !settings.showDesktopIcons }),
            },
          ],
        },
        {
          id: "refresh",
          label: t("desktop.menu.refresh"),
          icon: (
            <span className="desktop-segoe-icon text-[13px] leading-none">
              {"\uE72C"}
            </span>
          ),
          onSelect: () => {
            update({ iconPositions: {} })
            setToast(t("desktop.refreshed"))
          },
        },
        {
          id: "personalize",
          label: t("desktop.menu.personalize"),
          dividerBefore: true,
          onSelect: () => openSettings("personalization"),
        },
        {
          id: "display-settings",
          label: t("desktop.menu.displaySettings"),
          onSelect: () => openSettings("background"),
        },
        {
          id: "task-manager",
          label: t("desktop.menu.taskManager"),
          dividerBefore: true,
          onSelect: () => launchApp("task-manager"),
        },
      ]
      setStartOpen(false)
      setMenu({ x, y, items })
    },
    [launchApp, openSettings, settings, t, update]
  )

  const openAppMenu = useCallback(
    (appId: string, x: number, y: number) => {
      const app = appById(appId)
      if (!app) {
        return
      }
      const pinned = settings.pinned.includes(appId)
      setMenu({
        x,
        y,
        items: [
          {
            id: "open",
            label: t("desktop.menu.open"),
            onSelect: () => launchApp(appId),
          },
          {
            id: "pin",
            label: pinned
              ? t("desktop.menu.unpinTaskbar")
              : t("desktop.menu.pinTaskbar"),
            dividerBefore: true,
            onSelect: () => togglePinned(appId),
          },
          {
            id: "properties",
            label: t("desktop.menu.properties"),
            dividerBefore: true,
            onSelect: () => openSettings("system"),
          },
        ],
      })
    },
    [launchApp, openSettings, settings.pinned, t, togglePinned]
  )

  const openWindowMenu = useCallback(
    (windowId: string, x: number, y: number) => {
      const win = windows.find((item) => item.id === windowId)
      if (!win) {
        return
      }
      const app = appById(win.appId)
      const pinned = settings.pinned.includes(win.appId)
      const isActive = activeId === win.id && win.mode !== "minimized"
      const canMaximize = app?.canMaximize !== false
      setMenu({
        x,
        y,
        items: [
          {
            id: "restore",
            label: t("desktop.window.restore"),
            disabled: win.mode === "normal" && !win.snap,
            onSelect: () => restoreWindow(win.id),
          },
          {
            id: "maximize",
            label: t("desktop.window.maximize"),
            disabled: !canMaximize || win.mode === "maximized",
            onSelect: () => toggleMaximize(win.id),
          },
          {
            id: "minimize",
            label: t("desktop.window.minimize"),
            disabled: app?.canMinimize === false || win.mode === "minimized",
            onSelect: () => minimizeWindow(win.id),
          },
          {
            id: "snap-left",
            label: t("desktop.window.snapLeft"),
            disabled:
              !canMaximize || win.snap === "left" || win.mode === "maximized",
            dividerBefore: true,
            onSelect: () => snapWindow(win.id, "left"),
          },
          {
            id: "snap-right",
            label: t("desktop.window.snapRight"),
            disabled:
              !canMaximize || win.snap === "right" || win.mode === "maximized",
            onSelect: () => snapWindow(win.id, "right"),
          },
          {
            id: "pin",
            label: pinned
              ? t("desktop.menu.unpinTaskbar")
              : t("desktop.menu.pinTaskbar"),
            disabled: !app,
            dividerBefore: true,
            onSelect: () => togglePinned(win.appId),
          },
          {
            id: "close",
            label: t("desktop.window.close"),
            danger: true,
            dividerBefore: true,
            onSelect: () => closeWindow(win.id),
          },
        ],
      })
      if (!isActive && win.mode !== "minimized") {
        focusWindow(win.id)
      }
    },
    [
      activeId,
      closeWindow,
      focusWindow,
      minimizeWindow,
      restoreWindow,
      settings.pinned,
      snapWindow,
      t,
      toggleMaximize,
      togglePinned,
      windows,
    ]
  )

  const openTaskbarMenu = useCallback(
    (x: number, y: number) => {
      setMenu({
        x,
        y,
        items: [
          {
            id: "task-manager",
            label: t("desktop.taskbar.taskManager"),
            onSelect: () => launchApp("task-manager"),
          },
          {
            id: "settings",
            label: t("desktop.taskbar.settings"),
            onSelect: () => openSettings("taskbar"),
          },
          {
            id: "show-desktop",
            label: t("desktop.taskbar.showDesktop"),
            dividerBefore: true,
            onSelect: () => toggleShowDesktop(),
          },
        ],
      })
      setStartOpen(false)
    },
    [launchApp, openSettings, t, toggleShowDesktop]
  )

  const handleDesktopContextMenu = useCallback(
    (event: React.MouseEvent) => {
      const target = event.target as HTMLElement
      if (target.closest("[data-desktop-window]")) {
        return
      }
      if (target.closest("[data-desktop-shortcut]")) {
        return
      }
      if (target.closest("[data-desktop-widget]")) {
        return
      }
      event.preventDefault()
      openDesktopMenu(event.clientX, event.clientY)
    },
    [openDesktopMenu]
  )

  useEffect(() => {
    if (!startOpen) {
      return
    }
    const handle = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest("[data-start-menu],[data-start-button]")) {
        return
      }
      if (target?.closest("[role='menu']")) {
        return
      }
      setStartOpen(false)
    }
    window.addEventListener("pointerdown", handle, true)
    return () => window.removeEventListener("pointerdown", handle, true)
  }, [startOpen])

  useEffect(() => {
    if (!calendarOpen) {
      return
    }
    const handle = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest("[data-calendar-flyout],[data-clock-button]")) {
        return
      }
      setCalendarOpen(false)
    }
    window.addEventListener("pointerdown", handle, true)
    return () => window.removeEventListener("pointerdown", handle, true)
  }, [calendarOpen])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (menu) {
          setMenu(null)
          return
        }
        if (calendarOpen) {
          setCalendarOpen(false)
          return
        }
        if (startOpen) {
          setStartOpen(false)
        }
        return
      }

      if (event.ctrlKey && event.key === "Escape" && !event.shiftKey) {
        event.preventDefault()
        setStartOpen((open) => !open)
        return
      }

      if (event.ctrlKey && event.shiftKey && event.key === "Escape") {
        event.preventDefault()
        launchApp("task-manager")
        return
      }

      if (event.key === "Tab" && event.altKey) {
        event.preventDefault()
        const visible = [...windowsRef.current].sort((a, b) => b.z - a.z)
        if (visible.length === 0) {
          return
        }
        setSwitcher((current) => {
          const ids = current ? current.ids : visible.map((win) => win.id)
          if (ids.length === 0) {
            return null
          }
          const index = current
            ? (current.index + (event.shiftKey ? -1 : 1) + ids.length) %
              ids.length
            : event.shiftKey
              ? ids.length - 1
              : Math.min(1, ids.length - 1)
          return { ids, index }
        })
        return
      }

      const target = event.target as HTMLElement | null
      if (
        target?.closest(
          "input, textarea, [contenteditable='true'], [role='menu'], [role='option']"
        )
      ) {
        return
      }

      if (event.key === "Enter" && selectedIcons.size === 1) {
        const [appId] = [...selectedIcons]
        if (appId) {
          event.preventDefault()
          launchApp(appId)
        }
      }
    }

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key !== "Alt") {
        return
      }
      const current = switcherRef.current
      if (!current) {
        return
      }
      const targetId = current.ids[current.index]
      setSwitcher(null)
      if (targetId) {
        activateWindow(targetId)
      }
    }

    const handleBlur = () => setSwitcher(null)

    window.addEventListener("keydown", handleKeyDown)
    window.addEventListener("keyup", handleKeyUp)
    window.addEventListener("blur", handleBlur)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
      window.removeEventListener("keyup", handleKeyUp)
      window.removeEventListener("blur", handleBlur)
    }
  }, [activateWindow, calendarOpen, launchApp, menu, selectedIcons, startOpen])

  const wallpaperKey = resolveDesktopSystemWallpaper(settings.wallpaper, isDark)
  const wallpaperStyle = createDesktopWallpaperStyle(
    DESKTOP_SYSTEM_WALLPAPER_URLS[wallpaperKey],
    settings.wallpaperFit
  )

  if (!uuid) {
    return (
      <div className="fixed inset-0 grid place-items-center bg-black p-6">
        <ErrorState />
      </div>
    )
  }

  if (server.isLoading) {
    return (
      <div
        className="fixed inset-0 grid place-items-center p-6"
        style={wallpaperStyle}
      >
        <div className="w-full max-w-sm rounded-xl border border-white/15 bg-black/45 px-6 py-4 text-white shadow-2xl backdrop-blur-xl">
          <LoadingState />
        </div>
      </div>
    )
  }

  if (server.isError || !serverData) {
    return (
      <div
        className="fixed inset-0 grid place-items-center p-6"
        style={wallpaperStyle}
      >
        <div className="w-full max-w-md rounded-xl border border-white/15 bg-black/50 p-6 text-white shadow-2xl backdrop-blur-xl">
          <ErrorState
            message={
              server.error instanceof Error ? server.error.message : undefined
            }
            onRetry={() => void server.refetch()}
          />
        </div>
      </div>
    )
  }

  const snapOverlay =
    snapPreview === "max"
      ? { x: 0, y: 0, width: area.width, height: area.height }
      : snapPreview
        ? snapZoneBounds(snapPreview, area)
        : null

  return (
    <div className="desktop-surface fixed inset-0 select-none overflow-hidden bg-black text-neutral-900 dark:text-neutral-100">
      <div
        className="pointer-events-none absolute inset-0"
        style={wallpaperStyle}
        aria-hidden="true"
      />

      <div
        ref={areaRef}
        className="absolute inset-x-0 top-0 bottom-12 overflow-hidden"
        onContextMenu={handleDesktopContextMenu}
        onPointerDown={(event) => {
          if (event.target === event.currentTarget) {
            setSelectedIcons(new Set())
          }
        }}
      >
        {settings.showDesktopIcons && desktopApps.length > 0 && (
          <DesktopIcons
            apps={desktopApps}
            iconSize={settings.iconSize}
            positions={settings.autoArrange ? {} : settings.iconPositions}
            alignToGrid={settings.alignIconsToGrid}
            selected={selectedIcons}
            onSelect={setSelectedIcons}
            onLaunch={launchApp}
            onContextMenu={(appId, event) =>
              openAppMenu(appId, event.clientX, event.clientY)
            }
            onPositionsChange={(iconPositions) =>
              update({ iconPositions, autoArrange: false })
            }
          />
        )}

        <DesktopResourceMonitor
          serverName={serverData.name}
          statusText={statusText}
          address={address}
          cpuPercent={serverData.cpuPercent}
          memoryMb={serverData.memoryMb}
        />

        {windows.map((win) => {
          const app = appById(win.appId)
          if (!app) {
            return null
          }
          return (
            <DesktopWindow
              key={win.id}
              win={win}
              app={app}
              title={t(app.labelKey)}
              uuid={uuid}
              active={win.id === activeId}
              blocked={false}
              area={area}
              rect={windowRect(win, area)}
              tablet={false}
              onFocus={() => focusWindow(win.id)}
              onClose={() => closeWindow(win.id)}
              onMinimize={() => minimizeWindow(win.id)}
              onToggleMaximize={() => toggleMaximize(win.id)}
              onSnap={(zone) => snapWindow(win.id, zone)}
              onUpdateBounds={(bounds) => updateBounds(win.id, bounds)}
              onFloat={(bounds) => floatWindow(win.id, bounds)}
              onSnapPreview={setSnapPreview}
              onTitleBarContext={(event) =>
                openWindowMenu(win.id, event.clientX, event.clientY)
              }
            >
              {win.appId === "system-settings" && (
                <DesktopSystemSettings
                  page={settingsPage}
                  onPageChange={setSettingsPage}
                  settings={settings}
                  update={update}
                  isDark={isDark}
                  theme={theme}
                  setTheme={setTheme}
                  serverName={serverData.name}
                  statusText={statusText}
                  address={address}
                  onCopyAddress={() => void copyAddress()}
                />
              )}
              {win.appId === "task-manager" && (
                <DesktopTaskManager
                  apps={availableApps}
                  windows={windows}
                  activeId={activeId}
                  serverName={serverData.name}
                  statusText={statusText}
                  cpuPercent={serverData.cpuPercent}
                  memoryMb={serverData.memoryMb}
                  address={address}
                  onOpenApp={launchApp}
                  onActivateWindow={activateWindow}
                  onEndTask={closeWindow}
                />
              )}
              {win.appId === "run" && (
                <DesktopRun
                  apps={availableApps}
                  onLaunch={launchApp}
                  onClose={() => closeWindow(win.id)}
                />
              )}
            </DesktopWindow>
          )
        })}

        {snapOverlay && (
          <div
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute z-[9000] rounded-lg border border-[#0067c0]/70 bg-[#0067c0]/18 backdrop-blur-[2px] transition-[left,top,width,height] duration-100 dark:border-[#4cc2ff]/70 dark:bg-[#4cc2ff]/16"
            )}
            style={{
              left: snapOverlay.x + 4,
              top: snapOverlay.y + 4,
              width: Math.max(snapOverlay.width - 8, 0),
              height: Math.max(snapOverlay.height - 8, 0),
            }}
          />
        )}
      </div>

      {startOpen && (
        <>
          <button
            type="button"
            tabIndex={-1}
            aria-label={t("desktop.closeStart")}
            className="absolute inset-x-0 top-0 bottom-12 z-[10015] cursor-default"
            onClick={() => setStartOpen(false)}
          />
          <DesktopStartMenu
            apps={availableApps}
            pinned={settings.pinned}
            recent={settings.recent}
            serverName={serverData.name}
            serverStatus={statusText}
            address={address}
            powerPending={power.isPending}
            alignment={settings.taskbarAlignment}
            onLaunch={launchApp}
            onAppContext={(appId, event) =>
              openAppMenu(appId, event.clientX, event.clientY)
            }
            onOpenSettings={() => openSettings("personalization")}
            onCopyAddress={() => void copyAddress()}
            onExit={exitDesktop}
            onBackToServers={goServers}
            onPower={(action) => power.mutate(action)}
          />
        </>
      )}

      <DesktopTaskbar
        apps={availableApps}
        pinned={settings.pinned}
        windows={windows}
        activeId={activeId}
        startOpen={startOpen}
        settings={settings}
        tablet={false}
        timeZone={settings.timeZone}
        calendarOpen={calendarOpen}
        onToggleStart={() => {
          setStartOpen((open) => !open)
          setCalendarOpen(false)
          setMenu(null)
        }}
        onClockClick={() => {
          setCalendarOpen((open) => !open)
          setStartOpen(false)
          setMenu(null)
        }}
        onOpenApp={launchApp}
        onWindowClick={handleTaskbarClick}
        onAppContext={(appId, event) =>
          openAppMenu(appId, event.clientX, event.clientY)
        }
        onWindowContext={(windowId, event) =>
          openWindowMenu(windowId, event.clientX, event.clientY)
        }
        onTaskbarContext={(event) =>
          openTaskbarMenu(event.clientX, event.clientY)
        }
        onShowDesktop={toggleShowDesktop}
      />

      {calendarOpen && (
        <DesktopCalendarFlyout
          showSeconds={settings.showClockSeconds}
          timeZone={settings.timeZone}
        />
      )}

      {menu && (
        <DesktopContextMenu
          x={menu.x}
          y={menu.y}
          items={menu.items}
          onClose={() => setMenu(null)}
        />
      )}

      {switcher && (
        <div
          className="absolute inset-0 z-[10040] flex items-center justify-center bg-black/25 backdrop-blur-sm"
          role="listbox"
          aria-label={t("desktop.switcher")}
        >
          <div className="flex max-w-[min(90vw,880px)] items-end gap-2 overflow-x-auto rounded-xl border border-white/15 bg-[#202020]/80 p-3 shadow-2xl backdrop-blur-2xl">
            {switcher.ids.map((id, index) => {
              const win = windows.find((item) => item.id === id)
              const app = win ? appById(win.appId) : null
              if (!win || !app) {
                return null
              }
              return (
                <div
                  key={id}
                  role="option"
                  aria-selected={index === switcher.index}
                  className={cn(
                    "flex w-32 shrink-0 flex-col items-center gap-2 rounded-lg p-3 transition-colors",
                    index === switcher.index
                      ? "bg-white/15 ring-1 ring-white/40"
                      : "text-white/80"
                  )}
                >
                  <img
                    src={app.icon}
                    alt=""
                    aria-hidden="true"
                    className="size-10 select-none object-contain"
                  />
                  <span className="w-full truncate text-center text-xs text-white">
                    {t(app.labelKey)}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {toast && (
        <div className="pointer-events-none absolute bottom-16 left-1/2 z-[10070] max-w-[min(90vw,480px)] -translate-x-1/2 rounded-full border border-white/15 bg-black/70 px-3.5 py-1.5 text-center text-xs text-white shadow-lg backdrop-blur-xl">
          {toast}
        </div>
      )}
    </div>
  )
}
