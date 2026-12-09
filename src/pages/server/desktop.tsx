import { useEffect, useRef, useState } from "react"
import { Link, useParams } from "@tanstack/react-router"
import {
  ActivityIcon,
  AppWindowIcon,
  ArchiveIcon,
  BotIcon,
  CalendarClockIcon,
  ChevronLeftIcon,
  DatabaseIcon,
  FileIcon,
  HistoryIcon,
  LayoutDashboardIcon,
  LineChartIcon,
  Maximize2Icon,
  Minimize2Icon,
  NetworkIcon,
  PuzzleIcon,
  SettingsIcon,
  SlidersHorizontalIcon,
  TerminalIcon,
  UsersIcon,
  XIcon,
} from "lucide-react"

import { ErrorState, LoadingState } from "@/components/page-state"
import { Button } from "@/components/ui/button"
import { useServer } from "@/hooks/use-server"
import { useI18n, type MessageKey } from "@/i18n"

type AppIcon = typeof TerminalIcon

type DesktopApp = {
  path: string
  labelKey: MessageKey
  icon: AppIcon
}

const APPS: DesktopApp[] = [
  { path: "", labelKey: "common.overview", icon: LayoutDashboardIcon },
  { path: "console", labelKey: "common.console", icon: TerminalIcon },
  { path: "ai", labelKey: "server.ai.title", icon: BotIcon },
  { path: "files", labelKey: "common.files", icon: FileIcon },
  { path: "plugins", labelKey: "server.plugins.title", icon: PuzzleIcon },
  {
    path: "mgmt-panels",
    labelKey: "server.mgmtPanels.title",
    icon: AppWindowIcon,
  },
  { path: "backups", labelKey: "server.backups.title", icon: ArchiveIcon },
  { path: "snapshots", labelKey: "server.snapshots.title", icon: HistoryIcon },
  { path: "metrics", labelKey: "server.metrics.title", icon: LineChartIcon },
  { path: "databases", labelKey: "server.databases.title", icon: DatabaseIcon },
  {
    path: "schedules",
    labelKey: "server.schedules.title",
    icon: CalendarClockIcon,
  },
  { path: "network", labelKey: "server.network.title", icon: NetworkIcon },
  {
    path: "startup",
    labelKey: "server.startup.title",
    icon: SlidersHorizontalIcon,
  },
  { path: "subusers", labelKey: "server.subusers.title", icon: UsersIcon },
  { path: "activity", labelKey: "server.activity.title", icon: ActivityIcon },
  { path: "settings", labelKey: "server.settings.title", icon: SettingsIcon },
]

type DesktopWindow = {
  id: string
  title: string
  url: string
  icon: AppIcon
  x: number
  y: number
  width: number
  height: number
  z: number
  minimized: boolean
  maximized: boolean
}

const DEFAULT_WIDTH = 960
const DEFAULT_HEIGHT = 620

