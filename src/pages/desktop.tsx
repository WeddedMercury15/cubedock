import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link, useNavigate } from "@tanstack/react-router"
import {
  ActivityIcon,
  ArchiveIcon,
  BotIcon,
  CalendarClockIcon,
  DatabaseIcon,
  FileIcon,
  HistoryIcon,
  LineChartIcon,
  LogOutIcon,
  NetworkIcon,
  PuzzleIcon,
  SettingsIcon,
  SlidersHorizontalIcon,
  TerminalIcon,
  UsersIcon,
} from "lucide-react"

import { LoadingState } from "@/components/page-state"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/i18n"
import { serversApi } from "@/lib/api/servers"

const APPS = [
  { to: "/server/$uuid/console", labelKey: "common.console", icon: TerminalIcon },
  { to: "/server/$uuid/ai", labelKey: "server.ai.title", icon: BotIcon },
  { to: "/server/$uuid/files", labelKey: "common.files", icon: FileIcon },
  { to: "/server/$uuid/backups", labelKey: "server.backups.title", icon: ArchiveIcon },
  { to: "/server/$uuid/snapshots", labelKey: "server.snapshots.title", icon: HistoryIcon },
  { to: "/server/$uuid/metrics", labelKey: "server.metrics.title", icon: LineChartIcon },
  { to: "/server/$uuid/plugins", labelKey: "server.plugins.title", icon: PuzzleIcon },
  { to: "/server/$uuid/databases", labelKey: "server.databases.title", icon: DatabaseIcon },
  { to: "/server/$uuid/players", labelKey: "server.players.title", icon: UsersIcon },
  { to: "/server/$uuid/schedules", labelKey: "server.schedules.title", icon: CalendarClockIcon },
  { to: "/server/$uuid/network", labelKey: "server.network.title", icon: NetworkIcon },
  { to: "/server/$uuid/startup", labelKey: "server.startup.title", icon: SlidersHorizontalIcon },
  { to: "/server/$uuid/subusers", labelKey: "server.subusers.title", icon: UsersIcon },
  { to: "/server/$uuid/activity", labelKey: "server.activity.title", icon: ActivityIcon },
  { to: "/server/$uuid/settings", labelKey: "server.settings.title", icon: SettingsIcon },
] as const

export function DesktopPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const [uuid, setUuid] = useState("")
  const servers = useQuery({
    queryKey: ["servers"],
    queryFn: () => serversApi.list(),
  })

  const rows = servers.data?.results ?? []

  useEffect(() => {
    if (!uuid && rows.length > 0) {
      setUuid(rows[0].uuid)
    }
  }, [rows, uuid])

  const server = rows.find((item) => item.uuid === uuid)

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(59,130,246,0.35),transparent_45%),radial-gradient(circle_at_80%_10%,rgba(168,85,247,0.28),transparent_40%),radial-gradient(circle_at_60%_85%,rgba(16,185,129,0.25),transparent_45%)]" />

      <header className="relative z-10 flex flex-wrap items-center gap-3 border-b border-white/10 bg-black/20 px-4 py-3 backdrop-blur">
        <span className="font-heading text-sm font-semibold">
          {t("desktop.title")}
        </span>
        {rows.length > 0 && (
          <select
            value={uuid}
            className="h-8 rounded-lg border border-white/15 bg-white/10 px-2 text-sm text-zinc-100 outline-none"
            onChange={(event) => setUuid(event.target.value)}
          >
            {rows.map((item) => (
              <option key={item.uuid} value={item.uuid} className="text-black">
                {item.name}
              </option>
            ))}
          </select>
        )}
        <div className="ml-auto flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="text-zinc-200 hover:bg-white/10 hover:text-white"
            onClick={() => void navigate({ to: "/servers" })}
          >
            <LogOutIcon />
            {t("desktop.exit")}
          </Button>
        </div>
      </header>

      <main className="relative z-10 flex flex-1 flex-col gap-6 p-6">
        {servers.isLoading ? (
          <LoadingState />
        ) : !server ? (
          <p className="text-sm text-zinc-300">{t("desktop.noServers")}</p>
        ) : (
          <>
            <div className="flex flex-col gap-1">
              <h1 className="font-heading text-2xl font-semibold">
                {server.name}
              </h1>
              <p className="text-sm text-zinc-300">
                {server.status} · {server.address ?? server.primaryAddress ?? "—"}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6">
              {APPS.map((app) => (
                <Link
                  key={app.to}
                  to={app.to}
                  params={{ uuid: server.uuid }}
                  className="group flex flex-col items-center gap-2 rounded-2xl border border-white/10 bg-white/5 p-4 text-center backdrop-blur transition-colors hover:bg-white/10"
                >
                  <div className="flex size-12 items-center justify-center rounded-xl bg-white/10 transition-transform group-hover:scale-105">
                    <app.icon className="size-6" />
                  </div>
                  <span className="text-xs text-zinc-200">
                    {t(app.labelKey)}
                  </span>
                </Link>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  )
}
