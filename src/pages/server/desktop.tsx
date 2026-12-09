import { Link, useParams } from "@tanstack/react-router"
import {
  ActivityIcon,
  ArchiveIcon,
  BotIcon,
  CalendarClockIcon,
  ChevronLeftIcon,
  DatabaseIcon,
  FileIcon,
  HistoryIcon,
  LayoutDashboardIcon,
  LineChartIcon,
  NetworkIcon,
  AppWindowIcon,
  PuzzleIcon,
  SettingsIcon,
  SlidersHorizontalIcon,
  TerminalIcon,
  UsersIcon,
} from "lucide-react"

import { ErrorState, LoadingState } from "@/components/page-state"
import { Button } from "@/components/ui/button"
import { useServer } from "@/hooks/use-server"
import { useI18n } from "@/i18n"

const APPS = [
  { to: "/server/$uuid/console", labelKey: "common.console", icon: TerminalIcon },
  { to: "/server/$uuid/ai", labelKey: "server.ai.title", icon: BotIcon },
  { to: "/server/$uuid/files", labelKey: "common.files", icon: FileIcon },
  { to: "/server/$uuid/plugins", labelKey: "server.plugins.title", icon: PuzzleIcon },
  { to: "/server/$uuid/mgmt-panels/{-$panelId}", labelKey: "server.mgmtPanels.title", icon: AppWindowIcon },
  { to: "/server/$uuid/backups", labelKey: "server.backups.title", icon: ArchiveIcon },
  { to: "/server/$uuid/snapshots", labelKey: "server.snapshots.title", icon: HistoryIcon },
  { to: "/server/$uuid/metrics", labelKey: "server.metrics.title", icon: LineChartIcon },
  { to: "/server/$uuid/databases", labelKey: "server.databases.title", icon: DatabaseIcon },
  { to: "/server/$uuid/schedules", labelKey: "server.schedules.title", icon: CalendarClockIcon },
  { to: "/server/$uuid/network", labelKey: "server.network.title", icon: NetworkIcon },
  { to: "/server/$uuid/startup", labelKey: "server.startup.title", icon: SlidersHorizontalIcon },
  { to: "/server/$uuid/subusers", labelKey: "server.subusers.title", icon: UsersIcon },
  { to: "/server/$uuid/activity", labelKey: "server.activity.title", icon: ActivityIcon },
  { to: "/server/$uuid/settings", labelKey: "server.settings.title", icon: SettingsIcon },
] as const

export function ServerDesktopPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const server = useServer(uuid)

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

  return (
    <div className="relative flex min-h-svh flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(59,130,246,0.35),transparent_45%),radial-gradient(circle_at_80%_10%,rgba(168,85,247,0.28),transparent_40%),radial-gradient(circle_at_60%_85%,rgba(16,185,129,0.25),transparent_45%)]" />

      <header className="relative z-10 flex flex-wrap items-center gap-3 border-b border-white/10 bg-black/20 px-4 py-3 backdrop-blur">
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

      <main className="relative z-10 flex flex-1 flex-col gap-6 p-6">
        <div className="flex flex-col gap-1">
          <p className="text-xs tracking-wide text-zinc-400 uppercase">
            {t("desktop.title")}
          </p>
          <h1 className="font-heading text-2xl font-semibold">{data.name}</h1>
          <p className="text-sm text-zinc-300">
            {data.game || data.templateName || "—"} ·{" "}
            {address ?? "—"}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6">
          {APPS.map((app) => (
            <Link
              key={app.to}
              to={app.to}
              params={{ uuid }}
              className="group flex flex-col items-center gap-2 rounded-2xl border border-white/10 bg-white/5 p-4 text-center backdrop-blur transition-colors hover:bg-white/10"
            >
              <div className="flex size-12 items-center justify-center rounded-xl bg-white/10 transition-transform group-hover:scale-105">
                <app.icon className="size-6" />
              </div>
              <span className="text-xs text-zinc-200">{t(app.labelKey)}</span>
            </Link>
          ))}
          <Link
            to="/server/$uuid"
            params={{ uuid }}
            className="group flex flex-col items-center gap-2 rounded-2xl border border-white/10 bg-white/5 p-4 text-center backdrop-blur transition-colors hover:bg-white/10"
          >
            <div className="flex size-12 items-center justify-center rounded-xl bg-white/10 transition-transform group-hover:scale-105">
              <LayoutDashboardIcon className="size-6" />
            </div>
            <span className="text-xs text-zinc-200">{t("common.overview")}</span>
          </Link>
        </div>
      </main>
    </div>
  )
}