export function ServerDesktopPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const server = useServer(uuid)
  const zRef = useRef(10)
  const [windows, setWindows] = useState<DesktopWindow[]>([])
  const [clock, setClock] = useState(() => new Date())
  const [isWide, setIsWide] = useState(() =>
    typeof window === "undefined"
      ? true
      : window.matchMedia("(min-width: 768px)").matches
  )

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)")
    const onChange = () => setIsWide(media.matches)
    media.addEventListener("change", onChange)
    return () => media.removeEventListener("change", onChange)
  }, [])

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  if (server.isLoading) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-zinc-950 text-zinc-100">
        <LoadingState />
      </div>
    )
  }

  if (server.isError || !server.data) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-zinc-950 p-6">
        <ErrorState onRetry={() => void server.refetch()} />
      </div>
    )
  }

  const data = server.data
  const address = data.address || data.primaryAddress

  function appUrl(path: string) {
    return path ? `/server/${uuid}/${path}` : `/server/${uuid}`
  }

  function openApp(app: DesktopApp) {
    const url = appUrl(app.path)
    setWindows((current) => {
      const existing = current.find((item) => item.id === url)
      if (existing) {
        return current.map((item) =>
          item.id === url
            ? { ...item, minimized: false, z: ++zRef.current }
            : item
        )
      }
      const offset = current.length * 28
      return [
        ...current,
        {
          id: url,
          title: t(app.labelKey),
          url,
          icon: app.icon,
          x: 24 + offset,
          y: 24 + offset,
          width: Math.min(
            DEFAULT_WIDTH,
            Math.max(640, window.innerWidth - 160)
          ),
          height: Math.min(
            DEFAULT_HEIGHT,
            Math.max(420, window.innerHeight - 200)
          ),
          z: ++zRef.current,
          minimized: false,
          maximized: false,
        },
      ]
    })
  }

  function focusWindow(id: string) {
    setWindows((current) =>
      current.map((item) =>
        item.id === id ? { ...item, minimized: false, z: ++zRef.current } : item
      )
    )
  }

  function closeWindow(id: string) {
    setWindows((current) => current.filter((item) => item.id !== id))
  }

  function toggleMinimize(id: string) {
    setWindows((current) =>
      current.map((item) =>
        item.id === id ? { ...item, minimized: !item.minimized } : item
      )
    )
  }

  function toggleMaximize(id: string) {
    setWindows((current) =>
      current.map((item) =>
        item.id === id
          ? {
              ...item,
              maximized: !item.maximized,
              minimized: false,
              z: ++zRef.current,
            }
          : item
      )
    )
  }

  function startDrag(id: string, event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) {
      return
    }
    const target = windows.find((item) => item.id === id)
    if (!target || target.maximized) {
      return
    }
    event.preventDefault()
    focusWindow(id)
    const startX = event.clientX
    const startY = event.clientY
    const originX = target.x
    const originY = target.y
    const onMove = (moveEvent: PointerEvent) => {
      const nextX = Math.max(0, originX + moveEvent.clientX - startX)
      const nextY = Math.max(0, originY + moveEvent.clientY - startY)
      setWindows((current) =>
        current.map((item) =>
          item.id === id ? { ...item, x: nextX, y: nextY } : item
        )
      )
    }
    const onUp = () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
    }
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
  }

  return (
    <div className="relative flex min-h-svh flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(59,130,246,0.35),transparent_45%),radial-gradient(circle_at_80%_10%,rgba(168,85,247,0.28),transparent_40%),radial-gradient(circle_at_60%_85%,rgba(16,185,129,0.25),transparent_45%)]" />

      <header className="relative z-40 flex flex-wrap items-center gap-3 border-b border-white/10 bg-black/30 px-4 py-3 backdrop-blur">
        <Button
          variant="ghost"
          size="sm"
          className="text-zinc-200 hover:bg-white/10 hover:text-white"
          render={<Link to="/server/$uuid" params={{ uuid }} />}
        >
          <ChevronLeftIcon />
          {t("server.back")}
        </Button>
        <span className="font-heading text-sm font-semibold">{data.name}</span>
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-zinc-300">
          {data.status}
        </span>
        {address && (
          <span className="hidden font-mono text-xs text-zinc-400 sm:inline">
            {address}
          </span>
        )}
        <div className="ml-auto flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="text-zinc-200 hover:bg-white/10 hover:text-white"
            render={<Link to="/servers" />}
          >
            {t("desktop.exit")}
          </Button>
        </div>
      </header>

      <main className="relative z-10 flex min-h-0 flex-1">
        {!isWide ? (
          <div className="flex w-full flex-col gap-5 p-5">
            <div className="flex flex-col gap-1">
              <p className="text-xs tracking-wide text-zinc-400 uppercase">
                {t("desktop.title")}
              </p>
              <h1 className="font-heading text-2xl font-semibold">
                {data.name}
              </h1>
            </div>
            <div className="grid grid-cols-3 gap-4 sm:grid-cols-4">
              {APPS.map((app) => (
                <a
                  key={app.path || "overview"}
                  href={appUrl(app.path)}
                  className="group flex flex-col items-center gap-2 rounded-2xl border border-white/10 bg-white/5 p-4 text-center backdrop-blur transition-colors hover:bg-white/10"
                >
                  <div className="flex size-12 items-center justify-center rounded-xl bg-white/10">
                    <app.icon className="size-6" />
                  </div>
                  <span className="text-xs text-zinc-200">
                    {t(app.labelKey)}
                  </span>
                </a>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className="flex w-28 shrink-0 flex-col items-center gap-3 overflow-y-auto border-r border-white/10 bg-black/20 p-3 backdrop-blur">
              {APPS.map((app) => (
                <button
                  key={app.path || "overview"}
                  type="button"
                  className="group flex w-full flex-col items-center gap-1.5 rounded-xl p-2 text-center transition-colors hover:bg-white/10"
                  onClick={() => openApp(app)}
                >
                  <span className="flex size-11 items-center justify-center rounded-xl bg-white/10 transition-transform group-hover:scale-105">
                    <app.icon className="size-5" />
                  </span>
                  <span className="line-clamp-2 text-[11px] leading-tight text-zinc-200">
                    {t(app.labelKey)}
                  </span>
                </button>
              ))}
            </div>

            <div className="relative min-h-0 flex-1 overflow-hidden">
              {windows.map((item) => (
                <div
                  key={item.id}
                  className="absolute flex flex-col overflow-hidden rounded-xl border border-white/15 bg-zinc-950/95 shadow-2xl backdrop-blur"
                  style={
                    item.maximized
                      ? { inset: 0, zIndex: item.z }
                      : {
                          left: item.x,
                          top: item.y,
                          width: item.width,
                          height: item.height,
                          zIndex: item.z,
                          display: item.minimized ? "none" : undefined,
                        }
                  }
                  onPointerDown={() => focusWindow(item.id)}
                >
                  <div
                    className="flex h-10 shrink-0 cursor-move items-center gap-2 border-b border-white/10 bg-white/5 px-3"
                    onPointerDown={(event) => startDrag(item.id, event)}
                    onDoubleClick={() => toggleMaximize(item.id)}
                  >
                    <item.icon className="size-4 text-zinc-300" />
                    <span className="truncate text-xs font-medium text-zinc-200">
                      {item.title}
                    </span>
                    <div className="ml-auto flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-zinc-300 hover:bg-white/10 hover:text-white"
                        aria-label={t("desktop.windowMinimize")}
                        onClick={() => toggleMinimize(item.id)}
                      >
                        <Minimize2Icon />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-zinc-300 hover:bg-white/10 hover:text-white"
                        aria-label={
                          item.maximized
                            ? t("desktop.windowRestore")
                            : t("desktop.windowMaximize")
                        }
                        onClick={() => toggleMaximize(item.id)}
                      >
                        <Maximize2Icon />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-zinc-300 hover:bg-red-500/80 hover:text-white"
                        aria-label={t("desktop.windowClose")}
                        onClick={() => closeWindow(item.id)}
                      >
                        <XIcon />
                      </Button>
                    </div>
                  </div>
                  <iframe
                    key={item.url}
                    src={`${item.url}?embed=1`}
                    title={item.title}
                    className="h-full w-full flex-1 border-0 bg-background"
                  />
                </div>
              ))}

              {windows.length === 0 && (
                <div className="pointer-events-none flex h-full items-center justify-center">
                  <p className="text-sm text-zinc-400">
                    {t("desktop.emptyHint")}
                  </p>
                </div>
              )}
            </div>
          </>
        )}
      </main>

      <footer className="relative z-40 flex h-12 shrink-0 items-center gap-2 border-t border-white/10 bg-black/40 px-3 backdrop-blur">
        <span className="text-xs text-zinc-400">
          {t("desktop.openWindows")}
        </span>
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
          {windows.map((item) => (
            <button
              key={item.id}
              type="button"
              className={
                item.minimized
                  ? "flex max-w-44 items-center gap-1.5 rounded-md px-2 py-1 text-xs text-zinc-400 hover:bg-white/10"
                  : "flex max-w-44 items-center gap-1.5 rounded-md bg-white/10 px-2 py-1 text-xs text-zinc-100 hover:bg-white/15"
              }
              onClick={() =>
                item.minimized ? focusWindow(item.id) : toggleMinimize(item.id)
              }
            >
              <item.icon className="size-3.5 shrink-0" />
              <span className="truncate">{item.title}</span>
            </button>
          ))}
        </div>
        <span className="font-mono text-xs text-zinc-300">
          {clock.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </span>
      </footer>
    </div>
  )
}
