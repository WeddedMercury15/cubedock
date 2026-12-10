import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import {
  ArrowUpCircleIcon,
  CopyIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
  WifiIcon,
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Spinner } from "@/components/ui/spinner"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useI18n, type MessageKey } from "@/i18n"
import { serversApi } from "@/lib/api/servers"
import type { NetworkAllocation } from "@/lib/api/types"
import { formatDate } from "@/lib/format"

type PendingAction =
  | { kind: "release" | "promote"; allocation: NetworkAllocation }
  | { kind: "note"; allocation: NetworkAllocation }
  | null

function purposeKey(purpose?: string) {
  const known = ["game", "agent", "panel", "extra"]
  const key = known.includes(purpose ?? "") ? purpose : "extra"
  return `server.network.purpose.${key}` as MessageKey
}

export function ServerNetworkPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const queryClient = useQueryClient()
  const [pending, setPending] = useState<PendingAction>(null)
  const [error, setError] = useState<string | null>(null)
  const [noteValue, setNoteValue] = useState("")
  const [notice, setNotice] = useState("")

  const network = useQuery({
    queryKey: ["server", uuid, "network"],
    queryFn: () => serversApi.network(uuid),
    enabled: Boolean(uuid),
  })

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["server", uuid, "network"] })

  const onError = (cause: unknown) =>
    setError(cause instanceof Error ? cause.message : t("error.generic"))

  const add = useMutation({
    mutationFn: () => serversApi.addAllocation(uuid, {}),
    onSuccess: () => {
      setError(null)
      void invalidate()
    },
    onError,
  })

  const release = useMutation({
    mutationFn: (id: string) => serversApi.releaseAllocation(uuid, id),
    onSuccess: () => {
      setPending(null)
      setError(null)
      void invalidate()
    },
    onError,
  })

  const promote = useMutation({
    mutationFn: (id: string) => serversApi.promoteAllocation(uuid, id),
    onSuccess: () => {
      setPending(null)
      setError(null)
      void invalidate()
    },
    onError,
  })

  const saveNote = useMutation({
    mutationFn: () =>
      serversApi.updateAllocation(
        uuid,
        pending?.kind === "note" ? pending.allocation.id : "",
        { notes: noteValue.trim() }
      ),
    onSuccess: () => {
      setPending(null)
      setError(null)
      setNotice(t("server.network.noteSaved"))
      void invalidate()
    },
    onError,
  })

  const check = useMutation({
    mutationFn: () => serversApi.connectivityCheck(uuid),
    onSuccess: (data) => {
      const reachable =
        data.reachable === true ||
        data.ok === true ||
        data.status === "ok" ||
        data.status === "reachable"
      const latency =
        typeof data.latencyMs === "number"
          ? data.latencyMs
          : typeof data.latency === "number"
            ? data.latency
            : undefined
      setNotice(
        reachable
          ? t("server.network.reachable", {
              latency: latency ?? "—",
            })
          : t("server.network.unreachable")
      )
    },
    onError: (cause) =>
      setNotice(
        cause instanceof Error ? cause.message : t("server.network.unreachable")
      ),
  })

  async function copyAddress(allocation: NetworkAllocation) {
    const address = `${allocation.displayHost || allocation.ip}:${allocation.port}`
    try {
      await navigator.clipboard.writeText(address)
      setNotice(t("server.network.copied"))
    } catch {
      setNotice(t("server.network.copyFailed"))
    }
  }

  const rows = network.data?.results ?? []
  const primaryId = network.data?.pinned?.primary?.id

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold tracking-tight">
            {t("server.network.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("server.network.description")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={check.isPending}
            onClick={() => check.mutate()}
          >
            {check.isPending ? <Spinner /> : <WifiIcon />}
            {t("server.network.checkConnectivity")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={network.isFetching}
            onClick={() => void network.refetch()}
          >
            {network.isFetching ? <Spinner /> : <RefreshCwIcon />}
            {t("common.refresh")}
          </Button>
          <Button
            size="sm"
            disabled={add.isPending}
            onClick={() => add.mutate()}
          >
            {add.isPending ? <Spinner /> : <PlusIcon />}
            {t("server.network.add")}
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {notice && (
        <Alert>
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}

      {network.isLoading ? (
        <LoadingState />
      ) : network.isError ? (
        <ErrorState
          message={
            network.error instanceof Error ? network.error.message : undefined
          }
          onRetry={() => void network.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState title={t("server.network.empty")} />
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("server.network.address")}</TableHead>
                <TableHead className="w-28">
                  {t("server.network.purposeLabel")}
                </TableHead>
                <TableHead className="hidden w-40 sm:table-cell">
                  {t("server.network.assigned")}
                </TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((allocation) => {
                const isPrimary = allocation.id === primaryId
                return (
                  <TableRow key={allocation.id}>
                    <TableCell>
                      <div className="flex flex-col gap-0.5">
                        <span className="flex items-center gap-1 font-mono">
                          {allocation.displayHost || allocation.ip}:
                          {allocation.port}
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t("server.network.copy")}
                            onClick={() => void copyAddress(allocation)}
                          >
                            <CopyIcon />
                          </Button>
                        </span>
                        {allocation.notes && (
                          <span className="text-xs text-muted-foreground">
                            {allocation.notes}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={isPrimary ? "default" : "secondary"}>
                        {t(purposeKey(isPrimary ? "game" : allocation.purpose))}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground sm:table-cell">
                      {formatDate(allocation.createdAt)}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={<Button variant="ghost" size="icon-sm" />}
                        >
                          <MoreHorizontalIcon />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() => {
                              setNoteValue(allocation.notes ?? "")
                              setPending({ kind: "note", allocation })
                            }}
                          >
                            <PencilIcon />
                            {t("server.network.editNote")}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={isPrimary}
                            onClick={() =>
                              setPending({ kind: "promote", allocation })
                            }
                          >
                            <ArrowUpCircleIcon />
                            {t("server.network.promote")}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            variant="destructive"
                            disabled={isPrimary}
                            onClick={() =>
                              setPending({ kind: "release", allocation })
                            }
                          >
                            <Trash2Icon />
                            {t("server.network.release")}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {pending?.kind === "release"
                ? t("server.network.releaseTitle")
                : pending?.kind === "note"
                  ? t("server.network.noteTitle")
                  : t("server.network.promoteTitle")}
            </DialogTitle>
            <DialogDescription>
              {pending?.kind === "release"
                ? t("server.network.releaseDescription", {
                    address: pending
                      ? `${pending.allocation.displayHost || pending.allocation.ip}:${pending.allocation.port}`
                      : "",
                  })
                : pending?.kind === "note"
                  ? t("server.network.noteDescription")
                  : t("server.network.promoteDescription")}
            </DialogDescription>
          </DialogHeader>
          {pending?.kind === "note" && (
            <Input
              autoFocus
              value={noteValue}
              placeholder={t("server.network.notePlaceholder")}
              onChange={(event) => setNoteValue(event.target.value)}
            />
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPending(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant={pending?.kind === "release" ? "destructive" : "default"}
              disabled={
                release.isPending || promote.isPending || saveNote.isPending
              }
              onClick={() => {
                if (!pending) {
                  return
                }
                if (pending.kind === "release") {
                  release.mutate(pending.allocation.id)
                } else if (pending.kind === "promote") {
                  promote.mutate(pending.allocation.id)
                } else {
                  saveNote.mutate()
                }
              }}
            >
              {(release.isPending ||
                promote.isPending ||
                saveNote.isPending) && <Spinner />}
              {pending?.kind === "release"
                ? t("server.network.release")
                : pending?.kind === "note"
                  ? t("common.save")
                  : t("server.network.promote")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
