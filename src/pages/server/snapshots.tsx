import { useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import {
  AlertTriangleIcon,
  HistoryIcon,
  RefreshCwIcon,
  RotateCcwIcon,
} from "lucide-react"

import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"
import { useServer } from "@/hooks/use-server"
import { useI18n } from "@/i18n"
import type { MessageKey } from "@/i18n"
import { serversApi } from "@/lib/api/servers"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"

type GroupKey = "recent" | "today" | "older"

const GROUPS: GroupKey[] = ["recent", "today", "older"]

function groupOf(createdAt: string): GroupKey {
  const date = new Date(createdAt)
  if (!Number.isFinite(date.getTime())) {
    return "older"
  }
  const now = new Date()
  if (now.getTime() - date.getTime() < 6 * 3_600_000) {
    return "recent"
  }
  return date.toDateString() === now.toDateString() ? "today" : "older"
}

function relativeTime(
  t: (key: MessageKey, options?: { n: number }) => string,
  createdAt: string
) {
  const minutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(createdAt).getTime()) / 60_000)
  )
  if (minutes < 1) {
    return t("server.snapshots.ageJustNow")
  }
  if (minutes < 60) {
    return t("server.snapshots.ageMinutes", { n: minutes })
  }
  if (minutes < 2880) {
    return t("server.snapshots.ageHours", { n: Math.floor(minutes / 60) })
  }
  return t("server.snapshots.ageDays", { n: Math.floor(minutes / 1440) })
}

function reasonLabel(t: (key: MessageKey) => string, reason?: string) {
  const map: Record<string, MessageKey> = {
    scheduled: "server.snapshots.reasonScheduled",
    manual: "server.snapshots.reasonManual",
    pre_ai: "server.snapshots.reasonPreAi",
    pre_update: "server.snapshots.reasonPreUpdate",
    backup: "server.snapshots.reasonBackup",
  }
  return reason && map[reason] ? t(map[reason]) : ""
}

function statusKey(status: string) {
  const known = ["pending", "running", "completed", "failed"]
  const key = known.includes(status) ? status : "pending"
  return `server.backups.status.${key}` as MessageKey
}

