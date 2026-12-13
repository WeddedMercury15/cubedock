import { useEffect, useRef, useState } from "react"

import { cn } from "cn"
import { useI18n } from "@/i18n"

import type { DesktopApp } from "./desktop-apps"
import type { DesktopWindowState } from "./desktop-types"
import type { DesktopSettings } from "./use-desktop-settings"

type DesktopTaskbarProps = {
  apps: DesktopApp[]
  pinned: string[]
  windows: DesktopWindowState[]
  activeId: string | null
  startOpen: boolean
  settings: DesktopSettings
  tablet: boolean
  timeZone: string
  calendarOpen: boolean
  onToggleStart: () => void
  onClockClick: () => void
  onOpenApp: (appId: string) => void
  onWindowClick: (windowId: string) => void
  onAppContext: (appId: string, event: React.MouseEvent) => void
  onWindowContext: (windowId: string, event: React.MouseEvent) => void
  onTaskbarContext: (event: React.MouseEvent) => void
  onShowDesktop: () => void
}

const TRAY_ICONS = ["\uE701", "\uE767", "\uE83F"]

export function DesktopTaskbar({
  apps,
  pinned,
  windows,
  activeId,
  startOpen,
  settings,
  tablet,
  timeZone,
  calendarOpen,
  onToggleStart,
  onClockClick,
  onOpenApp,
  onWindowClick,
  onAppContext,
  onWindowContext,
  onTaskbarContext,
  onShowDesktop,
}: DesktopTaskbarProps) {
  const { t, language } = useI18n()
  const [now, setNow] = useState(() => new Date())
  const [motion, setMotion] = useState<Record<string, "minimize" | "restore">>(
    {}
  )
  const previousModes = useRef(new Map<string, string>())

  useEffect(() => {
    const timer = window.setInterval(
      () => setNow(new Date()),
      settings.showClockSeconds ? 1000 : 15_000
    )
    return () => window.clearInterval(timer)
  }, [settings.showClockSeconds])

  useEffect(() => {
    const previous = previousModes.current
    const next = new Map<string, string>()
    const changed: Record<string, "minimize" | "restore"> = {}

    for (const win of windows) {
      next.set(win.id, win.mode)
      const before = previous.get(win.id)
      if (!before || before === win.mode) {
        continue
      }
      if (win.mode === "minimized") {
        changed[win.id] = "minimize"
      } else if (before === "minimized") {
        changed[win.id] = "restore"
      }
    }

    previousModes.current = next
    if (Object.keys(changed).length === 0) {
      return
    }
    setMotion((current) => ({ ...current, ...changed }))
    const timer = window.setTimeout(() => {
      setMotion((current) => {
        const copy = { ...current }
        for (const id of Object.keys(changed)) {
          delete copy[id]
        }
        return copy
      })
    }, 480)
    return () => window.clearTimeout(timer)
  }, [windows])

  const appMap = new Map(apps.map((app) => [app.id, app]))
  const openByApp = new Map(windows.map((win) => [win.appId, win]))
  const pinnedApps = pinned
    .map((id) => appMap.get(id))
    .filter((app): app is DesktopApp => Boolean(app))
  const pinnedIds = new Set(pinnedApps.map((app) => app.id))

  const items: { app: DesktopApp; win?: DesktopWindowState }[] = pinnedApps.map(
    (app) => ({ app, win: openByApp.get(app.id) })
  )
  for (const win of windows) {
    if (pinnedIds.has(win.appId)) {
      continue
    }
    const app = appMap.get(win.appId)
    if (app && app.showInTaskbar !== false) {
      items.push({ app, win })
    }
  }

  const labelMode = settings.combineTaskbar === "never" && !tablet
  const resolvedTimeZone = resolveTimeZone(timeZone)
  const locale = language === "en-US" ? "en-US" : "zh-CN"

  const time = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    ...(settings.showClockSeconds ? { second: "2-digit" as const } : {}),
    hour12: false,
    timeZone: resolvedTimeZone,
  }).format(now)

  const date = new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    timeZone: resolvedTimeZone,
  }).format(now)

  const taskbarTooltip =
    "pointer-events-none absolute bottom-[calc(100%_+_10px)] left-1/2 z-[10031] -translate-x-1/2 whitespace-nowrap rounded-[4px] border border-black/10 bg-[#f9f9f9]/98 px-2 py-1 text-[11px] text-neutral-900 opacity-0 shadow-[0_2px_10px_rgba(0,0,0,0.18)] transition-opacity delay-500 duration-100 group-hover:opacity-100 dark:border-white/10 dark:bg-[#2b2b2b]/98 dark:text-white"

  return (
    <footer
      className={cn(
        "absolute inset-x-0 bottom-0 z-[10030] flex h-12 items-center border-t border-white/50 px-2 shadow-[0_-8px_30px_rgba(15,23,42,0.12)] dark:border-neutral-700/70",
        "desktop-taskbar-light dark:desktop-taskbar-dark"
      )}
      onContextMenu={(event) => {
        event.preventDefault()
        const target = event.target as HTMLElement
        if (target.closest("[data-taskbar-item]")) {
          return
        }
        onTaskbarContext(event)
      }}
    >
      <div
        className={cn(
          "absolute top-1/2 flex w-max max-w-[64vw] -translate-y-1/2 items-center gap-[2px]",
          settings.taskbarAlignment === "center" ? "left-1/2 -translate-x-1/2" : "left-1.5"
        )}
      >
        <button
          type="button"
          data-start-button
          data-taskbar-interactive
          aria-label={t("desktop.start")}
          aria-expanded={startOpen}
          className={cn(
            "group relative flex size-10 shrink-0 items-center justify-center rounded-[4px] transition-colors duration-100",
            startOpen
              ? "bg-white shadow-sm dark:bg-white/[0.085] dark:shadow-none"
              : "hover:bg-white/75 active:bg-white/90 dark:hover:bg-white/[0.055] dark:active:bg-white/[0.09]"
          )}
          onClick={onToggleStart}
        >
          <img
            src="/assets/desktop/start-button.svg"
            alt=""
            aria-hidden="true"
            draggable={false}
            className="size-6 select-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.18)]"
          />
          <span className={taskbarTooltip}>{t("desktop.start")}</span>
        </button>

        <div
          className={cn(
            "flex min-w-0 max-w-[calc(64vw_-_44px)] items-center overflow-x-auto desktop-no-scrollbar",
            labelMode ? "gap-1" : "gap-[2px]"
          )}
        >
          {items.map(({ app, win }) => {
            const isActive = Boolean(
              win && win.id === activeId && win.mode !== "minimized"
            )
            const running = Boolean(win)
            const title = t(app.labelKey)
            return (
              <button
                key={win ? win.id : `pin:${app.id}`}
                type="button"
                data-taskbar-interactive
                data-taskbar-item
                aria-label={title}
                className={cn(
                  "group relative flex shrink-0 items-center rounded-[4px] text-left text-xs transition-colors duration-100",
                  labelMode
                    ? "h-10 min-w-32 max-w-52 gap-2 px-3"
                    : "h-12 w-11 justify-center",
                  labelMode &&
                    (isActive
                      ? "bg-white text-neutral-900 shadow-sm dark:bg-white/[0.085] dark:text-white dark:shadow-none"
                      : "text-neutral-600 hover:bg-white/55 active:bg-white/75 dark:text-neutral-300 dark:hover:bg-white/[0.055] dark:active:bg-white/[0.08]")
                )}
                onClick={() => {
                  if (win) {
                    onWindowClick(win.id)
                  } else {
                    onOpenApp(app.id)
                  }
                }}
                onContextMenu={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  if (win) {
                    onWindowContext(win.id, event)
                  } else {
                    onAppContext(app.id, event)
                  }
                }}
              >
                {!labelMode && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "pointer-events-none absolute inset-x-0.5 inset-y-1 rounded-[4px] transition-colors duration-75",
                      isActive
                        ? "bg-white shadow-sm dark:bg-white/[0.085] dark:shadow-none dark:group-hover:bg-white/[0.10]"
                        : "group-hover:bg-white/55 group-active:bg-white/75 dark:group-hover:bg-white/[0.055] dark:group-active:bg-white/[0.08]"
                    )}
                  />
                )}
                <span
                  data-taskbar-target={win?.id}
                  className={cn(
                    "relative z-[1] grid size-6 place-items-center",
                    motion[win?.id ?? ""] === "minimize" &&
                      "taskbar-icon-minimizing",
                    motion[win?.id ?? ""] === "restore" &&
                      "taskbar-icon-restoring"
                  )}
                >
                  <img
                    src={app.icon}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className="size-6 select-none object-contain"
                  />
                </span>
                {labelMode && (
                  <span className="relative z-[1] min-w-0 flex-1 truncate">
                    {title}
                  </span>
                )}
                {running && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute bottom-1.5 left-1/2 z-[2] h-[3px] -translate-x-1/2 rounded-full transition-[width,background-color] duration-150",
                      isActive
                        ? "w-4 bg-[#0067c0] dark:bg-[#4cc2ff]"
                        : "w-1.5 bg-[#0067c0]/55 dark:bg-[#4cc2ff]/55"
                    )}
                  />
                )}
                <span className={taskbarTooltip}>{title}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div
        data-taskbar-interactive
        className={cn(
          "ml-auto flex h-full min-w-0 items-center gap-0.5",
          settings.showDesktopButton ? "mr-2" : "mr-0.5"
        )}
      >
        <div className="hidden h-9 items-center gap-2.5 rounded-[4px] px-2.5 text-neutral-800 transition-colors hover:bg-black/[0.045] sm:flex dark:text-white dark:hover:bg-white/[0.055]">
          {TRAY_ICONS.map((code) => (
            <span
              key={code}
              aria-hidden="true"
              className="desktop-segoe-icon text-[15px] leading-none"
            >
              {code}
            </span>
          ))}
        </div>
        {settings.showClock && (
          <button
            type="button"
            data-clock-button
            aria-expanded={calendarOpen}
            aria-label={t("desktop.calendar.title")}
            className={cn(
              "flex min-w-14 shrink-0 flex-col items-end justify-center rounded-[4px] px-2 py-1 text-[11px] leading-4 text-neutral-800 tabular-nums transition-colors duration-100 dark:text-white",
              calendarOpen
                ? "bg-black/[0.06] dark:bg-white/[0.08]"
                : "hover:bg-black/[0.045] dark:hover:bg-white/[0.055]"
            )}
            onClick={onClockClick}
          >
            <span>{time}</span>
            <span>{date}</span>
          </button>
        )}
      </div>

      {settings.showDesktopButton && (
        <button
          type="button"
          data-taskbar-interactive
          title={t("desktop.taskbar.showDesktop")}
          aria-label={t("desktop.taskbar.showDesktop")}
          className="absolute inset-y-0 right-0 w-[6px] border-l border-black/[0.08] outline-none transition-colors duration-100 hover:bg-black/[0.06] active:bg-black/[0.1] dark:border-white/[0.1] dark:hover:bg-white/[0.07] dark:active:bg-white/[0.11]"
          onClick={onShowDesktop}
        >
          <span className="sr-only">{t("desktop.taskbar.showDesktop")}</span>
        </button>
      )}
    </footer>
  )
}

function resolveTimeZone(timeZone: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date())
    return timeZone
  } catch {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
  }
}
