import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import { HistoryIcon, RefreshCwIcon, RotateCcwIcon } from "lucide-react"

import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
import { Alert, AlertDescription } from "@/components/ui/alert"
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useI18n } from "@/i18n"
import { serversApi } from "@/lib/api/servers"
import type { Snapshot } from "@/lib/api/types"
import { formatDateTime } from "@/lib/format"

export function ServerSnapshotsPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState<Snapshot | null>(null)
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
      setSelected(null)
      setError(null)
      void queryClient.invalidateQueries({
        queryKey: ["server", uuid, "snapshots"],
      })
    },
    onError: (cause) =>
      setError(cause instanceof Error ? cause.message : t("error.generic")),
  })

  const rows = [...(snapshots.data?.results ?? [])].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )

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
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("server.snapshots.created")}</TableHead>
                <TableHead className="w-40" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((snapshot) => (
                <TableRow key={snapshot.id}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <HistoryIcon className="size-4 text-muted-foreground" />
                      {formatDateTime(snapshot.createdAt)}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelected(snapshot)}
                    >
                      <RotateCcwIcon />
                      {t("server.snapshots.rollback")}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog
        open={selected !== null}
        onOpenChange={(open) => !open && setSelected(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.snapshots.rollbackTitle")}</DialogTitle>
            <DialogDescription>
              {t("server.snapshots.rollbackDescription", {
                time: selected ? formatDateTime(selected.createdAt) : "",
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelected(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={rollback.isPending}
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
