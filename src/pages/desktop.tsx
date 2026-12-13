import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link, useNavigate } from "@tanstack/react-router"
import { ChevronRightIcon, MonitorPlayIcon } from "lucide-react"
import { cn } from "cn"

import "@/components/desktop/desktop.css"
import {
  DESKTOP_SYSTEM_WALLPAPER_URLS,
  createDesktopWallpaperStyle,
  resolveDesktopSystemWallpaper,
} from "@/components/desktop/desktop-wallpapers"
import { useResolvedTheme } from "@/components/desktop/use-resolved-theme"
import { LoadingState } from "@/components/page-state"
import { serverStatusKey } from "@/components/status-badge"
import { useI18n, type MessageKey } from "@/i18n"
import { serversApi } from "@/lib/api/servers"

const STATUS_DOT: Record<string, string> = {
  running: "bg-emerald-400",
  starting: "bg-amber-300 animate-pulse",
  stopping: "bg-amber-300 animate-pulse",
  installing: "bg-sky-300 animate-pulse",
  suspended: "bg-rose-400",
  error: "bg-rose-400",
  stopped: "bg-zinc-300",
}

export function DesktopPage() {
  const { t, language } = useI18n()
  const navigate = useNavigate()
  const { isDark } = useResolvedTheme()
  const [now, setNow] = useState(() => new Date())
  const locale = language === "en-US" ? "en-US" : "zh-CN"

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const servers = useQuery({
    queryKey: ["servers"],
    queryFn: () => serversApi.list(),
  })

  const rows = servers.data?.results ?? []
  const wallpaper = resolveDesktopSystemWallpaper("system", isDark)
  const wallpaperStyle = createDesktopWallpaperStyle(
    DESKTOP_SYSTEM_WALLPAPER_URLS[wallpaper],
    "fill"
  )

  const time = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now)
  const date = new Intl.DateTimeFormat(locale, {
    month: "long",
    day: "numeric",
    weekday: "long",
  }).format(now)

  return (
    <div className="desktop-surface fixed inset-0 overflow-y-auto bg-black text-white">
      <div
        className="pointer-events-none absolute inset-0"
        style={wallpaperStyle}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-black/25 via-black/10 to-black/35"
        aria-hidden="true"
      />

      <div className="pointer-events-none absolute left-6 top-6 drop-shadow-[0_2px_12px_rgba(0,0,0,0.55)] sm:left-10 sm:top-9">
        <p className="text-4xl font-semibold leading-none tracking-tight sm:text-5xl">
          {time}
        </p>
        <p className="mt-2 text-xs text-white/85 sm:text-sm">{date}</p>
      </div>

      <div className="relative z-10 flex min-h-full flex-col items-center justify-center px-4 py-16">
        <div className="w-full max-w-xl">
          <div className="mb-4 flex items-center gap-2 text-white/85">
            <MonitorPlayIcon className="size-4" />
            <span className="text-xs">{t("desktop.title")}</span>
          </div>

          <div className="overflow-hidden rounded-lg border border-white/20 bg-[#202020]/72 shadow-[0_24px_80px_rgba(0,0,0,0.55)] backdrop-blur-2xl">
            <div className="border-b border-white/10 px-6 py-4">
              <h1 className="text-sm font-semibold">{t("desktop.pickServer")}</h1>
              <p className="mt-1 text-[11px] leading-5 text-white/60">
                {t("desktop.pickServerHint")}
              </p>
            </div>

            {servers.isLoading ? (
              <div className="px-6 py-8">
                <LoadingState />
              </div>
            ) : rows.length === 0 ? (
              <p className="px-6 py-8 text-xs text-white/60">
                {t("desktop.noServers")}
              </p>
            ) : (
              <ul className="max-h-[52vh] overflow-y-auto p-2 desktop-fluent-scrollbar">
                {rows.map((server) => {
                  const statusKey = serverStatusKey(server.status)
                  const address = server.address || server.primaryAddress
                  return (
                    <li key={server.uuid}>
                      <Link
                        to="/servers/$uuid/desktop"
                        params={{ uuid: server.uuid }}
                        className="group flex items-center gap-3 rounded px-3 py-2.5 transition-colors hover:bg-white/[0.09] active:bg-white/[0.13]"
                      >
                        <span className="relative flex size-9 shrink-0 items-center justify-center rounded-full bg-white/12 ring-1 ring-white/20">
                          <MonitorPlayIcon className="size-4 text-white/90" />
                          <span
                            className={cn(
                              "absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-[#202020]",
                              STATUS_DOT[statusKey] ?? "bg-zinc-300"
                            )}
                          />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-xs font-medium">
                            {server.name}
                          </span>
                          <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[10px] text-white/55">
                            <span className="truncate">
                              {t(`servers.status.${statusKey}` as MessageKey)}
                            </span>
                            {(server.game || server.templateName) && (
                              <>
                                <span>·</span>
                                <span className="truncate">
                                  {server.game || server.templateName}
                                </span>
                              </>
                            )}
                            {address && (
                              <>
                                <span>·</span>
                                <span className="truncate font-mono">
                                  {address}
                                </span>
                              </>
                            )}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1 text-[11px] text-white/55 transition-colors group-hover:text-white">
                          {t("desktop.enter")}
                          <ChevronRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}

            <div className="flex items-center justify-between border-t border-white/10 px-4 py-2.5">
              <button
                type="button"
                className="rounded px-2 py-1 text-[11px] text-white/70 transition-colors hover:bg-white/[0.08] hover:text-white"
                onClick={() => void navigate({ to: "/servers" })}
              >
                {t("desktop.backToServers")}
              </button>
              <span className="desktop-segoe-icon text-[12px] leading-none text-white/40">
                {"\uE7E8"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
