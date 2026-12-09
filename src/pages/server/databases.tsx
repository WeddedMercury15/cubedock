import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import {
  CopyIcon,
  DatabaseIcon,
  KeyRoundIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
} from "lucide-react"

import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
import { databasesApi, type RemoteDatabase } from "@/lib/api/databases"

export function ServerDatabasesPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const queryClient = useQueryClient()
  const [name, setName] = useState("")
  const [createOpen, setCreateOpen] = useState(false)
  const [removing, setRemoving] = useState<RemoteDatabase | null>(null)
  const [resetting, setResetting] = useState<RemoteDatabase | null>(null)
  const [error, setError] = useState<string | null>(null)

  const status = useQuery({
    queryKey: ["server", uuid, "database", "status"],
    queryFn: () => databasesApi.status(uuid),
    enabled: Boolean(uuid),
  })

  const enabled = status.data?.enabled !== false

  const list = useQuery({
    queryKey: ["server", uuid, "database", "list"],
    queryFn: () => databasesApi.list(uuid),
    enabled: Boolean(uuid) && enabled,
  })

  const invalidate = () =>
    queryClient.invalidateQueries({
      queryKey: ["server", uuid, "database"],
    })

  const onError = (cause: unknown) =>
    setError(cause instanceof Error ? cause.message : t("error.generic"))

  const toggle = useMutation({
    mutationFn: (next: boolean) =>
      next ? databasesApi.enable(uuid) : databasesApi.disable(uuid),
    onSuccess: () => {
      setError(null)
      void invalidate()
    },
    onError,
  })

  const create = useMutation({
    mutationFn: () => databasesApi.create(uuid, name.trim()),
    onSuccess: () => {
      setCreateOpen(false)
      setName("")
      setError(null)
      void invalidate()
    },
    onError,
  })

  const remove = useMutation({
    mutationFn: (target: string) => databasesApi.remove(uuid, target),
    onSuccess: () => {
      setRemoving(null)
      setError(null)
      void invalidate()
    },
    onError,
  })

  const reset = useMutation({
    mutationFn: (target: string) => databasesApi.resetPassword(uuid, target),
    onSuccess: () => {
      setResetting(null)
      setError(null)
      void invalidate()
    },
    onError,
  })

  const databases = list.data?.databases ?? []
  const [host, port] = (list.data?.address ?? status.data?.address ?? "").split(
    ":"
  )

  if (status.isLoading) {
    return <LoadingState />
  }

  if (status.isError) {
    return (
      <ErrorState
        message={
          status.error instanceof Error ? status.error.message : undefined
        }
        onRetry={() => void status.refetch()}
      />
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-xl font-semibold tracking-tight">
            {t("server.databases.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("server.databases.description")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={list.isFetching || !enabled}
            onClick={() => void list.refetch()}
          >
            {list.isFetching ? <Spinner /> : <RefreshCwIcon />}
            {t("common.refresh")}
          </Button>
          <Button
            size="sm"
            disabled={!enabled || create.isPending}
            onClick={() => setCreateOpen(true)}
          >
            <PlusIcon />
            {t("server.databases.create")}
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {!enabled ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DatabaseIcon className="size-4" />
              {t("server.databases.disabledTitle")}
            </CardTitle>
            <CardDescription>
              {t("server.databases.disabledHint")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              size="sm"
              disabled={toggle.isPending}
              onClick={() => toggle.mutate(true)}
            >
              {toggle.isPending && <Spinner />}
              {t("server.databases.enable")}
            </Button>
          </CardContent>
        </Card>
      ) : list.isLoading ? (
        <LoadingState />
      ) : list.isError ? (
        <ErrorState
          message={
            list.error instanceof Error ? list.error.message : undefined
          }
          onRetry={() => void list.refetch()}
        />
      ) : databases.length === 0 ? (
        <EmptyState title={t("server.databases.empty")} />
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("server.databases.name")}</TableHead>
                <TableHead>{t("server.databases.username")}</TableHead>
                <TableHead className="hidden md:table-cell">
                  {t("server.databases.host")}
                </TableHead>
                <TableHead className="w-24" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {databases.map((database) => (
                <TableRow key={database.name}>
                  <TableCell className="font-mono">{database.name}</TableCell>
                  <TableCell className="font-mono">
                    {database.username}
                  </TableCell>
                  <TableCell className="hidden font-mono text-xs text-muted-foreground md:table-cell">
                    {host || "127.0.0.1"}
                    {port ? `:${port}` : ""}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("server.databases.copy")}
                        onClick={() =>
                          void navigator.clipboard.writeText(
                            [
                              `host: ${host || "127.0.0.1"}`,
                              `port: ${port || "3306"}`,
                              `database: ${database.name}`,
                              `username: ${database.username}`,
                              database.password
                                ? `password: ${database.password}`
                                : "",
                            ]
                              .filter(Boolean)
                              .join("\n")
                          )
                        }
                      >
                        <CopyIcon />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("server.databases.resetPassword")}
                        onClick={() => setResetting(database)}
                      >
                        <KeyRoundIcon />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t("server.databases.delete")}
                        onClick={() => setRemoving(database)}
                      >
                        <Trash2Icon />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span>
          {t("server.databases.address")}:{" "}
          <span className="font-mono">
            {host || "127.0.0.1"}
            {port ? `:${port}` : ":3306"}
          </span>
        </span>
        {typeof list.data?.limit === "number" && (
          <span>
            {t("server.databases.limit", {
              count: databases.length,
              max: list.data.limit,
            })}
          </span>
        )}
        <Button
          variant="ghost"
          size="sm"
          disabled={toggle.isPending}
          onClick={() => toggle.mutate(false)}
        >
          {t("server.databases.disable")}
        </Button>
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.databases.createTitle")}</DialogTitle>
            <DialogDescription>
              {t("server.databases.createDescription")}
            </DialogDescription>
          </DialogHeader>
          <Input
            autoFocus
            value={name}
            placeholder={t("server.databases.namePlaceholder")}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && name.trim()) {
                create.mutate()
              }
            }}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={!name.trim() || create.isPending}
              onClick={() => create.mutate()}
            >
              {create.isPending && <Spinner />}
              {t("common.confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.databases.deleteTitle")}</DialogTitle>
            <DialogDescription>
              {t("server.databases.deleteDescription", {
                name: removing?.name ?? "",
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemoving(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={remove.isPending}
              onClick={() => removing && remove.mutate(removing.name)}
            >
              {remove.isPending && <Spinner />}
              {t("server.databases.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={resetting !== null}
        onOpenChange={(open) => !open && setResetting(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.databases.resetTitle")}</DialogTitle>
            <DialogDescription>
              {t("server.databases.resetDescription", {
                name: resetting?.name ?? "",
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetting(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={reset.isPending}
              onClick={() => resetting && reset.mutate(resetting.name)}
            >
              {reset.isPending && <Spinner />}
              {t("server.databases.resetPassword")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
