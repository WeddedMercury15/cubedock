import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import {
  ArchiveIcon,
  LockIcon,
  LockOpenIcon,
  MoreHorizontalIcon,
  RotateCcwIcon,
  Trash2Icon,
  PencilIcon,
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
import { Input } from "@/components/ui/input"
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
import type { MessageKey } from "@/i18n/messages"
import { serversApi } from "@/lib/api/servers"
import type { Backup } from "@/lib/api/types"
import { formatBytes, formatDateTime } from "@/lib/format"

type ActionState =
  | { kind: "create" }
  | { kind: "rename"; backup: Backup }
  | { kind: "restore"; backup: Backup }
  | { kind: "delete"; backup: Backup }
  | null

function statusKey(status: string) {
  const known = ["pending", "running", "completed", "failed"]
  const key = known.includes(status) ? status : "pending"
  return `server.backups.status.${key}` as MessageKey
}

function statusClass(status: string) {
  if (status === "completed") {
    return "border-transparent bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
  }
  if (status === "failed") {
    return "border-transparent bg-destructive/15 text-destructive"
  }
  return "border-transparent bg-muted text-muted-foreground"
}

export function ServerBackupsPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const queryClient = useQueryClient()
  const [action, setAction] = useState<ActionState>(null)
  const [name, setName] = useState("")
  const [actionError, setActionError] = useState<string | null>(null)

  const backups = useQuery({
    queryKey: ["server", uuid, "backups"],
    queryFn: () => serversApi.backups(uuid, { limit: 100 }),
    enabled: Boolean(uuid),
  })

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["server", uuid, "backups"] })

  const onError = (cause: unknown) =>
    setActionError(cause instanceof Error ? cause.message : t("error.generic"))

  const create = useMutation({
    mutationFn: (value: string) => serversApi.createBackup(uuid, value),
    onSuccess: () => {
      setAction(null)
      setActionError(null)
      void invalidate()
    },
    onError,
  })

  const rename = useMutation({
    mutationFn: ({ id, value }: { id: string; value: string }) =>
      serversApi.updateBackup(uuid, id, { name: value }),
    onSuccess: () => {
      setAction(null)
      setActionError(null)
      void invalidate()
    },
    onError,
  })

  const restore = useMutation({
    mutationFn: (id: string) => serversApi.restoreBackup(uuid, id),
    onSuccess: () => {
      setAction(null)
      setActionError(null)
      void invalidate()
    },
    onError,
  })

  const remove = useMutation({
    mutationFn: (id: string) => serversApi.deleteBackup(uuid, id),
    onSuccess: () => {
      setAction(null)
      setActionError(null)
      void invalidate()
    },
    onError,
  })

  const lock = useMutation({
    mutationFn: ({ id, locked }: { id: string; locked: boolean }) =>
      serversApi.updateBackup(uuid, id, { locked }),
    onSuccess: () => {
      setActionError(null)
      void invalidate()
    },
    onError,
  })

  const pending =
    create.isPending || rename.isPending || restore.isPending || remove.isPending

  function openAction(next: ActionState) {
    setAction(next)
    setActionError(null)
    setName(next?.kind === "rename" ? next.backup.name : "")
  }

  function submit() {
    if (!action) {
      return
    }

    if (action.kind === "create") {
      create.mutate(name.trim() || t("server.backups.defaultName"))
    } else if (action.kind === "rename") {
      if (!name.trim()) {
        return
      }
      rename.mutate({ id: action.backup.id, value: name.trim() })
    } else if (action.kind === "restore") {
      restore.mutate(action.backup.id)
    } else {
      remove.mutate(action.backup.id)
    }
  }

  const rows = backups.data?.results ?? []

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold tracking-tight">
            {t("server.backups.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("server.backups.description")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={backups.isFetching}
            onClick={() => void backups.refetch()}
          >
            {backups.isFetching ? <Spinner /> : <RotateCcwIcon />}
            {t("server.backups.refresh")}
          </Button>
          <Button size="sm" onClick={() => openAction({ kind: "create" })}>
            <ArchiveIcon />
            {t("server.backups.create")}
          </Button>
        </div>
      </div>

      {actionError && (
        <Alert variant="destructive">
          <AlertDescription>{actionError}</AlertDescription>
        </Alert>
      )}

      {backups.isLoading ? (
        <LoadingState />
      ) : backups.isError ? (
        <ErrorState
          message={
            backups.error instanceof Error ? backups.error.message : undefined
          }
          onRetry={() => void backups.refetch()}
        />
      ) : rows.length === 0 ? (
        <EmptyState title={t("server.backups.empty")} />
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("server.backups.name")}</TableHead>
                <TableHead className="w-28">{t("server.backups.statusLabel")}</TableHead>
                <TableHead className="hidden w-24 sm:table-cell">
                  {t("server.backups.size")}
                </TableHead>
                <TableHead className="hidden w-44 md:table-cell">
                  {t("server.backups.created")}
                </TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((backup) => (
                <TableRow key={backup.id}>
                  <TableCell className="max-w-0">
                    <div className="flex items-center gap-2">
                      <ArchiveIcon className="size-4 shrink-0 text-muted-foreground" />
                      <span className="truncate">{backup.name}</span>
                      {backup.isLocked && (
                        <LockIcon className="size-3.5 shrink-0 text-muted-foreground" />
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge className={statusClass(backup.status)}>
                      {t(statusKey(backup.status))}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatBytes(backup.sizeBytes)}
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">
                    {formatDateTime(backup.createdAt)}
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
                          onClick={() => openAction({ kind: "restore", backup })}
                        >
                          <RotateCcwIcon />
                          {t("server.backups.restore")}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() =>
                            lock.mutate({
                              id: backup.id,
                              locked: !backup.isLocked,
                            })
                          }
                        >
                          {backup.isLocked ? <LockOpenIcon /> : <LockIcon />}
                          {backup.isLocked
                            ? t("server.backups.unlock")
                            : t("server.backups.lock")}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => openAction({ kind: "rename", backup })}
                        >
                          <PencilIcon />
                          {t("server.backups.rename")}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onClick={() => openAction({ kind: "delete", backup })}
                        >
                          <Trash2Icon />
                          {t("server.backups.delete")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog
        open={action !== null}
        onOpenChange={(open) => !open && setAction(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {action?.kind === "create"
                ? t("server.backups.createTitle")
                : action?.kind === "rename"
                  ? t("server.backups.renameTitle")
                  : action?.kind === "restore"
                    ? t("server.backups.restoreTitle")
                    : t("server.backups.deleteTitle")}
            </DialogTitle>
            <DialogDescription>
              {action?.kind === "create"
                ? t("server.backups.createDescription")
                : action?.kind === "rename"
                  ? t("server.backups.renameDescription")
                  : action?.kind === "restore"
                    ? t("server.backups.restoreDescription", {
                        name: action.backup.name,
                      })
                    : t("server.backups.deleteDescription", {
                        name: action?.kind === "delete" ? action.backup.name : "",
                      })}
            </DialogDescription>
          </DialogHeader>

          {(action?.kind === "create" || action?.kind === "rename") && (
            <Input
              autoFocus
              value={name}
              placeholder={t("server.backups.namePlaceholder")}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  submit()
                }
              }}
            />
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setAction(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant={action?.kind === "delete" ? "destructive" : "default"}
              disabled={pending || (action?.kind === "rename" && !name.trim())}
              onClick={submit}
            >
              {pending && <Spinner />}
              {action?.kind === "delete"
                ? t("server.backups.delete")
                : action?.kind === "restore"
                  ? t("server.backups.restore")
                  : t("common.confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
