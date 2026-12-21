import { useEffect, useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CircleHelpIcon,
  CopyIcon,
  DatabaseIcon,
  DownloadIcon,
  FileCode2Icon,
  KeyRoundIcon,
  LayoutListIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  PowerIcon,
  RefreshCwIcon,
  SaveIcon,
  SearchIcon,
  ServerIcon,
  SparklesIcon,
  Table2Icon,
  Trash2Icon,
  TriangleAlertIcon,
  XIcon,
} from "lucide-react"

import { CodeEditor } from "@/components/code-editor"
import { ErrorState, LoadingState } from "@/components/page-state"
import { useTheme } from "@/components/theme-provider"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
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
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Spinner } from "@/components/ui/spinner"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toast } from "@/components/ui/toast"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useI18n, type MessageKey } from "@/i18n"
import { aiApi } from "@/lib/api/ai"
import {
  databasesApi,
  type DbColumn,
  type DbQueryResult,
  type DbTable,
  type RemoteDatabase,
  type RowFilter,
  type SavedQuery,
} from "@/lib/api/databases"

const SQL_HISTORY_KEY = (uuid: string, db: string) =>
  `np:db-sql-history:${uuid}:${db}`

type TableTab = "overview" | "data" | "structure" | "sql"
type WorkbenchTab = "tables" | "connection" | "sql"
type NewColumn = {
  name: string
  type: string
  length: string
  decimals: string
  nullable: boolean
  primaryKey: boolean
  autoIncrement: boolean
  unique: boolean
  defaultValue: string
}

const defaultColumn = (): NewColumn => ({
  name: "",
  type: "VARCHAR",
  length: "255",
  decimals: "2",
  nullable: true,
  primaryKey: false,
  autoIncrement: false,
  unique: false,
  defaultValue: "",
})

function resultColumns(result: DbQueryResult | null): string[] {
  if (!result) return []
  if (result.columns?.length) {
    return result.columns.map((column, index) =>
      typeof column === "string" ? column : column.name || `col_${index + 1}`
    )
  }
  const first = result.rows?.[0]
  if (first && !Array.isArray(first)) return Object.keys(first)
  return []
}

function cellValue(
  row: Record<string, unknown> | unknown[],
  column: string,
  index: number
): string {
  if (Array.isArray(row)) {
    const v = row[index]
    return v === null || v === undefined ? "—" : String(v)
  }
  const v = row[column]
  if (v === null || v === undefined) return "—"
  if (typeof v === "object") return JSON.stringify(v)
  return String(v)
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return "0 B"
  const units = ["B", "KB", "MB", "GB"]
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}

