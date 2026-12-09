import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import {
  CopyIcon,
  DatabaseIcon,
  KeyRoundIcon,
  PlusIcon,
  RefreshCwIcon,
  TerminalIcon,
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
import {
  databasesApi,
  type DbQueryResult,
  type RemoteDatabase,
} from "@/lib/api/databases"

function resultColumns(result: DbQueryResult | null) {
  if (!result) {
    return [] as string[]
  }
  if (result.columns?.length) {
    return result.columns.map((column, index) =>
      typeof column === "string" ? column : column.name || `col_${index + 1}`
    )
  }
  const first = result.rows?.[0]
  if (first && !Array.isArray(first)) {
    return Object.keys(first)
  }
  return []
}

function cellValue(
  row: Record<string, unknown> | unknown[],
  column: string,
  index: number
) {
  if (Array.isArray(row)) {
    return String(row[index] ?? "")
  }
  const value = row[column]
  if (value === null || value === undefined) {
    return "—"
  }
  if (typeof value === "object") {
    return JSON.stringify(value)
  }
  return String(value)
}

export function ServerDatabasesPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const queryClient = useQueryClient()
  const [name, setName] = useState("")
  const [createOpen, setCreateOpen] = useState(false)
  const [removing, setRemoving] = useState<RemoteDatabase | null>(null)
  const [resetting, setResetting] = useState<RemoteDatabase | null>(null)
  const [sqlDb, setSqlDb] = useState<RemoteDatabase | null>(null)
  const [sqlText, setSqlText] = useState("")
  const [activeTable, setActiveTable] = useState("")
  const [tableResult, setTableResult] = useState<DbQueryResult | null>(null)
  const [queryResult, setQueryResult] = useState<DbQueryResult | null>(null)
  const [queryError, setQueryError] = useState("")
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

  const tables = useQuery({
    queryKey: ["server", uuid, "database", "tables", sqlDb?.name],
    queryFn: () => databasesApi.tables(uuid, sqlDb?.name ?? ""),
    enabled: Boolean(uuid && sqlDb),
  })

  const runQuery = useMutation({
    mutationFn: (sql: string) =>
      databasesApi.query(uuid, sqlDb?.name ?? "", sql),
    onSuccess: (result) => {
      setQueryError("")
      setQueryResult(result)
    },
    onError: (cause) => {
      setQueryError(cause instanceof Error ? cause.message : t("error.generic"))
      setQueryResult(null)
    },
  })

  async function openTable(table: string) {
    setActiveTable(table)
    setTableResult(null)
    setQueryError("")
    setQueryResult(null)
    setSqlText(`SELECT * FROM \`${table}\` LIMIT 100`)
    try {
      const [columns, rows] = await Promise.all([
        databasesApi.columns(uuid, sqlDb?.name ?? "", table),
        databasesApi.rows(uuid, sqlDb?.name ?? "", table, { limit: 100 }),
      ])
      setTableResult({
        ...rows,
        columns: rows.columns?.length ? rows.columns : columns,
      })
    } catch (cause) {
      setQueryError(cause instanceof Error ? cause.message : t("error.generic"))
    }
  }

  function openSql(database: RemoteDatabase) {
    setSqlDb(database)
    setActiveTable("")
    setSqlText("")
    setTableResult(null)
    setQueryResult(null)
    setQueryError("")
  }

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
          message={list.error instanceof Error ? list.error.message : undefined}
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
                        aria-label={t("server.databases.sqlConsole")}
                        onClick={() => openSql(database)}
                      >
                        <TerminalIcon />
                      </Button>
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

      <Dialog
        open={sqlDb !== null}
        onOpenChange={(open) => !open && setSqlDb(null)}
      >
        <DialogContent className="sm:max-w-5xl">
          <DialogHeader>
            <DialogTitle>
              {sqlDb?.name} · {t("server.databases.sqlConsole")}
            </DialogTitle>
            <DialogDescription>
              {t("server.databases.sqlHint")}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 md:grid-cols-[180px_minmax(0,1fr)]">
            <div className="flex max-h-80 flex-col gap-1 overflow-y-auto rounded-lg border p-2">
              <span className="px-1 pb-1 text-xs font-medium text-muted-foreground">
                {t("server.databases.tables")}
              </span>
              {tables.isLoading ? (
                <Spinner />
              ) : (tables.data ?? []).length === 0 ? (
                <span className="p-1 text-xs text-muted-foreground">
                  {t("server.databases.noTables")}
                </span>
              ) : (
                (tables.data ?? []).map((table) => (
                  <Button
                    key={table.name}
                    size="sm"
                    variant={activeTable === table.name ? "secondary" : "ghost"}
                    className="justify-start font-mono text-xs"
                    onClick={() => void openTable(table.name)}
                  >
                    {table.name}
                  </Button>
                ))
              )}
            </div>

            <div className="flex min-w-0 flex-col gap-2">
              <textarea
                value={sqlText}
                rows={4}
                placeholder={t("server.databases.sqlPlaceholder")}
                className="w-full resize-y rounded-lg border border-input bg-transparent px-2.5 py-2 font-mono text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
                onChange={(event) => setSqlText(event.target.value)}
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                  {queryResult
                    ? t("server.databases.rowsCount", {
                        count: queryResult.rows?.length ?? 0,
                      })
                    : tableResult
                      ? t("server.databases.rowsCount", {
                          count: tableResult.rows?.length ?? 0,
                        })
                      : ""}
                </span>
                <Button
                  size="sm"
                  disabled={!sqlText.trim() || runQuery.isPending}
                  onClick={() => runQuery.mutate(sqlText)}
                >
                  {runQuery.isPending && <Spinner />}
                  {t("server.databases.runQuery")}
                </Button>
              </div>
              {queryError && (
                <p className="text-xs text-destructive">{queryError}</p>
              )}
              <div className="max-h-72 overflow-auto rounded-lg border">
                <ResultTable
                  result={queryResult ?? tableResult}
                  emptyLabel={t("server.databases.queryEmpty")}
                />
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function ResultTable({
  result,
  emptyLabel,
}: {
  result: DbQueryResult | null
  emptyLabel: string
}) {
  const columns = resultColumns(result)
  const rows = result?.rows ?? []

  if (!result || columns.length === 0 || rows.length === 0) {
    return <p className="p-3 text-xs text-muted-foreground">{emptyLabel}</p>
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          {columns.map((column) => (
            <TableHead key={column} className="whitespace-nowrap">
              {column}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row, rowIndex) => (
          <TableRow key={rowIndex}>
            {columns.map((column, columnIndex) => (
              <TableCell
                key={`${rowIndex}-${column}`}
                className="max-w-64 truncate font-mono text-xs"
              >
                {cellValue(row, column, columnIndex)}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
