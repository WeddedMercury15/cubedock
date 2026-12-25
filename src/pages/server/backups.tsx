import { useCallback, useEffect, useMemo, useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useParams } from "@tanstack/react-router"
import {
  ArchiveIcon,
  CalendarIcon,
  CheckCircle2Icon,
  ClockIcon,
  HardDriveIcon,
  InfoIcon,
  LayoutGridIcon,
  LoaderCircleIcon,
  LockIcon,
  LockOpenIcon,
  ListIcon,
  MoreHorizontalIcon,
  PencilIcon,
  RotateCcwIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  Trash2Icon,
  XCircleIcon,
} from "lucide-react"

import { EmptyState, ErrorState, LoadingState } from "@/components/page-state"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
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
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import { Progress } from "@/components/ui/progress"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { toast } from "@/components/ui/toast"
import { useI18n, type MessageKey } from "@/i18n"
import { useServer } from "@/hooks/use-server"
import { serversApi } from "@/lib/api/servers"
import type { Backup, TaskStatus } from "@/lib/api/types"
import { formatBytes, formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"

const PAGE_SIZES = [25, 50, 100, 250]
const STATUSES = ["pending", "running", "completed", "failed"] as const

// Permissions that implicitly grant another permission.
const PERMISSION_ALIASES: Record<string, string[]> = {
  "console.read": ["console.write"],
  "files.read": ["files.write", "files.delete"],
  "schedule.read": ["schedule.write"],
  "database.read": ["database.write"],
  "snapshot.read": ["snapshot.create", "snapshot.rollback"],
  "server.config": ["server.view", "server.update"],
  "server.connect": ["server.view", "console.read"],
  "ai.access": ["ai.use", "ai.approve"],
  "files.access": ["files.read", "files.write", "files.delete"],
  "schedule.access": ["schedule.read", "schedule.write"],
  "database.access": ["database.read", "database.write"],
  "snapshot.access": ["snapshot.read", "snapshot.create", "snapshot.rollback"],
}

function normalizedStatus(status: string) {
  const value = String(status ?? "")
    .trim()
    .toLowerCase()
  return (STATUSES as readonly string[]).includes(value) ? value : "pending"
}

function statusKey(status: string) {
  return `server.backups.status.${normalizedStatus(status)}` as MessageKey
}

function statusHintKey(status: string) {
  return `server.backups.statusHint.${normalizedStatus(status)}` as MessageKey
}

function statusTone(status: string) {
  switch (normalizedStatus(status)) {
    case "completed":
      return "text-emerald-600 dark:text-emerald-400"
    case "failed":
      return "text-destructive"
    case "running":
      return "text-amber-600 dark:text-amber-400"
    default:
      return "text-muted-foreground"
  }
}

function statusBadgeClass(status: string) {
  switch (normalizedStatus(status)) {
    case "completed":
      return "border-transparent bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
    case "failed":
      return "border-transparent bg-destructive/15 text-destructive"
    default:
      return "border-transparent bg-muted text-muted-foreground"
  }
}

function StatusIcon({ status }: { status: string }) {
  const className = cn("size-4", statusTone(status))
  switch (normalizedStatus(status)) {
    case "completed":
      return <CheckCircle2Icon className={className} />
    case "failed":
      return <XCircleIcon className={className} />
    case "running":
      return <LoaderCircleIcon className={cn(className, "animate-spin")} />
    default:
      return <ClockIcon className={className} />
  }
}

function isBusy(status: string) {
  return ["pending", "running"].includes(normalizedStatus(status))
}

function isDone(status: string) {
  return ["completed", "failed"].includes(normalizedStatus(status))
}

function isSuccessful(backup: Backup) {
  return normalizedStatus(backup.status) === "completed" && backup.isSuccessful === true
}

function taskHasFailure(task: TaskStatus | null) {
  if (!task) return false
  return Boolean(
    task.failed ||
      (typeof task.result === "string" &&
        task.result !== "" &&
        task.result !== "null" &&
        task.result !== "false")
  )
}
function taskTone(task: TaskStatus | null) {
  if (!task) return "default"
  if (taskHasFailure(task)) return "error"
  if (task.successful) return "success"
  if (task.ready) return "info"
  return "warning"
}
function taskResultKey(task: TaskStatus | null): MessageKey | null {
  if (!task) return null
  const raw = task.error || task.result
  if (typeof raw !== "string" || raw === "") return null
  if (/^[a-z][\w.]*$/.test(raw) && raw.includes(".")) return raw as MessageKey
  if (taskHasFailure(task)) return "tasks.failed" as MessageKey
  return null
}

function pageNumbers(current: number, total: number): (number | "ellipsis")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1)
  }
  const pages: (number | "ellipsis")[] = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) pages.push("ellipsis")
  for (let value = start; value <= end; value += 1) pages.push(value)
  if (end < total - 1) pages.push("ellipsis")
  pages.push(total)
  return pages
}

type Fact = {
  primary: string
  secondary: string
  icon?: "name" | "status" | "size" | "time" | "lock" | "success"
  note?: boolean
}

type ActionState =
  | { kind: "create" }
  | { kind: "edit"; backup: Backup }
  | { kind: "restore"; backup: Backup }
  | { kind: "delete"; backup: Backup }
  | null

