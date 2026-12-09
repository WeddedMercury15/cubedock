import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import { RefreshCwIcon, SearchIcon, UserIcon } from "lucide-react"

import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { useI18n } from "@/i18n"
import { playersApi, type PlayerInfo } from "@/lib/api/players"
import { formatDateTime } from "@/lib/format"

export function ServerPlayersPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const [world, setWorld] = useState("")
  const [query, setQuery] = useState("")
  const [selected, setSelected] = useState<PlayerInfo | null>(null)

  const players = useQuery({
    queryKey: ["server", uuid, "players", world],
    queryFn: () => playersApi.list(uuid, world || undefined),
    enabled: Boolean(uuid),
  })

  const worlds = players.data?.worlds ?? []
  const rows = (players.data?.players ?? []).filter((player) => {
    const name = player.name ?? player.username ?? ""
    return name.toLowerCase().includes(query.trim().toLowerCase())
  })

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold tracking-tight">
            {t("server.players.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("server.players.description")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {worlds.length > 1 && (
            <select
              value={world || players.data?.world || ""}
              className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm"
              onChange={(event) => setWorld(event.target.value)}
            >
              {worlds.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          )}
          <Button
            variant="outline"
            size="sm"
            disabled={players.isFetching}
            onClick={() => void players.refetch()}
          >
            {players.isFetching ? <Spinner /> : <RefreshCwIcon />}
            {t("common.refresh")}
          </Button>
        </div>
      </div>

      <div className="relative max-w-sm">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          className="pl-8"
          placeholder={t("server.players.searchPlaceholder")}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      {players.isLoading ? (
        <LoadingState />
      ) : players.isError ? (
        <ErrorState
          message={
            players.error instanceof Error ? players.error.message : undefined
          }
          onRetry={() => void players.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState title={t("server.players.empty")} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((player) => {
            const name = player.name ?? player.username ?? player.uuid
            return (
              <button
                key={player.uuid}
                type="button"
                className="flex items-center gap-3 rounded-lg border p-3 text-left transition-colors hover:bg-muted/50"
                onClick={() => setSelected(player)}
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                  <UserIcon className="size-5" />
                </div>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">{name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {player.lastSeen || player.lastPlayed
                      ? formatDateTime(player.lastSeen ?? player.lastPlayed)
                      : player.uuid}
                  </span>
                </div>
                {player.online && (
                  <Badge className="border-transparent bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    {t("server.players.online")}
                  </Badge>
                )}
              </button>
            )
          })}
        </div>
      )}

      <Dialog
        open={selected !== null}
        onOpenChange={(open) => !open && setSelected(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selected?.name ?? selected?.username ?? selected?.uuid}
            </DialogTitle>
            <DialogDescription>{t("server.players.detailHint")}</DialogDescription>
          </DialogHeader>
          {selected && (
            <dl className="flex flex-col gap-2 text-sm">
              <Row label="UUID" value={selected.uuid} />
              <Row
                label={t("server.players.world")}
                value={selected.world}
              />
              <Row
                label={t("server.players.gamemode")}
                value={selected.gamemode}
              />
              <Row
                label={t("server.players.level")}
                value={
                  selected.level !== undefined ? String(selected.level) : undefined
                }
              />
              <Row
                label={t("server.players.lastSeen")}
                value={formatDateTime(selected.lastSeen ?? selected.lastPlayed)}
              />
            </dl>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Row({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="truncate font-mono text-xs">{value || "—"}</dd>
    </div>
  )
}