function ResultTable({
  result,
  emptyLabel,
  compact,
  onEdit,
  onDelete,
  pkColumns,
}: {
  result: DbQueryResult | null
  emptyLabel: string
  compact?: boolean
  onEdit?: (row: Record<string, unknown>, index: number) => void
  onDelete?: (row: Record<string, unknown>, index: number) => void
  pkColumns?: string[]
}) {
  const columns = resultColumns(result)
  const rows = result?.rows ?? []
  if (!result || columns.length === 0 || rows.length === 0) {
    return (
      <div className="flex min-h-24 items-center justify-center p-4 text-sm text-muted-foreground">
        {emptyLabel}
      </div>
    )
  }
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            {(onEdit || onDelete) && <TableHead className="w-16" />}
            {columns.map((column) => (
              <TableHead key={column} className="whitespace-nowrap">
                {column}
                {pkColumns?.includes(column) && (
                  <KeyRoundIcon className="ml-1 inline size-3 text-primary" />
                )}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, index) => {
            const objectRow = !Array.isArray(row) ? (row as Record<string, unknown>) : null
            return (
              <TableRow key={index}>
                {(onEdit || onDelete) && (
                  <TableCell>
                    <div className="flex items-center gap-1">
                      {onEdit && objectRow && (
                        <Tooltip>
                          <TooltipTrigger render={
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              aria-label="edit"
                              onClick={() => onEdit(objectRow, index)}
                            >
                              <PencilIcon />
                            </Button>
                          } />
                          <TooltipContent>Edit</TooltipContent>
                        </Tooltip>
                      )}
                      {onDelete && objectRow && (
                        <Tooltip>
                          <TooltipTrigger render={
                            <Button
                              variant="ghost"
                              size="icon-xs"
                              aria-label="delete"
                              onClick={() => onDelete(objectRow, index)}
                            >
                              <Trash2Icon />
                            </Button>
                          } />
                          <TooltipContent>Delete</TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                  </TableCell>
                )}
                {columns.map((column, columnIndex) => (
                  <TableCell
                    key={`${index}-${column}`}
                    className={`max-w-72 truncate font-mono ${compact ? "text-xs" : "text-sm"}`}
                    title={cellValue(row, column, columnIndex)}
                  >
                    {cellValue(row, column, columnIndex)}
                  </TableCell>
                ))}
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}

export function ServerDatabasesPage() {
  const { t } = useI18n()
  const { theme } = useTheme()
  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches)
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const queryClient = useQueryClient()

  const [name, setName] = useState("")
  const [createOpen, setCreateOpen] = useState(false)
  const [removing, setRemoving] = useState<RemoteDatabase | null>(null)
  const [resetting, setResetting] = useState<RemoteDatabase | null>(null)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [explorerSearch, setExplorerSearch] = useState("")
  const [activeDb, setActiveDb] = useState<RemoteDatabase | null>(null)
  const [workbenchTab, setWorkbenchTab] = useState<WorkbenchTab>("tables")
  const [tableTab, setTableTab] = useState<TableTab>("data")
  const [activeTable, setActiveTable] = useState<DbTable | null>(null)
  const [tableResult, setTableResult] = useState<DbQueryResult | null>(null)
  const [tableColumns, setTableColumns] = useState<DbColumn[]>([])
  const [tableDdl, setTableDdl] = useState("")
  const [tableLoading, setTableLoading] = useState(false)
  const [sqlText, setSqlText] = useState("")
  const [sqlResult, setSqlResult] = useState<DbQueryResult | null>(null)
  const [sqlError, setSqlError] = useState("")
  const [sqlHistory, setSqlHistory] = useState<string[]>([])
  const [savedQueries, setSavedQueries] = useState<SavedQuery[]>([])
  const [saveQueryOpen, setSaveQueryOpen] = useState(false)
  const [saveQueryName, setSaveQueryName] = useState("")
  const [aiPrompt, setAiPrompt] = useState("")
  const [aiOpen, setAiOpen] = useState(false)
  const [aiLoading, setAiLoading] = useState(false)
  const [aiSuggestion, setAiSuggestion] = useState("")
  const [filterColumn, setFilterColumn] = useState("")
  const [filterValue, setFilterValue] = useState("")
  const [appliedFilters, setAppliedFilters] = useState<RowFilter[]>([])
  const rowLimit = 100
  const [createTableOpen, setCreateTableOpen] = useState(false)
  const [newTableName, setNewTableName] = useState("")
  const [newColumns, setNewColumns] = useState<NewColumn[]>([defaultColumn()])
  const [columnDialog, setColumnDialog] = useState<{ edit?: DbColumn } | null>(null)
  const [columnName, setColumnName] = useState("")
  const [columnType, setColumnType] = useState("VARCHAR")
  const [columnLength, setColumnLength] = useState("255")
  const [columnDefault, setColumnDefault] = useState("")
  const [columnNullable, setColumnNullable] = useState(true)
  const [droppingColumn, setDroppingColumn] = useState<DbColumn | null>(null)
  const [editingRow, setEditingRow] = useState<Record<string, unknown> | null>(null)
  const [editingRowIsNew, setEditingRowIsNew] = useState(false)
  const [deletingRow, setDeletingRow] = useState<Record<string, unknown> | null>(null)
  const [pendingDangerSql, setPendingDangerSql] = useState<string | null>(null)
  const [disableOpen, setDisableOpen] = useState(false)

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
  const tables = useQuery({
    queryKey: ["server", uuid, "database", "tables", activeDb?.name],
    queryFn: () => databasesApi.tables(uuid, activeDb?.name ?? ""),
    enabled: Boolean(uuid && activeDb),
  })

  const databases = list.data?.databases ?? []
  // Old frontend derives the address from the status object (`status.host`/`status.port`),
  // not from the databases list response.
  const host = status.data?.host
  const port = status.data?.port
  const addressText = `${host || "127.0.0.1"}:${port || "3306"}`
  const maxDatabases = status.data?.maxDatabases ?? 0

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["server", uuid, "database"] })

  const errorMessage = (cause: unknown, fallback: MessageKey) =>
    cause instanceof Error && cause.message ? cause.message : t(fallback)

  const toggle = useMutation({
    mutationFn: (next: boolean) =>
      next ? databasesApi.enable(uuid) : databasesApi.disable(uuid),
    onSuccess: (_data, next) => {
      toast.add({
        title: t(nextSuccessKey(next)),
        type: "success",
      })
      void invalidate()
    },
    onError: (cause, next) =>
      toast.add({
        title: errorMessage(cause, next ? "server.databases.errors.enableFailed" : "server.databases.errors.disableFailed"),
        type: "error",
      }),
  })
  function nextSuccessKey(next: boolean): MessageKey {
    return next ? "server.databases.status.running" : "server.databases.status.stopped"
  }

  const create = useMutation({
    mutationFn: () => databasesApi.create(uuid, name.trim()),
    onSuccess: () => {
      setCreateOpen(false)
      setName("")
      toast.add({ title: t("server.databases.list.create"), type: "success" })
      void invalidate()
    },
    onError: (cause) =>
      toast.add({ title: errorMessage(cause, "server.databases.errors.createFailed"), type: "error" }),
  })
  const remove = useMutation({
    mutationFn: (target: string) => databasesApi.remove(uuid, target),
    onSuccess: () => {
      setRemoving(null)
      if (activeDb?.name === removing?.name) setActiveDb(null)
      toast.add({ title: t("server.databases.list.delete"), type: "success" })
      void invalidate()
    },
    onError: (cause) =>
      toast.add({ title: errorMessage(cause, "server.databases.errors.deleteFailed"), type: "error" }),
  })
  const reset = useMutation({
    mutationFn: (target: string) => databasesApi.resetPassword(uuid, target),
    onSuccess: () => {
      setResetting(null)
      toast.add({ title: t("server.databases.list.passwordReset"), type: "success" })
      void invalidate()
    },
    onError: (cause) =>
      toast.add({ title: errorMessage(cause, "server.databases.errors.resetFailed"), type: "error" }),
  })

  const runQuery = useMutation({
    mutationFn: (sql: string) => databasesApi.query(uuid, activeDb?.name ?? "", sql),
    onSuccess: (result) => {
      setSqlError("")
      setSqlResult(result)
      const key = SQL_HISTORY_KEY(uuid, activeDb?.name ?? "")
      const next = [sqlText.trim(), ...sqlHistory.filter((s) => s !== sqlText.trim())].slice(0, 30)
      window.localStorage.setItem(key, JSON.stringify(next))
      setSqlHistory(next)
    },
    onError: (cause) => {
      setSqlError(errorMessage(cause, "server.databases.errors.queryFailed"))
      setSqlResult(null)
    },
  })

  const saveQueryMutation = useMutation({
    mutationFn: () => databasesApi.saveQuery(uuid, activeDb?.name ?? "", saveQueryName.trim(), sqlText),
    onSuccess: () => {
      setSaveQueryOpen(false)
      setSaveQueryName("")
      toast.add({ title: t("server.databases.workbench.save"), type: "success" })
      void loadSavedQueries()
    },
    onError: (cause) =>
      toast.add({ title: errorMessage(cause, "server.databases.errors.saveQueryFailed"), type: "error" }),
  })

  const createTableMutation = useMutation({
    mutationFn: () => databasesApi.query(
      uuid,
      activeDb?.name ?? "",
      buildCreateTableSql(newTableName, newColumns)
    ),
    onSuccess: () => {
      setCreateTableOpen(false)
      setNewTableName("")
      setNewColumns([defaultColumn()])
      toast.add({
        title: t("server.databases.createTable.success", { name: newTableName }),
        type: "success",
      })
      void tables.refetch()
    },
    onError: (cause) =>
      toast.add({ title: errorMessage(cause, "server.databases.errors.createTableFailed"), type: "error" }),
  })

  const columnMutation = useMutation({
    mutationFn: ({ ddl }: { mode: "add" | "edit" | "drop"; ddl: string }) =>
      databasesApi.query(uuid, activeDb?.name ?? "", ddl),
    onSuccess: (_result, variables) => {
      setColumnDialog(null)
      setDroppingColumn(null)
      toast.add({
        title: t(
          variables.mode === "add"
            ? "server.databases.structure.columnAdded"
            : variables.mode === "edit"
              ? "server.databases.structure.columnUpdated"
              : "server.databases.structure.columnDropped"
        ),
        type: "success",
      })
      if (activeTable) void openTable(activeTable, tableTab)
    },
    onError: (cause) =>
      toast.add({ title: errorMessage(cause, "server.databases.errors.alterFailed"), type: "error" }),
  })

  const rowMutation = useMutation({
    mutationFn: ({ body }: { mode: "insert" | "update" | "delete"; body: () => Promise<unknown> }) => body(),
    onSuccess: (_r, variables) => {
      setEditingRow(null)
      setDeletingRow(null)
      toast.add({
        title: t(
          variables.mode === "delete"
            ? "server.databases.workbench.deleteRow"
            : "server.databases.workbench.saveRow"
        ),
        type: "success",
      })
      if (activeTable) void openTable(activeTable, tableTab)
    },
    onError: (cause, variables) =>
      toast.add({
        title: errorMessage(cause, variablesErrorKey(variables.mode)),
        type: "error",
      }),
  })
  function variablesErrorKey(mode?: string): MessageKey {
    return mode === "delete"
      ? "server.databases.errors.rowDeleteFailed"
      : "server.databases.errors.rowSaveFailed"
  }

  async function loadSavedQueries() {
    if (!activeDb) return
    try {
      setSavedQueries(await databasesApi.savedQueries(uuid, activeDb.name))
    } catch {
      setSavedQueries([])
    }
  }

  useEffect(() => {
    if (activeDb) {
      const key = SQL_HISTORY_KEY(uuid, activeDb.name)
      try {
        setSqlHistory(JSON.parse(window.localStorage.getItem(key) || "[]") as string[])
      } catch {
        setSqlHistory([])
      }
      void loadSavedQueries()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uuid, activeDb?.name])

  async function openTable(table: DbTable, tab: TableTab = "data") {
    if (!activeDb) return
    setActiveTable(table)
    setTableTab(tab)
    setTableLoading(true)
    setSqlError("")
    try {
      if (tab === "data") {
        const result = await databasesApi.rows(uuid, activeDb.name, table.name, {
          limit: rowLimit,
          filters: appliedFilters.length ? appliedFilters : undefined,
        })
        const columns = await databasesApi.columns(uuid, activeDb.name, table.name)
        setTableColumns(columns)
        setTableResult({
          ...result,
          columns: result.columns?.length ? result.columns : columns.map((c) => c.name ?? ""),
        })
      } else if (tab === "structure") {
        setTableColumns(await databasesApi.columns(uuid, activeDb.name, table.name))
      } else if (tab === "sql") {
        setTableDdl(await databasesApi.ddl(uuid, activeDb.name, table.name))
      } else {
        const [columns, result] = await Promise.all([
          databasesApi.columns(uuid, activeDb.name, table.name),
          databasesApi.rows(uuid, activeDb.name, table.name, { limit: 1 }),
        ])
        setTableColumns(columns)
        setTableResult(result)
      }
    } catch (cause) {
      setSqlError(errorMessage(cause, "server.databases.errors.loadFailed"))
    } finally {
      setTableLoading(false)
    }
  }

  function openDatabase(db: RemoteDatabase) {
    setActiveDb(db)
    setWorkbenchTab("tables")
    setActiveTable(null)
    setTableResult(null)
    setSqlText("")
    setSqlResult(null)
    setSqlError("")
    setExpanded((prev) => ({ ...prev, [db.name]: true }))
  }

  function setWorkbench(tab: WorkbenchTab) {
    setWorkbenchTab(tab)
    if (tab === "sql" && !sqlText && activeTable) {
      setSqlText(`SELECT * FROM \`${activeTable.name}\` LIMIT 100`)
    }
  }

  function doRunQuery(sql = sqlText) {
    if (!sql.trim()) return
    const dangerous = /^\s*(update|delete)\b/i.test(sql) && !/\bwhere\b/i.test(sql)
    if (dangerous) {
      setPendingDangerSql(sql)
      return
    }
    void runQuery.mutate(sql)
    setSqlText(sql)
  }

  async function generateSql(fix = false) {
    if (!aiPrompt.trim() || aiLoading) return
    setAiLoading(true)
    try {
      const result = await aiApi.sqlAssist(uuid, {
        prompt: aiPrompt.trim(),
        schema: activeDb ? `database: ${activeDb.name}` : undefined,
        locale: "zh",
        failedSql: fix ? sqlText : undefined,
        errorMessage: fix ? sqlError : undefined,
      })
      if (result.sql) {
        setSqlText(result.sql)
        setAiSuggestion(result.sql)
        setAiOpen(false)
        toast.add({ title: t("server.databases.ai.generate"), type: "success" })
      } else {
        toast.add({ title: result.explanation || t("server.databases.ai.noSql"), type: "info" })
      }
    } catch (cause) {
      toast.add({ title: errorMessage(cause, "server.databases.ai.failed"), type: "error" })
    } finally {
      setAiLoading(false)
    }
  }

  function copyConnection(db: RemoteDatabase) {
    void navigator.clipboard.writeText(
      [
        `host: ${host || "127.0.0.1"}`,
        `port: ${port || "3306"}`,
        `database: ${db.name}`,
        `username: ${db.username}`,
        db.password ? `password: ${db.password}` : "",
      ].filter(Boolean).join("\n")
    )
    toast.add({ title: t("server.databases.list.copied"), type: "success" })
  }

  function copyAddress() {
    void navigator.clipboard.writeText(addressText)
    toast.add({ title: t("server.databases.list.copied"), type: "success" })
  }

  async function exportCsv(table: DbTable) {
    if (!activeDb) return
    try {
      const blob = await databasesApi.exportCsv(uuid, activeDb.name, table.name)
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `${table.name}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } catch (cause) {
      toast.add({ title: errorMessage(cause, "server.databases.errors.exportFailed"), type: "error" })
    }
  }

  const filteredDatabases = useMemo(() => {
    const q = explorerSearch.trim().toLowerCase()
    return databases.filter((db) => !q || db.name.toLowerCase().includes(q))
  }, [databases, explorerSearch])

  const pkColumns = useMemo(
    () => tableColumns.filter((c) => c.key === "PRI" || c.key === "pri").map((c) => c.name ?? ""),
    [tableColumns]
  )

  if (status.isLoading) return <LoadingState />
  if (status.isError) {
    return (
      <ErrorState
        message={status.error instanceof Error ? status.error.message : undefined}
        onRetry={() => void status.refetch()}
      />
    )
  }

  const needsRebuild = Boolean((status.data as { needsRebuild?: boolean } | undefined)?.needsRebuild)

  return (
    <div className="flex min-h-0 flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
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
            {t("server.databases.status.refresh")}
          </Button>
          {enabled && !activeDb && (
            <Button size="sm" disabled={create.isPending} onClick={() => setCreateOpen(true)}>
              <PlusIcon />
              {t("server.databases.list.create")}
            </Button>
          )}
        </div>
      </div>

      {needsRebuild ? (
        <Alert variant="destructive">
          <TriangleAlertIcon />
          <AlertTitle>{t("server.databases.needsRebuild.title")}</AlertTitle>
          <AlertDescription>{t("server.databases.needsRebuild.description")}</AlertDescription>
        </Alert>
      ) : !enabled ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DatabaseIcon />
              {t("server.databases.intro.title")}
            </CardTitle>
            <CardDescription>{t("server.databases.intro.description")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Alert>
              <CircleHelpIcon />
              <AlertDescription>{t("server.databases.intro.memoryNote")}</AlertDescription>
            </Alert>
            <div>
              <Button
                size="sm"
                disabled={toggle.isPending}
                onClick={() => toggle.mutate(true)}
              >
                {toggle.isPending ? <Spinner /> : <PlayIcon />}
                {t("server.databases.intro.enable")}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : list.isLoading ? (
        <LoadingState />
      ) : list.isError ? (
        <ErrorState
          message={list.error instanceof Error ? list.error.message : undefined}
          onRetry={() => void list.refetch()}
        />
      ) : (
        <div className="flex min-h-[560px] flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <Badge variant="outline" className={status.data?.running ? "text-primary" : undefined}>
              <span className={`size-1.5 rounded-full ${status.data?.running ? "bg-primary" : "bg-muted-foreground"}`} />
              {t(status.data?.running ? "server.databases.status.running" : "server.databases.status.stopped")}
            </Badge>
            {status.data?.version && (
              <span>{t("server.databases.status.version")}: {status.data.version}</span>
            )}
            {maxDatabases > 0 && (
              <span>
                {t("server.databases.statusBar.databases", { count: databases.length, max: maxDatabases })}
              </span>
            )}
            <Tooltip>
              <TooltipTrigger render={
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 gap-1.5 font-normal"
                  onClick={copyAddress}
                  aria-label={t("server.databases.status.address")}
                >
                  <code className="font-mono text-xs">{addressText}</code>
                  <CopyIcon className="size-3" />
                </Button>
              } />
              <TooltipContent>{t("server.databases.status.addressHint")}</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="ml-auto text-destructive hover:text-destructive"
                  aria-label={t("server.databases.status.disable")}
                  disabled={toggle.isPending}
                  onClick={() => setDisableOpen(true)}
                >
                  <PowerIcon />
                </Button>
              } />
              <TooltipContent>{t("server.databases.status.disable")}</TooltipContent>
            </Tooltip>
          </div>

          <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[260px_minmax(0,1fr)]">
            <Card className="flex min-h-[420px] flex-col gap-0 py-0">
              <CardHeader className="gap-2 border-b py-3">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-sm">{t("server.databases.explorer.title")}</CardTitle>
                  {activeDb && (
                    <Tooltip>
                      <TooltipTrigger render={
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          aria-label={t("server.databases.workbench.back")}
                          onClick={() => setActiveDb(null)}
                        >
                          <ArrowLeftIcon />
                        </Button>
                      } />
                      <TooltipContent>{t("server.databases.workbench.back")}</TooltipContent>
                    </Tooltip>
                  )}
                </div>
                <div className="relative">
                  <SearchIcon className="absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={explorerSearch}
                    onChange={(e) => setExplorerSearch(e.target.value)}
                    placeholder={t("server.databases.explorer.search")}
                    className="h-7 pl-7 text-xs"
                  />
                </div>
              </CardHeader>
              <CardContent className="min-h-0 flex-1 overflow-y-auto p-2">
                {filteredDatabases.length === 0 ? (
                  <p className="p-2 text-xs text-muted-foreground">
                    {databases.length === 0
                      ? t("server.databases.list.empty")
                      : t("server.databases.explorer.noMatch")}
                  </p>
                ) : (
                  <nav className="flex flex-col gap-0.5" aria-label="database explorer">
                    {filteredDatabases.map((db) => {
                      const isOpen = expanded[db.name] ?? activeDb?.name === db.name
                      return (
                        <div key={db.name}>
                          <Button
                            variant={activeDb?.name === db.name ? "secondary" : "ghost"}
                            size="sm"
                            className="w-full justify-start gap-1.5 font-mono text-xs"
                            onClick={() => {
                              setExpanded((prev) => ({ ...prev, [db.name]: !isOpen }))
                              openDatabase(db)
                            }}
                          >
                            {isOpen ? <ChevronDownIcon /> : <ChevronRightIcon />}
                            <DatabaseIcon />
                            <span className="truncate">{db.name}</span>
                          </Button>
                          {isOpen && (
                            <div className="ml-5 flex flex-col gap-0.5 border-l pl-2">
                              {(tables.data ?? []).map((table) => (
                                <Button
                                  key={table.name}
                                  variant={activeTable?.name === table.name ? "secondary" : "ghost"}
                                  size="sm"
                                  className="h-6 w-full justify-start gap-1 font-mono text-[0.7rem]"
                                  onClick={() => void openTable(table)}
                                >
                                  <Table2Icon />
                                  <span className="truncate">{table.name}</span>
                                </Button>
                              ))}
                              {(tables.data ?? []).length === 0 && (
                                <span className="p-1 text-xs text-muted-foreground">
                                  {t("server.databases.explorer.noTables")}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </nav>
                )}
              </CardContent>
            </Card>

            {activeDb ? (
              <Card className="flex min-h-[420px] flex-col gap-0 py-0">
                <Tabs
                  value={workbenchTab}
                  onValueChange={(v) => setWorkbench(v as WorkbenchTab)}
                  className="flex min-h-0 flex-1 gap-0"
                >
                  <CardHeader className="gap-2 border-b py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <DatabaseIcon className="size-4 text-primary" />
                        <span className="font-mono font-semibold">{activeDb.name}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Tooltip>
                          <TooltipTrigger render={
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={t("server.databases.workbench.refresh")}
                              onClick={() => {
                                if (activeTable) void openTable(activeTable, tableTab)
                                void tables.refetch()
                              }}
                            >
                              <RefreshCwIcon />
                            </Button>
                          } />
                          <TooltipContent>{t("server.databases.workbench.refresh")}</TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger render={
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={t("server.databases.workbench.copyAll")}
                              onClick={() => copyConnection(activeDb)}
                            >
                              <CopyIcon />
                            </Button>
                          } />
                          <TooltipContent>{t("server.databases.workbench.copyAll")}</TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger render={
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={t("server.databases.list.resetPassword")}
                              onClick={() => setResetting(activeDb)}
                            >
                              <KeyRoundIcon />
                            </Button>
                          } />
                          <TooltipContent>{t("server.databases.list.resetPassword")}</TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger render={
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={t("server.databases.list.delete")}
                              onClick={() => setRemoving(activeDb)}
                            >
                              <Trash2Icon />
                            </Button>
                          } />
                          <TooltipContent>{t("server.databases.list.delete")}</TooltipContent>
                        </Tooltip>
                      </div>
                    </div>
                    <TabsList className="w-full justify-start">
                      <TabsTrigger value="tables">
                        <LayoutListIcon />
                        {t("server.databases.workbench.tables")}
                      </TabsTrigger>
                      <TabsTrigger value="connection">
                        <ServerIcon />
                        {t("server.databases.workbench.connection")}
                      </TabsTrigger>
                      <TabsTrigger value="sql">
                        <FileCode2Icon />
                        {t("server.databases.workbench.sql")}
                      </TabsTrigger>
                    </TabsList>
                  </CardHeader>
                  <CardContent className="min-h-0 flex-1 p-3">
                    <TabsContent value="tables" className="flex min-h-0 flex-col gap-3">
                      {!activeTable ? (
                        <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-center">
                          <Table2Icon className="size-8 text-muted-foreground/50" />
                          <p className="text-sm text-muted-foreground">
                            {t("server.databases.workbench.selectTable")}
                          </p>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCreateTableOpen(true)}
                          >
                            <PlusIcon />
                            {t("server.databases.createTable.cta")}
                          </Button>
                        </div>
                      ) : (
                        <div className="flex min-h-0 flex-1 flex-col gap-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Table2Icon className="size-4 text-primary" />
                              <span className="font-mono font-semibold">{activeTable.name}</span>
                              <Badge variant="outline">
                                {t("server.databases.explorer.tableCount", { count: activeTable.rows ?? 0 })}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={t("server.databases.workbench.export")}
                                onClick={() => void exportCsv(activeTable)}
                              >
                                <DownloadIcon />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setCreateTableOpen(true)}
                              >
                                <PlusIcon />
                                {t("server.databases.createTable.cta")}
                              </Button>
                            </div>
                          </div>
                          <Tabs
                            value={tableTab}
                            onValueChange={(v) => void openTable(activeTable, v as TableTab)}
                          >
                            <TabsList variant="line">
                              <TabsTrigger value="overview">{t("server.databases.workbench.overview")}</TabsTrigger>
                              <TabsTrigger value="data">{t("server.databases.workbench.data")}</TabsTrigger>
                              <TabsTrigger value="structure">{t("server.databases.workbench.structure")}</TabsTrigger>
                              <TabsTrigger value="sql">{t("server.databases.workbench.sql")}</TabsTrigger>
                            </TabsList>
                            <TabsContent value="data">
                              <div className="flex flex-col gap-3">
                              <div className="flex flex-wrap items-center gap-2">
                                <Select value={filterColumn} onValueChange={(v) => setFilterColumn(v ?? "")}>
                                  <SelectTrigger className="h-7 w-40 text-xs">
                                    <SelectValue placeholder={t("server.databases.workbench.column")} />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {tableColumns.map((c) => (
                                      <SelectItem key={c.name} value={c.name ?? ""}>
                                        {c.name}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <Input
                                  value={filterValue}
                                  onChange={(e) => setFilterValue(e.target.value)}
                                  placeholder={t("server.databases.workbench.filterValue")}
                                  className="h-7 w-40 text-xs"
                                />
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={!filterColumn || !filterValue}
                                  onClick={() => {
                                    setAppliedFilters([{ column: filterColumn, value: filterValue }])
                                    void openTable(activeTable, "data")
                                  }}
                                >
                                  <SearchIcon />
                                  {t("server.databases.workbench.applyFilter")}
                                </Button>
                                {appliedFilters.length > 0 && (
                                  <Button
                                    variant="ghost"
                                    size="xs"
                                    onClick={() => {
                                      setAppliedFilters([])
                                      setFilterValue("")
                                      void openTable(activeTable, "data")
                                    }}
                                  >
                                    <XIcon />
                                    {t("server.databases.workbench.close")}
                                  </Button>
                                )}
                                <div className="ml-auto flex items-center gap-1">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                      setEditingRowIsNew(true)
                                      setEditingRow({})
                                    }}
                                  >
                                    <PlusIcon />
                                    {t("server.databases.workbench.addRow")}
                                  </Button>
                                </div>
                              </div>
                              {tableLoading ? (
                                <div className="flex min-h-32 items-center justify-center">
                                  <Spinner />
                                </div>
                              ) : (
                                <div className="max-h-[50vh] overflow-auto rounded-lg border">
                                  <ResultTable
                                    result={tableResult}
                                    emptyLabel={t("server.databases.workbench.noRows")}
                                    compact
                                    pkColumns={pkColumns}
                                    onEdit={(row) => {
                                      setEditingRowIsNew(false)
                                      setEditingRow({ ...row })
                                    }}
                                    onDelete={(row) => setDeletingRow(row)}
                                  />
                                </div>
                              )}
                              <p className="text-xs text-muted-foreground">
                                {t("server.databases.workbench.total", {
                                  total: tableResult?.total ?? tableResult?.rows?.length ?? 0,
                                })}
                                {(tableResult?.rows?.length ?? 0) >= rowLimit &&
                                  " " + t("server.databases.workbench.truncated", { count: rowLimit })}
                              </p>
                              </div>
                            </TabsContent>
                            <TabsContent value="structure" className="flex flex-col gap-2">
                              <div className="flex justify-end">
                                <Button
                                  variant="outline"
                                  size="xs"
                                  onClick={() => {
                                    setColumnDialog({})
                                    setColumnName("")
                                    setColumnType("VARCHAR")
                                    setColumnLength("255")
                                    setColumnDefault("")
                                    setColumnNullable(true)
                                  }}
                                >
                                  <PlusIcon />
                                  {t("server.databases.structure.addColumn")}
                                </Button>
                              </div>
                              <div className="overflow-auto rounded-lg border">
                                <Table>
                                  <TableHeader>
                                    <TableRow>
                                      <TableHead>{t("server.databases.workbench.column")}</TableHead>
                                      <TableHead>{t("server.databases.workbench.type")}</TableHead>
                                      <TableHead>{t("server.databases.workbench.nullable")}</TableHead>
                                      <TableHead>{t("server.databases.workbench.key")}</TableHead>
                                      <TableHead>{t("server.databases.workbench.default")}</TableHead>
                                      <TableHead className="text-right">{t("server.databases.structure.actions")}</TableHead>
                                    </TableRow>
                                  </TableHeader>
                                  <TableBody>
                                    {tableColumns.map((column) => (
                                      <TableRow key={column.name}>
                                        <TableCell className="font-mono text-xs">{column.name}</TableCell>
                                        <TableCell className="font-mono text-xs">{column.type}</TableCell>
                                        <TableCell>{column.nullable ? "✓" : "—"}</TableCell>
                                        <TableCell className="font-mono text-xs">{column.key || "—"}</TableCell>
                                        <TableCell className="font-mono text-xs">
                                          {column.default === null || column.default === undefined ? "NULL" : String(column.default)}
                                        </TableCell>
                                        <TableCell>
                                          <div className="flex justify-end gap-1">
                                            <Tooltip>
                                              <TooltipTrigger render={
                                                <Button
                                                  variant="ghost"
                                                  size="icon-xs"
                                                  aria-label="edit"
                                                  onClick={() => {
                                                    setColumnDialog({ edit: column })
                                                    setColumnName(column.name ?? "")
                                                    setColumnType((column.type || "VARCHAR").split("(")[0])
                                                    setColumnLength("255")
                                                    setColumnDefault(
                                                      column.default == null ? "" : String(column.default)
                                                    )
                                                    setColumnNullable(Boolean(column.nullable))
                                                  }}
                                                >
                                                  <PencilIcon />
                                                </Button>
                                              } />
                                              <TooltipContent>{t("server.databases.structure.editColumn")}</TooltipContent>
                                            </Tooltip>
                                            <Tooltip>
                                              <TooltipTrigger render={
                                                <Button
                                                  variant="ghost"
                                                  size="icon-xs"
                                                  aria-label="drop"
                                                  disabled={tableColumns.length <= 1}
                                                  onClick={() => setDroppingColumn(column)}
                                                >
                                                  <Trash2Icon />
                                                </Button>
                                              } />
                                              <TooltipContent>{t("server.databases.structure.dropColumn")}</TooltipContent>
                                            </Tooltip>
                                          </div>
                                        </TableCell>
                                      </TableRow>
                                    ))}
                                  </TableBody>
                                </Table>
                              </div>
                            </TabsContent>
                            <TabsContent value="sql">
                              <pre className="overflow-auto rounded-lg border bg-muted/30 p-3 font-mono text-xs">
                                {tableDdl || t("server.databases.workbench.ddl")}
                              </pre>
                            </TabsContent>
                            <TabsContent value="overview">
                              <div className="grid gap-3 sm:grid-cols-2">
                                <Card>
                                  <CardHeader className="pb-2">
                                    <CardTitle className="text-sm">{t("server.databases.workbench.summary")}</CardTitle>
                                  </CardHeader>
                                  <CardContent className="flex flex-col gap-1 text-xs">
                                    <span>{t("server.databases.workbench.rows")}: {activeTable.rows ?? 0}</span>
                                    <span>{t("server.databases.workbench.size")}: {formatBytes(activeTable.dataBytes)}</span>
                                    <span>{t("server.databases.workbench.engine")}: {activeTable.engine || "InnoDB"}</span>
                                    {activeTable.comment && (
                                      <span>{t("server.databases.workbench.comment")}: {activeTable.comment}</span>
                                    )}
                                  </CardContent>
                                </Card>
                                <Card>
                                  <CardHeader className="pb-2">
                                    <CardTitle className="text-sm">
                                      {t("server.databases.workbench.columns", { count: tableColumns.length })}
                                    </CardTitle>
                                  </CardHeader>
                                  <CardContent className="text-xs text-muted-foreground">
                                    {tableColumns.map((c) => c.name).join(", ")}
                                  </CardContent>
                                </Card>
                              </div>
                            </TabsContent>
                          </Tabs>
                        </div>
                      )}
                    </TabsContent>

                    <TabsContent value="connection" className="flex flex-col gap-3">
                      <Card>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-sm">{t("server.databases.workbench.connection")}</CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-2 text-xs">
                          {[
                            [t("server.databases.list.host"), `${host || "127.0.0.1"}`],
                            [t("server.databases.list.port"), `${port || "3306"}`],
                            [t("server.databases.list.name"), activeDb.name],
                            [t("server.databases.list.username"), activeDb.username],
                            [t("server.databases.list.password"), activeDb.password ?? "—"],
                          ].map(([label, value]) => (
                            <div key={label} className="flex items-center justify-between gap-2 rounded-md bg-muted/40 px-2 py-1.5">
                              <span className="text-muted-foreground">{label}</span>
                              <span className="truncate font-mono">{value}</span>
                            </div>
                          ))}
                          <Button
                            variant="outline"
                            size="xs"
                            className="self-start"
                            onClick={() => copyConnection(activeDb)}
                          >
                            <CopyIcon />
                            {t("server.databases.workbench.copyAll")}
                          </Button>
                        </CardContent>
                      </Card>
                    </TabsContent>

                    <TabsContent value="sql" className="flex min-h-[420px] flex-col gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="xs"
                          disabled={!sqlText.trim() || runQuery.isPending}
                          onClick={() => doRunQuery()}
                        >
                          {runQuery.isPending ? <Spinner /> : <PlayIcon />}
                          {t("server.databases.workbench.run")}
                          <span className="ml-1 text-[0.65rem] opacity-70">
                            {t("server.databases.workbench.runHint")}
                          </span>
                        </Button>
                        <Button
                          variant="outline"
                          size="xs"
                          disabled={!sqlText.trim() || saveQueryMutation.isPending}
                          onClick={() => setSaveQueryOpen(true)}
                        >
                          <SaveIcon />
                          {t("server.databases.workbench.save")}
                        </Button>
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => setAiOpen(true)}
                        >
                          <SparklesIcon />
                          {t("server.databases.ai.generate")}
                        </Button>
                        {sqlHistory.length > 0 && (
                          <Select
                            value=""
                            onValueChange={(v) => v && setSqlText(v)}
                          >
                            <SelectTrigger className="h-7 w-32 text-xs">
                              <SelectValue placeholder={t("server.databases.workbench.history")} />
                            </SelectTrigger>
                            <SelectContent>
                              {sqlHistory.map((entry, i) => (
                                <SelectItem key={i} value={entry}>
                                  <span className="max-w-48 truncate font-mono text-xs">{entry}</span>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                        {savedQueries.map((query) => (
                          <Button
                            key={query.id}
                            variant="ghost"
                            size="xs"
                            className="max-w-32"
                            onClick={() => setSqlText(query.sql)}
                          >
                            <span className="truncate">{query.name}</span>
                          </Button>
                        ))}
                      </div>
                      <div className="h-48 overflow-hidden rounded-lg border">
                        <CodeEditor
                          key={`${activeDb.name}-${sqlText === "" ? "empty" : "filled"}`}
                          value={sqlText}
                          fileName="query.sql"
                          isDark={isDark}
                          onChange={setSqlText}
                        />
                      </div>
                      {sqlError && (
                        <Alert variant="destructive">
                          <AlertCircleIcon />
                          <AlertDescription className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs">{sqlError}</span>
                            <Button
                              variant="outline"
                              size="xs"
                              onClick={() => {
                                setAiPrompt(t("server.databases.ai.fixDefaultPrompt"))
                                setAiOpen(true)
                                void generateSql(true)
                              }}
                            >
                              <SparklesIcon />
                              {t("server.databases.ai.fix")}
                            </Button>
                          </AlertDescription>
                        </Alert>
                      )}
                      <div className="flex min-h-0 flex-1 flex-col gap-1">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span>
                            {sqlResult && t("server.databases.rowsCount", {
                              count: sqlResult.rows?.length ?? 0,
                            })}
                            {sqlResult?.affectedRows != null &&
                              ` · ${t("server.databases.workbench.affectedRows", { count: sqlResult.affectedRows })}`}
                            {sqlResult?.durationMs != null &&
                              ` · ${t("server.databases.workbench.durationMs", { ms: sqlResult.durationMs })}`}
                          </span>
                          {(sqlResult?.rows?.length ?? 0) > 0 && (
                            <span>
                              {t("server.databases.workbench.truncated", {
                                count: sqlResult?.rows?.length ?? 0,
                              })}
                            </span>
                          )}
                        </div>
                        <div className="max-h-[40vh] overflow-auto rounded-lg border">
                          <ResultTable
                            result={sqlResult}
                            emptyLabel={t("server.databases.workbench.resultsPlaceholder")}
                          />
                        </div>
                      </div>
                    </TabsContent>
                  </CardContent>
                </Tabs>
              </Card>
            ) : (
              <Card className="flex min-h-[420px] flex-col">
                <CardContent className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
                  <DatabaseIcon className="size-10 text-muted-foreground/40" />
                  <div className="flex flex-col gap-1">
                    <p className="font-medium">{t("server.databases.workbench.noDatabaseSelected")}</p>
                    <p className="text-sm text-muted-foreground">
                      {t("server.databases.workbench.noDatabaseHint")}
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.databases.list.createTitle")}</DialogTitle>
            <DialogDescription>{t("server.databases.list.createHint")}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="db-name">{t("server.databases.list.name")}</Label>
            <Input
              id="db-name"
              autoFocus
              value={name}
              placeholder={t("server.databases.list.createPlaceholder")}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && name.trim()) create.mutate()
              }}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={!name.trim() || create.isPending}
              onClick={() => create.mutate()}
            >
              {create.isPending && <Spinner />}
              {t("server.databases.list.create")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={disableOpen} onOpenChange={(open) => !open && setDisableOpen(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.databases.status.disable")}</DialogTitle>
            <DialogDescription>{t("server.databases.status.disableConfirm")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDisableOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={toggle.isPending}
              onClick={() => {
                toggle.mutate(false)
                setDisableOpen(false)
              }}
            >
              {toggle.isPending && <Spinner />}
              {t("server.databases.status.disable")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.databases.list.delete")}</DialogTitle>
            <DialogDescription>
              {t("server.databases.list.deleteConfirm", { name: removing?.name ?? "" })}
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
              {t("server.databases.list.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={resetting !== null} onOpenChange={(open) => !open && setResetting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.databases.list.resetPassword")}</DialogTitle>
            <DialogDescription>{t("server.databases.list.resetPasswordConfirm")}</DialogDescription>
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
              {t("server.databases.list.resetPassword")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={saveQueryOpen} onOpenChange={setSaveQueryOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.databases.workbench.saveQueryTitle")}</DialogTitle>
            <DialogDescription>{t("server.databases.workbench.saveQueryName")}</DialogDescription>
          </DialogHeader>
          <Input
            autoFocus
            value={saveQueryName}
            onChange={(e) => setSaveQueryName(e.target.value)}
            placeholder={t("server.databases.workbench.saveQueryName")}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setSaveQueryOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={!saveQueryName.trim() || saveQueryMutation.isPending}
              onClick={() => saveQueryMutation.mutate()}
            >
              {saveQueryMutation.isPending && <Spinner />}
              {t("server.databases.workbench.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={aiOpen} onOpenChange={setAiOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              <SparklesIcon className="mr-1 inline size-4" />
              {t("server.databases.ai.generate")}
            </DialogTitle>
            <DialogDescription>{t("server.databases.ai.placeholder")}</DialogDescription>
          </DialogHeader>
          <textarea
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            rows={4}
            placeholder={t("server.databases.ai.placeholder")}
            className="w-full resize-y rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
          {aiSuggestion && (
            <pre className="overflow-auto rounded-lg border bg-muted/40 p-2 font-mono text-xs">
              {aiSuggestion}
            </pre>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setAiOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={!aiPrompt.trim() || aiLoading}
              onClick={() => void generateSql()}
            >
              {aiLoading ? <Spinner /> : <SparklesIcon />}
              {t("server.databases.ai.generate")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={createTableOpen} onOpenChange={(v) => { setCreateTableOpen(v); if (!v) { setNewTableName(""); setNewColumns([defaultColumn()]) } }}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("server.databases.createTable.title")}</DialogTitle>
            <DialogDescription>{t("server.databases.createTable.hint")}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="table-name">{t("server.databases.createTable.name")}</Label>
              <Input
                id="table-name"
                value={newTableName}
                placeholder={t("server.databases.createTable.namePlaceholder")}
                onChange={(e) => setNewTableName(e.target.value)}
              />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">{t("server.databases.createTable.columns")}</span>
              <Button
                variant="outline"
                size="xs"
                onClick={() => setNewColumns((prev) => [...prev, defaultColumn()])}
              >
                <PlusIcon />
                {t("server.databases.createTable.addColumn")}
              </Button>
            </div>
            <div className="flex flex-col gap-2">
              {newColumns.map((column, index) => (
                <div key={index} className="grid grid-cols-[1fr_110px_70px_1fr_auto] items-end gap-2 rounded-lg border p-2">
                  <div className="flex flex-col gap-1">
                    <Label className="text-xs">{t("server.databases.createTable.columnName")}</Label>
                    <Input
                      value={column.name}
                      className="h-7 font-mono text-xs"
                      onChange={(e) =>
                        setNewColumns((prev) => prev.map((c, i) => i === index ? { ...c, name: e.target.value } : c))
                      }
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label className="text-xs">{t("server.databases.createTable.columnType")}</Label>
                    <Select
                      value={column.type}
                      onValueChange={(v) =>
                        v && setNewColumns((prev) => prev.map((c, i) => i === index ? { ...c, type: v } : c))
                      }
                    >
                      <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {[
                          "INT", "BIGINT", "SMALLINT", "TINYINT", "VARCHAR", "CHAR", "TEXT",
                          "MEDIUMTEXT", "LONGTEXT", "DECIMAL", "FLOAT", "DOUBLE", "BOOLEAN",
                          "DATE", "DATETIME", "TIMESTAMP", "JSON", "BLOB",
                        ].map((type) => (
                          <SelectItem key={type} value={type}>
                            {t(`server.databases.createTable.types.${type}` as MessageKey)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label className="text-xs">{t("server.databases.createTable.length")}</Label>
                    <Input
                      value={column.length}
                      className="h-7 text-xs"
                      onChange={(e) =>
                        setNewColumns((prev) => prev.map((c, i) => i === index ? { ...c, length: e.target.value } : c))
                      }
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <Label className="text-xs">{t("server.databases.createTable.defaultValue")}</Label>
                    <Input
                      value={column.defaultValue}
                      className="h-7 text-xs"
                      placeholder={t("server.databases.createTable.defaultNull")}
                      onChange={(e) =>
                        setNewColumns((prev) => prev.map((c, i) => i === index ? { ...c, defaultValue: e.target.value } : c))
                      }
                    />
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("server.databases.createTable.removeColumn")}
                    disabled={newColumns.length <= 1}
                    onClick={() => setNewColumns((prev) => prev.filter((_, i) => i !== index))}
                  >
                    <XIcon />
                  </Button>
                  <div className="col-span-5 flex flex-wrap items-center gap-3 text-xs">
                    <label className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={column.nullable}
                        onChange={(e) =>
                          setNewColumns((prev) => prev.map((c, i) => i === index ? { ...c, nullable: e.target.checked } : c))
                        }
                      />
                      {t("server.databases.createTable.nullable")}
                    </label>
                    <label className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={column.primaryKey}
                        onChange={(e) =>
                          setNewColumns((prev) => prev.map((c, i) => i === index ? { ...c, primaryKey: e.target.checked } : c))
                        }
                      />
                      {t("server.databases.createTable.primaryKey")}
                    </label>
                    <label className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={column.autoIncrement}
                        onChange={(e) =>
                          setNewColumns((prev) => prev.map((c, i) => i === index ? { ...c, autoIncrement: e.target.checked } : c))
                        }
                      />
                      {t("server.databases.createTable.autoIncrement")}
                    </label>
                    <label className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        checked={column.unique}
                        onChange={(e) =>
                          setNewColumns((prev) => prev.map((c, i) => i === index ? { ...c, unique: e.target.checked } : c))
                        }
                      />
                      {t("server.databases.createTable.unique")}
                    </label>
                  </div>
                </div>
              ))}
            </div>
            <div className="rounded-lg border bg-muted/30 p-2">
              <p className="mb-1 text-xs text-muted-foreground">
                {t("server.databases.createTable.previewSql")}
              </p>
              <pre className="overflow-x-auto font-mono text-xs">
                {buildCreateTableSql(newTableName || "table_name", newColumns)}
              </pre>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateTableOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={!newTableName.trim() || createTableMutation.isPending}
              onClick={() => createTableMutation.mutate()}
            >
              {createTableMutation.isPending && <Spinner />}
              {t("server.databases.createTable.submit")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={columnDialog !== null} onOpenChange={(open) => !open && setColumnDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t(columnDialog?.edit
                ? "server.databases.structure.editTitle"
                : "server.databases.structure.addTitle")}
            </DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label>{t("server.databases.createTable.columnName")}</Label>
            <Input
              value={columnName}
              onChange={(e) => setColumnName(e.target.value)}
              className="font-mono"
              disabled={Boolean(columnDialog?.edit)}
            />
            <Label>{t("server.databases.createTable.columnType")}</Label>
            <Select value={columnType} onValueChange={(v) => v && setColumnType(v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {["INT", "BIGINT", "VARCHAR", "TEXT", "DECIMAL", "BOOLEAN", "DATETIME", "JSON"].map((type) => (
                  <SelectItem key={type} value={type}>{type}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Label>{t("server.databases.workbench.default")}</Label>
            <Input value={columnDefault} onChange={(e) => setColumnDefault(e.target.value)} />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={columnNullable}
                onChange={(e) => setColumnNullable(e.target.checked)}
              />
              {t("server.databases.createTable.nullable")}
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setColumnDialog(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={!columnName.trim() || columnMutation.isPending}
              onClick={() => {
                if (!activeTable || !activeDb || !columnName.trim()) return
                const prefix = `\`${activeDb.name}\`.\`${activeTable.name}\``
                const type = columnType === "VARCHAR" || columnType === "CHAR"
                  ? `${columnType}(${columnLength || "255"})`
                  : columnType
                const ddl = columnDialog?.edit
                  ? `ALTER TABLE ${prefix} MODIFY COLUMN \`${columnName}\` ${type}${columnNullable ? "" : " NOT NULL"}${columnDefault ? ` DEFAULT '${columnDefault.replace(/'/g, "''")}'` : ""}`
                  : `ALTER TABLE ${prefix} ADD COLUMN \`${columnName}\` ${type}${columnNullable ? "" : " NOT NULL"}${columnDefault ? ` DEFAULT '${columnDefault.replace(/'/g, "''")}'` : ""}`
                columnMutation.mutate({ mode: columnDialog?.edit ? "edit" : "add", ddl })
              }}
            >
              {columnMutation.isPending && <Spinner />}
              {t(columnDialog?.edit
                ? "server.databases.structure.submitEdit"
                : "server.databases.structure.submitAdd")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={droppingColumn !== null} onOpenChange={(open) => !open && setDroppingColumn(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.databases.structure.dropColumn")}</DialogTitle>
            <DialogDescription>
              {t("server.databases.structure.dropColumnConfirm", { column: droppingColumn?.name ?? "" })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDroppingColumn(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={columnMutation.isPending}
              onClick={() => {
                if (!activeTable || !activeDb || !droppingColumn?.name) return
                const ddl = `ALTER TABLE \`${activeDb.name}\`.\`${activeTable.name}\` DROP COLUMN \`${droppingColumn.name}\``
                columnMutation.mutate({ mode: "drop", ddl })
              }}
            >
              {columnMutation.isPending && <Spinner />}
              {t("server.databases.structure.dropColumn")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editingRow !== null} onOpenChange={(open) => !open && setEditingRow(null)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {t(editingRowIsNew
                ? "server.databases.workbench.addRow"
                : "server.databases.workbench.editRow")}
            </DialogTitle>
            <DialogDescription>{t("server.databases.workbench.saveRow")}</DialogDescription>
          </DialogHeader>
          {pkColumns.length === 0 && !editingRowIsNew && (
            <Alert><AlertDescription>{t("server.databases.workbench.readOnlyNoPk")}</AlertDescription></Alert>
          )}
          <div className="grid max-h-[50vh] grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
            {tableColumns.map((column) => (
              <div key={column.name} className="flex flex-col gap-1">
                <Label className="font-mono text-xs">
                  {column.name}
                  {pkColumns.includes(column.name ?? "") && <KeyRoundIcon className="ml-1 inline size-3" />}
                </Label>
                <Input
                  value={String(editingRow?.[column.name ?? ""] ?? "")}
                  className="h-7 font-mono text-xs"
                  onChange={(e) =>
                    setEditingRow((prev) => ({ ...prev, [column.name ?? ""]: e.target.value }))
                  }
                />
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingRow(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              disabled={rowMutation.isPending || (pkColumns.length === 0 && !editingRowIsNew)}
              onClick={() => {
                if (!activeTable || !activeDb || !editingRow) return
                const isEdit = !editingRowIsNew
                const key: Record<string, unknown> = {}
                const set: Record<string, unknown> = {}
                if (isEdit) {
                  for (const pk of pkColumns) key[pk] = editingRow[pk]
                  for (const [k, v] of Object.entries(editingRow)) {
                    if (!pkColumns.includes(k)) set[k] = v
                  }
                } else {
                  for (const [k, v] of Object.entries(editingRow)) {
                    if (v !== "" && v !== undefined) set[k] = v
                  }
                }
                rowMutation.mutate({
                  mode: isEdit ? "update" : "insert",
                  body: () => isEdit
                    ? databasesApi.updateRow(uuid, activeDb.name, activeTable.name, key, set)
                    : databasesApi.insertRow(uuid, activeDb.name, activeTable.name, set),
                })
              }}
            >
              {rowMutation.isPending && <Spinner />}
              {t("server.databases.workbench.saveRow")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deletingRow !== null} onOpenChange={(open) => !open && setDeletingRow(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.databases.workbench.deleteRow")}</DialogTitle>
            <DialogDescription>{t("server.databases.workbench.deleteRowConfirm")}</DialogDescription>
          </DialogHeader>
          <pre className="overflow-auto rounded-lg border bg-muted/40 p-2 font-mono text-xs">
            {JSON.stringify(deletingRow ?? {}, null, 2)}
          </pre>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingRow(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={rowMutation.isPending || pkColumns.length === 0}
              onClick={() => {
                if (!activeTable || !activeDb || !deletingRow) return
                const key: Record<string, unknown> = {}
                for (const pk of pkColumns) key[pk] = deletingRow[pk]
                rowMutation.mutate({
                  mode: "delete",
                  body: () => databasesApi.deleteRow(uuid, activeDb.name, activeTable.name, key),
                })
              }}
            >
              {rowMutation.isPending && <Spinner />}
              {t("server.databases.workbench.deleteRow")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={pendingDangerSql !== null}
        onOpenChange={(open) => !open && setPendingDangerSql(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.databases.workbench.dangerTitle")}</DialogTitle>
            <DialogDescription>{t("server.databases.workbench.dangerNote")}</DialogDescription>
          </DialogHeader>
          <pre className="overflow-auto rounded-lg border bg-muted/40 p-2 font-mono text-xs">
            {pendingDangerSql}
          </pre>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingDangerSql(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                const sql = pendingDangerSql
                setPendingDangerSql(null)
                if (sql) void runQuery.mutate(sql)
              }}
            >
              {t("server.databases.workbench.dangerConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function buildCreateTableSql(name: string, columns: NewColumn[]): string {
  if (!name.trim() || columns.length === 0) return "-- fill in the form"
  const defs = columns.map((column) => {
    const safeName = column.name.trim() || "column"
    let type = column.type
    if ((type === "VARCHAR" || type === "CHAR") && column.length) {
      type = `${type}(${column.length})`
    } else if (type === "DECIMAL" && column.length) {
      type = `DECIMAL(${column.length},${column.decimals || "2"})`
    }
    const parts = [
      `\`${safeName}\``,
      type,
      column.nullable ? "" : "NOT NULL",
      column.autoIncrement ? "AUTO_INCREMENT" : "",
      column.defaultValue ? `DEFAULT '${column.defaultValue.replace(/'/g, "''")}'` : "",
      column.unique ? "UNIQUE" : "",
    ].filter(Boolean)
    return `  ${parts.join(" ")}`
  })
  const primary = columns.find((c) => c.primaryKey && c.name)
  if (primary) defs.push(`  PRIMARY KEY (\`${primary.name}\`)`)
  return `CREATE TABLE \`${name.trim()}\` (\n${defs.join(",\n")}\n)`
}
