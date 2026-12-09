import { useQuery } from "@tanstack/react-query"
import { Link, useNavigate } from "@tanstack/react-router"
import { ChevronRightIcon, LogOutIcon, MonitorPlayIcon } from "lucide-react"

import { LoadingState } from "@/components/page-state"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/i18n"
import { serversApi } from "@/lib/api/servers"

export function DesktopPage() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const servers = useQuery({
    queryKey: ["servers"],
    queryFn: () => serversApi.list(),
  })

  const rows = servers.data?.results ?? []

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-zinc-950 text-zinc-100">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(59,130,246,0.35),transparent_45%),radial-gradient(circle_at_80%_10%,rgba(168,85,247,0.28),transparent_40%),radial-gradient(circle_at_60%_85%,rgba(16,185,129,0.25),transparent_45%)]" />

      <header className="relative z-10 flex items-center gap-3 border-b border-white/10 bg-black/20 px-4 py-3 backdrop-blur">
        <span className="font-heading text-sm font-semibold">
          {t("desktop.title")}
        </span>
        <div className="ml-auto">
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

      <main className="relative z-10 flex w-full max-w-3xl flex-col gap-4 p-6">
        {servers.isLoading ? (
          <LoadingState />
        ) : rows.length === 0 ? (
          <p className="text-sm text-zinc-300">{t("desktop.noServers")}</p>
        ) : (
          rows.map((server) => (
            <Link
              key={server.uuid}
              to="/server/$uuid/desktop"
              params={{ uuid: server.uuid }}
              className="group flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur transition-colors hover:bg-white/10"
            >
              <span className="flex size-11 items-center justify-center rounded-xl bg-white/10">
                <MonitorPlayIcon className="size-5" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">{server.name}</span>
                <span className="text-xs text-zinc-400">
                  {server.status} ·{" "}
                  {server.address ?? server.primaryAddress ?? "—"}
                </span>
              </span>
              <ChevronRightIcon className="size-4 text-zinc-400 transition-transform group-hover:translate-x-0.5" />
            </Link>
          ))
        )}
      </main>
    </div>
  )
}