export function ServerSnapshotsPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const queryClient = useQueryClient()
  const server = useServer(uuid)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const snapshots = useQuery({
    queryKey: ["server", uuid, "snapshots"],
    queryFn: () => serversApi.snapshots(uuid),
    enabled: Boolean(uuid),
  })

  const rollback = useMutation({
    mutationFn: (id: string) =>
      serversApi.rollbackSnapshot(uuid, id, t("server.snapshots.reason")),
    onSuccess: () => {
      setConfirmOpen(false)
      setError(null)
      void queryClient.invalidateQueries({
        queryKey: ["server", uuid, "snapshots"],
      })
    },
    onError: (cause) =>
      setError(
        cause instanceof Error
          ? cause.message
          : t("server.snapshots.rollbackFailed")
      ),
  })

  const rows = useMemo(
    () =>
      [...(snapshots.data?.results ?? [])].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
    [snapshots.data]
  )
  const rollbackable = rows.filter((item) => item.status === "completed")
  const selected = rows.find((item) => item.id === selectedId) ?? null
  const translate = t as unknown as (
    key: MessageKey,
    options?: { n: number }
  ) => string
  const grouped = GROUPS.map((group) => ({
    key: group,
    rows: rows.filter((item) => groupOf(item.createdAt) === group),
  })).filter((group) => group.rows.length > 0)

  const serverStatus = String(server.data?.status ?? "")
  const runtimeActive =
    serverStatus === "running" || serverStatus === "starting"

  const chips: Array<{ key: string; minutes: number | null }> = [
    { key: "15m", minutes: 15 },
    { key: "1h", minutes: 60 },
    { key: "6h", minutes: 360 },
    { key: "yesterday", minutes: null },
  ]

  function pickNearest(minutes: number | null) {
    let target = Date.now()
    if (minutes === null) {
      const yesterday = new Date()
      yesterday.setHours(0, 0, 0, 0)
      yesterday.setDate(yesterday.getDate() - 1)
      target = yesterday.getTime() + 86_400_000 - 1
    } else {
      target -= minutes * 60_000
    }
    const match = rollbackable.find(
      (item) => new Date(item.createdAt).getTime() <= target
    )
    if (match) {
      setSelectedId(match.id)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold tracking-tight">
            {t("server.snapshots.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("server.snapshots.description")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">
            {t("server.snapshots.healthCount", { n: rollbackable.length })}
          </Badge>
          <Button
            variant="outline"
            size="sm"
            disabled={snapshots.isFetching}
            onClick={() => void snapshots.refetch()}
          >
            {snapshots.isFetching ? <Spinner /> : <RefreshCwIcon />}
            {t("common.refresh")}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>{t("server.snapshots.policyHint")}</span>
        <span>·</span>
        <span>{t("server.snapshots.compareHint")}</span>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {snapshots.isLoading ? (
        <LoadingState />
      ) : snapshots.isError ? (
        <ErrorState
          message={
            snapshots.error instanceof Error
              ? snapshots.error.message
              : undefined
          }
          onRetry={() => void snapshots.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState title={t("server.snapshots.empty")} />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {chips.map((chip) => (
              <Button
                key={chip.key}
                size="sm"
                variant="outline"
                onClick={() => pickNearest(chip.minutes)}
              >
                {t(`server.snapshots.chip${chip.key}` as MessageKey)}
              </Button>
            ))}
            {rollbackable.length > 0 && (
              <Button size="sm" onClick={() => pickNearest(15)}>
                {t("server.snapshots.selectedPick")}
              </Button>
            )}
          </div>

          {grouped.map((group) => (
            <div key={group.key} className="flex flex-col gap-2">
              <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                {t(
                  `server.snapshots.group${group.key[0].toUpperCase()}${group.key.slice(1)}` as MessageKey
                )}
              </span>
              <div className="divide-y rounded-lg border">
                {group.rows.map((snapshot) => {
                  const selectable = snapshot.status === "completed"
                  return (
                    <button
                      key={snapshot.id}
                      type="button"
                      disabled={!selectable}
                      className={cn(
                        "flex w-full flex-wrap items-center justify-between gap-2 p-3 text-left text-sm transition-colors",
                        selectedId === snapshot.id && "bg-primary/5",
                        selectable ? "hover:bg-muted/60" : "opacity-60"
                      )}
                      onClick={() => setSelectedId(snapshot.id)}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <HistoryIcon className="size-4 shrink-0 text-muted-foreground" />
                        <span className="flex flex-col">
                          <span className="font-medium">
                            {formatDateTime(snapshot.createdAt)}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {relativeTime(translate, snapshot.createdAt)}
                            {reasonLabel(t, snapshot.reason)
                              ? ` · ${reasonLabel(t, snapshot.reason)}`
                              : ""}
                          </span>
                        </span>
                      </span>
                      <span className="flex items-center gap-2">
                        <Badge
                          variant={
                            snapshot.status === "completed"
                              ? "secondary"
                              : "outline"
                          }
                        >
                          {t(statusKey(snapshot.status))}
                        </Badge>
                        {snapshot.status === "completed" &&
                          selectedId === snapshot.id && (
                            <Badge>{t("server.snapshots.recommended")}</Badge>
                          )}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}

          <div className="sticky bottom-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background/95 p-3 shadow-sm backdrop-blur">
            <div className="flex min-w-0 flex-col text-sm">
              <span className="text-xs text-muted-foreground">
                {t("server.snapshots.selectedPick")}
              </span>
              <span className="truncate">
                {selected
                  ? `${formatDateTime(selected.createdAt)} · ${relativeTime(
                      translate,
                      selected.createdAt
                    )}`
                  : t("server.snapshots.ctaDisabled")}
              </span>
            </div>
            <Button
              disabled={!selected || rollback.isPending}
              onClick={() => setConfirmOpen(true)}
            >
              <RotateCcwIcon />
              {selected
                ? t("server.snapshots.ctaTo", {
                    time: new Date(selected.createdAt).toLocaleTimeString(),
                  })
                : t("server.snapshots.ctaDisabled")}
            </Button>
          </div>
        </div>
      )}

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.snapshots.rollbackTitle")}</DialogTitle>
            <DialogDescription>
              {t("server.snapshots.rollbackConfirmTo", {
                time: selected ? formatDateTime(selected.createdAt) : "",
              })}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2 rounded-lg border p-3 text-xs">
            <span className="flex items-center gap-1.5 font-medium">
              <AlertTriangleIcon className="size-3.5 text-amber-500" />
              {runtimeActive
                ? t("server.snapshots.runtimeStopRestart")
                : t("server.snapshots.runtimeStopOnly")}
            </span>
            <span className="text-muted-foreground">
              {t("server.snapshots.detailCreated")}:{" "}
              {selected ? formatDateTime(selected.createdAt) : "-"}
            </span>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={rollback.isPending || !selected}
              onClick={() => selected && rollback.mutate(selected.id)}
            >
              {rollback.isPending && <Spinner />}
              {t("server.snapshots.rollback")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