export function ServerBackupsPage() {
  const { t } = useI18n()
  const params = useParams({ strict: false }) as { uuid?: string }
  const uuid = params.uuid ?? ""
  const queryClient = useQueryClient()
  const server = useServer(uuid)

  // Permissions come from the server detail response.
  const permissions = useMemo(() => server.data?.permissions ?? [], [server.data])
  const can = useCallback(
    (permission: string) => {
      if (permissions.includes("*")) return true
      const set = new Set(permissions)
      return set.has(permission) || (PERMISSION_ALIASES[permission] ?? []).some((p) => set.has(p))
    },
    [permissions]
  )
  const canAccess = can("snapshot.access")
  const canRead = can("snapshot.read")
  const canCreate = can("snapshot.create") && !server.data?.installBusy
  const canRollback = can("snapshot.rollback")
  const canDelete = can("server.delete")

  const [action, setAction] = useState<ActionState>(null)
  // Keep the payload separate from visibility: Base UI keeps the popup mounted
  // during its exit animation, so the action data must survive until it unmounts.
  const [dialogOpen, setDialogOpen] = useState(false)
  const [listLayout, setListLayout] = useState<"list" | "grid">(
    () => (window.localStorage.getItem("np:backups-layout") === "grid" ? "grid" : "list")
  )
  const toggleLayout = () => {
    setListLayout((current) => {
      const next = current === "list" ? "grid" : "list"
      window.localStorage.setItem("np:backups-layout", next)
      return next
    })
  }
  const [name, setName] = useState("")
  const [reason, setReason] = useState("")
  const [actionError, setActionError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const [filtersOpen, setFiltersOpen] = useState(false)
  const [queryDraft, setQueryDraft] = useState("")
  const [statusDraft, setStatusDraft] = useState("")
  const [diskDraft, setDiskDraft] = useState("")
  const [successfulDraft, setSuccessfulDraft] = useState("")
  const [lockedDraft, setLockedDraft] = useState("")
  const [filters, setFilters] = useState({
    q: "",
    status: "",
    disk: "",
    successful: "",
    locked: "",
  })
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)

  const [createTaskId, setCreateTaskId] = useState("")
  const [createTask, setCreateTask] = useState<TaskStatus | null>(null)
  const [restoreTaskId, setRestoreTaskId] = useState("")
  const [restoreTask, setRestoreTask] = useState<TaskStatus | null>(null)

  const filtersActive = Boolean(
    filters.q || filters.status || filters.disk || filters.successful || filters.locked
  )
  const activeFilterCount = [
    filters.q,
    filters.status,
    filters.disk,
    filters.successful,
    filters.locked,
  ].filter(Boolean).length

  const backups = useQuery({
    queryKey: ["server", uuid, "backups", filters],
    queryFn: () =>
      serversApi.backups(uuid, {
        q: filters.q || undefined,
        status: filters.status || undefined,
        disk: filters.disk || undefined,
        successful: filters.successful || undefined,
        locked: filters.locked || undefined,
        limit: pageSize,
        offset: (page - 1) * pageSize,
      }),
    enabled: Boolean(uuid) && canAccess,
  })
  const reload = useCallback(() => {
    void backups.refetch()
  }, [backups])

  const rows = backups.data?.results ?? []
  const total = backups.data?.count ?? 0
  const totals = backups.data?.totals
  const statuses = backups.data?.facets?.statuses ?? []
  const failedCount = statuses.find((s) => s.status === "failed")?.count ?? 0

  const createFacts: Fact[] = [
    { primary: String(total), secondary: t("server.backups.existing"), icon: "status" },
    { primary: formatBytes(totals?.sizeBytes ?? 0), secondary: t("server.backups.currentSize"), icon: "size" },
    { primary: t("server.backups.afterCreationDesc"), secondary: t("server.backups.afterCreation"), icon: "success", note: true },
  ]
  const restoreFacts: Fact[] = action?.kind === "restore"
    ? [
        { primary: t(statusKey(action.backup.status)), secondary: t("server.backups.colStatus"), icon: "status" },
        {
          primary: action.backup.completedAt
            ? formatDateTime(action.backup.completedAt)
            : "-",
          secondary: t("server.backups.detailCompleted"),
          icon: "time",
        },
      ]
    : []
  const deleteFacts: Fact[] = action?.kind === "delete"
    ? [
        { primary: t(statusKey(action.backup.status)), secondary: t("server.backups.colStatus"), icon: "status" },
        {
          primary: isSuccessful(action.backup)
            ? t("server.backups.yes")
            : t("server.backups.no"),
          secondary: t("server.backups.detailSuccessful"),
          icon: "success",
        },
        {
          primary: action.backup.isLocked
            ? t("server.backups.locked")
            : t("server.backups.open"),
          secondary: t("server.backups.colLock"),
          icon: "lock",
        },
        {
          primary: action.backup.completedAt
            ? formatDateTime(action.backup.completedAt)
            : "-",
          secondary: t("server.backups.detailCompleted"),
          icon: "time",
        },
      ]
    : []

  // Poll task status and reload the list once ready.
  const pollTask = useCallback(async (taskId: string, which: "create" | "restore") => {
    try {
      const status = await serversApi.taskStatus(uuid, taskId)
      if (which === "create") setCreateTask(status)
      else setRestoreTask(status)
      if (taskHasFailure(status)) {
        toast.add({
          title: t("tasks.failedWithId", { taskId: status.taskId ?? taskId }),
          type: "error",
        })
      }
      if (status.successful) toast.add({ title: t("server.backups.taskSuccess"), type: "success" })
      if (status.ready) reload()
    } catch {
      // Ignore polling failures and keep the previous state.
    }
  }, [uuid, t, reload])

  useEffect(() => {
    if (!createTaskId) return
    void pollTask(createTaskId, "create")
    const timer = window.setInterval(() => void pollTask(createTaskId, "create"), 4000)
    return () => window.clearInterval(timer)
  }, [createTaskId, pollTask])
  useEffect(() => {
    if (!restoreTaskId) return
    void pollTask(restoreTaskId, "restore")
    const timer = window.setInterval(() => void pollTask(restoreTaskId, "restore"), 4000)
    return () => window.clearInterval(timer)
  }, [restoreTaskId, pollTask])

  const create = useMutation({
    mutationFn: (value: string) => serversApi.createBackup(uuid, value),
  })
  const rename = useMutation({
    mutationFn: ({ id, value, disk }: { id: string; value: string; disk: string }) =>
      serversApi.updateBackup(uuid, id, { name: value, disk }),
  })
  const restore = useMutation({
    mutationFn: ({ id, value }: { id: string; value: string }) =>
      serversApi.restoreBackup(uuid, id, value),
  })
  const lockMutation = useMutation({
    mutationFn: ({ id, locked }: { id: string; locked: boolean }) =>
      serversApi.lockBackup(uuid, id, locked),
  })
  const remove = useMutation({
    mutationFn: (id: string) => serversApi.deleteBackup(uuid, id),
  })

  function openAction(next: ActionState) {
    setAction(next)
    setDialogOpen(true)
    setActionError(null)
    setName(next?.kind === "edit" ? next.backup.name ?? "" : "")
    setReason("")
  }

  function closeAction() {
    // Only hide. The payload stays until the next openAction so the dialog
    // content remains rendered through Base UI's close animation.
    setDialogOpen(false)
  }

  function errorMessage(cause: unknown, fallback: MessageKey) {
    return cause instanceof Error && cause.message ? cause.message : t(fallback)
  }

  async function submitCreate() {
    if (!canCreate) {
      toast.add({ title: t("server.backups.noPermissionCreate"), type: "error" })
      return
    }
    if (name.length > 191) {
      toast.add({ title: t("server.backups.nameTooLong"), type: "error" })
      return
    }
    setBusy("create")
    try {
      const result = await create.mutateAsync(name.trim() || t("server.backups.manualBackup"))
      if (result.taskId) {
        setCreateTaskId(result.taskId)
        setCreateTask(null)
      }
      setName("")
      closeAction()
      toast.add({
        title: result.taskId
          ? t("server.backups.msgCreateQueued")
          : t("server.backups.msgCreated"),
        type: "success",
      })
      reload()
    } catch (cause) {
      toast.add({ title: errorMessage(cause, "server.backups.createFailed"), type: "error" })
    } finally {
      setBusy(null)
    }
  }

  async function submitEdit() {
    if (!canCreate || action?.kind !== "edit") return
    if (!name.trim()) {
      setActionError(t("server.backups.editRequired"))
      return
    }
    if (name.length > 191) {
      setActionError(t("server.backups.editTooLong"))
      return
    }
    setBusy("edit")
    setActionError("")
    try {
      await rename.mutateAsync({
        id: action.backup.id,
        value: name.trim(),
        disk: action.backup.disk || "local",
      })
      closeAction()
      toast.add({ title: t("server.backups.msgUpdated"), type: "success" })
      reload()
    } catch (cause) {
      const message = errorMessage(cause, "server.backups.updateFailed")
      setActionError(message)
      toast.add({ title: message, type: "error" })
    } finally {
      setBusy(null)
    }
  }

  async function submitRestore() {
    if (!canRollback || action?.kind !== "restore") return
    setBusy(`${action.backup.id}:restore`)
    try {
      const result = await restore.mutateAsync({
        id: action.backup.id,
        value: reason.trim() || "Manual restore request",
      })
      const info = result.restore
      if (info?.hasRuntimeErrors) {
        toast.add({
          title: t("server.backups.msgRestoreNeedsSupport", {
            taskId: info.taskId ?? result.taskId ?? action.backup.id,
          }),
          type: "error",
        })
      } else if (info?.runtimeApplied) {
        toast.add({
          title: t("server.backups.msgRestored", { source: action.backup.name }),
          type: "success",
        })
      } else if (info?.queued) {
        const taskId = info.taskId ?? ""
        setRestoreTaskId(taskId)
        setRestoreTask(null)
        toast.add({ title: t("server.backups.msgRestoreQueued"), type: "success" })
      } else if (info?.dryRun) {
        toast.add({ title: t("server.backups.msgRestoreDryRun"), type: "success" })
      } else {
        toast.add({ title: t("server.backups.msgRestoreSubmitted"), type: "success" })
      }
      closeAction()
      reload()
    } catch (cause) {
      toast.add({ title: errorMessage(cause, "server.backups.restoreFailed"), type: "error" })
    } finally {
      setBusy(null)
    }
  }

  async function toggleLock(backup: Backup) {
    if (!canCreate || !isDone(backup.status) || busy === `${backup.id}:lock`) return
    const previous = backup
    const next = !backup.isLocked
    queryClient.setQueryData(
      ["server", uuid, "backups", filters],
      (current: { results?: Backup[] } | undefined) =>
        current
          ? {
              ...current,
              results: current.results?.map((item) =>
                item.id === backup.id ? { ...item, isLocked: next } : item
              ),
            }
          : current
    )
    setBusy(`${backup.id}:lock`)
    try {
      const updated = await lockMutation.mutateAsync({ id: backup.id, locked: next })
      queryClient.setQueryData(
        ["server", uuid, "backups", filters],
        (current: { results?: Backup[] } | undefined) =>
          current
            ? {
                ...current,
                results: current.results?.map((item) =>
                  item.id === backup.id ? { ...item, ...updated } : item
                ),
              }
            : current
      )
    } catch (cause) {
      queryClient.setQueryData(
        ["server", uuid, "backups", filters],
        (current: { results?: Backup[] } | undefined) =>
          current
            ? {
                ...current,
                results: current.results?.map((item) =>
                  item.id === backup.id ? previous : item
                ),
              }
            : current
      )
      toast.add({ title: errorMessage(cause, "server.backups.lockFailed"), type: "error" })
    } finally {
      setBusy(null)
    }
  }

  async function submitDelete() {
    if (action?.kind !== "delete" || !canDelete || action.backup.isLocked || !isDone(action.backup.status)) return
    setBusy(`${action.backup.id}:delete`)
    try {
      await remove.mutateAsync(action.backup.id)
      closeAction()
      toast.add({ title: t("server.backups.msgDeleted"), type: "success" })
      reload()
    } catch (cause) {
      toast.add({ title: errorMessage(cause, "server.backups.deleteFailed"), type: "error" })
    } finally {
      setBusy(null)
    }
  }

  function applyFilters() {
    setFilters({
      q: queryDraft.trim(),
      status: statusDraft,
      disk: diskDraft.trim(),
      successful: successfulDraft,
      locked: lockedDraft,
    })
    setPage(1)
  }
  function resetFilters() {
    setQueryDraft("")
    setStatusDraft("")
    setDiskDraft("")
    setSuccessfulDraft("")
    setLockedDraft("")
    setFilters({ q: "", status: "", disk: "", successful: "", locked: "" })
    setPage(1)
  }

  const guideMessage = !canAccess
    ? t("server.backups.guideNoAccess")
    : filtersActive && total === 0
      ? t("server.backups.guideFiltersEmpty")
      : ""
  const guideTone = !canAccess || (filtersActive && total === 0 && failedCount > 0)

  const nameTooLong = name.length > 191
  const reasonTooLong = reason.length > 255
  const createDisabled = !canCreate || create.isPending || nameTooLong
  const editDisabled = !canCreate || busy === "edit" || !name.trim() || nameTooLong
  const restoreDisabled = restore.isPending || reasonTooLong

  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  const backupStatusItems: Record<string, string> = {
    "": t("server.backups.allStatuses"),
    ...Object.fromEntries(STATUSES.map((status) => [status, t(statusKey(status))])),
  }
  const successfulItems: Record<string, string> = {
    "": t("server.backups.allResults"),
    true: t("server.backups.successful"),
    false: t("server.backups.unsuccessful"),
  }
  const lockedItems: Record<string, string> = {
    "": t("server.backups.allLocks"),
    true: t("server.backups.locked"),
    false: t("server.backups.open"),
  }
  const backupPageSizeItems: Record<string, string> = Object.fromEntries(
    PAGE_SIZES.map((size) => [String(size), String(size)])
  )

  function renderFacts(facts: Fact[]) {
    const iconFor = (fact: Fact) => {
      if (fact.icon === "lock") return <LockIcon className="size-4 shrink-0 text-muted-foreground" />
      if (fact.icon === "success") return <CheckCircle2Icon className="size-4 shrink-0 text-emerald-600" />
      if (fact.icon === "size") return <HardDriveIcon className="size-4 shrink-0 text-muted-foreground" />
      if (fact.icon === "time") return <CalendarIcon className="size-4 shrink-0 text-muted-foreground" />
      if (fact.icon === "status") return <InfoIcon className="size-4 shrink-0 text-muted-foreground" />
      return <InfoIcon className="size-4 shrink-0 text-muted-foreground" />
    }
    return (
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 rounded-lg border bg-muted/30">
        {facts.map((fact, index) => (
          <div key={index} className="col-span-2 grid grid-cols-subgrid items-start gap-y-1 border-b px-3 py-2.5 last:border-b-0">
            <dt className="flex items-center gap-1.5 whitespace-nowrap text-xs text-muted-foreground">
              {iconFor(fact)}
              <span>{fact.secondary}</span>
            </dt>
            <dd className={cn("min-w-0 break-words text-sm", fact.note ? "leading-relaxed text-muted-foreground" : "font-medium")}>
              {fact.primary}
            </dd>
          </div>
        ))}
      </dl>
    )
  }

  function renderTaskStatus(
    taskId: string,
    status: TaskStatus | null,
    titleKey: MessageKey,
    testid: string
  ) {
    if (!taskId) return null
    const tone = taskTone(status)
    const resultKey = taskResultKey(status)
    return (
      <div
        className={cn(
          "flex flex-wrap items-center gap-2 rounded-lg border p-3 text-sm",
          tone === "error" && "border-destructive/40 bg-destructive/10",
          tone === "success" && "border-emerald-500/40 bg-emerald-500/10",
          tone === "info" && "border-sky-500/40 bg-sky-500/10",
          tone === "warning" && "border-amber-500/40 bg-amber-500/10"
        )}
        data-testid={testid}
      >
        <Badge variant="secondary">{t(titleKey)}</Badge>
        <span className="font-mono text-xs">{taskId}</span>
        {status && (
          <Badge
            className={cn(
              tone === "error" && "border-transparent bg-destructive/15 text-destructive",
              tone === "success" &&
                "border-transparent bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
            )}
            variant="outline"
          >
            {status.failed
              ? t("tasks.failed" as MessageKey)
              : status.successful
                ? t("tasks.successful" as MessageKey)
                : status.ready
                  ? t("tasks.ready" as MessageKey)
                  : t("tasks.pending" as MessageKey)}
          </Badge>
        )}
        {resultKey && <span className="text-xs text-muted-foreground">{t(resultKey)}</span>}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4" data-testid="backups-page">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-heading text-xl font-semibold tracking-tight">
          {t("server.backups.title")}
        </h1>
        <div className="flex items-center gap-2">
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  disabled={backups.isFetching}
                  onClick={reload}
                  aria-label={t("server.backups.refresh")}
                />
              }
            >
              {backups.isFetching ? <Spinner /> : <RotateCcwIcon />}
            </TooltipTrigger>
            <TooltipContent>{t("server.backups.refresh")}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  data-testid="backup-layout-toggle"
                  onClick={toggleLayout}
                  aria-label={t(
                    listLayout === "list"
                      ? "server.backups.switchToGrid"
                      : "server.backups.switchToList"
                  )}
                />
              }
            >
              {listLayout === "list" ? <LayoutGridIcon /> : <ListIcon />}
            </TooltipTrigger>
            <TooltipContent>
              {t(
                listLayout === "list"
                  ? "server.backups.switchToGrid"
                  : "server.backups.switchToList"
              )}
            </TooltipContent>
          </Tooltip>
          <Button
            variant="outline"
            size="sm"
            data-testid="backup-filter-toggle"
            onClick={() => setFiltersOpen((open) => !open)}
          >
            <SlidersHorizontalIcon />
            {t("server.backups.filters")}
            {filtersActive && (
              <Badge variant="secondary" className="px-1.5">
                {activeFilterCount}
              </Badge>
            )}
          </Button>
          <Button
            size="sm"
            data-testid="backup-create"
            disabled={!canCreate}
            onClick={() => openAction({ kind: "create" })}
          >
            <ArchiveIcon />
            {t("server.backups.create")}
          </Button>
        </div>
      </div>

      {guideMessage && (
        <Alert variant={guideTone ? "destructive" : "default"}>
          <AlertDescription>
            <strong>{guideMessage}</strong>
          </AlertDescription>
        </Alert>
      )}

      {server.data?.installBusy && (
        <Alert>
          <AlertDescription>{t("install.featureLocked" as MessageKey)}</AlertDescription>
        </Alert>
      )}
      {canRead && !canCreate && (
        <Alert>
          <AlertDescription>{t("server.backups.readOnly")}</AlertDescription>
        </Alert>
      )}

      {renderTaskStatus(createTaskId, createTask, "server.backups.createTask", "backup-create-task-status")}
      {renderTaskStatus(restoreTaskId, restoreTask, "server.backups.restoreTask", "backup-restore-task-status")}

      {filtersOpen && (
        <div className="flex flex-wrap items-end gap-2 rounded-lg border bg-card p-3">
          <div className="flex min-w-48 flex-1 flex-col gap-1.5">
            <label className="text-xs text-muted-foreground" htmlFor="backup-q">
              {t("server.backups.searchPlaceholder")}
            </label>
            <Input
              id="backup-q"
              data-testid="backup-query"
              value={queryDraft}
              placeholder={t("server.backups.searchPlaceholder")}
              onChange={(event) => setQueryDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") applyFilters()
              }}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-muted-foreground">{t("server.backups.statusLabel")}</span>
            <Select
              value={statusDraft}
              items={backupStatusItems}
              onValueChange={(value) => {
                setStatusDraft(value ?? "")
                applyFilters()
              }}
            >
              <SelectTrigger className="w-36" data-testid="backup-status-filter">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">{t("server.backups.allStatuses")}</SelectItem>
                {STATUSES.map((status) => (
                  <SelectItem key={status} value={status}>
                    {t(statusKey(status))}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex min-w-36 flex-col gap-1.5">
            <span className="text-xs text-muted-foreground">{t("server.backups.diskPlaceholder")}</span>
            <Input
              data-testid="backup-disk-filter"
              value={diskDraft}
              placeholder={t("server.backups.diskPlaceholder")}
              onChange={(event) => setDiskDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") applyFilters()
              }}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-muted-foreground">{t("server.backups.detailSuccessful")}</span>
            <Select
              value={successfulDraft}
              items={successfulItems}
              onValueChange={(value) => {
                setSuccessfulDraft(value ?? "")
                applyFilters()
              }}
            >
              <SelectTrigger className="w-32" data-testid="backup-successful-filter">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">{t("server.backups.allResults")}</SelectItem>
                <SelectItem value="true">{t("server.backups.successful")}</SelectItem>
                <SelectItem value="false">{t("server.backups.unsuccessful")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs text-muted-foreground">{t("server.backups.colLock")}</span>
            <Select
              value={lockedDraft}
              items={lockedItems}
              onValueChange={(value) => {
                setLockedDraft(value ?? "")
                applyFilters()
              }}
            >
              <SelectTrigger className="w-32" data-testid="backup-locked-filter">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">{t("server.backups.allLocks")}</SelectItem>
                <SelectItem value="true">{t("server.backups.locked")}</SelectItem>
                <SelectItem value="false">{t("server.backups.open")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button size="sm" data-testid="backup-search" onClick={applyFilters}>
            <SearchIcon />
            {t("server.backups.search")}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            data-testid="backup-reset"
            disabled={!filtersActive}
            onClick={resetFilters}
          >
            {t("server.backups.reset")}
          </Button>
        </div>
      )}

      {!canAccess ? (
        <EmptyState title={t("server.backups.guideNoAccess")} />
      ) : backups.isLoading ? (
        <LoadingState />
      ) : backups.isError ? (
        <ErrorState
          message={errorMessage(backups.error, "server.backups.loadFailed")}
          onRetry={reload}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          className="min-h-[360px]"
          title={filtersActive ? t("server.backups.emptyFiltered") : t("server.backups.empty")}
          description={
            filtersActive
              ? t("server.backups.emptyFilteredHelp")
              : t("server.backups.emptyHelp")
          }
          action={
            filtersActive ? (
              <Button
                variant="outline"
                size="sm"
                data-testid="backup-empty-reset"
                onClick={resetFilters}
              >
                {t("server.backups.resetFilters")}
              </Button>
            ) : canCreate && !server.data?.installBusy ? (
              <Button
                size="sm"
                data-testid="backup-empty-create"
                onClick={() => openAction({ kind: "create" })}
              >
                <ArchiveIcon />
                {t("server.backups.create")}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          {listLayout === "list" ? (
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("server.backups.colName")}</TableHead>
                  <TableHead className="w-32">{t("server.backups.colStatus")}</TableHead>
                  <TableHead className="hidden w-28 sm:table-cell">
                    {t("server.backups.colSize")}
                  </TableHead>
                  <TableHead className="hidden w-48 lg:table-cell">
                    {t("server.backups.colCreated")}
                  </TableHead>
                  <TableHead className="w-20">{t("server.backups.colLock")}</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((backup) => {
                  const status = normalizedStatus(backup.status)
                  const busyStatus = isBusy(status)
                  const done = isDone(status)
                  const restoreReady = isSuccessful(backup)
                  const restoreDisabled = !canRollback || !restoreReady
                  const lockDisabled = !canCreate || !done
                  const deleteDisabled = !canDelete || backup.isLocked || !done
                  return (
                    <TableRow key={backup.id} data-testid="backup-row">
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <StatusIcon status={status} />
                          <span className="min-w-0 max-w-[26rem] truncate font-medium">
                            {backup.name}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <Badge className={statusBadgeClass(status)} data-testid="backup-status-badge">
                            {t(statusKey(status))}
                          </Badge>
                          {!done && (
                            <span className={cn("text-xs", statusTone(status))} data-testid="backup-status-hint">
                              {t(statusHintKey(status))}
                            </span>
                          )}
                          {busyStatus && (
                            <Progress aria-label={t(statusKey(status))} className="w-full" value={null} />
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="hidden text-xs text-muted-foreground sm:table-cell">
                        {backup.sizeBytes !== undefined ? formatBytes(backup.sizeBytes) : "—"}
                      </TableCell>
                      <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">
                        {formatDateTime(backup.createdAt)}
                      </TableCell>
                      <TableCell>
                        {backup.isLocked ? (
                          <Badge variant="outline" data-testid="backup-locked-badge">
                            <LockIcon />
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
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
                              disabled={restoreDisabled}
                              onClick={() => openAction({ kind: "restore", backup })}
                            >
                              <RotateCcwIcon />
                              {restoreReady
                                ? t("server.backups.restoreAction")
                                : t("server.backups.restoreUnavailable")}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={!canCreate}
                              onClick={() => openAction({ kind: "edit", backup })}
                            >
                              <PencilIcon />
                              {t("server.backups.edit")}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={lockDisabled}
                              onClick={() => void toggleLock(backup)}
                            >
                              {backup.isLocked ? <LockOpenIcon /> : <LockIcon />}
                              {backup.isLocked
                                ? t("server.backups.unlockAction")
                                : t("server.backups.lockAction")}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={deleteDisabled}
                              className="text-destructive"
                              onClick={() => openAction({ kind: "delete", backup })}
                            >
                              <Trash2Icon />
                              {t("server.backups.delete")}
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
          ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {rows.map((backup) => {
              const status = normalizedStatus(backup.status)
              const busyStatus = isBusy(status)
              const done = isDone(status)
              const restoreReady = isSuccessful(backup)
              const restoreDisabled = !canRollback || !restoreReady
              const lockDisabled = !canCreate || !done
              const deleteDisabled = !canDelete || backup.isLocked || !done
              return (
              <Card key={backup.id} className="gap-0 py-0">
                <CardContent className="flex flex-col gap-3 p-4">
                  <div className="flex items-start gap-3">
                    <Tooltip>
                      <TooltipTrigger render={<span className="mt-0.5" />}>
                        <StatusIcon status={status} />
                      </TooltipTrigger>
                      <TooltipContent>{t(statusKey(status))}</TooltipContent>
                    </Tooltip>
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-medium">{backup.name}</span>
                        {!done && (
                          <Badge className={statusBadgeClass(status)} data-testid="backup-status-badge">
                            {t(statusKey(status))}
                          </Badge>
                        )}
                        {backup.isLocked && (
                          <Tooltip>
                            <TooltipTrigger render={<span />}>
                              <Badge variant="outline" data-testid="backup-locked-badge">
                                <LockIcon />
                              </Badge>
                            </TooltipTrigger>
                            <TooltipContent>{t("server.backups.lockedHint")}</TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                      {(status === "pending" || status === "running" || status === "failed") && (
                        <p className={cn("text-xs", statusTone(status))} data-testid="backup-status-hint">
                          {t(statusHintKey(status))}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <CalendarIcon className="size-3.5" />
                          {formatDateTime(backup.createdAt)}
                        </span>
                        {backup.sizeBytes !== undefined && (
                          <span className="inline-flex items-center gap-1">
                            <HardDriveIcon className="size-3.5" />
                            {formatBytes(backup.sizeBytes)}
                          </span>
                        )}
                      </div>
                    </div>
                    {!busyStatus && (
                      <div className="flex shrink-0 items-center gap-1">
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                disabled={restoreDisabled}
                                data-testid="backup-restore"
                                onClick={() => openAction({ kind: "restore", backup })}
                              />
                            }
                          >
                            <RotateCcwIcon />
                          </TooltipTrigger>
                          <TooltipContent>
                            {restoreReady
                              ? t("server.backups.restoreAction")
                              : t("server.backups.restoreUnavailable")}
                          </TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                disabled={!canCreate}
                                data-testid="backup-edit"
                                onClick={() => openAction({ kind: "edit", backup })}
                              />
                            }
                          >
                            <PencilIcon />
                          </TooltipTrigger>
                          <TooltipContent>{t("server.backups.edit")}</TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                disabled={lockDisabled}
                                data-testid="backup-lock"
                                onClick={() => void toggleLock(backup)}
                              />
                            }
                          >
                            {backup.isLocked ? <LockOpenIcon /> : <LockIcon />}
                          </TooltipTrigger>
                          <TooltipContent>
                            {backup.isLocked
                              ? t("server.backups.unlockAction")
                              : t("server.backups.lockAction")}
                          </TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                className="text-destructive"
                                disabled={deleteDisabled}
                                data-testid="backup-delete"
                                onClick={() => openAction({ kind: "delete", backup })}
                              />
                            }
                          >
                            <Trash2Icon />
                          </TooltipTrigger>
                          <TooltipContent>
                            {backup.isLocked
                              ? t("server.backups.lockedHint")
                              : t("server.backups.delete")}
                          </TooltipContent>
                        </Tooltip>
                      </div>
                    )}
                  </div>
                  {busyStatus && (
                    <Progress aria-label={t(statusKey(status))} className="w-full" value={null} />
                  )}
                </CardContent>
              </Card>
            )
          })}
          </div>
          )}

          {total > pageSize && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">
                {t("server.backups.total", { count: total })}
              </span>
              <div className="flex items-center gap-2">
                <Select
                  value={String(pageSize)}
                  items={backupPageSizeItems}
                  onValueChange={(value) => {
                    setPageSize(Number(value))
                    setPage(1)
                  }}
                >
                  <SelectTrigger className="w-20">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAGE_SIZES.map((size) => (
                      <SelectItem key={size} value={String(size)}>
                        {size}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Pagination>
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious
                        href="#"
                        text={t("server.backups.previous")}
                        aria-disabled={page === 1}
                        className={cn(page === 1 && "pointer-events-none opacity-50")}
                        onClick={(event) => {
                          event.preventDefault()
                          setPage((value) => Math.max(1, value - 1))
                        }}
                      />
                    </PaginationItem>
                    {pageNumbers(page, totalPages).map((value, index) =>
                      value === "ellipsis" ? (
                        <PaginationItem key={`ellipsis-${index}`}>
                          <PaginationEllipsis />
                        </PaginationItem>
                      ) : (
                        <PaginationItem key={value}>
                          <PaginationLink
                            href="#"
                            isActive={value === page}
                            onClick={(event) => {
                              event.preventDefault()
                              setPage(value)
                            }}
                          >
                            {value}
                          </PaginationLink>
                        </PaginationItem>
                      )
                    )}
                    <PaginationItem>
                      <PaginationNext
                        href="#"
                        text={t("server.backups.next")}
                        aria-disabled={page === totalPages}
                        className={cn(page === totalPages && "pointer-events-none opacity-50")}
                        onClick={(event) => {
                          event.preventDefault()
                          setPage((value) => Math.min(totalPages, value + 1))
                        }}
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              </div>
            </div>
          )}
        </>
      )}

      {/* Create */}
      <Dialog
        open={dialogOpen && action?.kind === "create"}
        onOpenChange={(open) => {
          if (!open) closeAction()
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.backups.createTitle")}</DialogTitle>
            <DialogDescription>
              {t("server.backups.server")}: {server.data?.name ?? uuid}
            </DialogDescription>
          </DialogHeader>
          {renderFacts(createFacts)}
          <Input
            autoFocus
            maxLength={191}
            data-testid="backup-name"
            value={name}
            disabled={!canCreate}
            placeholder={t("server.backups.namePlaceholder")}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void submitCreate()
            }}
          />
          {nameTooLong && (
            <Alert variant="destructive">
              <AlertDescription>{t("server.backups.nameTooLong")}</AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button variant="outline" disabled={busy === "create"} onClick={closeAction}>
              {t("common.cancel")}
            </Button>
            <Button
              data-testid="backup-create-confirm"
              disabled={createDisabled}
              onClick={() => void submitCreate()}
            >
              {busy === "create" && <Spinner />}
              {t("server.backups.createTitle")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Restore */}
      <Dialog
        open={dialogOpen && action?.kind === "restore"}
        onOpenChange={(open) => {
          if (!open) closeAction()
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.backups.restoreTitle")}</DialogTitle>
            <DialogDescription>
              {t("server.backups.server")}:{" "}
              {action?.kind === "restore" ? action.backup.name : ""}
            </DialogDescription>
          </DialogHeader>
          {renderFacts(restoreFacts)}
          <Textarea
            maxLength={255}
            data-testid="backup-restore-reason"
            value={reason}
            placeholder={t("server.backups.restoreReasonPlaceholder")}
            onChange={(event) => setReason(event.target.value)}
          />
          {reasonTooLong && (
            <Alert variant="destructive">
              <AlertDescription>{t("server.backups.restoreReasonTooLong")}</AlertDescription>
            </Alert>
          )}
          <Alert>
            <AlertDescription>{t("server.backups.restoreWarning")}</AlertDescription>
          </Alert>
          <DialogFooter>
            <Button variant="outline" disabled={Boolean(busy)} onClick={closeAction}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              data-testid="backup-restore-confirm"
              disabled={restoreDisabled}
              onClick={() => void submitRestore()}
            >
              {busy && <Spinner />}
              {t("server.backups.restoreConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit */}
      <Dialog
        open={dialogOpen && action?.kind === "edit"}
        onOpenChange={(open) => {
          if (!open) closeAction()
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.backups.editTitle")}</DialogTitle>
            <DialogDescription>{t("server.backups.renameDescription")}</DialogDescription>
          </DialogHeader>
          {actionError && (
            <Alert variant="destructive">
              <AlertDescription>{actionError}</AlertDescription>
            </Alert>
          )}
          <Input
            autoFocus
            maxLength={191}
            data-testid="backup-edit-name"
            value={name}
            disabled={busy === "edit"}
            placeholder={t("server.backups.editNamePlaceholder")}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void submitEdit()
            }}
          />
          <DialogFooter>
            <Button
              variant="outline"
              data-testid="backup-edit-cancel"
              disabled={busy === "edit"}
              onClick={closeAction}
            >
              {t("common.cancel")}
            </Button>
            <Button
              data-testid="backup-edit-save"
              disabled={editDisabled}
              onClick={() => void submitEdit()}
            >
              {busy === "edit" && <Spinner />}
              {t("server.backups.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete */}
      <Dialog
        open={dialogOpen && action?.kind === "delete"}
        onOpenChange={(open) => {
          if (!open) closeAction()
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("server.backups.removeTitle")}</DialogTitle>
            <DialogDescription>
              {action?.kind === "delete" ? action.backup.name : ""}
            </DialogDescription>
          </DialogHeader>
          {renderFacts(deleteFacts)}
          <Alert variant="destructive">
            <AlertDescription>{t("server.backups.removeWarning")}</AlertDescription>
          </Alert>
          <DialogFooter>
            <Button variant="outline" disabled={Boolean(busy)} onClick={closeAction}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              data-testid="backup-remove-confirm"
              disabled={
                action?.kind !== "delete" ||
                Boolean(busy) ||
                action.backup.isLocked ||
                !isDone(action.backup.status)
              }
              onClick={() => void submitDelete()}
            >
              {busy && <Spinner />}
              {t("server.backups.removeConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
